import {
  AABB,
  aabbFromBottomCenter,
  aabbIntersects,
  FacingDirection,
  Fighter,
  rollWeightedRandomItem,
  Vector2,
} from '@arena/domain';
import type { PlayerInputFrame } from '../../dto/PlayerInputFrame';
import { getAllSolidBounds } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { spawnItem } from './ArenaSpawners';

/** Moves the fighter along both axes and resolves contacts with the arena. */
export function integrateFighterPosition(
  state: ArenaMatchState,
  fighter: Fighter,
  input: PlayerInputFrame,
  dt: number,
  nextVy: number,
  moveDisabled: boolean,
): boolean {
  const t = state.tuning;
  const height = fighter.isLyingMotionless
    ? 14
    : fighter.isSliding
      ? t.slidingHeight
      : fighter.isCrouching || fighter.isNetted
        ? t.crouchingHeight
        : t.standingHeight;
  const width = fighter.isLyingMotionless ? 30 : t.standingWidth;
  const halfW = width / 2;

  // Integrate X & detect Wall-Slide contact against vertical solid structures
  let nextX = fighter.position.x + fighter.velocity.x * dt;
  let pushedWallSide: FacingDirection | null = null;

  if (nextX < halfW) {
    nextX = halfW;
    fighter.velocity = fighter.velocity.withX(0);
  } else if (nextX > state.currentMap.width - halfW) {
    nextX = state.currentMap.width - halfW;
    fighter.velocity = fighter.velocity.withX(0);
  }

  let boxX = aabbFromBottomCenter(new Vector2(nextX, fighter.position.y), width, height);
  for (const solidBounds of getAllSolidBounds(state)) {
    if (aabbIntersects(boxX, solidBounds)) {
      if (fighter.velocity.x > 0) {
        nextX = solidBounds.x - halfW;
        pushedWallSide = 'right';
      } else if (fighter.velocity.x < 0) {
        nextX = solidBounds.x + solidBounds.width + halfW;
        pushedWallSide = 'left';
      }
      fighter.velocity = fighter.velocity.withX(0);
      boxX = aabbFromBottomCenter(new Vector2(nextX, fighter.position.y), width, height);
    }
  }

  // Also maintain wall contact when airborne and pressing directly into an adjacent solid wall (vx already 0)
  if (!pushedWallSide && !fighter.isGrounded && !moveDisabled) {
    if (
      input.left &&
      touchesAdjacentWall(state, nextX, fighter.position.y, width, height, 'left')
    ) {
      pushedWallSide = 'left';
    } else if (
      input.right &&
      touchesAdjacentWall(state, nextX, fighter.position.y, width, height, 'right')
    ) {
      pushedWallSide = 'right';
    }
  }

  // Apply Wall-Slide friction & outward shooting orientation!
  if (
    !fighter.isGrounded &&
    !moveDisabled &&
    pushedWallSide !== null &&
    ((pushedWallSide === 'left' && input.left) || (pushedWallSide === 'right' && input.right))
  ) {
    fighter.wallSlideSide = pushedWallSide;
    // Face OUTWARD away from the structure so you can slide down AND shoot into the arena!
    fighter.facing = pushedWallSide === 'left' ? 'right' : 'left';
    if (nextVy > t.maxWallSlideFallSpeedPxPerSec) {
      nextVy = t.maxWallSlideFallSpeedPxPerSec;
    }
  } else {
    fighter.wallSlideSide = null;
  }

  fighter.velocity = fighter.velocity.withY(nextVy);

  // Integrate Y and resolve solid floors/ceilings, one-way catwalks, and '?' MysteryBlocks
  const prevBottom = fighter.position.y;
  const prevTop = fighter.position.y - height;
  let nextY = fighter.position.y + fighter.velocity.y * dt;
  let groundedNow = false;

  let boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);
  for (const platform of state.currentMap.platforms) {
    if (!aabbIntersects(boxY, platform.bounds)) {
      continue;
    }

    const platTop = platform.bounds.y;
    const platBottom = platform.bounds.y + platform.bounds.height;

    if (platform.kind === 'oneWay') {
      if (fighter.velocity.y >= 0 && fighter.dropThroughTicks === 0 && prevBottom <= platTop + 5) {
        nextY = platTop;
        fighter.velocity = fighter.velocity.withY(0);
        groundedNow = true;
        boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);
      }
      continue;
    }

    if (fighter.velocity.y >= 0 && prevBottom <= platTop + 7) {
      nextY = platTop;
      fighter.velocity = fighter.velocity.withY(0);
      groundedNow = true;
    } else if (fighter.velocity.y < 0 && prevTop >= platBottom - 7) {
      nextY = platBottom + height;
      fighter.velocity = fighter.velocity.withY(0);
    }
    boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);
  }

  for (const block of state.mysteryBlocks) {
    if (!aabbIntersects(boxY, block.bounds)) {
      continue;
    }
    const bTop = block.bounds.y;
    const bBottom = block.bounds.y + block.bounds.height;

    if (fighter.velocity.y >= 0 && prevBottom <= bTop + 7) {
      nextY = bTop;
      fighter.velocity = fighter.velocity.withY(0);
      groundedNow = true;
      boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);
    } else if (fighter.velocity.y < 0 && prevTop >= bBottom - 11) {
      nextY = bBottom + height;
      fighter.velocity = fighter.velocity.withY(45);
      boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), width, height);

      const granted = block.tryStrikeFromBelow();
      if (granted) {
        const itemKind = rollWeightedRandomItem(state.rng, true);
        const topPos = block.getTopSpawnPosition();
        const hopVx = (state.rng.nextInt(0, 2) === 0 ? -1 : 1) * 75;
        spawnItem(state, itemKind, topPos, null, new Vector2(hopVx, -255));
        state.eventBus.publish({
          type: 'MYSTERY_BLOCK_STRUCK',
          blockId: block.id,
          fighterId: fighter.id,
          grantedWeapon: itemKind,
          x: topPos.x,
          y: topPos.y,
        });
      } else {
        state.eventBus.publish({
          type: 'MYSTERY_BLOCK_STRUCK',
          blockId: block.id,
          fighterId: fighter.id,
          grantedWeapon: null,
          x: block.bounds.x + block.bounds.width / 2,
          y: block.bounds.y,
        });
      }
    }
  }

  fighter.position = new Vector2(nextX, nextY);
  fighter.isGrounded = groundedNow;
  if (groundedNow) {
    fighter.wallSlideSide = null;
  }
  return groundedNow;
}

function touchesAdjacentWall(
  state: ArenaMatchState,
  x: number,
  y: number,
  width: number,
  height: number,
  side: FacingDirection,
): boolean {
  const probe: AABB = {
    x: side === 'left' ? x - width / 2 - 2 : x + width / 2,
    y: y - height + 4,
    width: 2,
    height: Math.max(8, height - 8),
  };
  for (const solidBounds of getAllSolidBounds(state)) {
    if (solidBounds.height >= 24 && aabbIntersects(probe, solidBounds)) {
      return true;
    }
  }
  return false;
}

export function isStandingOnOneWayOnly(state: ArenaMatchState, fighter: Fighter): boolean {
  const probe: AABB = {
    x: fighter.position.x - state.tuning.standingWidth / 2,
    y: fighter.position.y - 1,
    width: state.tuning.standingWidth,
    height: 3,
  };
  let touchingOneWay = false;
  for (const bounds of getAllSolidBounds(state)) {
    if (aabbIntersects(probe, bounds) && Math.abs(bounds.y - fighter.position.y) <= 2) {
      return false;
    }
  }
  for (const platform of state.currentMap.platforms) {
    if (
      platform.kind === 'oneWay' &&
      aabbIntersects(probe, platform.bounds) &&
      Math.abs(platform.bounds.y - fighter.position.y) <= 2
    ) {
      touchingOneWay = true;
    }
  }
  return touchingOneWay;
}
