// Connection to the server and the client-side store.

import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServer, MatchSnapshot, ServerToClient } from '@warfront/shared';

export type Selection =
  | { kind: 'region'; id: string }
  | { kind: 'army'; id: number }
  | null;

type Listener = () => void;

const TOKEN_KEY = 'warfront.token';

class Store {
  socket: Socket<ServerToClient, ClientToServer>;
  snap: MatchSnapshot | null = null;
  selection: Selection = null;
  /** When set, the next map click picks a march destination for this army. */
  pickingFor: number | null = null;
  forcedMarch = false;
  /** Which tab the city panel shows. */
  cityTab: 'economy' | 'army' = 'economy';
  attackOnArrival = true;
  receivedAt = Date.now();
  private listeners = new Set<Listener>();

  constructor() {
    this.socket = io({ transports: ['websocket', 'polling'] });
    this.socket.on('snapshot', (s) => {
      this.snap = s;
      this.receivedAt = Date.now();
      // drop a selection that no longer exists
      if (this.selection?.kind === 'army' && !s.armies.some((a) => a.id === (this.selection as { id: number }).id)) {
        this.selection = null;
      }
      this.emit();
    });
    this.socket.on('connect', async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        const r = await this.call('auth', { token });
        if (!r.ok) localStorage.removeItem(TOKEN_KEY);
      }
      this.emit();
    });
    this.socket.on('disconnect', () => this.emit());
  }

  get nation() {
    return this.snap?.you.nation ?? null;
  }

  on(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const l of this.listeners) l();
  }

  select(s: Selection) {
    this.selection = s;
    this.pickingFor = null;
    this.emit();
  }

  call<E extends keyof ClientToServer>(event: E, req: Parameters<ClientToServer[E]>[0]): Promise<Ack> {
    return new Promise((resolve) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (this.socket.emit as any)(event, req, (a: Ack) => resolve(a));
    });
  }

  async join(name: string, nation: string) {
    const r = await this.call('join', { name, nation });
    if (r.ok && r.token) localStorage.setItem(TOKEN_KEY, r.token);
    return r;
  }

  logout() {
    localStorage.removeItem(TOKEN_KEY);
    location.reload();
  }
}

export const store = new Store();
