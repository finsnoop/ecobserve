import bcrypt from 'bcryptjs';
import { query, transaction } from '../config/database';
import { logger } from '../utils/logger';

/**
 * Data subject rights (POPIA s23-25, GDPR art. 15, 17, 20) and data retention.
 * Production plan P0-15 / P0-16.
 */

/** Everything EcobServe holds about a user, as JSON. */
export async function exportUserData(userId: string) {
  const [user] = await query(
    `SELECT id, email, first_name, last_name, avatar_url, is_email_verified, created_at, last_login_at
       FROM users WHERE id = $1 AND deleted_at IS NULL`,
    [userId]
  );
  if (!user) return null;

  const organizations = await query(
    `SELECT o.id, o.name, o.slug, uo.is_owner, uo.joined_at
       FROM user_organizations uo JOIN organizations o ON o.id = uo.organization_id
      WHERE uo.user_id = $1`,
    [userId]
  );
  const orgIds = organizations.map((o: any) => o.id);

  const safe = async (sql: string, params: unknown[]) => {
    try { return await query(sql, params); } catch { return []; }
  };

  return {
    exportedAt: new Date().toISOString(),
    user,
    organizations,
    settings: await safe('SELECT * FROM user_settings WHERE user_id = $1', [userId]),
    workspace: await safe('SELECT organization_id, state, updated_at FROM workspace_state WHERE user_id = $1', [userId]),
    events: orgIds.length
      ? await safe(
          `SELECT e.*, ecd.* FROM events e
             LEFT JOIN event_carbon_data ecd ON ecd.event_id = e.id
            WHERE e.organization_id = ANY($1::uuid[]) ORDER BY e.created_at`,
          [orgIds])
      : [],
    certificates: orgIds.length
      ? await safe('SELECT * FROM certificates WHERE organization_id = ANY($1::uuid[])', [orgIds])
      : [],
    loginHistory: await safe(
      `SELECT ip_address, user_agent, location_country, location_city, login_timestamp
         FROM user_login_tracking WHERE user_id = $1 ORDER BY login_timestamp DESC`,
      [userId]),
    chatbotConversations: await safe('SELECT * FROM chatbot_conversations WHERE user_id = $1', [userId]),
    analyticsEvents: await safe('SELECT event_type, event_data, created_at FROM analytics_events WHERE user_id = $1', [userId]),
    auditLog: await safe('SELECT action, resource_type, created_at, ip_address FROM audit_logs WHERE user_id = $1', [userId]),
  };
}

export class AccountDeletionError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

/**
 * Delete a user's account. The users row is kept (other records refer to it) but every
 * personal field is erased and the account can no longer sign in. Organisations the user
 * shared with others are handed to the longest-standing remaining member; organisations
 * where the user was the only member keep their events and certificates so issued
 * certificates stay verifiable, but no longer link to a person.
 */
export async function deleteAccount(userId: string, password: string | undefined): Promise<void> {
  const [user] = await query<any>(
    'SELECT id, email, password_hash FROM users WHERE id = $1 AND deleted_at IS NULL',
    [userId]
  );
  if (!user) throw new AccountDeletionError('Account not found', 404);

  // Password users must re-enter their password; OAuth-only users have no password hash.
  if (user.password_hash) {
    if (!password || !(await bcrypt.compare(password, user.password_hash))) {
      throw new AccountDeletionError('Password is incorrect', 403);
    }
  }

  await transaction(async (client) => {
    const owned = await client.query(
      'SELECT organization_id FROM user_organizations WHERE user_id = $1 AND is_owner = true',
      [userId]
    );
    for (const { organization_id } of owned.rows) {
      const next = await client.query(
        `SELECT user_id FROM user_organizations
          WHERE organization_id = $1 AND user_id <> $2 ORDER BY joined_at ASC LIMIT 1`,
        [organization_id, userId]
      );
      if (next.rows.length) {
        await client.query(
          'UPDATE user_organizations SET is_owner = true WHERE organization_id = $1 AND user_id = $2',
          [organization_id, next.rows[0].user_id]
        );
      }
    }

    const optionalDeletes = [
      'DELETE FROM user_login_tracking WHERE user_id = $1',
      'DELETE FROM chatbot_conversations WHERE user_id = $1',
      'DELETE FROM analytics_events WHERE user_id = $1',
      'DELETE FROM user_tour_preferences WHERE user_id = $1',
      'DELETE FROM user_settings WHERE user_id = $1',
      'DELETE FROM workspace_state WHERE user_id = $1',
    ];
    for (const sql of optionalDeletes) {
      await client.query('SAVEPOINT del');
      try { await client.query(sql, [userId]); await client.query('RELEASE SAVEPOINT del'); }
      catch { await client.query('ROLLBACK TO SAVEPOINT del'); }
    }

    await client.query('DELETE FROM oauth_accounts WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM user_2fa WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM email_verification_tokens WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM login_attempts WHERE email = $1', [user.email]);
    await client.query('UPDATE api_keys SET revoked_at = NOW() WHERE created_by = $1 AND revoked_at IS NULL', [userId]);
    await client.query('DELETE FROM user_roles WHERE user_id = $1', [userId]);
    await client.query('DELETE FROM user_organizations WHERE user_id = $1', [userId]);

    await client.query(
      `UPDATE users SET
         email = $2, password_hash = NULL, first_name = NULL, last_name = NULL, avatar_url = NULL,
         is_active = false, deleted_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [userId, `deleted+${userId}@deleted.invalid`]
    );
  });

  logger.info('Account deleted', { userId });
}

/** Retention periods (days). Documented in production/DATA_RETENTION.md. */
export const RETENTION_DAYS = {
  loginTracking: 90,
  loginAttempts: 90,
  securityEvents: 365,
  analyticsEvents: 730,
  auditLogs: 2555, // 7 years
};

/** Delete data past its retention period. Safe to run repeatedly (daily). */
export async function purgeExpiredData(): Promise<Record<string, number>> {
  const jobs: Record<string, string> = {
    loginTracking: `DELETE FROM user_login_tracking WHERE login_timestamp < NOW() - INTERVAL '${RETENTION_DAYS.loginTracking} days'`,
    loginAttempts: `DELETE FROM login_attempts WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS.loginAttempts} days'`,
    securityEvents: `DELETE FROM security_events WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS.securityEvents} days'`,
    analyticsEvents: `DELETE FROM analytics_events WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS.analyticsEvents} days'`,
    auditLogs: `DELETE FROM audit_logs WHERE created_at < NOW() - INTERVAL '${RETENTION_DAYS.auditLogs} days'`,
    expiredRefreshTokens: `DELETE FROM refresh_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`,
    expiredVerificationTokens: `DELETE FROM email_verification_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`,
    contactMessages: `DELETE FROM contact_messages WHERE created_at < NOW() - INTERVAL '730 days'`,
    expiredResetTokens: `DELETE FROM password_reset_tokens WHERE expires_at < NOW() - INTERVAL '7 days'`,
  };
  const results: Record<string, number> = {};
  for (const [name, sql] of Object.entries(jobs)) {
    try {
      const rows = await query(`WITH d AS (${sql} RETURNING 1) SELECT COUNT(*)::int AS n FROM d`);
      results[name] = rows[0]?.n ?? 0;
    } catch (error) {
      logger.error(`Retention job ${name} failed`, error);
      results[name] = -1;
    }
  }
  logger.info('Retention purge complete', results);
  return results;
}
