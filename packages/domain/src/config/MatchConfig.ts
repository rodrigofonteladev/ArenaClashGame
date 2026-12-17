export type CharacterSpecies = 'chameleon' | 'outlaw_duck';

export interface CharacterSpeciesMeta {
  readonly id: CharacterSpecies;
  readonly displayName: string;
  readonly subtitle: string;
  readonly tauntText: string;
}

export const CHARACTER_SPECIES_CATALOG: Readonly<Record<CharacterSpecies, CharacterSpeciesMeta>> = {
  chameleon: {
    id: 'chameleon',
    displayName: 'Camaleón Táctico',
    subtitle: 'Mercenario con chaleco táctico',
    tauntText: '¡KRRK!',
  },
  outlaw_duck: {
    id: 'outlaw_duck',
    displayName: 'Pato Forajido',
    subtitle: 'Ave pistolera con sombrero y morral',
    tauntText: '¡CUAC!',
  },
};

export interface PlayerPaletteSlot {
  readonly slotIndex: number;
  readonly name: string;
  readonly tintHex: number;
  readonly cssColor: string;
}

/**
 * 8 vibrant palette variants ready out-of-the-box so scaling from
 * 4 initial players to 8 players requires zero code or asset changes.
 */
export const CHAMELEON_PALETTES: readonly PlayerPaletteSlot[] = [
  { slotIndex: 0, name: 'Original', tintHex: 0xffffff, cssColor: '#6ee748' },
  { slotIndex: 1, name: 'Cian Neón', tintHex: 0x5ce1e6, cssColor: '#5ce1e6' },
  { slotIndex: 2, name: 'Carmesí', tintHex: 0xff6b6b, cssColor: '#ff6b6b' },
  { slotIndex: 3, name: 'Ámbar Solar', tintHex: 0xffd166, cssColor: '#ffd166' },
  { slotIndex: 4, name: 'Violeta', tintHex: 0xc77dff, cssColor: '#c77dff' },
  { slotIndex: 5, name: 'Naranja Fuego', tintHex: 0xff9f43, cssColor: '#ff9f43' },
  { slotIndex: 6, name: 'Ártico', tintHex: 0xdbeafe, cssColor: '#dbeafe' },
  { slotIndex: 7, name: 'Rosa Fucsia', tintHex: 0xff70a6, cssColor: '#ff70a6' },
] as const;

export interface MatchConfig {
  /** Initial room cap: 4 players, scalable to 8+ by configuration */
  readonly maxPlayers: number;
  /** Fixed simulation tick rate (60 Hz) */
  readonly tickRateHz: number;
  /** Fixed delta time in seconds (1 / 60) */
  readonly fixedDeltaSeconds: number;
  /** Rounds required to win a tournament trophy */
  readonly roundsToWin: number;
  /** Show scoreboard intermission every N rounds */
  readonly scoreboardIntervalRounds: number;
  /** Countdown duration before a round unlocks movement/combat (in ticks) */
  readonly roundCountdownTicks: number;
  /** Delay after last fighter standing before transitioning to next arena (in ticks) */
  readonly roundEndDelayTicks: number;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  maxPlayers: 4,
  tickRateHz: 60,
  fixedDeltaSeconds: 1 / 60,
  roundsToWin: 10,
  scoreboardIntervalRounds: 5,
  roundCountdownTicks: 60, // 1.0s snappy Duck Game round start
  roundEndDelayTicks: 90, // 1.5s fast transition to next round
};
