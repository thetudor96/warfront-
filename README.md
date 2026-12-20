# Warfront

A real-time online strategy game set in medieval Europe, starting in 1180. One real day is one game year, and the world keeps running while players are offline.

This is **milestone 1**: a playable slice of Western Europe with the world clock, the weekly and monthly resource flow, recruiting in cities, armies led by generals that march with stamina and supplies, and simple battles.

## Run it on your Mac

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/). Then, in this folder:

```sh
docker compose up --build
```

Open <http://localhost:3000>, enter a name and pick a nation.

At the real pace a game day lasts about 4 minutes, so a march takes a while. To test faster, start it with a time scale (60 makes a game day last about 4 seconds):

```sh
TIME_SCALE=60 docker compose up --build
```

The match is saved in PostgreSQL, so stopping and starting again resumes it, and the days that passed in between are played out. To start a fresh match, run once with `NEW_MATCH=1`, or wipe everything with `docker compose down -v`.

To play as two nations on one Mac, open a second browser (or a private window) and pick another nation there.

## How to play

- Drag to move the map; scroll or pinch to zoom.
- Click a region to see it. Click one of your **cities** (the dots) to see its two tabs: **Economy** (production, buildings, the monthly transfer) and **Army** (recruiting, the garrison, forming armies).
- Form an army in a city from its garrison and one of your 3 generals.
- Select an army, then **right-click** a region (or press **Move**, then click) to march. Armies follow the roads. Forced march is 50% faster but tires the army; tired armies fight worse and desert.
- The round 🌳 button at the bottom left opens the research tree, a placeholder for now.
- Every game week each region sends its production to its province capital. Once a month, on a day only you know, each capital sends everything to your national stock.
- An army alone in an enemy region occupies it and takes 30% of its production. Beat the garrison of a province capital and the whole province is yours, with the resources waiting there.

## Develop

Requires Node.js 22.

```sh
npm install
cp .env.example .env
docker compose up -d db redis   # PostgreSQL and Redis only
npm run dev                     # server on :3000, client with hot reload on http://localhost:5173
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Game rule tests (Vitest) |
| `npm run typecheck` | TypeScript checks for all packages |
| `npm run map` | Regenerates the map from `tools/map/sources.ts` |
| `npm run build` | Builds the client into `packages/client/dist` |

## Project layout

```
packages/shared   Types, map data, rules and numbers used by both sides
  src/placeholders/units.ts      PLACEHOLDER unit types (replace with the real table)
  src/placeholders/buildings.ts  PLACEHOLDER city buildings and starting levels
  src/balance.ts                 Rule numbers from the concept (stamina, morale, population…)
  src/data/map.json              Generated map: nations, provinces, regions
packages/server   Node.js + Socket.IO game server
  src/sim/        The game rules: day tick, commands, battles, what each player can see
  src/db/         PostgreSQL schema and persistence
  src/timers.ts   BullMQ delayed jobs for day ticks and order completion
packages/client   Phaser 4 map and an HTML side panel (Vite)
tools/map         Map generator: hand-drawn coastlines + 1180 province capitals
```

The server is the single source of truth: clients send orders and every outcome is calculated on the server. Each player only receives what their nation can see; enemy armies show only near your own land, as a rough size.

## Placeholders

The unit types table and the city building list haven't been decided yet. Both are stand-ins, marked "placeholder" in the code and in the game, and kept in two files so they're easy to replace:

- `packages/shared/src/placeholders/units.ts`: spearmen, men-at-arms, archers, crossbowmen, light cavalry and knights.
- `packages/shared/src/placeholders/buildings.ts`: farms, pastures, camps, mines, barracks, archery range, stables, plus walls and a spymaster's house that do nothing yet.

The general names, population densities and production numbers are also starting values to tune.

## The map

The map is real geography, simplified: coastlines are hand-drawn and smoothed, and province borders are grown outward from the real 1180 capital cities, then split into up to 7 regions each. 18 nations, 56 provinces and 290 regions, from Ireland to Hungary and from Denmark to Sicily. Provinces are big (France has 5) and each holds 2 to 7 regions, named after real towns where one lies inside.

Roads link every region's town to its province capital, and each capital to the capitals of neighbouring provinces, with a few sea crossings (Dover–Calais, Messina, the Great Belt and others). Armies march only along roads. Ownership follows the 1180 situation, simplified (for example, vassals are folded into their liege). Edit `tools/map/sources.ts` and run `npm run map` to change it.

## Not in milestone 1 yet

- Spies, alliances, honor, sacking and the Mongol invasion (milestone 2).
- The 3×3 battle formation, flanks and day phases (battle sandbox), sieges and walls, terrain in battle.
- Public order effects, refugees, taking slaves, the tech tree, points and winning.
- Computer-controlled nations: nations without a player stay put and only defend with their garrisons.
- Accounts: a player is remembered by a token in the browser. Leaving frees nothing; use `NEW_MATCH=1` to reset.
