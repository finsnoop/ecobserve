/**
 * Background jobs on Redis (BullMQ): durable, retried with backoff, processed by the
 * separate worker process (src/worker.ts), never inside an API request.
 *
 * Queues:
 *  - email:       every outgoing email (retried for ~1 hour if the mail server fails)
 *  - maintenance: scheduled housekeeping (data retention purge, offset reservation release)
 */
import { Queue, type ConnectionOptions, type JobsOptions } from 'bullmq';
import { config } from '../config';

export const QUEUE_PREFIX = 'jobs';
export const WORKER_HEARTBEAT_KEY = `${QUEUE_PREFIX}:worker:heartbeat`;

/** BullMQ needs its own connections with maxRetriesPerRequest: null (blocking commands). */
export const connection: ConnectionOptions = {
  host: config.redis.host,
  port: config.redis.port,
  password: config.redis.password || undefined,
  maxRetriesPerRequest: null,
};

export type EmailJob = { to: string; subject: string; html: string };
export type MaintenanceJob = 'retention-purge' | 'offset-reservations';

const emailDefaults: JobsOptions = {
  attempts: 8,
  backoff: { type: 'exponential', delay: 30_000 }, // 30 s, 1 min, 2 min ... about 1 hour in total
  // Email bodies contain personal data: keep finished jobs briefly, failed ones for a week.
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

let emailQueue: Queue<EmailJob> | undefined;
let maintenanceQueue: Queue | undefined;

export function getEmailQueue(): Queue<EmailJob> {
  emailQueue ??= new Queue<EmailJob>('email', { connection, prefix: QUEUE_PREFIX, defaultJobOptions: emailDefaults });
  return emailQueue;
}

export function getMaintenanceQueue(): Queue {
  maintenanceQueue ??= new Queue('maintenance', {
    connection, prefix: QUEUE_PREFIX,
    defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 60_000 }, removeOnComplete: { count: 100 }, removeOnFail: { count: 100 } },
  });
  return maintenanceQueue;
}

/** Tests send email synchronously (there is no worker); JOBS_INLINE=true does the same in development. */
export const jobsInline = () => config.env === 'test' || process.env.JOBS_INLINE === 'true';

export async function enqueueEmail(job: EmailJob): Promise<void> {
  await getEmailQueue().add('send', job);
}

/** Counts for the health endpoint and the admin view. */
export async function queueStatus() {
  const { redis } = await import('../config/redis');
  const [counts, beat] = await Promise.all([
    getEmailQueue().getJobCounts('waiting', 'active', 'delayed', 'failed'),
    redis.get(WORKER_HEARTBEAT_KEY),
  ]);
  const workerAlive = !!beat && Date.now() - Number(beat) < 90_000;
  return { workerAlive, email: counts };
}

export async function closeQueues(): Promise<void> {
  await Promise.allSettled([emailQueue?.close(), maintenanceQueue?.close()]);
  emailQueue = undefined;
  maintenanceQueue = undefined;
}

