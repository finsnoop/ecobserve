#!/usr/bin/env node
/**
 * HTTP load test for the EcobServe API. No dependencies.
 *
 *   node scripts/load-test.mjs http://localhost:58099/api [--seconds 10] [--concurrency 50]
 *
 * Registers a throwaway organisation (needs an API started with raised RATE_LIMIT_* values and
 * DB access for seeding: DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD), seeds 1,000 events with
 * footprints, then runs each scenario at the given concurrency and prints throughput, latency
 * percentiles and error counts. Never point it at production.
 */
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Client } = require('pg');

const BASE = process.argv[2] || 'http://localhost:58099/api';
const arg = (name, d) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? Number(process.argv[i + 1]) : d; };
const SECONDS = arg('seconds', 10);
const CONCURRENCY = arg('concurrency', 50);
const base = new URL(BASE);
const agent = new http.Agent({ keepAlive: true, maxSockets: 2000 });

function send(method, path, { headers = {}, body } = {}) {
  const data = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve) => {
    const t0 = process.hrtime.bigint();
    const req = http.request({
      host: base.hostname, port: base.port, path: base.pathname.replace(/\/$/, '') + path, method, agent,
      headers: { ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}), ...headers },
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, ms: Number(process.hrtime.bigint() - t0) / 1e6, bytes: Buffer.concat(chunks).length, text: Buffer.concat(chunks).toString() }));
    });
    // A hung request counts as an error (status 0) instead of stalling the run.
    req.setTimeout(30_000, () => req.destroy(new Error('timeout after 30 s')));
    req.on('error', (e) => resolve({ status: 0, ms: Number(process.hrtime.bigint() - t0) / 1e6, bytes: 0, text: e.message }));
    if (data) req.write(data);
    req.end();
  });
}

const pct = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] ?? 0;

async function scenario(name, make, { seconds = SECONDS, concurrency = CONCURRENCY, okStatus = [200, 201] } = {}) {
  const lat = []; const codes = {}; let bytes = 0;
  const end = Date.now() + seconds * 1000;
  const worker = async () => {
    while (Date.now() < end) {
      const { method, path, headers, body } = make();
      const r = await send(method, path, { headers, body });
      lat.push(r.ms); bytes += r.bytes; codes[r.status] = (codes[r.status] || 0) + 1;
    }
  };
  const t0 = Date.now();
  await Promise.all(Array.from({ length: concurrency }, worker));
  const elapsed = (Date.now() - t0) / 1000;
  lat.sort((a, b) => a - b);
  const errors = Object.entries(codes).filter(([c]) => !okStatus.includes(Number(c))).reduce((n, [, v]) => n + v, 0);
  const row = {
    scenario: name, conc: concurrency, reqs: lat.length, rps: Math.round(lat.length / elapsed),
    p50: +pct(lat, 50).toFixed(1), p95: +pct(lat, 95).toFixed(1), p99: +pct(lat, 99).toFixed(1), max: +lat[lat.length - 1].toFixed(1),
    errors, kbPerReq: +(bytes / lat.length / 1024).toFixed(1), codes: JSON.stringify(codes),
  };
  console.log(JSON.stringify(row));
  return row;
}

async function main() {
  const password = 'Correct-Horse-9-Battery!';
  const email = `load-${randomUUID().slice(0, 8)}@example.test`;
  const reg = await send('POST', '/auth/register', { body: { email, password, firstName: 'Load', lastName: 'Test', organizationName: 'Load Test Org' } });
  if (reg.status !== 201) throw new Error(`register failed ${reg.status} ${reg.text}`);
  const { accessToken, organization } = JSON.parse(reg.text);
  const auth = { Authorization: `Bearer ${accessToken}`, 'X-Organization-Id': organization.id };

  const db = new Client({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME, user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  await db.connect();
  await db.query("UPDATE organizations SET subscription_tier = 'enterprise', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [organization.id]);

  const ev = JSON.parse((await send('POST', '/events', { headers: auth, body: { name: 'Load Summit', eventType: 'conference', attendeeCount: 500, countryCode: 'ZA' } })).text).event;
  const fpBody = { mode: 'measure', event: { country: 'ZA', days: 2, attendees: 500 }, energy: { electricityKwh: 8000 },
    travel: { segments: [{ group: 'attendee', mode: 'car', oneWayKm: 30, people: 300, returnTrip: true }, { group: 'attendee', mode: 'flight_domestic', oneWayKm: 1200, people: 120, returnTrip: true }] },
    catering: { meals: { vegetarian: 600, other_meat: 400 } } };
  const fp = await send('POST', `/measurement/events/${ev.id}/footprints`, { headers: auth, body: fpBody });
  if (fp.status !== 201) throw new Error(`footprint failed ${fp.status} ${fp.text}`);

  // Data volume: 1,000 events, each with a footprint, in the same organisation.
  const t0 = Date.now();
  await db.query(`INSERT INTO events (organization_id, created_by, name, event_type, attendee_count, status, country_code, start_date)
                  SELECT $1, $2, 'Seeded event ' || g, 'conference', 100 + g, 'draft', 'ZA', NOW() + (g || ' days')::interval FROM generate_series(1, 1000) g`,
    [organization.id, JSON.parse(reg.text).user.id]);
  await db.query(`INSERT INTO event_footprints (event_id, organization_id, mode, engine_version, factor_set_version, inputs, results, total_kg, per_attendee_kg, data_quality_score, coverage_measured, created_by)
                  SELECT e.id, f.organization_id, f.mode, f.engine_version, f.factor_set_version, f.inputs, f.results, f.total_kg, f.per_attendee_kg, f.data_quality_score, f.coverage_measured, f.created_by
                    FROM events e, (SELECT * FROM event_footprints WHERE id = $2) f WHERE e.organization_id = $1 AND e.id <> f.event_id`,
    [organization.id, JSON.parse(fp.text).id]);
  await db.query('ANALYZE');
  console.error(`seeded 1,000 events + footprints in ${Date.now() - t0} ms`);

  const survey = JSON.parse((await send('POST', `/measurement/events/${ev.id}/survey`, { headers: auth })).text);
  const surveyToken = survey.token ?? survey.survey?.token;

  const results = [];
  results.push(await scenario('GET /health', () => ({ method: 'GET', path: '/health' })));
  results.push(await scenario('GET /payments/plans (pricing, public)', () => ({ method: 'GET', path: '/payments/plans' })));
  results.push(await scenario('GET /public/benchmarks', () => ({ method: 'GET', path: '/public/benchmarks' })));
  results.push(await scenario('POST /costs/calculate (public calculator)', () => ({ method: 'POST', path: '/costs/calculate', body: { venueCost: 50000, energyCost: 8000, cateringCost: 60000, transportCost: 20000, materialsCost: 5000, wasteDisposalCost: 2000, region: 'za' } })));
  results.push(await scenario('GET /auth/me', () => ({ method: 'GET', path: '/auth/me', headers: auth })));
  results.push(await scenario('GET /events (1,001 events)', () => ({ method: 'GET', path: '/events', headers: auth })));
  results.push(await scenario('GET /events/:id', () => ({ method: 'GET', path: `/events/${ev.id}`, headers: auth })));
  results.push(await scenario('POST footprint (calculator, writes)', () => ({ method: 'POST', path: `/measurement/events/${ev.id}/footprints`, headers: auth, body: fpBody })));
  results.push(await scenario('GET footprints list', () => ({ method: 'GET', path: `/measurement/events/${ev.id}/footprints`, headers: auth })));
  results.push(await scenario('POST public survey response', () => ({ method: 'POST', path: `/public/surveys/${surveyToken}/responses`, body: { mode: 'bus', oneWayKm: 15 } })));
  results.push(await scenario('GET /exports/events.csv (1,001 rows)', () => ({ method: 'GET', path: '/exports/events.csv', headers: auth }), { concurrency: Math.min(CONCURRENCY, 10) }));
  results.push(await scenario('POST /auth/login (bcrypt)', () => ({ method: 'POST', path: '/auth/login', body: { email, password } }), { concurrency: Math.min(CONCURRENCY, 20) }));
  results.push(await scenario('Spike: GET /events at 4x concurrency', () => ({ method: 'GET', path: '/events', headers: auth }), { concurrency: CONCURRENCY * 4 }));

  await db.end();
  const failed = results.filter((r) => r.errors > 0);
  console.error(failed.length ? `\n${failed.length} scenario(s) had errors` : '\nno errors in any scenario');
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
