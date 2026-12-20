import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import express from 'express';
import { Server } from 'socket.io';
import type { Ack, ClientToServer, ServerToClient } from '@warfront/shared';
import { config } from './config.ts';
import { connect, latestMatchId, loadWorld, migrate, saveWorld } from './db/repo.ts';
import { Game } from './game.ts';
import { CommandError, build, formArmy, halt, march, recruit, toGarrison } from './sim/commands.ts';
import { createWorld } from './sim/setup.ts';
import type { World } from './sim/world.ts';
import { bullTimers } from './timers.ts';

async function main() {
  const db = connect(config.databaseUrl);
  await migrate(db);

  let world: World | null = null;
  const latest = await latestMatchId(db);
  if (latest !== null && !config.newMatch) world = await loadWorld(db, latest);
  if (!world) {
    world = createWorld((latest ?? 0) + 1, Date.now(), config.msPerGameDay);
    await saveWorld(db, world);
    console.log(`Created match ${world.matchId}.`);
  } else if (world.msPerDay !== config.msPerGameDay) {
    // TIME_SCALE changed: keep the current game day and continue at the new pace.
    world.startedAt = Date.now() - world.gameDay * config.msPerGameDay;
    world.msPerDay = config.msPerGameDay;
    console.log(`Match ${world.matchId}: game day now lasts ${config.msPerGameDay} ms.`);
  }
  console.log(`Match ${world.matchId}, game day ${world.gameDay}, ${Math.round(config.msPerGameDay / 1000)} s per game day.`);

  const app = express();
  const http = createServer(app);
  const io = new Server<ClientToServer, ServerToClient>(http, { cors: { origin: true } });

  const broadcast = (w: World) => {
    for (const n of w.nations.keys()) {
      const room = `nation:${n}`;
      if (io.sockets.adapter.rooms.get(room)?.size) io.to(room).emit('snapshot', game.snapshot(n));
    }
    if (io.sockets.adapter.rooms.get('spectators')?.size) io.to('spectators').emit('snapshot', game.snapshot(null));
  };

  const game = new Game(world, db, broadcast);
  game.timers = bullTimers(config.redisUrl, world.matchId, () => game.tick());
  await game.tick();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, match: game.world.matchId, gameDay: game.world.gameDay });
  });
  if (existsSync(config.clientDist)) app.use(express.static(config.clientDist));

  io.on('connection', (socket) => {
    let nation: string | null = null;
    socket.join('spectators');
    socket.emit('snapshot', game.snapshot(null));

    const become = (n: string) => {
      nation = n;
      socket.leave('spectators');
      socket.join(`nation:${n}`);
      socket.emit('snapshot', game.snapshot(n));
    };

    const handle = async (ack: (a: Ack) => void, fn: () => Promise<void | string>) => {
      if (typeof ack !== 'function') return;
      try {
        const token = await fn();
        ack(typeof token === 'string' ? { ok: true, token } : { ok: true });
      } catch (e) {
        if (e instanceof CommandError) ack({ ok: false, error: e.message });
        else {
          console.error(e);
          ack({ ok: false, error: 'Server error.' });
        }
      }
    };
    const me = () => {
      if (!nation) throw new CommandError('Pick a nation first.');
      return nation;
    };

    socket.on('join', (req, ack) => handle(ack, async () => {
      const token = await game.join(String(req?.name ?? ''), String(req?.nation ?? ''));
      become(req.nation);
      return token;
    }));
    socket.on('auth', (req, ack) => handle(ack, async () => {
      const n = game.nationForToken(String(req?.token ?? ''));
      if (!n) throw new CommandError('Unknown player. Pick a nation again.');
      become(n);
    }));
    socket.on('recruit', (req, ack) => handle(ack, () =>
      game.command((w) => void recruit(w, me(), req.province, req.unitType, Number(req.count)))));
    socket.on('build', (req, ack) => handle(ack, () =>
      game.command((w) => void build(w, me(), req.province, req.building))));
    socket.on('formArmy', (req, ack) => handle(ack, () =>
      game.command((w) => void formArmy(w, me(), req.province, Number(req.generalId), Array.isArray(req.units) ? req.units : []))));
    socket.on('march', (req, ack) => handle(ack, () =>
      game.command((w) => march(w, me(), Number(req.armyId), String(req.to), !!req.forced, req.attackOnArrival !== false))));
    socket.on('halt', (req, ack) => handle(ack, () => game.command((w) => halt(w, me(), Number(req.armyId)))));
    socket.on('garrison', (req, ack) => handle(ack, () => game.command((w) => toGarrison(w, me(), Number(req.armyId)))));
  });

  http.listen(config.port, () => console.log(`Warfront server on http://localhost:${config.port}`));

  const shutdown = async () => {
    await game.timers.close();
    io.close();
    await db.end();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
