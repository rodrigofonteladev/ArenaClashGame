import { AABB, aabbFromBottomCenter } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';
import { ArenaItemKind } from './Weapon';

export interface WeaponCrateProps {
  id: string;
  position: Vector2; // Bottom-center resting on platform
  maxHp?: number;
  containedItemKind: ArenaItemKind;
  sourceSpawnerId?: string | null;
}

/**
 * Pure Domain Entity: Destructible wooden weapon crate.
 * Must be broken open (via basic melee punches or gunfire/explosions)
 * to release the weapon inside.
 */
export class WeaponCrate {
  readonly id: string;
  readonly maxHp: number;
  readonly containedItemKind: ArenaItemKind;
  sourceSpawnerId: string | null;

  position: Vector2;
  velocity: Vector2 = Vector2.ZERO;
  isGrounded = false;
  hp: number;
  hitFlashTicks = 0;
  destroyed = false;

  constructor(props: WeaponCrateProps) {
    this.id = props.id;
    this.position = props.position;
    this.maxHp = props.maxHp ?? 3;
    this.hp = this.maxHp;
    this.containedItemKind = props.containedItemKind;
    this.sourceSpawnerId = props.sourceSpawnerId ?? null;
  }

  getBounds(): AABB {
    return aabbFromBottomCenter(this.position, 28, 28);
  }

  /** Applies damage to the crate; returns true on the hit that shatters it. */
  applyDamage(amount = 1): boolean {
    if (this.destroyed) {
      return false;
    }
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlashTicks = 8;
    if (this.hp === 0) {
      this.destroyed = true;
      return true;
    }
    return false;
  }
}
