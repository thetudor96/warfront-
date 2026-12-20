// Builds what one nation is allowed to see. Enemy armies show only near your
// own land and armies, and only as a rough size; spies (milestone 2) will reveal more.

import { REGIONS, type ArmyState, type MatchSnapshot } from '@warfront/shared';
import type { World } from './world.ts';
import { soldiers } from './world.ts';

export function snapshotFor(w: World, nation: string | null): MatchSnapshot {
  const visible = new Set<string>();
  if (nation) {
    const seeds = new Set<string>();
    for (const r of w.regions.values()) if (r.owner === nation || r.occupier === nation) seeds.add(r.id);
    for (const a of w.armies.values()) if (a.nation === nation) seeds.add(a.region);
    for (const id of seeds) {
      visible.add(id);
      for (const n of REGIONS.get(id)!.neighbors) visible.add(n);
    }
  }

  const armies: ArmyState[] = [];
  for (const a of w.armies.values()) {
    const size = soldiers(a);
    const general = a.generalId !== null ? w.generals.get(a.generalId)! : null;
    if (a.nation === nation) {
      armies.push({
        id: a.id, nation: a.nation, name: a.name, general, region: a.region, status: a.status,
        units: Object.entries(a.units).filter(([, n]) => n > 0).map(([type, count]) => ({ type, count })),
        size, stamina: Math.round(a.stamina), morale: Math.round(a.morale), supplies: Math.round(a.supplies),
        path: a.path, progress: a.progress, forcedMarch: a.forced,
      });
    } else if (size > 0 && visible.has(a.region)) {
      armies.push({
        id: a.id, nation: a.nation, name: a.status === 'garrison' ? a.name : 'Enemy army', general: null, region: a.region,
        status: a.status === 'marching' ? 'idle' : a.status, units: null, size: Math.max(100, Math.round(size / 100) * 100),
        stamina: null, morale: null, supplies: null, path: null, progress: null, forcedMarch: null,
      });
    }
  }

  return {
    matchId: w.matchId,
    gameDay: w.gameDay,
    msPerGameDay: w.msPerDay,
    lastTickAt: w.lastTickAt,
    you: { nation, playerName: nation ? w.nations.get(nation)!.playerName : null },
    nations: [...w.nations.values()].map((n) => ({
      id: n.id, player: n.playerName, stock: n.id === nation ? roundAll(n.stock) : null,
    })),
    regions: [...w.regions.values()].map((r) => ({
      id: r.id, owner: r.owner, occupier: r.occupier, status: r.occupier ? 'occupied' : 'owned',
      population: r.population, publicOrder: r.publicOrder,
    })),
    provinces: [...w.provinces.values()].map((p) => {
      const mine = p.owner === nation;
      return {
        id: p.id, owner: p.owner, waiting: mine ? roundAll(p.waiting) : null,
        transferDay: mine ? p.transferDay : null, buildings: mine ? { ...p.buildings } : null,
      };
    }),
    armies,
    generals: [...w.generals.values()].filter((g) => g.nation === nation).map((g) => ({ id: g.id, name: g.name, alive: g.alive })),
    recruitOrders: [...w.recruitOrders.values()].filter((o) => o.nation === nation)
      .map(({ id, province, unitType, count, completeDay }) => ({ id, province, unitType, count, completeDay })),
    buildOrders: [...w.buildOrders.values()].filter((o) => o.nation === nation)
      .map(({ id, province, building, level, completeDay }) => ({ id, province, building, level, completeDay })),
    battles: [...w.battles.values()].filter((b) => visible.has(b.region))
      .map(({ id, region, attacker, defender, day }) => ({ id, region, attacker, defender, day })),
    events: w.events.filter((e) => e.nation === null || e.nation === nation).slice(-60).map(({ day, text }) => ({ day, text })),
  };
}

function roundAll<T extends Record<string, number>>(r: T): T {
  return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.floor(v)])) as T;
}
