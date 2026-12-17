import { AABB, aabbFromBottomCenter } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';

export interface SpecialChestProps {
  id: string;
  position: Vector2; // bottom-center on platform
  respawnTicks: number;
}

/**
 * Pure Domain Entity: Reinforced Golden Arsenal Chest.
 * Grants one of the 3 exclusive high-tier items (Grenade Launcher, Jetpack, or Ricochet Revolver).
 */
export class SpecialChest {
  readonly id: string;
  readonly position: Vector2;
  readonly respawnTicks: number;

  isOpen = false;
  cooldownTicksRemaining = 0;

  constructor(props: SpecialChestProps) {
    this.id = props.id;
    this.position = props.position;
    this.respawnTicks = props.respawnTicks;
  }

  get isReady(): boolean {
    return !this.isOpen && this.cooldownTicksRemaining <= 0;
  }

  getBounds(): AABB {
    return aabbFromBottomCenter(this.position, 34, 26);
  }

  tickTimers(): void {
    if (this.cooldownTicksRemaining > 0) {
      this.cooldownTicksRemaining--;
      if (this.cooldownTicksRemaining <= 0) {
        this.isOpen = false;
      }
    }
  }

  tryOpen(): boolean {
    if (!this.isReady) {
      return false;
    }
    this.isOpen = true;
    this.cooldownTicksRemaining = this.respawnTicks;
    return true;
  }
}
