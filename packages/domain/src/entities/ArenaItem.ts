import { AABB, aabbFromBottomCenter } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';
import { ArenaItemKind, isWeaponKind, WEAPON_SPECS } from './Weapon';

export interface ArenaItemProps {
  id: string;
  kind: ArenaItemKind;
  position: Vector2; // Bottom-center when on ground/air
  sourceSpawnerId?: string | null;
}

/**
 * Pure Domain Entity: World pickup item (Weapon, Grenade, or Tactical Helmet).
 * Can rest on a spawner, be held by a Fighter, or fly parabolically when thrown.
 */
export class ArenaItem {
  readonly id: string;
  readonly kind: ArenaItemKind;

  position: Vector2;
  velocity: Vector2 = Vector2.ZERO;
  isGrounded = false;

  carrierFighterId: string | null = null;
  sourceSpawnerId: string | null;
  /** Who last threw or armed this item (for credit & self-hit grace window) */
  thrownByFighterId: string | null = null;
  throwGraceTicks = 0;

  ammo: number;
  cooldownTicksRemaining = 0;

  /** Grenade state */
  pinPulled = false;
  fuseTicksRemaining = 0;
  consumed = false;

  constructor(props: ArenaItemProps) {
    this.id = props.id;
    this.kind = props.kind;
    this.position = props.position;
    this.sourceSpawnerId = props.sourceSpawnerId ?? null;
    this.ammo = isWeaponKind(props.kind) ? WEAPON_SPECS[props.kind].maxAmmo : 1;
  }

  getBounds(): AABB {
    return aabbFromBottomCenter(this.position, 18, 14);
  }

  isDangerousThrownProjectile(): boolean {
    return (
      this.carrierFighterId === null &&
      !this.pinPulled &&
      this.velocity.length() >= 220
    );
  }
}
