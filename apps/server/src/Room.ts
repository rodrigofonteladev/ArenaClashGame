import { randomUUID } from 'node:crypto';
import { ArenaMatchSession, EMPTY_INPUT_FRAME, PlayerInputFrame } from '@arena/application';
import { decodeInputFrameBinary, ServerMessage } from '@arena/adapters';
import { ArenaMap, CharacterSpecies, DomainEvent } from '@arena/domain';

/** Minimal socket surface so tests can use fakes and production uses `ws`. */
export interface RoomSocket {
  readonly readyState: number;
  send(data: string): void;
  close(): void;
}

const SOCKET_OPEN = 1;
/** Held inputs are dropped if a client stops sending (tab hidden / lag spike) to avoid stuck keys. */
const INPUT_STALE_MS = 500;
const MAX_CATCHUP_SEC = 0.25;
const SNAPSHOT_EVERY_TICKS = 2; // 60 Hz simulation -> 30 Hz snapshots
const MAX_BUFFERED_EVENTS = 256;

interface PlayerConnection {
  readonly id: string;
  readonly socket: RoomSocket;
  pending: PlayerInputFrame;
  lastInputAtMs: number;
}

/**
 * One isolated match: owns an authoritative ArenaMatchSession, steps it at a fixed 60 Hz
 * and replicates snapshots + domain events to every connected player.
 */
export class Room {
  readonly session: ArenaMatchSession;
  emptySinceMs: number | null = Date.now();

  private readonly players = new Map<string, PlayerConnection>();
  private events: DomainEvent[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private accumulatorSec = 0;
  private lastPumpMs = 0;

  constructor(
    readonly code: string,
    maps: readonly ArenaMap[],
    readonly maxPlayers: number,
  ) {
    this.session = new ArenaMatchSession({ maps, config: { maxPlayers } });
    this.session.eventBus.subscribe((ev) => {
      if (this.events.length < MAX_BUFFERED_EVENTS) {
        this.events.push(ev);
      }
    });
    this.session.startRound(1);
  }

  get playerCount(): number {
    return this.players.size;
  }

  get isFull(): boolean {
    return this.players.size >= this.maxPlayers;
  }

  addPlayer(
    socket: RoomSocket,
    name: string,
    species: CharacterSpecies,
    paletteIndex: number,
  ): string {
    if (this.isFull) {
      throw new Error('La sala está llena.');
    }
    const id = randomUUID().slice(0, 8);
    this.session.addFighter(id, name, species, paletteIndex);
    this.players.set(id, {
      id,
      socket,
      pending: EMPTY_INPUT_FRAME,
      lastInputAtMs: Date.now(),
    });
    this.emptySinceMs = null;
    this.start();
    return id;
  }

  removePlayer(id: string): void {
    if (!this.players.delete(id)) {
      return;
    }
    this.session.removeFighter(id);
    if (this.players.size === 0) {
      this.emptySinceMs = Date.now();
      this.stop();
    }
  }

  setLook(id: string, species: CharacterSpecies, paletteIndex: number): void {
    if (this.players.has(id)) {
      this.session.setFighterAppearance(id, species, paletteIndex);
    }
  }

  handleInputBytes(id: string, bytes: Uint8Array): void {
    const conn = this.players.get(id);
    if (!conn || bytes.byteLength !== 6) {
      return;
    }
    const next = decodeInputFrameBinary(bytes);
    const prev = conn.pending;
    // Held buttons follow the latest frame; one-frame edges are OR-ed so none are lost
    // when several client frames arrive within a single server tick.
    conn.pending = {
      ...next,
      jumpJustPressed: prev.jumpJustPressed || next.jumpJustPressed,
      shootJustPressed: prev.shootJustPressed || next.shootJustPressed,
      meleeJustPressed: Boolean(prev.meleeJustPressed || next.meleeJustPressed),
      pickupThrowJustPressed: prev.pickupThrowJustPressed || next.pickupThrowJustPressed,
      tauntJustPressed: prev.tauntJustPressed || next.tauntJustPressed,
      feignDeathJustPressed: Boolean(
        prev.feignDeathJustPressed || next.feignDeathJustPressed,
      ),
    };
    conn.lastInputAtMs = Date.now();
  }

  start(): void {
    if (this.timer) {
      return;
    }
    this.lastPumpMs = performance.now();
    this.accumulatorSec = 0;
    this.timer = setInterval(() => this.pump(), 5);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  dispose(): void {
    this.stop();
    for (const conn of this.players.values()) {
      conn.socket.close();
    }
    this.players.clear();
  }

  private pump(): void {
    const now = performance.now();
    this.accumulatorSec = Math.min(
      this.accumulatorSec + (now - this.lastPumpMs) / 1000,
      MAX_CATCHUP_SEC,
    );
    this.lastPumpMs = now;

    const dt = this.session.config.fixedDeltaSeconds;
    while (this.accumulatorSec >= dt) {
      this.stepOnce();
      this.accumulatorSec -= dt;
    }
  }

  private stepOnce(): void {
    const nowMs = Date.now();
    for (const conn of this.players.values()) {
      if (nowMs - conn.lastInputAtMs > INPUT_STALE_MS) {
        conn.pending = EMPTY_INPUT_FRAME;
      }
      this.session.setPlayerInput(conn.id, conn.pending);
      conn.pending = {
        ...conn.pending,
        jumpJustPressed: false,
        shootJustPressed: false,
        meleeJustPressed: false,
        pickupThrowJustPressed: false,
        tauntJustPressed: false,
        feignDeathJustPressed: false,
      };
    }

    this.session.stepTick();

    if (this.session.tick % SNAPSHOT_EVERY_TICKS === 0) {
      this.broadcastSnapshot();
    }
  }

  private broadcastSnapshot(): void {
    const message: ServerMessage = {
      t: 'snap',
      s: this.session.createSnapshot(),
      ev: this.events,
    };
    this.events = [];
    const payload = JSON.stringify(message);
    for (const conn of this.players.values()) {
      if (conn.socket.readyState === SOCKET_OPEN) {
        conn.socket.send(payload);
      }
    }
  }
}
