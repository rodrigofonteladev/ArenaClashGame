import { aabbIntersects, ArenaDoor, MysteryBlock, SpecialChest } from '@arena/domain';
import { EMPTY_INPUT_FRAME } from '../../dto/PlayerInputFrame';
import { getSpawnForSlot } from './ArenaGeometry';
import type { ArenaMatchState } from './ArenaMatchState';
import { spawnFromSpawner } from './ArenaSpawners';

export function startRound(
  state: ArenaMatchState,
  roundNumber = state.roundNumber,
  advanceMap = false,
): void {
  if (state.tournamentWinnerId && roundNumber === 1) {
    for (const f of state.fighters) {
      f.wins = 0;
    }
    state.tournamentWinnerId = null;
  }

  if (advanceMap && state.maps.length > 1) {
    state.currentMapIndex = (state.currentMapIndex + 1) % state.maps.length;
  }
  state.roundNumber = roundNumber;
  state.phase = 'countdown';
  state.phaseTicksRemaining = state.config.roundCountdownTicks;
  state.lastRoundWinnerId = null;

  state.items.length = 0;
  state.crates.length = 0;
  state.projectiles.length = 0;
  state.spawnerCooldownTicks.clear();
  rebuildMapInteractables(state);

  const centerX = state.currentMap.width / 2;
  for (let i = 0; i < state.fighters.length; i++) {
    const fighter = state.fighters[i]!;
    const spawn = getSpawnForSlot(state, fighter.slotIndex);
    fighter.respawnAt(spawn, spawn.x <= centerX ? 'right' : 'left');
    state.latestInputs.set(fighter.id, EMPTY_INPUT_FRAME);
  }

  for (const spawner of state.currentMap.weaponSpawners) {
    spawnFromSpawner(state, spawner);
  }

  state.eventBus.publish({
    type: 'ROUND_STARTED',
    roundNumber: state.roundNumber,
    mapId: state.currentMap.id,
  });
}

export function rebuildMapInteractables(state: ArenaMatchState): void {
  state.mysteryBlocks.length = 0;
  for (const def of state.currentMap.mysteryBlocks) {
    state.mysteryBlocks.push(
      new MysteryBlock({
        id: def.id,
        bounds: def.bounds,
        rechargeTicks: Math.round(def.rechargeSeconds * state.config.tickRateHz),
      }),
    );
  }

  state.doors.length = 0;
  for (const def of state.currentMap.doors) {
    state.doors.push(
      new ArenaDoor({
        id: def.id,
        bounds: def.bounds,
      }),
    );
  }

  state.specialChests.length = 0;
  for (const def of state.currentMap.specialChests) {
    state.specialChests.push(
      new SpecialChest({
        id: def.id,
        position: def.position,
        respawnTicks: Math.round(def.respawnSeconds * state.config.tickRateHz),
      }),
    );
  }
}

export function stepDoors(state: ArenaMatchState): void {
  for (const door of state.doors) {
    const sensor = door.getSensorBounds();
    let hasFighterNearby = false;
    for (const fighter of state.fighters) {
      if (!fighter.isAlive) {
        continue;
      }
      if (aabbIntersects(sensor, fighter.getBounds(state.tuning))) {
        hasFighterNearby = true;
        break;
      }
    }
    const changed = door.updateProximity(hasFighterNearby);
    if (changed) {
      state.eventBus.publish({
        type: 'DOOR_TOGGLED',
        doorId: door.id,
        isOpen: door.isOpen,
        x: door.bounds.x + door.bounds.width / 2,
        y: door.bounds.y + door.bounds.height / 2,
      });
    }
  }
}

export function evaluateRoundSurvival(state: ArenaMatchState): void {
  if (state.fighters.length < 2) {
    return;
  }

  const alive = state.fighters.filter((f) => f.isAlive);
  if (alive.length <= 1) {
    const winner = alive[0] ?? null;
    if (winner) {
      winner.wins += 1;
      if (winner.wins >= state.config.roundsToWin) {
        state.tournamentWinnerId = winner.id;
        state.eventBus.publish({
          type: 'TOURNAMENT_WON',
          winnerFighterId: winner.id,
          wins: winner.wins,
        });
      }
    }
    state.lastRoundWinnerId = winner ? winner.id : null;
    state.phase = 'roundOver';
    state.phaseTicksRemaining = state.tournamentWinnerId
      ? state.config.roundEndDelayTicks * 2
      : state.config.roundEndDelayTicks;
    state.eventBus.publish({
      type: 'ROUND_ENDED',
      roundNumber: state.roundNumber,
      winnerFighterId: state.lastRoundWinnerId,
    });
  }
}
