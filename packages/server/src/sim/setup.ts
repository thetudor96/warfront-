import {
  BUILDING_TYPES, GENERALS_PER_NATION, MAP, STARTING_BUILDINGS, STARTING_GARRISON, STARTING_MAIN_CAPITAL_BUILDINGS,
  STARTING_MAIN_GARRISON, STARTING_STOCK, daysInMonth, emptyResources,
} from '@warfront/shared';
import type { World } from './world.ts';
import { log } from './world.ts';

// PLACEHOLDER general names, a few per nation; generic ones fill the rest.
const GENERAL_NAMES: Record<string, string[]> = {
  ENG: ['William Marshal', 'Ranulf de Glanvill', 'Hugh de Lacy'],
  FRA: ['Robert of Dreux', 'Thibaut of Blois', 'Philip of Alsace'],
  HRE: ['Otto of Wittelsbach', 'Henry the Lion', 'Conrad of Montferrat'],
  CAS: ['Nuño Pérez de Lara', 'Pedro Rodríguez de Castro', 'Diego López de Haro'],
  LEO: ['Fernando Rodríguez', 'Pedro Fernández', 'Juan Arias'],
  POR: ['Sancho', 'Gonçalo Mendes', 'Pedro Pais'],
  NAV: ['Sancho the Strong', 'Martín de Subiza', 'Íñigo de Oriz'],
  ARA: ['Ramon Berenguer', 'Guillem de Montcada', 'Pedro de Ayerbe'],
  ALM: ['Abu Yusuf Yaqub', 'Abu Hafs', 'Ibn Mardanish'],
  SCO: ['David of Huntingdon', 'Duncan of Fife', 'Gilbert of Galloway'],
};
const rnd = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

export function createWorld(matchId: number, startedAt: number, msPerDay: number): World {
  const w: World = {
    matchId, startedAt, msPerDay, gameDay: 0, lastTickAt: startedAt,
    nations: new Map(), provinces: new Map(), regions: new Map(), generals: new Map(), armies: new Map(),
    recruitOrders: new Map(), buildOrders: new Map(), battles: new Map(), events: [], newEvents: [], nextId: 1,
  };
  const rand = rnd(matchId * 7919 + 13);

  for (const n of MAP.nations) {
    w.nations.set(n.id, { id: n.id, playerName: null, playerToken: null, stock: { ...STARTING_STOCK } });
    const names = GENERAL_NAMES[n.id] ?? [];
    for (let i = 0; i < GENERALS_PER_NATION; i++) {
      const id = w.nextId++;
      w.generals.set(id, { id, nation: n.id, name: names[i] ?? `General ${i + 1} of ${n.name}`, alive: true });
    }
  }
  const mainCapitals = new Set(MAP.nations.map((n) => n.capitalProvince));
  for (const p of MAP.provinces) {
    const buildings: Record<string, number> = {};
    for (const b of Object.keys(BUILDING_TYPES)) buildings[b] = 0;
    Object.assign(buildings, STARTING_BUILDINGS);
    if (mainCapitals.has(p.id)) Object.assign(buildings, STARTING_MAIN_CAPITAL_BUILDINGS);
    w.provinces.set(p.id, {
      id: p.id, owner: p.nation, waiting: emptyResources(), buildings,
      transferDay: 1 + Math.floor(rand() * daysInMonth(0)),
    });
    for (const rid of p.regions) {
      const def = MAP.regions.find((r) => r.id === rid)!;
      w.regions.set(rid, { id: rid, owner: p.nation, occupier: null, population: def.basePopulation, publicOrder: 60 });
    }
    const id = w.nextId++;
    w.armies.set(id, {
      id, nation: p.nation, name: `Garrison of ${p.city.name}`, generalId: null, region: p.capitalRegion,
      status: 'garrison', units: { ...(mainCapitals.has(p.id) ? STARTING_MAIN_GARRISON : STARTING_GARRISON) },
      stamina: 100, morale: 100, supplies: 0, path: [], progress: 0, forced: false, attackOnArrival: true,
    });
  }
  log(w, null, 'The year is 1180. The match begins.');
  return w;
}
