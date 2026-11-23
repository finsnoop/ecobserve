/** Integration: OIDC single sign-on against a mock identity provider (real token exchange and signature checks). */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import { AddressInfo } from 'net';
import { generateKeyPairSync, createSign, randomUUID, randomBytes } from 'crypto';

const d = process.env.INTEGRATION === '1' ? describe : describe.skip;
let app: any; let pool: any; let redis: any; let idp: any; let issuer = '';
const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...(publicKey.export({ format: 'jwk' }) as any), kid: 'k1', alg: 'RS256', use: 'sig' };
let pending: { nonce: string; email: string; verified: boolean } = { nonce: '', email: '', verified: true };

function idToken(claims: Record<string, unknown>) {
  const header = b64u(JSON.stringify({ alg: 'RS256', kid: 'k1', typ: 'JWT' }));
  const body = b64u(JSON.stringify(claims));
  const sig = createSign('RSA-SHA256').update(`${header}.${body}`).sign(privateKey);
  return `${header}.${body}.${b64u(sig)}`;
}

d('single sign-on (OIDC)', () => {
  beforeAll(async () => {
    process.env.SSO_ENCRYPTION_KEY = randomBytes(32).toString('base64');
    const m = express();
    m.use(express.urlencoded({ extended: true }));
    m.get('/.well-known/openid-configuration', (_req, res) => res.json({
      issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/jwks`,
      response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'],
    }));
    m.get('/jwks', (_req, res) => res.json({ keys: [jwk] }));
    m.post('/token', (_req, res) => {
      const now = Math.floor(Date.now() / 1000);
      res.json({ access_token: 'at', token_type: 'Bearer', expires_in: 300, id_token: idToken({
        iss: issuer, aud: 'client-1', sub: `sub-${pending.email}`, iat: now, exp: now + 300, nonce: pending.nonce,
        email: pending.email, email_verified: pending.verified, given_name: 'Sam',
      }) });
    });
    idp = m.listen(0);
    issuer = `http://127.0.0.1:${(idp.address() as AddressInfo).port}`;

    app = (await import('../../src/index')).default;
    pool = (await import('../../src/config/database')).pool;
    redis = (await import('../../src/config/redis')).redis;
    await redis.flushdb();
  });
  afterAll(async () => { idp?.close(); await pool?.end(); redis?.disconnect(); });

  async function setupOrg(domain: string) {
    const reg = await request(app).post('/api/auth/register').send({
      email: `admin-${randomUUID().slice(0, 6)}@${domain}`, password: 'Correct-Horse-9-Battery!', firstName: 'Ada', lastName: 'Admin', organizationName: `Org ${domain}`,
    });
    const token = reg.body.accessToken; const orgId = reg.body.organization.id;
    await pool.query("UPDATE organizations SET subscription_tier = 'enterprise', subscription_expires_at = NOW() + INTERVAL '30 days' WHERE id = $1", [orgId]);
    return { token, orgId, auth: (r: request.Test) => r.set('Authorization', `Bearer ${token}`).set('X-Organization-Id', orgId) };
  }

  it('rejects public email domains and unverified domains', async () => {
    const o = await setupOrg('acme-sso.test');
    expect((await o.auth(request(app).post('/api/settings/sso/domains')).send({ domain: 'gmail.com' })).status).toBe(400);
    const add = await o.auth(request(app).post('/api/settings/sso/domains')).send({ domain: 'acme-sso.test' });
    expect(add.status).toBe(200);
    const dom = add.body.domains[0];
    expect(dom.txtRecord).toMatch(/^ecobserve-verification=/);
    // DNS has no such record, so verification fails and SSO cannot be enabled
    expect((await o.auth(request(app).post(`/api/settings/sso/domains/${dom.id}/verify`))).status).toBe(400);
    const put = await o.auth(request(app).put('/api/settings/sso')).send({ issuerUrl: 'https://idp.example', clientId: 'x', clientSecret: 'y', enabled: true });
    expect(put.status).toBe(400);
    expect(put.body.error).toMatch(/Verify at least one email domain/);
  });

  it('signs in a verified-domain user, adds them to the organisation, and enforces SSO for passwords', async () => {
    const domain = `bank${randomUUID().slice(0, 4)}.test`;
    const o = await setupOrg(domain);
    const { encryptSecret } = await import('../../src/services/sso.service');
    // Simulate a verified domain and a saved connection (the mock issuer is http, which the admin form does not accept).
    await pool.query("INSERT INTO organization_domains (organization_id, domain, verification_token, verified_at) VALUES ($1, $2, 't', NOW())", [o.orgId, domain]);
    await pool.query('INSERT INTO organization_sso (organization_id, issuer_url, client_id, client_secret_enc, enabled, enforce_sso) VALUES ($1, $2, $3, $4, true, true)',
      [o.orgId, issuer, 'client-1', encryptSecret('secret-1')]);
    const secretRow = await pool.query('SELECT client_secret_enc FROM organization_sso WHERE organization_id = $1', [o.orgId]);
    expect(secretRow.rows[0].client_secret_enc).not.toContain('secret-1');

    const email = `sam@${domain}`;
    const start = await request(app).post('/api/auth/sso/start').send({ email });
    expect(start.status, JSON.stringify(start.body)).toBe(200);
    const url = new URL(start.body.url);
    expect(url.origin).toBe(issuer);
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    pending = { nonce: url.searchParams.get('nonce')!, email, verified: true };

    const cb = await request(app).get(`/api/auth/sso/callback?code=abc&state=${url.searchParams.get('state')}`);
    expect(cb.status).toBe(302);
    expect(cb.headers.location).toMatch(/\/auth\/callback$/);
    expect(String(cb.headers['set-cookie'])).toMatch(/refreshToken=/);
    const member = await pool.query('SELECT 1 FROM user_organizations uo JOIN users u ON u.id = uo.user_id WHERE u.email = $1 AND uo.organization_id = $2', [email, o.orgId]);
    expect(member.rows.length).toBe(1);

    // state is single-use
    const replay = await request(app).get(`/api/auth/sso/callback?code=abc&state=${url.searchParams.get('state')}`);
    expect(replay.headers.location).toMatch(/error=/);

    // password login for this domain is blocked while SSO is enforced
    const pw = await request(app).post('/api/auth/login').send({ email: `admin-x@${domain}`, password: 'whatever-1A!' });
    expect(pw.status).toBe(403);
    expect(pw.body.sso).toBe(true);
  });

  it('refuses identities without a verified email', async () => {
    const domain = `ins${randomUUID().slice(0, 4)}.test`;
    const o = await setupOrg(domain);
    const { encryptSecret } = await import('../../src/services/sso.service');
    await pool.query("INSERT INTO organization_domains (organization_id, domain, verification_token, verified_at) VALUES ($1, $2, 't', NOW())", [o.orgId, domain]);
    await pool.query('INSERT INTO organization_sso (organization_id, issuer_url, client_id, client_secret_enc, enabled) VALUES ($1, $2, $3, $4, true)', [o.orgId, issuer, 'client-1', encryptSecret('s')]);
    const start = await request(app).post('/api/auth/sso/start').send({ email: `lee@${domain}` });
    const url = new URL(start.body.url);
    pending = { nonce: url.searchParams.get('nonce')!, email: `lee@${domain}`, verified: false };
    const cb = await request(app).get(`/api/auth/sso/callback?code=abc&state=${url.searchParams.get('state')}`);
    expect(decodeURIComponent(cb.headers.location)).toMatch(/verified email/);
  });
});
