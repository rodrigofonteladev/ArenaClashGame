import type { ArenaSnapshot, PlayerInputFrame } from '@arena/application';
import {
  ClientMessage,
  encodeInputFrameBinary,
  interpolateArenaSnapshots,
  ServerMessage,
} from '@arena/adapters';
import type { CharacterSpecies, DomainEvent } from '@arena/domain';

export interface WelcomeInfo {
  you: string;
  room: string;
  maxPlayers: number;
}

interface BufferedSnapshot {
  snap: ArenaSnapshot;
  recvMs: number;
}

const TICKS_PER_MS = 60 / 1000;
/** Render ~83 ms behind the newest snapshot so there are always two snapshots to blend. */
const INTERPOLATION_DELAY_TICKS = 5;
const MAX_BUFFERED_SNAPSHOTS = 40;
const PING_INTERVAL_MS = 2000;

/**
 * Browser WebSocket client: sends 6-byte binary input frames, receives authoritative
 * snapshots, and exposes a time-smoothed (interpolated) view of the world.
 */
export class NetClient {
  info: WelcomeInfo | null = null;
  pingMs = 0;
  onEvents: ((events: DomainEvent[]) => void) | null = null;
  onClosed: ((reason: string) => void) | null = null;

  private ws: WebSocket | null = null;
  private pendingWelcome: {
    resolve: (info: WelcomeInfo) => void;
    reject: (err: Error) => void;
  } | null = null;
  private buffer: BufferedSnapshot[] = [];
  private renderTick: number | null = null;
  private lastSampleMs = 0;
  private pingTimer: ReturnType<typeof setInterval> | null = null;

  static buildUrl(): string {
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${scheme}://${location.host}/ws`;
  }

  get isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  connect(url = NetClient.buildUrl()): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      this.ws = ws;

      ws.onopen = () => {
        this.pingTimer = setInterval(() => {
          this.send({ t: 'ping', ts: performance.now() });
        }, PING_INTERVAL_MS);
        resolve();
      };
      ws.onerror = () => {
        reject(new Error('No se pudo conectar con el servidor.'));
      };
      ws.onclose = () => {
        this.cleanup();
        this.pendingWelcome?.reject(new Error('Conexión cerrada.'));
        this.pendingWelcome = null;
        this.onClosed?.('Se perdió la conexión con el servidor.');
      };
      ws.onmessage = (ev: MessageEvent<string>) => this.handleMessage(ev.data);
    });
  }

  createRoom(name: string, species: CharacterSpecies, pal: number): Promise<WelcomeInfo> {
    return this.request({ t: 'create', name, species, pal });
  }

  joinRoom(
    room: string,
    name: string,
    species: CharacterSpecies,
    pal: number,
  ): Promise<WelcomeInfo> {
    return this.request({ t: 'join', room, name, species, pal });
  }

  sendLook(species: CharacterSpecies, pal: number): void {
    this.send({ t: 'look', species, pal });
  }

  sendInput(frame: PlayerInputFrame): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(encodeInputFrameBinary(frame));
    }
  }

  disconnect(): void {
    const ws = this.ws;
    this.ws = null;
    this.info = null;
    this.cleanup();
    if (ws) {
      ws.onclose = null;
      ws.onerror = null;
      ws.close();
    }
  }

  /**
   * Returns the world state to draw at `nowMs`, blended between the two snapshots
   * surrounding a render clock that trails the server by INTERPOLATION_DELAY_TICKS.
   */
  sample(nowMs: number): ArenaSnapshot | null {
    const newest = this.buffer[this.buffer.length - 1];
    if (!newest) {
      return null;
    }

    const target =
      newest.snap.tick - INTERPOLATION_DELAY_TICKS + (nowMs - newest.recvMs) * TICKS_PER_MS;
    if (this.renderTick === null || Math.abs(target - this.renderTick) > 12) {
      this.renderTick = target;
    } else {
      this.renderTick += (nowMs - this.lastSampleMs) * TICKS_PER_MS;
      this.renderTick += (target - this.renderTick) * 0.08;
    }
    this.lastSampleMs = nowMs;

    const rt = this.renderTick;
    const oldest = this.buffer[0]!;
    if (rt <= oldest.snap.tick) {
      return oldest.snap;
    }
    if (rt >= newest.snap.tick) {
      return newest.snap;
    }

    for (let i = this.buffer.length - 1; i > 0; i--) {
      const b = this.buffer[i]!;
      const a = this.buffer[i - 1]!;
      if (a.snap.tick <= rt && rt <= b.snap.tick) {
        const span = b.snap.tick - a.snap.tick;
        const t = span > 0 ? (rt - a.snap.tick) / span : 1;
        return interpolateArenaSnapshots(a.snap, b.snap, t);
      }
    }
    return newest.snap;
  }

  private request(msg: ClientMessage): Promise<WelcomeInfo> {
    return new Promise<WelcomeInfo>((resolve, reject) => {
      this.pendingWelcome = { resolve, reject };
      this.send(msg);
    });
  }

  private send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  private handleMessage(raw: string): void {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(raw) as ServerMessage;
    } catch {
      return;
    }

    switch (msg.t) {
      case 'welcome':
        this.info = { you: msg.you, room: msg.room, maxPlayers: msg.maxPlayers };
        this.pendingWelcome?.resolve(this.info);
        this.pendingWelcome = null;
        break;
      case 'error':
        this.pendingWelcome?.reject(new Error(msg.msg));
        this.pendingWelcome = null;
        break;
      case 'snap':
        this.buffer.push({ snap: msg.s, recvMs: performance.now() });
        if (this.buffer.length > MAX_BUFFERED_SNAPSHOTS) {
          this.buffer.shift();
        }
        if (msg.ev.length > 0) {
          this.onEvents?.(msg.ev);
        }
        break;
      case 'pong':
        this.pingMs = Math.round(performance.now() - msg.ts);
        break;
      default:
        break;
    }
  }

  private cleanup(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.buffer = [];
    this.renderTick = null;
  }
}
