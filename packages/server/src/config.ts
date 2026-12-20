import { REAL_MS_PER_GAME_DAY } from '@warfront/shared';

const timeScale = Number(process.env.TIME_SCALE ?? '1');

export const config = {
  port: Number(process.env.PORT ?? '3000'),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://warfront:warfront@localhost:5432/warfront',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  /** TIME_SCALE=60 makes a game day pass in about 4 seconds, handy for testing. */
  msPerGameDay: Math.max(200, Math.round(REAL_MS_PER_GAME_DAY / (timeScale > 0 ? timeScale : 1))),
  /** Start a fresh match on boot instead of resuming the latest one. */
  newMatch: process.env.NEW_MATCH === '1',
  clientDist: process.env.CLIENT_DIST ?? new URL('../../client/dist', import.meta.url).pathname,
};
