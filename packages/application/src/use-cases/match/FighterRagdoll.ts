import { aabbFromBottomCenter, aabbIntersects, Fighter, Vector2 } from '@arena/domain';
import { applyDamageOutcome } from './ArenaDamage';
import { getAllSolidBounds } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { moveTowards } from './moveTowards';

/**
 * Simulates knocked-out corpse gravity, carrying overhead, throwing, lethal impact damage
 * against enemy fighters, wall bounce, and floor slide!
 */
export function stepCorpseRagdollPhysics(
  state: ArenaMatchState,
  corpse: Fighter,
  dt: number,
): void {
  const t = state.tuning;
  if (corpse.thrownFighterGraceTicks > 0) {
    corpse.thrownFighterGraceTicks--;
  }

  if (corpse.isBeingCarried) {
    const carrier = state.fighters.find((c) => c.id === corpse.carriedByFighterId);
    if (
      !carrier ||
      !carrier.isAlive ||
      carrier.isNetted ||
      carrier.heldCapturedFighterId !== corpse.id
    ) {
      corpse.carriedByFighterId = null;
      if (carrier && carrier.heldCapturedFighterId === corpse.id) {
        carrier.heldCapturedFighterId = null;
      }
    } else {
      const dirSign = carrier.facing === 'right' ? 1 : -1;
      corpse.position = new Vector2(
        carrier.position.x + dirSign * 6,
        carrier.position.y - (carrier.isCrouching ? 22 : 30),
      );
      corpse.velocity = Vector2.ZERO;
      corpse.isGrounded = false;
      corpse.facing = carrier.facing;
      return;
    }
  }

  const width = 30;
  const height = 14;
  const halfW = width / 2;

  let vx = corpse.isGrounded ? moveTowards(corpse.velocity.x, 0, 1550 * dt) : corpse.velocity.x;
  let vy = Math.min(corpse.velocity.y + t.gravityPxPerSec2 * dt, t.maxFallSpeedPxPerSec);

  let nextX = corpse.position.x + vx * dt;
  if (nextX < halfW) {
    nextX = halfW;
    vx = -vx * 0.35;
  } else if (nextX > state.currentMap.width - halfW) {
    nextX = state.currentMap.width - halfW;
    vx = -vx * 0.35;
  }

  const boxX = aabbFromBottomCenter(new Vector2(nextX, corpse.position.y), width, height);
  for (const solidBounds of getAllSolidBounds(state)) {
    if (aabbIntersects(boxX, solidBounds)) {
      nextX = vx > 0 ? solidBounds.x - halfW : solidBounds.x + solidBounds.width + halfW;
      vx = -vx * 0.35;
      break;
    }
  }

  const prevBottom = corpse.position.y;
  let nextY = corpse.position.y + vy * dt;
  let grounded = false;
  const boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);

  for (const plat of state.currentMap.platforms) {
    if (!aabbIntersects(boxY, plat.bounds)) {
      continue;
    }
    if (vy >= 0 && prevBottom <= plat.bounds.y + 8) {
      nextY = plat.bounds.y;
      vy = vy > 180 ? -vy * 0.25 : 0;
      grounded = vy === 0;
    } else if (plat.kind === 'solid' && vy < 0) {
      nextY = plat.bounds.y + plat.bounds.height + height;
      vy = 0;
    }
  }

  for (const mb of state.mysteryBlocks) {
    if (aabbIntersects(boxY, mb.bounds) && vy >= 0 && prevBottom <= mb.bounds.y + 8) {
      nextY = mb.bounds.y;
      vy = 0;
      grounded = true;
    }
  }

  corpse.position = new Vector2(nextX, nextY);
  corpse.velocity = new Vector2(vx, vy);
  corpse.isGrounded = grounded;

  if (grounded && Math.abs(vx) < 25) {
    corpse.thrownByFighterId = null;
  }

  // Hurled dead corpse slamming into another alive fighter deals real impact damage!
  if (corpse.isDangerousHurledCorpse()) {
    const corpseBounds = corpse.getBounds(t);
    for (const other of state.fighters) {
      if (!other.isAlive || other.id === corpse.id || other.isBeingCarried) {
        continue;
      }
      if (other.id === corpse.thrownByFighterId && corpse.thrownFighterGraceTicks > 0) {
        continue;
      }
      if (aabbIntersects(corpseBounds, other.getBounds(t))) {
        const hitSign = Math.sign(corpse.velocity.x) || 1;
        const attackerId = corpse.thrownByFighterId;
        const knockback = new Vector2(hitSign * 270, -170);
        applyDamageOutcome(state, other, knockback, null, 'impact', attackerId, 'hit');
        corpse.velocity = new Vector2(-corpse.velocity.x * 0.35, -135);
        corpse.isGrounded = false;
        corpse.thrownByFighterId = null;
        break;
      }
    }
  }

  if (corpse.position.y > state.currentMap.killY) {
    corpse.corpseHiddenInAbyss = true;
  }
}
