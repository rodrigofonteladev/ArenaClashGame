import { CharacterSpecies } from '../config/MatchConfig';
import { ArenaItemKind, WeaponKind } from '../entities/Weapon';

export type DomainEvent =
  | { readonly type: 'ROUND_STARTED'; readonly roundNumber: number; readonly mapId: string }
  | { readonly type: 'FIGHTER_JUMPED'; readonly fighterId: string; readonly x: number; readonly y: number }
  | { readonly type: 'FIGHTER_LANDED'; readonly fighterId: string; readonly x: number; readonly y: number }
  | {
      readonly type: 'FIGHTER_TAUNTED';
      readonly fighterId: string;
      readonly species: CharacterSpecies;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_MELEE_SWUNG';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
      readonly dirX: number;
    }
  | {
      readonly type: 'CRATE_SPAWNED';
      readonly crateId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'CRATE_DAMAGED';
      readonly crateId: string;
      readonly remainingHp: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'CRATE_BROKEN';
      readonly crateId: string;
      readonly revealedKind: ArenaItemKind;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'SPECIAL_CHEST_OPENED';
      readonly chestId: string;
      readonly fighterId: string;
      readonly grantedKind: ArenaItemKind;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'DOOR_TOGGLED';
      readonly doorId: string;
      readonly isOpen: boolean;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'MYSTERY_BLOCK_STRUCK';
      readonly blockId: string;
      readonly fighterId: string;
      readonly grantedWeapon: ArenaItemKind | null;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'ITEM_SPAWNED';
      readonly itemId: string;
      readonly kind: ArenaItemKind;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'ITEM_PICKED_UP';
      readonly fighterId: string;
      readonly itemId: string;
      readonly kind: ArenaItemKind;
    }
  | {
      readonly type: 'ITEM_THROWN';
      readonly fighterId: string;
      readonly itemId: string;
      readonly kind: ArenaItemKind;
    }
  | {
      readonly type: 'WEAPON_FIRED';
      readonly fighterId: string;
      readonly weaponKind: WeaponKind;
      readonly muzzleX: number;
      readonly muzzleY: number;
      readonly dirX: number;
      readonly dirY: number;
    }
  | {
      readonly type: 'WEAPON_DRY_CLICK';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'GRENADE_PIN_PULLED';
      readonly fighterId: string;
      readonly itemId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'EXPLOSION_TRIGGERED';
      readonly itemId: string;
      readonly x: number;
      readonly y: number;
      readonly radiusPx: number;
    }
  | {
      readonly type: 'PROJECTILE_IMPACTED_WALL';
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'PROJECTILE_RICOCHETED';
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_DISARMED';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_NETTED';
      readonly fighterId: string;
      readonly attackerFighterId: string;
      readonly durationTicks: number;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'NETTED_FIGHTER_GRABBED';
      readonly carrierFighterId: string;
      readonly capturedFighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'NETTED_FIGHTER_THROWN';
      readonly carrierFighterId: string;
      readonly capturedFighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_SLIDE_STARTED';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_FEIGN_TOGGLED';
      readonly fighterId: string;
      readonly feigning: boolean;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_GROUND_BOOSTED';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | { readonly type: 'HELMET_BROKEN'; readonly fighterId: string; readonly x: number; readonly y: number }
  | {
      readonly type: 'CHESTPLATE_BROKEN';
      readonly fighterId: string;
      readonly x: number;
      readonly y: number;
    }
  | {
      readonly type: 'FIGHTER_ELIMINATED';
      readonly fighterId: string;
      readonly attackerFighterId: string | null;
      readonly reason: 'projectile' | 'explosion' | 'abyss' | 'hit';
    }
  | {
      readonly type: 'ROUND_ENDED';
      readonly roundNumber: number;
      readonly winnerFighterId: string | null;
    }
  | {
      readonly type: 'TOURNAMENT_WON';
      readonly winnerFighterId: string;
      readonly wins: number;
    };
