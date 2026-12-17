import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { ArenaSnapshot, EMPTY_INPUT_FRAME } from '@arena/application';
import { encodeInputFrameBinary, ServerMessage } from '@arena/adapters';
import { RunningServer, startServer } from '../src/server';

const MAPS_DIR = resolve(process.cwd(), 'apps/client/public/maps');

class TestClient {
  readonly messages: ServerMessage[] = [];
  readonly socket: WebSocket;

  constructor(port: number) {
    this.socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.socket.on('message', (data, isBinary) => {
      if (!isBinary) {
        this.messages.push(JSON.parse(data.toString()) as ServerMessage);
      }
    });
  }

  open(): Promise<void> {
    return new Promise((res, rej) => {
      this.socket.once('open', () => res());
      this.socket.once('error', rej);
    });
  }

  send(msg: object): void {
    this.socket.send(JSON.stringify(msg));
  }

  async waitFor<T extends ServerMessage>(
    predicate: (m: ServerMessage) => m is T,
    timeoutMs = 8000,
  ): Promise<T> {
    const start = Date.now();
    for (;;) {
      const found = this.messages.find(predicate);
      if (found) {
        return found;
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error('Timed out waiting for server message');
      }
      await new Promise((r) => setTimeout(r, 10));
    }
  }

  latestSnapshot(): ArenaSnapshot | null {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i]!;
      if (m.t === 'snap') {
        return m.s;
      }
    }
    return null;
  }

  close(): void {
    this.socket.close();
  }
}

const isWelcome = (m: ServerMessage): m is Extract<ServerMessage, { t: 'welcome' }> =>
  m.t === 'welcome';
const isError = (m: ServerMessage): m is Extract<ServerMessage, { t: 'error' }> =>
  m.t === 'error';
const isSnap = (m: ServerMessage): m is Extract<ServerMessage, { t: 'snap' }> =>
  m.t === 'snap';

describe('Phase 3 - Authoritative multiplayer server (real WebSockets)', () => {
  let server: RunningServer;

  beforeAll(async () => {
    server = await startServer({ port: 0, host: '127.0.0.1', mapsDir: MAPS_DIR, maxPlayers: 2 });
  });

  afterAll(async () => {
    await server.close();
  });

  it('creates a room, lets a friend join by code, simulates both and applies remote inputs', async () => {
    const host = new TestClient(server.port);
    await host.open();
    host.send({ t: 'create', name: 'Anfitrión', species: 'outlaw_duck', pal: 0 });
    const hostWelcome = await host.waitFor(isWelcome);
    expect(hostWelcome.room).toMatch(/^[A-Z2-9]{4}$/);
    expect(hostWelcome.maxPlayers).toBe(2);

    const guest = new TestClient(server.port);
    await guest.open();
    guest.send({
      t: 'join',
      room: hostWelcome.room.toLowerCase(), // codes are case-insensitive
      name: 'Invitado',
      species: 'chameleon',
      pal: 2,
    });
    const guestWelcome = await guest.waitFor(isWelcome);
    expect(guestWelcome.room).toBe(hostWelcome.room);
    expect(guestWelcome.you).not.toBe(hostWelcome.you);

    // Both players are replicated to both clients, with the species/palette they chose
    await host.waitFor(
      (m): m is Extract<ServerMessage, { t: 'snap' }> => m.t === 'snap' && m.s.fighters.length === 2,
    );
    const snap = host.latestSnapshot()!;
    const hostFighter = snap.fighters.find((f) => f.id === hostWelcome.you)!;
    const guestFighter = snap.fighters.find((f) => f.id === guestWelcome.you)!;
    expect(hostFighter.nm).toBe('Anfitrión');
    expect(hostFighter.sp).toBe('outlaw_duck');
    expect(guestFighter.sp).toBe('chameleon');
    expect(guestFighter.pal).toBe(2);

    // Wait for the round to unlock, then drive the host fighter with binary input frames
    await host.waitFor(
      (m): m is Extract<ServerMessage, { t: 'snap' }> => m.t === 'snap' && m.s.phase === 'fighting',
    );
    const startX = host.latestSnapshot()!.fighters.find((f) => f.id === hostWelcome.you)!.x;
    const pump = setInterval(() => {
      host.socket.send(encodeInputFrameBinary({ ...EMPTY_INPUT_FRAME, left: true }));
    }, 16);
    await new Promise((r) => setTimeout(r, 450));
    clearInterval(pump);

    const endX = host.latestSnapshot()!.fighters.find((f) => f.id === hostWelcome.you)!.x;
    expect(endX).toBeLessThan(startX - 80);

    // The guest sees the very same authoritative position (same tick stream)
    const guestView = guest
      .latestSnapshot()!
      .fighters.find((f) => f.id === hostWelcome.you)!;
    expect(guestView.x).toBeLessThan(startX - 60);

    // Appearance change is applied server-side and replicated
    guest.send({ t: 'look', species: 'outlaw_duck', pal: 5 });
    await host.waitFor(
      (m): m is Extract<ServerMessage, { t: 'snap' }> =>
        m.t === 'snap' &&
        m.s.fighters.some((f) => f.id === guestWelcome.you && f.sp === 'outlaw_duck' && f.pal === 5),
    );

    host.close();
    guest.close();
  }, 20000);

  it('rejects unknown room codes and full rooms, and frees the slot when a player leaves', async () => {
    const ghost = new TestClient(server.port);
    await ghost.open();
    ghost.send({ t: 'join', room: 'ZZZZ', name: 'X', species: 'chameleon', pal: 0 });
    const missing = await ghost.waitFor(isError);
    expect(missing.msg).toMatch(/sala/i);
    ghost.close();

    const a = new TestClient(server.port);
    await a.open();
    a.send({ t: 'create', name: 'A', species: 'chameleon', pal: 0 });
    const roomCode = (await a.waitFor(isWelcome)).room;

    const b = new TestClient(server.port);
    await b.open();
    b.send({ t: 'join', room: roomCode, name: '', species: 'chameleon', pal: 1 });
    const bWelcome = await b.waitFor(isWelcome);
    const joined = await a.waitFor(
      (m): m is Extract<ServerMessage, { t: 'snap' }> =>
        m.t === 'snap' && m.s.fighters.some((f) => f.id === bWelcome.you),
    );
    expect(joined.s.fighters.find((f) => f.id === bWelcome.you)?.nm).toBe('P2');

    const c = new TestClient(server.port);
    await c.open();
    c.send({ t: 'join', room: roomCode, name: 'C', species: 'chameleon', pal: 2 });
    const full = await c.waitFor(isError);
    expect(full.msg).toMatch(/llena/i);

    // After B leaves, C can take the free slot
    b.close();
    await new Promise((r) => setTimeout(r, 150));
    c.send({ t: 'join', room: roomCode, name: '   ', species: 'chameleon', pal: 2 });
    const cWelcome = await c.waitFor(isWelcome);
    const reassigned = await c.waitFor(
      (m): m is Extract<ServerMessage, { t: 'snap' }> =>
        m.t === 'snap' && m.s.fighters.some((f) => f.id === cWelcome.you),
    );
    expect(reassigned.s.fighters.find((f) => f.id === cWelcome.you)?.nm).toBe('P2');

    // Ping/pong works for latency display
    a.send({ t: 'ping', ts: 1234 });
    const pong = await a.waitFor(
      (m): m is Extract<ServerMessage, { t: 'pong' }> => m.t === 'pong',
    );
    expect(pong.ts).toBe(1234);

    await a.waitFor(isSnap);
    a.close();
    c.close();
  }, 20000);

  it('exposes a health endpoint with live room and player counts', async () => {
    const res = await fetch(`http://127.0.0.1:${server.port}/health`);
    const body = (await res.json()) as { ok: boolean; rooms: number; players: number };
    expect(body.ok).toBe(true);
    expect(body.rooms).toBeGreaterThanOrEqual(0);
  });
});
