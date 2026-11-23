import { Request, Response } from 'express';
import { exportUserData, deleteAccount, AccountDeletionError } from '../services/privacy.service';
import { audit, getOrganizationAuditLog } from '../utils/audit';
import { logger } from '../utils/logger';
import { createApiKey, listApiKeys, revokeApiKey, ApiKeyError } from '../services/api-key.service';
import { isUuid } from '../utils/ownership';
import { query } from '../config/database';
import * as sso from '../services/sso.service';

/** GET /api/settings/export — download all personal data as JSON. */
export async function exportMyData(req: Request, res: Response) {
  try {
    const userId = req.user!.userId;
    const data = await exportUserData(userId);
    if (!data) return res.status(404).json({ error: 'Account not found' });
    await audit(req, 'data.export', 'user', userId);
    res.setHeader('Content-Disposition', `attachment; filename="ecobserve-data-${new Date().toISOString().slice(0, 10)}.json"`);
    return res.json(data);
  } catch (error) {
    logger.error('Data export failed:', error);
    return res.status(500).json({ error: 'Data export failed' });
  }
}

/** DELETE /api/settings/account — body: { password, confirm: "DELETE" } */
export async function deleteMyAccount(req: Request, res: Response) {
  try {
    const userId = req.user!.userId;
    if (req.body?.confirm !== 'DELETE') {
      return res.status(400).json({ error: 'Type DELETE to confirm account deletion' });
    }
    await audit(req, 'account.delete', 'user', userId);
    await deleteAccount(userId, req.body?.password);
    res.clearCookie('refreshToken');
    return res.json({ success: true });
  } catch (error) {
    if (error instanceof AccountDeletionError) return res.status(error.status).json({ error: error.message });
    logger.error('Account deletion failed:', error);
    return res.status(500).json({ error: 'Account deletion failed' });
  }
}

/** GET /api/settings/audit-log — organisation activity log (owners and admins). */
export async function getAuditLog(req: Request, res: Response) {
  try {
    const limit = parseInt(String(req.query.limit ?? '100'), 10) || 100;
    const offset = parseInt(String(req.query.offset ?? '0'), 10) || 0;
    const rows = await getOrganizationAuditLog(req.organizationId!, limit, offset);
    return res.json({ entries: rows });
  } catch (error) {
    logger.error('Audit log read failed:', error);
    return res.status(500).json({ error: 'Failed to load activity log' });
  }
}

// ---------------------------------------------------------------- API keys (Enterprise)

export async function getApiKeys(req: Request, res: Response) {
  try {
    return res.json({ keys: await listApiKeys(req.organizationId!) });
  } catch (error) {
    logger.error('List API keys failed:', error);
    return res.status(500).json({ error: 'Failed to load API keys' });
  }
}

export async function postApiKey(req: Request, res: Response) {
  try {
    const key = await createApiKey(req.organizationId!, req.user!.userId, req.body?.name, req.body?.scopes);
    await audit(req, 'api_key.created', 'api_key', key.id, { after: { name: key.name, scopes: key.scopes } });
    return res.status(201).json({ key: { id: key.id, name: key.name, prefix: key.key_prefix, scopes: key.scopes, createdAt: key.created_at }, secret: key.key });
  } catch (error) {
    if (error instanceof ApiKeyError) return res.status(error.status).json({ error: error.message });
    logger.error('Create API key failed:', error);
    return res.status(500).json({ error: 'Failed to create API key' });
  }
}

export async function deleteApiKey(req: Request, res: Response) {
  try {
    if (!isUuid(req.params.id)) return res.status(404).json({ error: 'Key not found' });
    await revokeApiKey(req.organizationId!, req.params.id);
    await audit(req, 'api_key.revoked', 'api_key', req.params.id);
    return res.json({ success: true });
  } catch (error) {
    if (error instanceof ApiKeyError) return res.status(error.status).json({ error: error.message });
    logger.error('Revoke API key failed:', error);
    return res.status(500).json({ error: 'Failed to revoke API key' });
  }
}

// ---------------------------------------------------------------- Organisation privacy settings
export async function getOrgPrivacy(req: Request, res: Response) {
  const rows = await query<{ benchmark_opt_out: boolean }>('SELECT benchmark_opt_out FROM organizations WHERE id = $1', [req.organizationId]);
  return res.json({ benchmarkOptOut: !!rows[0]?.benchmark_opt_out });
}

export async function putOrgPrivacy(req: Request, res: Response) {
  const optOut = !!req.body?.benchmarkOptOut;
  await query('UPDATE organizations SET benchmark_opt_out = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1', [req.organizationId, optOut]);
  await audit(req, 'org.benchmark_opt_out', 'organization', req.organizationId!, { after: { optOut } });
  return res.json({ benchmarkOptOut: optOut });
}

// ---------------------------------------------------------------- SSO configuration (Enterprise)
const ssoHandler = (fn: (req: Request) => Promise<unknown>) => async (req: Request, res: Response) => {
  try {
    res.json(await fn(req));
  } catch (error) {
    if (error instanceof sso.SsoError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('SSO configuration error', error);
    res.status(500).json({ error: 'SSO configuration failed' });
  }
};
export const getSso = ssoHandler((req) => sso.getConfig(req.organizationId!));
export const putSso = ssoHandler(async (req) => {
  const r = await sso.saveConfig(req.organizationId!, req.user!.userId, req.body);
  await audit(req, 'org.sso_updated', 'organization', req.organizationId!, { after: { issuer: req.body?.issuerUrl, enabled: !!req.body?.enabled, enforce: !!req.body?.enforceSso } });
  return r;
});
export const addSsoDomain = ssoHandler((req) => sso.addDomain(req.organizationId!, req.body?.domain));
export const removeSsoDomain = ssoHandler((req) => sso.removeDomain(req.organizationId!, req.params.id));
export const verifySsoDomain = ssoHandler(async (req) => {
  const r = await sso.verifyDomain(req.organizationId!, req.params.id);
  await audit(req, 'org.domain_verified', 'organization', req.organizationId!);
  return r;
});
