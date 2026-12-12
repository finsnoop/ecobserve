/**
 * Background worker: run as its own process/container (`node dist/worker.js`).
 * Processes queued emails and runs scheduled maintenance, so API instances only enqueue.
 */
import { Worker, type Job } from 'bullmq';
import { writeFile } from 'fs/promises';
import { config, validateProductionConfig } from './config';
import { logger } from './utils/logger';
import { pool } from './config/database';
import { redis } from './config/redis';
import { connection, QUEUE_PREFIX, WORKER_HEARTBEAT_KEY, getMaintenanceQueue, closeQueues, type EmailJob } from './jobs/queue';
import { deliverEmail } from './services/email.service';
import { purgeExpiredData } from './services/privacy.service';
import { releaseExpiredReservations } from './services/carbon-offset.service';

validateProductionConfig();

const maintenance: Record<string, () => Promise<unknown>> = {
  'retention-purge': purgeExpiredData,
  'offset-reservations': releaseExpiredReservations,
};

const emailWorker = new Worker<EmailJob>('email', async (job: Job<EmailJob>) => {
  await deliverEmail(job.data);
}, { connection, prefix: QUEUE_PREFIX, concurrency: 5 });

const maintenanceWorker = new Worker('maintenance', async (job: Job) => {
  const run = maintenance[job.name];
  if (!run) throw new Error(`Unknown maintenance job: ${job.name}`);
  const result = await run();
  logger.info(`Maintenance job ${job.name} finished`, { result });
  return result;
}, { connection, prefix: QUEUE_PREFIX, concurrency: 1 });

for (const w of [emailWorker, maintenanceWorker]) {
  // Never log job data: emails carry personal data.
  w.on('failed', (job, err) => logger.error(`Job ${w.name}/${job?.name} ${job?.id} failed (attempt ${job?.attemptsMade}): ${err.message}`));
  w.on('error', (err) => logger.error(`Worker ${w.name} error: ${err.message}`));
}

async function schedule() {
  const q = getMaintenanceQueue();
  // Upserting is idempotent: restarting or running several workers keeps one schedule each.
  await q.upsertJobScheduler('retention-purge', { pattern: '0 2 * * *', tz: 'UTC' }, { name: 'retention-purge' });
  await q.upsertJobScheduler('offset-reservations', { every: 60 * 60 * 1000 }, { name: 'offset-reservations' });
}

/** Heartbeat: Redis key for the API health endpoint, file for the container health check. */
const beat = () => {
  writeFile('/tmp/worker-alive', String(Date.now())).catch(() => undefined);
  return redis.set(WORKER_HEARTBEAT_KEY, String(Date.now()), 'EX', 120).catch(() => undefined);
};
const heartbeat = setInterval(beat, 30_000);

schedule()
  .then(() => { beat(); logger.info(`Worker started (${config.env}): queues email, maintenance`); })
  .catch((e) => { logger.error('Worker failed to schedule maintenance jobs', e); process.exit(1); });

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  logger.info(`${signal} received. Finishing current jobs...`);
  clearInterval(heartbeat);
  setTimeout(() => process.exit(1), 30_000).unref();
  await Promise.allSettled([emailWorker.close(), maintenanceWorker.close()]);
  await closeQueues();
  await Promise.allSettled([pool.end(), redis.quit()]);
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
