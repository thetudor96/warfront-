// ============================================================================
//  PLACEHOLDER UNIT TYPES
//  The real unit types table hasn't been decided yet. Everything in this file
//  is a stand-in so recruiting and battles can be played and tested.
//  Replace the entries (or the whole file) once the table is ready. The rest of
//  the code only relies on the UnitType shape below.
// ============================================================================

import type { Resources } from '../types.ts';

export type UnitClass = 'infantry' | 'spear' | 'archer' | 'cavalry';
export type ArmorClass = 'light' | 'heavy';

export interface UnitType {
  id: string;
  name: string;
  unitClass: UnitClass;
  armorClass: ArmorClass;
  meleeAttack: number;
  pierceAttack: number;
  meleeArmor: number;
  pierceArmor: number;
  health: number;
  /** March speed in km per game day on open ground. */
  speedKmPerDay: number;
  /** Damage multiplier against a unit class or armor class (class bonuses). */
  bonusVs: Partial<Record<UnitClass | ArmorClass, number>>;
  /** Extra melee multiplier on the first battle day (cavalry charge). */
  charge: number;
  /** Cost per 100 soldiers. */
  costPer100: Resources;
  /** Game days to train one order. */
  recruitDays: number;
  /** City building needed to recruit, and its minimum level. */
  requires: { building: string; level: number };
}

const cost = (food: number, materials: number, iron: number, gold: number): Resources => ({ food, materials, iron, gold });

export const UNIT_TYPES: Record<string, UnitType> = {
  spearmen: {
    id: 'spearmen', name: 'Spearmen (placeholder)', unitClass: 'spear', armorClass: 'light',
    meleeAttack: 6, pierceAttack: 0, meleeArmor: 3, pierceArmor: 2, health: 10, speedKmPerDay: 22,
    bonusVs: { cavalry: 1.6 }, charge: 1, costPer100: cost(100, 60, 10, 0), recruitDays: 5,
    requires: { building: 'barracks', level: 1 },
  },
  men_at_arms: {
    id: 'men_at_arms', name: 'Men-at-arms (placeholder)', unitClass: 'infantry', armorClass: 'heavy',
    meleeAttack: 10, pierceAttack: 0, meleeArmor: 6, pierceArmor: 5, health: 12, speedKmPerDay: 20,
    bonusVs: {}, charge: 1, costPer100: cost(120, 40, 60, 10), recruitDays: 8,
    requires: { building: 'barracks', level: 2 },
  },
  archers: {
    id: 'archers', name: 'Archers (placeholder)', unitClass: 'archer', armorClass: 'light',
    meleeAttack: 2, pierceAttack: 8, meleeArmor: 1, pierceArmor: 1, health: 8, speedKmPerDay: 22,
    bonusVs: { light: 1.3 }, charge: 1, costPer100: cost(80, 80, 0, 5), recruitDays: 6,
    requires: { building: 'archery_range', level: 1 },
  },
  crossbowmen: {
    id: 'crossbowmen', name: 'Crossbowmen (placeholder)', unitClass: 'archer', armorClass: 'light',
    meleeAttack: 3, pierceAttack: 12, meleeArmor: 3, pierceArmor: 3, health: 9, speedKmPerDay: 20,
    bonusVs: { heavy: 1.3 }, charge: 1, costPer100: cost(90, 60, 40, 15), recruitDays: 10,
    requires: { building: 'archery_range', level: 3 },
  },
  light_cavalry: {
    id: 'light_cavalry', name: 'Light cavalry (placeholder)', unitClass: 'cavalry', armorClass: 'light',
    meleeAttack: 7, pierceAttack: 0, meleeArmor: 2, pierceArmor: 2, health: 14, speedKmPerDay: 40,
    bonusVs: { archer: 1.6 }, charge: 1.3, costPer100: cost(150, 40, 20, 20), recruitDays: 8,
    requires: { building: 'stables', level: 1 },
  },
  knights: {
    id: 'knights', name: 'Knights (placeholder)', unitClass: 'cavalry', armorClass: 'heavy',
    meleeAttack: 14, pierceAttack: 0, meleeArmor: 9, pierceArmor: 7, health: 18, speedKmPerDay: 32,
    bonusVs: { archer: 1.5 }, charge: 1.5, costPer100: cost(200, 40, 100, 60), recruitDays: 14,
    requires: { building: 'stables', level: 3 },
  },
};
