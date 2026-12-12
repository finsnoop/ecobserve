import { Router, Request, Response } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import { eventsCsv, eventsXlsx, eventReportPack, ExportError } from '../services/export.service';
import { eventReportPdf } from '../services/report-pdf.service';
import { eventBelongsToOrg, isUuid } from '../utils/ownership';
import { audit } from '../utils/audit';
import { logger } from '../utils/logger';
import { uuidParams } from '../middleware/params';
import { loadUserPermissions, requirePermission } from '../middleware/rbac';

/** Data exports (Impact Leader and above, or an Enterprise API key). */
const router = uuidParams(Router());
router.use(authenticate, loadUserPermissions, requireOrganization, requireSubscription('impact'), requirePermission('report:export'));

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const today = () => new Date().toISOString().slice(0, 10);
/** Optional ?clientId= filter (validated UUID). */
const clientFilter = (req: Request) => (typeof req.query.clientId === 'string' && isUuid(req.query.clientId) ? req.query.clientId : undefined);

const wrap = (fn: (req: Request, res: Response) => Promise<void>) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error instanceof ExportError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Export failed:', error);
    res.status(500).json({ error: 'Export failed' });
  }
};

router.get('/events.csv', wrap(async (req, res) => {
  const csv = await eventsCsv(req.organizationId!, clientFilter(req));
  await audit(req, 'data.export_events', 'organization', req.organizationId!, { after: { format: 'csv' } });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ecobserve-events-${today()}.csv"`);
  res.send('﻿' + csv); // BOM so Excel opens UTF-8 correctly
}));

router.get('/events.xlsx', wrap(async (req, res) => {
  const buf = await eventsXlsx(req.organizationId!, clientFilter(req));
  await audit(req, 'data.export_events', 'organization', req.organizationId!, { after: { format: 'xlsx' } });
  res.setHeader('Content-Type', XLSX);
  res.setHeader('Content-Disposition', `attachment; filename="ecobserve-events-${today()}.xlsx"`);
  res.send(buf);
}));

router.get('/events/:eventId/report.xlsx', wrap(async (req, res) => {
  if (!(await eventBelongsToOrg(req.params.eventId, req.organizationId))) { res.status(404).json({ error: 'Event not found' }); return; }
  const { buffer, fileName } = await eventReportPack(req.params.eventId, req.organizationId!);
  await audit(req, 'data.export_report', 'event', req.params.eventId);
  res.setHeader('Content-Type', XLSX);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(buffer);
}));

const pdfRoute = (kind: 'report', make: typeof eventReportPdf) => wrap(async (req, res) => {
  if (!(await eventBelongsToOrg(req.params.eventId, req.organizationId))) { res.status(404).json({ error: 'Event not found' }); return; }
  const { buffer, fileName } = await make(req.params.eventId, req.organizationId!);
  await audit(req, `data.export_${kind.replace('-', '_')}`, 'event', req.params.eventId);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.send(buffer);
});

// Client-ready PDF report (P2-03). The bid pack (P2-06) is on /measurement (Planner and above).
router.get('/events/:eventId/report.pdf', pdfRoute('report', eventReportPdf));

export default router;
