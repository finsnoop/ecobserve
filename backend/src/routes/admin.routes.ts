import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requirePlatformAdmin } from '../middleware/platform-admin';
import { recordRetirement, OffsetError } from '../services/carbon-offset.service';
import { query } from '../config/database';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import { isUuid } from '../utils/ownership';

/** EcobServe staff operations (role super_admin). */
const router = Router();
router.use(authenticate, requirePlatformAdmin);

const wrap = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
  try { await fn(req, res); } catch (error) {
    if (error instanceof OffsetError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Admin operation failed', error);
    res.status(500).json({ error: 'Request failed' });
  }
};

// Offset projects can only be listed with a registry record (P0-07 / P3-01).
router.post('/offset-projects', wrap(async (req, res) => {
  const b = req.body || {};
  const required = ['projectName', 'projectType', 'location', 'registry', 'registryProjectId', 'registryUrl', 'pricePerTonZar', 'availableTons'];
  const missing = required.filter((k) => b[k] === undefined || b[k] === '');
  if (missing.length) { res.status(400).json({ error: `Missing: ${missing.join(', ')}` }); return; }
  if (!/^https:\/\//.test(b.registryUrl)) { res.status(400).json({ error: 'registryUrl must be a https link to the registry record' }); return; }
  const rows = await query<any>(
    `INSERT INTO carbon_offsets (project_name, project_type, location, certification, price_per_ton_zar, available_tons, description, registry, registry_project_id, registry_url, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
     ON CONFLICT (project_name) DO UPDATE SET price_per_ton_zar = EXCLUDED.price_per_ton_zar, available_tons = EXCLUDED.available_tons,
       registry = EXCLUDED.registry, registry_project_id = EXCLUDED.registry_project_id, registry_url = EXCLUDED.registry_url, is_active = true
     RETURNING id`,
    [b.projectName, b.projectType, b.location, b.registry, Number(b.pricePerTonZar), Number(b.availableTons), b.description || null, b.registry, b.registryProjectId, b.registryUrl]
  );
  await audit(req, 'admin.offset_project_saved', 'offset_project', null, { after: { id: rows[0].id, registryProjectId: b.registryProjectId } });
  res.status(201).json({ id: rows[0].id });
}));

router.get('/offset-purchases', wrap(async (_req, res) => {
  res.json({ purchases: await query(`SELECT * FROM offset_purchases WHERE status IN ('pending', 'paid') ORDER BY created_at`) });
}));

router.post('/offset-purchases/:id/retire', wrap(async (req, res) => {
  await recordRetirement(Number(req.params.id), req.body?.serial, req.body?.registryUrl);
  await audit(req, 'admin.offset_retired', 'offset_purchase', null, { after: { purchaseId: Number(req.params.id), serial: req.body?.serial } });
  res.json({ success: true });
}));

// Third-party verification statements (P3-06). Only recorded from a published statement.
router.post('/events/:eventId/verifications', wrap(async (req, res) => {
  const b = req.body || {};
  if (!isUuid(req.params.eventId)) { res.status(404).json({ error: 'Event not found' }); return; }
  if (!b.verifierName || !b.standard || !['limited', 'reasonable'].includes(b.assuranceLevel) || !/^https:\/\//.test(String(b.statementUrl || '')) || !b.verifiedOn) {
    res.status(400).json({ error: 'verifierName, standard, assuranceLevel (limited|reasonable), statementUrl (https) and verifiedOn are required' }); return;
  }
  const rows = await query<any>(
    `INSERT INTO event_verifications (event_id, footprint_id, verifier_name, standard, assurance_level, statement_url, verified_on, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [req.params.eventId, isUuid(b.footprintId) ? b.footprintId : null, b.verifierName, b.standard, b.assuranceLevel, b.statementUrl, b.verifiedOn, req.user!.userId]
  );
  await audit(req, 'admin.verification_recorded', 'event', req.params.eventId, { after: { verifier: b.verifierName } });
  res.status(201).json({ id: rows[0].id });
}));

export default router;
