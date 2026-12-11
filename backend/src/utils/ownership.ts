import { query } from '../config/database';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * True only when the event exists, is not deleted, and belongs to the organization.
 * Use before any read or write keyed by an event id taken from the request.
 */
export async function eventBelongsToOrg(eventId: unknown, organizationId: unknown): Promise<boolean> {
  if (!isUuid(eventId) || !isUuid(organizationId)) return false;
  const rows = await query(
    'SELECT 1 FROM events WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL',
    [eventId, organizationId]
  );
  return rows.length > 0;
}
