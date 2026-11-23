import { describe, it, expect, vi, beforeEach } from 'vitest';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../src/config/database', () => ({ query, pool: {}, transaction: vi.fn() }));

import { getActivePlan } from '../src/services/plan.service';

const planRow = (code: string, maxEvents: number) => ({ code, name: code, max_events: maxEvents, max_users: -1, features: [], amount: 0, currency: 'ZAR', interval: 'monthly' });

describe('getActivePlan', () => {
  beforeEach(() => query.mockReset());

  it('uses an active paid subscription first', async () => {
    query.mockResolvedValueOnce([{ plan_code: 'planner', plan_name: 'Planner', status: 'active', next_payment_date: null, max_events: 6, max_users: 3, features: ['x'], amount: '499.00', currency: 'ZAR', interval: 'monthly' }]);
    const p = await getActivePlan('org');
    expect(p).toMatchObject({ planCode: 'planner', maxEvents: 6, amount: 499, source: 'subscription' });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("falls back to the organisation's tier when there is no subscription row", async () => {
    query
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ subscription_tier: 'enterprise', subscription_expires_at: null }])
      .mockResolvedValueOnce([planRow('enterprise', -1)]);
    const p = await getActivePlan('org');
    expect(p).toMatchObject({ planCode: 'enterprise', maxEvents: -1, source: 'organization' });
    expect(query.mock.calls[2][1]).toEqual(['enterprise']);
  });

  it('maps the impact tier to the impact_leader plan', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ subscription_tier: 'impact', subscription_expires_at: null }]).mockResolvedValueOnce([planRow('impact_leader', -1)]);
    expect((await getActivePlan('org')).planCode).toBe('impact_leader');
  });

  it('uses Explorer when the tier has expired', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ subscription_tier: 'enterprise', subscription_expires_at: '2020-01-01T00:00:00Z' }]);
    expect(await getActivePlan('org')).toMatchObject({ planCode: 'explorer', maxEvents: 1, source: 'default' });
  });

  it('uses Explorer for explorer organisations', async () => {
    query.mockResolvedValueOnce([]).mockResolvedValueOnce([{ subscription_tier: 'explorer', subscription_expires_at: null }]);
    expect((await getActivePlan('org')).planCode).toBe('explorer');
    expect(query).toHaveBeenCalledTimes(2);
  });
});
