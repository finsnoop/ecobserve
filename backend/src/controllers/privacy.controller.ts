import { Request, Response } from 'express';
import { exportUserData, deleteAccount, AccountDeletionError } from '../services/privacy.service';
import { audit, getOrganizationAuditLog } from '../utils/audit';
import { logger } from '../utils/logger';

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
