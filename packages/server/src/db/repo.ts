// Loads and saves a World to PostgreSQL. Each save writes the whole match in
// one transaction, which is simple and fast enough at this map size.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type { World } from '../sim/world.ts';

export type Db = pg.Pool;

export function connect(url: string): Db {
  return new pg.Pool({ connectionString: url, max: 5 });
}

export async function migrate(db: Db) {
  const sql = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8');
  await db.query(sql);
}

type Col = [name: string, sqlType: string, get: (row: any) => unknown];

async function upsert(c: pg.PoolClient, table: string, matchId: number, cols: Col[], rows: any[], pruneMissing: boolean) {
  if (pruneMissing) {
    await c.query(`DELETE FROM ${table} WHERE match_id = $1 AND NOT (id = ANY($2))`, [matchId, rows.map((r) => r.id)]);
  }
  if (!rows.length) return;
  const data = rows.map((r) => Object.fromEntries(cols.map(([n, , get]) => [n, get(r)])));
  const names = cols.map(([n]) => n);
  const defs = cols.map(([n, t]) => `${n} ${t}`).join(', ');
  const updates = names.filter((n) => n !== 'id').map((n) => `${n} = EXCLUDED.${n}`).join(', ');
  await c.query(
    `INSERT INTO ${table} (match_id, ${names.join(', ')})
     SELECT $1, ${names.join(', ')} FROM jsonb_to_recordset($2::jsonb) AS x(${defs})
     ON CONFLICT (match_id, id) DO UPDATE SET ${updates}`,
    [matchId, JSON.stringify(data)],
  );
}

const json = (v: unknown) => v;

export async function saveWorld(db: Db, w: World) {
  const c = await db.connect();
  try {
    await c.query('BEGIN');
    await c.query(
      `INSERT INTO matches (id, started_at, ms_per_day, game_day, last_tick_at, next_id)
       VALUES ($1, to_timestamp($2 / 1000.0), $3, $4, to_timestamp($5 / 1000.0), $6)
       ON CONFLICT (id) DO UPDATE SET game_day = EXCLUDED.game_day, last_tick_at = EXCLUDED.last_tick_at,
         next_id = EXCLUDED.next_id, ms_per_day = EXCLUDED.ms_per_day`,
      [w.matchId, w.startedAt, w.msPerDay, w.gameDay, w.lastTickAt, w.nextId],
    );
    await upsert(c, 'nations', w.matchId, [
      ['id', 'text', (r) => r.id], ['player_name', 'text', (r) => r.playerName],
      ['player_token', 'text', (r) => r.playerToken], ['stock', 'jsonb', (r) => json(r.stock)],
    ], [...w.nations.values()], false);
    await upsert(c, 'provinces', w.matchId, [
      ['id', 'text', (r) => r.id], ['owner', 'text', (r) => r.owner], ['waiting', 'jsonb', (r) => r.waiting],
      ['transfer_day', 'integer', (r) => r.transferDay], ['buildings', 'jsonb', (r) => r.buildings],
    ], [...w.provinces.values()], false);
    await upsert(c, 'regions', w.matchId, [
      ['id', 'text', (r) => r.id], ['owner', 'text', (r) => r.owner], ['occupier', 'text', (r) => r.occupier],
      ['population', 'integer', (r) => Math.round(r.population)], ['public_order', 'integer', (r) => Math.round(r.publicOrder)],
    ], [...w.regions.values()], false);
    await upsert(c, 'generals', w.matchId, [
      ['id', 'integer', (r) => r.id], ['nation', 'text', (r) => r.nation], ['name', 'text', (r) => r.name],
      ['alive', 'boolean', (r) => r.alive],
    ], [...w.generals.values()], false);
    await upsert(c, 'armies', w.matchId, [
      ['id', 'integer', (r) => r.id], ['nation', 'text', (r) => r.nation], ['name', 'text', (r) => r.name],
      ['general_id', 'integer', (r) => r.generalId], ['region', 'text', (r) => r.region], ['status', 'text', (r) => r.status],
      ['units', 'jsonb', (r) => r.units], ['stamina', 'real', (r) => r.stamina], ['morale', 'real', (r) => r.morale],
      ['supplies', 'real', (r) => r.supplies], ['path', 'jsonb', (r) => r.path], ['progress', 'real', (r) => r.progress],
      ['forced', 'boolean', (r) => r.forced], ['attack_on_arrival', 'boolean', (r) => r.attackOnArrival],
    ], [...w.armies.values()], true);
    await upsert(c, 'recruit_orders', w.matchId, [
      ['id', 'integer', (r) => r.id], ['nation', 'text', (r) => r.nation], ['province', 'text', (r) => r.province],
      ['unit_type', 'text', (r) => r.unitType], ['count', 'integer', (r) => r.count], ['complete_day', 'integer', (r) => r.completeDay],
    ], [...w.recruitOrders.values()], true);
    await upsert(c, 'build_orders', w.matchId, [
      ['id', 'integer', (r) => r.id], ['nation', 'text', (r) => r.nation], ['province', 'text', (r) => r.province],
      ['building', 'text', (r) => r.building], ['level', 'integer', (r) => r.level], ['complete_day', 'integer', (r) => r.completeDay],
    ], [...w.buildOrders.values()], true);
    await upsert(c, 'battles', w.matchId, [
      ['id', 'integer', (r) => r.id], ['region', 'text', (r) => r.region], ['attacker', 'text', (r) => r.attacker],
      ['defender', 'text', (r) => r.defender], ['day', 'integer', (r) => r.day],
      ['start_attacker', 'integer', (r) => r.startAttacker], ['start_defender', 'integer', (r) => r.startDefender],
    ], [...w.battles.values()], true);
    if (w.newEvents.length) {
      await c.query(
        `INSERT INTO events (match_id, nation, day, text)
         SELECT $1, nation, day, text FROM jsonb_to_recordset($2::jsonb) AS x(nation text, day integer, text text)`,
        [w.matchId, JSON.stringify(w.newEvents)],
      );
    }
    await c.query('COMMIT');
    w.newEvents = [];
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}

export async function latestMatchId(db: Db): Promise<number | null> {
  const r = await db.query('SELECT max(id) AS id FROM matches');
  return r.rows[0].id ?? null;
}

export async function loadWorld(db: Db, matchId: number): Promise<World | null> {
  const m = (await db.query('SELECT * FROM matches WHERE id = $1', [matchId])).rows[0];
  if (!m) return null;
  const q = async (table: string, order = 'id') =>
    (await db.query(`SELECT * FROM ${table} WHERE match_id = $1 ORDER BY ${order}`, [matchId])).rows;
  const w: World = {
    matchId,
    startedAt: new Date(m.started_at).getTime(),
    msPerDay: m.ms_per_day,
    gameDay: m.game_day,
    lastTickAt: new Date(m.last_tick_at).getTime(),
    nextId: m.next_id,
    nations: new Map((await q('nations')).map((r) => [r.id, { id: r.id, playerName: r.player_name, playerToken: r.player_token, stock: r.stock }])),
    provinces: new Map((await q('provinces')).map((r) => [r.id, { id: r.id, owner: r.owner, waiting: r.waiting, transferDay: r.transfer_day, buildings: r.buildings }])),
    regions: new Map((await q('regions')).map((r) => [r.id, { id: r.id, owner: r.owner, occupier: r.occupier, population: r.population, publicOrder: r.public_order }])),
    generals: new Map((await q('generals')).map((r) => [r.id, { id: r.id, nation: r.nation, name: r.name, alive: r.alive }])),
    armies: new Map((await q('armies')).map((r) => [r.id, {
      id: r.id, nation: r.nation, name: r.name, generalId: r.general_id, region: r.region, status: r.status, units: r.units,
      stamina: r.stamina, morale: r.morale, supplies: r.supplies, path: r.path, progress: r.progress, forced: r.forced,
      attackOnArrival: r.attack_on_arrival,
    }])),
    recruitOrders: new Map((await q('recruit_orders')).map((r) => [r.id, {
      id: r.id, nation: r.nation, province: r.province, unitType: r.unit_type, count: r.count, completeDay: r.complete_day,
    }])),
    buildOrders: new Map((await q('build_orders')).map((r) => [r.id, {
      id: r.id, nation: r.nation, province: r.province, building: r.building, level: r.level, completeDay: r.complete_day,
    }])),
    battles: new Map((await q('battles')).map((r) => [r.id, {
      id: r.id, region: r.region, attacker: r.attacker, defender: r.defender, day: r.day,
      startAttacker: r.start_attacker, startDefender: r.start_defender,
    }])),
    events: (await db.query('SELECT nation, day, text FROM (SELECT * FROM events WHERE match_id = $1 ORDER BY id DESC LIMIT 500) e ORDER BY id', [matchId]))
      .rows.map((r) => ({ nation: r.nation, day: r.day, text: r.text })),
    newEvents: [],
  };
  return w;
}
