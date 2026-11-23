/** Integration: paid carbon credit flow against the real database (Paystack stubbed). */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';

const d = process.env.INTEGRATION === '1' ? describe : describe.skip;
let app: any; let pool: any; let redis: any; let svc: any;
let orgId: string; let userId: string; let eventId: string; let projectId: number;

d('carbon credit purchases (P3-01)', () => {
  beforeAll(async () => {
    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    svc = await import('../../src/services/carbon-offset.service');
    await redis.flushdb();
    const reg = await request(app).post('/api/auth/register').send({ email: `off-${randomUUID().slice(0, 6)}@example.test`, password: 'Correct-Horse-9-Battery!', firstName: 'O', lastName: 'F', organizationName: 'Offset Org' });
    orgId = reg.body.organization.id; userId = reg.body.user.id;
    eventId = (await pool.query("INSERT INTO events (organization_id, created_by, name) VALUES ($1, $2, 'Credit Event') RETURNING id", [orgId, userId])).rows[0].id;
    await pool.query(`INSERT INTO event_footprints (event_id, organization_id, mode, engine_version, factor_set_version, inputs, results, total_kg)
                      VALUES ($1, $2, 'measure', '2.0', '2026.2', '{}', '{}', 5000)`, [eventId, orgId]);
    projectId = (await pool.query(`INSERT INTO carbon_offsets (project_name, project_type, location, certification, price_per_ton_zar, available_tons, registry, registry_project_id, registry_url, is_active)
      VALUES ($1, 'cookstoves', 'Rwanda', 'Gold Standard', 200, 100, 'Gold Standard', 'GS1234', 'https://registry.goldstandard.org/projects/details/1234', true) RETURNING id`, [`Test project ${randomUUID().slice(0, 6)}`])).rows[0].id;
  });
  afterAll(async () => { await pool?.end(); redis?.disconnect(); });

  const ok = (body: any) => Promise.resolve({ status: true, data: { authorization_url: `https://checkout.paystack.test/${body.reference}` } });
  const start = (tons: number, init = ok) => svc.startOffsetPurchase({ eventId, organizationId: orgId, userId, email: 'x@example.test', offsetId: projectId, tonsPurchased: tons }, { initialize: init, callbackUrl: 'https://app.test/cb' });
  const stock = async () => Number((await pool.query('SELECT available_tons FROM carbon_offsets WHERE id = $1', [projectId])).rows[0].available_tons);

  it('caps credits at the measured footprint (5 t)', async () => {
    await expect(start(6)).rejects.toThrow(/capped at the measured footprint/);
  });

  it('reserves, takes payment with an amount check, and records a registry retirement', async () => {
    const r = await start(2);
    expect(r.authorizationUrl).toMatch(/^https:\/\/checkout/);
    expect(r.totalZar).toBe(400);
    expect(await stock()).toBe(98);
    // Wrong amount -> failed and stock released
    expect(await svc.confirmOffsetPayment(r.reference, async () => ({ status: true, data: { status: 'success', amount: 100, currency: 'ZAR' } }))).toBe('failed');
    expect(await stock()).toBe(100);

    const r2 = await start(2);
    const verify = async () => ({ status: true, data: { status: 'success', amount: 40000, currency: 'ZAR' } });
    expect(await svc.confirmOffsetPayment(r2.reference, verify)).toBe('paid');
    expect(await svc.confirmOffsetPayment(r2.reference, verify)).toBe('paid'); // idempotent
    await expect(svc.recordRetirement(r2.purchaseId, '', 'https://x')).rejects.toThrow(/serial/);
    await svc.recordRetirement(r2.purchaseId, 'GS1-1-RW-GS1234-1-2026-000001-000002', 'https://registry.goldstandard.org/credit-blocks/details/1');
    const row = (await pool.query('SELECT status, registry_retirement_serial FROM offset_purchases WHERE id = $1', [r2.purchaseId])).rows[0];
    expect(row.status).toBe('retired');
    // 2 t retired + another 3 t is the maximum; 3.001 t is refused
    await expect(start(3.001)).rejects.toThrow(/capped/);
  });

  it('releases unpaid reservations after they expire, and on Paystack failure', async () => {
    const r = await start(1);
    expect(await stock()).toBe(97);
    await pool.query("UPDATE offset_purchases SET reserved_until = NOW() - INTERVAL '1 minute' WHERE id = $1", [r.purchaseId]);
    expect(await svc.releaseExpiredReservations()).toBeGreaterThanOrEqual(1);
    expect(await stock()).toBe(98);
    await expect(start(1, () => Promise.reject(new Error('down')))).rejects.toThrow(/could not be started/);
    expect(await stock()).toBe(98);
  });
});
