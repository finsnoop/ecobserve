import { query } from '../config/database';

/** organizations.subscription_tier → subscription_plans.code */
const TIER_PLAN_CODE: Record<string, string> = {
  explorer: 'explorer',
  free: 'explorer',
  planner: 'planner',
  impact: 'impact_leader',
  impact_leader: 'impact_leader',
  enterprise: 'enterprise',
};

export interface ActivePlan {
  planCode: string;
  planName: string;
  maxEvents: number;
  maxUsers: number;
  features: string[];
  amount: number;
  currency: string;
  interval: string;
  status: string;
  nextPaymentDate: string | null;
  /** Where the plan came from: a paid subscription row, or the organisation's tier (set by an admin or enterprise contract). */
  source: 'subscription' | 'organization' | 'default';
}

const EXPLORER: ActivePlan = {
  planCode: 'explorer',
  planName: 'Explorer',
  maxEvents: 1,
  maxUsers: 1,
  features: [
    'Event Footprint Calculator (1 event/month)',
    'Basic carbon, water, waste calculations',
    'Simple sustainability score',
    'Basic recommendations',
    'FAQ & Resources access',
  ],
  amount: 0,
  currency: 'ZAR',
  interval: 'monthly',
  status: 'active',
  nextPaymentDate: null,
  source: 'default',
};

/**
 * The plan whose limits apply to an organisation.
 * An active subscription wins. Otherwise the organisation's tier is used (unless it has expired),
 * so limits always match the tier that feature access is checked against.
 */
export async function getActivePlan(organizationId: string): Promise<ActivePlan> {
  const subs = await query<any>(
    `SELECT s.plan_code, s.plan_name, s.status, s.next_payment_date,
            sp.max_events, sp.max_users, sp.features, sp.amount, sp.currency, sp.interval
     FROM subscriptions s
     LEFT JOIN subscription_plans sp ON s.plan_code = sp.code
     WHERE s.organization_id = $1 AND s.status = 'active'
     ORDER BY s.created_at DESC
     LIMIT 1`,
    [organizationId]
  );
  if (subs.length > 0 && subs[0].max_events !== null && subs[0].max_events !== undefined) {
    const s = subs[0];
    return {
      planCode: s.plan_code,
      planName: s.plan_name,
      maxEvents: s.max_events,
      maxUsers: s.max_users,
      features: s.features || [],
      amount: parseFloat(String(s.amount ?? 0)),
      currency: s.currency || 'ZAR',
      interval: s.interval || 'monthly',
      status: s.status,
      nextPaymentDate: s.next_payment_date || null,
      source: 'subscription',
    };
  }

  const orgs = await query<{ subscription_tier: string | null; subscription_expires_at: string | null }>(
    'SELECT subscription_tier, subscription_expires_at FROM organizations WHERE id = $1',
    [organizationId]
  );
  const org = orgs[0];
  const code = org?.subscription_tier ? TIER_PLAN_CODE[org.subscription_tier] : undefined;
  const expired = org?.subscription_expires_at ? new Date(org.subscription_expires_at) < new Date() : false;
  if (!code || code === 'explorer' || expired) return { ...EXPLORER };

  const plans = await query<any>(
    'SELECT code, name, max_events, max_users, features, amount, currency, interval FROM subscription_plans WHERE code = $1',
    [code]
  );
  if (!plans.length) return { ...EXPLORER };
  const p = plans[0];
  return {
    planCode: p.code,
    planName: p.name,
    maxEvents: p.max_events,
    maxUsers: p.max_users,
    features: p.features || [],
    amount: parseFloat(String(p.amount ?? 0)),
    currency: p.currency || 'ZAR',
    interval: p.interval || 'monthly',
    status: 'active',
    nextPaymentDate: null,
    source: 'organization',
  };
}
