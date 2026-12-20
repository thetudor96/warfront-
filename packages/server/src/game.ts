// Owns the live World for one match: serialises commands and ticks, persists
// every change, schedules timers and pushes snapshots to players.

import { randomUUID } from 'node:crypto';
import { NATIONS } from '@warfront/shared';
import type { Db } from './db/repo.ts';
import { saveWorld } from './db/repo.ts';
import { advanceDay } from './sim/tick.ts';
import { snapshotFor } from './sim/view.ts';
import { CommandError } from './sim/commands.ts';
import type { World } from './sim/world.ts';
import type { Timers } from './timers.ts';

export type Broadcast = (w: World) => void;

/** Never process more than this many days in one go, so a long downtime can't block the server. */
const MAX_CATCH_UP_DAYS = 400;

export class Game {
  private chain: Promise<unknown> = Promise.resolve();
  timers!: Timers;

  constructor(
    public world: World,
    private db: Db | null,
    private broadcast: Broadcast,
    private rng: () => number = Math.random,
  ) {}

  /** Run `fn` after everything queued before it, one at a time. */
  private exclusive<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.chain.then(fn, fn);
    this.chain = next.catch(() => undefined);
    return next;
  }

  expectedDay(now = Date.now()): number {
    return Math.floor((now - this.world.startedAt) / this.world.msPerDay);
  }

  /** Process every game day that has passed. Returns true if anything changed. */
  private catchUpInMemory(now = Date.now()): boolean {
    const target = this.expectedDay(now);
    let n = 0;
    while (this.world.gameDay < target && n < MAX_CATCH_UP_DAYS) {
      advanceDay(this.world, this.rng);
      n++;
    }
    if (n) this.world.lastTickAt = now;
    return n > 0;
  }

  private async persist() {
    if (this.db) await saveWorld(this.db, this.world);
  }

  private async scheduleTimers() {
    const w = this.world;
    const next = w.gameDay + 1;
    await this.timers.schedule(`tick-${next}`, w.startedAt + next * w.msPerDay);
    for (const o of w.recruitOrders.values()) await this.timers.schedule(`recruit-${o.id}`, w.startedAt + o.completeDay * w.msPerDay);
    for (const o of w.buildOrders.values()) await this.timers.schedule(`build-${o.id}`, w.startedAt + o.completeDay * w.msPerDay);
  }

  /** Timer handler for day ticks and order completions. */
  tick(): Promise<void> {
    return this.exclusive(async () => {
      const changed = this.catchUpInMemory();
      if (changed) {
        await this.persist();
        this.broadcast(this.world);
      }
      await this.scheduleTimers();
    });
  }

  /** Apply a player command. Throws CommandError with a message for the player. */
  command(fn: (w: World) => void): Promise<void> {
    return this.exclusive(async () => {
      this.catchUpInMemory();
      fn(this.world);
      await this.persist();
      await this.scheduleTimers();
      this.broadcast(this.world);
    });
  }

  join(name: string, nation: string): Promise<string> {
    return this.exclusive(async () => {
      const clean = name.trim().slice(0, 32);
      if (!clean) throw new CommandError('Enter a name.');
      if (!NATIONS.has(nation)) throw new CommandError('Unknown nation.');
      const n = this.world.nations.get(nation)!;
      if (n.playerToken) throw new CommandError('Another player already rules that nation.');
      n.playerName = clean;
      n.playerToken = randomUUID();
      await this.persist();
      this.broadcast(this.world);
      return n.playerToken;
    });
  }

  nationForToken(token: string): string | null {
    for (const n of this.world.nations.values()) if (n.playerToken && n.playerToken === token) return n.id;
    return null;
  }

  snapshot(nation: string | null) {
    return snapshotFor(this.world, nation);
  }
}
