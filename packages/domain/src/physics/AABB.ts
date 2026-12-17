import { Vector2 } from './Vector2';

export interface AABB {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export function createAABB(x: number, y: number, width: number, height: number): AABB {
  return { x, y, width, height };
}

export function aabbFromBottomCenter(bottomCenter: Vector2, width: number, height: number): AABB {
  return {
    x: bottomCenter.x - width / 2,
    y: bottomCenter.y - height,
    width,
    height,
  };
}

export function aabbCenter(box: AABB): Vector2 {
  return new Vector2(box.x + box.width / 2, box.y + box.height / 2);
}

export function aabbIntersects(a: AABB, b: AABB): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

/**
 * Liang-Barsky / Slab continuous segment-vs-AABB intersection test.
 * Returns normalized hit fraction `t` in [0, 1] if segment P0 -> P1 intersects `box`,
 * or `null` if no hit occurs. Prevents fast bullets from tunneling through walls or fighters.
 */
export function segmentIntersectsAABB(p0: Vector2, p1: Vector2, box: AABB): number | null {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;

  let tMin = 0;
  let tMax = 1;

  const minX = box.x;
  const maxX = box.x + box.width;
  const minY = box.y;
  const maxY = box.y + box.height;

  if (Math.abs(dx) < 1e-8) {
    if (p0.x < minX || p0.x > maxX) {
      return null;
    }
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - p0.x) * invDx;
    let t2 = (maxX - p0.x) * invDx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  if (Math.abs(dy) < 1e-8) {
    if (p0.y < minY || p0.y > maxY) {
      return null;
    }
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - p0.y) * invDy;
    let t2 = (maxY - p0.y) * invDy;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }

  return tMin;
}
