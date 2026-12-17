import { AABB, Fighter, segmentIntersectsAABB, Vector2, WeaponCrate } from '@arena/domain';
import { applyDamageOutcome, triggerExplosionAt } from './ArenaDamage';
import { getAllSolidBounds } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { damageCrate } from './ArenaSpawners';
import { dropHeldItem } from './FighterInventory';

export function stepProjectiles(state: ArenaMatchState, dt: number): void {
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i]!;
    if (!proj.alive) {
      state.projectiles.splice(i, 1);
      continue;
    }

    if (proj.gravityPxPerSec2 !== 0) {
      proj.velocity = proj.velocity.withY(proj.velocity.y + proj.gravityPxPerSec2 * dt);
    }

    const p0 = proj.position;
    const p1 = p0.add(proj.velocity.scale(dt));

    // 1. Earliest solid wall, MysteryBlock, or CLOSED Door intersection
    let wallT: number | null = null;
    let hitSolidBounds: AABB | null = null;
    for (const solidBounds of getAllSolidBounds(state)) {
      const t = segmentIntersectsAABB(p0, p1, solidBounds);
      if (t !== null && (wallT === null || t < wallT)) {
        wallT = t;
        hitSolidBounds = solidBounds;
      }
    }

    // 2. Check WeaponCrates before wallT (only if projectile damages crates)
    let hitCrate: WeaponCrate | null = null;
    let crateT: number | null = wallT;
    if (proj.crateDamage > 0) {
      for (const crate of state.crates) {
        if (crate.destroyed) {
          continue;
        }
        const t = segmentIntersectsAABB(p0, p1, crate.getBounds());
        if (t !== null && (crateT === null || t < crateT)) {
          crateT = t;
          hitCrate = crate;
        }
      }
    }

    // 3. Earliest opponent fighter intersection
    let hitFighter: Fighter | null = null;
    let fighterT: number | null = crateT;
    for (const fighter of state.fighters) {
      if (!fighter.isAlive || fighter.id === proj.ownerFighterId) {
        continue;
      }
      const t = segmentIntersectsAABB(p0, p1, fighter.getBounds(state.tuning));
      if (t !== null && (fighterT === null || t < fighterT)) {
        fighterT = t;
        hitFighter = fighter;
      }
    }

    if (hitFighter && fighterT !== null) {
      if (proj.explosionRadiusPx > 0) {
        const hitPos = p0.add(p1.sub(p0).scale(fighterT));
        triggerExplosionAt(state, hitPos, proj.explosionRadiusPx, proj.ownerFighterId, proj.id);
        proj.alive = false;
        state.projectiles.splice(i, 1);
        continue;
      }

      // Non-lethal Net / Web Gun projectile traps & immobilizes the target!
      if (proj.netTrapTicks > 0) {
        const hitSign = Math.sign(proj.velocity.x) || 1;
        hitFighter.isFeigningDeath = false;
        hitFighter.trapInNet(proj.netTrapTicks, new Vector2(hitSign * 95, -85));
        if (hitFighter.heldWeaponId) {
          dropHeldItem(state, hitFighter, new Vector2(hitSign * 110, -210));
        }
        state.eventBus.publish({
          type: 'FIGHTER_NETTED',
          fighterId: hitFighter.id,
          attackerFighterId: proj.ownerFighterId,
          durationTicks: proj.netTrapTicks,
          x: hitFighter.position.x,
          y: hitFighter.position.y - 18,
        });
        proj.alive = false;
        state.projectiles.splice(i, 1);
        continue;
      }

      const knockback = proj.velocity.scale(0.18).withY(-95);
      applyDamageOutcome(
        state,
        hitFighter,
        knockback,
        proj.burstId,
        'bullet',
        proj.ownerFighterId,
        'projectile',
      );
      proj.alive = false;
      state.projectiles.splice(i, 1);
      continue;
    }

    if (hitCrate && crateT !== null) {
      if (proj.explosionRadiusPx > 0) {
        const hitPos = p0.add(p1.sub(p0).scale(crateT));
        triggerExplosionAt(state, hitPos, proj.explosionRadiusPx, proj.ownerFighterId, proj.id);
      } else {
        damageCrate(state, hitCrate, proj.crateDamage, Math.sign(proj.velocity.x) || 1);
      }
      proj.alive = false;
      state.projectiles.splice(i, 1);
      continue;
    }

    if (wallT !== null && hitSolidBounds !== null) {
      const hitPos = p0.add(p1.sub(p0).scale(wallT));
      if (proj.explosionRadiusPx > 0) {
        triggerExplosionAt(state, hitPos, proj.explosionRadiusPx, proj.ownerFighterId, proj.id);
        proj.alive = false;
        state.projectiles.splice(i, 1);
        continue;
      }

      if (proj.bouncesRemaining > 0) {
        const distLeft = Math.abs(hitPos.x - hitSolidBounds.x);
        const distRight = Math.abs(hitPos.x - (hitSolidBounds.x + hitSolidBounds.width));
        const distTop = Math.abs(hitPos.y - hitSolidBounds.y);
        const distBottom = Math.abs(hitPos.y - (hitSolidBounds.y + hitSolidBounds.height));
        const minX = Math.min(distLeft, distRight);
        const minY = Math.min(distTop, distBottom);

        const nextVx = minX <= minY + 0.5 ? -proj.velocity.x : proj.velocity.x;
        const nextVy = minY <= minX + 0.5 ? -proj.velocity.y : proj.velocity.y;
        const reflectedVel = new Vector2(nextVx, nextVy);
        const speed = reflectedVel.length();
        const stepOut = speed > 1 ? reflectedVel.scale(1.6 / speed) : Vector2.ZERO;

        proj.previousPosition = p0;
        proj.velocity = reflectedVel;
        proj.position = hitPos.add(stepOut);
        proj.bouncesRemaining--;
        proj.remainingTicks--;

        state.eventBus.publish({
          type: 'PROJECTILE_RICOCHETED',
          x: hitPos.x,
          y: hitPos.y,
        });

        if (proj.remainingTicks <= 0) {
          proj.alive = false;
          state.projectiles.splice(i, 1);
        }
        continue;
      }

      state.eventBus.publish({
        type: 'PROJECTILE_IMPACTED_WALL',
        x: hitPos.x,
        y: hitPos.y,
      });
      proj.alive = false;
      state.projectiles.splice(i, 1);
      continue;
    }

    proj.previousPosition = p0;
    proj.position = p1;
    proj.remainingTicks--;

    if (proj.remainingTicks <= 0) {
      if (proj.explosionRadiusPx > 0) {
        triggerExplosionAt(state, p1, proj.explosionRadiusPx, proj.ownerFighterId, proj.id);
      }
      proj.alive = false;
      state.projectiles.splice(i, 1);
      continue;
    }

    if (
      p1.x < -64 ||
      p1.x > state.currentMap.width + 64 ||
      p1.y < -160 ||
      p1.y > state.currentMap.killY + 64
    ) {
      proj.alive = false;
      state.projectiles.splice(i, 1);
    }
  }
}
