import { ArenaMap, Fighter } from '@arena/domain';

export interface CameraViewportState {
  readonly centerX: number;
  readonly centerY: number;
  readonly zoom: number;
}

export interface ElasticCameraConfig {
  readonly paddingPx: number;
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly smoothingFactor: number;
}

export const DEFAULT_CAMERA_CONFIG: ElasticCameraConfig = {
  paddingPx: 140,
  minZoom: 0.75,
  maxZoom: 1.85,
  smoothingFactor: 0.14,
};

/**
 * Pure Interface Adapter: Computes dynamic 2D framing & elastic zoom
 * for anywhere from 1 to 8+ alive fighters on screen (Duck Game style).
 */
export class ElasticArenaCamera {
  private current: CameraViewportState | null = null;
  private readonly config: ElasticCameraConfig;

  constructor(config?: Partial<ElasticCameraConfig>) {
    this.config = { ...DEFAULT_CAMERA_CONFIG, ...config };
  }

  update(
    fighters: readonly Fighter[],
    map: ArenaMap,
    screenWidth: number,
    screenHeight: number,
  ): CameraViewportState {
    const alive = fighters.filter((f) => f.isAlive);
    const targets = alive.length > 0 ? alive : fighters;

    let minX = map.width * 0.25;
    let maxX = map.width * 0.75;
    let minY = map.height * 0.25;
    let maxY = map.height * 0.75;

    if (targets.length > 0) {
      minX = Infinity;
      maxX = -Infinity;
      minY = Infinity;
      maxY = -Infinity;
      for (const f of targets) {
        minX = Math.min(minX, f.position.x);
        maxX = Math.max(maxX, f.position.x);
        minY = Math.min(minY, f.position.y - 24);
        maxY = Math.max(maxY, f.position.y);
      }
    }

    const spanX = Math.max(maxX - minX + this.config.paddingPx * 2, 320);
    const spanY = Math.max(maxY - minY + this.config.paddingPx * 2, 220);

    const rawZoom = Math.min(screenWidth / spanX, screenHeight / spanY);
    const targetZoom = clamp(rawZoom, this.config.minZoom, this.config.maxZoom);

    const targetCenterX = clamp((minX + maxX) / 2, 120, map.width - 120);
    const targetCenterY = clamp((minY + maxY) / 2, 90, map.height - 90);

    if (!this.current) {
      this.current = {
        centerX: targetCenterX,
        centerY: targetCenterY,
        zoom: targetZoom,
      };
      return this.current;
    }

    const s = this.config.smoothingFactor;
    this.current = {
      centerX: lerp(this.current.centerX, targetCenterX, s),
      centerY: lerp(this.current.centerY, targetCenterY, s),
      zoom: lerp(this.current.zoom, targetZoom, s),
    };
    return this.current;
  }

  reset(): void {
    this.current = null;
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
