import {
  ArenaDoor,
  ArenaItem,
  ArenaItemKind,
  ArenaMap,
  CharacterSpecies,
  Fighter,
  MysteryBlock,
  Projectile,
  SpecialChest,
  Vector2,
  WeaponCrate,
} from '@arena/domain';
import { ArenaSnapshot } from '../dto/ArenaSnapshot';
import { EMPTY_INPUT_FRAME, PlayerInputFrame } from '../dto/PlayerInputFrame';
import { getSpawnForSlot } from './match/ArenaGeometry';
import { ArenaMatchSessionOptions, ArenaMatchState } from './match/ArenaMatchState';
import { stepProjectiles } from './match/ArenaProjectiles';
import {
  evaluateRoundSurvival,
  rebuildMapInteractables,
  startRound,
  stepDoors,
} from './match/ArenaRounds';
import { applySnapshot, createSnapshot } from './match/ArenaSnapshotState';
import { spawnCrate, spawnItem, stepWeaponSpawners } from './match/ArenaSpawners';
import { stepCrates, stepWorldItems } from './match/ArenaWorldPhysics';
import { stepFighterCombatActions } from './match/FighterCombat';
import {
  dropHeldItem,
  getHeldCapturedFighter,
  getHeldItem,
  releaseAnyCarriedCaptive,
} from './match/FighterInventory';
import { stepFighterPhysics } from './match/FighterMovement';
import { stepCorpseRagdollPhysics } from './match/FighterRagdoll';

export type { ArenaMatchSessionOptions, RoundPhase } from './match/ArenaMatchState';

/** Owns one arena and orchestrates the fixed simulation tick. */
export class ArenaMatchSession {
  private readonly state: ArenaMatchState;

  get config(): ArenaMatchState['config'] {
    return this.state.config;
  }

  get tuning(): ArenaMatchState['tuning'] {
    return this.state.tuning;
  }

  get eventBus(): ArenaMatchState['eventBus'] {
    return this.state.eventBus;
  }

  get tick(): ArenaMatchState['tick'] {
    return this.state.tick;
  }

  set tick(value: ArenaMatchState['tick']) {
    this.state.tick = value;
  }

  get roundNumber(): ArenaMatchState['roundNumber'] {
    return this.state.roundNumber;
  }

  set roundNumber(value: ArenaMatchState['roundNumber']) {
    this.state.roundNumber = value;
  }

  get phase(): ArenaMatchState['phase'] {
    return this.state.phase;
  }

  set phase(value: ArenaMatchState['phase']) {
    this.state.phase = value;
  }

  get phaseTicksRemaining(): ArenaMatchState['phaseTicksRemaining'] {
    return this.state.phaseTicksRemaining;
  }

  set phaseTicksRemaining(value: ArenaMatchState['phaseTicksRemaining']) {
    this.state.phaseTicksRemaining = value;
  }

  get lastRoundWinnerId(): ArenaMatchState['lastRoundWinnerId'] {
    return this.state.lastRoundWinnerId;
  }

  set lastRoundWinnerId(value: ArenaMatchState['lastRoundWinnerId']) {
    this.state.lastRoundWinnerId = value;
  }

  get tournamentWinnerId(): ArenaMatchState['tournamentWinnerId'] {
    return this.state.tournamentWinnerId;
  }

  set tournamentWinnerId(value: ArenaMatchState['tournamentWinnerId']) {
    this.state.tournamentWinnerId = value;
  }

  constructor(options: ArenaMatchSessionOptions) {
    this.state = new ArenaMatchState(options);
    rebuildMapInteractables(this.state);
  }

  get currentMap(): ArenaMap {
    return this.state.currentMap;
  }

  getFighters(): readonly Fighter[] {
    return this.state.fighters;
  }

  getItems(): readonly ArenaItem[] {
    return this.state.items;
  }

  getCrates(): readonly WeaponCrate[] {
    return this.state.crates;
  }

  getMysteryBlocks(): readonly MysteryBlock[] {
    return this.state.mysteryBlocks;
  }

  getDoors(): readonly ArenaDoor[] {
    return this.state.doors;
  }

  getSpecialChests(): readonly SpecialChest[] {
    return this.state.specialChests;
  }

  getHeldItem(fighter: Fighter): ArenaItem | null {
    return getHeldItem(this.state, fighter);
  }

  getHeldCapturedFighter(carrier: Fighter): Fighter | null {
    return getHeldCapturedFighter(this.state, carrier);
  }

  getProjectiles(): readonly Projectile[] {
    return this.state.projectiles;
  }

  /** Serializes the full authoritative world state for network replication. */
  createSnapshot(): ArenaSnapshot {
    return createSnapshot(this.state);
  }

  /**
   * Overwrites this session's state with a server snapshot. Used by network clients
   * so the existing renderer can draw a replica without running any simulation.
   */
  applySnapshot(s: ArenaSnapshot): void {
    applySnapshot(this.state, s);
  }

  addFighter(
    id: string,
    displayName: string,
    species: CharacterSpecies = 'chameleon',
    paletteIndex?: number,
  ): Fighter {
    if (this.state.fighters.length >= this.state.config.maxPlayers) {
      throw new Error(
        `Room is full (maxPlayers=${this.state.config.maxPlayers}). Increase MatchConfig.maxPlayers to allow more fighters.`,
      );
    }
    const existing = this.state.fighters.find((f) => f.id === id);
    if (existing) {
      return existing;
    }

    // Lowest free slot so a player who joins after someone left never duplicates a slot/color
    const usedSlots = new Set(this.state.fighters.map((f) => f.slotIndex));
    let slotIndex = 0;
    while (usedSlots.has(slotIndex)) {
      slotIndex++;
    }
    const spawn = getSpawnForSlot(this.state, slotIndex);
    const centerX = this.state.currentMap.width / 2;
    const facing = spawn.x <= centerX ? 'right' : 'left';

    const fighter = new Fighter({
      id,
      slotIndex,
      displayName: displayName || `P${slotIndex + 1}`,
      position: spawn,
      facing,
      species,
      paletteIndex,
    });

    this.state.fighters.push(fighter);
    this.state.latestInputs.set(id, EMPTY_INPUT_FRAME);
    return fighter;
  }

  setFighterAppearance(fighterId: string, species: CharacterSpecies, paletteIndex?: number): void {
    const fighter = this.state.fighters.find((f) => f.id === fighterId);
    if (fighter) {
      fighter.setAppearance(species, paletteIndex);
    }
  }

  removeFighter(id: string): void {
    const idx = this.state.fighters.findIndex((f) => f.id === id);
    if (idx >= 0) {
      const removed = this.state.fighters[idx]!;
      dropHeldItem(this.state, removed, Vector2.ZERO);
      releaseAnyCarriedCaptive(this.state, removed, Vector2.ZERO);
      this.state.fighters.splice(idx, 1);
      this.state.latestInputs.delete(id);
    }
  }

  setPlayerInput(fighterId: string, input: PlayerInputFrame): void {
    if (this.state.latestInputs.has(fighterId)) {
      this.state.latestInputs.set(fighterId, input);
    }
  }

  spawnItem(
    kind: ArenaItemKind,
    position: Vector2,
    sourceSpawnerId: string | null = null,
    initialVelocity: Vector2 = Vector2.ZERO,
  ): ArenaItem {
    return spawnItem(this.state, kind, position, sourceSpawnerId, initialVelocity);
  }

  spawnCrate(
    containedItemKind: ArenaItemKind,
    position: Vector2,
    sourceSpawnerId: string | null = null,
    maxHp = 3,
  ): WeaponCrate {
    return spawnCrate(this.state, containedItemKind, position, sourceSpawnerId, maxHp);
  }

  startRound(roundNumber = this.roundNumber, advanceMap = false): void {
    startRound(this.state, roundNumber, advanceMap);
  }

  stepTick(): void {
    const state = this.state;
    state.tick++;
    const dt = state.config.fixedDeltaSeconds;

    for (const block of state.mysteryBlocks) {
      block.tickTimers();
    }
    for (const chest of state.specialChests) {
      chest.tickTimers();
    }
    stepDoors(state);

    if (state.phase === 'countdown') {
      state.phaseTicksRemaining--;
      for (const fighter of state.fighters) {
        stepFighterPhysics(state, fighter, EMPTY_INPUT_FRAME, dt);
      }
      stepCrates(state, dt);
      stepWorldItems(state, dt);
      if (state.phaseTicksRemaining <= 0) {
        state.phase = 'fighting';
      }
      return;
    }

    const fighting = state.phase === 'fighting';
    if (fighting) {
      stepWeaponSpawners(state);
    }

    for (const fighter of state.fighters) {
      if (!fighter.isAlive) {
        continue;
      }
      const input = state.latestInputs.get(fighter.id) ?? EMPTY_INPUT_FRAME;
      stepFighterPhysics(state, fighter, input, dt);
      if (fighting) {
        stepFighterCombatActions(state, fighter, input);
      }
      this.consumeEdgeInputs(fighter.id, input);
    }

    for (const fighter of state.fighters) {
      if (!fighter.isAlive && !fighter.corpseHiddenInAbyss) {
        stepCorpseRagdollPhysics(state, fighter, dt);
      }
    }

    stepCrates(state, dt);
    stepWorldItems(state, dt);
    stepProjectiles(state, dt);

    if (fighting) {
      evaluateRoundSurvival(state);
    } else if (--state.phaseTicksRemaining <= 0) {
      this.startRound(state.tournamentWinnerId ? 1 : state.roundNumber + 1, true);
    }
  }

  private consumeEdgeInputs(fighterId: string, input: PlayerInputFrame): void {
    if (
      input.jumpJustPressed ||
      input.shootJustPressed ||
      input.meleeJustPressed ||
      input.pickupThrowJustPressed ||
      input.tauntJustPressed ||
      input.feignDeathJustPressed
    ) {
      this.state.latestInputs.set(fighterId, {
        ...input,
        jumpJustPressed: false,
        shootJustPressed: false,
        meleeJustPressed: false,
        pickupThrowJustPressed: false,
        tauntJustPressed: false,
        feignDeathJustPressed: false,
      });
    }
  }
}
