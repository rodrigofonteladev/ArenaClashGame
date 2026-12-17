import type {
  AimPitch,
  ArenaItemKind,
  CharacterSpecies,
  ProjectileVisualStyle,
  WeaponKind,
} from '@arena/domain';

export type SnapshotPhase = 'countdown' | 'fighting' | 'roundOver';

/** Bit flags packed into FighterSnapshot.f to keep network payloads compact. */
export const FIGHTER_FLAG = {
  ALIVE: 1,
  GROUNDED: 2,
  CROUCH: 4,
  SLIDE: 8,
  FEIGN: 16,
  HIDDEN: 32,
  HELMET: 64,
  CHESTPLATE: 128,
  JETPACK: 256,
  JETPACKING: 512,
} as const;

export interface FighterSnapshot {
  id: string;
  sl: number; // slot index
  nm: string; // display name
  sp: CharacterSpecies;
  pal: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fc: 'l' | 'r';
  aim: AimPitch;
  f: number; // FIGHTER_FLAG bitmask
  ws: 0 | 1 | 2; // wall slide side: 0 none, 1 left, 2 right
  st: number; // stun ticks
  nt: number; // netted ticks
  tt: number; // taunt ticks
  ma: number; // melee anim ticks
  jf: number; // jetpack fuel ticks
  w: number; // wins
  hw: string | null; // held item id
  hc: string | null; // held captured fighter/corpse id
  cb: string | null; // carried by fighter id
}

export interface ItemSnapshot {
  id: string;
  k: ArenaItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: 0 | 1;
  c: string | null;
  am: number;
  cd: number;
  pin: 0 | 1;
  fu: number;
  sp: string | null;
}

export interface CrateSnapshot {
  id: string;
  k: ArenaItemKind;
  x: number;
  y: number;
  hp: number;
  fl: number;
}

export interface BlockSnapshot {
  id: string;
  cd: number;
  bn: number;
}

export interface DoorSnapshot {
  id: string;
  o: 0 | 1;
}

export interface ChestSnapshot {
  id: string;
  o: 0 | 1;
  cd: number;
}

export interface ProjectileSnapshot {
  id: string;
  o: string;
  wk: WeaponKind;
  st: ProjectileVisualStyle;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
}

/**
 * Wire-friendly full world state. The authoritative server produces it; clients apply it
 * onto a replica ArenaMatchSession that is only used for rendering (never stepped).
 */
export interface ArenaSnapshot {
  tick: number;
  round: number;
  phase: SnapshotPhase;
  phaseTicks: number;
  mapId: string;
  winnerId: string | null;
  tournamentWinnerId: string | null;
  fighters: FighterSnapshot[];
  items: ItemSnapshot[];
  crates: CrateSnapshot[];
  blocks: BlockSnapshot[];
  doors: DoorSnapshot[];
  chests: ChestSnapshot[];
  projectiles: ProjectileSnapshot[];
}
