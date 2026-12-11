/** Integration: ISO 20121 module, live screen, admin verification records. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const d = process.env.INTEGRATION === '1' ? describe : describe.skip;
let app: any; let pool: any; let redis: any;
let token: string; let orgId: string; let userId: string; let eventId: string;
const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`).set('X-Organization-Id', orgId);

d('phase 3 features', () => {
  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb();
    const reg = await request(app).post('/api/auth/register').send({ email: `p3-${randomUUID().slice(0, 6)}@example.test`, password: 'Correct-Horse-9-Battery!', firstName: 'P', lastName: 'T', organizationName: 'P3 Org' });
    token = reg.body.accessToken; orgId = reg.body.organization.id; userId = reg.body.user.id;
    await pool.query("UPDATE organizations SET subscription_tier = 'impact', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [orgId]);
    eventId = (await auth(request(app).post('/api/events')).send({ name: 'Live Expo', eventType: 'exhibition', attendeeCount: 50, startDate: '2027-06-01' })).body.event.id;
  });
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  it('ISO 20121: records, readiness and evidence pack', async () => {
    const bad = await auth(request(app).post('/api/iso20121')).send({ kind: 'nonsense', title: 'x' });
    expect(bad.status).toBe(400);
    await auth(request(app).post('/api/iso20121')).send({ kind: 'policy', title: 'Sustainable development policy', status: 'done' });
    const list = await auth(request(app).get('/api/iso20121'));
    expect(list.body.records.length).toBe(1);
    expect(list.body.readiness.find((r: any) => r.kind === 'policy').met).toBe(true);
    expect(list.body.metCount).toBe(1);
    const pack = await auth(request(app).get('/api/iso20121/evidence-pack.xlsx')).buffer(true).parse((res, cb) => { const c: Buffer[] = []; res.on('data', (x: Buffer) => c.push(x)); res.on('end', () => cb(null, Buffer.concat(c))); });
    expect(pack.status).toBe(200);
    expect((pack.body as Buffer).subarray(0, 2).toString()).toBe('PK');
  });

  it('live screen shows aggregates from survey answers', async () => {
    await pool.query("UPDATE organizations SET subscription_tier = 'impact' WHERE id = $1", [orgId]);
    const s = await auth(request(app).post(`/api/measurement/events/${eventId}/survey`));
    for (const r of [{ mode: 'bus', oneWayKm: 10 }, { mode: 'car_petrol', oneWayKm: 20, carOccupancy: 2 }]) {
      await request(app).post(`/api/public/surveys/${s.body.token}/responses`).send(r);
    }
    const live = await request(app).get(`/api/public/surveys/${s.body.token}/live`);
    expect(live.status).toBe(200);
    expect(live.body.responses).toBe(2);
    expect(live.body.sharedOrActiveTravelPct).toBe(50);
    // bus 1 x 20 km x 0.10385 + car (1/2) x 40 km x 0.16272
    expect(live.body.travelKg).toBeCloseTo(2.077 + 3.2544, 0);
    expect(JSON.stringify(live.body)).not.toMatch(/one_way_km|@/);
  });

  it('verification records: EcobServe administrators only', async () => {
    const body = { verifierName: 'Example Assurance', standard: 'ISO 14064-3', assuranceLevel: 'limited', statementUrl: 'https://example.test/statement.pdf', verifiedOn: '2027-07-01' };
    expect((await request(app).post(`/api/admin/events/${eventId}/verifications`).set('Authorization', `Bearer ${token}`).send(body)).status).toBe(403);
    await pool.query("INSERT INTO user_roles (user_id, role_id, organization_id) SELECT $1, id, $2 FROM roles WHERE name = 'super_admin'", [userId, orgId]);
    const ok = await request(app).post(`/api/admin/events/${eventId}/verifications`).set('Authorization', `Bearer ${token}`).send(body);
    expect(ok.status, JSON.stringify(ok.body)).toBe(201);
    expect((await request(app).post(`/api/admin/events/${eventId}/verifications`).set('Authorization', `Bearer ${token}`).send({ ...body, statementUrl: 'ftp://x' })).status).toBe(400);
  });
});
