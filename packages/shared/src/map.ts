import mapJson from './data/map.json' with { type: 'json' };
import type { MapData, ProvinceDef, RegionDef } from './types.ts';

export const MAP = mapJson as unknown as MapData;

export const REGIONS = new Map<string, RegionDef>(MAP.regions.map((r) => [r.id, r]));
export const PROVINCES = new Map<string, ProvinceDef>(MAP.provinces.map((p) => [p.id, p]));
export const NATIONS = new Map(MAP.nations.map((n) => [n.id, n]));

export function region(id: string): RegionDef {
  const r = REGIONS.get(id);
  if (!r) throw new Error(`unknown region ${id}`);
  return r;
}

export function province(id: string): ProvinceDef {
  const p = PROVINCES.get(id);
  if (!p) throw new Error(`unknown province ${id}`);
  return p;
}

/** Distance between two region centres in km. */
export function distanceKm(a: string, b: string): number {
  const A = region(a).centroid, B = region(b).centroid;
  return Math.hypot(A[0] - B[0], A[1] - B[1]) / MAP.pxPerKm;
}
