import { Router, Request, Response } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';
import { computeLevers, compareFormats } from '../shared/scenarios';
import { checkInputs, MeasurementError } from '../services/measurement.service';
import * as ws from '../services/workspace.service';
import { logger } from '../utils/logger';

/**
 * The signed-in user's workspace in progress, per organisation (GET/PUT/DELETE), and the
 * computed reduction levers and format comparison for a set of inputs.
 */
const router = Router();
router.use(authenticate, loadUserPermissions, requireOrganization, requirePermission('event:read'));

const wrap = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof ws.WorkspaceError) { res.status(error.status).json({ error: error.message }); return; }
    if (error instanceof MeasurementError) { res.status(400).json({ error: error.message }); return; }
    logger.error('Workspace request failed', error);
    res.status(500).json({ error: 'Request failed' });
  }
};

router.get('/', wrap(async (req, res) => { res.json(await ws.getState(req.user!.userId, req.organizationId!)); }));
router.put('/', wrap(async (req, res) => { res.json(await ws.putState(req.user!.userId, req.organizationId!, req.body?.state)); }));
router.delete('/', wrap(async (req, res) => { await ws.clearState(req.user!.userId, req.organizationId!); res.json({ success: true }); }));

/** Reduction levers for the given inputs, each computed by re-running the sourced engine. */
router.post('/levers', wrap(async (req, res) => {
  checkInputs(req.body?.inputs);
  res.json({ levers: computeLevers(req.body.inputs) });
}));

/** In-person vs hybrid vs virtual for the same event. */
router.post('/formats', wrap(async (req, res) => {
  checkInputs(req.body?.inputs);
  const share = Number(req.body?.remoteSharePct ?? 50);
  const hours = Number(req.body?.hoursPerDay ?? 8);
  if (!(share >= 0 && share <= 100) || !(hours >= 0 && hours <= 24)) throw new ws.WorkspaceError('remoteSharePct must be 0-100 and hoursPerDay 0-24');
  res.json({ formats: compareFormats(req.body.inputs, share, hours) });
}));

export default router;
