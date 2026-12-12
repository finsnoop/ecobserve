import { Router } from 'express';
import { pool } from '../config/database';
import { redis } from '../config/redis';
import authRoutes from './auth.routes';
import eventRoutes from './event.routes';
import costRoutes from './cost.routes';
import incentiveRoutes from './incentive.routes';
import organizationRoutes from './organization.routes';
import tourRoutes from './tour.routes';
import settingsRoutes from './settings.routes';
import paymentRoutes from './payment.routes';
import statisticsRoutes from './statistics.routes';
import subscriptionRoutes from './subscription.routes';
import analyticsRoutes from './analytics.routes';
import recommendationsRoutes from './recommendations.routes';
import plannerRoutes from './planner.routes';
import certificateRoutes from './certificate.routes';
import impactLeaderRoutes from './impact-leader.routes';
import enterpriseRoutes from './enterprise.routes';
import swaggerRoutes from './swagger.routes';
import measurementRoutes from './measurement.routes';
import publicRoutes from './public.routes';
import exportRoutes from './export.routes';
import clientRoutes from './client.routes';
import adminRoutes from './admin.routes';
import iso20121Routes from './iso20121.routes';
import workspaceRoutes from './workspace.routes';
import { queueStatus } from '../jobs/queue';

const router = Router();

// Health check
// Health check: reports 503 if the database or Redis is unreachable, so uptime
// monitors and the container HEALTHCHECK see real failures.
router.get('/health', async (req, res) => {
  const withTimeout = <T,>(p: Promise<T>) =>
    Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))]);
  const [db, cache] = await Promise.allSettled([withTimeout(pool.query('SELECT 1')), withTimeout(redis.ping())]);
  const checks = { database: db.status === 'fulfilled' ? 'ok' : 'down', redis: cache.status === 'fulfilled' ? 'ok' : 'down' };
  const healthy = checks.database === 'ok' && checks.redis === 'ok';
  // Background jobs are reported but do not fail the API health check: queued work waits safely for the worker.
  const jobs = await withTimeout(queueStatus()).catch(() => null);
  const workerCheck = jobs ? (jobs.workerAlive ? 'ok' : 'down') : 'unknown';
  res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'degraded', checks: { ...checks, worker: workerCheck }, jobs, timestamp: new Date().toISOString() });
});

// API Documentation (Swagger)
router.use('/docs', swaggerRoutes);

// Mount routes
router.use('/auth', authRoutes);
router.use('/events', eventRoutes);
router.use('/workspace', workspaceRoutes);
router.use('/costs', costRoutes);
router.use('/incentives', incentiveRoutes);
router.use('/organizations', organizationRoutes);
router.use('/tour', tourRoutes);
router.use('/settings', settingsRoutes);
router.use('/payments', paymentRoutes);
router.use('/statistics', statisticsRoutes);
router.use('/subscription', subscriptionRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/recommendations', recommendationsRoutes);
router.use('/planner', plannerRoutes);
router.use('/certificates', certificateRoutes);
router.use('/impact-leader', impactLeaderRoutes);
router.use('/enterprise', enterpriseRoutes);
router.use('/measurement', measurementRoutes);
router.use('/public', publicRoutes);
router.use('/exports', exportRoutes);
router.use('/clients', clientRoutes);
router.use('/admin', adminRoutes);
router.use('/iso20121', iso20121Routes);

export default router;

