import { Pool } from 'pg';
import { randomUUID as uuidv4 } from 'crypto';
import { config } from '../config';
import { logger } from '../utils/logger';
import { audit } from '../utils/audit';
import { confirmOffsetPayment } from './carbon-offset.service';

import { paystack } from '../utils/paystack';

export interface InitializePaymentParams {
  organizationId: string;
  email: string;
  amount: number; // in kobo (smallest currency unit)
  planCode: string;
  currency?: string;
  metadata?: Record<string, any>;
}

export interface VerifyPaymentParams {
  reference: string;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  amount: number;
  currency: string;
  interval: string;
  features: string[];
  maxEvents: number;
  maxUsers: number;
}

/**
 * Initialize a payment transaction with Paystack
 */
export async function initializePayment(
  pool: Pool,
  params: InitializePaymentParams
): Promise<{ authorizationUrl: string; accessCode: string; reference: string }> {
  const reference = `ECO-${Date.now()}-${uuidv4().substring(0, 8)}`;
  
  try {
    // Get plan details
    const planResult = await pool.query(
      'SELECT * FROM subscription_plans WHERE code = $1 AND is_active = true',
      [params.planCode]
    );

    if (planResult.rows.length === 0) {
      throw new Error('Invalid subscription plan');
    }

    const plan = planResult.rows[0];

    // Create transaction record
    await pool.query(
      `INSERT INTO payment_transactions 
       (organization_id, reference, amount, currency, status, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        params.organizationId,
        reference,
        params.amount / 100, // Convert from kobo to naira for storage
        params.currency || 'NGN',
        'pending',
        JSON.stringify({ ...params.metadata, planCode: params.planCode }),
      ]
    );

    // Validate Paystack configuration
    if (!config.paystack.secretKey || config.paystack.secretKey === '') {
      throw new Error('Paystack secret key is not configured. Please contact support.');
    }

    // Initialize payment with Paystack
    logger.info('Initializing Paystack payment', {
      reference,
      amount: params.amount,
      email: params.email,
      planCode: params.planCode
    });

    const paystackResponse = await paystack.transaction.initialize({
      email: params.email,
      amount: params.amount,
      reference,
      currency: params.currency || 'NGN',
      callback_url: config.paystack.callbackUrl,
      metadata: {
        organizationId: params.organizationId,
        planCode: params.planCode,
        ...params.metadata,
      },
    });

    logger.info('Paystack response received', {
      status: paystackResponse.status,
      hasAuthUrl: !!paystackResponse.data?.authorization_url
    });

    if (!paystackResponse.status) {
      throw new Error(paystackResponse.message || 'Failed to initialize payment');
    }

    if (!paystackResponse.data?.authorization_url) {
      throw new Error('Paystack did not return an authorization URL');
    }

    logger.info('Payment initialized successfully', {
      reference,
      organizationId: params.organizationId,
      authUrl: paystackResponse.data.authorization_url
    });

    return {
      authorizationUrl: paystackResponse.data.authorization_url,
      accessCode: paystackResponse.data.access_code,
      reference: paystackResponse.data.reference,
    };
  } catch (error: any) {
    logger.error('Initialize payment error:', {
      error: error.message,
      stack: error.stack,
      reference,
      organizationId: params.organizationId
    });
    throw error;
  }
}

/**
 * Map a Paystack verification response to our transaction status. A charge only counts as
 * successful if Paystack says so AND the amount and currency match what we asked for.
 * Paystack amounts are in minor units (kobo/cents); ours are stored in major units.
 */
export function paymentStatusFromPaystack(
  data: { status?: string; amount?: number; currency?: string },
  transaction: { amount: number | string; currency?: string | null }
): 'success' | 'failed' | 'amount_mismatch' {
  if (data.status !== 'success') return 'failed';
  const expectedMinor = Math.round(Number(transaction.amount) * 100);
  if (Number(data.amount) !== expectedMinor) return 'amount_mismatch';
  if (transaction.currency && data.currency && transaction.currency.toUpperCase() !== String(data.currency).toUpperCase()) {
    return 'amount_mismatch';
  }
  return 'success';
}

/**
 * Verify a payment transaction with Paystack
 */
export async function verifyPayment(
  pool: Pool,
  params: VerifyPaymentParams
): Promise<{ success: boolean; transaction: any }> {
  try {
    // Verify with Paystack
    const paystackResponse = await paystack.transaction.verify(params.reference);

    if (!paystackResponse.status) {
      throw new Error('Payment verification failed');
    }

    const data = paystackResponse.data;

    const existing = await pool.query('SELECT * FROM payment_transactions WHERE reference = $1', [params.reference]);
    if (existing.rows.length === 0) {
      throw new Error('Transaction not found');
    }
    // Idempotent: the callback and webhook (and webhook retries) may all verify the same payment.
    if (existing.rows[0].status === 'success') {
      logger.info('Payment already verified', { reference: params.reference });
      return { success: true, transaction: existing.rows[0] };
    }

    const status = paymentStatusFromPaystack(data, existing.rows[0]);
    if (status === 'amount_mismatch') {
      logger.error('Paystack amount/currency does not match the transaction', {
        reference: params.reference, expected: existing.rows[0].amount, expectedCurrency: existing.rows[0].currency,
        receivedMinorUnits: data.amount, receivedCurrency: data.currency,
      });
    }

    // Update transaction in database (only if not already successful, to avoid double activation)
    const result = await pool.query(
      `UPDATE payment_transactions 
       SET status = $1, 
           paystack_reference = $2,
           payment_method = $3,
           channel = $4,
           paid_at = $5,
           paystack_response = $6,
           updated_at = CURRENT_TIMESTAMP
       WHERE reference = $7 AND status <> 'success'
       RETURNING *`,
      [
        status,
        data.reference,
        data.authorization?.authorization_code || null,
        data.channel,
        data.paid_at ? new Date(data.paid_at) : null,
        JSON.stringify(data),
        params.reference,
      ]
    );

    if (result.rows.length === 0) {
      // A concurrent verification won the race and already activated the subscription.
      const again = await pool.query('SELECT * FROM payment_transactions WHERE reference = $1', [params.reference]);
      return { success: again.rows[0]?.status === 'success', transaction: again.rows[0] };
    }

    const transaction = result.rows[0];

    // If payment successful, update subscription
    if (status === 'success') {
      await updateSubscriptionAfterPayment(pool, transaction, data);
    }

    logger.info('Payment verified', { reference: params.reference, status });

    return {
      success: status === 'success',
      transaction: result.rows[0],
    };
  } catch (error: any) {
    logger.error('Verify payment error:', error);
    throw error;
  }
}

/**
 * Update subscription after successful payment
 */
async function updateSubscriptionAfterPayment(
  pool: Pool,
  transaction: any,
  paystackData: any
): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const metadata = transaction.metadata || {};
    const planCode = metadata.planCode;

    if (!planCode) {
      throw new Error('Plan code not found in transaction metadata');
    }

    // Get plan details
    const planResult = await client.query(
      'SELECT * FROM subscription_plans WHERE code = $1',
      [planCode]
    );

    if (planResult.rows.length === 0) {
      throw new Error('Subscription plan not found');
    }

    const plan = planResult.rows[0];

    // Calculate next payment date
    const nextPaymentDate = new Date();
    if (plan.interval === 'yearly') {
      nextPaymentDate.setFullYear(nextPaymentDate.getFullYear() + 1);
    } else {
      nextPaymentDate.setMonth(nextPaymentDate.getMonth() + 1);
    }

    // Check if subscription exists
    const existingSubResult = await client.query(
      'SELECT * FROM subscriptions WHERE organization_id = $1 AND status = $2',
      [transaction.organization_id, 'active']
    );

    let subscriptionId: string;

    if (existingSubResult.rows.length > 0) {
      // Update existing subscription
      const updateResult = await client.query(
        `UPDATE subscriptions
         SET plan_code = $1,
             plan_name = $2,
             amount = $3,
             currency = $4,
             interval = $5,
             next_payment_date = $6,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7
         RETURNING id`,
        [plan.code, plan.name, plan.amount, plan.currency, plan.interval, nextPaymentDate, existingSubResult.rows[0].id]
      );
      subscriptionId = updateResult.rows[0].id;
    } else {
      // Create new subscription
      const insertResult = await client.query(
        `INSERT INTO subscriptions
         (organization_id, plan_code, plan_name, amount, currency, interval, status, next_payment_date, paystack_customer_code)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          transaction.organization_id,
          plan.code,
          plan.name,
          plan.amount,
          plan.currency,
          plan.interval,
          'active',
          nextPaymentDate,
          paystackData.customer?.customer_code || null,
        ]
      );
      subscriptionId = insertResult.rows[0].id;
    }

    // Link transaction to subscription
    await client.query(
      'UPDATE payment_transactions SET subscription_id = $1 WHERE id = $2',
      [subscriptionId, transaction.id]
    );

    // Update organization subscription tier and expiry
    // Map plan codes to subscription tiers
    const tierMap: Record<string, string> = {
      explorer: 'explorer',
      planner: 'planner',
      planner_monthly: 'planner',
      planner_yearly: 'planner',
      impact_leader: 'impact',
      impact_monthly: 'impact',
      impact_yearly: 'impact',
      enterprise: 'enterprise',
    };

    await client.query(
      `UPDATE organizations
       SET subscription_tier = $1,
           subscription_expires_at = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [tierMap[plan.code] || 'explorer', nextPaymentDate, transaction.organization_id]
    );

    await client.query('COMMIT');
    logger.info('Subscription updated after payment', { subscriptionId, organizationId: transaction.organization_id });
    await audit(null, 'subscription.activated', 'subscription', subscriptionId, { organizationId: transaction.organization_id, after: { plan: plan.code } });
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Update subscription error:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Handle Paystack webhook events
 */
export async function handleWebhook(
  pool: Pool,
  event: any
): Promise<void> {
  try {
    // Log webhook event
    await pool.query(
      `INSERT INTO webhook_events (event_type, paystack_event_id, payload)
       VALUES ($1, $2, $3)`,
      [event.event, event.data?.id || null, JSON.stringify(event)]
    );

    // Handle different event types
    switch (event.event) {
      case 'charge.success':
        await handleChargeSuccess(pool, event.data);
        break;
      case 'subscription.create':
      case 'subscription.disable':
      case 'subscription.enable':
        await handleSubscriptionEvent(pool, event);
        break;
      default:
        logger.info('Unhandled webhook event', { event: event.event });
    }

    // Mark webhook as processed
    await pool.query(
      `UPDATE webhook_events
       SET processed = true, processed_at = CURRENT_TIMESTAMP
       WHERE paystack_event_id = $1`,
      [event.data?.id]
    );
  } catch (error: any) {
    logger.error('Webhook handling error:', error);

    // Log error in webhook_events
    await pool.query(
      `UPDATE webhook_events
       SET error_message = $1
       WHERE paystack_event_id = $2`,
      [error.message, event.data?.id]
    );

    throw error;
  }
}

async function handleChargeSuccess(pool: Pool, data: any): Promise<void> {
  // Carbon credit purchases use their own reference prefix and flow (P3-01).
  if (typeof data.reference === 'string' && data.reference.startsWith('OFS-')) {
    await confirmOffsetPayment(data.reference, paystack.transaction.verify);
    return;
  }
  if (!data.reference) return;
  const known = await pool.query('SELECT 1 FROM payment_transactions WHERE reference = $1', [data.reference]);
  if (known.rows.length) {
    await verifyPayment(pool, { reference: data.reference });
    return;
  }
  // A reference we did not create: Paystack charging a recurring subscription.
  await handleRenewal(pool, data.reference);
}

/** End of the paid period that starts at `from`. */
export function periodEnd(from: Date, interval: string): Date {
  const d = new Date(from);
  if (interval === 'yearly') d.setUTCFullYear(d.getUTCFullYear() + 1); else d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}

/**
 * Recurring charge from Paystack: verify it with Paystack (never trust the webhook body),
 * match it to the organisation's active subscription by customer code, check the amount,
 * record it, and extend the plan by one period. Idempotent: the reference is unique.
 */
export async function handleRenewal(pool: Pool, reference: string): Promise<boolean> {
  const verified = await paystack.transaction.verify(reference);
  const tx = verified?.data;
  const customerCode = tx?.customer?.customer_code;
  if (!verified?.status || tx?.status !== 'success' || !customerCode) {
    logger.warn('Renewal not applied: payment not successful or no customer', { reference });
    return false;
  }
  const subs = await pool.query(
    `SELECT * FROM subscriptions WHERE paystack_customer_code = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1`,
    [customerCode]
  );
  const sub = subs.rows[0];
  if (!sub) { logger.warn('Renewal not applied: no active subscription for customer', { reference }); return false; }
  if (paymentStatusFromPaystack(tx, { amount: sub.amount, currency: sub.currency }) !== 'success') {
    logger.error('Renewal not applied: amount or currency differs from the subscription', { reference, subscriptionId: sub.id });
    return false;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO payment_transactions (organization_id, reference, amount, currency, status, paystack_reference, channel, paid_at, paystack_response, metadata)
       VALUES ($1, $2, $3, $4, 'success', $2, $5, $6, $7, $8)
       ON CONFLICT (reference) DO NOTHING RETURNING id`,
      [sub.organization_id, reference, sub.amount, sub.currency, tx.channel || null, tx.paid_at ? new Date(tx.paid_at) : new Date(),
        JSON.stringify(tx), JSON.stringify({ type: 'renewal', subscriptionId: sub.id })]
    );
    if (ins.rows.length === 0) { await client.query('ROLLBACK'); return true; } // already applied
    // Extend from whichever is later: the current period end or the payment date.
    const paidAt = tx.paid_at ? new Date(tx.paid_at) : new Date();
    const current = sub.next_payment_date ? new Date(sub.next_payment_date) : paidAt;
    const next = periodEnd(current > paidAt ? current : paidAt, sub.interval);
    await client.query('UPDATE subscriptions SET next_payment_date = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [next, sub.id]);
    await client.query('UPDATE organizations SET subscription_expires_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2', [next, sub.organization_id]);
    await client.query('COMMIT');
    logger.info('Subscription renewed', { subscriptionId: sub.id, organizationId: sub.organization_id, until: next.toISOString() });
    return true;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

async function handleSubscriptionEvent(pool: Pool, event: any): Promise<void> {
  logger.info('Subscription event received', { event: event.event, data: event.data });
  // Handle subscription lifecycle events
  // This can be extended based on your subscription management needs
}

/**
 * Get all subscription plans
 */
export async function getSubscriptionPlans(pool: Pool): Promise<SubscriptionPlan[]> {
  const result = await pool.query(
    'SELECT * FROM subscription_plans WHERE is_active = true ORDER BY display_order ASC, amount ASC'
  );

  return result.rows.map(row => ({
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    amount: parseFloat(row.amount),
    currency: row.currency,
    interval: row.interval,
    features: row.features,
    maxEvents: row.max_events,
    maxUsers: row.max_users,
  }));
}

/**
 * Get organization's active subscription
 */
export async function getOrganizationSubscription(
  pool: Pool,
  organizationId: string
): Promise<any> {
  const result = await pool.query(
    `SELECT s.*, sp.features, sp.max_events, sp.max_users
     FROM subscriptions s
     LEFT JOIN subscription_plans sp ON s.plan_code = sp.code
     WHERE s.organization_id = $1 AND s.status = 'active'
     ORDER BY s.created_at DESC
     LIMIT 1`,
    [organizationId]
  );

  return result.rows[0] || null;
}

/**
 * Get payment transactions for an organization
 */
export async function getOrganizationTransactions(
  pool: Pool,
  organizationId: string,
  limit: number = 50
): Promise<any[]> {
  const result = await pool.query(
    `SELECT * FROM payment_transactions
     WHERE organization_id = $1
     ORDER BY created_at DESC
     LIMIT $2`,
    [organizationId, limit]
  );

  return result.rows;
}

/**
 * Cancel subscription
 */
/** Raised when there is no self-service subscription to cancel (free plan, or an Enterprise contract). */
export class NoSubscriptionError extends Error {}
/** Raised when Paystack would not confirm that billing has stopped. */
export class BillingProviderError extends Error {}

/**
 * Stops billing for the organisation's active subscription and marks it cancelled, keeping the
 * plan until the end of the period already paid for. Nothing changes locally if Paystack refuses.
 */
async function endActiveSubscription(pool: Pool, organizationId: string): Promise<Date> {
  const { rows } = await pool.query(
    `SELECT id, paystack_subscription_code, paystack_email_token, next_payment_date
       FROM subscriptions WHERE organization_id = $1 AND status = 'active'
      ORDER BY created_at DESC LIMIT 1`,
    [organizationId]
  );
  if (rows.length === 0) throw new NoSubscriptionError('No active subscription');
  const sub = rows[0];

  if (sub.paystack_subscription_code && sub.paystack_email_token) {
    let stopped = false;
    try {
      const res = await paystack.subscription.disable(sub.paystack_subscription_code, sub.paystack_email_token);
      stopped = res.status === true;
    } catch (err) {
      logger.error('Paystack subscription disable failed', { organizationId, err });
    }
    if (!stopped) throw new BillingProviderError('Paystack did not confirm the cancellation');
  }

  const accessUntil: Date = sub.next_payment_date ? new Date(sub.next_payment_date) : new Date();
  await pool.query(
    `UPDATE subscriptions SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [sub.id]
  );
  // Keep the paid plan until the period ends; getActivePlan falls back to Explorer after that.
  await pool.query(
    `UPDATE organizations SET subscription_expires_at = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [organizationId, accessUntil.toISOString()]
  );
  return accessUntil;
}

export async function cancelSubscription(pool: Pool, organizationId: string): Promise<{ accessUntil: string }> {
  const accessUntil = await endActiveSubscription(pool, organizationId);
  logger.info('Subscription cancelled', { organizationId, accessUntil });
  await audit(null, 'subscription.cancelled', 'organization', organizationId, { organizationId, after: { accessUntil } });
  return { accessUntil: accessUntil.toISOString() };
}

/**
 * Downgrade to a lower plan. Billing for the current plan stops at Paystack and the current plan
 * stays until the end of the period already paid for. A lower paid plan then needs its own
 * checkout, because Paystack can only bill a plan the customer has authorised.
 */
export async function downgradeSubscription(
  pool: Pool,
  organizationId: string,
  userId: string,
  newPlanCode: string,
  reason: string
): Promise<{ success: boolean; error?: string; status?: number; accessUntil?: string; checkoutRequired?: boolean }> {
  const tierHierarchy: Record<string, number> = { explorer: 0, free: 0, planner: 1, impact: 2, impact_leader: 2, enterprise: 3 };
  const tierMap: Record<string, string> = { explorer: 'explorer', planner: 'planner', impact_leader: 'impact', enterprise: 'enterprise' };

  const org = await pool.query('SELECT subscription_tier FROM organizations WHERE id = $1', [organizationId]);
  if (org.rows.length === 0) return { success: false, status: 404, error: 'Organization not found' };
  const currentTier = org.rows[0].subscription_tier || 'explorer';

  const plan = await pool.query('SELECT code, amount FROM subscription_plans WHERE code = $1 AND is_active = true', [newPlanCode]);
  if (plan.rows.length === 0) return { success: false, status: 400, error: 'Invalid subscription plan' };
  const newTier = tierMap[plan.rows[0].code] || 'explorer';

  if ((tierHierarchy[newTier] ?? 0) >= (tierHierarchy[currentTier] ?? 0)) {
    return { success: false, status: 400, error: 'This is not a downgrade. Please use the upgrade flow.' };
  }
  const recent = await pool.query('SELECT get_recent_downgrade_count($1) as count', [organizationId]);
  if (Number(recent.rows[0].count) >= 3) {
    return { success: false, status: 400, error: 'You have reached the maximum number of downgrades (3) in the last 12 months. Please contact support.' };
  }

  let accessUntil: Date;
  try {
    accessUntil = await endActiveSubscription(pool, organizationId);
  } catch (err) {
    if (err instanceof NoSubscriptionError) {
      return { success: false, status: 400, error: 'There is no self-service subscription to change. Enterprise contracts are changed through your EcobServe contact.' };
    }
    if (err instanceof BillingProviderError) {
      return { success: false, status: 502, error: 'We could not confirm the change with Paystack, so nothing was changed. Please try again shortly.' };
    }
    throw err;
  }

  await pool.query(
    `INSERT INTO subscription_changes (organization_id, user_id, from_tier, to_tier, change_type, reason)
     VALUES ($1, $2, $3, $4, 'downgrade', $5)`,
    [organizationId, userId, currentTier, newTier, reason]
  );
  await pool.query(
    `UPDATE organizations SET downgrade_count = downgrade_count + 1, last_downgrade_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [organizationId]
  );

  await audit(null, 'subscription.downgraded', 'organization', organizationId, { userId, organizationId, after: { from: currentTier, to: newTier, accessUntil } });
  logger.info('Subscription downgrade scheduled', { organizationId, from: currentTier, to: newTier, accessUntil });
  return { success: true, accessUntil: accessUntil.toISOString(), checkoutRequired: Number(plan.rows[0].amount) > 0 };
}

