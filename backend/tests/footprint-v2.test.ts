import { describe, it, expect } from 'vitest';
import { calculateFootprintV2, comparePlanToActual, V2Inputs } from '../src/shared/footprint-v2';
import { FACTOR_SET } from '../src/shared/factors';

// A 2-day, 200-person conference in Johannesburg, measured. Factor set 2026.2, worked by hand:
//   electricity 5,000 kWh x 0.699 (ZA grid)    = 3,495.00
//   diesel 200 L x 2.66155                     =   532.31
//   150 attendees by petrol car, 30 km each way, 1.5 per car: 100 cars x 60 km x 0.16272 = 976.32
//   50 attendees domestic flight 1,300 km each way: 130,000 pkm x 0.22928 = 29,806.40
//   100 room-nights in ZA x 51.4               = 5,140.00
//   400 vegetarian x 1.38 + 200 other-meat x 2.31 = 552 + 462
//   400 hot drinks: included in diet-level meal factors (not counted, warning shown)
//   waste: 100 kg landfill 52.05 + 50 kg recycling 0.23 + 50 kg compost 0.45
//   water 20 m3 x 0.36218                      =     7.24
//   total                                      = 41,024.01
const measured: V2Inputs = {
  mode: 'measure',
  event: { country: 'ZA', days: 2, attendees: 200, venueType: 'indoor' },
  energy: { electricityKwh: 5000, dieselLitres: 200 },
  travel: {
    segments: [
      { group: 'attendee', mode: 'car_petrol', oneWayKm: 30, people: 150, carOccupancy: 1.5 },
      { group: 'attendee', mode: 'flight_domestic', oneWayKm: 1300, people: 50 },
    ],
    surveyResponseRate: 0.8,
  },
  accommodation: { stays: [{ group: 'attendee', country: 'ZA', roomNights: 100 }] },
  catering: { meals: { vegetarian: 400, other_meat: 200 }, drinks: { hot: 400 } },
  waste: { streams: [{ treatment: 'landfill_general', kg: 100 }, { treatment: 'recycling', kg: 50 }, { treatment: 'composting', kg: 50 }] },
  water: { m3: 20 },
};

describe('v2 engine – hand-checked measured event', () => {
  const r = calculateFootprintV2(measured);

  it('totals and categories', () => {
    expect(r.totalKg).toBeCloseTo(41024.0, 0);
    expect(r.categories.energy.kg).toBeCloseTo(4027.3, 0);
    expect(r.categories.travel.kg).toBeCloseTo(30782.7, 0);
    expect(r.categories.accommodation.kg).toBeCloseTo(5140, 0);
    expect(r.categories.catering.kg).toBeCloseTo(1014, 0);
    expect(r.warnings.join(' ')).toMatch(/Drinks are included/);
    expect(r.categories.waste.kg).toBeCloseTo(52.7, 0);
    expect(r.perAttendeeKg).toBeCloseTo(205.12, 1);
  });

  it('reports unmeasured categories as missing, not zero', () => {
    expect(r.coverage).toEqual({ measured: 6, total: 9, missing: ['materials', 'freight', 'digital'] });
    expect(r.categories.freight.measured).toBe(false);
  });

  it('maps scopes from the organiser\'s point of view (venue not controlled → all Scope 3)', () => {
    expect(r.scopes.scope1).toBe(0);
    expect(r.scopes.scope2LocationBased).toBe(0);
    expect(r.scopes.scope3).toBeCloseTo(r.totalKg, 0);
    expect(r.scopes.scope3ByCategory['5 Waste generated in operations']).toBeCloseTo(52.7, 0);
  });

  it('owned venue → electricity in Scope 2, generator in Scope 1', () => {
    const owned = calculateFootprintV2({ ...measured, event: { ...measured.event, organiserControlsVenue: true } });
    expect(owned.scopes.scope2LocationBased).toBeCloseTo(3495, 0);
    expect(owned.scopes.scope1).toBeCloseTo(532.3, 0);
  });

  it('waste diversion and survey-based travel quality', () => {
    expect(r.waste.diversionRatePct).toBe(50);
    expect(r.categories.travel.quality).toBe('primary');
    expect(r.categories.energy.quality).toBe('primary');
  });

  it('records every factor used with its source', () => {
    const keys = r.factorsUsed.map((f) => f.key);
    expect(keys).toContain('grid.ZA');
    expect(keys).toContain('travel.flight_domestic');
    expect(r.factorsUsed.every((f) => f.source && f.year)).toBe(true);
    expect(r.factorSetVersion).toBe(FACTOR_SET.version);
    expect(r.factorSetReviewed).toBe(true);
  });
});

describe('v2 engine – rules', () => {
  it('grid factor depends on country', () => {
    const za = calculateFootprintV2({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 10 }, energy: { electricityKwh: 1000 } });
    const se = calculateFootprintV2({ mode: 'measure', event: { country: 'SE', days: 1, attendees: 10 }, energy: { electricityKwh: 1000 } });
    expect(za.categories.energy.kg).toBe(699);
    expect(se.categories.energy.kg).toBe(Math.round(FACTOR_SET.grid.SE.value * 1000 * 10) / 10);
    expect(se.categories.energy.kg).toBeLessThan(za.categories.energy.kg / 5);
  });

  it('unknown country falls back to the world average with a warning', () => {
    const r = calculateFootprintV2({ mode: 'estimate', event: { country: 'XX', days: 1, attendees: 10 }, energy: { electricityKwh: 100 } });
    expect(r.energy.gridCountry).toBe('WORLD');
    expect(r.warnings.join(' ')).toMatch(/world average/);
  });

  it('floor-area estimate is tagged as estimate and widens the uncertainty', () => {
    const r = calculateFootprintV2({ mode: 'estimate', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { floorAreaM2: 1000, hoursPerDay: 10 } });
    expect(r.energy.electricityKwh).toBe(800); // 1,000 m2 x 10 h x 0.08
    expect(r.categories.energy.quality).toBe('estimate');
    expect(r.dataQuality.uncertaintyPct).toBe(30);
    expect(r.dataQuality.score).toBe(0);
  });

  it('flights can be shown without the radiative forcing uplift', () => {
    const base: V2Inputs = { mode: 'measure', event: { country: 'ZA', days: 1, attendees: 1 }, travel: { segments: [{ group: 'attendee', mode: 'flight_long_economy', oneWayKm: 1000, people: 1 }] } };
    const withRf = calculateFootprintV2(base);
    const noRf = calculateFootprintV2({ ...base, event: { ...base.event, includeRadiativeForcing: false } });
    expect(withRf.categories.travel.kg).toBeCloseTo(2000 * 0.11704, 1);
    expect(noRf.categories.travel.kg).toBeCloseTo(2000 * 0.06926, 1);
    expect(withRf.flights.kgWithoutRadiativeForcing).toBeCloseTo(2000 * 0.06926, 1);
  });

  it('reused stand materials are allocated across uses', () => {
    const r = calculateFootprintV2({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 1 }, materials: { items: [{ material: 'timber', kg: 1000, expectedUses: 10 }] } });
    expect(r.categories.materials.kg).toBe(27); // 100 kg x 0.2695 = 26.95, rounded to 0.1 kg
  });

  it('renewable share needs evidence before it lowers the market-based figure', () => {
    const ev = (renewableEvidence: boolean) => calculateFootprintV2({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 1, organiserControlsVenue: true }, energy: { electricityKwh: 1000, renewableSharePct: 100, renewableEvidence } });
    expect(ev(true).scopes.scope2MarketBased).toBe(0);
    expect(ev(false).scopes.scope2MarketBased).toBe(699);
    expect(ev(false).scopes.scope2LocationBased).toBe(699);
  });

  it('ignores negative or junk quantities', () => {
    const r = calculateFootprintV2({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 10 }, energy: { electricityKwh: -500 }, water: { m3: 'abc' as any } });
    expect(r.totalKg).toBe(0);
  });

  it('plan vs actual by category', () => {
    const plan = calculateFootprintV2({ ...measured, mode: 'plan', energy: { electricityKwh: 4000 } });
    const actual = calculateFootprintV2(measured);
    const energy = comparePlanToActual(plan, actual).find((c) => c.category === 'energy')!;
    expect(energy.planKg).toBe(2796);
    expect(energy.actualKg).toBeCloseTo(4027.3, 0);
    expect(energy.differencePct).toBe(44);
  });
});
