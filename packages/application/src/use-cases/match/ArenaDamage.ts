import {
  aabbCenter,
  ArenaItem,
  Fighter,
  HitDamageSource,
  Vector2,
  WEAPON_SPECS,
} from '@arena/domain';
import type { ArenaMatchState } from './ArenaMatchState';
import { shatterCrate } from './ArenaSpawners';
import { dropHeldItem, releaseAnyCarriedCaptive } from './FighterInventory';

export function applyDamageOutcome(
  state: ArenaMatchState,
  target: Fighter,
  knockback: Vector2,
  burstId: string | null,
  source: HitDamageSource,
  attackerFighterId: string | null,
  reason: 'projectile' | 'explosion' | 'hit',
): void {
  const outcome = target.applyHit(knockback, burstId, source);
  if (outcome === 'chestplate_broken') {
    target.isGrounded = false;
    state.eventBus.publish({
      type: 'CHESTPLATE_BROKEN',
      fighterId: target.id,
      x: target.position.x,
      y: target.position.y - 22,
    });
  } else if (outcome === 'helmet_broken') {
    target.isGrounded = false;
    state.eventBus.publish({
      type: 'HELMET_BROKEN',
      fighterId: target.id,
      x: target.position.x,
      y: target.position.y - 30,
    });
  } else if (outcome === 'eliminated') {
    const popSign = Math.sign(knockback.x) || 1;
    dropHeldItem(state, target, new Vector2(popSign * 145, -225));
    releaseAnyCarriedCaptive(state, target, new Vector2(popSign * 130, -195));
    state.eventBus.publish({
      type: 'FIGHTER_ELIMINATED',
      fighterId: target.id,
      attackerFighterId,
      reason,
    });
  }
}

export function triggerExplosion(state: ArenaMatchState, grenadeItem: ArenaItem): void {
  if (grenadeItem.carrierFighterId) {
    const carrier = state.fighters.find((f) => f.id === grenadeItem.carrierFighterId);
    if (carrier && carrier.heldWeaponId === grenadeItem.id) {
      carrier.heldWeaponId = null;
    }
    grenadeItem.carrierFighterId = null;
  }

  const center = new Vector2(grenadeItem.position.x, grenadeItem.position.y - 6);
  const radius = WEAPON_SPECS.grenade.explosionRadiusPx;
  grenadeItem.consumed = true;
  triggerExplosionAt(state, center, radius, grenadeItem.thrownByFighterId, grenadeItem.id);
}

export function triggerExplosionAt(
  state: ArenaMatchState,
  center: Vector2,
  radius: number,
  attackerFighterId: string | null,
  sourceId: string,
): void {
  state.eventBus.publish({
    type: 'EXPLOSION_TRIGGERED',
    itemId: sourceId,
    x: center.x,
    y: center.y,
    radiusPx: radius,
  });

  for (const crate of state.crates) {
    if (!crate.destroyed && crate.position.sub(center).length() <= radius * 1.1) {
      shatterCrate(state, crate);
    }
  }

  for (const fighter of state.fighters) {
    if (fighter.corpseHiddenInAbyss) {
      continue;
    }
    const fCenter = aabbCenter(fighter.getBounds(state.tuning));
    const delta = fCenter.sub(center);
    const dist = delta.length();
    if (dist <= radius) {
      const norm = dist > 1 ? delta.scale(1 / dist) : new Vector2(0, -1);
      const blastImpulse = norm.scale(480 * (1 - dist / (radius * 1.35))).add(new Vector2(0, -140));
      if (!fighter.isAlive) {
        fighter.velocity = fighter.velocity.add(blastImpulse);
        fighter.isGrounded = false;
        continue;
      }
      applyDamageOutcome(
        state,
        fighter,
        blastImpulse,
        null,
        'explosion',
        attackerFighterId,
        'explosion',
      );
    }
  }

  for (const other of state.items) {
    if (other.consumed || other.carrierFighterId !== null) {
      continue;
    }
    const delta = other.position.sub(center);
    const dist = delta.length();
    if (dist > 0 && dist <= radius * 1.2) {
      other.velocity = other.velocity.add(
        delta.scale(340 / Math.max(dist, 16)).add(new Vector2(0, -180)),
      );
      other.isGrounded = false;
    }
  }
}
