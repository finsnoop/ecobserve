import { Request, Response } from 'express';
import * as svc from '../services/measurement.service';
import { MeasurementError } from '../services/measurement.service';
import { eventBelongsToOrg, isUuid } from '../utils/ownership';
import { audit } from '../utils/audit';
import { importFromEventbrite } from '../services/eventbrite.service';
import { logger } from '../utils/logger';

type Handler = (req: Request, res: Response) => Promise<unknown>;

/** Wraps a handler: maps MeasurementError to its status and logs anything else as a 500. */
const handle = (fn: Handler) => async (req: Request, res: Response) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (error instanceof MeasurementError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Measurement error:', error);
    res.status(500).json({ error: 'Request failed' });
  }
};

/** Organisation-scoped handler: checks the event belongs to the caller's organisation. */
const forEvent = (fn: (req: Request, res: Response, eventId: string, orgId: string) => Promise<unknown>) =>
  handle(async (req, res) => {
    const orgId = req.organizationId!;
    const eventId = req.params.eventId;
    if (!(await eventBelongsToOrg(eventId, orgId))) return res.status(404).json({ error: 'Event not found' });
    return fn(req, res, eventId, orgId);
  });

export const saveFootprint = forEvent(async (req, res, eventId, orgId) => {
  const saved = await svc.saveFootprint(eventId, orgId, req.user?.userId ?? null, req.body);
  await audit(req, 'event.calculation_saved', 'event', eventId, { after: { mode: saved.mode, totalKg: saved.results.totalKg, engine: 'v2' } });
  res.status(201).json(saved);
});

export const listFootprints = forEvent(async (_req, res, eventId, orgId) => {
  res.json({ footprints: await svc.listFootprints(eventId, orgId) });
});

export const getFootprint = handle(async (req, res) => {
  if (!isUuid(req.params.footprintId)) { res.status(404).json({ error: 'Calculation not found' }); return; }
  const f = await svc.getFootprint(req.params.footprintId, req.organizationId!);
  if (!f) { res.status(404).json({ error: 'Calculation not found' }); return; }
  res.json({ footprint: f });
});

export const compare = forEvent(async (_req, res, eventId, orgId) => {
  res.json(await svc.comparePlanActual(eventId, orgId));
});

export const createSurvey = forEvent(async (req, res, eventId, orgId) => {
  const s = await svc.getOrCreateSurvey(eventId, orgId, req.user?.userId ?? null);
  res.status(201).json({ token: s.token, isOpen: s.is_open });
});

export const surveySummary = forEvent(async (_req, res, eventId, orgId) => {
  res.json(await svc.surveySummary(eventId, orgId));
});

export const setSurveyOpen = forEvent(async (req, res, eventId, orgId) => {
  const s = await svc.setSurveyOpen(eventId, orgId, !!req.body?.isOpen);
  res.json({ isOpen: s.is_open });
});

export const importSurvey = forEvent(async (req, res, eventId, orgId) => {
  const result = await svc.importSurveyCsv(eventId, orgId, req.user?.userId ?? null, req.body?.csv);
  await audit(req, 'event.travel_imported', 'event', eventId, { after: result });
  res.json(result);
});

export const createSupplierRequest = forEvent(async (req, res, eventId, orgId) => {
  res.status(201).json({ request: await svc.createSupplierRequest(eventId, orgId, req.user?.userId ?? null, req.body) });
});

export const listSupplierRequests = forEvent(async (_req, res, eventId, orgId) => {
  res.json({ requests: await svc.listSupplierRequests(eventId, orgId) });
});

export const cancelSupplierRequest = handle(async (req, res) => {
  if (!isUuid(req.params.requestId)) { res.status(404).json({ error: 'Request not found' }); return; }
  await svc.cancelSupplierRequest(req.params.requestId, req.organizationId!);
  res.json({ success: true });
});

// Public (token) endpoints
export const publicGetSurvey = handle(async (req, res) => { res.json(await svc.getPublicSurvey(req.params.token)); });
export const publicSubmitSurvey = handle(async (req, res) => { await svc.addSurveyResponse(req.params.token, req.body || {}); res.status(201).json({ success: true }); });
export const publicGetSupplierRequest = handle(async (req, res) => { res.json(await svc.getPublicSupplierRequest(req.params.token)); });
export const publicSubmitSupplierData = handle(async (req, res) => { res.json(await svc.submitSupplierData(req.params.token, req.body || {})); });

export const importEventbrite = forEvent(async (req, res, eventId, orgId) => {
  const result = await importFromEventbrite(eventId, orgId, req.user?.userId ?? null, req.body || {});
  await audit(req, 'event.travel_imported', 'event', eventId, { after: { source: 'eventbrite', ...result } });
  res.json(result);
});

export const publicLiveSurvey = handle(async (req, res) => { res.json(await svc.publicLiveSurvey(req.params.token)); });
