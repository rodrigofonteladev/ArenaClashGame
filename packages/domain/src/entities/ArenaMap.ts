import { AABB } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';
import { ArenaItemKind } from './Weapon';

export type PlatformCollisionKind = 'solid' | 'oneWay';
export type ArenaVisualTheme = 'industrial' | 'forest' | 'crimson' | 'dojo';
export type SpawnerDeliveryMode = 'direct' | 'crate' | 'mixed';

export interface ArenaPlatform {
  readonly id: string;
  readonly bounds: AABB;
  readonly kind: PlatformCollisionKind;
}

export interface WeaponSpawnerPoint {
  readonly id: string;
  readonly position: Vector2;
  readonly respawnSeconds: number;
  readonly fixedItemKind?: ArenaItemKind;
  readonly deliveryMode?: SpawnerDeliveryMode;
}

export interface MysteryBlockDefinition {
  readonly id: string;
  readonly bounds: AABB;
  readonly rechargeSeconds: number;
}

export interface ArenaDoorDefinition {
  readonly id: string;
  readonly bounds: AABB;
}

export interface SpecialChestDefinition {
  readonly id: string;
  readonly position: Vector2;
  readonly respawnSeconds: number;
}

export interface ForestTreeDecoration {
  readonly col: number;
  readonly baseRow: number;
  readonly trunkHeightRows: number;
  readonly upperJogCols?: number;
  readonly jogAtHeightRows?: number;
  readonly canopyWidthCols?: number;
  readonly canopyHeightRows?: number;
}

export interface ArenaMap {
  readonly id: string;
  readonly name: string;
  readonly theme: ArenaVisualTheme;
  readonly width: number;
  readonly height: number;
  readonly tileSize: number;
  readonly killY: number;
  readonly platforms: readonly ArenaPlatform[];
  /**
   * Every arena includes at least 8 spawn points so increasing MatchConfig.maxPlayers
   * from 4 to 8 requires zero map redesign.
   */
  readonly spawnPoints: readonly Vector2[];
  readonly weaponSpawners: readonly WeaponSpawnerPoint[];
  readonly mysteryBlocks: readonly MysteryBlockDefinition[];
  readonly doors: readonly ArenaDoorDefinition[];
  readonly specialChests: readonly SpecialChestDefinition[];
  readonly trees: readonly ForestTreeDecoration[];
}
