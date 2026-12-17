import { ArenaMap } from '@arena/domain';
import { Room } from './Room';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid typos
const CODE_LENGTH = 4;
const EMPTY_ROOM_TTL_MS = 20_000;

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private reaper: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly maps: readonly ArenaMap[],
    readonly maxPlayersPerRoom: number,
    private readonly maxRooms = 200,
  ) {}

  get roomCount(): number {
    return this.rooms.size;
  }

  get playerCount(): number {
    let total = 0;
    for (const room of this.rooms.values()) {
      total += room.playerCount;
    }
    return total;
  }

  startReaper(): void {
    if (this.reaper) {
      return;
    }
    this.reaper = setInterval(() => this.reapEmptyRooms(), 5_000);
    this.reaper.unref?.();
  }

  createRoom(): Room {
    if (this.rooms.size >= this.maxRooms) {
      throw new Error('El servidor alcanzó el máximo de salas. Intenta más tarde.');
    }
    let code = this.randomCode();
    while (this.rooms.has(code)) {
      code = this.randomCode();
    }
    const room = new Room(code, this.maps, this.maxPlayersPerRoom);
    this.rooms.set(code, room);
    return room;
  }

  getRoom(rawCode: string): Room | undefined {
    return this.rooms.get(rawCode.trim().toUpperCase());
  }

  reapEmptyRooms(nowMs = Date.now()): void {
    for (const [code, room] of this.rooms) {
      if (room.emptySinceMs !== null && nowMs - room.emptySinceMs > EMPTY_ROOM_TTL_MS) {
        room.dispose();
        this.rooms.delete(code);
      }
    }
  }

  dispose(): void {
    if (this.reaper) {
      clearInterval(this.reaper);
      this.reaper = null;
    }
    for (const room of this.rooms.values()) {
      room.dispose();
    }
    this.rooms.clear();
  }

  private randomCode(): string {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return code;
  }
}
