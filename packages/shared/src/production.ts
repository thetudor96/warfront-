import { BASE_PRODUCTION, GOLD_PER_DAY, IRON_PER_DAY, LEVEL_MULTIPLIER } from './balance.ts';
import { BUILDING_TYPES } from './placeholders/buildings.ts';
import type { RegionDef, Resources } from './types.ts';

export const emptyResources = (): Resources => ({ food: 0, materials: 0, iron: 0, gold: 0 });

export function addResources(a: Resources, b: Partial<Resources>, factor = 1): Resources {
  return {
    food: a.food + (b.food ?? 0) * factor,
    materials: a.materials + (b.materials ?? 0) * factor,
    iron: a.iron + (b.iron ?? 0) * factor,
    gold: a.gold + (b.gold ?? 0) * factor,
  };
}

export function canAfford(stock: Resources, cost: Resources): boolean {
  return stock.food >= cost.food && stock.materials >= cost.materials && stock.iron >= cost.iron && stock.gold >= cost.gold;
}

export function scaleResources(r: Resources, f: number): Resources {
  return { food: r.food * f, materials: r.materials * f, iron: r.iron * f, gold: r.gold * f };
}

/** Which city building works this region's terrain. */
export function resourceBuildingFor(def: RegionDef): string | null {
  for (const b of Object.values(BUILDING_TYPES)) {
    if (b.kind === 'resource' && b.terrains?.includes(def.terrain)) return b.id;
  }
  return null;
}

/**
 * Daily production of one region.
 * @param buildings levels of the province capital's buildings
 * @param population current region population
 */
export function regionDailyProduction(def: RegionDef, buildings: Record<string, number>, population: number): Resources {
  const popFactor = Math.max(0.2, Math.min(1.5, population / Math.max(1, def.basePopulation)));
  const rb = resourceBuildingFor(def);
  const lvl = rb ? buildings[rb] ?? 0 : 0;
  let out = addResources(emptyResources(), BASE_PRODUCTION[def.terrain], LEVEL_MULTIPLIER[lvl] * popFactor);
  const mine = buildings.mine ?? 0;
  if (mine > 0) {
    if (def.iron) out = addResources(out, { iron: IRON_PER_DAY * LEVEL_MULTIPLIER[mine] * popFactor });
    if (def.gold) out = addResources(out, { gold: GOLD_PER_DAY * LEVEL_MULTIPLIER[mine] * popFactor });
  }
  return out;
}
