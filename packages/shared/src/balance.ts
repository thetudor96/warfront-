// Game rules from the concept docs, as numbers. Values marked "assumed" are
// starting values to be tested and tuned.

import type { Resources, Terrain } from './types.ts';

/** 1 real day = 1 game year → one game day is about 3 min 57 s. */
export const REAL_MS_PER_GAME_DAY = Math.round((24 * 60 * 60 * 1000) / 365);

export const START_YEAR = 1180;

/* ----- population ----- */
export const RECRUITABLE_SHARE = 0.1;
export const POPULATION_FLOOR_SHARE = 0.2;
export const POP_REGROWTH_PER_MONTH = 0.005;
export const POP_LOSS_OCCUPIED_PER_MONTH = 0.01;
export const POP_LOSS_PER_BATTLE_DAY = 0.02;
/** Regrowth stops at this multiple of a region's starting population (assumed). */
export const POPULATION_CAP_MULTIPLIER = 2;

/**
 * Soldiers a province can still recruit. Two limits apply:
 *  - the province: 10% of its current population, minus recruits already in training there;
 *  - the nation: all its soldiers (armies, garrisons, recruits in training) can't exceed
 *    10% of its people, counting soldiers as people who left the population.
 */
export function recruitableNow(p: {
  provincePopulation: number; provincePending: number;
  nationPopulation: number; nationSoldiers: number; nationPending: number;
}): number {
  const local = Math.floor(p.provincePopulation * RECRUITABLE_SHARE) - p.provincePending;
  const soldiers = p.nationSoldiers + p.nationPending;
  const national = Math.floor((p.nationPopulation + soldiers) * RECRUITABLE_SHARE) - soldiers;
  return Math.max(0, Math.min(local, national));
}

/* ----- occupation ----- */
export const OCCUPIER_SHARE = 0.3;

/* ----- production (assumed) ----- */
/** Base daily production of one region by terrain, before building level and population. */
export const BASE_PRODUCTION: Record<Terrain, Partial<Resources>> = {
  farmland: { food: 30 },
  pasture: { food: 20, materials: 4 },
  forest: { materials: 20, food: 4 },
  mountain: { materials: 15 },
  rocky_river: { materials: 12, food: 8 },
};
export const IRON_PER_DAY = 6;
export const GOLD_PER_DAY = 2;
/** Production multiplier by building level (index = level). Level 0 still yields a little, except mines. */
export const LEVEL_MULTIPLIER = [0.5, 1, 1.25, 1.5, 1.8, 2.2];

/* ----- armies (assumed) ----- */
export const GENERALS_PER_NATION = 3;
export const FOOD_PER_SOLDIER_PER_DAY = 0.02;
export const SUPPLY_DAYS = 270; // 9 months
export const STAMINA_MARCH = 10;
export const STAMINA_FORCED_MARCH = 25;
export const FORCED_MARCH_SPEED = 1.5;
export const STAMINA_REST_OWN = 20;
export const STAMINA_REST_ENEMY = 10;
export const MORALE_REST_OWN_PER_DAY = 5;
export const MORALE_HUNGRY_PER_WEEK = 10;
export const DESERTION_PER_DAY_EXHAUSTED = 0.01;

export const TERRAIN_SPEED: Record<Terrain, number> = {
  farmland: 1, pasture: 1, forest: 0.75, rocky_river: 0.7, mountain: 0.5,
};
export const TERRAIN_STAMINA_COST: Record<Terrain, number> = {
  farmland: 1, pasture: 1, forest: 1.5, rocky_river: 1, mountain: 2,
};

/** Attack multiplier and limits by stamina band. */
export function staminaEffect(stamina: number): { attack: number; canForceMarch: boolean; deserts: boolean } {
  if (stamina >= 70) return { attack: 1, canForceMarch: true, deserts: false };
  if (stamina >= 40) return { attack: 0.9, canForceMarch: true, deserts: false };
  if (stamina >= 20) return { attack: 0.75, canForceMarch: false, deserts: false };
  return { attack: 0.6, canForceMarch: false, deserts: true };
}

/* ----- battles (assumed) ----- */
export const BATTLE_MAX_DAYS = 3;
export const MORALE_WIN = 10;
export const MORALE_LOSS = 20;
export const MORALE_GENERAL_DIES = 15;
export const GENERAL_DEATH_CHANCE_PER_DAY = 0.03;
export const LEADERLESS_FIELD_PENALTY = 0.7; // army loses 30% of stats
/** Side breaks and retreats when its morale falls below this. */
export const BREAK_MORALE = 25;
/** Tunes battle lethality: fraction of raw damage that becomes casualties. */
export const BATTLE_LETHALITY = 0.25;

/* ----- starting state (assumed) ----- */
export const STARTING_STOCK: Resources = { food: 6000, materials: 4000, iron: 600, gold: 600 };
export const STARTING_GARRISON = { spearmen: 200 };
export const STARTING_MAIN_GARRISON = { spearmen: 600, archers: 300, light_cavalry: 150 };
