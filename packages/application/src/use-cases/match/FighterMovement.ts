import {
  aabbFromBottomCenter,
  aabbIntersects,
  Fighter,
  MAX_JETPACK_FUEL_TICKS,
  Vector2,
} from '@arena/domain';
import { PlayerInputFrame } from '../../dto/PlayerInputFrame';
import { getSpawnForSlot, intersectsAnySolid } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { integrateFighterPosition, isStandingOnOneWayOnly } from './FighterCollision';
import { dropHeldItem, releaseAnyCarriedCaptive } from './FighterInventory';
import { moveTowards } from './moveTowards';

export function stepFighterPhysics(
  state: ArenaMatchState,
  fighter: Fighter,
  input: PlayerInputFrame,
  dt: number,
): void {
  const t = state.tuning;
  const wasGrounded = fighter.isGrounded;

  if (fighter.dropThroughTicks > 0) {
    fighter.dropThroughTicks--;
  }
  if (fighter.tauntTicks > 0) {
    fighter.tauntTicks--;
  }
  if (fighter.stunTicks > 0) {
    fighter.stunTicks--;
  }
  if (fighter.meleeCooldownTicks > 0) {
    fighter.meleeCooldownTicks--;
  }
  if (fighter.meleeAnimTicks > 0) {
    fighter.meleeAnimTicks--;
  }
  if (fighter.thrownFighterGraceTicks > 0) {
    fighter.thrownFighterGraceTicks--;
  }

  // While hoisted by another player, stay locked overhead and struggle with Jump!
  if (fighter.isBeingCarried) {
    const carrier = state.fighters.find((c) => c.id === fighter.carriedByFighterId);
    if (
      !carrier ||
      !carrier.isAlive ||
      carrier.isNetted ||
      carrier.heldCapturedFighterId !== fighter.id
    ) {
      fighter.carriedByFighterId = null;
      if (carrier && carrier.heldCapturedFighterId === fighter.id) {
        carrier.heldCapturedFighterId = null;
      }
    } else {
      if (fighter.nettedTicks > 0) {
        fighter.nettedTicks--;
        if (input.jumpJustPressed) {
          fighter.nettedTicks = Math.max(0, fighter.nettedTicks - 12);
        }
      }
      if (fighter.nettedTicks <= 0) {
        // Broke free from the carrier's grip!
        const escapeSign = carrier.facing === 'right' ? -1 : 1;
        carrier.heldCapturedFighterId = null;
        fighter.carriedByFighterId = null;
        fighter.velocity = new Vector2(escapeSign * 170, -330);
        fighter.isGrounded = false;
      } else {
        const dirSign = carrier.facing === 'right' ? 1 : -1;
        fighter.position = new Vector2(
          carrier.position.x + dirSign * 6,
          carrier.position.y - (carrier.isCrouching ? 22 : 30),
        );
        fighter.velocity = Vector2.ZERO;
        fighter.isGrounded = false;
        fighter.facing = carrier.facing;
        return;
      }
    }
  }

  // Net immobilization timer + struggle wiggle when mashing Jump!
  if (fighter.nettedTicks > 0) {
    fighter.nettedTicks--;
    if (input.jumpJustPressed && fighter.isGrounded) {
      fighter.nettedTicks = Math.max(0, fighter.nettedTicks - 10);
      fighter.velocity = fighter.velocity.withY(-95);
      fighter.isGrounded = false;
    }
  }

  if (fighter.isGrounded) {
    fighter.coyoteTicksRemaining = t.coyoteTicks;
    fighter.wallSlideSide = null;
  } else if (fighter.coyoteTicksRemaining > 0) {
    fighter.coyoteTicksRemaining--;
  }

  // Toggle Feign Death / Ragdoll Flop (or spring back up when pressing Jump while feigning!)
  if (!fighter.isNetted && !fighter.isBeingCarried && fighter.stunTicks === 0) {
    if (input.feignDeathJustPressed) {
      if (!fighter.isFeigningDeath) {
        const dirSign = fighter.facing === 'right' ? 1 : -1;
        releaseAnyCarriedCaptive(state, fighter, new Vector2(dirSign * 120, -150));
        fighter.isFeigningDeath = true;
        fighter.isSliding = false;
        fighter.isCrouching = false;
        fighter.wallSlideSide = null;
        fighter.velocity = new Vector2(
          fighter.velocity.x * 0.8 + dirSign * 65,
          fighter.isGrounded ? -115 : fighter.velocity.y,
        );
        fighter.isGrounded = false;
        state.eventBus.publish({
          type: 'FIGHTER_FEIGN_TOGGLED',
          fighterId: fighter.id,
          feigning: true,
          x: fighter.position.x,
          y: fighter.position.y,
        });
      } else {
        const standTest = aabbFromBottomCenter(fighter.position, t.standingWidth, t.standingHeight);
        if (!intersectsAnySolid(state, standTest)) {
          fighter.isFeigningDeath = false;
          if (fighter.isGrounded) {
            fighter.velocity = fighter.velocity.withY(-145);
            fighter.isGrounded = false;
          }
          state.eventBus.publish({
            type: 'FIGHTER_FEIGN_TOGGLED',
            fighterId: fighter.id,
            feigning: false,
            x: fighter.position.x,
            y: fighter.position.y,
          });
        }
      }
    } else if (fighter.isFeigningDeath && input.jumpJustPressed) {
      const standTest = aabbFromBottomCenter(fighter.position, t.standingWidth, t.standingHeight);
      if (!intersectsAnySolid(state, standTest)) {
        fighter.isFeigningDeath = false;
        state.eventBus.publish({
          type: 'FIGHTER_FEIGN_TOGGLED',
          fighterId: fighter.id,
          feigning: false,
          x: fighter.position.x,
          y: fighter.position.y,
        });
      }
    }
  }

  if (input.jumpJustPressed && !fighter.isNetted && !fighter.isFeigningDeath) {
    fighter.jumpBufferTicksRemaining = t.jumpBufferTicks;
  } else if (fighter.jumpBufferTicksRemaining > 0) {
    fighter.jumpBufferTicksRemaining--;
  }

  if (input.tauntJustPressed && !fighter.isFeigningDeath) {
    fighter.tauntTicks = 18;
    state.eventBus.publish({
      type: 'FIGHTER_TAUNTED',
      fighterId: fighter.id,
      species: fighter.species,
      x: fighter.position.x,
      y: fighter.position.y,
    });
  }

  // High-Speed Ground Slide & Crouch Management
  if (!fighter.isNetted && !fighter.isFeigningDeath && input.crouch && fighter.isGrounded) {
    if (
      !fighter.isSliding &&
      !fighter.isCrouching &&
      Math.abs(fighter.velocity.x) >= t.slideMinTriggerSpeedPxPerSec
    ) {
      fighter.isSliding = true;
      fighter.isCrouching = true;
      const boosted = Math.max(-430, Math.min(430, fighter.velocity.x * t.slideBoostMultiplier));
      fighter.velocity = fighter.velocity.withX(boosted);
      state.eventBus.publish({
        type: 'FIGHTER_SLIDE_STARTED',
        fighterId: fighter.id,
        x: fighter.position.x,
        y: fighter.position.y,
      });
    } else {
      fighter.isCrouching = true;
    }
  } else {
    if (fighter.isSliding && (!fighter.isGrounded || !input.crouch)) {
      fighter.isSliding = false;
    }
    if (fighter.isCrouching && !fighter.isSliding) {
      const standTest = aabbFromBottomCenter(fighter.position, t.standingWidth, t.standingHeight);
      if (!intersectsAnySolid(state, standTest)) {
        fighter.isCrouching = false;
      }
    }
  }

  if (fighter.isSliding && Math.abs(fighter.velocity.x) < 60) {
    fighter.isSliding = false;
  }

  // Horizontal movement & Slide glide
  const moveDisabled = fighter.stunTicks > 0 || fighter.isNetted || fighter.isFeigningDeath;
  const moveAxis = moveDisabled ? 0 : (input.right ? 1 : 0) - (input.left ? 1 : 0);

  if (fighter.isSliding) {
    const nextVx = moveTowards(fighter.velocity.x, 0, t.slideFrictionPxPerSec2 * dt);
    fighter.velocity = fighter.velocity.withX(nextVx);
  } else if (moveAxis !== 0) {
    if (!fighter.isWallSliding) {
      fighter.facing = moveAxis > 0 ? 'right' : 'left';
    }
    const maxSpeed = fighter.isCrouching ? t.moveSpeedPxPerSec * 0.45 : t.moveSpeedPxPerSec;
    const targetVx = moveAxis * maxSpeed;
    const accel = fighter.isGrounded ? t.groundAccelPxPerSec2 : t.airAccelPxPerSec2;
    const nextVx = moveTowards(fighter.velocity.x, targetVx, accel * dt);
    fighter.velocity = fighter.velocity.withX(nextVx);
  } else if (fighter.isGrounded) {
    const friction =
      fighter.isNetted || fighter.isFeigningDeath
        ? t.groundFrictionPxPerSec2 * 0.42
        : t.groundFrictionPxPerSec2;
    const nextVx = moveTowards(fighter.velocity.x, 0, friction * dt);
    fighter.velocity = fighter.velocity.withX(nextVx);
  }

  // Jump, Wall-Jump, Coyote Time, Jump Buffer & Drop-Through One-Way Platform
  if (
    !moveDisabled &&
    input.jumpJustPressed &&
    input.crouch &&
    !fighter.isSliding &&
    fighter.isGrounded &&
    isStandingOnOneWayOnly(state, fighter)
  ) {
    fighter.dropThroughTicks = 10;
    fighter.isGrounded = false;
    fighter.isCrouching = false;
    fighter.coyoteTicksRemaining = 0;
    fighter.jumpBufferTicksRemaining = 0;
    fighter.position = fighter.position.withY(fighter.position.y + 2);
  } else if (
    !moveDisabled &&
    fighter.jumpBufferTicksRemaining > 0 &&
    fighter.isWallSliding &&
    fighter.wallSlideSide !== null
  ) {
    // Snappy Wall-Jump away from the structure!
    const awaySign = fighter.wallSlideSide === 'left' ? 1 : -1;
    fighter.facing = awaySign > 0 ? 'right' : 'left';
    fighter.velocity = new Vector2(
      awaySign * t.wallJumpHorizontalPxPerSec,
      -t.wallJumpVerticalPxPerSec,
    );
    fighter.wallSlideSide = null;
    fighter.jumpBufferTicksRemaining = 0;
    fighter.coyoteTicksRemaining = 0;
    state.eventBus.publish({
      type: 'FIGHTER_JUMPED',
      fighterId: fighter.id,
      x: fighter.position.x,
      y: fighter.position.y,
    });
  } else if (
    !moveDisabled &&
    fighter.jumpBufferTicksRemaining > 0 &&
    (fighter.isGrounded || fighter.coyoteTicksRemaining > 0)
  ) {
    fighter.velocity = fighter.velocity.withY(-t.jumpImpulsePxPerSec);
    fighter.isGrounded = false;
    fighter.isCrouching = false;
    fighter.isSliding = false;
    fighter.coyoteTicksRemaining = 0;
    fighter.jumpBufferTicksRemaining = 0;
    state.eventBus.publish({
      type: 'FIGHTER_JUMPED',
      fighterId: fighter.id,
      x: fighter.position.x,
      y: fighter.position.y,
    });
  } else if (!input.jumpHeld && fighter.velocity.y < 0 && !fighter.isNetted) {
    fighter.isJetpacking = false;
    fighter.velocity = fighter.velocity.withY(fighter.velocity.y * t.jumpCutMultiplier);
  }

  // Jetpack flight thrust vs normal gravity
  let nextVy: number;
  if (fighter.isGrounded) {
    fighter.isJetpacking = false;
    if (fighter.hasJetpack && fighter.jetpackFuelTicks < MAX_JETPACK_FUEL_TICKS) {
      fighter.jetpackFuelTicks = Math.min(MAX_JETPACK_FUEL_TICKS, fighter.jetpackFuelTicks + 2);
    }
  }

  if (
    !fighter.isGrounded &&
    !moveDisabled &&
    fighter.hasJetpack &&
    fighter.jetpackFuelTicks > 0 &&
    input.jumpHeld &&
    (fighter.velocity.y > -240 || input.jumpJustPressed)
  ) {
    fighter.isJetpacking = true;
    fighter.wallSlideSide = null;
    fighter.jetpackFuelTicks = Math.max(0, fighter.jetpackFuelTicks - 1);
    nextVy = Math.max(-325, fighter.velocity.y - 1420 * dt);
  } else {
    fighter.isJetpacking = false;
    nextVy = Math.min(fighter.velocity.y + t.gravityPxPerSec2 * dt, t.maxFallSpeedPxPerSec);
  }

  const groundedNow = integrateFighterPosition(state, fighter, input, dt, nextVy, moveDisabled);

  // Bowling-ball collision when a hurled netted fighter slams into a standing third fighter!
  if (fighter.isDangerousHurledBody()) {
    const hurledBounds = fighter.getBounds(t);
    for (const other of state.fighters) {
      if (!other.isAlive || other.id === fighter.id || other.isBeingCarried) {
        continue;
      }
      if (other.id === fighter.thrownByFighterId && fighter.thrownFighterGraceTicks > 0) {
        continue;
      }
      if (aabbIntersects(hurledBounds, other.getBounds(t))) {
        const hitSign = Math.sign(fighter.velocity.x) || 1;
        other.velocity = other.velocity.add(new Vector2(hitSign * 280, -165));
        other.isGrounded = false;
        other.stunTicks = 18;
        if (other.heldWeaponId) {
          dropHeldItem(state, other, new Vector2(hitSign * 150, -240));
        }
        state.eventBus.publish({
          type: 'FIGHTER_DISARMED',
          fighterId: other.id,
          x: other.position.x,
          y: other.position.y - 18,
        });
        fighter.velocity = new Vector2(-fighter.velocity.x * 0.3, -120);
        break;
      }
    }
  }

  if (!wasGrounded && groundedNow) {
    state.eventBus.publish({
      type: 'FIGHTER_LANDED',
      fighterId: fighter.id,
      x: fighter.position.x,
      y: fighter.position.y,
    });
  }

  if (fighter.position.y > state.currentMap.killY) {
    dropHeldItem(state, fighter, Vector2.ZERO);
    releaseAnyCarriedCaptive(state, fighter, Vector2.ZERO);
    if (state.fighters.length === 1) {
      const spawn = getSpawnForSlot(state, fighter.slotIndex);
      fighter.respawnAt(spawn, 'right');
    } else {
      const throwerCredit = fighter.thrownByFighterId;
      if (fighter.eliminateByHazard()) {
        state.eventBus.publish({
          type: 'FIGHTER_ELIMINATED',
          fighterId: fighter.id,
          attackerFighterId: throwerCredit,
          reason: 'abyss',
        });
      }
    }
  }
}
