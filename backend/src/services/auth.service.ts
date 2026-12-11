import { hashPassword, verifyPassword } from '../utils/password';
import { query, transaction } from '../config/database';
import { generateTokens, hashToken, verifyRefreshToken, JwtTokens, TokenPayload } from '../utils/jwt';
import { config } from '../config';
import { randomUUID as uuidv4 } from 'crypto';
import { logger } from '../utils/logger';
import { emailService } from './email.service';
import { generateSecureToken } from '../utils/tokens';
import { ssoRequiredFor } from './sso.service';

export interface RegisterInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  organizationName?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
    avatarUrl: string | null;
  };
  tokens: JwtTokens;
  organization?: {
    id: string;
    name: string;
    slug: string;
  };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  return transaction(async (client) => {
    // Check if user exists
    const existingUsers = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [input.email.toLowerCase()]
    );

    if (existingUsers.rows.length > 0) {
      throw new Error('Email already registered');
    }

    // Hash password
    const passwordHash = await hashPassword(input.password, config.bcryptRounds);

    // Create user
    const userResult = await client.query(
      `INSERT INTO users (email, password_hash, first_name, last_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, first_name, last_name, avatar_url`,
      [input.email.toLowerCase(), passwordHash, input.firstName, input.lastName]
    );
    const user = userResult.rows[0];

    // Create default organization if name provided
    let organization;
    if (input.organizationName) {
      const slug = input.organizationName.toLowerCase().replace(/[^a-z0-9]/g, '-');
      const orgResult = await client.query(
        `INSERT INTO organizations (name, slug)
         VALUES ($1, $2)
         RETURNING id, name, slug, subscription_tier, subscription_expires_at`,
        [input.organizationName, `${slug}-${uuidv4().slice(0, 8)}`]
      );
      organization = orgResult.rows[0];

      // Add user to organization as owner
      await client.query(
        `INSERT INTO user_organizations (user_id, organization_id, is_owner)
         VALUES ($1, $2, true)`,
        [user.id, organization.id]
      );

      // Assign org_owner role
      const roleResult = await client.query(
        `SELECT id FROM roles WHERE name = 'org_owner' AND is_system_role = true`
      );
      if (roleResult.rows.length > 0) {
        await client.query(
          `INSERT INTO user_roles (user_id, role_id, organization_id)
           VALUES ($1, $2, $3)`,
          [user.id, roleResult.rows[0].id, organization.id]
        );
      }
    }

    // Generate tokens
    const tokens = generateTokens({
      userId: user.id,
      email: user.email,
      organizationId: organization?.id,
    });

    // Store refresh token
    await storeRefreshToken(client, user.id, tokens.refreshToken);

    // Generate and send email verification token
    const verificationToken = generateSecureToken();
    const expiresAt = new Date(Date.now() + config.security.emailVerificationTokenExpiry);

    await client.query(
      `INSERT INTO email_verification_tokens (user_id, token, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, verificationToken, expiresAt]
    );

    // Send verification email (don't await to avoid blocking registration)
    emailService.sendVerificationEmail(
      user.email,
      user.first_name || '',
      verificationToken
    ).catch(err => logger.error('Failed to send verification email:', err));

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        avatarUrl: user.avatar_url,
      },
      tokens,
      organization: organization ? orgSummary(organization) : undefined,
    };
  });
}

export class SsoRequiredError extends Error {
  constructor() { super('Your organisation requires single sign-on. Use "Sign in with SSO".'); }
}

export class LoginLockedError extends Error {
  constructor() { super('Too many failed sign-in attempts. Please wait 15 minutes and try again.'); }
}

async function recordLoginAttempt(email: string, ip: string | undefined, userAgent: string | undefined, success: boolean, reason?: string) {
  try {
    await query(
      `INSERT INTO login_attempts (email, ip_address, user_agent, success, failure_reason) VALUES ($1, $2, $3, $4, $5)`,
      [email, (ip || 'unknown').slice(0, 45), userAgent?.slice(0, 500) ?? null, success, reason ?? null]
    );
  } catch (error) {
    logger.error('Failed to record login attempt', error);
  }
}

export async function login(input: LoginInput, ctx: { ip?: string; userAgent?: string } = {}): Promise<AuthResult> {
  const email = String(input.email || '').toLowerCase();

  // Lockout: config.security.maxLoginAttempts failures within lockoutDuration.
  const windowSeconds = Math.round(config.security.lockoutDuration / 1000);
  const recent = await query<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM login_attempts
      WHERE email = $1 AND success = false AND created_at > NOW() - ($2 || ' seconds')::interval`,
    [email, String(windowSeconds)]
  );
  if ((recent[0]?.n ?? 0) >= config.security.maxLoginAttempts) {
    await recordLoginAttempt(email, ctx.ip, ctx.userAgent, false, 'locked');
    throw new LoginLockedError();
  }

  if (await ssoRequiredFor(email)) {
    throw new SsoRequiredError();
  }

  const users = await query<any>(
    `SELECT id, email, password_hash, first_name, last_name, avatar_url, is_active
     FROM users WHERE email = $1`,
    [email]
  );
  const user = users[0];

  // One generic message for unknown email, wrong password, OAuth-only account or
  // deactivated account, so the response never reveals whether an email is registered.
  const valid = !!user && !!user.password_hash && user.is_active &&
    (await verifyPassword(String(input.password || ''), user.password_hash));
  if (!valid) {
    await recordLoginAttempt(email, ctx.ip, ctx.userAgent, false, !user ? 'unknown_email' : !user.is_active ? 'inactive' : 'bad_password');
    throw new Error('Invalid email or password');
  }
  await recordLoginAttempt(email, ctx.ip, ctx.userAgent, true);

  // Get user's primary organization
  const orgs = await query<any>(
    `SELECT o.id, o.name, o.slug, o.subscription_tier, o.subscription_expires_at
     FROM organizations o
     JOIN user_organizations uo ON o.id = uo.organization_id
     WHERE uo.user_id = $1
     ORDER BY uo.is_owner DESC, uo.joined_at ASC
     LIMIT 1`,
    [user.id]
  );
  const organization = orgs[0];

  // Generate tokens
  const tokens = generateTokens({
    userId: user.id,
    email: user.email,
    organizationId: organization?.id,
  });

  // Store refresh token and update last login
  await Promise.all([
    storeRefreshToken(null, user.id, tokens.refreshToken),
    query('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = $1', [user.id]),
  ]);

  return {
    user: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      avatarUrl: user.avatar_url,
    },
    tokens,
    organization: organization ? orgSummary(organization) : undefined,
  };
}

export async function refreshTokens(refreshToken: string): Promise<JwtTokens> {
  const payload = verifyRefreshToken(refreshToken);

  if (!payload) {
    throw new Error('Invalid refresh token');
  }

  // Check if token exists and not revoked
  const tokenHash = hashToken(refreshToken);
  const tokens = await query<any>(
    `SELECT id, revoked_at FROM refresh_tokens
     WHERE token_hash = $1 AND user_id = $2 AND expires_at > CURRENT_TIMESTAMP`,
    [tokenHash, payload.userId]
  );

  if (tokens.length === 0 || tokens[0].revoked_at) {
    throw new Error('Refresh token expired or revoked');
  }

  // Revoke old token
  await query(
    'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE id = $1',
    [tokens[0].id]
  );

  // Generate new tokens
  const newTokens = generateTokens({
    userId: payload.userId,
    email: payload.email,
    organizationId: payload.organizationId,
  });

  // Store new refresh token
  await storeRefreshToken(null, payload.userId, newTokens.refreshToken);

  return newTokens;
}

export async function logout(userId: string, refreshToken?: string): Promise<void> {
  if (refreshToken) {
    const tokenHash = hashToken(refreshToken);
    await query(
      'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE token_hash = $1 AND user_id = $2',
      [tokenHash, userId]
    );
  } else {
    // Revoke all refresh tokens for user
    await query(
      'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL',
      [userId]
    );
  }
}

async function storeRefreshToken(client: any, userId: string, token: string): Promise<void> {
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const sql = `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
               VALUES ($1, $2, $3)`;
  const params = [userId, tokenHash, expiresAt];

  if (client) {
    await client.query(sql, params);
  } else {
    await query(sql, params);
  }
}

// OAuth account linking
export async function findOrCreateOAuthUser(
  provider: string,
  providerId: string,
  profile: { email: string; firstName?: string; lastName?: string; avatarUrl?: string }
): Promise<AuthResult> {
  return transaction(async (client) => {
    // Check if OAuth account exists
    const oauthAccounts = await client.query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.avatar_url
       FROM oauth_accounts oa
       JOIN users u ON oa.user_id = u.id
       WHERE oa.provider = $1 AND oa.provider_user_id = $2`,
      [provider, providerId]
    );

    let user;
    if (oauthAccounts.rows.length > 0) {
      user = oauthAccounts.rows[0];
    } else {
      // Check if user with email exists
      const existingUsers = await client.query(
        'SELECT id, email, first_name, last_name, avatar_url FROM users WHERE email = $1',
        [profile.email.toLowerCase()]
      );

      if (existingUsers.rows.length > 0) {
        user = existingUsers.rows[0];
      } else {
        // Create new user
        const userResult = await client.query(
          `INSERT INTO users (email, first_name, last_name, avatar_url, is_email_verified)
           VALUES ($1, $2, $3, $4, true)
           RETURNING id, email, first_name, last_name, avatar_url`,
          [profile.email.toLowerCase(), profile.firstName, profile.lastName, profile.avatarUrl]
        );
        user = userResult.rows[0];
      }

      // Create OAuth account link
      await client.query(
        `INSERT INTO oauth_accounts (user_id, provider, provider_user_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (provider, provider_user_id) DO NOTHING`,
        [user.id, provider, providerId]
      );
    }

    // Get organization
    const orgs = await client.query(
      `SELECT o.id, o.name, o.slug, o.subscription_tier, o.subscription_expires_at FROM organizations o
       JOIN user_organizations uo ON o.id = uo.organization_id
       WHERE uo.user_id = $1 LIMIT 1`,
      [user.id]
    );
    const organization = orgs.rows[0];

    // Generate tokens
    const tokens = generateTokens({
      userId: user.id,
      email: user.email,
      organizationId: organization?.id,
    });

    await storeRefreshToken(client, user.id, tokens.refreshToken);

    return {
      user: { id: user.id, email: user.email, firstName: user.first_name, lastName: user.last_name, avatarUrl: user.avatar_url },
      tokens,
      organization: organization ? orgSummary(organization) : undefined,
    };
  });
}

// ============================================
// EMAIL VERIFICATION
// ============================================

export async function verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
  return transaction(async (client) => {
    // Find token
    const tokens = await client.query(
      `SELECT id, user_id, expires_at, used_at FROM email_verification_tokens
       WHERE token = $1`,
      [token]
    );

    if (tokens.rows.length === 0) {
      return { success: false, message: 'Invalid verification token' };
    }

    const tokenData = tokens.rows[0];

    if (tokenData.used_at) {
      return { success: false, message: 'Token already used' };
    }

    if (new Date() > new Date(tokenData.expires_at)) {
      return { success: false, message: 'Token expired' };
    }

    // Mark token as used
    await client.query(
      'UPDATE email_verification_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = $1',
      [tokenData.id]
    );

    // Update user
    await client.query(
      `UPDATE users
       SET is_email_verified = true, email_verified_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [tokenData.user_id]
    );

    // Log security event
    await client.query(
      `INSERT INTO security_events (user_id, event_type)
       VALUES ($1, 'email_verified')`,
      [tokenData.user_id]
    );

    return { success: true, message: 'Email verified successfully' };
  });
}

export async function resendVerificationEmail(email: string): Promise<void> {
  const users = await query<any>(
    'SELECT id, email, first_name, is_email_verified FROM users WHERE email = $1',
    [email.toLowerCase()]
  );

  if (users.length === 0) {
    throw new Error('User not found');
  }

  const user = users[0];

  if (user.is_email_verified) {
    throw new Error('Email already verified');
  }

  // Invalidate old tokens
  await query(
    'UPDATE email_verification_tokens SET used_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND used_at IS NULL',
    [user.id]
  );

  // Generate new token
  const verificationToken = generateSecureToken();
  const expiresAt = new Date(Date.now() + config.security.emailVerificationTokenExpiry);

  await query(
    `INSERT INTO email_verification_tokens (user_id, token, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, verificationToken, expiresAt]
  );

  emailService.sendVerificationEmail(user.email, user.first_name || '', verificationToken)
    .catch((err: unknown) => logger.error('Verification email failed', { userId: user.id, err }));
}

// ============================================
// PASSWORD RESET
// ============================================

export async function requestPasswordReset(email: string, ipAddress?: string, userAgent?: string): Promise<void> {
  const users = await query<any>(
    'SELECT id, email, first_name FROM users WHERE email = $1',
    [email.toLowerCase()]
  );

  // Don't reveal if user exists or not (security best practice)
  if (users.length === 0) {
    logger.info(`Password reset requested for non-existent email: ${email}`);
    return;
  }

  const user = users[0];

  // Generate reset token
  const resetToken = generateSecureToken();
  const expiresAt = new Date(Date.now() + config.security.passwordResetTokenExpiry);

  await query(
    `INSERT INTO password_reset_tokens (user_id, token, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [user.id, resetToken, expiresAt, ipAddress, userAgent]
  );

  // Send in the background: the caller's answer must not depend on whether the account exists
  // (an email failure or the extra SMTP time would otherwise reveal it).
  emailService.sendPasswordResetEmail(user.email, user.first_name || '', resetToken)
    .catch((err: unknown) => logger.error('Password reset email failed', { userId: user.id, err }));

  // Log security event
  await query(
    `INSERT INTO security_events (user_id, event_type, ip_address, user_agent)
     VALUES ($1, 'password_reset_requested', $2, $3)`,
    [user.id, ipAddress, userAgent]
  );
}

export async function resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
  return transaction(async (client) => {
    // Find token
    const tokens = await client.query(
      `SELECT id, user_id, expires_at, used_at FROM password_reset_tokens
       WHERE token = $1`,
      [token]
    );

    if (tokens.rows.length === 0) {
      return { success: false, message: 'Invalid reset token' };
    }

    const tokenData = tokens.rows[0];

    if (tokenData.used_at) {
      return { success: false, message: 'Token already used' };
    }

    if (new Date() > new Date(tokenData.expires_at)) {
      return { success: false, message: 'Token expired' };
    }

    // Hash new password
    const passwordHash = await hashPassword(newPassword, config.bcryptRounds);

    // Update password
    await client.query(
      `UPDATE users
       SET password_hash = $1, password_reset_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [passwordHash, tokenData.user_id]
    );

    // Mark token as used
    await client.query(
      'UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = $1',
      [tokenData.id]
    );

    // Revoke all refresh tokens (force re-login)
    await client.query(
      'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND revoked_at IS NULL',
      [tokenData.user_id]
    );

    // Log security event
    await client.query(
      `INSERT INTO security_events (user_id, event_type)
       VALUES ($1, 'password_reset_completed')`,
      [tokenData.user_id]
    );

    return { success: true, message: 'Password reset successfully' };
  });
}

/** The organisation fields the app needs straight after sign-in, including the plan. */
function orgSummary(o: { id: string; name: string; slug: string; subscription_tier?: string; subscription_expires_at?: Date | null }) {
  return {
    id: o.id,
    name: o.name,
    slug: o.slug,
    subscriptionTier: o.subscription_tier || 'explorer',
    subscriptionExpiresAt: o.subscription_expires_at ?? null,
  };
}
