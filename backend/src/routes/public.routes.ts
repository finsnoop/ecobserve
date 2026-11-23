import { Router } from 'express';
import { publicSubmissionRateLimiter } from '../middleware/rate-limiter';
import * as c from '../controllers/measurement.controller';
import { submitContactMessage, ContactError } from '../services/contact.service';
import badgeService from '../services/badge.service';
import { publicBenchmarkTable } from '../services/benchmark.service';
import { query } from '../config/database';
import { publicClientView, ClientError } from '../services/client.service';
import { logger } from '../utils/logger';

/** Token-based public forms: attendee travel survey and supplier data requests. No login. */
const router = Router();

router.get('/surveys/:token', c.publicGetSurvey);
router.post('/surveys/:token/responses', publicSubmissionRateLimiter, c.publicSubmitSurvey);
router.get('/surveys/:token/live', c.publicLiveSurvey);
router.get('/supplier-requests/:token', c.publicGetSupplierRequest);
router.post('/supplier-requests/:token', publicSubmissionRateLimiter, c.publicSubmitSupplierData);

router.post('/contact', publicSubmissionRateLimiter, async (req, res) => {
  try {
    await submitContactMessage(req.body);
    res.status(201).json({ success: true });
  } catch (error) {
    if (error instanceof ContactError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Contact form failed', error);
    res.status(500).json({ error: 'Your message could not be sent. Please email support@ecobserve.com.' });
  }
});

// Public badge verification (codes are 16 hex characters)
router.get('/badges/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').toUpperCase();
    if (!/^[0-9A-F]{16}$/.test(code)) { res.status(404).json({ error: 'Badge not found' }); return; }
    const badge: any = await badgeService.verifyBadge(code);
    if (!badge) { res.status(404).json({ error: 'Badge not found' }); return; }
    const org = await query<{ name: string }>('SELECT name FROM organizations WHERE id = $1', [badge.organization_id]);
    res.json({ organizationName: org[0]?.name || 'Organisation', level: badge.level, issuedAt: badge.issued_at, metrics: badge.metrics });
  } catch (error) {
    logger.error('Badge verification failed', error);
    res.status(500).json({ error: 'Verification failed' });
  }
});

// Public benchmark table: aggregated, anonymised medians by event type (P3-04)
router.get('/benchmarks', async (_req, res) => {
  try {
    res.json(await publicBenchmarkTable());
  } catch (error) {
    logger.error('Benchmark table failed', error);
    res.status(500).json({ error: 'Failed to load benchmarks' });
  }
});

// Read-only client view from an agency's share link (P2-07)
router.get('/clients/:token', async (req, res) => {
  try {
    res.json(await publicClientView(req.params.token));
  } catch (error) {
    if (error instanceof ClientError) { res.status(error.status).json({ error: error.message }); return; }
    logger.error('Client view failed', error);
    res.status(500).json({ error: 'Failed to load' });
  }
});

export default router;
