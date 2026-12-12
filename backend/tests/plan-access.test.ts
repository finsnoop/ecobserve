import { describe, it, expect, vi, beforeEach } from 'vitest';

// --- Paystack and the database are mocked; renewal logic runs for real. ---
const verify = vi.fn();
vi.mock('../src/utils/paystack', () => ({ paystack: { transaction: { verify: (...a: any[]) => verify(...a) } } }));
vi.mock('../src/config/database', () => ({ query: vi.fn(async () => []), pool: {} }));

import { effectiveTier, upgradeRequired } from '../src/middleware/subscription';
import { handleRenewal, periodEnd } from '../src/services/payment.service';

describe('plan access wording', () => {
  it('a paid plan that has ended counts as Explorer', () => {
    expect(effectiveTier('planner', '2020-01-01T00:00:00Z')).toEqual({ tier: 'explorer', endedTier: 'planner', endedAt: '2020-01-01T00:00:00.000Z' });
    expect(effectiveTier('planner', '2999-01-01T00:00:00Z')).toEqual({ tier: 'planner' });
    expect(effectiveTier('explorer', '2020-01-01T00:00:00Z')).toEqual({ tier: 'explorer' });
    expect(effectiveTier(null, null)).toEqual({ tier: 'explorer' });
  });

  it('says which plan includes the feature and asks to upgrade, never "expired"', () => {
    const b = upgradeRequired('impact', { tier: 'planner' });
    expect(b.code).toBe('upgrade_required');
    expect(b.message).toBe('This feature is included in the Impact Leader plan and above. Upgrade your plan to use it.');
    const ended = upgradeRequired('impact', effectiveTier('impact', '2026-11-30T00:00:00Z'));
    expect(ended.message).toMatch(/Upgrade your plan to use it\. Your Impact Leader plan ended on 30 November 2026, so your organisation is on Explorer\./);
    expect(JSON.stringify(ended)).not.toMatch(/expired/i);
  });
});

describe('Paystack subscription renewals', () => {
  type Row = Record<string, any>;
  let tx: Row[]; let subs: Row[]; let orgs: Row[];
  const sql: string[] = [];
  const client = {
    query: vi.fn(async (q: string, p: any[] = []) => {
      sql.push(q);
      if (q.startsWith('INSERT INTO payment_transactions')) {
        if (tx.some((t) => t.reference === p[1])) return { rows: [] };
        tx.push({ reference: p[1], organization_id: p[0] }); return { rows: [{ id: 'x' }] };
      }
      if (q.startsWith('UPDATE subscriptions')) { subs[0].next_payment_date = p[0]; return { rows: [] }; }
      if (q.startsWith('UPDATE organizations')) { orgs[0].subscription_expires_at = p[0]; return { rows: [] }; }
      return { rows: [] };
    }),
    release: vi.fn(),
  };
  const pool: any = {
    query: vi.fn(async (q: string) => (q.includes('FROM subscriptions') ? { rows: subs.filter((s) => s.status === 'active') } : { rows: [] })),
    connect: vi.fn(async () => client),
  };

  beforeEach(() => {
    tx = []; sql.length = 0;
    subs = [{ id: 's1', organization_id: 'o1', amount: '499.00', currency: 'ZAR', interval: 'monthly', status: 'active', next_payment_date: '2026-12-01T00:00:00Z', paystack_customer_code: 'CUS_1' }];
    orgs = [{ id: 'o1', subscription_expires_at: '2026-12-01T00:00:00Z' }];
    verify.mockReset();
  });

  const ok = { status: true, data: { status: 'success', amount: 49900, currency: 'ZAR', paid_at: '2026-12-01T06:00:00Z', channel: 'card', customer: { customer_code: 'CUS_1' } } };

  it('a verified renewal extends the plan by one period, once', async () => {
    verify.mockResolvedValue(ok);
    expect(await handleRenewal(pool, 'PSK_RENEW_1')).toBe(true);
    expect(new Date(orgs[0].subscription_expires_at).toISOString()).toBe('2027-01-01T06:00:00.000Z');
    // The same webhook again (Paystack retries) changes nothing.
    const before = orgs[0].subscription_expires_at;
    expect(await handleRenewal(pool, 'PSK_RENEW_1')).toBe(true);
    expect(orgs[0].subscription_expires_at).toBe(before);
  });

  it('wrong amount, failed charge or unknown customer does not extend', async () => {
    verify.mockResolvedValue({ ...ok, data: { ...ok.data, amount: 100 } });
    expect(await handleRenewal(pool, 'A')).toBe(false);
    verify.mockResolvedValue({ ...ok, data: { ...ok.data, status: 'failed' } });
    expect(await handleRenewal(pool, 'B')).toBe(false);
    verify.mockResolvedValue({ ...ok, data: { ...ok.data, customer: { customer_code: 'CUS_OTHER' } } });
    subs[0].status = 'cancelled';
    expect(await handleRenewal(pool, 'C')).toBe(false);
    expect(orgs[0].subscription_expires_at).toBe('2026-12-01T00:00:00Z');
  });

  it('yearly plans extend by a year', () => {
    expect(periodEnd(new Date('2026-12-01T00:00:00Z'), 'yearly').toISOString()).toBe('2027-12-01T00:00:00.000Z');
  });
});
