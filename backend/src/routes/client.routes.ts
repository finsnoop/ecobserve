import { Router, Request, Response } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import * as svc from '../services/client.service';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import { uuidParams } from '../middleware/params';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';

/** Client workspaces (Impact Leader and above). */
const router = uuidParams(Router());
router.use(authenticate, loadUserPermissions, requireOrganization, requireSubscription('impact'));

const wrap = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof svc.ClientError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Client workspace error', error);
    res.status(500).json({ error: 'Request failed' });
  }
};

router.get('/', requirePermission('event:read'), wrap(async (req, res) => { res.json({ clients: await svc.listClients(req.organizationId!) }); }));
router.post('/', requirePermission('organization:update'), wrap(async (req, res) => {
  const c = await svc.createClient(req.organizationId!, req.body);
  await audit(req, 'client.created', 'client', c.id, { after: { name: c.name } });
  res.status(201).json({ client: c });
}));
router.delete('/:clientId', requirePermission('organization:update'), wrap(async (req, res) => {
  await svc.deleteClient(req.organizationId!, req.params.clientId);
  await audit(req, 'client.deleted', 'client', req.params.clientId);
  res.json({ success: true });
}));
router.put('/events/:eventId', requirePermission('event:update'), wrap(async (req, res) => {
  await svc.assignEvent(req.organizationId!, req.params.eventId, req.body?.clientId || null);
  res.json({ success: true });
}));
router.get('/:clientId/events', requirePermission('event:read'), wrap(async (req, res) => {
  res.json({ events: await svc.clientEventResults(req.organizationId!, req.params.clientId) });
}));
router.post('/:clientId/share-link', requirePermission('organization:update'), wrap(async (req, res) => {
  const link = await svc.createShareLink(req.organizationId!, req.params.clientId, req.user?.userId ?? null);
  await audit(req, 'client.share_link_created', 'client', req.params.clientId);
  res.status(201).json(link);
}));
router.delete('/:clientId/share-link', requirePermission('organization:update'), wrap(async (req, res) => {
  await svc.revokeShareLinks(req.organizationId!, req.params.clientId);
  await audit(req, 'client.share_links_revoked', 'client', req.params.clientId);
  res.json({ success: true });
}));

export default router;
