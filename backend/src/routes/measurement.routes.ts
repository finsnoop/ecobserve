import { Router } from 'express';
import { authenticate, requireOrganization } from '../middleware/auth';
import { requireSubscription } from '../middleware/subscription';
import * as c from '../controllers/measurement.controller';

/** Detailed measurement (methodology v2). Planner tier and above. */
const router = Router();
router.use(authenticate, requireOrganization, requireSubscription('planner'));

router.post('/events/:eventId/footprints', c.saveFootprint);
router.get('/events/:eventId/footprints', c.listFootprints);
router.get('/events/:eventId/compare', c.compare);
router.get('/footprints/:footprintId', c.getFootprint);

router.post('/events/:eventId/survey', c.createSurvey);
router.get('/events/:eventId/survey', c.surveySummary);
router.patch('/events/:eventId/survey', c.setSurveyOpen);
router.post('/events/:eventId/survey/import', c.importSurvey);

router.post('/events/:eventId/supplier-requests', c.createSupplierRequest);
router.get('/events/:eventId/supplier-requests', c.listSupplierRequests);
router.delete('/supplier-requests/:requestId', c.cancelSupplierRequest);

export default router;
