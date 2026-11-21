import { Router } from 'express';
import { publicSubmissionRateLimiter } from '../middleware/rate-limiter';
import * as c from '../controllers/measurement.controller';

/** Token-based public forms: attendee travel survey and supplier data requests. No login. */
const router = Router();

router.get('/surveys/:token', c.publicGetSurvey);
router.post('/surveys/:token/responses', publicSubmissionRateLimiter, c.publicSubmitSurvey);
router.get('/supplier-requests/:token', c.publicGetSupplierRequest);
router.post('/supplier-requests/:token', publicSubmissionRateLimiter, c.publicSubmitSupplierData);

export default router;
