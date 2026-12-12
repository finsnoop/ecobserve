import { Router, Request, Response } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import * as iso from '../services/iso20121.service';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import { uuidParams } from '../middleware/params';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';

/** ISO 20121:2024 management-system module (Impact Leader and above). */
const router = uuidParams(Router());
router.use(authenticate, loadUserPermissions, requireOrganization, requireSubscription('impact'));

const wrap = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof iso.IsoError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('ISO 20121 module error', error);
    res.status(500).json({ error: 'Request failed' });
  }
};

router.get('/', requirePermission('event:read'), wrap(async (req, res) => { res.json(await iso.list(req.organizationId!)); }));
router.post('/', requirePermission('event:update'), wrap(async (req, res) => {
  const r = await iso.create(req.organizationId!, req.user!.userId, req.body);
  await audit(req, 'iso20121.record_created', 'iso20121_record', r.id, { after: { kind: r.kind } });
  res.status(201).json({ record: r });
}));
router.put('/:id', requirePermission('event:update'), wrap(async (req, res) => { res.json({ record: await iso.update(req.organizationId!, req.params.id, req.body) }); }));
router.delete('/:id', requirePermission('event:update'), wrap(async (req, res) => { await iso.remove(req.organizationId!, req.params.id); res.json({ success: true }); }));
router.get('/evidence-pack.xlsx', requirePermission('report:export'), wrap(async (req, res) => {
  const buf = await iso.evidencePack(req.organizationId!);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="iso20121-evidence-pack.xlsx"');
  res.send(buf);
}));

export default router;
