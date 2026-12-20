// In-memory world state. The server keeps one World per match, changes it in
// response to commands and day ticks, and writes it to PostgreSQL after each change.

import type { Resources } from '@warfront/shared';

export interface Nation {
  id: string;
  playerName: string | null;
  playerToken: string | null;
  stock: Resources;
}

export interface Province {
  id: string;
  owner: string;
  waiting: Resources;
  transferDay: number;
  buildings: Record<string, number>;
}

export interface Region {
  id: string;
  owner: string;
  occupier: string | null;
  population: number;
  publicOrder: number;
}

export interface General {
  id: number;
  nation: string;
  name: string;
  alive: boolean;
}

export type ArmyStatus = 'garrison' | 'idle' | 'marching' | 'battle';

export interface Army {
  id: number;
  nation: string;
  name: string;
  generalId: number | null;
  region: string;
  status: ArmyStatus;
  /** unit type id → soldiers */
  units: Record<string, number>;
  stamina: number;
  morale: number;
  supplies: number;
  path: string[];
  progress: number;
  forced: boolean;
  attackOnArrival: boolean;
}

export interface RecruitOrder {
  id: number;
  nation: string;
  province: string;
  unitType: string;
  count: number;
  completeDay: number;
}

export interface BuildOrder {
  id: number;
  nation: string;
  province: string;
  building: string;
  level: number;
  completeDay: number;
}

export interface Battle {
  id: number;
  region: string;
  attacker: string;
  defender: string;
  /** Battle days fought so far. */
  day: number;
  /** Soldiers on each side when the battle began, to compare losses after day 3. */
  startAttacker: number;
  startDefender: number;
}

export interface WorldEvent {
  day: number;
  /** Null means everyone sees it. */
  nation: string | null;
  text: string;
}

export interface World {
  matchId: number;
  startedAt: number;
  msPerDay: number;
  gameDay: number;
  lastTickAt: number;
  nations: Map<string, Nation>;
  provinces: Map<string, Province>;
  regions: Map<string, Region>;
  generals: Map<number, General>;
  armies: Map<number, Army>;
  recruitOrders: Map<number, RecruitOrder>;
  buildOrders: Map<number, BuildOrder>;
  battles: Map<number, Battle>;
  events: WorldEvent[];
  /** Events not yet written to the database. */
  newEvents: WorldEvent[];
  nextId: number;
}

export const nextId = (w: World) => w.nextId++;

export function log(w: World, nation: string | null, text: string) {
  const e = { day: w.gameDay, nation, text };
  w.events.push(e);
  w.newEvents.push(e);
  if (w.events.length > 500) w.events.splice(0, w.events.length - 500);
}

export const soldiers = (a: Army) => Object.values(a.units).reduce((s, n) => s + n, 0);
