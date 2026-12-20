// Player commands. Each one validates against the world, changes it, and
// returns either nothing or an error message. Outcomes are decided here on the
// server only.

import {
  BUILDING_TYPES, POPULATION_FLOOR_SHARE, PROVINCES, REGIONS, recruitableNow, UNIT_TYPES, canAfford, findPath,
  scaleResources, type Resources, type UnitStack,
} from '@warfront/shared';
import { armySpeed, ensureGarrison, garrisonOf, provincePopulation } from './helpers.ts';
import type { World } from './world.ts';
import { log, nextId, soldiers } from './world.ts';

export class CommandError extends Error {}
const fail = (msg: string): never => {
  throw new CommandError(msg);
};

function pay(w: World, nation: string, cost: Resources) {
  const n = w.nations.get(nation)!;
  if (!canAfford(n.stock, cost)) fail('Not enough resources in the national stock.');
  n.stock = {
    food: n.stock.food - cost.food,
    materials: n.stock.materials - cost.materials,
    iron: n.stock.iron - cost.iron,
    gold: n.stock.gold - cost.gold,
  };
}

function ownCity(w: World, nation: string, provinceId: string) {
  const prov = w.provinces.get(provinceId) ?? fail('Unknown province.');
  if (prov.owner !== nation) fail('You do not hold this province.');
  const def = PROVINCES.get(provinceId)!;
  if (w.regions.get(def.capitalRegion)!.occupier) fail('The city’s region is occupied.');
  return { prov, def };
}

/** Soldiers that can still be recruited in the province right now. */
export function recruitablePool(w: World, provinceId: string): number {
  const nation = w.provinces.get(provinceId)!.owner;
  const orders = [...w.recruitOrders.values()].filter((o) => o.nation === nation);
  let nationPopulation = 0;
  for (const r of w.regions.values()) if (r.owner === nation) nationPopulation += r.population;
  let nationSoldiers = 0;
  for (const a of w.armies.values()) if (a.nation === nation) nationSoldiers += soldiers(a);
  return recruitableNow({
    provincePopulation: provincePopulation(w, provinceId),
    provincePending: orders.filter((o) => o.province === provinceId).reduce((s, o) => s + o.count, 0),
    nationPopulation, nationSoldiers, nationPending: orders.reduce((s, o) => s + o.count, 0),
  });
}

export function recruit(w: World, nation: string, provinceId: string, unitType: string, count: number) {
  const { prov, def } = ownCity(w, nation, provinceId);
  const t = UNIT_TYPES[unitType] ?? fail('Unknown unit type.');
  if (!Number.isInteger(count) || count < 10 || count % 10 !== 0) fail('Recruit in steps of 10 soldiers.');
  if ((prov.buildings[t.requires.building] ?? 0) < t.requires.level) {
    fail(`Needs ${BUILDING_TYPES[t.requires.building].name} level ${t.requires.level}.`);
  }
  if (count > recruitablePool(w, provinceId)) fail(`Only ${recruitablePool(w, provinceId)} can be recruited here right now.`);
  pay(w, nation, scaleResources(t.costPer100, count / 100));
  // Recruits leave the population, spread across the province's regions.
  const total = provincePopulation(w, provinceId);
  for (const rid of def.regions) {
    const r = w.regions.get(rid)!;
    const floor = REGIONS.get(rid)!.basePopulation * POPULATION_FLOOR_SHARE;
    r.population = Math.max(floor, Math.round(r.population - (count * r.population) / total));
  }
  const id = nextId(w);
  const order = { id, nation, province: provinceId, unitType, count, completeDay: w.gameDay + t.recruitDays };
  w.recruitOrders.set(id, order);
  return order;
}

export function build(w: World, nation: string, provinceId: string, building: string) {
  const { prov } = ownCity(w, nation, provinceId);
  const b = BUILDING_TYPES[building] ?? fail('Unknown building.');
  if ([...w.buildOrders.values()].some((o) => o.province === provinceId && o.building === building)) {
    fail('Already under construction.');
  }
  const level = (prov.buildings[building] ?? 0) + 1;
  if (level > b.maxLevel) fail('Already at the highest level.');
  pay(w, nation, scaleResources(b.costLevel1, level));
  const id = nextId(w);
  const order = { id, nation, province: provinceId, building, level, completeDay: w.gameDay + b.buildDaysLevel1 * level };
  w.buildOrders.set(id, order);
  return order;
}

export function formArmy(w: World, nation: string, provinceId: string, generalId: number, units: UnitStack[]) {
  ownCity(w, nation, provinceId);
  const garrison = garrisonOf(w, provinceId) ?? fail('This city has no garrison.');
  const general = w.generals.get(generalId);
  if (!general || general.nation !== nation || !general.alive) fail('Choose one of your living generals.');
  if ([...w.armies.values()].some((a) => a.generalId === generalId)) fail('That general already leads an army.');
  const taken: Record<string, number> = {};
  for (const u of units) {
    if (!Number.isInteger(u.count) || u.count < 0) fail('Bad unit count.');
    if (u.count === 0) continue;
    if ((garrison.units[u.type] ?? 0) < u.count) fail(`Not enough ${UNIT_TYPES[u.type]?.name ?? u.type} in the garrison.`);
    taken[u.type] = (taken[u.type] ?? 0) + u.count;
  }
  if (!Object.keys(taken).length) fail('An army needs soldiers.');
  for (const [t, n] of Object.entries(taken)) garrison.units[t] -= n;
  const id = nextId(w);
  const army = {
    id, nation, name: `Army of ${general!.name}`, generalId, region: garrison.region, status: 'idle' as const, units: taken,
    stamina: 100, morale: 100, supplies: 0, path: [], progress: 0, forced: false, attackOnArrival: true,
  };
  w.armies.set(id, army);
  log(w, nation, `${general!.name} takes command of ${soldiers(army)} soldiers.`);
  return army;
}

export function march(w: World, nation: string, armyId: number, to: string, forced: boolean, attackOnArrival: boolean) {
  const army = w.armies.get(armyId);
  if (!army || army.nation !== nation) fail('Unknown army.');
  if (army!.status === 'garrison') fail('Form an army with a general to leave the city.');
  if (army!.status === 'battle') fail('The army is in battle.');
  if (!REGIONS.has(to)) fail('Unknown region.');
  const path = findPath(army!.region, to, armySpeed(army!));
  if (!path) fail('No land route to that region.');
  if (path!.length === 0) fail('The army is already there.');
  army!.path = path!;
  army!.progress = 0;
  army!.status = 'marching';
  army!.forced = forced && army!.stamina >= 40;
  army!.attackOnArrival = attackOnArrival;
}

export function halt(w: World, nation: string, armyId: number) {
  const army = w.armies.get(armyId);
  if (!army || army.nation !== nation) fail('Unknown army.');
  if (army!.status !== 'marching') fail('The army is not marching.');
  army!.path = [];
  army!.progress = 0;
  army!.status = 'idle';
}

export function toGarrison(w: World, nation: string, armyId: number) {
  const army = w.armies.get(armyId);
  if (!army || army.nation !== nation || army.status === 'garrison') fail('Unknown army.');
  if (army!.status !== 'idle') fail('The army must be standing still.');
  const provId = REGIONS.get(army!.region)!.province;
  const def = PROVINCES.get(provId)!;
  if (def.capitalRegion !== army!.region || w.provinces.get(provId)!.owner !== nation) {
    fail('The army must stand in one of your province capitals.');
  }
  const g = ensureGarrison(w, provId);
  for (const [t, n] of Object.entries(army!.units)) g.units[t] = (g.units[t] ?? 0) + n;
  w.armies.delete(army!.id);
}
