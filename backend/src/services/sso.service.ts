import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { promises as dns } from 'dns';
import { Issuer, generators } from 'openid-client';
import { query, transaction } from '../config/database';
import { redis } from '../config/redis';
import { config } from '../config';
import { generateTokens, hashToken } from '../utils/jwt';
import { logger } from '../utils/logger';

/**
 * Single sign-on with OpenID Connect (production plan P2-09). Works with Microsoft Entra ID,
 * Google Workspace, Okta and other OIDC providers.
 *
 * Safety rules:
 *  - A user can sign in through an organisation's SSO only if their email domain is one the
 *    organisation has PROVEN it owns (DNS TXT record), so an admin cannot claim other people's
 *    domains and take over their accounts.
 *  - The identity provider must assert email_verified.
 *  - The client secret is encrypted at rest with SSO_ENCRYPTION_KEY (32 bytes, base64).
 *  - state, nonce and PKCE verifier are kept server-side in Redis for 10 minutes, single use.
 */
export class SsoError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

const PUBLIC_DOMAINS = new Set(['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com', 'mweb.co.za', 'webmail.co.za', 'telkomsa.net', 'vodamail.co.za']);
const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

function key(): Buffer {
  const k = process.env.SSO_ENCRYPTION_KEY ? Buffer.from(process.env.SSO_ENCRYPTION_KEY, 'base64') : null;
  if (!k || k.length !== 32) throw new SsoError('SSO is not configured on this server (SSO_ENCRYPTION_KEY missing)', 503);
  return k;
}
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decryptSecret(stored: string): string {
  const [iv, tag, enc] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}

const callbackUrl = () => process.env.SSO_CALLBACK_URL || `${config.frontendUrl.replace(/\/$/, '')}/api/auth/sso/callback`;
export const domainOf = (email: string) => String(email || '').toLowerCase().split('@')[1] || '';

// ---------------------------------------------------------------- admin: configuration

export async function getConfig(organizationId: string) {
  const sso = (await query<any>('SELECT issuer_url, client_id, enabled, enforce_sso, updated_at FROM organization_sso WHERE organization_id = $1', [organizationId]))[0] || null;
  const domains = await query<any>('SELECT id, domain, verification_token, verified_at FROM organization_domains WHERE organization_id = $1 ORDER BY domain', [organizationId]);
  return { sso, domains: domains.map((d) => ({ ...d, txtRecord: `ecobserve-verification=${d.verification_token}` })), callbackUrl: callbackUrl() };
}

export async function saveConfig(organizationId: string, userId: string, body: any) {
  const issuer = String(body?.issuerUrl || '').trim();
  const clientId = String(body?.clientId || '').trim();
  if (!/^https:\/\/[^\s]+$/.test(issuer)) throw new SsoError('The issuer URL must start with https://');
  if (!clientId) throw new SsoError('Client ID is required');
  const existing = (await query<any>('SELECT client_secret_enc FROM organization_sso WHERE organization_id = $1', [organizationId]))[0];
  const secret = body?.clientSecret ? encryptSecret(String(body.clientSecret)) : existing?.client_secret_enc;
  if (!secret) throw new SsoError('Client secret is required');
  const enabled = !!body?.enabled;
  if (enabled) {
    const verified = await query('SELECT 1 FROM organization_domains WHERE organization_id = $1 AND verified_at IS NOT NULL', [organizationId]);
    if (!verified.length) throw new SsoError('Verify at least one email domain before enabling SSO');
    try { await Issuer.discover(issuer); } catch { throw new SsoError('Could not read the OpenID configuration from that issuer URL'); }
  }
  await query(
    `INSERT INTO organization_sso (organization_id, issuer_url, client_id, client_secret_enc, enabled, enforce_sso, updated_by, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
     ON CONFLICT (organization_id) DO UPDATE SET issuer_url = $2, client_id = $3, client_secret_enc = $4, enabled = $5, enforce_sso = $6, updated_by = $7, updated_at = NOW()`,
    [organizationId, issuer, clientId, secret, enabled, enabled && !!body?.enforceSso, userId]
  );
  return getConfig(organizationId);
}

export async function addDomain(organizationId: string, domainRaw: string) {
  const domain = String(domainRaw || '').trim().toLowerCase();
  if (!DOMAIN_RE.test(domain)) throw new SsoError('Enter a domain such as example.co.za');
  if (PUBLIC_DOMAINS.has(domain)) throw new SsoError('Public email domains cannot be used for SSO');
  await query(
    `INSERT INTO organization_domains (organization_id, domain, verification_token) VALUES ($1, $2, $3)
     ON CONFLICT (organization_id, domain) DO NOTHING`,
    [organizationId, domain, randomBytes(16).toString('hex')]
  );
  return getConfig(organizationId);
}

export async function removeDomain(organizationId: string, domainId: string) {
  await query('DELETE FROM organization_domains WHERE id = $1 AND organization_id = $2', [domainId, organizationId]);
  return getConfig(organizationId);
}

/** Check the DNS TXT record "ecobserve-verification=<token>" on the domain. */
export async function verifyDomain(organizationId: string, domainId: string, resolveTxt = dns.resolveTxt) {
  const d = (await query<any>('SELECT * FROM organization_domains WHERE id = $1 AND organization_id = $2', [domainId, organizationId]))[0];
  if (!d) throw new SsoError('Domain not found', 404);
  let records: string[][] = [];
  try { records = await resolveTxt(d.domain); } catch { records = []; }
  const expected = `ecobserve-verification=${d.verification_token}`;
  if (!records.some((parts) => parts.join('') === expected)) {
    throw new SsoError(`TXT record not found yet. Add a TXT record on ${d.domain} with the value ${expected} (DNS changes can take up to an hour).`);
  }
  try {
    await query('UPDATE organization_domains SET verified_at = NOW() WHERE id = $1', [domainId]);
  } catch {
    throw new SsoError('This domain is already verified by another organisation', 409);
  }
  return getConfig(organizationId);
}

// ---------------------------------------------------------------- sign-in flow

async function connectionForEmail(email: string) {
  const domain = domainOf(email);
  if (!domain) throw new SsoError('Enter your work email address');
  const rows = await query<any>(
    `SELECT s.*, d.domain FROM organization_domains d JOIN organization_sso s ON s.organization_id = d.organization_id
      WHERE d.domain = $1 AND d.verified_at IS NOT NULL AND s.enabled = true`,
    [domain]
  );
  if (!rows[0]) throw new SsoError('Single sign-on is not set up for this email domain', 404);
  return rows[0];
}

async function oidcClient(conn: any) {
  const issuer = await Issuer.discover(conn.issuer_url);
  return new issuer.Client({
    client_id: conn.client_id,
    client_secret: decryptSecret(conn.client_secret_enc),
    redirect_uris: [callbackUrl()],
    response_types: ['code'],
  });
}

/** Step 1: returns the identity provider URL to send the user to. */
export async function startSso(email: string) {
  const conn = await connectionForEmail(email);
  const client = await oidcClient(conn);
  const state = generators.state();
  const nonce = generators.nonce();
  const verifier = generators.codeVerifier();
  await redis.set(`sso:${state}`, JSON.stringify({ organizationId: conn.organization_id, nonce, verifier }), 'EX', 600);
  return client.authorizationUrl({
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: generators.codeChallenge(verifier),
    code_challenge_method: 'S256',
    login_hint: email,
  });
}

/** Step 2: handle the provider callback and create a session. */
export async function finishSso(params: Record<string, string>) {
  const state = String(params.state || '');
  const raw = state ? await redis.get(`sso:${state}`) : null;
  if (!raw) throw new SsoError('This sign-in link has expired. Please start again.');
  await redis.del(`sso:${state}`);
  const { organizationId, nonce, verifier } = JSON.parse(raw);

  const conn = (await query<any>('SELECT * FROM organization_sso WHERE organization_id = $1 AND enabled = true', [organizationId]))[0];
  if (!conn) throw new SsoError('Single sign-on is no longer enabled for this organisation');
  const client = await oidcClient(conn);
  const tokenSet = await client.callback(callbackUrl(), params, { state, nonce, code_verifier: verifier });
  const claims = tokenSet.claims();
  const email = String(claims.email || '').toLowerCase();
  if (!email || claims.email_verified !== true) throw new SsoError('Your identity provider did not confirm a verified email address');

  const owned = await query('SELECT 1 FROM organization_domains WHERE organization_id = $1 AND domain = $2 AND verified_at IS NOT NULL', [organizationId, domainOf(email)]);
  if (!owned.length) throw new SsoError('Your email domain is not verified for this organisation', 403);

  return transaction(async (db) => {
    let user = (await db.query('SELECT id, email, first_name, last_name, avatar_url, is_active, deleted_at FROM users WHERE email = $1', [email])).rows[0];
    if (user && (!user.is_active || user.deleted_at)) throw new SsoError('This account is deactivated', 403);
    if (!user) {
      user = (await db.query(
        `INSERT INTO users (email, first_name, last_name, is_email_verified, email_verified_at) VALUES ($1, $2, $3, true, NOW())
         RETURNING id, email, first_name, last_name, avatar_url`,
        [email, claims.given_name || null, claims.family_name || null]
      )).rows[0];
    }
    await db.query(
      `INSERT INTO oauth_accounts (user_id, provider, provider_user_id) VALUES ($1, $2, $3) ON CONFLICT (provider, provider_user_id) DO NOTHING`,
      [user.id, `oidc:${organizationId}`, String(claims.sub)]
    );
    const member = await db.query('SELECT 1 FROM user_organizations WHERE user_id = $1 AND organization_id = $2', [user.id, organizationId]);
    if (!member.rows.length) {
      await db.query('INSERT INTO user_organizations (user_id, organization_id, is_owner) VALUES ($1, $2, false)', [user.id, organizationId]);
      await db.query(
        `INSERT INTO user_roles (user_id, role_id, organization_id) SELECT $1, id, $2 FROM roles WHERE name = 'org_member' ON CONFLICT DO NOTHING`,
        [user.id, organizationId]
      );
    }
    const tokens = generateTokens({ userId: user.id, email: user.email, organizationId });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.query('INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)', [user.id, hashToken(tokens.refreshToken), expiresAt]);
    logger.info('SSO sign-in', { userId: user.id, organizationId });
    return { user, tokens, organizationId };
  });
}

/** Used by password login: is this email's domain required to use SSO? */
export async function ssoRequiredFor(email: string): Promise<boolean> {
  const rows = await query(
    `SELECT 1 FROM organization_domains d JOIN organization_sso s ON s.organization_id = d.organization_id
      WHERE d.domain = $1 AND d.verified_at IS NOT NULL AND s.enabled AND s.enforce_sso`,
    [domainOf(email)]
  ).catch(() => []);
  return rows.length > 0;
}
