import { AABB, aabbIntersects, Vector2 } from '@arena/domain';
import type { ArenaMatchState } from './ArenaMatchState';

export function* getAllSolidBounds(
  state: Pick<ArenaMatchState, 'currentMap' | 'mysteryBlocks' | 'doors'>,
  includeClosedDoors = true,
): Iterable<AABB> {
  for (const platform of state.currentMap.platforms) {
    if (platform.kind === 'solid') {
      yield platform.bounds;
    }
  }
  for (const mb of state.mysteryBlocks) {
    yield mb.bounds;
  }
  if (includeClosedDoors) {
    for (const door of state.doors) {
      if (!door.isOpen) {
        yield door.bounds;
      }
    }
  }
}

export function intersectsAnySolid(
  state: Pick<ArenaMatchState, 'currentMap' | 'mysteryBlocks' | 'doors'>,
  box: AABB,
): boolean {
  for (const bounds of getAllSolidBounds(state)) {
    if (aabbIntersects(box, bounds)) {
      return true;
    }
  }
  return false;
}

export function getSpawnForSlot(
  state: Pick<ArenaMatchState, 'currentMap' | 'mysteryBlocks' | 'doors'>,
  slotIndex: number,
): Vector2 {
  const spawns = state.currentMap.spawnPoints;
  return spawns[slotIndex % spawns.length]!;
}
