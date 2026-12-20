// Simple battles for milestone 1.
//
// Each game day of battle, every unit stack deals melee and pierce damage
// spread over the enemy stacks, reduced by armor and raised by class bonuses
// (spears beat cavalry, cavalry beats archers, archers hurt light units).
// Cavalry charges on day 1. Losses cut morale; a side breaks below a morale
// threshold. After 3 days the side that lost the larger share retreats.
//
// The 3×3 formation, flanks and day phases from the concept come with the
// battle sandbox in a later milestone.

import {
  BATTLE_LETHALITY, BATTLE_MAX_DAYS, BREAK_MORALE, GENERAL_DEATH_CHANCE_PER_DAY, LEADERLESS_FIELD_PENALTY,
  MORALE_GENERAL_DIES, MORALE_LOSS, MORALE_WIN, POPULATION_FLOOR_SHARE, POP_LOSS_PER_BATTLE_DAY, REGIONS, UNIT_TYPES,
  region as regionDef, staminaEffect,
} from '@warfront/shared';
import { isOwnLand, armiesIn, hostileArmiesIn } from './helpers.ts';
import type { Army, Battle, World } from './world.ts';
import { log, nextId, soldiers } from './world.ts';

export type Rng = () => number;

export function startBattle(w: World, regionId: string, attacker: string, defender: string): Battle {
  const existing = [...w.battles.values()].find((b) => b.region === regionId);
  if (existing) return existing;
  const sideSize = (n: string) => armiesIn(w, regionId).filter((a) => a.nation === n).reduce((s, a) => s + soldiers(a), 0);
  const b: Battle = {
    id: nextId(w), region: regionId, attacker, defender, day: 0,
    startAttacker: sideSize(attacker), startDefender: sideSize(defender),
  };
  w.battles.set(b.id, b);
  for (const a of armiesIn(w, regionId)) {
    if (a.nation === attacker || a.nation === defender) {
      if (a.status !== 'garrison') a.status = 'battle';
      a.path = [];
      a.progress = 0;
    }
  }
  const name = regionDef(regionId).name;
  log(w, attacker, `Battle begins at ${name}.`);
  log(w, defender, `Your forces at ${name} are attacked!`);
  return b;
}

function armyAttackFactor(a: Army): number {
  let f = staminaEffect(a.stamina).attack * (0.5 + (0.5 * a.morale) / 100);
  if (a.status !== 'garrison' && a.generalId === null) f *= LEADERLESS_FIELD_PENALTY;
  return f;
}

/** Casualties dealt by `from` armies to `to` armies in one battle day. */
export function computeCasualties(from: Army[], to: Army[], battleDay: number): Map<number, Record<string, number>> {
  const targets: { army: Army; type: string; count: number }[] = [];
  for (const a of to) for (const [t, n] of Object.entries(a.units)) if (n > 0) targets.push({ army: a, type: t, count: n });
  const total = targets.reduce((s, t) => s + t.count, 0);
  const out = new Map<number, Record<string, number>>();
  if (total === 0) return out;
  for (const a of from) {
    const f = armyAttackFactor(a);
    for (const [t, n] of Object.entries(a.units)) {
      if (n <= 0) continue;
      const u = UNIT_TYPES[t];
      const melee = n * u.meleeAttack * f * (battleDay === 1 ? u.charge : 1);
      const pierce = n * u.pierceAttack * f;
      for (const tg of targets) {
        const v = UNIT_TYPES[tg.type];
        const share = tg.count / total;
        const bonus = (u.bonusVs[v.unitClass] ?? 1) * (u.bonusVs[v.armorClass] ?? 1);
        const dmg = share * bonus * ((melee * 10) / (10 + v.meleeArmor) + (pierce * 10) / (10 + v.pierceArmor));
        const cas = (dmg * BATTLE_LETHALITY) / v.health;
        const rec = out.get(tg.army.id) ?? {};
        rec[tg.type] = (rec[tg.type] ?? 0) + cas;
        out.set(tg.army.id, rec);
      }
    }
  }
  return out;
}

function applyCasualties(w: World, cas: Map<number, Record<string, number>>): number {
  let lost = 0;
  for (const [id, rec] of cas) {
    const a = w.armies.get(id)!;
    const before = soldiers(a);
    for (const [t, c] of Object.entries(rec)) {
      const take = Math.min(a.units[t] ?? 0, Math.round(c));
      a.units[t] -= take;
      lost += take;
    }
    const after = soldiers(a);
    if (before > 0) a.morale = Math.max(0, a.morale - ((before - after) / before) * 80);
  }
  return lost;
}

const sideBroken = (armies: Army[]) => {
  const n = armies.reduce((s, a) => s + soldiers(a), 0);
  if (n === 0) return true;
  const morale = armies.reduce((s, a) => s + a.morale * soldiers(a), 0) / n;
  return morale < BREAK_MORALE;
};

/** Resolve one battle day. Returns true when the battle is over. */
export function fightBattleDay(w: World, b: Battle, rng: Rng): boolean {
  b.day++;
  const here = armiesIn(w, b.region);
  const att = here.filter((a) => a.nation === b.attacker);
  const def = here.filter((a) => a.nation === b.defender);
  if (att.length && def.length) {
    const toDef = computeCasualties(att, def, b.day);
    const toAtt = computeCasualties(def, att, b.day);
    const lostDef = applyCasualties(w, toDef);
    const lostAtt = applyCasualties(w, toAtt);
    const name = regionDef(b.region).name;
    log(w, b.attacker, `Battle at ${name}, day ${b.day}: you lost ${lostAtt}, the enemy lost ${lostDef}.`);
    log(w, b.defender, `Battle at ${name}, day ${b.day}: you lost ${lostDef}, the enemy lost ${lostAtt}.`);
    // generals may fall
    for (const a of [...att, ...def]) {
      if (a.generalId !== null && rng() < GENERAL_DEATH_CHANCE_PER_DAY) {
        const g = w.generals.get(a.generalId)!;
        g.alive = false;
        a.generalId = null;
        a.morale = Math.max(0, a.morale - MORALE_GENERAL_DIES);
        log(w, a.nation, `${g.name} has fallen at ${name}.`);
      }
    }
    // the land suffers
    const r = w.regions.get(b.region)!;
    const floor = REGIONS.get(b.region)!.basePopulation * POPULATION_FLOOR_SHARE;
    r.population = Math.max(floor, Math.round(r.population * (1 - POP_LOSS_PER_BATTLE_DAY)));
  }
  const attAlive = att.filter((a) => soldiers(a) > 0);
  const defAlive = def.filter((a) => soldiers(a) > 0);
  const attBroken = sideBroken(attAlive);
  const defBroken = sideBroken(defAlive);
  let loser: string | null = null;
  if (attBroken && defBroken) {
    const attLeft = attAlive.reduce((s, a) => s + soldiers(a), 0) / Math.max(1, b.startAttacker);
    const defLeft = defAlive.reduce((s, a) => s + soldiers(a), 0) / Math.max(1, b.startDefender);
    loser = attLeft < defLeft ? b.attacker : b.defender;
  } else if (attBroken) loser = b.attacker;
  else if (defBroken) loser = b.defender;
  else if (b.day >= BATTLE_MAX_DAYS) {
    const attLeft = attAlive.reduce((s, a) => s + soldiers(a), 0) / Math.max(1, b.startAttacker);
    const defLeft = defAlive.reduce((s, a) => s + soldiers(a), 0) / Math.max(1, b.startDefender);
    loser = attLeft < defLeft ? b.attacker : b.defender; // ties go to the defender
  }
  if (!loser) return false;
  endBattle(w, b, loser);
  return true;
}

function endBattle(w: World, b: Battle, loser: string) {
  const winner = loser === b.attacker ? b.defender : b.attacker;
  const name = regionDef(b.region).name;
  for (const a of [...w.armies.values()].filter((x) => x.region === b.region)) {
    if (a.nation === winner) {
      a.morale = Math.min(100, a.morale + MORALE_WIN);
      if (a.status === 'battle') a.status = 'idle';
    } else if (a.nation === loser) {
      a.morale = Math.max(0, a.morale - MORALE_LOSS);
      if (a.status === 'garrison') {
        a.units = {}; // a beaten garrison is wiped out (sieges come later)
        continue;
      }
      retreat(w, a);
    }
  }
  for (const a of [...w.armies.values()]) if (a.status !== 'garrison' && soldiers(a) <= 0) w.armies.delete(a.id);
  w.battles.delete(b.id);
  log(w, winner, `Victory at ${name}!`);
  log(w, loser, `Defeat at ${name}. Your forces fall back.`);
}

/** Losing field armies fall back to a neighbouring region, preferring their own land. Trapped armies are destroyed. */
function retreat(w: World, a: Army) {
  const options = regionDef(a.region).neighbors.filter((n) => hostileArmiesIn(w, n, a.nation).length === 0);
  const own = options.filter((n) => isOwnLand(w, a.nation, n));
  const to = own[0] ?? options[0];
  if (!to) {
    log(w, a.nation, `${a.name} was surrounded and destroyed.`);
    a.units = {};
    return;
  }
  a.region = to;
  a.status = 'idle';
  a.path = [];
  a.progress = 0;
}
