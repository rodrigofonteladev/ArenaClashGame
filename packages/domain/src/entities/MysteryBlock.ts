import { AABB } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';

export interface MysteryBlockProps {
  id: string;
  bounds: AABB;
  rechargeTicks?: number;
}

/**
 * Pure Domain Entity: Mario Bros-style '?' Mystery Block.
 * When a fighter jumps and strikes its underside with their head,
 * it pops out a random weapon from the top and enters a recharge cooldown.
 */
export class MysteryBlock {
  readonly id: string;
  readonly bounds: AABB;
  readonly rechargeTicks: number;

  cooldownTicksRemaining = 0;
  bounceTicks = 0;

  constructor(props: MysteryBlockProps) {
    this.id = props.id;
    this.bounds = props.bounds;
    this.rechargeTicks = props.rechargeTicks ?? 540; // 9 seconds at 60Hz
  }

  get isReady(): boolean {
    return this.cooldownTicksRemaining === 0;
  }

  getTopSpawnPosition(): Vector2 {
    return new Vector2(this.bounds.x + this.bounds.width / 2, this.bounds.y - 2);
  }

  tryStrikeFromBelow(): boolean {
    this.bounceTicks = 10;
    if (!this.isReady) {
      return false;
    }
    this.cooldownTicksRemaining = this.rechargeTicks;
    return true;
  }

  tickTimers(): void {
    if (this.cooldownTicksRemaining > 0) {
      this.cooldownTicksRemaining--;
    }
    if (this.bounceTicks > 0) {
      this.bounceTicks--;
    }
  }
}
