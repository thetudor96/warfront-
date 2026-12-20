import { TERRAIN_SPEED } from './balance.ts';
import { distanceKm, region } from './map.ts';

/** Game days to march from region a into neighbouring region b. */
export function edgeDays(a: string, b: string, speedKmPerDay: number): number {
  return distanceKm(a, b) / (speedKmPerDay * TERRAIN_SPEED[region(b).terrain]);
}

/** Fastest route along roads, as a list of region ids, excluding the start. Null if unreachable. */
export function findPath(from: string, to: string, speedKmPerDay: number): string[] | null {
  if (from === to) return [];
  const dist = new Map<string, number>([[from, 0]]);
  const prev = new Map<string, string>();
  const open = new Set<string>([from]);
  while (open.size) {
    let cur = '';
    let best = Infinity;
    for (const id of open) {
      const d = dist.get(id)!;
      if (d < best) { best = d; cur = id; }
    }
    open.delete(cur);
    if (cur === to) break;
    for (const n of region(cur).roads) {
      const nd = best + edgeDays(cur, n, speedKmPerDay);
      if (nd < (dist.get(n) ?? Infinity)) {
        dist.set(n, nd);
        prev.set(n, cur);
        open.add(n);
      }
    }
  }
  if (!prev.has(to)) return null;
  const path: string[] = [];
  for (let c = to; c !== from; c = prev.get(c)!) path.unshift(c);
  return path;
}
