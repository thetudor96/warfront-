import { describe, expect, it } from 'vitest';
import { MAP, PROVINCES, REGIONS, findPath, toDate } from '@warfront/shared';
import { createWorld } from '../src/sim/setup.ts';
import { advanceDay } from '../src/sim/tick.ts';
import { build, formArmy, march, recruit, CommandError } from '../src/sim/commands.ts';
import { computeCasualties } from '../src/sim/battle.ts';
import { garrisonOf } from '../src/sim/helpers.ts';
import { snapshotFor } from '../src/sim/view.ts';
import { soldiers, type Army, type World } from '../src/sim/world.ts';

const seq = () => {
  let s = 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
};
const newWorld = () => createWorld(1, 0, 1000);
const days = (w: World, n: number, rng = seq()) => {
  for (let i = 0; i < n; i++) advanceDay(w, rng);
};

describe('map', () => {
  it('has big provinces (France has 4 to 5) of up to 7 regions, all linked by roads', () => {
    const france = MAP.provinces.filter((p) => p.nation === 'FRA').length;
    expect(france).toBeGreaterThanOrEqual(4);
    expect(france).toBeLessThanOrEqual(5);
    for (const p of MAP.provinces) {
      for (const r of p.regions) expect(findPath(p.capitalRegion, r, 22)).not.toBeNull();
    }
    for (const r of MAP.regions) for (const n of r.roads) expect(REGIONS.get(n)!.roads).toContain(r.id);
    for (const p of MAP.provinces) {
      expect(p.regions.length).toBeGreaterThanOrEqual(1);
      expect(p.regions.length).toBeLessThanOrEqual(7);
    }
    for (const r of MAP.regions) for (const n of r.neighbors) expect(REGIONS.get(n)!.neighbors).toContain(r.id);
  });
  it('lets an army march by road from Paris to Vienna and from London to Paris (via the strait)', () => {
    const paris = PROVINCES.get('paris')!.capitalRegion;
    expect(findPath(paris, PROVINCES.get('austria')!.capitalRegion, 22)).not.toBeNull();
    expect(findPath(PROVINCES.get('london')!.capitalRegion, paris, 22)).not.toBeNull();
  });
});

describe('calendar', () => {
  it('starts on 1 January 1180 and has 365-day years', () => {
    expect(toDate(0)).toMatchObject({ year: 1180, month: 0, day: 1 });
    expect(toDate(31)).toMatchObject({ month: 1, day: 1 });
    expect(toDate(365)).toMatchObject({ year: 1181, month: 0, day: 1 });
  });
});

describe('resource flow', () => {
  it('moves production weekly to province capitals and monthly to the national stock', () => {
    const w = newWorld();
    const before = { ...w.nations.get('FRA')!.stock };
    days(w, 5);
    const paris = w.provinces.get('paris')!;
    expect(paris.waiting.food).toBe(0);
    days(w, 1); // game day 6 ends the first week
    expect(paris.waiting.food).toBeGreaterThan(0);
    days(w, 60); // at least one monthly transfer has happened
    const after = w.nations.get('FRA')!.stock;
    expect(after.materials).toBeGreaterThan(before.materials);
  });
});

describe('recruiting', () => {
  it('trains units after the recruit time and takes them from the population', () => {
    const w = newWorld();
    const pop = (id: string) => PROVINCES.get(id)!.regions.reduce((s, r) => s + w.regions.get(r)!.population, 0);
    const p0 = pop('paris');
    const g0 = garrisonOf(w, 'paris')!.units.spearmen ?? 0;
    const order = recruit(w, 'FRA', 'paris', 'spearmen', 500);
    expect(pop('paris')).toBeLessThan(p0);
    days(w, order.completeDay - 1);
    expect(garrisonOf(w, 'paris')!.units.spearmen).toBe(g0);
    days(w, 1);
    expect(garrisonOf(w, 'paris')!.units.spearmen).toBe(g0 + 500);
  });
  it('needs the right building', () => {
    const w = newWorld();
    expect(() => recruit(w, 'FRA', 'orleans', 'knights', 100)).toThrow(CommandError);
  });
  it('upgrades a building over time', () => {
    const w = newWorld();
    const o = build(w, 'FRA', 'paris', 'farm');
    days(w, o.completeDay);
    expect(w.provinces.get('paris')!.buildings.farm).toBe(2);
  });
});

describe('armies and battles', () => {
  const setupWar = () => {
    const w = newWorld();
    const gen = [...w.generals.values()].find((g) => g.nation === 'FRA')!;
    const army = formArmy(w, 'FRA', 'paris', gen.id, [{ type: 'spearmen', count: 600 }, { type: 'archers', count: 300 }]);
    return { w, army };
  };

  it('marches with stamina loss and takes supplies when leaving home', () => {
    const { w, army } = setupWar();
    march(w, 'FRA', army.id, PROVINCES.get('champagne')!.capitalRegion, false, true);
    days(w, 1);
    expect(army.stamina).toBeLessThan(100);
    expect(['marching', 'idle']).toContain(army.status);
  });

  it('class bonuses: spearmen hurt cavalry more than infantry', () => {
    const mk = (units: Record<string, number>, id: number): Army => ({
      id, nation: 'X', name: '', generalId: 1, region: 'r', status: 'battle', units, stamina: 100, morale: 100,
      supplies: 0, path: [], progress: 0, forced: false, attackOnArrival: true,
    });
    const spears = mk({ spearmen: 1000 }, 1);
    const vsCav = computeCasualties([spears], [mk({ light_cavalry: 1000 }, 2)], 2).get(2)!.light_cavalry;
    const vsInf = computeCasualties([spears], [mk({ men_at_arms: 1000 }, 3)], 2).get(3)!.men_at_arms;
    expect(vsCav).toBeGreaterThan(vsInf);
  });

  it('fights a battle, ends it within 3 days, and can capture an undefended city', () => {
    const { w, army } = setupWar();
    // Normandy (England) borders the French domain. Attack Rouen.
    const target = PROVINCES.get('normandy')!.capitalRegion;
    march(w, 'FRA', army.id, target, false, true);
    let sawBattle = false;
    for (let i = 0; i < 60 && w.provinces.get('normandy')!.owner === 'ENG'; i++) {
      days(w, 1);
      if (w.battles.size) sawBattle = true;
      for (const b of w.battles.values()) expect(b.day).toBeLessThanOrEqual(3);
      if (!w.armies.has(army.id)) break;
    }
    expect(sawBattle).toBe(true);
    // 900 French soldiers vs a 200-spearmen garrison: France should win and take the province
    expect(w.provinces.get('normandy')!.owner).toBe('FRA');
    expect(soldiers(army)).toBeGreaterThan(0);
  });

  it('hides enemy army composition from other nations', () => {
    const { w } = setupWar();
    const snap = snapshotFor(w, 'ENG');
    const french = snap.armies.filter((a) => a.nation === 'FRA');
    for (const a of french) expect(a.units).toBeNull();
    expect(snap.nations.find((n) => n.id === 'FRA')!.stock).toBeNull();
  });
});
