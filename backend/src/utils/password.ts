import os from 'os';
import { Worker } from 'worker_threads';
import bcrypt from 'bcryptjs';

/**
 * Password hashing off the main thread.
 *
 * bcryptjs is pure JavaScript: on the main thread every login (cost 12, ~250 ms of CPU) stalls
 * every other request and all logins share one core. Here the work runs in a small pool of
 * worker threads instead. Hashes are standard bcrypt ($2a$/$2b$), so stored hashes are unchanged.
 */

type Job = { id: number; op: 'hash' | 'compare'; a: string; b: string | number };
type Pending = { resolve: (v: any) => void; reject: (e: Error) => void; worker: Worker; job: Omit<Job, 'id'> };

const WORKER_SOURCE = `
const { parentPort } = require('worker_threads');
const bcrypt = require('bcryptjs'); // resolved from the working directory (backend/ or /app)
parentPort.on('message', ({ id, op, a, b }) => {
  try {
    const result = op === 'hash' ? bcrypt.hashSync(a, b) : bcrypt.compareSync(a, b);
    parentPort.postMessage({ id, result });
  } catch (err) {
    parentPort.postMessage({ id, error: String(err && err.message || err) });
  }
});
`;

const SIZE = Math.max(1, Math.min(4, (os.availableParallelism?.() ?? os.cpus().length) - 1));
const workers: Worker[] = [];
const pending = new Map<number, Pending>();
const load = new Map<Worker, number>();
let nextId = 1;
let disabled = process.env.PASSWORD_WORKERS === '0';
let failures = 0;

function spawn(): Worker {
  const w = new Worker(WORKER_SOURCE, { eval: true });
  w.unref(); // never keep the process alive on its own
  load.set(w, 0);
  w.on('message', ({ id, result, error }) => {
    load.set(w, Math.max(0, (load.get(w) || 1) - 1));
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    if (error) p.reject(new Error(error)); else p.resolve(result);
  });
  w.on('error', () => replace(w));
  w.on('exit', (code) => { if (code !== 0) replace(w); });
  return w;
}

function replace(dead: Worker) {
  const i = workers.indexOf(dead);
  if (i >= 0) workers.splice(i, 1);
  load.delete(dead);
  // After repeated failures (e.g. the worker cannot load bcryptjs) stop respawning and use the main thread.
  if (++failures >= 3) disabled = true;
  else workers.push(spawn());
  // Re-run the dead worker's jobs so no caller waits forever.
  for (const [id, p] of pending) {
    if (p.worker !== dead) continue;
    pending.delete(id);
    run(p.job).then(p.resolve, p.reject);
  }
}

function run<T>(job: Omit<Job, 'id'>): Promise<T> {
  if (disabled) {
    return (job.op === 'hash' ? bcrypt.hash(job.a, job.b as number) : bcrypt.compare(job.a, job.b as string)) as Promise<T>;
  }
  try {
    while (workers.length < SIZE) workers.push(spawn());
  } catch {
    disabled = true; // worker threads unavailable: fall back to the main thread
    return run(job);
  }
  const w = workers.reduce((best, cur) => ((load.get(cur) || 0) < (load.get(best) || 0) ? cur : best));
  const id = nextId++;
  load.set(w, (load.get(w) || 0) + 1);
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve, reject, worker: w, job });
    w.postMessage({ id, ...job });
  });
}

export const hashPassword = (password: string, rounds: number) => run<string>({ op: 'hash', a: password, b: rounds });
export const verifyPassword = (password: string, hash: string) => run<boolean>({ op: 'compare', a: password, b: hash });
