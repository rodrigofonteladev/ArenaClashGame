import { IRandomGenerator } from '../physics/SeededRandom';

export type EquipmentKind = 'helmet' | 'chestplate' | 'jetpack';

export type ArenaItemKind =
  | 'pistol'
  | 'shotgun'
  | 'sniper'
  | 'grenade'
  | 'netgun'
  | 'magnum'
  | 'plasma'
  | 'grenade_launcher'
  | 'ricochet_revolver'
  | EquipmentKind;

export type WeaponKind = Exclude<ArenaItemKind, EquipmentKind>;
export type ProjectileVisualStyle =
  | 'bullet'
  | 'pellet'
  | 'laser'
  | 'net'
  | 'plasma'
  | 'magnum'
  | 'grenade_shell'
  | 'ricochet';

export interface WeaponSpec {
  readonly kind: WeaponKind;
  readonly displayName: string;
  readonly maxAmmo: number;
  readonly cooldownTicks: number;
  /** True for full-auto weapons that keep firing while Shoot is held */
  readonly automatic: boolean;
  readonly pelletsPerShot: number;
  readonly spreadRadians: number;
  readonly projectileSpeedPxPerSec: number;
  readonly projectileGravityPxPerSec2: number;
  readonly projectileLifetimeTicks: number;
  readonly recoilImpulsePxPerSec: number;
  /** Multiplier applied when firing downward near the ground for Duck Game ground-jumps */
  readonly groundBoostMultiplier: number;
  readonly crateDamage: number;
  readonly netTrapTicks: number;
  readonly barrelLengthPx: number;
  readonly projectileStyle: ProjectileVisualStyle;
  readonly hasLaserSight: boolean;
  readonly isThrowableExplosive: boolean;
  readonly fuseTicks: number;
  readonly explosionRadiusPx: number;
  readonly maxBounces: number;
}

export const WEAPON_SPECS: Readonly<Record<WeaponKind, WeaponSpec>> = {
  pistol: {
    kind: 'pistol',
    displayName: 'Pistola Táctica',
    maxAmmo: 9,
    cooldownTicks: 8,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0.03,
    projectileSpeedPxPerSec: 920,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 48,
    recoilImpulsePxPerSec: 95,
    groundBoostMultiplier: 1.2,
    crateDamage: 1,
    netTrapTicks: 0,
    barrelLengthPx: 18,
    projectileStyle: 'bullet',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  shotgun: {
    kind: 'shotgun',
    displayName: 'Escopeta Pesada',
    maxAmmo: 4,
    cooldownTicks: 28,
    automatic: false,
    pelletsPerShot: 5,
    spreadRadians: 0.3,
    projectileSpeedPxPerSec: 820,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 24,
    recoilImpulsePxPerSec: 470,
    groundBoostMultiplier: 1.35,
    crateDamage: 2,
    netTrapTicks: 0,
    barrelLengthPx: 22,
    projectileStyle: 'pellet',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  sniper: {
    kind: 'sniper',
    displayName: 'Rifle Láser',
    maxAmmo: 3,
    cooldownTicks: 40,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0,
    projectileSpeedPxPerSec: 1600,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 55,
    recoilImpulsePxPerSec: 320,
    groundBoostMultiplier: 1.3,
    crateDamage: 2,
    netTrapTicks: 0,
    barrelLengthPx: 25,
    projectileStyle: 'laser',
    hasLaserSight: true,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  magnum: {
    kind: 'magnum',
    displayName: 'Cañón Magnum',
    maxAmmo: 6,
    cooldownTicks: 20,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0.015,
    projectileSpeedPxPerSec: 1180,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 46,
    recoilImpulsePxPerSec: 430,
    groundBoostMultiplier: 1.38,
    crateDamage: 3,
    netTrapTicks: 0,
    barrelLengthPx: 20,
    projectileStyle: 'magnum',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  plasma: {
    kind: 'plasma',
    displayName: 'Plasma Auto',
    maxAmmo: 18,
    cooldownTicks: 5,
    automatic: true,
    pelletsPerShot: 1,
    spreadRadians: 0.2,
    projectileSpeedPxPerSec: 880,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 34,
    recoilImpulsePxPerSec: 185,
    groundBoostMultiplier: 1.35,
    crateDamage: 1,
    netTrapTicks: 0,
    barrelLengthPx: 20,
    projectileStyle: 'plasma',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  netgun: {
    kind: 'netgun',
    displayName: 'Lanzarredes',
    maxAmmo: 4,
    cooldownTicks: 24,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0,
    projectileSpeedPxPerSec: 640,
    projectileGravityPxPerSec2: 360,
    projectileLifetimeTicks: 62,
    recoilImpulsePxPerSec: 140,
    groundBoostMultiplier: 1.15,
    crateDamage: 0,
    netTrapTicks: 210,
    barrelLengthPx: 20,
    projectileStyle: 'net',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 0,
  },
  grenade: {
    kind: 'grenade',
    displayName: 'Granada Frag',
    maxAmmo: 1,
    cooldownTicks: 12,
    automatic: false,
    pelletsPerShot: 0,
    spreadRadians: 0,
    projectileSpeedPxPerSec: 0,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 0,
    recoilImpulsePxPerSec: 0,
    groundBoostMultiplier: 1,
    crateDamage: 3,
    netTrapTicks: 0,
    barrelLengthPx: 10,
    projectileStyle: 'bullet',
    hasLaserSight: false,
    isThrowableExplosive: true,
    fuseTicks: 105,
    explosionRadiusPx: 88,
    maxBounces: 0,
  },
  grenade_launcher: {
    kind: 'grenade_launcher',
    displayName: 'Lanzagranadas',
    maxAmmo: 4,
    cooldownTicks: 24,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0.02,
    projectileSpeedPxPerSec: 690,
    projectileGravityPxPerSec2: 610,
    projectileLifetimeTicks: 96,
    recoilImpulsePxPerSec: 235,
    groundBoostMultiplier: 1.25,
    crateDamage: 3,
    netTrapTicks: 0,
    barrelLengthPx: 22,
    projectileStyle: 'grenade_shell',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 92,
    maxBounces: 0,
  },
  ricochet_revolver: {
    kind: 'ricochet_revolver',
    displayName: 'Revólver Rebote',
    maxAmmo: 5,
    cooldownTicks: 18,
    automatic: false,
    pelletsPerShot: 1,
    spreadRadians: 0.008,
    projectileSpeedPxPerSec: 940,
    projectileGravityPxPerSec2: 0,
    projectileLifetimeTicks: 210, // 3.5 seconds finite life, then vanishes cleanly
    recoilImpulsePxPerSec: 175,
    groundBoostMultiplier: 1.22,
    crateDamage: 2,
    netTrapTicks: 0,
    barrelLengthPx: 19,
    projectileStyle: 'ricochet',
    hasLaserSight: false,
    isThrowableExplosive: false,
    fuseTicks: 0,
    explosionRadiusPx: 0,
    maxBounces: 14,
  },
};

export const WEAPON_ONLY_POOL: readonly WeaponKind[] = [
  'pistol',
  'shotgun',
  'sniper',
  'magnum',
  'plasma',
  'netgun',
  'grenade',
  'grenade_launcher',
  'ricochet_revolver',
] as const;

export const SPAWNABLE_ITEM_POOL: readonly ArenaItemKind[] = [
  'pistol',
  'shotgun',
  'sniper',
  'magnum',
  'plasma',
  'netgun',
  'grenade',
  'helmet',
  'chestplate',
  'jetpack',
  'grenade_launcher',
  'ricochet_revolver',
] as const;

export const SPECIAL_CHEST_ITEM_POOL: readonly ArenaItemKind[] = [
  'grenade_launcher',
  'jetpack',
  'ricochet_revolver',
] as const;

/**
 * Weighted spawn table for normal spawners, crates, and '?' Mystery Blocks:
 * - Classic weapons & helmet: high weight (12 each)
 * - New items & armor (grenade_launcher, jetpack, chestplate): lower probability (4 each)
 * - Ricochet Revolver: ultra-rare probability in regular crates/spawners (1 -> <1% chance!)
 */
export const WEIGHTED_RANDOM_ITEM_TABLE: readonly {
  readonly kind: ArenaItemKind;
  readonly weight: number;
}[] = [
  { kind: 'pistol', weight: 12 },
  { kind: 'shotgun', weight: 12 },
  { kind: 'sniper', weight: 12 },
  { kind: 'magnum', weight: 12 },
  { kind: 'plasma', weight: 12 },
  { kind: 'netgun', weight: 12 },
  { kind: 'grenade', weight: 12 },
  { kind: 'helmet', weight: 12 },
  { kind: 'chestplate', weight: 4 },
  { kind: 'jetpack', weight: 4 },
  { kind: 'grenade_launcher', weight: 4 },
  { kind: 'ricochet_revolver', weight: 1 },
] as const;

const SPECIAL_CHEST_WEIGHTS: readonly {
  readonly kind: ArenaItemKind;
  readonly weight: number;
}[] = [
  { kind: 'grenade_launcher', weight: 38 },
  { kind: 'jetpack', weight: 36 },
  { kind: 'ricochet_revolver', weight: 26 },
] as const;

export function isWeaponKind(kind: ArenaItemKind): kind is WeaponKind {
  return kind !== 'helmet' && kind !== 'chestplate' && kind !== 'jetpack';
}

export function rollWeightedRandomItem(
  rng: IRandomGenerator,
  weaponsOnly = false,
): ArenaItemKind {
  const entries = weaponsOnly
    ? WEIGHTED_RANDOM_ITEM_TABLE.filter((e) => isWeaponKind(e.kind))
    : WEIGHTED_RANDOM_ITEM_TABLE;
  let total = 0;
  for (const e of entries) {
    total += e.weight;
  }
  let pick = rng.nextFloat() * total;
  for (const e of entries) {
    pick -= e.weight;
    if (pick <= 0) {
      return e.kind;
    }
  }
  return entries[0]!.kind;
}

export function rollSpecialChestItem(rng: IRandomGenerator): ArenaItemKind {
  let total = 0;
  for (const e of SPECIAL_CHEST_WEIGHTS) {
    total += e.weight;
  }
  let pick = rng.nextFloat() * total;
  for (const e of SPECIAL_CHEST_WEIGHTS) {
    pick -= e.weight;
    if (pick <= 0) {
      return e.kind;
    }
  }
  return SPECIAL_CHEST_WEIGHTS[0]!.kind;
}
