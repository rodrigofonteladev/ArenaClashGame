import { ArenaItem, Fighter, MAX_JETPACK_FUEL_TICKS, Vector2 } from '@arena/domain';
import type { ArenaMatchState } from './ArenaMatchState';
import { releaseSpawnerCooldown } from './ArenaSpawners';

export function getHeldItem(state: ArenaMatchState, fighter: Fighter): ArenaItem | null {
  if (!fighter.heldWeaponId) {
    return null;
  }
  return state.items.find((it) => it.id === fighter.heldWeaponId && !it.consumed) ?? null;
}

export function getHeldCapturedFighter(state: ArenaMatchState, carrier: Fighter): Fighter | null {
  if (!carrier.heldCapturedFighterId) {
    return null;
  }
  const target = state.fighters.find((f) => f.id === carrier.heldCapturedFighterId) ?? null;
  const stillValid =
    target !== null &&
    ((target.isAlive && target.isNetted) || (!target.isAlive && !target.corpseHiddenInAbyss));
  if (!stillValid || !target) {
    carrier.heldCapturedFighterId = null;
    if (target && target.carriedByFighterId === carrier.id) {
      target.carriedByFighterId = null;
    }
    return null;
  }
  return target;
}

export function tryPickupNearestItem(state: ArenaMatchState, fighter: Fighter): void {
  const fighterCenter = new Vector2(fighter.position.x, fighter.position.y - 16);
  let bestItem: ArenaItem | null = null;
  let bestDist = 46;

  for (const item of state.items) {
    if (item.consumed || item.carrierFighterId !== null) {
      continue;
    }
    if (item.thrownByFighterId === fighter.id && item.throwGraceTicks > 0) {
      continue;
    }
    const dist = item.position.sub(fighterCenter).length();
    if (dist <= bestDist) {
      bestDist = dist;
      bestItem = item;
    }
  }

  if (!bestItem) {
    return;
  }

  if (bestItem.sourceSpawnerId) {
    releaseSpawnerCooldown(state, bestItem.sourceSpawnerId);
    bestItem.sourceSpawnerId = null;
  }

  if (bestItem.kind === 'helmet' && !fighter.hasHelmet) {
    fighter.hasHelmet = true;
    bestItem.consumed = true;
    state.eventBus.publish({
      type: 'ITEM_PICKED_UP',
      fighterId: fighter.id,
      itemId: bestItem.id,
      kind: bestItem.kind,
    });
    return;
  }

  if (bestItem.kind === 'chestplate' && !fighter.hasChestplate) {
    fighter.hasChestplate = true;
    bestItem.consumed = true;
    state.eventBus.publish({
      type: 'ITEM_PICKED_UP',
      fighterId: fighter.id,
      itemId: bestItem.id,
      kind: bestItem.kind,
    });
    return;
  }

  if (bestItem.kind === 'jetpack') {
    fighter.hasJetpack = true;
    fighter.jetpackFuelTicks = MAX_JETPACK_FUEL_TICKS;
    bestItem.consumed = true;
    state.eventBus.publish({
      type: 'ITEM_PICKED_UP',
      fighterId: fighter.id,
      itemId: bestItem.id,
      kind: bestItem.kind,
    });
    return;
  }

  bestItem.carrierFighterId = fighter.id;
  bestItem.velocity = Vector2.ZERO;
  fighter.heldWeaponId = bestItem.id;
  state.eventBus.publish({
    type: 'ITEM_PICKED_UP',
    fighterId: fighter.id,
    itemId: bestItem.id,
    kind: bestItem.kind,
  });
}

export function throwHeldItem(
  state: ArenaMatchState,
  fighter: Fighter,
  item: ArenaItem,
  gentleDrop: boolean,
): void {
  const dirSign = fighter.facing === 'right' ? 1 : -1;
  item.carrierFighterId = null;
  fighter.heldWeaponId = null;
  item.position = new Vector2(fighter.position.x + dirSign * 10, fighter.position.y - 18);
  item.isGrounded = false;
  item.thrownByFighterId = fighter.id;
  item.throwGraceTicks = 12;

  if (gentleDrop) {
    item.velocity = new Vector2(dirSign * 120, -50);
  } else if (fighter.aimPitch === 'up') {
    item.velocity = new Vector2(dirSign * 180, -510);
  } else if (fighter.aimPitch === 'down') {
    item.velocity = new Vector2(dirSign * 150, 420);
  } else {
    item.velocity = new Vector2(dirSign * 540 + fighter.velocity.x * 0.4, -155);
  }

  state.eventBus.publish({
    type: 'ITEM_THROWN',
    fighterId: fighter.id,
    itemId: item.id,
    kind: item.kind,
  });
}

export function tryGrabNearestCapturableFighter(state: ArenaMatchState, carrier: Fighter): boolean {
  let bestTarget: Fighter | null = null;
  let bestDist = 46;

  for (const other of state.fighters) {
    if (other.id === carrier.id || other.isBeingCarried) {
      continue;
    }
    const canGrabNetted = other.isAlive && other.isNetted;
    const canGrabCorpse = !other.isAlive && !other.corpseHiddenInAbyss;
    if (!canGrabNetted && !canGrabCorpse) {
      continue;
    }
    const dist = other.position.sub(carrier.position).length();
    if (dist <= bestDist) {
      bestDist = dist;
      bestTarget = other;
    }
  }

  if (!bestTarget) {
    return false;
  }

  carrier.heldCapturedFighterId = bestTarget.id;
  bestTarget.carriedByFighterId = carrier.id;
  bestTarget.velocity = Vector2.ZERO;
  bestTarget.isGrounded = false;
  if (bestTarget.isAlive) {
    bestTarget.nettedTicks = Math.max(bestTarget.nettedTicks, 120);
  }

  state.eventBus.publish({
    type: 'NETTED_FIGHTER_GRABBED',
    carrierFighterId: carrier.id,
    capturedFighterId: bestTarget.id,
    x: bestTarget.position.x,
    y: bestTarget.position.y - 20,
  });
  return true;
}

export function throwHeldCapturedFighter(
  state: ArenaMatchState,
  carrier: Fighter,
  captive: Fighter,
  gentleDrop: boolean,
): void {
  const dirSign = carrier.facing === 'right' ? 1 : -1;
  carrier.heldCapturedFighterId = null;
  captive.carriedByFighterId = null;
  captive.position = new Vector2(carrier.position.x + dirSign * 14, carrier.position.y - 22);
  captive.isGrounded = false;
  if (captive.isAlive) {
    captive.nettedTicks = Math.max(captive.nettedTicks, 90);
  }
  captive.thrownByFighterId = gentleDrop ? null : carrier.id;
  captive.thrownFighterGraceTicks = 14;

  if (gentleDrop) {
    captive.velocity = new Vector2(dirSign * 140, -70);
  } else if (carrier.aimPitch === 'up') {
    captive.velocity = new Vector2(dirSign * 220, -560);
  } else if (carrier.aimPitch === 'down') {
    captive.velocity = new Vector2(dirSign * 190, 440);
  } else {
    captive.velocity = new Vector2(dirSign * 560 + carrier.velocity.x * 0.45, -225);
  }

  carrier.velocity = carrier.velocity.add(new Vector2(-dirSign * 75, 0));

  state.eventBus.publish({
    type: 'NETTED_FIGHTER_THROWN',
    carrierFighterId: carrier.id,
    capturedFighterId: captive.id,
    x: captive.position.x,
    y: captive.position.y,
  });
}

export function releaseAnyCarriedCaptive(
  state: ArenaMatchState,
  carrier: Fighter,
  popVelocity: Vector2,
): void {
  if (!carrier.heldCapturedFighterId) {
    return;
  }
  const captive = state.fighters.find((f) => f.id === carrier.heldCapturedFighterId);
  carrier.heldCapturedFighterId = null;
  if (captive && captive.carriedByFighterId === carrier.id) {
    captive.carriedByFighterId = null;
    captive.velocity = popVelocity;
    captive.isGrounded = false;
  }
}

export function dropHeldItem(state: ArenaMatchState, fighter: Fighter, popVelocity: Vector2): void {
  const held = getHeldItem(state, fighter);
  if (!held) {
    fighter.heldWeaponId = null;
    return;
  }
  held.carrierFighterId = null;
  fighter.heldWeaponId = null;
  held.position = new Vector2(fighter.position.x, fighter.position.y - 18);
  held.velocity = popVelocity;
  held.isGrounded = false;
}
