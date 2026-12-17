import { CharacterSpecies } from '../config/MatchConfig';
import { AABB, aabbFromBottomCenter } from '../physics/AABB';
import { Vector2 } from '../physics/Vector2';

export type FacingDirection = 'left' | 'right';
export type AimPitch = 'forward' | 'up' | 'down';
export type HitDamageSource = 'bullet' | 'explosion' | 'impact';
export type FighterAnimationState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'crouch'
  | 'slide'
  | 'wallSlide'
  | 'netted'
  | 'knockedOut';

export const MAX_JETPACK_FUEL_TICKS = 270; // 4.5s continuous thrust, recharges on landing

export interface FighterMovementTuning {
  readonly moveSpeedPxPerSec: number;
  readonly groundAccelPxPerSec2: number;
  readonly airAccelPxPerSec2: number;
  readonly groundFrictionPxPerSec2: number;
  readonly slideFrictionPxPerSec2: number;
  readonly slideBoostMultiplier: number;
  readonly slideMinTriggerSpeedPxPerSec: number;
  readonly maxWallSlideFallSpeedPxPerSec: number;
  readonly wallJumpHorizontalPxPerSec: number;
  readonly wallJumpVerticalPxPerSec: number;
  readonly jumpImpulsePxPerSec: number;
  readonly jumpCutMultiplier: number;
  readonly gravityPxPerSec2: number;
  readonly maxFallSpeedPxPerSec: number;
  readonly standingWidth: number;
  readonly standingHeight: number;
  readonly crouchingHeight: number;
  readonly slidingHeight: number;
  readonly coyoteTicks: number;
  readonly jumpBufferTicks: number;
}

/**
 * Frantic Duck Game-paced physics tuning:
 * Fast 335 px/s sprint, instant ground/air response, power-slides, wall-slides,
 * and snappy 1720 gravity + 620 jump impulse preserving exact ~3.45-tile (110px) jump height.
 */
export const DEFAULT_FIGHTER_TUNING: FighterMovementTuning = {
  moveSpeedPxPerSec: 335,
  groundAccelPxPerSec2: 4300,
  airAccelPxPerSec2: 3200,
  groundFrictionPxPerSec2: 3900,
  slideFrictionPxPerSec2: 780,
  slideBoostMultiplier: 1.24,
  slideMinTriggerSpeedPxPerSec: 170,
  maxWallSlideFallSpeedPxPerSec: 130,
  wallJumpHorizontalPxPerSec: 340,
  wallJumpVerticalPxPerSec: 590,
  jumpImpulsePxPerSec: 620,
  jumpCutMultiplier: 0.46,
  gravityPxPerSec2: 1720,
  maxFallSpeedPxPerSec: 820,
  standingWidth: 22,
  standingHeight: 36,
  crouchingHeight: 22,
  slidingHeight: 18,
  coyoteTicks: 6,
  jumpBufferTicks: 6,
};

export interface FighterProps {
  id: string;
  slotIndex: number;
  displayName: string;
  position: Vector2;
  facing?: FacingDirection;
  species?: CharacterSpecies;
  paletteIndex?: number;
}

/**
 * Pure Domain Entity: Arena Fighter (Tactical Chameleon or Outlaw Duck).
 */
export class Fighter {
  readonly id: string;
  readonly slotIndex: number;
  displayName: string;
  species: CharacterSpecies;
  paletteIndex: number;

  position: Vector2;
  velocity: Vector2 = Vector2.ZERO;
  facing: FacingDirection;
  aimPitch: AimPitch = 'forward';

  isGrounded = false;
  isCrouching = false;
  /** High-speed ground power-slide state */
  isSliding = false;
  /** Which vertical wall side the fighter is clinging/sliding down ('left' | 'right' | null) */
  wallSlideSide: FacingDirection | null = null;

  isAlive = true;
  /** True when an alive fighter flops onto the ground playing dead / sleeping! */
  isFeigningDeath = false;
  /** True only when an eliminated body falls into the abyss (so platform corpses remain visible!) */
  corpseHiddenInAbyss = false;
  /** Head protection: shields against thrown corpses & explosions (NOT bullets!) */
  hasHelmet = false;
  /** Torso armor (Pechera): the ONLY protection capable of absorbing bullet impacts! */
  hasChestplate = false;
  /** Back-mounted rocket pack allowing mid-air flight with smoke exhaust */
  hasJetpack = false;
  jetpackFuelTicks = 0;
  isJetpacking = false;

  lastAbsorbedBurstId: string | null = null;
  stunTicks = 0;
  /** Remaining ticks immobilized inside a sticky Web / Net from the Net Gun! */
  nettedTicks = 0;

  heldWeaponId: string | null = null;
  /** ID of a netted rival OR dead corpse currently hoisted & carried by this fighter */
  heldCapturedFighterId: string | null = null;
  /** ID of the fighter currently carrying this netted fighter or corpse */
  carriedByFighterId: string | null = null;
  /** Who last hurled this netted fighter or corpse */
  thrownByFighterId: string | null = null;
  thrownFighterGraceTicks = 0;
  wins = 0;

  dropThroughTicks = 0;
  coyoteTicksRemaining = 0;
  jumpBufferTicksRemaining = 0;
  tauntTicks = 0;
  meleeCooldownTicks = 0;
  meleeAnimTicks = 0;

  constructor(props: FighterProps) {
    this.id = props.id;
    this.slotIndex = props.slotIndex;
    this.displayName = props.displayName;
    this.position = props.position;
    this.facing = props.facing ?? 'right';
    this.species = props.species ?? 'chameleon';
    this.paletteIndex = props.paletteIndex ?? props.slotIndex;
  }

  setAppearance(species: CharacterSpecies, paletteIndex?: number): void {
    this.species = species;
    if (paletteIndex !== undefined) {
      this.paletteIndex = paletteIndex;
    }
  }

  get isNetted(): boolean {
    return this.nettedTicks > 0;
  }

  get isWallSliding(): boolean {
    return this.wallSlideSide !== null && !this.isGrounded && !this.isNetted && !this.isJetpacking;
  }

  get isBeingCarried(): boolean {
    return this.carriedByFighterId !== null;
  }

  isDangerousHurledBody(): boolean {
    return (
      this.isNetted &&
      !this.isBeingCarried &&
      this.thrownByFighterId !== null &&
      this.velocity.length() >= 250
    );
  }

  isDangerousHurledCorpse(): boolean {
    return (
      !this.isAlive &&
      !this.corpseHiddenInAbyss &&
      !this.isBeingCarried &&
      this.thrownByFighterId !== null &&
      this.velocity.length() >= 200
    );
  }

  get isLyingMotionless(): boolean {
    return !this.isAlive || this.isFeigningDeath;
  }

  getBounds(tuning: FighterMovementTuning = DEFAULT_FIGHTER_TUNING): AABB {
    const height = this.isLyingMotionless
      ? 14
      : this.isSliding
        ? tuning.slidingHeight
        : this.isCrouching || this.isNetted
          ? tuning.crouchingHeight
          : tuning.standingHeight;
    const width = this.isLyingMotionless ? 30 : tuning.standingWidth;
    return aabbFromBottomCenter(this.position, width, height);
  }

  getMeleeHitbox(): AABB {
    const reachWidth = 32;
    const height = 28;
    const x = this.facing === 'right' ? this.position.x - 2 : this.position.x - reachWidth + 2;
    return {
      x,
      y: this.position.y - 31,
      width: reachWidth,
      height,
    };
  }

  getAnimationState(): FighterAnimationState {
    if (!this.isAlive || this.isFeigningDeath) {
      return 'knockedOut';
    }
    if (this.isNetted) {
      return 'netted';
    }
    if (this.isWallSliding) {
      return 'wallSlide';
    }
    if (!this.isGrounded) {
      return this.velocity.y < 0 ? 'jump' : 'fall';
    }
    if (this.isSliding) {
      return 'slide';
    }
    if (this.isCrouching) {
      return 'crouch';
    }
    if (Math.abs(this.velocity.x) > 16) {
      return 'run';
    }
    return 'idle';
  }

  trapInNet(durationTicks: number, knockback: Vector2): void {
    if (!this.isAlive) {
      return;
    }
    this.nettedTicks = Math.max(this.nettedTicks, durationTicks);
    this.isSliding = false;
    this.isJetpacking = false;
    this.wallSlideSide = null;
    this.velocity = this.velocity.add(knockback);
  }

  applyHit(
    knockback: Vector2 = Vector2.ZERO,
    burstId: string | null = null,
    source: HitDamageSource = 'bullet',
  ): 'chestplate_broken' | 'helmet_broken' | 'armor_grace' | 'eliminated' | 'already_out' {
    if (!this.isAlive) {
      return 'already_out';
    }
    if (burstId !== null && this.lastAbsorbedBurstId === burstId) {
      return 'armor_grace';
    }

    // Bullets can ONLY be withstood by a Chestplate (Pechera) — Helmet does NOT stop bullets!
    if (source === 'bullet') {
      if (this.hasChestplate) {
        this.hasChestplate = false;
        this.lastAbsorbedBurstId = burstId;
        this.velocity = this.velocity.add(knockback);
        return 'chestplate_broken';
      }
    } else if (source === 'impact') {
      // Thrown corpses / heavy impacts: Helmet breaks first, or Chestplate if no Helmet
      if (this.hasHelmet) {
        this.hasHelmet = false;
        this.lastAbsorbedBurstId = burstId;
        this.velocity = this.velocity.add(knockback);
        return 'helmet_broken';
      }
      if (this.hasChestplate) {
        this.hasChestplate = false;
        this.lastAbsorbedBurstId = burstId;
        this.velocity = this.velocity.add(knockback);
        return 'chestplate_broken';
      }
    } else {
      // Explosions: Chestplate or Helmet absorbs 1 blast
      if (this.hasChestplate) {
        this.hasChestplate = false;
        this.lastAbsorbedBurstId = burstId;
        this.velocity = this.velocity.add(knockback);
        return 'chestplate_broken';
      }
      if (this.hasHelmet) {
        this.hasHelmet = false;
        this.lastAbsorbedBurstId = burstId;
        this.velocity = this.velocity.add(knockback);
        return 'helmet_broken';
      }
    }

    this.isAlive = false;
    this.isFeigningDeath = false;
    this.isJetpacking = false;
    this.corpseHiddenInAbyss = false;
    this.nettedTicks = 0;
    this.isSliding = false;
    this.wallSlideSide = null;
    this.heldWeaponId = null;
    this.heldCapturedFighterId = null;
    this.carriedByFighterId = null;
    this.velocity = new Vector2(knockback.x, Math.min(knockback.y, -135));
    return 'eliminated';
  }

  eliminateByHazard(): boolean {
    this.corpseHiddenInAbyss = true;
    if (!this.isAlive) {
      return false;
    }
    this.isAlive = false;
    this.isFeigningDeath = false;
    this.hasHelmet = false;
    this.hasChestplate = false;
    this.hasJetpack = false;
    this.jetpackFuelTicks = 0;
    this.isJetpacking = false;
    this.nettedTicks = 0;
    this.isSliding = false;
    this.wallSlideSide = null;
    this.heldWeaponId = null;
    this.heldCapturedFighterId = null;
    this.carriedByFighterId = null;
    this.velocity = Vector2.ZERO;
    return true;
  }

  respawnAt(spawnPosition: Vector2, facing: FacingDirection): void {
    this.position = spawnPosition;
    this.velocity = Vector2.ZERO;
    this.facing = facing;
    this.aimPitch = 'forward';
    this.isGrounded = false;
    this.isCrouching = false;
    this.isSliding = false;
    this.wallSlideSide = null;
    this.isAlive = true;
    this.isFeigningDeath = false;
    this.corpseHiddenInAbyss = false;
    this.hasHelmet = false;
    this.hasChestplate = false;
    this.hasJetpack = false;
    this.jetpackFuelTicks = 0;
    this.isJetpacking = false;
    this.lastAbsorbedBurstId = null;
    this.stunTicks = 0;
    this.nettedTicks = 0;
    this.heldWeaponId = null;
    this.heldCapturedFighterId = null;
    this.carriedByFighterId = null;
    this.thrownByFighterId = null;
    this.thrownFighterGraceTicks = 0;
    this.dropThroughTicks = 0;
    this.coyoteTicksRemaining = 0;
    this.jumpBufferTicksRemaining = 0;
    this.tauntTicks = 0;
    this.meleeCooldownTicks = 0;
    this.meleeAnimTicks = 0;
  }
}
