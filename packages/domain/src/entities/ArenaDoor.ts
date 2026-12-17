import { AABB } from '../physics/AABB';

export interface ArenaDoorProps {
  id: string;
  bounds: AABB;
}

const DOOR_HOLD_OPEN_TICKS = 14;
const DOOR_SENSOR_PADDING_X = 26;

/**
 * Pure Domain Entity: Automatic Proximity Door.
 * Opens automatically when any alive fighter approaches, allowing smooth passage,
 * and closes behind them. While closed, blocks bullets, items, and ricochets!
 */
export class ArenaDoor {
  readonly id: string;
  readonly bounds: AABB;

  isOpen = false;
  openHoldTicks = 0;

  constructor(props: ArenaDoorProps) {
    this.id = props.id;
    this.bounds = props.bounds;
  }

  getSensorBounds(): AABB {
    return {
      x: this.bounds.x - DOOR_SENSOR_PADDING_X,
      y: this.bounds.y + 2,
      width: this.bounds.width + DOOR_SENSOR_PADDING_X * 2,
      height: Math.max(8, this.bounds.height - 4),
    };
  }

  /**
   * Updates door state for the current tick.
   * Returns true if `isOpen` transitioned between open and closed.
   */
  updateProximity(hasFighterInSensor: boolean): boolean {
    const wasOpen = this.isOpen;
    if (hasFighterInSensor) {
      this.isOpen = true;
      this.openHoldTicks = DOOR_HOLD_OPEN_TICKS;
    } else if (this.openHoldTicks > 0) {
      this.openHoldTicks--;
      if (this.openHoldTicks <= 0) {
        this.isOpen = false;
      }
    } else {
      this.isOpen = false;
    }
    return this.isOpen !== wasOpen;
  }
}
