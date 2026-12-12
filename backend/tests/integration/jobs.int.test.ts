/**
 * Background jobs against a real Redis: queued email reaches a worker, a failing delivery
 * is retried instead of dropped, and the maintenance schedules are registered once.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Worker, Queue } from 'bullmq';

const enabled = process.env.INTEGRATION === '1';
const d = enabled ? describe : describe.skip;

d('Background jobs (BullMQ on Redis)', () => {
  let q: typeof import('../../src/jobs/queue');
  let redis: any;
  const prefix = `jobs-test-${Date.now()}`;

  beforeAll(async () => {
    q = await import('../../src/jobs/queue');
    redis = (await import('../../src/config/redis')).redis;
  });
  afterAll(async () => {
    const keys = await redis.keys(`${prefix}:*`);
    if (keys.length) await redis.del(...keys);
    await q.closeQueues();
    redis.disconnect();
  });

  const waitFor = async (cond: () => boolean | Promise<boolean>, ms = 10_000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (await cond()) return; await new Promise((r) => setTimeout(r, 50)); }
    throw new Error('timed out');
  };

  it('a queued email is delivered by a worker', async () => {
    const queue = new Queue('email', { connection: q.connection, prefix });
    const delivered: any[] = [];
    const worker = new Worker('email', async (job) => { delivered.push(job.data); }, { connection: q.connection, prefix });
    await queue.add('send', { to: 'a@example.test', subject: 'Hi', html: '<p>x</p>' });
    await waitFor(() => delivered.length === 1);
    expect(delivered[0]).toEqual({ to: 'a@example.test', subject: 'Hi', html: '<p>x</p>' });
    await worker.close(); await queue.close();
  });

  it('a failed delivery is retried, not dropped', async () => {
    const queue = new Queue('email', { connection: q.connection, prefix });
    let calls = 0;
    const worker = new Worker('email', async () => { calls += 1; if (calls < 3) throw new Error('SMTP down'); },
      { connection: q.connection, prefix });
    const job = await queue.add('send', { to: 'b@example.test', subject: 'Retry', html: '' }, { attempts: 5, backoff: { type: 'fixed', delay: 50 } });
    await waitFor(async () => (await job.getState()) === 'completed');
    expect(calls).toBe(3);
    await worker.close(); await queue.close();
  });

  it('the production email queue uses retries with backoff and expires personal data', async () => {
    const opts = (q.getEmailQueue() as any).defaultJobOptions;
    expect(opts.attempts).toBeGreaterThanOrEqual(5);
    expect(opts.backoff.type).toBe('exponential');
    expect(opts.removeOnComplete.age).toBeLessThanOrEqual(24 * 3600);
  });

  it('maintenance schedules are idempotent', async () => {
    const queue = new Queue('maintenance', { connection: q.connection, prefix });
    for (let i = 0; i < 3; i++) {
      await queue.upsertJobScheduler('retention-purge', { pattern: '0 2 * * *', tz: 'UTC' }, { name: 'retention-purge' });
      await queue.upsertJobScheduler('offset-reservations', { every: 3_600_000 }, { name: 'offset-reservations' });
    }
    const schedulers = await queue.getJobSchedulers();
    expect(schedulers.map((s: any) => s.key ?? s.id).sort()).toEqual(['offset-reservations', 'retention-purge']);
    await queue.close();
  });

  it('the health endpoint reports the worker and queue', async () => {
    const status = await q.queueStatus();
    expect(status).toHaveProperty('workerAlive');
    expect(status.email).toHaveProperty('failed');
  });
});
