import { describe, it, expect, vi } from 'vitest';

const { importSurveyCsv } = vi.hoisted(() => ({ importSurveyCsv: vi.fn(async (_e: string, _o: string, _u: string | null, csv: string) => ({ imported: csv.trim().split('\n').length - 1 })) }));
vi.mock('../src/services/measurement.service', async (orig) => {
  const actual: any = await orig();
  return { ...actual, importSurveyCsv };
});
vi.mock('../src/config/database', () => ({ query: vi.fn(), pool: {}, transaction: vi.fn() }));

import { importFromEventbrite, mapTravelAnswer } from '../src/services/eventbrite.service';

const opts = { token: 'ABCDEFGHIJKLMNOP', eventbriteEventId: '123456789', modeQuestion: 'How will you travel?', distanceQuestion: 'Distance one way (km)?', nightsQuestion: 'Hotel nights?' };
const attendee = (mode: string, km: string, nights = '0', extra: any = {}) => ({
  ...extra,
  answers: [{ question: 'How will you travel?', answer: mode }, { question: 'Distance one way (km)?', answer: km }, { question: 'Hotel nights?', answer: nights }],
});

describe('Eventbrite travel answers', () => {
  it.each([
    ['Gautrain', 'light_rail'], ['Minibus taxi', 'minibus_taxi'], ['Uber', 'taxi'], ['Drove (petrol car)', 'car_petrol'],
    ['Domestic flight', 'flight_domestic'], ['Long-haul flight, business class', 'flight_long_business'], ['Walked', 'walk_cycle'], ['Teleported', null],
  ])('maps "%s" to %s', (answer, mode) => {
    expect(mapTravelAnswer(answer)).toBe(mode);
  });
});

describe('Eventbrite import', () => {
  it('reads all pages, skips unclear answers and cancelled tickets, and imports the rest', async () => {
    const http: any = {
      get: vi.fn()
        .mockResolvedValueOnce({ data: { attendees: [attendee('Gautrain', '25'), attendee('Domestic flight', '1,300 km', '2'), attendee('???', '10')], pagination: { has_more_items: true, continuation: 'abc' } } })
        .mockResolvedValueOnce({ data: { attendees: [attendee('Car', '40'), attendee('Bus', '5', '0', { cancelled: true })], pagination: { has_more_items: false } } }),
    };
    const r = await importFromEventbrite('e', 'o', 'u', opts, http);
    expect(r).toEqual({ attendees: 4, imported: 3, skipped: 1 });
    expect(http.get.mock.calls[1][1].params).toEqual({ continuation: 'abc' });
    expect(http.get.mock.calls[0][1].headers.Authorization).toBe('Bearer ABCDEFGHIJKLMNOP');
    const csv = importSurveyCsv.mock.calls.at(-1)![3];
    expect(csv).toContain('flight_domestic,1300,2');
    expect(csv).not.toMatch(/@/);
  });

  it('explains a rejected token', async () => {
    const http: any = { get: vi.fn().mockRejectedValue({ response: { status: 401 } }) };
    await expect(importFromEventbrite('e', 'o', 'u', opts, http)).rejects.toThrow(/rejected the token/);
  });

  it('validates the inputs before calling Eventbrite', async () => {
    const http: any = { get: vi.fn() };
    await expect(importFromEventbrite('e', 'o', 'u', { ...opts, eventbriteEventId: 'abc' }, http)).rejects.toThrow(/event ID/);
    expect(http.get).not.toHaveBeenCalled();
  });
});
