import type { ArenaSnapshot } from '@arena/application';
import type { CharacterSpecies, DomainEvent } from '@arena/domain';

/** Messages sent by the browser. Inputs travel as 6-byte binary frames (see InputBitmaskCodec). */
export type ClientMessage =
  | { t: 'create'; name: string; species: CharacterSpecies; pal: number }
  | { t: 'join'; room: string; name: string; species: CharacterSpecies; pal: number }
  | { t: 'look'; species: CharacterSpecies; pal: number }
  | { t: 'ping'; ts: number };

/** Messages sent by the authoritative server as JSON text frames. */
export type ServerMessage =
  | { t: 'welcome'; you: string; room: string; maxPlayers: number }
  | { t: 'snap'; s: ArenaSnapshot; ev: DomainEvent[] }
  | { t: 'error'; msg: string }
  | { t: 'pong'; ts: number };

export const VALID_SPECIES: readonly CharacterSpecies[] = ['chameleon', 'outlaw_duck'];

export function sanitizePlayerName(raw: unknown): string {
  const text = typeof raw === 'string' ? raw : '';
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
}

export function sanitizeSpecies(raw: unknown): CharacterSpecies {
  return VALID_SPECIES.includes(raw as CharacterSpecies)
    ? (raw as CharacterSpecies)
    : 'chameleon';
}

export function sanitizePalette(raw: unknown): number {
  const n = typeof raw === 'number' && Number.isFinite(raw) ? Math.floor(raw) : 0;
  return Math.min(7, Math.max(0, n));
}
