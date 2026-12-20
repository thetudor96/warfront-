// Timers run on BullMQ delayed jobs: the next game-day tick and each recruit
// or build order completion. A delay is a minimum, so handlers always catch
// the world up to the current time and are safe to run more than once.

import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';

export interface Timers {
  /** Run `onDue` at (or shortly after) `atMs`. Jobs with the same key are only scheduled once. */
  schedule(key: string, atMs: number): Promise<void>;
  close(): Promise<void>;
}

export function bullTimers(redisUrl: string, matchId: number, onDue: (key: string) => Promise<void>): Timers {
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const name = `warfront-${matchId}`;
  const queue = new Queue(name, { connection });
  const worker = new Worker(name, async (job) => onDue(job.name), { connection, concurrency: 1 });
  worker.on('failed', (job, err) => console.error(`timer ${job?.name} failed:`, err));
  return {
    async schedule(key, atMs) {
      await queue.add(key, {}, {
        jobId: key,
        delay: Math.max(0, atMs - Date.now()),
        removeOnComplete: true,
        removeOnFail: 100,
      });
    },
    async close() {
      await worker.close();
      await queue.close();
      connection.disconnect();
    },
  };
}

/** In-process fallback used by tests. */
export function memoryTimers(onDue: (key: string) => Promise<void>): Timers {
  const handles = new Map<string, NodeJS.Timeout>();
  return {
    async schedule(key, atMs) {
      if (handles.has(key)) return;
      handles.set(key, setTimeout(() => {
        handles.delete(key);
        void onDue(key);
      }, Math.max(0, atMs - Date.now())));
    },
    async close() {
      for (const h of handles.values()) clearTimeout(h);
      handles.clear();
    },
  };
}
