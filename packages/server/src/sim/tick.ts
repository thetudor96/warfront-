// The game-day tick: everything that happens when one game day passes.

import {
  BUILDING_TYPES, DESERTION_PER_DAY_EXHAUSTED, NATIONS, RESOURCE_KEYS, FOOD_PER_SOLDIER_PER_DAY, MORALE_HUNGRY_PER_WEEK, MORALE_REST_OWN_PER_DAY,
  OCCUPIER_SHARE, POPULATION_FLOOR_SHARE, POP_LOSS_OCCUPIED_PER_MONTH, POP_REGROWTH_PER_MONTH, POPULATION_CAP_MULTIPLIER, PROVINCES, REGIONS,
  STAMINA_FORCED_MARCH, STAMINA_MARCH, STAMINA_REST_ENEMY, STAMINA_REST_OWN, SUPPLY_DAYS, TERRAIN_STAMINA_COST,
  UNIT_TYPES, FORCED_MARCH_SPEED, addResources, daysInMonth, edgeDays, emptyResources, isWeekEnd, regionDailyProduction,
  region as regionDef, scaleResources, staminaEffect, toDate,
} from '@warfront/shared';
import { fightBattleDay, startBattle, type Rng } from './battle.ts';
import { armySpeed, ensureGarrison, garrisonOf, hostileArmiesIn, isOwnLand, provinceWithCapitalIn } from './helpers.ts';
import type { Army, BuildOrder, RecruitOrder, World } from './world.ts';
import { log, soldiers } from './world.ts';

export function completeRecruitOrder(w: World, o: RecruitOrder) {
  w.recruitOrders.delete(o.id);
  const prov = w.provinces.get(o.province)!;
  if (prov.owner !== o.nation) {
    log(w, o.nation, `${o.count} ${UNIT_TYPES[o.unitType].name} were lost with ${PROVINCES.get(o.province)!.city.name}.`);
    return;
  }
  const g = ensureGarrison(w, o.province);
  g.units[o.unitType] = (g.units[o.unitType] ?? 0) + o.count;
  log(w, o.nation, `${o.count} ${UNIT_TYPES[o.unitType].name} join the garrison of ${PROVINCES.get(o.province)!.city.name}.`);
}

export function completeBuildOrder(w: World, o: BuildOrder) {
  w.buildOrders.delete(o.id);
  const prov = w.provinces.get(o.province)!;
  if (prov.owner !== o.nation) return;
  prov.buildings[o.building] = Math.max(prov.buildings[o.building] ?? 0, o.level);
  log(w, o.nation, `${BUILDING_TYPES[o.building].name} reach level ${o.level} in ${PROVINCES.get(o.province)!.city.name}.`);
}

/** Advance the world by one game day. */
export function advanceDay(w: World, rng: Rng) {
  w.gameDay++;
  const date = toDate(w.gameDay);

  for (const o of [...w.recruitOrders.values()]) if (o.completeDay <= w.gameDay) completeRecruitOrder(w, o);
  for (const o of [...w.buildOrders.values()]) if (o.completeDay <= w.gameDay) completeBuildOrder(w, o);

  for (const b of [...w.battles.values()]) fightBattleDay(w, b, rng);

  for (const a of [...w.armies.values()]) if (a.status === 'marching') marchOneDay(w, a);

  resolveOccupation(w);
  armyUpkeep(w, isWeekEnd(w.gameDay));

  if (isWeekEnd(w.gameDay)) weeklyProduction(w);
  if (date.day === 1) newMonth(w, date.month, rng);
  monthlyTransfers(w, date.day);
}

function marchOneDay(w: World, a: Army) {
  const eff = staminaEffect(a.stamina);
  if (a.forced && !eff.canForceMarch) {
    a.forced = false;
    log(w, a.nation, `${a.name} is too tired to keep up a forced march.`);
  }
  const speed = armySpeed(a) * (a.forced ? FORCED_MARCH_SPEED : 1);
  let budget = 1;
  while (budget > 0 && a.path.length) {
    const next = a.path[0];
    const ed = edgeDays(a.region, next, speed);
    const need = (1 - a.progress) * ed;
    if (budget < need) {
      a.progress += budget / ed;
      budget = 0;
      break;
    }
    const hostile = hostileArmiesIn(w, next, a.nation);
    const battleThere = [...w.battles.values()].find((b) => b.region === next);
    if (hostile.length || battleThere) {
      const defender = hostile[0]?.nation ?? battleThere!.defender;
      const joinable = !battleThere || battleThere.attacker === a.nation || battleThere.defender === a.nation;
      if (!a.attackOnArrival || !joinable) {
        a.path = [];
        a.progress = 0;
        a.status = 'idle';
        log(w, a.nation, `${a.name} halts before enemy forces at ${regionDef(next).name}.`);
        return;
      }
      enterRegion(w, a, next);
      if (battleThere) a.status = 'battle';
      else startBattle(w, next, a.nation, defender);
      return;
    }
    budget -= need;
    enterRegion(w, a, next);
  }
  if (!a.path.length && a.status === 'marching') {
    a.status = 'idle';
    log(w, a.nation, `${a.name} arrives at ${regionDef(a.region).name}.`);
  }
  // marching tires the army, more in rough terrain
  const cost = (a.forced ? STAMINA_FORCED_MARCH : STAMINA_MARCH) * TERRAIN_STAMINA_COST[regionDef(a.region).terrain];
  a.stamina = Math.max(0, a.stamina - cost);
}

function enterRegion(w: World, a: Army, to: string) {
  const leavingHome = isOwnLand(w, a.nation, a.region) && !isOwnLand(w, a.nation, to);
  a.region = to;
  a.path.shift();
  a.progress = 0;
  if (leavingHome) {
    // Take 9 months of supplies from the national stock when leaving own territory.
    const n = w.nations.get(a.nation)!;
    const want = Math.max(0, soldiers(a) * FOOD_PER_SOLDIER_PER_DAY * SUPPLY_DAYS - a.supplies);
    const take = Math.min(want, Math.max(0, n.stock.food));
    n.stock.food -= take;
    a.supplies += take;
  }
}

/** Armies standing alone in someone else's region occupy it; a city with no garrison left falls. */
function resolveOccupation(w: World) {
  const byRegion = new Map<string, Set<string>>();
  for (const a of w.armies.values()) {
    if (soldiers(a) <= 0 || a.status === 'marching') continue;
    if (!byRegion.has(a.region)) byRegion.set(a.region, new Set());
    byRegion.get(a.region)!.add(a.nation);
  }
  for (const [rid, nations] of byRegion) {
    if (nations.size !== 1) continue;
    if ([...w.battles.values()].some((b) => b.region === rid)) continue;
    const nation = [...nations][0];
    const r = w.regions.get(rid)!;
    if (r.owner === nation) {
      if (r.occupier) {
        log(w, nation, `${regionDef(rid).name} is liberated.`);
        log(w, r.occupier, `You lost control of ${regionDef(rid).name}.`);
        r.occupier = null;
      }
      continue;
    }
    const capOf = provinceWithCapitalIn(rid);
    if (capOf && !(garrisonOf(w, capOf.id) && soldiers(garrisonOf(w, capOf.id)!) > 0)) {
      captureProvince(w, capOf.id, nation);
    } else if (r.occupier !== nation) {
      const prev = r.occupier ?? r.owner;
      r.occupier = nation;
      log(w, nation, `You occupy ${regionDef(rid).name}.`);
      log(w, prev, `${regionDef(rid).name} has been occupied.`);
    }
  }
}

function captureProvince(w: World, provinceId: string, nation: string) {
  const prov = w.provinces.get(provinceId)!;
  const def = PROVINCES.get(provinceId)!;
  const old = prov.owner;
  // remove the beaten (empty) garrison
  const g = garrisonOf(w, provinceId);
  if (g) w.armies.delete(g.id);
  const n = w.nations.get(nation)!;
  n.stock = addResources(n.stock, prov.waiting);
  const captured = prov.waiting;
  prov.waiting = emptyResources();
  prov.owner = nation;
  for (const rid of def.regions) {
    const r = w.regions.get(rid)!;
    r.owner = nation;
    if (r.occupier === nation) r.occupier = null;
    r.publicOrder = Math.max(0, r.publicOrder - 20);
  }
  for (const o of [...w.recruitOrders.values()]) if (o.province === provinceId) w.recruitOrders.delete(o.id);
  for (const o of [...w.buildOrders.values()]) if (o.province === provinceId) w.buildOrders.delete(o.id);
  const name = (id: string) => NATIONS.get(id)?.name ?? id;
  log(w, null, `${def.city.name} falls! ${def.name} passes from the ${name(old)} to the ${name(nation)}.`);
  const loot = RESOURCE_KEYS.map((k) => `${Math.floor(captured[k])} ${k}`).join(', ');
  log(w, nation, `You seize the resources waiting in ${def.city.name}: ${loot}.`);
}

function armyUpkeep(w: World, weekEnd: boolean) {
  for (const a of w.armies.values()) {
    const men = soldiers(a);
    if (men <= 0) continue;
    const own = isOwnLand(w, a.nation, a.region);
    // food: from the national stock at home, from carried supplies abroad
    const need = men * FOOD_PER_SOLDIER_PER_DAY;
    let fed: boolean;
    if (own) {
      const n = w.nations.get(a.nation)!;
      fed = n.stock.food >= need;
      n.stock.food = Math.max(0, n.stock.food - need);
    } else {
      fed = a.supplies >= need;
      a.supplies = Math.max(0, a.supplies - need);
    }
    if (!fed) {
      a.morale = Math.max(0, a.morale - MORALE_HUNGRY_PER_WEEK / 7);
      if (weekEnd) log(w, a.nation, `${a.name} is starving.`);
    }
    if (a.status === 'idle' || a.status === 'garrison') {
      a.stamina = Math.min(100, a.stamina + (own ? STAMINA_REST_OWN : STAMINA_REST_ENEMY));
      if (own && fed) a.morale = Math.min(100, a.morale + MORALE_REST_OWN_PER_DAY);
    }
    if (staminaEffect(a.stamina).deserts) {
      for (const t of Object.keys(a.units)) a.units[t] = Math.floor(a.units[t] * (1 - DESERTION_PER_DAY_EXHAUSTED));
    }
  }
}

function weeklyProduction(w: World) {
  for (const r of w.regions.values()) {
    const def = REGIONS.get(r.id)!;
    const prov = w.provinces.get(def.province)!;
    const week = scaleResources(regionDailyProduction(def, prov.buildings, r.population), 7);
    if (r.occupier) {
      const occ = w.nations.get(r.occupier)!;
      occ.stock = addResources(occ.stock, week, OCCUPIER_SHARE);
      prov.waiting = addResources(prov.waiting, week, 1 - OCCUPIER_SHARE);
    } else {
      prov.waiting = addResources(prov.waiting, week);
    }
  }
}

function monthlyTransfers(w: World, dayOfMonth: number) {
  for (const prov of w.provinces.values()) {
    if (prov.transferDay !== dayOfMonth) continue;
    const n = w.nations.get(prov.owner)!;
    n.stock = addResources(n.stock, prov.waiting);
    prov.waiting = emptyResources();
  }
}

function newMonth(w: World, month: number, rng: Rng) {
  for (const prov of w.provinces.values()) prov.transferDay = 1 + Math.floor(rng() * daysInMonth(month));
  if (w.gameDay === 0) return;
  for (const r of w.regions.values()) {
    const def = REGIONS.get(r.id)!;
    const floor = def.basePopulation * POPULATION_FLOOR_SHARE;
    if (r.occupier) {
      r.population = Math.max(floor, Math.round(r.population * (1 - POP_LOSS_OCCUPIED_PER_MONTH)));
    } else if (r.publicOrder >= 40 && w.nations.get(r.owner)!.stock.food > 0) {
      const cap = def.basePopulation * POPULATION_CAP_MULTIPLIER;
      if (r.population < cap) r.population = Math.min(cap, Math.round(r.population * (1 + POP_REGROWTH_PER_MONTH)));
    }
  }
}

