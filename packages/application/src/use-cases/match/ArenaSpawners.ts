import {
  ArenaItem,
  ArenaItemKind,
  rollWeightedRandomItem,
  Vector2,
  WeaponCrate,
  WeaponSpawnerPoint,
} from '@arena/domain';
import type { ArenaMatchState } from './ArenaMatchState';

export function spawnItem(
  state: ArenaMatchState,
  kind: ArenaItemKind,
  position: Vector2,
  sourceSpawnerId: string | null = null,
  initialVelocity: Vector2 = Vector2.ZERO,
): ArenaItem {
  const item = new ArenaItem({
    id: `item-${state.nextEntitySeq++}`,
    kind,
    position,
    sourceSpawnerId,
  });
  item.velocity = initialVelocity;
  state.items.push(item);
  state.eventBus.publish({
    type: 'ITEM_SPAWNED',
    itemId: item.id,
    kind: item.kind,
    x: position.x,
    y: position.y,
  });
  return item;
}

export function spawnCrate(
  state: ArenaMatchState,
  containedItemKind: ArenaItemKind,
  position: Vector2,
  sourceSpawnerId: string | null = null,
  maxHp = 3,
): WeaponCrate {
  const crate = new WeaponCrate({
    id: `crate-${state.nextEntitySeq++}`,
    position,
    containedItemKind,
    sourceSpawnerId,
    maxHp,
  });
  state.crates.push(crate);
  state.eventBus.publish({
    type: 'CRATE_SPAWNED',
    crateId: crate.id,
    x: position.x,
    y: position.y,
  });
  return crate;
}

export function stepWeaponSpawners(state: ArenaMatchState): void {
  for (const spawner of state.currentMap.weaponSpawners) {
    const remaining = state.spawnerCooldownTicks.get(spawner.id);
    if (remaining === undefined) {
      continue;
    }
    if (remaining <= 1) {
      state.spawnerCooldownTicks.delete(spawner.id);
      spawnFromSpawner(state, spawner);
    } else {
      state.spawnerCooldownTicks.set(spawner.id, remaining - 1);
    }
  }
}

export function releaseSpawnerCooldown(
  state: ArenaMatchState,
  sourceSpawnerId: string | null,
): void {
  if (!sourceSpawnerId) {
    return;
  }
  const spawner = state.currentMap.weaponSpawners.find((s) => s.id === sourceSpawnerId);
  if (spawner) {
    state.spawnerCooldownTicks.set(
      spawner.id,
      Math.round(spawner.respawnSeconds * state.config.tickRateHz),
    );
  }
}

export function spawnFromSpawner(state: ArenaMatchState, spawner: WeaponSpawnerPoint): void {
  const kind = spawner.fixedItemKind ?? rollWeightedRandomItem(state.rng, false);
  const mode = spawner.deliveryMode ?? 'mixed';
  const useCrate = mode === 'crate' || (mode === 'mixed' && state.rng.nextInt(0, 2) === 1);

  const pos = new Vector2(spawner.position.x, spawner.position.y - 2);
  if (useCrate) {
    spawnCrate(state, kind, pos, spawner.id, 3);
  } else {
    spawnItem(state, kind, pos, spawner.id);
  }
}

export function damageCrate(
  state: ArenaMatchState,
  crate: WeaponCrate,
  damage: number,
  pushDirSign: number,
): void {
  if (crate.destroyed || damage <= 0) {
    return;
  }
  const broken = crate.applyDamage(damage);
  if (broken) {
    shatterCrate(state, crate);
  } else {
    crate.velocity = new Vector2(pushDirSign * 65, -75);
    crate.isGrounded = false;
    state.eventBus.publish({
      type: 'CRATE_DAMAGED',
      crateId: crate.id,
      remainingHp: crate.hp,
      x: crate.position.x,
      y: crate.position.y - 14,
    });
  }
}

export function shatterCrate(state: ArenaMatchState, crate: WeaponCrate): void {
  crate.destroyed = true;
  if (crate.sourceSpawnerId) {
    releaseSpawnerCooldown(state, crate.sourceSpawnerId);
    crate.sourceSpawnerId = null;
  }
  const popVx = (state.rng.nextFloat() - 0.5) * 80;
  spawnItem(
    state,
    crate.containedItemKind,
    new Vector2(crate.position.x, crate.position.y - 6),
    null,
    new Vector2(popVx, -195),
  );
  state.eventBus.publish({
    type: 'CRATE_BROKEN',
    crateId: crate.id,
    revealedKind: crate.containedItemKind,
    x: crate.position.x,
    y: crate.position.y - 14,
  });
}
