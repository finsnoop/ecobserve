import { randomBytes } from 'crypto';
import { query } from '../config/database';
import { isUuid } from '../utils/ownership';

/** Client workspaces for agencies (production plan P2-07). */
export class ClientError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

async function ownClient(clientId: string, organizationId: string) {
  if (!isUuid(clientId)) throw new ClientError('Client not found', 404);
  const rows = await query<any>('SELECT * FROM clients WHERE id = $1 AND organization_id = $2', [clientId, organizationId]);
  if (!rows[0]) throw new ClientError('Client not found', 404);
  return rows[0];
}

export async function listClients(organizationId: string) {
  return query(
    `SELECT c.id, c.name, c.contact_name, c.created_at, COUNT(e.id)::int AS events
       FROM clients c LEFT JOIN events e ON e.client_id = c.id
      WHERE c.organization_id = $1 GROUP BY c.id ORDER BY c.name`,
    [organizationId]
  );
}

export async function createClient(organizationId: string, body: any) {
  const name = String(body?.name || '').trim().slice(0, 255);
  if (!name) throw new ClientError('Client name is required');
  const rows = await query<any>(
    `INSERT INTO clients (organization_id, name, contact_name) VALUES ($1, $2, $3)
     ON CONFLICT (organization_id, name) DO NOTHING RETURNING *`,
    [organizationId, name, body?.contactName ? String(body.contactName).slice(0, 200) : null]
  );
  if (!rows[0]) throw new ClientError('A client with this name already exists', 409);
  return rows[0];
}

export async function deleteClient(organizationId: string, clientId: string) {
  await ownClient(clientId, organizationId);
  await query('DELETE FROM clients WHERE id = $1', [clientId]);
}

/** Assign an event to a client (or clear with clientId = null). */
export async function assignEvent(organizationId: string, eventId: string, clientId: string | null) {
  if (!isUuid(eventId)) throw new ClientError('Event not found', 404);
  if (clientId) await ownClient(clientId, organizationId);
  const rows = await query<any>('UPDATE events SET client_id = $3 WHERE id = $1 AND organization_id = $2 RETURNING id', [eventId, organizationId, clientId]);
  if (!rows[0]) throw new ClientError('Event not found', 404);
}

/** Latest saved result per event of one client: measured if available, else plan, else estimate, else quick estimate. */
export async function clientEventResults(organizationId: string, clientId: string) {
  return query(
    `SELECT e.id, e.name, e.start_date, e.location, e.attendee_count,
            f.mode, f.total_kg, f.per_attendee_kg, f.data_quality_score, f.coverage_measured,
            ecd.carbon_kg AS quick_estimate_kg, ecd.green_score
       FROM events e
       LEFT JOIN LATERAL (
         SELECT mode, total_kg, per_attendee_kg, data_quality_score, coverage_measured
           FROM event_footprints WHERE event_id = e.id
          ORDER BY CASE mode WHEN 'measure' THEN 0 WHEN 'plan' THEN 1 ELSE 2 END, created_at DESC LIMIT 1
       ) f ON true
       LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
      WHERE e.organization_id = $1 AND e.client_id = $2
      ORDER BY e.start_date DESC NULLS LAST, e.created_at DESC`,
    [organizationId, clientId]
  );
}

export async function createShareLink(organizationId: string, clientId: string, userId: string | null) {
  await ownClient(clientId, organizationId);
  const token = randomBytes(24).toString('base64url');
  const rows = await query<any>(
    `INSERT INTO client_share_links (client_id, organization_id, token, created_by) VALUES ($1, $2, $3, $4) RETURNING token, expires_at`,
    [clientId, organizationId, token, userId]
  );
  return rows[0];
}

export async function revokeShareLinks(organizationId: string, clientId: string) {
  await ownClient(clientId, organizationId);
  await query('UPDATE client_share_links SET revoked_at = NOW() WHERE client_id = $1 AND revoked_at IS NULL', [clientId]);
}

/** Public, read-only view for a client: their events' results only, no other data. */
export async function publicClientView(token: string) {
  const rows = await query<any>(
    `SELECT l.client_id, l.organization_id, c.name AS client_name, o.name AS organization_name
       FROM client_share_links l JOIN clients c ON c.id = l.client_id JOIN organizations o ON o.id = l.organization_id
      WHERE l.token = $1 AND l.revoked_at IS NULL AND l.expires_at > NOW()`,
    [token]
  );
  const link = rows[0];
  if (!link) throw new ClientError('This link is invalid or has expired', 404);
  const events = await clientEventResults(link.organization_id, link.client_id);
  return { clientName: link.client_name, organizationName: link.organization_name, events };
}
