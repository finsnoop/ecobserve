import { describe, it, expect } from 'vitest';
import { computeLevers, compareFormats, RAIL_SWITCH_MAX_KM } from '../src/shared/scenarios';
import { calculateFootprintV2, V2Inputs } from '../src/shared/footprint-v2';
import { FACTOR_SET } from '../src/shared/factors';

const event: V2Inputs = {
  mode: 'estimate',
  event: { country: 'ZA', days: 2, attendees: 200, venueType: 'indoor' },
  energy: { electricityKwh: 5000 },
  travel: { segments: [
    { group: 'attendee', mode: 'flight_domestic', oneWayKm: 500, people: 40 },
    { group: 'attendee', mode: 'flight_domestic', oneWayKm: 1300, people: 10 },
    { group: 'attendee', mode: 'car_petrol', oneWayKm: 30, people: 150 },
  ] },
  accommodation: { stays: [{ group: 'attendee', country: 'ZA', roomNights: 100 }] },
  catering: { meals: { beef: 100, other_meat: 100, vegetarian: 200 } },
  materials: { items: [{ material: 'paper', kg: 50 }] },
  waste: { streams: [{ treatment: 'landfill_general', kg: 100 }, { treatment: 'landfill_food', kg: 40 }] },
};

const byId = (id: string) => computeLevers(event).find((l) => l.id === id)!;

describe('reduction levers (computed, not assumed)', () => {
  it('beef to vegetarian saves exactly the factor difference', () => {
    const l = byId('meals-beef-to-vegetarian');
    const expected = 100 * (FACTOR_SET.meal.beef.value - FACTOR_SET.meal.vegetarian.value);
    expect(l.savingKg).toBeCloseTo(expected, 0);
    expect(l.basis).toBe('location');
  });

  it('only flights within the rail limit switch to rail', () => {
    const l = byId('flights-to-rail');
    const pkm = 40 * 500 * 2;
    const expected = pkm * (FACTOR_SET.travel.flight_domestic.value - FACTOR_SET.travel.rail_national.value);
    expect(l.savingKg).toBeCloseTo(expected, 0);
    expect(l.change).toContain(`${RAIL_SWITCH_MAX_KM} km`);
    expect(l.change).toContain('40 travellers');
  });

  it('every location-based saving equals baseline minus scenario from the engine', () => {
    const base = calculateFootprintV2(event).totalKg;
    for (const l of computeLevers(event).filter((x) => x.basis === 'location')) {
      expect(l.baselineKg).toBe(base);
      expect(l.savingKg).toBeCloseTo(l.baselineKg - l.scenarioKg, 0);
      expect(l.savingKg).toBeGreaterThan(0);
    }
  });

  it('renewable certificates only change market-based reporting', () => {
    const l = byId('renewable-electricity');
    expect(l.basis).toBe('market');
    expect(l.savingKg).toBeCloseTo(5000 * FACTOR_SET.grid.ZA.value, 0);
  });

  it('offers no lever for data the user has not entered', () => {
    const bare: V2Inputs = { mode: 'estimate', event: { country: 'ZA', days: 1, attendees: 50 }, catering: { meals: { vegetarian: 50 } } };
    expect(computeLevers(bare)).toEqual([]);
  });
});

describe('format comparison', () => {
  it('in-person equals the plain calculation, virtual has no travel or venue energy', () => {
    const [inPerson, hybrid, virtual] = compareFormats(event, 50, 8);
    expect(inPerson.totalKg).toBe(calculateFootprintV2(event).totalKg);
    expect(hybrid.totalKg).toBeLessThan(inPerson.totalKg);
    expect(virtual.totalKg).toBeLessThan(hybrid.totalKg);
    const streamingOnly = 200 * 2 * 8 * FACTOR_SET.streaming.value + 0;
    // Virtual keeps only materials, waste and streaming.
    expect(virtual.totalKg).toBeGreaterThanOrEqual(Math.round(streamingOnly) - 1);
    expect(hybrid.remoteSharePct).toBe(50);
  });
});
