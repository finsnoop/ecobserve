import { query, transaction } from '../config/database';
import { logger } from '../utils/logger';

interface CarbonOffset {
  id: number;
  projectName: string;
  projectType: string;
  location: string;
  certification: string;
  pricePerTonZar: number;
  availableTons: number;
  description: string;
  imageUrl?: string;
}

interface OffsetPurchase {
  eventId: string;
  organizationId: string;
  offsetId: number;
  tonsPurchased: number;
  totalCostZar: number;
}

/**
 * Get all available carbon offset projects
 */
export async function getAvailableOffsets(filters?: {
  projectType?: string;
  maxPrice?: number;
  certification?: string;
}): Promise<CarbonOffset[]> {
  try {
    let sql = 'SELECT * FROM carbon_offsets WHERE is_active = true AND available_tons > 0 AND registry_project_id IS NOT NULL';
    const params: any[] = [];
    let paramCount = 0;

    if (filters?.projectType) {
      paramCount++;
      sql += ` AND project_type = $${paramCount}`;
      params.push(filters.projectType);
    }

    if (filters?.maxPrice) {
      paramCount++;
      sql += ` AND price_per_ton_zar <= $${paramCount}`;
      params.push(filters.maxPrice);
    }

    if (filters?.certification) {
      paramCount++;
      sql += ` AND certification = $${paramCount}`;
      params.push(filters.certification);
    }

    sql += ' ORDER BY price_per_ton_zar ASC';

    const offsets = await query<CarbonOffset>(sql, params);
    return offsets;

  } catch (error) {
    logger.error('Failed to fetch carbon offsets:', error);
    throw new Error('Failed to fetch carbon offsets');
  }
}

/**
 * Get offset purchases for an event
 */
export async function getEventOffsetPurchases(eventId: string, organizationId: string): Promise<any[]> {
  try {
    const purchases = await query(
      `SELECT 
        op.*,
        co.project_name,
        co.project_type,
        co.location,
        co.certification
      FROM offset_purchases op
      JOIN carbon_offsets co ON op.offset_id = co.id
      WHERE op.event_id = $1 AND op.organization_id = $2
      ORDER BY op.created_at DESC`,
      [eventId, organizationId]
    );

    return purchases;

  } catch (error) {
    logger.error('Failed to fetch offset purchases:', error);
    throw new Error('Failed to fetch offset purchases');
  }
}

/**
 * Get offset purchases for an organization
 */
export async function getOrganizationOffsetPurchases(organizationId: string): Promise<any[]> {
  try {
    const purchases = await query(
      `SELECT 
        op.*,
        co.project_name,
        co.project_type,
        co.location,
        co.certification,
        e.name as event_name
      FROM offset_purchases op
      JOIN carbon_offsets co ON op.offset_id = co.id
      JOIN events e ON op.event_id = e.id
      WHERE op.organization_id = $1
      ORDER BY op.created_at DESC`,
      [organizationId]
    );

    return purchases;

  } catch (error) {
    logger.error('Failed to fetch organization offset purchases:', error);
    throw new Error('Failed to fetch organization offset purchases');
  }
}

/**
 * Seed initial carbon offset projects
 */
export async function seedCarbonOffsets(): Promise<void> {
  // Offset projects are only offered with a real registry record (registry, registry_project_id).
  logger.info('Offset seed skipped: projects are added individually with their registry IDs.');
}


// =====================================================================================
// Paid purchase flow (production plan P3-01; design in production/OFFSET_FLOW_DESIGN.md)
// pending (reserved, awaiting payment) -> paid -> retired (registry serial recorded)
// pending -> failed (payment failed or reservation expired; stock released)
// =====================================================================================

export class OffsetError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const RESERVATION_HOURS = 24;

/** Tonnes already committed for an event (pending, paid or retired). */
async function committedTons(client: any, eventId: string): Promise<number> {
  const r = await client.query(
    `SELECT COALESCE(SUM(tons_purchased), 0)::float AS t FROM offset_purchases WHERE event_id = $1 AND status IN ('pending', 'paid', 'retired')`,
    [eventId]
  );
  return Number(r.rows[0].t);
}

/**
 * Step 1: reserve credits and create a Paystack payment. Returns the Paystack URL.
 * Tonnes are capped at the event's latest measured footprint minus credits already committed.
 */
export async function startOffsetPurchase(
  params: { eventId: string; organizationId: string; userId: string; email: string; offsetId: number; tonsPurchased: number },
  deps: { initialize: (body: Record<string, unknown>) => Promise<any>; callbackUrl: string }
) {
  const tons = Number(params.tonsPurchased);
  if (!Number.isFinite(tons) || tons <= 0 || Math.round(tons * 1000) !== tons * 1000) {
    throw new OffsetError('tonsPurchased must be a positive number with at most 3 decimal places');
  }
  const measured = await query<{ total_kg: number }>(
    `SELECT total_kg FROM event_footprints WHERE event_id = $1 AND organization_id = $2 AND mode = 'measure' ORDER BY created_at DESC LIMIT 1`,
    [params.eventId, params.organizationId]
  );
  if (!measured.length) throw new OffsetError('Save a Measure calculation for this event before buying credits');
  const capTons = Number(measured[0].total_kg) / 1000;

  const reference = `OFS-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const reserved = await transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [params.eventId]);
    const already = await committedTons(client, params.eventId);
    if (already + tons > capTons + 1e-9) {
      throw new OffsetError(`Credits are capped at the measured footprint (${capTons.toFixed(3)} t); ${already.toFixed(3)} t already committed.`);
    }
    const stock = await client.query(
      `UPDATE carbon_offsets SET available_tons = available_tons - $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2 AND is_active = true AND registry_project_id IS NOT NULL AND available_tons >= $1
        RETURNING price_per_ton_zar, project_name`,
      [tons, params.offsetId]
    );
    if (!stock.rows.length) throw new OffsetError('This project is not available or does not have enough credits', 409);
    const total = Math.round(tons * Number(stock.rows[0].price_per_ton_zar) * 100) / 100;
    const ins = await client.query(
      `INSERT INTO offset_purchases (event_id, organization_id, offset_id, tons_purchased, total_cost_zar, status, payment_reference, reserved_until, created_by)
       VALUES ($1, $2, $3, $4, $5, 'pending', $6, NOW() + INTERVAL '${RESERVATION_HOURS} hours', $7) RETURNING id`,
      [params.eventId, params.organizationId, params.offsetId, tons, total, reference, params.userId]
    );
    return { purchaseId: ins.rows[0].id as number, total, project: stock.rows[0].project_name as string };
  });

  let init;
  try {
    init = await deps.initialize({
      email: params.email,
      amount: Math.round(reserved.total * 100),
      currency: 'ZAR',
      reference,
      callback_url: deps.callbackUrl,
      metadata: { type: 'offset', purchaseId: reserved.purchaseId, organizationId: params.organizationId, eventId: params.eventId },
    });
  } catch {
    init = null;
  }
  if (!init?.status || !init?.data?.authorization_url) {
    await failPurchase(reserved.purchaseId, 'payment_initialisation_failed');
    throw new OffsetError('Payment could not be started. Please try again.', 502);
  }
  logger.info('Offset purchase reserved', { purchaseId: reserved.purchaseId, tons, reference });
  return { purchaseId: reserved.purchaseId, authorizationUrl: init.data.authorization_url as string, reference, totalZar: reserved.total };
}

/** Mark a pending purchase failed and release its credits (idempotent). */
export async function failPurchase(purchaseId: number, reason: string) {
  await transaction(async (client) => {
    const p = await client.query(
      `UPDATE offset_purchases SET status = 'failed', metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('failure', $2::text)
        WHERE id = $1 AND status = 'pending' RETURNING offset_id, tons_purchased`,
      [purchaseId, reason]
    );
    if (p.rows.length) {
      await client.query('UPDATE carbon_offsets SET available_tons = available_tons + $1 WHERE id = $2', [p.rows[0].tons_purchased, p.rows[0].offset_id]);
    }
  });
}

/**
 * Step 2 (Paystack webhook, signature already verified): confirm payment with Paystack and the
 * expected amount, then mark paid. Idempotent.
 */
export async function confirmOffsetPayment(reference: string, verify: (ref: string) => Promise<any>) {
  const rows = await query<any>('SELECT * FROM offset_purchases WHERE payment_reference = $1', [reference]);
  const p = rows[0];
  if (!p) throw new OffsetError('Unknown offset payment reference', 404);
  if (p.status === 'paid' || p.status === 'retired') return p.status;
  const v = await verify(reference);
  const ok = v?.status && v.data?.status === 'success' && Number(v.data.amount) === Math.round(Number(p.total_cost_zar) * 100)
    && String(v.data.currency || 'ZAR').toUpperCase() === 'ZAR';
  if (!ok) {
    await failPurchase(p.id, v?.data?.status === 'success' ? 'amount_mismatch' : 'payment_failed');
    return 'failed';
  }
  await query(`UPDATE offset_purchases SET status = 'paid', paid_at = NOW() WHERE id = $1 AND status = 'pending'`, [p.id]);
  logger.info('Offset purchase paid', { purchaseId: p.id });
  return 'paid';
}

/** Step 3 (EcobServe administrator): record the registry retirement. Only from 'paid'. */
export async function recordRetirement(purchaseId: number, serial: string, url: string) {
  const s = String(serial || '').trim();
  if (!s) throw new OffsetError('Registry retirement serial is required');
  if (!/^https:\/\//.test(String(url || ''))) throw new OffsetError('A https link to the registry retirement record is required');
  const r = await query<any>(
    `UPDATE offset_purchases SET status = 'retired', retired_at = NOW(), registry_retirement_serial = $2, registry_retirement_url = $3
      WHERE id = $1 AND status = 'paid' RETURNING id`,
    [purchaseId, s.slice(0, 255), url]
  );
  if (!r.length) throw new OffsetError('Only paid purchases can be marked as retired', 409);
}

/** Release reservations that were never paid (run daily with the retention job). */
export async function releaseExpiredReservations(): Promise<number> {
  const expired = await query<{ id: number }>(`SELECT id FROM offset_purchases WHERE status = 'pending' AND reserved_until < NOW()`);
  for (const e of expired) await failPurchase(e.id, 'reservation_expired');
  return expired.length;
}
