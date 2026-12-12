/**
 * Sourced figures only: certificates come from a measured (v2) footprint, levers are computed
 * by the engine, and the workspace is stored server-side under tenancy and RBAC.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const enabled = process.env.INTEGRATION === '1';
const d = enabled ? describe : describe.skip;
process.env.RATE_LIMIT_AUTH_MAX = process.env.RATE_LIMIT_AUTH_MAX || '100000';
process.env.RATE_LIMIT_MAX = process.env.RATE_LIMIT_MAX || '100000';

let app: any; let pool: any; let redis: any;
type S = { token: string; orgId: string; userId: string };

async function register(tag: string): Promise<S> {
  const res = await request(app).post('/api/auth/register').send({
    email: `${tag}-${randomUUID().slice(0, 8)}@example.test`, password: 'Correct-Horse-9-Battery!', firstName: tag, lastName: 'T', organizationName: `${tag} Org`,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const s = { token: res.body.accessToken, orgId: res.body.organization.id, userId: res.body.user.id };
  await pool.query("UPDATE organizations SET subscription_tier = 'enterprise', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [s.orgId]);
  return s;
}
const as = (s: S, r: any) => r.set('Authorization', `Bearer ${s.token}`).set('X-Organization-Id', s.orgId);

const inputs = (mode: 'estimate' | 'measure') => ({
  mode,
  event: { country: 'ZA', days: 2, attendees: 200, venueType: 'indoor' },
  energy: { electricityKwh: 5000, quality: 'primary' },
  travel: { segments: [{ group: 'attendee', mode: 'flight_domestic', oneWayKm: 500, people: 40 }, { group: 'attendee', mode: 'car_petrol', oneWayKm: 30, people: 160 }], quality: 'primary' },
  catering: { meals: { beef: 100, vegetarian: 300 } },
  waste: { streams: [{ treatment: 'landfill_general', kg: 120 }] },
});

d('Sourced figures, certificates and workspace', () => {
  let owner: S; let other: S; let eventId: string;

  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    owner = await register('sourced');
    other = await register('sourced-other');
    const ev = await as(owner, request(app).post('/api/events')).send({ name: 'Sourced Summit', eventType: 'conference', attendeeCount: 200, startDate: '2027-03-01', countryCode: 'ZA' });
    expect(ev.status, JSON.stringify(ev.body)).toBe(201);
    eventId = ev.body.event.id;
  }, 60_000);
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  it('a certificate needs a Measure calculation; an estimate is not enough', async () => {
    const est = await as(owner, request(app).post(`/api/measurement/events/${eventId}/footprints`)).send(inputs('estimate'));
    expect(est.status, JSON.stringify(est.body)).toBe(201);
    const refused = await as(owner, request(app).post('/api/planner/certificate')).send({ eventId });
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
  });

  it('issues from the measured footprint, scored by data quality, and verifies publicly', async () => {
    const m = await as(owner, request(app).post(`/api/measurement/events/${eventId}/footprints`)).send(inputs('measure'));
    expect(m.status, JSON.stringify(m.body)).toBe(201);
    const measured = (m.body.footprint ?? m.body).results;
    const cert = await as(owner, request(app).post('/api/planner/certificate')).send({ eventId });
    expect(cert.status, JSON.stringify(cert.body)).toBeLessThan(300);
    const c = cert.body.data.certificate;
    expect(c.snapshot.tier).toBe('Measured');
    expect(c.snapshot.basis.mode).toBe('measure');
    expect(c.score).toBe(c.snapshot.basis.dataQualityScore);
    if (measured?.totalKg) expect(c.carbonKg).toBeCloseTo(measured.totalKg, 0);
    expect(Object.keys(c.snapshot.breakdown)).toContain('travel');
    const v = await request(app).get(`/api/certificates/verify/${c.certificateNumber}`);
    expect(v.status).toBe(200);
  });

  it('levers are computed by the engine and only for entered data', async () => {
    const res = await as(owner, request(app).post('/api/workspace/levers')).send({ inputs: inputs('estimate') });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const ids = res.body.levers.map((l: any) => l.id);
    expect(ids).toEqual(expect.arrayContaining(['meals-beef-to-vegetarian', 'flights-to-rail', 'cars-to-coach', 'divert-waste', 'renewable-electricity']));
    expect(ids).not.toContain('paperless');
    for (const l of res.body.levers) expect(l.savingKg).toBeGreaterThan(0);
    const bad = await as(owner, request(app).post('/api/workspace/levers')).send({ inputs: { mode: 'estimate', event: { country: 'XX', days: 1, attendees: 1 } } });
    expect(bad.status).toBe(400);
  });

  it('format comparison: virtual below hybrid below in-person', async () => {
    const res = await as(owner, request(app).post('/api/workspace/formats')).send({ inputs: inputs('estimate'), remoteSharePct: 50, hoursPerDay: 8 });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const [inPerson, hybrid, virtual] = res.body.formats;
    expect(hybrid.totalKg).toBeLessThan(inPerson.totalKg);
    expect(virtual.totalKg).toBeLessThan(hybrid.totalKg);
  });

  it('workspace state is stored per user and organisation, validated, and not shared across tenants', async () => {
    const empty = await as(owner, request(app).get('/api/workspace'));
    expect(empty.status).toBe(200);
    const state = { progress: { measure: true, savedEventId: eventId, savedEventName: 'Sourced Summit' }, inputs: inputs('estimate'), costs: { currency: 'ZAR', electricityTariffPerKwh: 3.2 } };
    const put = await as(owner, request(app).put('/api/workspace')).send({ state });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    const got = await as(owner, request(app).get('/api/workspace'));
    expect(got.body.state.progress.savedEventId).toBe(eventId);
    expect(got.body.state.costs.electricityTariffPerKwh).toBe(3.2);

    // Another organisation sees nothing and cannot point its workspace at this event.
    expect((await as(other, request(app).get('/api/workspace'))).body.state).toEqual({});
    const cross = await as(other, request(app).put('/api/workspace')).send({ state: { progress: { savedEventId: eventId } } });
    expect(cross.status).toBe(400);

    for (const bad of [{ junk: 1 }, { progress: { measure: 'yes' } }, { costs: { electricityTariffPerKwh: -1 } }, { inputs: { mode: 'x' } }, { format: { remoteSharePct: 101 } }]) {
      const r = await as(owner, request(app).put('/api/workspace')).send({ state: bad });
      expect(r.status, JSON.stringify(bad)).toBe(400);
    }
    expect((await request(app).get('/api/workspace')).status).toBe(401);
    expect((await as(owner, request(app).delete('/api/workspace'))).status).toBe(200);
    expect((await as(owner, request(app).get('/api/workspace'))).body.state).toEqual({});
  });

  it('event totals used by the dashboards follow the latest sourced footprint (measure first)', async () => {
    const { calculateFootprintV2 } = await import('../../src/shared/footprint-v2');
    const measured = calculateFootprintV2(inputs('measure') as any);
    const row = (await pool.query('SELECT total_carbon, travel_carbon, attendees FROM events WHERE id = $1', [eventId])).rows[0];
    expect(Number(row.total_carbon)).toBeCloseTo(measured.totalKg, 0);
    expect(Number(row.travel_carbon)).toBeCloseTo(measured.categories.travel.kg + measured.categories.accommodation.kg, 0);
    expect(row.attendees).toBe(200);
    // A later estimate does not replace the measured result.
    const est = await as(owner, request(app).post(`/api/measurement/events/${eventId}/footprints`)).send({ ...inputs('estimate'), energy: { electricityKwh: 99999 } });
    expect(est.status).toBe(201);
    const after = (await pool.query('SELECT total_carbon FROM events WHERE id = $1', [eventId])).rows[0];
    expect(Number(after.total_carbon)).toBeCloseTo(measured.totalKg, 0);
  });

  it('the endpoints that used invented percentages or scores are gone', async () => {
    expect((await as(owner, request(app).post('/api/costs/calculate')).send({ venueCost: 1 })).status).toBe(404);
    expect((await as(owner, request(app).post('/api/recommendations/generate')).send({})).status).toBe(404);
    expect((await as(owner, request(app).get(`/api/impact-leader/monitor/${eventId}`))).status).toBe(404);
  });

  it('a lapsed paid plan falls back to Explorer: events still load, paid features ask to upgrade', async () => {
    const lapsed = await register('lapsed');
    await pool.query("UPDATE organizations SET subscription_tier = 'impact', subscription_expires_at = '2026-11-30T00:00:00Z' WHERE id = $1", [lapsed.orgId]);
    expect((await as(lapsed, request(app).get('/api/events'))).status).toBe(200);
    const iso = await as(lapsed, request(app).get('/api/iso20121'));
    expect(iso.status).toBe(403);
    expect(iso.body.code).toBe('upgrade_required');
    expect(iso.body.message).toMatch(/included in the Impact Leader plan and above\. Upgrade your plan/);
    expect(iso.body.message).toMatch(/Your Impact Leader plan ended on 30 November 2026/);
    expect(JSON.stringify(iso.body)).not.toMatch(/expired/i);
  });
});
