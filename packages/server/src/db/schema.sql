-- Warfront schema. Applied on server start (idempotent).

CREATE TABLE IF NOT EXISTS matches (
  id            integer PRIMARY KEY,
  started_at    timestamptz NOT NULL,
  ms_per_day    integer NOT NULL,
  game_day      integer NOT NULL,
  last_tick_at  timestamptz NOT NULL,
  next_id       integer NOT NULL
);

CREATE TABLE IF NOT EXISTS nations (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            text NOT NULL,
  player_name   text,
  player_token  text,
  stock         jsonb NOT NULL,
  PRIMARY KEY (match_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS nations_token ON nations (player_token) WHERE player_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS provinces (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            text NOT NULL,
  owner         text NOT NULL,
  waiting       jsonb NOT NULL,
  transfer_day  integer NOT NULL,
  buildings     jsonb NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS regions (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            text NOT NULL,
  owner         text NOT NULL,
  occupier      text,
  population    integer NOT NULL,
  public_order  integer NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS generals (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            integer NOT NULL,
  nation        text NOT NULL,
  name          text NOT NULL,
  alive         boolean NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS armies (
  match_id          integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id                integer NOT NULL,
  nation            text NOT NULL,
  name              text NOT NULL,
  general_id        integer,
  region            text NOT NULL,
  status            text NOT NULL,
  units             jsonb NOT NULL,
  stamina           real NOT NULL,
  morale            real NOT NULL,
  supplies          real NOT NULL,
  path              jsonb NOT NULL,
  progress          real NOT NULL,
  forced            boolean NOT NULL,
  attack_on_arrival boolean NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS recruit_orders (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            integer NOT NULL,
  nation        text NOT NULL,
  province      text NOT NULL,
  unit_type     text NOT NULL,
  count         integer NOT NULL,
  complete_day  integer NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS build_orders (
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id            integer NOT NULL,
  nation        text NOT NULL,
  province      text NOT NULL,
  building      text NOT NULL,
  level         integer NOT NULL,
  complete_day  integer NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS battles (
  match_id        integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  id              integer NOT NULL,
  region          text NOT NULL,
  attacker        text NOT NULL,
  defender        text NOT NULL,
  day             integer NOT NULL,
  start_attacker  integer NOT NULL,
  start_defender  integer NOT NULL,
  PRIMARY KEY (match_id, id)
);

CREATE TABLE IF NOT EXISTS events (
  id            bigserial PRIMARY KEY,
  match_id      integer NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  nation        text,
  day           integer NOT NULL,
  text          text NOT NULL
);
CREATE INDEX IF NOT EXISTS events_match ON events (match_id, id);
