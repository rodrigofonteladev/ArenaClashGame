import type { ArenaSnapshot } from '@arena/application';

const TELEPORT_DISTANCE_PX = 150;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Blends two consecutive server snapshots (t in 0..1) so remote entities move smoothly
 * at the display refresh rate even though snapshots arrive at ~30 Hz.
 * Discrete state (phase, health flags, weapons...) is always taken from the newer snapshot.
 * Entities that jumped farther than TELEPORT_DISTANCE_PX (respawns, map changes) are not blended.
 */
export function interpolateArenaSnapshots(
  a: ArenaSnapshot,
  b: ArenaSnapshot,
  t: number,
): ArenaSnapshot {
  if (a.mapId !== b.mapId || t >= 1) {
    return b;
  }
  if (t <= 0) {
    return a;
  }

  const fightersA = new Map(a.fighters.map((f) => [f.id, f]));
  const itemsA = new Map(a.items.map((i) => [i.id, i]));
  const cratesA = new Map(a.crates.map((c) => [c.id, c]));
  const projA = new Map(a.projectiles.map((p) => [p.id, p]));

  return {
    ...b,
    fighters: b.fighters.map((fb) => {
      const fa = fightersA.get(fb.id);
      if (!fa || Math.hypot(fb.x - fa.x, fb.y - fa.y) > TELEPORT_DISTANCE_PX) {
        return fb;
      }
      return { ...fb, x: lerp(fa.x, fb.x, t), y: lerp(fa.y, fb.y, t) };
    }),
    items: b.items.map((ib) => {
      const ia = itemsA.get(ib.id);
      if (!ia || Math.hypot(ib.x - ia.x, ib.y - ia.y) > TELEPORT_DISTANCE_PX) {
        return ib;
      }
      return { ...ib, x: lerp(ia.x, ib.x, t), y: lerp(ia.y, ib.y, t) };
    }),
    crates: b.crates.map((cb) => {
      const ca = cratesA.get(cb.id);
      if (!ca || Math.hypot(cb.x - ca.x, cb.y - ca.y) > TELEPORT_DISTANCE_PX) {
        return cb;
      }
      return { ...cb, x: lerp(ca.x, cb.x, t), y: lerp(ca.y, cb.y, t) };
    }),
    projectiles: b.projectiles.map((pb) => {
      const pa = projA.get(pb.id);
      if (!pa) {
        return pb;
      }
      return {
        ...pb,
        x: lerp(pa.x, pb.x, t),
        y: lerp(pa.y, pb.y, t),
        px: lerp(pa.px, pb.px, t),
        py: lerp(pa.py, pb.py, t),
      };
    }),
  };
}
