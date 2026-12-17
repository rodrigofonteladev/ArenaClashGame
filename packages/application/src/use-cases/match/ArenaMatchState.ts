import {
  ArenaDoor,
  ArenaItem,
  ArenaMap,
  DEFAULT_FIGHTER_TUNING,
  DEFAULT_MATCH_CONFIG,
  Fighter,
  FighterMovementTuning,
  IRandomGenerator,
  MatchConfig,
  MysteryBlock,
  Projectile,
  SeededRandomGenerator,
  SpecialChest,
  WeaponCrate,
} from '@arena/domain';
import { PlayerInputFrame } from '../../dto/PlayerInputFrame';
import { IGameEventBus, InMemoryGameEventBus } from '../../ports/IGameEventBus';

export type RoundPhase = 'countdown' | 'fighting' | 'roundOver';

export interface ArenaMatchSessionOptions {
  readonly maps: readonly ArenaMap[];
  readonly config?: Partial<MatchConfig>;
  readonly tuning?: Partial<FighterMovementTuning>;
  readonly eventBus?: IGameEventBus;
  readonly rng?: IRandomGenerator;
}

export class ArenaMatchState {
  readonly config: MatchConfig;
  readonly tuning: FighterMovementTuning;
  readonly eventBus: IGameEventBus;
  readonly rng: IRandomGenerator;
  readonly maps: readonly ArenaMap[];
  currentMapIndex = 0;
  readonly fighters: Fighter[] = [];
  readonly items: ArenaItem[] = [];
  readonly crates: WeaponCrate[] = [];
  readonly mysteryBlocks: MysteryBlock[] = [];
  readonly doors: ArenaDoor[] = [];
  readonly specialChests: SpecialChest[] = [];
  readonly projectiles: Projectile[] = [];
  readonly spawnerCooldownTicks = new Map<string, number>();
  readonly latestInputs = new Map<string, PlayerInputFrame>();
  nextEntitySeq = 1;
  tick = 0;
  roundNumber = 1;
  phase: RoundPhase = 'countdown';
  phaseTicksRemaining: number;
  lastRoundWinnerId: string | null = null;
  tournamentWinnerId: string | null = null;

  constructor(options: ArenaMatchSessionOptions) {
    if (options.maps.length === 0) {
      throw new Error('ArenaMatchSession requires at least one ArenaMap.');
    }
    this.maps = options.maps;
    this.config = { ...DEFAULT_MATCH_CONFIG, ...options.config };
    this.tuning = { ...DEFAULT_FIGHTER_TUNING, ...options.tuning };
    this.eventBus = options.eventBus ?? new InMemoryGameEventBus();
    this.rng = options.rng ?? new SeededRandomGenerator(0xca402026);
    this.phaseTicksRemaining = this.config.roundCountdownTicks;
  }

  get currentMap(): ArenaMap {
    return this.maps[this.currentMapIndex]!;
  }
}
