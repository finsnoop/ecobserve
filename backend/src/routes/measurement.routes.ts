import { Router } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import * as c from '../controllers/measurement.controller';
import { bidPackPdf } from '../services/report-pdf.service';
import { ExportError } from '../services/export.service';
import { eventBelongsToOrg } from '../utils/ownership';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import { uuidParams } from '../middleware/params';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';

/** Detailed measurement (methodology v2). Planner tier and above. */
const router = uuidParams(Router());
router.use(authenticate, loadUserPermissions, requireOrganization, requireSubscription('planner'));

router.post('/events/:eventId/footprints', requirePermission('event:update'), c.saveFootprint);
router.get('/events/:eventId/footprints', requirePermission('event:read'), c.listFootprints);
router.get('/events/:eventId/compare', requirePermission('event:read'), c.compare);
router.get('/footprints/:footprintId', requirePermission('event:read'), c.getFootprint);

router.post('/events/:eventId/survey', requirePermission('event:update'), c.createSurvey);
router.get('/events/:eventId/survey', requirePermission('event:read'), c.surveySummary);
router.patch('/events/:eventId/survey', requirePermission('event:update'), c.setSurveyOpen);
router.post('/events/:eventId/survey/import', requirePermission('event:update'), c.importSurvey);
router.post('/events/:eventId/survey/import-eventbrite', requirePermission('event:update'), c.importEventbrite);

router.post('/events/:eventId/supplier-requests', requirePermission('event:update'), c.createSupplierRequest);
router.get('/events/:eventId/supplier-requests', requirePermission('event:read'), c.listSupplierRequests);
router.delete('/supplier-requests/:requestId', requirePermission('event:update'), c.cancelSupplierRequest);

// Bid / tender pack PDF from the latest Estimate or Plan (P2-06)
router.get('/events/:eventId/bid-pack.pdf', requirePermission('report:export'), async (req, res) => {
  try {
    if (!(await eventBelongsToOrg(req.params.eventId, req.organizationId))) { res.status(404).json({ error: 'Event not found' }); return; }
    const { buffer, fileName } = await bidPackPdf(req.params.eventId, req.organizationId!);
    await audit(req, 'data.export_bid_pack', 'event', req.params.eventId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  } catch (error) {
    if (error instanceof ExportError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Bid pack failed', error);
    res.status(500).json({ error: 'Bid pack failed' });
  }
});

export default router;
