import { aabbFromBottomCenter, aabbIntersects, Vector2 } from '@arena/domain';
import { triggerExplosion } from './ArenaDamage';
import { getAllSolidBounds } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { releaseSpawnerCooldown } from './ArenaSpawners';
import { dropHeldItem } from './FighterInventory';
import { moveTowards } from './moveTowards';

export function stepCrates(state: ArenaMatchState, dt: number): void {
  for (const crate of state.crates) {
    if (crate.destroyed) {
      continue;
    }
    if (crate.hitFlashTicks > 0) {
      crate.hitFlashTicks--;
    }

    let vx = crate.isGrounded ? moveTowards(crate.velocity.x, 0, 1800 * dt) : crate.velocity.x;
    let vy = Math.min(crate.velocity.y + 1350 * dt, 720);

    let nextX = crate.position.x + vx * dt;
    nextX = Math.max(14, Math.min(state.currentMap.width - 14, nextX));

    const boxX = aabbFromBottomCenter(new Vector2(nextX, crate.position.y), 28, 28);
    for (const solidBounds of getAllSolidBounds(state)) {
      if (aabbIntersects(boxX, solidBounds)) {
        nextX = vx > 0 ? solidBounds.x - 14 : solidBounds.x + solidBounds.width + 14;
        vx = 0;
        break;
      }
    }

    const prevBottom = crate.position.y;
    let nextY = crate.position.y + vy * dt;
    let grounded = false;
    const boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), 28, 28);

    for (const plat of state.currentMap.platforms) {
      if (!aabbIntersects(boxY, plat.bounds)) {
        continue;
      }
      if (vy >= 0 && prevBottom <= plat.bounds.y + 7) {
        nextY = plat.bounds.y;
        vy = 0;
        grounded = true;
      }
    }
    for (const mb of state.mysteryBlocks) {
      if (aabbIntersects(boxY, mb.bounds) && vy >= 0 && prevBottom <= mb.bounds.y + 7) {
        nextY = mb.bounds.y;
        vy = 0;
        grounded = true;
      }
    }

    crate.position = new Vector2(nextX, nextY);
    crate.velocity = new Vector2(vx, vy);
    crate.isGrounded = grounded;

    if (crate.position.y > state.currentMap.killY + 32) {
      crate.destroyed = true;
      releaseSpawnerCooldown(state, crate.sourceSpawnerId);
    }
  }

  for (let i = state.crates.length - 1; i >= 0; i--) {
    if (state.crates[i]!.destroyed) {
      state.crates.splice(i, 1);
    }
  }
}

export function stepWorldItems(state: ArenaMatchState, dt: number): void {
  for (const item of state.items) {
    if (item.consumed) {
      continue;
    }
    if (item.cooldownTicksRemaining > 0) {
      item.cooldownTicksRemaining--;
    }
    if (item.throwGraceTicks > 0) {
      item.throwGraceTicks--;
    }

    if (item.pinPulled) {
      if (item.carrierFighterId) {
        const carrier = state.fighters.find((f) => f.id === item.carrierFighterId);
        if (carrier) {
          item.position = new Vector2(carrier.position.x, carrier.position.y - 18);
        }
      }
      item.fuseTicksRemaining--;
      if (item.fuseTicksRemaining <= 0) {
        triggerExplosion(state, item);
        continue;
      }
    }

    if (item.carrierFighterId !== null) {
      const carrier = state.fighters.find((f) => f.id === item.carrierFighterId);
      if (carrier && carrier.isAlive) {
        const dirSign = carrier.facing === 'right' ? 1 : -1;
        item.position = new Vector2(
          carrier.position.x + dirSign * 10,
          carrier.position.y - (carrier.isSliding ? 10 : carrier.isCrouching ? 12 : 19),
        );
        continue;
      } else {
        item.carrierFighterId = null;
      }
    }

    const nextVy = Math.min(item.velocity.y + 1350 * dt, 700);
    let vx = item.velocity.x;
    let vy = nextVy;

    if (item.isGrounded) {
      vx = moveTowards(vx, 0, 1900 * dt);
    }

    let nextX = item.position.x + vx * dt;
    if (nextX < 10 || nextX > state.currentMap.width - 10) {
      nextX = Math.max(10, Math.min(state.currentMap.width - 10, nextX));
      vx = -vx * 0.5;
    }

    const boxX = aabbFromBottomCenter(new Vector2(nextX, item.position.y), 18, 14);
    for (const solidBounds of getAllSolidBounds(state)) {
      if (aabbIntersects(boxX, solidBounds)) {
        nextX = vx > 0 ? solidBounds.x - 9 : solidBounds.x + solidBounds.width + 9;
        vx = -vx * 0.55;
        break;
      }
    }

    const prevBottom = item.position.y;
    let nextY = item.position.y + vy * dt;
    let grounded = false;
    const boxY = aabbFromBottomCenter(new Vector2(nextX, nextY), 18, 14);

    for (const plat of state.currentMap.platforms) {
      if (!aabbIntersects(boxY, plat.bounds)) {
        continue;
      }
      if (plat.kind === 'oneWay') {
        if (vy >= 0 && prevBottom <= plat.bounds.y + 5) {
          nextY = plat.bounds.y;
          if (vy > 130 && item.kind === 'grenade') {
            vy = -vy * 0.52;
          } else {
            vy = 0;
            grounded = true;
          }
        }
        continue;
      }
      if (vy >= 0 && prevBottom <= plat.bounds.y + 7) {
        nextY = plat.bounds.y;
        if (vy > 130 && item.kind === 'grenade') {
          vy = -vy * 0.56;
        } else if (vy > 190) {
          vy = -vy * 0.32;
        } else {
          vy = 0;
          grounded = true;
        }
      } else if (vy < 0) {
        nextY = plat.bounds.y + plat.bounds.height + 14;
        vy = -vy * 0.4;
      }
    }

    for (const mb of state.mysteryBlocks) {
      if (aabbIntersects(boxY, mb.bounds) && vy >= 0 && prevBottom <= mb.bounds.y + 7) {
        nextY = mb.bounds.y;
        vy = 0;
        grounded = true;
      }
    }

    item.position = new Vector2(nextX, nextY);
    item.velocity = new Vector2(vx, vy);
    item.isGrounded = grounded;

    if (item.isDangerousThrownProjectile()) {
      const itemBounds = item.getBounds();
      for (const target of state.fighters) {
        if (!target.isAlive) {
          continue;
        }
        if (target.id === item.thrownByFighterId && item.throwGraceTicks > 0) {
          continue;
        }
        if (aabbIntersects(itemBounds, target.getBounds(state.tuning))) {
          const hitSign = Math.sign(item.velocity.x) || 1;
          target.velocity = target.velocity.add(new Vector2(hitSign * 260, -145));
          target.isGrounded = false;
          target.stunTicks = 16;
          if (target.heldWeaponId) {
            dropHeldItem(state, target, new Vector2(hitSign * 150, -240));
          }
          state.eventBus.publish({
            type: 'FIGHTER_DISARMED',
            fighterId: target.id,
            x: target.position.x,
            y: target.position.y - 18,
          });
          item.velocity = new Vector2(-item.velocity.x * 0.35, -140);
          break;
        }
      }
    }

    if (item.position.y > state.currentMap.killY + 64) {
      item.consumed = true;
    }
  }

  for (let i = state.items.length - 1; i >= 0; i--) {
    if (state.items[i]!.consumed) {
      state.items.splice(i, 1);
    }
  }
}
