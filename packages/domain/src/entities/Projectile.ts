import { Vector2 } from '../physics/Vector2';
import { ProjectileVisualStyle, WeaponKind } from './Weapon';

export interface ProjectileProps {
  id: string;
  burstId: string;
  ownerFighterId: string;
  weaponKind: WeaponKind;
  style: ProjectileVisualStyle;
  position: Vector2;
  velocity: Vector2;
  gravityPxPerSec2?: number;
  crateDamage?: number;
  netTrapTicks?: number;
  explosionRadiusPx?: number;
  bouncesRemaining?: number;
  remainingTicks: number;
}

/**
 * Pure Domain Entity: Ballistic bullet, pellet, laser bolt, plasma orb, explosive grenade shell,
 * ricochet revolver round, or parabolic Web Net.
 */
export class Projectile {
  readonly id: string;
  readonly burstId: string;
  readonly ownerFighterId: string;
  readonly weaponKind: WeaponKind;
  readonly style: ProjectileVisualStyle;
  readonly gravityPxPerSec2: number;
  readonly crateDamage: number;
  readonly netTrapTicks: number;
  readonly explosionRadiusPx: number;

  previousPosition: Vector2;
  position: Vector2;
  velocity: Vector2;
  bouncesRemaining: number;
  remainingTicks: number;
  alive = true;

  constructor(props: ProjectileProps) {
    this.id = props.id;
    this.burstId = props.burstId;
    this.ownerFighterId = props.ownerFighterId;
    this.weaponKind = props.weaponKind;
    this.style = props.style;
    this.previousPosition = props.position;
    this.position = props.position;
    this.velocity = props.velocity;
    this.gravityPxPerSec2 = props.gravityPxPerSec2 ?? 0;
    this.crateDamage = props.crateDamage ?? 1;
    this.netTrapTicks = props.netTrapTicks ?? 0;
    this.explosionRadiusPx = props.explosionRadiusPx ?? 0;
    this.bouncesRemaining = props.bouncesRemaining ?? 0;
    this.remainingTicks = props.remainingTicks;
  }
}
