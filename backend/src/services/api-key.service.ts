import { createHash, randomBytes } from 'crypto';
import { query } from '../config/database';

/**
 * Organisation API keys (production plan P2-08). Only a SHA-256 hash is stored; the full key
 * is shown once at creation. Keys work only while the organisation is on the Enterprise tier,
 * the key is not revoked, and the creator is still a member of the organisation.
 */
export const KEY_PREFIX = 'ek_live_';
export const API_KEY_SCOPES = ['events:read', 'events:write'] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

/** Path prefixes an API key may call. Account, billing and settings endpoints are excluded. */
export const API_KEY_PATHS = ['/api/events', '/api/measurement', '/api/exports'];

export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

export class ApiKeyError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export async function createApiKey(organizationId: string, userId: string, name: string, scopes?: string[]) {
  const cleanName = String(name || '').trim().slice(0, 100);
  if (!cleanName) throw new ApiKeyError('A name is required (e.g. "Ticketing integration")');
  const wanted = (scopes && scopes.length ? scopes : [...API_KEY_SCOPES]).filter((s): s is ApiKeyScope => (API_KEY_SCOPES as readonly string[]).includes(s));
  if (!wanted.length) throw new ApiKeyError(`scopes must be from: ${API_KEY_SCOPES.join(', ')}`);
  const count = await query<{ n: number }>('SELECT COUNT(*)::int AS n FROM api_keys WHERE organization_id = $1 AND revoked_at IS NULL', [organizationId]);
  if ((count[0]?.n ?? 0) >= 20) throw new ApiKeyError('At most 20 active keys per organisation; revoke one first');

  const key = KEY_PREFIX + randomBytes(32).toString('base64url');
  const rows = await query<any>(
    `INSERT INTO api_keys (organization_id, created_by, name, key_prefix, key_hash, scopes)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name, key_prefix, scopes, created_at`,
    [organizationId, userId, cleanName, key.slice(0, KEY_PREFIX.length + 6), hashKey(key), wanted]
  );
  return { ...rows[0], key };
}

export async function listApiKeys(organizationId: string) {
  return query(
    `SELECT k.id, k.name, k.key_prefix, k.scopes, k.last_used_at, k.revoked_at, k.created_at, u.email AS created_by_email
       FROM api_keys k LEFT JOIN users u ON u.id = k.created_by
      WHERE k.organization_id = $1 ORDER BY k.created_at DESC`,
    [organizationId]
  );
}

export async function revokeApiKey(organizationId: string, id: string) {
  const rows = await query<any>('UPDATE api_keys SET revoked_at = NOW() WHERE id = $1 AND organization_id = $2 AND revoked_at IS NULL RETURNING id', [id, organizationId]);
  if (!rows[0]) throw new ApiKeyError('Key not found or already revoked', 404);
}

export async function revokeKeysCreatedBy(userId: string, organizationId?: string) {
  await query(
    `UPDATE api_keys SET revoked_at = NOW() WHERE created_by = $1 AND revoked_at IS NULL ${organizationId ? 'AND organization_id = $2' : ''}`,
    organizationId ? [userId, organizationId] : [userId]
  );
}

/** Look up a presented key. Returns null if unknown, revoked, or the organisation is not on Enterprise. */
export async function verifyApiKey(key: string) {
  if (!key.startsWith(KEY_PREFIX) || key.length > 200) return null;
  const rows = await query<any>(
    `SELECT k.id, k.organization_id, k.created_by, k.scopes, u.email, u.is_active, o.subscription_tier
       FROM api_keys k
       JOIN users u ON u.id = k.created_by
       JOIN organizations o ON o.id = k.organization_id
       JOIN user_organizations uo ON uo.user_id = k.created_by AND uo.organization_id = k.organization_id
      WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
    [hashKey(key)]
  );
  const k = rows[0];
  if (!k || !k.is_active || k.subscription_tier !== 'enterprise') return null;
  query('UPDATE api_keys SET last_used_at = NOW() WHERE id = $1', [k.id]).catch(() => undefined);
  return { keyId: k.id as string, organizationId: k.organization_id as string, userId: k.created_by as string, email: k.email as string, scopes: k.scopes as string[] };
}
