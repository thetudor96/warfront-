import { PROVINCES, UNIT_TYPES, region as regionDef } from '@warfront/shared';
import type { Army, World } from './world.ts';
import { nextId, soldiers } from './world.ts';

/** A region counts as the nation's own land when it owns it and nobody occupies it. */
export function isOwnLand(w: World, nation: string, regionId: string): boolean {
  const r = w.regions.get(regionId)!;
  return r.owner === nation && r.occupier === null;
}

export function armiesIn(w: World, regionId: string): Army[] {
  return [...w.armies.values()].filter((a) => a.region === regionId && soldiers(a) > 0);
}

export function hostileArmiesIn(w: World, regionId: string, nation: string): Army[] {
  return armiesIn(w, regionId).filter((a) => a.nation !== nation);
}

/** Province whose capital city stands in this region, if any. */
export function provinceWithCapitalIn(regionId: string) {
  const p = PROVINCES.get(regionDef(regionId).province)!;
  return p.capitalRegion === regionId ? p : null;
}

export function garrisonOf(w: World, provinceId: string): Army | undefined {
  const p = PROVINCES.get(provinceId)!;
  const owner = w.provinces.get(provinceId)!.owner;
  return [...w.armies.values()].find((a) => a.status === 'garrison' && a.region === p.capitalRegion && a.nation === owner);
}

export function ensureGarrison(w: World, provinceId: string): Army {
  const existing = garrisonOf(w, provinceId);
  if (existing) return existing;
  const p = PROVINCES.get(provinceId)!;
  const owner = w.provinces.get(provinceId)!.owner;
  const id = nextId(w);
  const g: Army = {
    id, nation: owner, name: `Garrison of ${p.city.name}`, generalId: null, region: p.capitalRegion, status: 'garrison',
    units: {}, stamina: 100, morale: 100, supplies: 0, path: [], progress: 0, forced: false, attackOnArrival: true,
  };
  w.armies.set(id, g);
  return g;
}

/** Slowest unit sets the pace. */
export function armySpeed(a: Army): number {
  let s = Infinity;
  for (const [t, n] of Object.entries(a.units)) if (n > 0) s = Math.min(s, UNIT_TYPES[t].speedKmPerDay);
  return s === Infinity ? 20 : s;
}

export function provincePopulation(w: World, provinceId: string): number {
  return PROVINCES.get(provinceId)!.regions.reduce((s, r) => s + w.regions.get(r)!.population, 0);
}

export function removeEmptyArmies(w: World) {
  for (const a of [...w.armies.values()]) {
    if (a.status !== 'garrison' && soldiers(a) <= 0) w.armies.delete(a.id);
  }
}
