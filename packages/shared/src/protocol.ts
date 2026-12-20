// Socket.IO messages between client and server.

import type { MatchSnapshot, UnitStack } from './types.ts';

export type Ack = { ok: true; token?: string } | { ok: false; error: string };

export interface ClientToServer {
  /** Claim a free nation. Returns a token to keep in localStorage. */
  join: (req: { name: string; nation: string }, ack: (a: Ack) => void) => void;
  /** Resume as an existing player. */
  auth: (req: { token: string }, ack: (a: Ack) => void) => void;
  recruit: (req: { province: string; unitType: string; count: number }, ack: (a: Ack) => void) => void;
  build: (req: { province: string; building: string }, ack: (a: Ack) => void) => void;
  formArmy: (req: { province: string; generalId: number; units: UnitStack[] }, ack: (a: Ack) => void) => void;
  march: (req: { armyId: number; to: string; forced: boolean; attackOnArrival: boolean }, ack: (a: Ack) => void) => void;
  halt: (req: { armyId: number }, ack: (a: Ack) => void) => void;
  /** Move an army standing in its own province capital back into the garrison. */
  garrison: (req: { armyId: number }, ack: (a: Ack) => void) => void;
}

export interface ServerToClient {
  snapshot: (s: MatchSnapshot) => void;
}
