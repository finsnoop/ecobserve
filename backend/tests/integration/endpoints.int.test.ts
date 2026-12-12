/**
 * Whole-API sweep: every route the app registers is exercised, so a new route is covered
 * automatically. Checks access control, robustness against bad input, security headers and
 * tokens, cross-organisation isolation, concurrency limits, pricing and the calculators.
 *
 * Run with the other integration tests: INTEGRATION=1 ... npm run test:integration
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';

const enabled = process.env.INTEGRATION === '1';
const d = enabled ? describe : describe.skip;

// Generous auth rate limit for this file; the limiter itself is tested in api.int.test.ts.
process.env.RATE_LIMIT_AUTH_MAX = process.env.RATE_LIMIT_AUTH_MAX || '100000';
process.env.RATE_LIMIT_MAX = process.env.RATE_LIMIT_MAX || '100000';

let app: any;
let pool: any;
let redis: any;

type Route = { method: string; path: string };
type Session = { token: string; orgId: string; userId: string; email: string };

const PASSWORD = 'Correct-Horse-9-Battery!';

/**
 * Routes that answer without a session. Anything else must refuse an anonymous caller.
 * A new public route has to be added here on purpose, or this test fails.
 */
const PUBLIC = new Set([
  'GET /api/health',
  'GET /api/docs/spec.json', 'GET /api/docs/',
  'GET /api/auth/google', 'GET /api/auth/google/callback', 'GET /api/auth/github', 'GET /api/auth/github/callback',
  'POST /api/auth/register', 'POST /api/auth/login', 'POST /api/auth/refresh', 'POST /api/auth/verify-email',
  'POST /api/auth/resend-verification', 'POST /api/auth/forgot-password', 'POST /api/auth/reset-password',
  'POST /api/auth/logout', 'POST /api/auth/2fa/verify', 'POST /api/auth/sso/start', 'GET /api/auth/sso/callback',
  'GET /api/payments/plans', 'POST /api/payments/webhook', 'GET /api/payments/callback',
  'GET /api/certificates/verify/:number',
  'GET /api/settings/currencies', 'GET /api/settings/exchange-rate/:currency',
  'POST /api/analytics/track',
  'GET /api/impact-leader/badge/:badgeId/embed',
  'GET /api/public/surveys/:token', 'POST /api/public/surveys/:token/responses', 'GET /api/public/surveys/:token/live',
  'GET /api/public/supplier-requests/:token', 'POST /api/public/supplier-requests/:token', 'POST /api/public/contact',
  'GET /api/public/badges/:code', 'GET /api/public/benchmarks', 'GET /api/public/clients/:token',
  // Public pages: landing-page statistics, the preview cost calculator and tax-incentive reference data.
  'GET /api/statistics/', 'POST /api/costs/calculate',
  'GET /api/incentives/', 'GET /api/incentives/region/:region', 'GET /api/incentives/:id',
]);

/** Routes that end the session or the account; swept last, each with its own throwaway user. */
const DESTRUCTIVE = new Set(['DELETE /api/settings/account', 'POST /api/auth/logout']);

/** Calls that depend on a third party (AI, weather, Paystack). Without credentials they may answer 502/503, never 500. */
const UPSTREAM = /^(POST \/api\/planner\/carbon-offsets\/purchase|POST \/api\/impact-leader\/(research|chat|reports\/generate)|GET \/api\/impact-leader\/weather|POST \/api\/planner\/ai-recommendations|POST \/api\/recommendations\/generate|POST \/api\/payments\/initialize|GET \/api\/payments\/verify)/;

function listRoutes(): Route[] {
  const out: Route[] = [];
  const walk = (stack: any[], prefix: string) => {
    for (const layer of stack) {
      if (layer.route) {
        for (const m of Object.keys(layer.route.methods)) out.push({ method: m.toUpperCase(), path: prefix + layer.route.path });
      } else if (layer.name === 'router' && layer.handle?.stack) {
        const p = (layer.regexp?.source || '')
          .replace('^\\', '').replace('\\/?(?=\\/|$)', '').replace(/\\\//g, '/').replace('(?=\\/|$)', '').replace(/\/\?$/, '').replace('^', '');
        walk(layer.handle.stack, prefix + p);
      }
    }
  };
  walk(app._router.stack, '');
  return out;
}

/** Fill path parameters with well-formed but unknown values, or with malformed ones. */
function fill(path: string, malformed = false): string {
  return path.replace(/:(\w+)/g, (_m, name: string) => {
    if (malformed) return encodeURIComponent("1' OR '1'='1");
    if (/token/i.test(name)) return 'a'.repeat(43);
    if (name === 'number') return 'EB-2026-000000';
    if (name === 'currency') return 'USD';
    if (name === 'region') return 'western-cape';
    if (name === 'category') return 'venue';
    if (name === 'code') return 'unknown-code';
    if (name === 'reference') return 'ref_unknown';
    return randomUUID();
  });
}

const call = (method: string, url: string) => (request(app) as any)[method.toLowerCase()](url);
const key = (r: Route) => `${r.method} ${r.path}`;
const STACK_LEAK = /\bat [\w.<>]+ \(.*\.(ts|js):\d+:\d+\)|node_modules\//;

async function register(tag: string, tier?: string): Promise<Session> {
  const res = await request(app).post('/api/auth/register').send({
    email: `${tag}-${randomUUID().slice(0, 8)}@example.test`, password: PASSWORD, firstName: tag, lastName: 'Sweep', organizationName: `${tag} Org`,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  const s = { token: res.body.accessToken, orgId: res.body.organization.id, userId: res.body.user.id, email: res.body.user.email };
  if (tier) await pool.query("UPDATE organizations SET subscription_tier = $1, subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $2", [tier, s.orgId]);
  return s;
}

const as = (s: Session, req: any) => req.set('Authorization', `Bearer ${s.token}`).set('X-Organization-Id', s.orgId);

async function newEvent(s: Session, name = 'Sweep Summit') {
  const res = await as(s, request(app).post('/api/events')).send({ name, eventType: 'conference', attendeeCount: 120, startDate: '2027-06-01', countryCode: 'ZA' });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.event.id as string;
}

d('Endpoint sweep', () => {
  let routes: Route[] = [];
  let ent: Session;

  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb();
    routes = listRoutes();
    ent = await register('sweep', 'enterprise');
  }, 60_000);
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  // ------------------------------------------------------------------ access control
  describe('access control', () => {
    it('finds the full route table', () => {
      expect(routes.length).toBeGreaterThan(150);
    });

    it('every non-public route refuses an anonymous caller, and no route crashes', async () => {
      const crashes: string[] = [];
      const open: string[] = [];
      for (const r of routes) {
        const res = await call(r.method, fill(r.path)).send({});
        if (res.status >= 500 && !(UPSTREAM.test(key(r)) && [502, 503].includes(res.status))) crashes.push(`${key(r)} → ${res.status}`);
        if (!PUBLIC.has(key(r)) && ![401, 403].includes(res.status)) open.push(`${key(r)} → ${res.status}`);
      }
      expect(crashes, 'anonymous calls that crashed').toEqual([]);
      expect(open, 'routes that answered without a session (add to PUBLIC only if intended)').toEqual([]);
    }, 120_000);

    it('every route in the PUBLIC list still exists', () => {
      const all = new Set(routes.map(key));
      expect([...PUBLIC].filter((k) => !all.has(k))).toEqual([]);
    });
  });

  // ------------------------------------------------------------------ robustness
  describe('robustness with a valid session', () => {
    const junkBodies = [
      {},
      { name: "'; DROP TABLE users; --", email: 'not-an-email', attendeeCount: -5, amount: 'NaN', id: { $ne: null } },
      { name: '<script>alert(1)</script>', attendeeCount: 1e308, startDate: 'yesterday', countryCode: 'ZZZ', items: 'not-an-array' },
      [1, 2, 3],
    ];

    it('no authenticated route returns 500 or leaks a stack trace for unknown ids, malformed ids or junk bodies', async () => {
      const failures: string[] = [];
      let session = ent;
      for (const r of routes) {
        if (PUBLIC.has(key(r)) || DESTRUCTIVE.has(key(r))) continue;
        const urls = r.path.includes(':') ? [fill(r.path), fill(r.path, true)] : [r.path];
        for (const url of urls) {
          for (const body of r.method === 'GET' ? [{}] : junkBodies) {
            const res = await as(session, call(r.method, url)).send(body as any);
            const text = typeof res.text === 'string' ? res.text : '';
            const upstreamOk = UPSTREAM.test(key(r)) && [502, 503].includes(res.status);
            if (res.status >= 500 && !upstreamOk) failures.push(`${r.method} ${url} body=${JSON.stringify(body).slice(0, 40)} → ${res.status} ${text.slice(0, 120)}`);
            if (STACK_LEAK.test(text)) failures.push(`${r.method} ${url} leaked a stack trace`);
          }
        }
        // A route under test may have invalidated the session (2FA, password, membership changes).
        if ((await as(session, request(app).get('/api/auth/me'))).status === 401) session = await register('sweep-r', 'enterprise');
      }
      expect(failures).toEqual([]);
    }, 300_000);

    it('destructive routes work and only affect the caller', async () => {
      const victim = await register('victim', 'planner');
      const bystander = await register('bystander', 'planner');
      const del = await as(victim, request(app).delete('/api/settings/account')).send({ password: PASSWORD, confirm: 'DELETE' });
      expect(del.status, JSON.stringify(del.body)).toBeLessThan(500);
      const out = await as(bystander, request(app).post('/api/auth/logout')).send({});
      expect(out.status).toBeLessThan(500);
      const login = await request(app).post('/api/auth/login').send({ email: bystander.email, password: PASSWORD });
      expect(login.status).toBe(200);
    });
  });

  // ------------------------------------------------------------------ security
  describe('security', () => {
    beforeAll(async () => { ent = await register('sec', 'enterprise'); });
    it('sends hardening headers and hides the framework', async () => {
      const res = await request(app).get('/api/health');
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['strict-transport-security']).toMatch(/max-age=\d+/);
      expect(res.headers['content-security-policy']).toBeTruthy();
      expect(res.headers['x-request-id']).toBeTruthy();
    });

    it('CORS answers only the configured front end', async () => {
      const evil = await request(app).options('/api/auth/login').set('Origin', 'https://evil.example').set('Access-Control-Request-Method', 'POST');
      expect(evil.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('rejects forged, unsigned, expired and malformed tokens', async () => {
      const { iat: _iat, exp: _exp, ...decoded } = jwt.decode(ent.token) as any;
      const forged = jwt.sign(decoded, 'wrong-secret-wrong-secret-wrong-secret', { expiresIn: '1h' });
      const unsigned = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ ...decoded, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.`;
      const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
      const expired = secret ? jwt.sign({ ...decoded, exp: Math.floor(Date.now() / 1000) - 60 }, secret) : forged;
      for (const t of [forged, unsigned, expired, 'garbage', `${ent.token}x`]) {
        const res = await request(app).get('/api/events').set('Authorization', `Bearer ${t}`).set('X-Organization-Id', ent.orgId);
        expect(res.status, t.slice(0, 20)).toBe(401);
      }
    });

    it('a user cannot act inside another organisation by changing X-Organization-Id', async () => {
      const other = await register('other', 'enterprise');
      const res = await request(app).get('/api/events').set('Authorization', `Bearer ${ent.token}`).set('X-Organization-Id', other.orgId);
      expect(res.status).toBe(403);
    });

    it('organisations cannot read or change each other\'s data on any id-based route', async () => {
      const a = await register('owner', 'enterprise');
      const b = await register('intruder', 'enterprise');
      const eventId = await newEvent(a, 'Private Gala');
      const fp = await as(a, request(app).post(`/api/measurement/events/${eventId}/footprints`))
        .send({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 1000 } });
      expect(fp.status, JSON.stringify(fp.body)).toBe(201);
      const footprintId = fp.body.id ?? fp.body.footprint?.id;
      const client = await as(a, request(app).post('/api/clients')).send({ name: 'Secret Client' });
      const clientId = client.body.client?.id ?? client.body.id;

      const leaks: string[] = [];
      for (const r of routes) {
        if (PUBLIC.has(key(r)) || DESTRUCTIVE.has(key(r)) || !/:(eventId|id|footprintId|clientId)\b/.test(r.path)) continue;
        if (r.path.startsWith('/api/admin') || r.path.startsWith('/api/incentives/:id') || r.path.includes('/incentives/region')) continue;
        const url = r.path.replace(':eventId', eventId).replace(':footprintId', footprintId || randomUUID())
          .replace(':clientId', clientId || randomUUID()).replace(':id', r.path.startsWith('/api/events') ? eventId : randomUUID());
        const res = await as(b, call(r.method, url)).send({ name: 'hijacked' });
        const text = JSON.stringify(res.body || {}) + (typeof res.text === 'string' ? res.text : '');
        if (res.status < 300 && /Private Gala|Secret Client|hijacked/.test(text)) leaks.push(`${r.method} ${url} → ${res.status}`);
        if (res.status < 300 && r.method !== 'GET' && r.path.includes(':eventId')) leaks.push(`${r.method} ${url} changed another org's event → ${res.status}`);
      }
      expect(leaks).toEqual([]);
      const still = await as(a, request(app).get(`/api/events/${eventId}`));
      expect(still.body.event.name).toBe('Private Gala');
    }, 120_000);

    it('ignores privilege fields sent by the client (mass assignment)', async () => {
      const reg = await request(app).post('/api/auth/register').send({
        email: `mass-${randomUUID().slice(0, 8)}@example.test`, password: PASSWORD, firstName: 'M', lastName: 'A', organizationName: 'Mass Org',
        role: 'super_admin', subscriptionTier: 'enterprise', subscription_tier: 'enterprise', isAdmin: true,
      });
      expect(reg.status).toBe(201);
      const s = { token: reg.body.accessToken, orgId: reg.body.organization.id } as Session;
      const { rows } = await pool.query('SELECT subscription_tier FROM organizations WHERE id = $1', [s.orgId]);
      expect(rows[0].subscription_tier).not.toBe('enterprise');
      const staff = await pool.query("SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1 AND r.name = 'super_admin'", [reg.body.user.id]);
      expect(staff.rows.length).toBe(0);
      await as(s, request(app).put('/api/organizations/current')).send({ name: 'Renamed', subscriptionTier: 'enterprise', subscription_tier: 'enterprise' });
      const after = await pool.query('SELECT subscription_tier FROM organizations WHERE id = $1', [s.orgId]);
      expect(after.rows[0].subscription_tier).not.toBe('enterprise');
    });

    it('staff-only routes refuse an ordinary Enterprise customer', async () => {
      for (const r of routes.filter((x) => x.path.startsWith('/api/admin'))) {
        const res = await as(ent, call(r.method, fill(r.path))).send({});
        expect(res.status, key(r)).toBe(403);
      }
    });

    it('rejects oversized request bodies without crashing', async () => {
      const big = 'x'.repeat(12 * 1024 * 1024);
      const res = await as(ent, request(app).post('/api/events')).set('Content-Type', 'application/json').send(`{"name":"${big}"}`);
      expect([400, 413]).toContain(res.status);
    });

    it('injection strings in queries are treated as data', async () => {
      for (const q of ["' OR 1=1 --", '"; SELECT pg_sleep(3); --', '%00', '../../etc/passwd']) {
        const t0 = Date.now();
        const res = await as(ent, request(app).get('/api/events')).query({ status: q, limit: q });
        expect(res.status, q).toBeLessThan(500);
        expect(Date.now() - t0, `slow response suggests injected SQL ran: ${q}`).toBeLessThan(2500);
        const s = await as(ent, request(app).get('/api/planner/suppliers/search')).query({ q, query: q, category: q });
        expect(s.status, q).toBeLessThan(500);
      }
    });

    it('password reset does not reveal whether an email is registered', async () => {
      await redis.flushdb(); // earlier sweeps used up this IP's reset allowance
      const known = await request(app).post('/api/auth/forgot-password').send({ email: ent.email });
      const unknown = await request(app).post('/api/auth/forgot-password').send({ email: `nobody-${randomUUID()}@example.test` });
      expect(known.status).toBe(unknown.status);
      expect(known.body).toEqual(unknown.body);
    });

    it('stores passwords only as bcrypt hashes and never returns them', async () => {
      const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [ent.userId]);
      expect(rows[0].password_hash).toMatch(/^\$2[aby]\$\d{2}\$/);
      const me = await as(ent, request(app).get('/api/auth/me'));
      expect(JSON.stringify(me.body)).not.toMatch(/password|\$2[aby]\$/i);
    });

    it('refresh tokens rotate: a used refresh token cannot be replayed', async () => {
      const login = await request(app).post('/api/auth/login').send({ email: ent.email, password: PASSWORD });
      const rt = login.body.refreshToken;
      if (!rt) return; // refresh token delivered only as a cookie in this configuration
      const first = await request(app).post('/api/auth/refresh').send({ refreshToken: rt });
      expect(first.status).toBe(200);
      const replay = await request(app).post('/api/auth/refresh').send({ refreshToken: rt });
      expect(replay.status).toBe(401);
    });
  });

  // ------------------------------------------------------------------ concurrency
  describe('concurrency', () => {
    beforeAll(async () => { ent = await register('conc', 'enterprise'); });
    it('plan event limits hold under parallel requests', async () => {
      const s = await register('race', 'free'); // Explorer: 1 event per month
      const results = await Promise.all(Array.from({ length: 12 }, (_, i) =>
        as(s, request(app).post('/api/events')).send({ name: `Race ${i}`, eventType: 'meeting', attendeeCount: 10 })));
      const created = results.filter((r) => r.status === 201).length;
      expect(results.every((r) => [201, 403].includes(r.status)), results.map((r) => r.status).join(',')).toBe(true);
      expect(created, 'events created beyond the plan limit').toBe(1);
    });

    it('the same email cannot be registered twice by parallel requests', async () => {
      const email = `twin-${randomUUID().slice(0, 8)}@example.test`;
      const results = await Promise.all(Array.from({ length: 8 }, () => request(app).post('/api/auth/register')
        .send({ email, password: PASSWORD, firstName: 'T', lastName: 'W', organizationName: 'Twin Org' })));
      expect(results.filter((r) => r.status === 201).length).toBe(1);
      expect(results.every((r) => r.status < 500), results.map((r) => r.status).join(',')).toBe(true);
      const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users WHERE lower(email) = lower($1)', [email]);
      expect(rows[0].n).toBe(1);
    });

    it('parallel footprint saves on one event all succeed and are all recorded', async () => {
      const eventId = await newEvent(ent, 'Parallel Expo');
      const results = await Promise.all(Array.from({ length: 10 }, (_, i) => as(ent, request(app).post(`/api/measurement/events/${eventId}/footprints`))
        .send({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 1000 + i } })));
      expect(results.map((r) => r.status)).toEqual(Array(10).fill(201));
      const list = await as(ent, request(app).get(`/api/measurement/events/${eventId}/footprints`));
      const items = list.body.footprints ?? list.body;
      expect(items.length).toBe(10);
    });

    it('a burst of 100 mixed reads completes without errors', async () => {
      const eventId = await newEvent(ent, 'Burst Fair');
      const urls = ['/api/events', `/api/events/${eventId}`, '/api/auth/me', '/api/organizations/current', '/api/subscription/usage'];
      const results = await Promise.all(Array.from({ length: 100 }, (_, i) => as(ent, request(app).get(urls[i % urls.length]))));
      expect(results.filter((r) => r.status !== 200).map((r) => `${r.req?.path} ${r.status}`)).toEqual([]);
    });

    it('parallel survey responses are all counted', async () => {
      const eventId = await newEvent(ent, 'Survey Rush');
      const survey = await as(ent, request(app).post(`/api/measurement/events/${eventId}/survey`));
      const token = survey.body.token ?? survey.body.survey?.token;
      const results = await Promise.all(Array.from({ length: 25 }, () => request(app).post(`/api/public/surveys/${token}/responses`).send({ mode: 'bus', oneWayKm: 12 })));
      expect(results.every((r) => r.status === 201 || r.status === 200), results.map((r) => r.status).join(',')).toBe(true);
      const s = await as(ent, request(app).get(`/api/measurement/events/${eventId}/survey`));
      expect(s.body.responses.attendees).toBe(25);
    });
  });

  // ------------------------------------------------------------------ pricing
  describe('pricing and payments', () => {
    beforeAll(async () => { ent = await register('price', 'enterprise'); });
    it('lists exactly the four active plans at the published prices', async () => {
      const res = await request(app).get('/api/payments/plans');
      expect(res.status).toBe(200);
      const plans: any[] = res.body.data ?? res.body.plans ?? res.body;
      const byCode = Object.fromEntries(plans.map((p) => [p.code, p]));
      expect(Object.keys(byCode).sort()).toEqual(['enterprise', 'explorer', 'impact_leader', 'planner']);
      expect(Number(byCode.explorer.amount)).toBe(0);
      expect(Number(byCode.planner.amount)).toBe(499);
      expect(Number(byCode.impact_leader.amount)).toBe(1999);
      for (const p of plans) expect(p.currency).toBe('ZAR');
    });

    it('payment initialisation refuses unknown plans, free plans and client-set prices', async () => {
      const s = await register('buyer');
      for (const body of [{ planCode: 'nope' }, { planCode: 'explorer' }, { planCode: "'; DROP TABLE subscription_plans; --" }, {}]) {
        const res = await as(s, request(app).post('/api/payments/initialize')).send(body);
        expect(res.status, JSON.stringify(body)).toBeGreaterThanOrEqual(400);
        expect(res.status, JSON.stringify(body)).toBeLessThan(500);
      }
      const tampered = await as(s, request(app).post('/api/payments/initialize')).send({ planCode: 'planner', amount: 1 });
      expect(tampered.status).not.toBe(500);
      if (tampered.status === 200) expect(JSON.stringify(tampered.body)).not.toMatch(/"amount":\s*1\b/);
    });

    it('the Paystack webhook rejects unsigned and wrongly signed calls', async () => {
      const payload = { event: 'charge.success', data: { reference: 'ref_x', amount: 49900, metadata: { organizationId: ent.orgId, planCode: 'enterprise' } } };
      const none = await request(app).post('/api/payments/webhook').send(payload);
      const bad = await request(app).post('/api/payments/webhook').set('x-paystack-signature', 'f'.repeat(128)).send(payload);
      for (const r of [none, bad]) expect([400, 401, 403]).toContain(r.status);
    });

    it('usage reports the plan limit the middleware enforces', async () => {
      const s = await register('usage', 'planner');
      const res = await as(s, request(app).get('/api/subscription/usage'));
      expect(res.status).toBe(200);
      expect(JSON.stringify(res.body)).toMatch(/6/);
    });

    it('plan gates: exports need Impact Leader, measurement needs Planner', async () => {
      const free = await register('gate-free');
      const planner = await register('gate-planner', 'planner');
      expect((await as(free, request(app).get('/api/measurement/events/' + randomUUID() + '/footprints'))).status).toBe(403);
      expect((await as(planner, request(app).get('/api/exports/events.csv'))).status).toBe(403);
      expect((await as(ent, request(app).get('/api/exports/events.csv'))).status).toBe(200);
    });

    it('cancelling without a self-service subscription changes nothing (Enterprise contracts stay)', async () => {
      const s = await register('contract', 'enterprise');
      const res = await as(s, request(app).post('/api/payments/subscription/cancel')).send({});
      expect(res.status).toBe(400);
      const { rows } = await pool.query('SELECT subscription_tier FROM organizations WHERE id = $1', [s.orgId]);
      expect(rows[0].subscription_tier).toBe('enterprise');
    });

    it('cancelling keeps the paid plan until the end of the paid period', async () => {
      const s = await register('canceller', 'planner');
      const paidUntil = new Date(Date.now() + 20 * 86_400_000);
      await pool.query(
        `INSERT INTO subscriptions (organization_id, plan_code, plan_name, amount, currency, interval, status, next_payment_date)
         VALUES ($1, 'planner', 'Planner', 499, 'ZAR', 'monthly', 'active', $2)`, [s.orgId, paidUntil]);
      const res = await as(s, request(app).post('/api/payments/subscription/cancel')).send({});
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(new Date(res.body.accessUntil).getTime()).toBe(paidUntil.getTime());
      const org = await pool.query('SELECT subscription_tier, subscription_expires_at FROM organizations WHERE id = $1', [s.orgId]);
      expect(org.rows[0].subscription_tier).toBe('planner');
      const usage = await as(s, request(app).get('/api/measurement/events/' + randomUUID() + '/footprints'));
      expect(usage.status, 'still on Planner until the period ends').not.toBe(403);
      const sub = await pool.query('SELECT status FROM subscriptions WHERE organization_id = $1', [s.orgId]);
      expect(sub.rows[0].status).toBe('cancelled');
    });

    it('a downgrade does not leave an unbilled "active" subscription behind', async () => {
      const s = await register('downgrader', 'impact');
      await pool.query(
        `INSERT INTO subscriptions (organization_id, plan_code, plan_name, amount, currency, interval, status, next_payment_date)
         VALUES ($1, 'impact_leader', 'Impact Leader', 1999, 'ZAR', 'monthly', 'active', NOW() + INTERVAL '10 days')`, [s.orgId]);
      const res = await as(s, request(app).post('/api/payments/subscription/downgrade')).send({ planCode: 'planner', reason: 'Fewer events this year' });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      expect(res.body.checkoutRequired).toBe(true);
      const active = await pool.query("SELECT COUNT(*)::int AS n FROM subscriptions WHERE organization_id = $1 AND status = 'active'", [s.orgId]);
      expect(active.rows[0].n).toBe(0);
      // Early exits must not leave a transaction open on a pooled connection.
      const again = await as(s, request(app).post('/api/payments/subscription/downgrade')).send({ planCode: 'enterprise', reason: 'Not a downgrade at all' });
      expect(again.status).toBe(400);
      expect((await as(s, request(app).get('/api/events'))).status).toBe(200);
    });

    it('a payment reference is visible only to the organisation that made it', async () => {
      const owner = await register('payer', 'planner');
      const other = await register('snoop', 'planner');
      const reference = `ref_${randomUUID()}`;
      await pool.query(
        `INSERT INTO payment_transactions (organization_id, reference, amount, currency, status)
         VALUES ($1, $2, 49900, 'ZAR', 'pending')`, [owner.orgId, reference]);
      const res = await as(other, request(app).get(`/api/payments/verify/${reference}`));
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain(owner.orgId);
    });
  });

  // ------------------------------------------------------------------ calculators
  describe('calculators', () => {
    let eventId: string;
    beforeAll(async () => { ent = await register('calc', 'enterprise'); eventId = await newEvent(ent, 'Calculator Check'); });
    const save = (body: any) => as(ent, request(app).post(`/api/measurement/events/${eventId}/footprints`)).send(body);

    it('electricity uses the country grid factor', async () => {
      const za = await save({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 1000 } });
      const fr = await save({ mode: 'measure', event: { country: 'FR', days: 1, attendees: 100 }, energy: { electricityKwh: 1000 } });
      expect(za.status).toBe(201); expect(fr.status).toBe(201);
      expect(za.body.results.categories.energy.kg).toBe(699); // 5000 kWh → 3495 kg in measurement.int.test.ts
      expect(fr.body.results.categories.energy.kg).toBeLessThan(za.body.results.categories.energy.kg / 4);
    });

    it('results are deterministic and scale linearly', async () => {
      const one = await save({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 2000 } });
      const two = await save({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 2000 } });
      const dbl = await save({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 4000 } });
      expect(one.body.results.totalKg).toBe(two.body.results.totalKg);
      expect(dbl.body.results.categories.energy.kg).toBeCloseTo(one.body.results.categories.energy.kg * 2, 0);
    });

    it('long-haul flights cost more per km than domestic, and include radiative forcing', async () => {
      const t = (mode: string) => save({ mode: 'measure', event: { country: 'ZA', days: 1, attendees: 1 }, travel: { segments: [{ group: 'attendee', mode, oneWayKm: 1000, people: 1, returnTrip: true }] } });
      const dom = await t('flight_domestic');
      const lng = await t('flight_long_business');
      expect(dom.status, JSON.stringify(dom.body)).toBe(201);
      expect(lng.status).toBe(201);
      expect(lng.body.results.totalKg).toBeGreaterThan(dom.body.results.totalKg);
    });

    it('rejects invalid calculator input with 400, never 500', async () => {
      const bad = [
        { mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: -1 } },
        { mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 'lots' } },
        { mode: 'measure', event: { country: 'ZA', days: 1, attendees: 100 }, energy: { electricityKwh: 1e300 } },
        { mode: 'measure', event: { country: 'XX', days: 1, attendees: 100 } },
        { mode: 'measure', event: { country: 'ZA', days: 0, attendees: 100 } },
        { mode: 'measure', event: { country: 'ZA', days: 1, attendees: -3 } },
        { mode: 'party', event: { country: 'ZA', days: 1, attendees: 100 } },
        { mode: 'measure' },
      ];
      for (const b of bad) {
        const res = await save(b);
        expect(res.status, JSON.stringify(b)).toBe(400);
      }
    });

    it('cost calculator validates input and returns figures', async () => {
      const ok = await as(ent, request(app).post('/api/costs/calculate')).send({ venueCost: 1000, energyCost: 200, cateringCost: 3000, transportCost: 500, materialsCost: 100, wasteDisposalCost: 50, region: 'uk' });
      expect(ok.status, JSON.stringify(ok.body)).toBe(200);
      const bad = await as(ent, request(app).post('/api/costs/calculate')).send({ venueCost: -1, region: 'mars' });
      expect(bad.status).toBe(400);
    });

    it('event carbon endpoint and benchmark comparison handle real and junk input', async () => {
      const c = await as(ent, request(app).post(`/api/events/${eventId}/carbon`)).send({ totalCarbon: 1234, breakdown: { energy: 1234 } });
      expect(c.status).toBeLessThan(500);
      const b = await as(ent, request(app).post('/api/planner/benchmarks/compare')).send({ eventType: 'conference', attendees: 100, totalKg: 5000 });
      expect(b.status).toBeLessThan(500);
    });

    it('the public benchmark endpoint answers quickly without a session', async () => {
      const t0 = Date.now();
      const res = await request(app).get('/api/public/benchmarks');
      expect(res.status).toBe(200);
      expect(Date.now() - t0).toBeLessThan(1000);
    });
  });
  // ------------------------------------------------------------------ roles (RBAC)
  describe('role-based access inside one organisation', () => {
    let owner: Session; let viewer: Session; let member: Session; let eventId: string;

    /** A second user joins the owner's organisation with the given system role. */
    async function join(role: 'org_viewer' | 'org_member'): Promise<Session> {
      const s = await register(role.replace('org_', ''));
      await pool.query('INSERT INTO user_organizations (user_id, organization_id, is_owner) VALUES ($1, $2, false)', [s.userId, owner.orgId]);
      await pool.query("INSERT INTO user_roles (user_id, role_id, organization_id) SELECT $1, id, $2 FROM roles WHERE name = $3 AND organization_id IS NULL", [s.userId, owner.orgId, role]);
      return { ...s, orgId: owner.orgId };
    }

    beforeAll(async () => {
      owner = await register('rbac-owner', 'enterprise');
      viewer = await join('org_viewer');
      member = await join('org_member');
      eventId = await newEvent(owner, 'RBAC Expo');
    }, 60_000);

    const writes = (id: string) => [
      ['post', `/api/events`],
      ['put', `/api/events/${id}`],
      ['delete', `/api/events/${id}`],
      ['post', `/api/measurement/events/${id}/footprints`],
      ['post', `/api/measurement/events/${id}/survey`],
      ['post', `/api/measurement/events/${id}/supplier-requests`],
      ['post', `/api/planner/certificate`],
      ['post', `/api/planner/suppliers/event`],
      ['post', `/api/iso20121`],
      ['post', `/api/clients`],
      ['put', `/api/clients/events/${id}`],
      ['post', `/api/impact-leader/badge/generate`],
    ] as const;

    it('a viewer can read but every write is refused with 403', async () => {
      for (const [m, url] of writes(eventId)) {
        const res = await as(viewer, (request(app) as any)[m](url)).send({ eventId, name: 'x' });
        expect(res.status, `${m.toUpperCase()} ${url} ${JSON.stringify(res.body)}`).toBe(403);
      }
      for (const url of ['/api/events', `/api/events/${eventId}`, `/api/measurement/events/${eventId}/footprints`, '/api/iso20121', '/api/clients', '/api/impact-leader/dashboard']) {
        const res = await as(viewer, request(app).get(url));
        expect(res.status, `GET ${url} ${JSON.stringify(res.body)}`).toBe(200);
      }
    });

    it('exports and client sharing need owner or admin rights', async () => {
      for (const s of [viewer, member]) {
        expect((await as(s, request(app).get('/api/exports/events.csv'))).status).toBe(403);
        expect((await as(s, request(app).get(`/api/measurement/events/${eventId}/bid-pack.pdf`))).status).toBe(403);
        expect((await as(s, request(app).post('/api/clients')).send({ name: 'Acme' })).status).toBe(403);
      }
      expect((await as(owner, request(app).get('/api/exports/events.csv'))).status).toBe(200);
      const c = await as(owner, request(app).post('/api/clients')).send({ name: 'Acme' });
      expect(c.status, JSON.stringify(c.body)).toBe(201);
    });

    it('a member can create and update events but not delete them', async () => {
      const created = await as(member, request(app).post('/api/events')).send({ name: 'Member Meetup', eventType: 'conference', attendeeCount: 40, startDate: '2027-07-01', countryCode: 'ZA' });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const id = created.body.event.id;
      expect((await as(member, request(app).put(`/api/events/${id}`)).send({ name: 'Member Meetup 2' })).status).toBe(200);
      expect((await as(member, request(app).delete(`/api/events/${id}`))).status).toBe(403);
      expect((await as(owner, request(app).delete(`/api/events/${id}`))).status).toBe(200);
    });
  });
});
