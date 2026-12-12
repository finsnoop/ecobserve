/**
 * Integration tests against a real Postgres + Redis (CI service containers, or local).
 * Run with: INTEGRATION=1 DB_HOST=... DB_PORT=... DB_NAME=... REDIS_PORT=... REDIS_PASSWORD=... npm run test:integration
 * The database must already be migrated (npm run migrate:dev).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const enabled = process.env.INTEGRATION === '1';
const d = enabled ? describe : describe.skip;

let app: any;
let pool: any;
let redis: any;

const strongPassword = 'Correct-Horse-9-Battery!';
const email = (tag: string) => `${tag}-${randomUUID().slice(0, 8)}@example.test`;

async function register(tag: string) {
  const res = await request(app).post('/api/auth/register').send({
    email: email(tag), password: strongPassword, firstName: tag, lastName: 'Test', organizationName: `${tag} Org`,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { token: res.body.accessToken as string, orgId: res.body.organization.id as string, userId: res.body.user.id as string, email: res.body.user.email as string };
}

d('API integration', () => {
  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb(); // reset rate-limit counters between runs
  });
  afterAll(async () => {
    await pool?.end();
    redis?.disconnect();
  });

  it('health check reports database and Redis status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.checks).toMatchObject({ database: 'ok', redis: 'ok' });
    expect(['ok', 'down']).toContain(res.body.checks.worker); // no worker runs during tests
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('organisations cannot read each other\'s events', async () => {
    const a = await register('alice');
    const b = await register('bob');

    const created = await request(app).post('/api/events')
      .set('Authorization', `Bearer ${a.token}`).set('X-Organization-Id', a.orgId)
      .send({ name: 'Alice Summit', eventType: 'conference', attendeeCount: 100, startDate: '2027-03-01' });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const eventId = created.body.event.id;

    const own = await request(app).get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${a.token}`).set('X-Organization-Id', a.orgId);
    expect(own.status).toBe(200);

    const other = await request(app).get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${b.token}`).set('X-Organization-Id', b.orgId);
    expect(other.status).toBe(404);

    // Claiming Alice's organisation header without membership must not grant access.
    const spoof = await request(app).get(`/api/events/${eventId}`)
      .set('Authorization', `Bearer ${b.token}`).set('X-Organization-Id', a.orgId);
    expect([400, 403, 404]).toContain(spoof.status);
    expect(spoof.body.event).toBeUndefined();

    const audit = await pool.query("SELECT action FROM audit_logs WHERE organization_id = $1 AND action = 'event.create'", [a.orgId]);
    expect(audit.rows.length).toBe(1);
  });

  it('login does not reveal whether an email is registered, and locks after 5 failures', async () => {
    const u = await register('erin');
    const unknown = await request(app).post('/api/auth/login').send({ email: email('nobody'), password: 'Wrong-password-1!' });
    const wrong = await request(app).post('/api/auth/login').send({ email: u.email, password: 'Wrong-password-1!' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.error).toBe(wrong.body.error);

    for (let i = 0; i < 4; i++) await request(app).post('/api/auth/login').send({ email: u.email, password: 'Wrong-password-1!' });
    const locked = await request(app).post('/api/auth/login').send({ email: u.email, password: strongPassword });
    expect(locked.status).toBe(429);
    expect(locked.body.error).toMatch(/failed sign-in attempts/);
  });

  it('rejects requests without or with a forged token', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/events').set('Authorization', 'Bearer not-a-jwt')).status).toBe(401);
  });

  it('offset purchasing is switched off', async () => {
    const a = await register('carol');
    const res = await request(app).post('/api/planner/carbon-offsets/purchase')
      .set('Authorization', `Bearer ${a.token}`).set('X-Organization-Id', a.orgId)
      .send({ eventId: randomUUID(), offsetId: 1, tonsPurchased: 1 });
    // Explorer orgs are stopped by the tier check (403); paid tiers get 503.
    expect([403, 503]).toContain(res.status);
  });

  it('exports and then deletes an account', async () => {
    const u = await register('dave');
    const exp = await request(app).get('/api/settings/export').set('Authorization', `Bearer ${u.token}`);
    expect(exp.status).toBe(200);
    expect(exp.body.user.email).toBe(u.email);

    const noConfirm = await request(app).delete('/api/settings/account').set('Authorization', `Bearer ${u.token}`).send({ password: strongPassword });
    expect(noConfirm.status).toBe(400);
    const wrongPw = await request(app).delete('/api/settings/account').set('Authorization', `Bearer ${u.token}`).send({ password: 'nope', confirm: 'DELETE' });
    expect(wrongPw.status).toBe(403);

    const del = await request(app).delete('/api/settings/account').set('Authorization', `Bearer ${u.token}`).send({ password: strongPassword, confirm: 'DELETE' });
    expect(del.status).toBe(200);

    const login = await request(app).post('/api/auth/login').send({ email: u.email, password: strongPassword });
    expect(login.status).toBe(401);
    const row = await pool.query('SELECT email, first_name, deleted_at FROM users WHERE id = $1', [u.userId]);
    expect(row.rows[0].email).toMatch(/@deleted\.invalid$/);
    expect(row.rows[0].first_name).toBeNull();
    expect(row.rows[0].deleted_at).not.toBeNull();
    // The old access token no longer works either.
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${u.token}`)).status).toBe(401);
  });
});
