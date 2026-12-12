import { query, transaction } from '../config/database';
import { invalidateCachePattern, getCache, setCache } from '../config/redis';
import { logger } from '../utils/logger';

export interface EventInput {
  name: string;
  description?: string;
  eventType?: string;
  startDate?: string;
  endDate?: string;
  location?: string;
  attendeeCount?: number;
  /** ISO 3166-1 alpha-2; selects the grid factor in detailed measurement. */
  countryCode?: string;
  status?: string;
  isPublic?: boolean;
}

export interface CostDataInput {
  venueCost: number;
  energyCost: number;
  cateringCost: number;
  transportCost: number;
  materialsCost: number;
  wasteDisposalCost: number;
  region: string;
  results?: any;
}

/** Upper bound on one events list response. */
export const MAX_EVENT_LIST = 2000;

export async function getEvents(organizationId: string, filters?: any) {
  const cacheKey = `events:${organizationId}:${JSON.stringify(filters || {})}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  // Each event comes with its latest footprint (sourced engine, methodology v2), if any.
  // Only the columns list screens use: the full row (descriptions, weather and benchmark JSON,
  // monitoring fields) roughly doubled the payload and is available from GET /events/:id.
  let sql = `SELECT e.id, e.name, e.event_type, e.category, e.status, e.start_date, e.end_date, e.event_date,
                    e.location, e.country_code, e.attendee_count, e.client_id, e.created_at, e.updated_at,
                    fp.mode AS latest_footprint_mode, fp.total_kg AS latest_footprint_kg,
                    fp.per_attendee_kg AS latest_per_attendee_kg, fp.data_quality_score AS latest_data_quality,
                    fp.created_at AS latest_footprint_at
             FROM events e
             LEFT JOIN LATERAL (
               SELECT f.mode, f.total_kg, f.per_attendee_kg, f.data_quality_score, f.created_at
               FROM event_footprints f
               WHERE f.event_id = e.id
               ORDER BY f.created_at DESC
               LIMIT 1
             ) fp ON true
             WHERE e.organization_id = $1`;
  const params: any[] = [organizationId];
  let paramIndex = 2;

  if (filters?.status) {
    sql += ` AND e.status = $${paramIndex++}`;
    params.push(filters.status);
  }

  sql += ' ORDER BY e.created_at DESC';

  // Bounded: a junk or negative limit falls back to the cap instead of reaching SQL.
  const limit = Number.isInteger(filters?.limit) && filters.limit > 0 ? Math.min(filters.limit, MAX_EVENT_LIST) : MAX_EVENT_LIST;
  sql += ` LIMIT $${paramIndex++}`;
  params.push(limit);

  const events = await query(sql, params);
  await setCache(cacheKey, events, 300);
  return events;
}

export async function getEventById(eventId: string, organizationId: string) {
  const events = await query(
    `SELECT e.*, 
            ec.venue_cost, ec.energy_cost, ec.catering_cost, ec.transport_cost, ec.materials_cost,
            ec.waste_disposal_cost, ec.region, ec.traditional_total, ec.sustainable_total, ec.total_savings
     FROM events e
     LEFT JOIN event_costs ec ON e.id = ec.event_id
     WHERE e.id = $1 AND e.organization_id = $2`,
    [eventId, organizationId]
  );
  return events[0] || null;
}

/** Thrown when creating the event would exceed the organisation's monthly plan limit. */
export class EventLimitError extends Error {
  constructor(public limit: number, public current: number) { super('Subscription limit reached'); }
}

/**
 * Creates an event. When maxEventsPerMonth is given (not -1), the limit is checked inside the
 * transaction under a per-organisation lock, so parallel requests cannot all pass the check.
 */
export async function createEvent(organizationId: string, userId: string, input: EventInput, maxEventsPerMonth?: number) {
  return transaction(async (client) => {
    if (maxEventsPerMonth !== undefined && maxEventsPerMonth !== -1) {
      await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`event-limit:${organizationId}`]);
      const counted = await client.query(
        "SELECT COUNT(*)::int AS n FROM events WHERE organization_id = $1 AND created_at >= date_trunc('month', NOW())",
        [organizationId]
      );
      if (counted.rows[0].n >= maxEventsPerMonth) throw new EventLimitError(maxEventsPerMonth, counted.rows[0].n);
    }
    const result = await client.query(
      `INSERT INTO events (organization_id, created_by, name, description, event_type, start_date, end_date, location, attendee_count, status, is_public, country_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [organizationId, userId, input.name, input.description, input.eventType, input.startDate, input.endDate, input.location, input.attendeeCount || 0, input.status || 'draft', input.isPublic || false, input.countryCode || null]
    );

    await invalidateCachePattern(`events:${organizationId}:*`);
    return result.rows[0];
  });
}

export async function updateEvent(eventId: string, organizationId: string, input: Partial<EventInput>) {
  const fields: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  const allowedFields = ['name', 'description', 'event_type', 'start_date', 'end_date', 'location', 'attendee_count', 'status', 'is_public', 'country_code'];
  const inputMap: Record<string, string> = { eventType: 'event_type', startDate: 'start_date', endDate: 'end_date', attendeeCount: 'attendee_count', isPublic: 'is_public', countryCode: 'country_code' };

  for (const [key, value] of Object.entries(input)) {
    const dbField = inputMap[key] || key;
    if (allowedFields.includes(dbField) && value !== undefined) {
      fields.push(`${dbField} = $${paramIndex++}`);
      values.push(value);
    }
  }

  if (fields.length === 0) return null;

  fields.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(eventId, organizationId);

  const result = await query(
    `UPDATE events SET ${fields.join(', ')} WHERE id = $${paramIndex++} AND organization_id = $${paramIndex} RETURNING *`,
    values
  );

  await invalidateCachePattern(`events:${organizationId}:*`);
  return result[0] || null;
}

export async function deleteEvent(eventId: string, organizationId: string) {
  const result = await query(
    'DELETE FROM events WHERE id = $1 AND organization_id = $2 RETURNING id',
    [eventId, organizationId]
  );
  await invalidateCachePattern(`events:${organizationId}:*`);
  return result.length > 0;
}

/** The quick-estimate payload is missing a section; the caller should get 400, not 500. */

