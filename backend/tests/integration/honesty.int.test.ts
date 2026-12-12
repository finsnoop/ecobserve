/** Integration: honest public figures, contact form, benchmarks, badges, opt-out. */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const d = process.env.INTEGRATION === '1' ? describe : describe.skip;
let app: any; let pool: any; let redis: any;
let token: string; let orgId: string;
const auth = (r: request.Test) => r.set('Authorization', `Bearer ${token}`).set('X-Organization-Id', orgId);

d('honest figures and public endpoints', () => {
  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb();
    const reg = await request(app).post('/api/auth/register').send({
      email: `hana-${randomUUID().slice(0, 8)}@example.test`, password: 'Correct-Horse-9-Battery!', firstName: 'Hana', lastName: 'Test', organizationName: 'Hana Events',
    });
    token = reg.body.accessToken; orgId = reg.body.organization.id;
    await pool.query("UPDATE organizations SET subscription_tier = 'impact', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [orgId]);
  });
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  it('statistics are computed counts only, with a public threshold', async () => {
    const res = await request(app).get('/api/statistics');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(['co2MeasuredKg', 'countries', 'eventsMeasured', 'eventsThisMonth', 'generatedAt', 'meetsPublicThreshold', 'organisations', 'publicThreshold']);
    expect(res.body.data).not.toHaveProperty('treesPlanted');
    expect(res.body.data).not.toHaveProperty('avgSatisfaction');
  });

  it('contact form stores real messages and validates input', async () => {
    const ok = await request(app).post('/api/public/contact').send({ name: 'Ann', email: 'ann@example.test', subject: 'Hi', message: 'Hello', category: 'sales' });
    expect(ok.status).toBe(201);
    const row = await pool.query("SELECT category FROM contact_messages WHERE email = 'ann@example.test' ORDER BY created_at DESC LIMIT 1");
    expect(row.rows[0].category).toBe('sales');
    expect((await request(app).post('/api/public/contact').send({ name: 'x', email: 'bad', subject: 's', message: 'm' })).status).toBe(400);
  });

  it('benchmarks say there is not enough data instead of inventing reference bands', async () => {
    const res = await request(app).get('/api/public/benchmarks');
    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('reference');
    const cmp = await auth(request(app).post('/api/planner/benchmarks/compare')).send({ eventType: 'honesty-unique-type', attendees: 100, carbonPerAttendee: 40 });
    expect(cmp.status, JSON.stringify(cmp.body)).toBe(200);
    expect(cmp.body.data.benchmark.basis).toBe('insufficient-data');
    expect(cmp.body.data.benchmark.typical).toBeNull();
    expect(cmp.body.data.comparison.carbonPerformance).toBe('unknown');
    expect(cmp.body.data.comparison.betterThanPctOfEvents).toBeNull();
  });

  it('badges state measurement only and verify publicly', async () => {
    const gen = await auth(request(app).post('/api/impact-leader/badge/generate'));
    expect(gen.status, JSON.stringify(gen.body)).toBe(200);
    expect(gen.body.data.badge_type).toBe('measured');
    const embed = await auth(request(app).get(`/api/impact-leader/badge/${gen.body.data.id}/embed`));
    expect(embed.body.data.html).toContain('Measured with EcobServe');
    expect(embed.body.data.html.toLowerCase()).not.toContain('carbon neutral" badge');
    const pub = await request(app).get(`/api/public/badges/${gen.body.data.verification_code}`);
    expect(pub.status).toBe(200);
    expect(pub.body.organizationName).toBe('Hana Events');
  });

  it('owners can opt out of benchmarks', async () => {
    const put = await auth(request(app).put('/api/settings/organization-privacy')).send({ benchmarkOptOut: true });
    expect(put.status, JSON.stringify(put.body)).toBe(200);
    expect((await auth(request(app).get('/api/settings/organization-privacy'))).body.benchmarkOptOut).toBe(true);
  });
});
