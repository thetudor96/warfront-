// ============================================================================
//  PLACEHOLDER CITY BUILDINGS
//  The starter city building list hasn't been decided yet. These stand-ins
//  cover what milestone 1 needs: resource buildings (which raise production in
//  every matching region of the province) and recruitment buildings.
//  Replace the entries once the real list (levels 1 to 5) is ready.
// ============================================================================

import type { Resources, Terrain } from '../types.ts';

export type BuildingKind = 'resource' | 'military' | 'defense' | 'espionage';

export interface BuildingType {
  id: string;
  name: string;
  kind: BuildingKind;
  description: string;
  maxLevel: number;
  /** Cost to build level n is costLevel1 × n. */
  costLevel1: Resources;
  /** Game days to build level n is buildDaysLevel1 × n. */
  buildDaysLevel1: number;
  /** For resource buildings: the region terrains it works. */
  terrains?: Terrain[];
  /** For mines: works regions with iron or gold reserves. */
  reserves?: boolean;
  /** Not used in milestone 1 (spies and sieges come later). */
  inactive?: boolean;
}

const cost = (food: number, materials: number, iron: number, gold: number): Resources => ({ food, materials, iron, gold });

export const BUILDING_TYPES: Record<string, BuildingType> = {
  farm: {
    id: 'farm', name: 'Farms (placeholder)', kind: 'resource', maxLevel: 5,
    description: 'Raises food from every farmland region of the province.',
    costLevel1: cost(0, 200, 0, 20), buildDaysLevel1: 4, terrains: ['farmland'],
  },
  pasture: {
    id: 'pasture', name: 'Pastures (placeholder)', kind: 'resource', maxLevel: 5,
    description: 'Raises food from every pasture region of the province.',
    costLevel1: cost(0, 150, 0, 20), buildDaysLevel1: 4, terrains: ['pasture'],
  },
  camp: {
    id: 'camp', name: 'Lumber and stone camps (placeholder)', kind: 'resource', maxLevel: 5,
    description: 'Raises building materials from forest, mountain and rocky river regions.',
    costLevel1: cost(100, 100, 0, 20), buildDaysLevel1: 4, terrains: ['forest', 'mountain', 'rocky_river'],
  },
  mine: {
    id: 'mine', name: 'Mines (placeholder)', kind: 'resource', maxLevel: 5,
    description: 'Extracts iron and gold from regions with reserves. No mine, no iron or gold.',
    costLevel1: cost(100, 250, 0, 40), buildDaysLevel1: 6, reserves: true,
  },
  barracks: {
    id: 'barracks', name: 'Barracks (placeholder)', kind: 'military', maxLevel: 5,
    description: 'Trains infantry.',
    costLevel1: cost(100, 200, 20, 20), buildDaysLevel1: 5,
  },
  archery_range: {
    id: 'archery_range', name: 'Archery range (placeholder)', kind: 'military', maxLevel: 5,
    description: 'Trains archers and crossbowmen.',
    costLevel1: cost(100, 200, 0, 30), buildDaysLevel1: 5,
  },
  stables: {
    id: 'stables', name: 'Stables (placeholder)', kind: 'military', maxLevel: 5,
    description: 'Trains cavalry.',
    costLevel1: cost(300, 200, 20, 50), buildDaysLevel1: 6,
  },
  walls: {
    id: 'walls', name: 'Walls (placeholder)', kind: 'defense', maxLevel: 5,
    description: 'Defense level for sieges. Sieges arrive in a later milestone.',
    costLevel1: cost(0, 400, 50, 40), buildDaysLevel1: 8, inactive: true,
  },
  spy_house: {
    id: 'spy_house', name: 'Spymaster’s house (placeholder)', kind: 'espionage', maxLevel: 5,
    description: 'Allows one spy per level. Spies arrive in milestone 2.',
    costLevel1: cost(0, 150, 0, 100), buildDaysLevel1: 6, inactive: true,
  },
};

/** Buildings every province capital starts with (placeholder). */
export const STARTING_BUILDINGS: Record<string, number> = { farm: 1, pasture: 1, camp: 1, mine: 1, barracks: 1 };
/** Extra buildings in each nation's main capital (placeholder). */
export const STARTING_MAIN_CAPITAL_BUILDINGS: Record<string, number> = { archery_range: 1, stables: 1, barracks: 2 };
