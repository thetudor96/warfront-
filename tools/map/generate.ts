// Generates packages/shared/src/data/map.json from tools/map/sources.ts.
//
//   npm run map
//
// Steps:
//  1. Project and smooth the hand-drawn coastlines.
//  2. Rasterise land, grow provinces outward from their capitals over land
//     (so a province never jumps across the sea).
//  3. Split each province into 1–7 regions of similar size (k-means on the grid).
//  4. Turn region seeds into Voronoi cells clipped to the coastline.
//  5. Assign terrain, iron/gold reserves and population; work out neighbours.
//
// Output is deterministic: running it twice gives the same file.

import { Delaunay } from 'd3-delaunay';
import polygonClipping from 'polygon-clipping';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type { MapData, NationDef, Point, ProvinceDef, RegionDef, Terrain } from '../../packages/shared/src/types.ts';
import {
  BOUNDS, FOREST_ZONES, GOLD_SITES, IRON_SITES, LANDMASSES, MOUNTAIN_ZONES, NATIONS, PROVINCES,
  PROVINCE_COST, RIVER_ZONES, STRAITS, TOWNS, type LonLat,
} from './sources.ts';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../../packages/shared/src/data/map.json');

/* ---------- projection ---------- */

const SCALE = 60; // px per degree of latitude
const LAT0 = 47;
const COS0 = Math.cos((LAT0 * Math.PI) / 180);
const WIDTH = Math.round((BOUNDS.lonMax - BOUNDS.lonMin) * SCALE * COS0);
const HEIGHT = Math.round((BOUNDS.latMax - BOUNDS.latMin) * SCALE);
const PX_PER_KM = SCALE / 111.2;

const project = ([lon, lat]: LonLat): Point => [(lon - BOUNDS.lonMin) * SCALE * COS0, (BOUNDS.latMax - lat) * SCALE];
const unproject = ([x, y]: Point): LonLat => [x / (SCALE * COS0) + BOUNDS.lonMin, BOUNDS.latMax - y / SCALE];

/* ---------- helpers ---------- */

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chaikin corner cutting on a closed ring. */
function chaikin(ring: Point[], iterations: number): Point[] {
  let r = ring;
  for (let k = 0; k < iterations; k++) {
    const out: Point[] = [];
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
      out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    r = out;
  }
  return r;
}

function pointInRing([x, y]: Point, ring: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function ringArea(ring: Point[]): number {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a / 2;
}

function ringCentroid(ring: Point[]): Point {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const f = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    cx += (ring[j][0] + ring[i][0]) * f;
    cy += (ring[j][1] + ring[i][1]) * f;
    a += f;
  }
  a /= 2;
  return [cx / (6 * a), cy / (6 * a)];
}

const inZone = (ll: LonLat, zones: [number, number, number][]) =>
  zones.some(([lon, lat, r]) => Math.hypot((ll[0] - lon) * COS0, ll[1] - lat) <= r);

const round1 = (n: number) => Math.round(n * 10) / 10;

/* ---------- 1. coastlines ---------- */

const land = LANDMASSES.map((l) => ({ id: l.id, ring: chaikin(l.outline.map(project), 2) }));

/* ---------- 2. raster + provinces ---------- */

const STEP = 4; // px per grid cell, about 7.4 km
const GW = Math.ceil(WIDTH / STEP);
const GH = Math.ceil(HEIGHT / STEP);
const landOf = new Int16Array(GW * GH).fill(-1);
for (let gy = 0; gy < GH; gy++) {
  for (let gx = 0; gx < GW; gx++) {
    const pt: Point = [(gx + 0.5) * STEP, (gy + 0.5) * STEP];
    for (let li = 0; li < land.length; li++) {
      if (pointInRing(pt, land[li].ring)) {
        landOf[gy * GW + gx] = li;
        break;
      }
    }
  }
}
const cellCenter = (c: number): Point => [((c % GW) + 0.5) * STEP, (Math.floor(c / GW) + 0.5) * STEP];

const warnings: string[] = [];

// Snap each capital onto land.
const capitals = PROVINCES.map((prov) => {
  let pt = project(prov.at);
  let gx = Math.min(GW - 1, Math.max(0, Math.floor(pt[0] / STEP)));
  let gy = Math.min(GH - 1, Math.max(0, Math.floor(pt[1] / STEP)));
  let cell = gy * GW + gx;
  if (landOf[cell] < 0) {
    let best = -1, bestD = Infinity;
    for (let c = 0; c < landOf.length; c++) {
      if (landOf[c] < 0) continue;
      const cc = cellCenter(c);
      const d = Math.hypot(cc[0] - pt[0], cc[1] - pt[1]);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (bestD > 12) warnings.push(`${prov.id}: capital moved ${bestD.toFixed(1)}px onto land`);
    cell = best;
    pt = cellCenter(best);
  }
  return { prov, cell, pt };
});

// Multi-source Dijkstra over land cells (8-neighbour).
const provOf = new Int32Array(GW * GH).fill(-1);
const dist = new Float64Array(GW * GH).fill(Infinity);
{
  // simple binary heap
  const heap: [number, number][] = [];
  const push = (d: number, c: number) => {
    heap.push([d, c]);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  capitals.forEach((c, i) => {
    if (dist[c.cell] === 0) warnings.push(`${c.prov.id}: shares a grid cell with another capital`);
    dist[c.cell] = 0;
    provOf[c.cell] = i;
    push(0, c.cell);
  });
  const dirs = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  while (heap.length) {
    const [d, c] = pop();
    if (d > dist[c]) continue;
    const gx = c % GW, gy = Math.floor(c / GW);
    for (const [dx, dy, w] of dirs) {
      const nx = gx + dx, ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
      const n = ny * GW + nx;
      if (landOf[n] < 0) continue;
      const nd = d + w * (PROVINCE_COST[PROVINCES[provOf[c]].id] ?? 1);
      if (nd < dist[n]) {
        dist[n] = nd;
        provOf[n] = provOf[c];
        push(nd, n);
      }
    }
  }
}

const provCells: number[][] = PROVINCES.map(() => []);
for (let c = 0; c < provOf.length; c++) if (provOf[c] >= 0) provCells[provOf[c]].push(c);

/* ---------- 3. regions per province (k-means) ---------- */

const TARGET_CELLS_PER_REGION = 140;
interface Seed { prov: number; pt: Point; landmass: number; isCapital: boolean }
const seeds: Seed[] = [];

PROVINCES.forEach((prov, pi) => {
  const cells = provCells[pi];
  if (cells.length === 0) {
    warnings.push(`${prov.id}: no land cells (capital swallowed by a neighbour)`);
    return;
  }
  const k = Math.min(7, Math.max(Math.min(2, cells.length), Math.round(cells.length / TARGET_CELLS_PER_REGION)));
  const pts = cells.map(cellCenter);
  const capPt = capitals[pi].pt;
  // farthest-point initialisation from the capital
  const centers: Point[] = [capPt];
  while (centers.length < k) {
    let best = 0, bestD = -1;
    pts.forEach((p, i) => {
      const d = Math.min(...centers.map((c) => Math.hypot(c[0] - p[0], c[1] - p[1])));
      if (d > bestD) { bestD = d; best = i; }
    });
    centers.push(pts[best]);
  }
  // Lloyd iterations; centre 0 stays pinned on the capital.
  for (let it = 0; it < 15; it++) {
    const sum = centers.map(() => [0, 0, 0]);
    for (const p of pts) {
      let bi = 0, bd = Infinity;
      centers.forEach((c, i) => {
        const d = Math.hypot(c[0] - p[0], c[1] - p[1]);
        if (d < bd) { bd = d; bi = i; }
      });
      sum[bi][0] += p[0]; sum[bi][1] += p[1]; sum[bi][2]++;
    }
    for (let i = 1; i < centers.length; i++) {
      if (sum[i][2] === 0) continue;
      const m: Point = [sum[i][0] / sum[i][2], sum[i][1] / sum[i][2]];
      // snap to the nearest cell of the province so the seed stays on land
      let best = pts[0], bd = Infinity;
      for (const p of pts) {
        const d = Math.hypot(p[0] - m[0], p[1] - m[1]);
        if (d < bd) { bd = d; best = p; }
      }
      centers[i] = best;
    }
  }
  const lm = landOf[capitals[pi].cell];
  centers.forEach((c, i) => seeds.push({ prov: pi, pt: c, landmass: lm, isCapital: i === 0 }));
});

/* ---------- 4. Voronoi cells clipped to land ---------- */

const delaunay = Delaunay.from(seeds.map((s) => s.pt));
const voronoi = delaunay.voronoi([0, 0, WIDTH, HEIGHT]);

const orphans: Point[][] = [];
const polys: (Point[] | null)[] = seeds.map((s, i) => {
  const cell = voronoi.cellPolygon(i) as Point[] | null;
  if (!cell) return null;
  // Clip against the seed's own landmass only, so cells never spill onto another island.
  const ring = land[s.landmass].ring;
  const clipped = polygonClipping.intersection([cell as [number, number][]], [[...ring, ring[0]] as [number, number][]]);
  // keep the piece that contains the seed, else the largest piece
  const pieces = clipped.map((poly) => (poly[0] as Point[]).slice(0, -1));
  let keep = pieces.findIndex((open) => pointInRing(s.pt, open));
  if (keep < 0) keep = pieces.reduce((bi, open, j) => (Math.abs(ringArea(open)) > Math.abs(ringArea(pieces[bi])) ? j : bi), 0);
  pieces.forEach((open, j) => { if (j !== keep) orphans.push(open); });
  return pieces[keep] ?? null;
});

// Give each leftover piece of land (cut off from its own cell by the coast) to the
// neighbouring cell it shares the longest border with, so the map has no holes.
const sharedVertices = (a: Point[], b: Point[]) =>
  a.filter((p) => b.some((q) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01)).length;
for (const piece of orphans) {
  let best = -1, bestShared = 1;
  polys.forEach((poly, j) => {
    if (!poly) return;
    const n = sharedVertices(piece, poly);
    if (n > bestShared) { bestShared = n; best = j; }
  });
  if (best < 0) continue;
  const merged = polygonClipping.union([[...polys[best]!, polys[best]![0]] as [number, number][]], [[...piece, piece[0]] as [number, number][]]);
  if (merged.length === 1 && merged[0].length === 1) polys[best] = (merged[0][0] as Point[]).slice(0, -1);
}

/* ---------- 5. attributes ---------- */

/**
 * Game population is a fraction of the real 1180 population, so that armies stay
 * at game scale: the largest nation starts with about 600k people (60k recruitable)
 * and tops out around 120k soldiers. PLACEHOLDER, to be tuned.
 */
const POPULATION_SCALE = 1 / 30;
const DENSITY: Record<string, number> = {
  // real people per km² before POPULATION_SCALE (PLACEHOLDER starting values, to be tested)
  FRA: 30, ENG: 24, HRE: 20, VEN: 40, PAP: 28, SIC: 24, CAS: 11, LEO: 11, POR: 12, NAV: 12, ARA: 13,
  ALM: 16, SCO: 8, IRL: 8, WAL: 9, DEN: 14, POL: 10, HUN: 9,
};
const TERRAIN_POP: Record<Terrain, number> = { farmland: 1.3, pasture: 0.9, forest: 0.6, mountain: 0.4, rocky_river: 0.8 };
const DIRS = ['East', 'North-east', 'North', 'North-west', 'West', 'South-west', 'South', 'South-east'];

const regions: RegionDef[] = [];
const provinceDefs: ProvinceDef[] = [];
const seedRegionId: (string | null)[] = seeds.map(() => null);

PROVINCES.forEach((prov, pi) => {
  const mySeeds = seeds.map((s, i) => ({ s, i })).filter(({ s }) => s.prov === pi);
  const regionIds: string[] = [];
  let capitalRegion = '';
  const usedNames = new Set<string>();
  const rand = rng(prov.id);
  for (const { s, i } of mySeeds) {
    const poly = polys[i];
    if (!poly || poly.length < 3) {
      warnings.push(`${prov.id}: region seed ${i} lost its polygon`);
      continue;
    }
    const id = `${prov.id}_${regionIds.length + 1}`;
    const centroid = ringCentroid(poly);
    const ll = unproject(centroid);
    let name: string;
    const town = s.isCapital ? null : TOWNS.find((t) => !usedNames.has(t.city) && t.id !== prov.id && pointInRing(project(t.at), poly));
    if (s.isCapital) name = prov.city;
    else if (town) name = town.city;
    else {
      const cap = capitals[pi].pt;
      const ang = Math.atan2(-(centroid[1] - cap[1]), centroid[0] - cap[0]);
      const dir = DIRS[(Math.round(ang / (Math.PI / 4)) + 8) % 8];
      name = `${prov.name} ${dir}`;
      let n = 2;
      while (usedNames.has(name)) name = `${prov.name} ${dir} ${n++}`;
    }
    usedNames.add(name);

    let terrain: Terrain;
    if (inZone(ll, MOUNTAIN_ZONES)) terrain = 'mountain';
    else if (inZone(ll, FOREST_ZONES)) terrain = 'forest';
    else if (inZone(ll, RIVER_ZONES)) terrain = 'rocky_river';
    else {
      const r = rand();
      const northern = ['SCO', 'IRL', 'WAL'].includes(prov.nation);
      if (northern) terrain = r < 0.55 ? 'pasture' : r < 0.75 ? 'forest' : r < 0.9 ? 'farmland' : 'rocky_river';
      else terrain = r < 0.45 ? 'farmland' : r < 0.7 ? 'pasture' : r < 0.93 ? 'forest' : 'rocky_river';
    }
    // a province capital sits in farmland unless it's in the mountains
    if (s.isCapital && terrain !== 'mountain') terrain = 'farmland';
    const iron = inZone(ll, IRON_SITES) || rand() < (terrain === 'mountain' || terrain === 'rocky_river' ? 0.25 : 0.06);
    const gold = inZone(ll, GOLD_SITES) || rand() < (terrain === 'mountain' ? 0.05 : 0.01);
    const areaKm2 = Math.abs(ringArea(poly)) / (PX_PER_KM * PX_PER_KM);
    const density = DENSITY[prov.nation] ?? 12;
    const basePopulation = Math.round((areaKm2 * density * TERRAIN_POP[terrain] * (s.isCapital ? 1.8 : 1) * (0.85 + rand() * 0.3) * POPULATION_SCALE) / 10) * 10;

    regions.push({
      id, name, province: prov.id, terrain, iron, gold, basePopulation,
      centroid: [round1(centroid[0]), round1(centroid[1])],
      town: (() => {
        const t: Point = s.isCapital ? capitals[pi].pt : town ? project(town.at) : centroid;
        return [round1(t[0]), round1(t[1])] as Point;
      })(),
      roads: [],
      polygon: poly.map(([x, y]) => [round1(x), round1(y)] as Point),
      neighbors: [],
      areaKm2: Math.round(areaKm2),
    });
    seedRegionId[i] = id;
    regionIds.push(id);
    if (s.isCapital) capitalRegion = id;
  }
  if (!regionIds.length) return;
  if (!capitalRegion) capitalRegion = regionIds[0];
  const cityPt = capitals[pi].pt;
  provinceDefs.push({
    id: prov.id, name: prov.name, nation: prov.nation, capitalRegion,
    city: { name: prov.city, x: round1(cityPt[0]), y: round1(cityPt[1]) },
    regions: regionIds,
  });
});

/* ---------- neighbours ---------- */

const regionById = new Map(regions.map((r) => [r.id, r]));
const sharesEdge = (a: Point[], b: Point[]) => {
  let shared = 0;
  for (const p of a) {
    if (b.some((q) => Math.abs(p[0] - q[0]) < 0.6 && Math.abs(p[1] - q[1]) < 0.6)) {
      if (++shared >= 2) return true;
    }
  }
  return false;
};
for (let i = 0; i < seeds.length; i++) {
  const ri = seedRegionId[i];
  if (!ri) continue;
  for (const j of delaunay.neighbors(i)) {
    if (j <= i) continue;
    const rj = seedRegionId[j];
    if (!rj) continue;
    const A = regionById.get(ri)!, B = regionById.get(rj)!;
    if (sharesEdge(A.polygon, B.polygon)) {
      A.neighbors.push(rj);
      B.neighbors.push(ri);
    }
  }
}
const provById = new Map(provinceDefs.map((p) => [p.id, p]));
const nearestRegion = (ll: LonLat) => {
  const pt = project(ll);
  const inside = regions.find((r) => pointInRing(pt, r.polygon));
  if (inside) return inside;
  return regions.reduce((a, b) =>
    Math.hypot(a.centroid[0] - pt[0], a.centroid[1] - pt[1]) <= Math.hypot(b.centroid[0] - pt[0], b.centroid[1] - pt[1]) ? a : b);
};
for (const [a, b] of STRAITS) {
  const A = nearestRegion(a), B = nearestRegion(b);
  if (A.id === B.id) { warnings.push(`strait ${a}–${b}: both shores in ${A.id}`); continue; }
  if (!A.neighbors.includes(B.id)) {
    A.neighbors.push(B.id);
    B.neighbors.push(A.id);
  }
}

/* ---------- roads ---------- */
// Roads link every region's town to its province capital, and each capital to the
// capitals of neighbouring provinces. Armies march only along roads.
const townDist = (a: string, b: string) => {
  const A = regionById.get(a)!.town, B = regionById.get(b)!.town;
  return Math.hypot(A[0] - B[0], A[1] - B[1]);
};
/** Shortest chain of neighbouring regions from a to b, staying inside `allowed`. */
function regionPath(a: string, b: string, allowed: Set<string>): string[] | null {
  const dist = new Map([[a, 0]]), prev = new Map<string, string>(), open = new Set([a]);
  while (open.size) {
    let cur = '', best = Infinity;
    for (const id of open) if (dist.get(id)! < best) { best = dist.get(id)!; cur = id; }
    open.delete(cur);
    if (cur === b) break;
    for (const n of regionById.get(cur)!.neighbors) {
      if (!allowed.has(n)) continue;
      const nd = best + townDist(cur, n);
      if (nd < (dist.get(n) ?? Infinity)) { dist.set(n, nd); prev.set(n, cur); open.add(n); }
    }
  }
  if (!prev.has(b)) return null;
  const path = [b];
  while (path[0] !== a) path.unshift(prev.get(path[0])!);
  return path;
}
const addRoad = (path: string[]) => {
  for (let i = 0; i < path.length - 1; i++) {
    const A = regionById.get(path[i])!, B = regionById.get(path[i + 1])!;
    if (!A.roads.includes(B.id)) { A.roads.push(B.id); B.roads.push(A.id); }
  }
};
const allRegions = new Set(regions.map((r) => r.id));
for (const p of provinceDefs) {
  const inside = new Set(p.regions);
  for (const rid of p.regions) {
    if (rid === p.capitalRegion) continue;
    const path = regionPath(p.capitalRegion, rid, inside) ?? regionPath(p.capitalRegion, rid, allRegions);
    if (path) addRoad(path);
    else warnings.push(`${rid}: no road to its capital`);
  }
}
const provinceOf = (rid: string) => regionById.get(rid)!.province;
const linked = new Set<string>();
for (const r of regions) {
  for (const n of r.neighbors) {
    const pa = provinceOf(r.id), pb = provinceOf(n);
    if (pa === pb) continue;
    const key = [pa, pb].sort().join('|');
    if (linked.has(key)) continue;
    linked.add(key);
    const A = provById.get(pa)!, B = provById.get(pb)!;
    const both = new Set([...A.regions, ...B.regions]);
    const path = regionPath(A.capitalRegion, B.capitalRegion, both);
    if (path) addRoad(path);
  }
}

// Connectivity report per landmass: isolated regions are a data bug.
for (const r of regions) if (r.roads.length === 0) warnings.push(`${r.id}: no roads`);

const nations: NationDef[] = NATIONS.map((n) => ({ id: n.id, name: n.name, color: n.color, capitalProvince: n.capital }));
for (const n of nations) if (!provById.has(n.capitalProvince)) warnings.push(`${n.id}: capital province missing`);

const out: MapData = {
  width: WIDTH,
  height: HEIGHT,
  pxPerKm: Math.round(PX_PER_KM * 10000) / 10000,
  land: land.map((l) => l.ring.map(([x, y]) => [round1(x), round1(y)] as Point)),
  nations,
  provinces: provinceDefs,
  regions,
};
writeFileSync(OUT, JSON.stringify(out));

const perProv = provinceDefs.map((p) => p.regions.length);
console.log(`map ${WIDTH}x${HEIGHT}: ${nations.length} nations, ${provinceDefs.length} provinces, ${regions.length} regions`);
console.log(`regions per province: min ${Math.min(...perProv)}, max ${Math.max(...perProv)}`);
if (warnings.length) console.log(`warnings:\n  ${warnings.join('\n  ')}`);
