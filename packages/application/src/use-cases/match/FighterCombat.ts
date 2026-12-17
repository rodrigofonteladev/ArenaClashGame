import {
  aabbIntersects,
  ArenaItem,
  Fighter,
  isWeaponKind,
  MAX_JETPACK_FUEL_TICKS,
  Projectile,
  rollSpecialChestItem,
  segmentIntersectsAABB,
  SpecialChest,
  Vector2,
  WEAPON_SPECS,
} from '@arena/domain';
import { PlayerInputFrame } from '../../dto/PlayerInputFrame';
import type { ArenaMatchState } from './ArenaMatchState';
import { damageCrate, spawnItem } from './ArenaSpawners';
import {
  getHeldCapturedFighter,
  getHeldItem,
  releaseAnyCarriedCaptive,
  throwHeldCapturedFighter,
  throwHeldItem,
  tryGrabNearestCapturableFighter,
  tryPickupNearestItem,
} from './FighterInventory';

export function stepFighterCombatActions(
  state: ArenaMatchState,
  fighter: Fighter,
  input: PlayerInputFrame,
): void {
  // Netted, carried, stunned, or feigning-death fighters cannot shoot, punch, or pick up anything!
  if (
    fighter.isNetted ||
    fighter.isBeingCarried ||
    fighter.stunTicks > 0 ||
    fighter.isFeigningDeath
  ) {
    fighter.aimPitch = 'forward';
    if (fighter.heldCapturedFighterId) {
      releaseAnyCarriedCaptive(state, fighter, new Vector2(0, -140));
    }
    return;
  }

  if (
    input.crouch &&
    !fighter.isSliding &&
    (!fighter.isGrounded || Math.abs(fighter.velocity.x) < 75)
  ) {
    fighter.aimPitch = 'down';
  } else if (input.up) {
    fighter.aimPitch = 'up';
  } else {
    fighter.aimPitch = 'forward';
  }

  const heldCaptive = getHeldCapturedFighter(state, fighter);
  if (heldCaptive) {
    // Carrying a netted opponent! Pressing Pickup/Throw (E) OR Shoot (F) hurls them!
    if (input.pickupThrowJustPressed || input.shootJustPressed) {
      const gentleDrop =
        input.pickupThrowJustPressed && input.crouch && fighter.isGrounded && !fighter.isSliding;
      throwHeldCapturedFighter(state, fighter, heldCaptive, gentleDrop);
    }
    return;
  }

  // 1. Pickup or Throw button (E / .)
  if (input.pickupThrowJustPressed) {
    const held = getHeldItem(state, fighter);
    if (held) {
      if (!tryOpenNearestSpecialChest(state, fighter)) {
        throwHeldItem(
          state,
          fighter,
          held,
          input.crouch && fighter.isGrounded && !fighter.isSliding,
        );
      }
    } else {
      // Prioritize grabbing a nearby netted rival or dead corpse, then Special Chests, then loose items!
      if (!tryGrabNearestCapturableFighter(state, fighter)) {
        if (!tryOpenNearestSpecialChest(state, fighter)) {
          tryPickupNearestItem(state, fighter);
        }
      }
    }
  }

  const held = getHeldItem(state, fighter);

  // 2. Basic Melee Punch (breaks WeaponCrates & opens SpecialChests; never damages Fighters!)
  if (input.meleeJustPressed || (input.shootJustPressed && !held)) {
    tryPerformMeleePunch(state, fighter);
    return;
  }

  if (!held) {
    return;
  }

  // 3. Shoot / Use held item (semi-auto on shootJustPressed, or full-auto when shootHeld!)
  const isAutoWeapon = isWeaponKind(held.kind) && WEAPON_SPECS[held.kind].automatic;
  const triggerPulled = input.shootJustPressed || (isAutoWeapon && Boolean(input.shootHeld));

  if (triggerPulled) {
    if (held.kind === 'helmet') {
      if (!fighter.hasHelmet) {
        fighter.hasHelmet = true;
        held.consumed = true;
        held.carrierFighterId = null;
        fighter.heldWeaponId = null;
      }
      return;
    }
    if (held.kind === 'chestplate') {
      if (!fighter.hasChestplate) {
        fighter.hasChestplate = true;
        held.consumed = true;
        held.carrierFighterId = null;
        fighter.heldWeaponId = null;
      }
      return;
    }
    if (held.kind === 'jetpack') {
      fighter.hasJetpack = true;
      fighter.jetpackFuelTicks = MAX_JETPACK_FUEL_TICKS;
      held.consumed = true;
      held.carrierFighterId = null;
      fighter.heldWeaponId = null;
      return;
    }

    if (held.kind === 'grenade') {
      if (!input.shootJustPressed) {
        return;
      }
      if (!held.pinPulled) {
        held.pinPulled = true;
        held.fuseTicksRemaining = WEAPON_SPECS.grenade.fuseTicks;
        held.thrownByFighterId = fighter.id;
        state.eventBus.publish({
          type: 'GRENADE_PIN_PULLED',
          fighterId: fighter.id,
          itemId: held.id,
          x: fighter.position.x,
          y: fighter.position.y - 18,
        });
      } else {
        throwHeldItem(state, fighter, held, false);
      }
      return;
    }

    fireHeldWeapon(state, fighter, held);
  }
}

function tryPerformMeleePunch(state: ArenaMatchState, fighter: Fighter): void {
  if (fighter.meleeCooldownTicks > 0) {
    return;
  }
  fighter.meleeCooldownTicks = 13;
  fighter.meleeAnimTicks = 12;
  const dirSign = fighter.facing === 'right' ? 1 : -1;

  state.eventBus.publish({
    type: 'FIGHTER_MELEE_SWUNG',
    fighterId: fighter.id,
    x: fighter.position.x + dirSign * 14,
    y: fighter.position.y - 18,
    dirX: dirSign,
  });

  const meleeBox = fighter.getMeleeHitbox();
  for (const crate of state.crates) {
    if (crate.destroyed) {
      continue;
    }
    if (aabbIntersects(meleeBox, crate.getBounds())) {
      damageCrate(state, crate, 1, dirSign);
    }
  }

  for (const chest of state.specialChests) {
    if (!chest.isReady) {
      continue;
    }
    if (aabbIntersects(meleeBox, chest.getBounds())) {
      openSpecialChest(state, chest, fighter);
    }
  }
}

function tryOpenNearestSpecialChest(state: ArenaMatchState, fighter: Fighter): boolean {
  let bestChest: SpecialChest | null = null;
  let bestDist = 44;
  for (const chest of state.specialChests) {
    if (!chest.isReady) {
      continue;
    }
    const dist = chest.position.sub(fighter.position).length();
    if (dist <= bestDist) {
      bestDist = dist;
      bestChest = chest;
    }
  }
  if (!bestChest) {
    return false;
  }
  return openSpecialChest(state, bestChest, fighter);
}

function openSpecialChest(state: ArenaMatchState, chest: SpecialChest, opener: Fighter): boolean {
  if (!chest.tryOpen()) {
    return false;
  }
  const grantedKind = rollSpecialChestItem(state.rng);
  const popVx = (state.rng.nextFloat() - 0.5) * 60;
  spawnItem(
    state,
    grantedKind,
    new Vector2(chest.position.x, chest.position.y - 10),
    null,
    new Vector2(popVx, -235),
  );
  state.eventBus.publish({
    type: 'SPECIAL_CHEST_OPENED',
    chestId: chest.id,
    fighterId: opener.id,
    grantedKind,
    x: chest.position.x,
    y: chest.position.y - 16,
  });
  return true;
}

function fireHeldWeapon(state: ArenaMatchState, fighter: Fighter, item: ArenaItem): void {
  if (!isWeaponKind(item.kind)) {
    return;
  }
  if (item.cooldownTicksRemaining > 0) {
    return;
  }
  if (item.ammo <= 0) {
    state.eventBus.publish({
      type: 'WEAPON_DRY_CLICK',
      fighterId: fighter.id,
      x: fighter.position.x,
      y: fighter.position.y - 18,
    });
    item.cooldownTicksRemaining = 8;
    return;
  }

  const spec = WEAPON_SPECS[item.kind];
  item.ammo -= 1;
  item.cooldownTicksRemaining = spec.cooldownTicks;

  let dirX = fighter.facing === 'right' ? 1 : -1;
  let dirY = 0;
  if (fighter.aimPitch === 'up') {
    dirX = 0;
    dirY = -1;
  } else if (fighter.aimPitch === 'down') {
    dirX = 0;
    dirY = 1;
  }

  const shoulderY = fighter.position.y - (fighter.isSliding ? 9 : fighter.isCrouching ? 12 : 19);
  const muzzleX = fighter.position.x + dirX * spec.barrelLengthPx;
  const muzzleY =
    dirY > 0
      ? Math.min(fighter.position.y - 2, shoulderY + dirY * spec.barrelLengthPx)
      : shoulderY + dirY * spec.barrelLengthPx;
  const baseAngle = Math.atan2(dirY, dirX);
  const burstId = `burst-${state.nextEntitySeq++}`;

  for (let i = 0; i < spec.pelletsPerShot; i++) {
    const jitter = spec.spreadRadians > 0 ? (state.rng.nextFloat() - 0.5) * spec.spreadRadians : 0;
    const angle = baseAngle + jitter;
    const vx = Math.cos(angle) * spec.projectileSpeedPxPerSec;
    const vy =
      Math.sin(angle) * spec.projectileSpeedPxPerSec +
      (spec.projectileGravityPxPerSec2 > 0 && dirY === 0 ? -95 : 0);

    state.projectiles.push(
      new Projectile({
        id: `proj-${state.nextEntitySeq++}`,
        burstId,
        ownerFighterId: fighter.id,
        weaponKind: spec.kind,
        style: spec.projectileStyle,
        position: new Vector2(muzzleX, muzzleY),
        velocity: new Vector2(vx, vy),
        gravityPxPerSec2: spec.projectileGravityPxPerSec2,
        crateDamage: spec.crateDamage,
        netTrapTicks: spec.netTrapTicks,
        explosionRadiusPx: spec.explosionRadiusPx,
        bouncesRemaining: spec.maxBounces,
        remainingTicks: spec.projectileLifetimeTicks,
      }),
    );
  }

  // Physical recoil & Ground-Shooting Propulsion Boost!
  if (spec.recoilImpulsePxPerSec > 0) {
    const nearGroundBlast =
      dirY > 0 && (fighter.isGrounded || hasSurfaceDirectlyBelow(state, fighter, 56));
    const boostFactor = nearGroundBlast ? spec.groundBoostMultiplier : 1.0;

    const recoilX = -dirX * spec.recoilImpulsePxPerSec;
    const recoilY = -dirY * spec.recoilImpulsePxPerSec * boostFactor;

    const baseVy =
      dirY > 0
        ? nearGroundBlast
          ? Math.min(fighter.velocity.y, 0)
          : Math.min(fighter.velocity.y, 80)
        : fighter.velocity.y;

    fighter.velocity = new Vector2(fighter.velocity.x + recoilX, baseVy + recoilY);

    if (recoilY < 0) {
      fighter.isGrounded = false;
      fighter.isCrouching = false;
      fighter.isSliding = false;
      if (nearGroundBlast && Math.abs(recoilY) >= 240) {
        state.eventBus.publish({
          type: 'FIGHTER_GROUND_BOOSTED',
          fighterId: fighter.id,
          x: fighter.position.x,
          y: fighter.position.y,
        });
      }
    }
  }

  state.eventBus.publish({
    type: 'WEAPON_FIRED',
    fighterId: fighter.id,
    weaponKind: spec.kind,
    muzzleX,
    muzzleY,
    dirX,
    dirY,
  });
}

function hasSurfaceDirectlyBelow(
  state: ArenaMatchState,
  fighter: Fighter,
  maxDistPx: number,
): boolean {
  const p0 = new Vector2(fighter.position.x, fighter.position.y - 2);
  const p1 = new Vector2(fighter.position.x, fighter.position.y + maxDistPx);
  for (const plat of state.currentMap.platforms) {
    if (segmentIntersectsAABB(p0, p1, plat.bounds) !== null) {
      return true;
    }
  }
  for (const mb of state.mysteryBlocks) {
    if (segmentIntersectsAABB(p0, p1, mb.bounds) !== null) {
      return true;
    }
  }
  return false;
}
