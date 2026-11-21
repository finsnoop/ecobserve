import { Request } from 'express';
import { query } from '../config/database';
import { logger } from './logger';

/**
 * Record a security- or data-relevant action in audit_logs (production plan P0-20).
 * Never throws: an audit failure is logged but must not break the user's request.
 */
export async function audit(
  req: Request | null,
  action: string,
  resourceType: string,
  resourceId?: string | null,
  details?: { before?: unknown; after?: unknown; userId?: string | null; organizationId?: string | null }
): Promise<void> {
  try {
    const userId = details?.userId ?? req?.user?.userId ?? null;
    const organizationId = details?.organizationId ?? req?.organizationId ?? null;
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    await query(
      `INSERT INTO audit_logs (organization_id, user_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        organizationId,
        userId,
        action,
        resourceType,
        resourceId && uuid.test(resourceId) ? resourceId : null,
        details?.before === undefined ? null : JSON.stringify(details.before),
        details?.after === undefined ? null : JSON.stringify(resourceId && !uuid.test(resourceId) ? { id: resourceId, ...(details.after as object) } : details.after),
        req?.ip ?? null,
        (req?.headers['user-agent'] as string | undefined)?.slice(0, 500) ?? null,
      ]
    );
  } catch (error) {
    logger.error('Failed to write audit log', { action, resourceType, error });
  }
}

export async function getOrganizationAuditLog(organizationId: string, limit = 100, offset = 0) {
  return query(
    `SELECT a.id, a.action, a.resource_type, a.resource_id, a.new_values, a.ip_address, a.created_at,
            u.email AS user_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
      WHERE a.organization_id = $1
      ORDER BY a.created_at DESC
      LIMIT $2 OFFSET $3`,
    [organizationId, Math.min(Math.max(limit, 1), 500), Math.max(offset, 0)]
  );
}
