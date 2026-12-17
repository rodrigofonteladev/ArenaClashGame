import type { CharacterSpecies } from '@arena/domain';

export type BotRosterMode = 'mixed' | 'outlaw_duck' | 'chameleon';

export interface SavedCharacterPrefs {
  p1Species: CharacterSpecies;
  p1PaletteIndex: number;
  botRoster: BotRosterMode;
}

const CHAR_PREFS_KEY = 'camo_clash_character_v1';
const NAME_KEY = 'camo_clash_name_v1';

export function loadCharacterPrefs(): SavedCharacterPrefs {
  try {
    const raw = localStorage.getItem(CHAR_PREFS_KEY);
    if (!raw) {
      return { p1Species: 'outlaw_duck', p1PaletteIndex: 0, botRoster: 'mixed' };
    }
    const parsed = JSON.parse(raw) as Partial<SavedCharacterPrefs>;
    return {
      p1Species: parsed.p1Species === 'chameleon' ? 'chameleon' : 'outlaw_duck',
      p1PaletteIndex: typeof parsed.p1PaletteIndex === 'number' ? parsed.p1PaletteIndex : 0,
      botRoster:
        parsed.botRoster === 'outlaw_duck' || parsed.botRoster === 'chameleon'
          ? parsed.botRoster
          : 'mixed',
    };
  } catch {
    return { p1Species: 'outlaw_duck', p1PaletteIndex: 0, botRoster: 'mixed' };
  }
}

export function saveCharacterPrefs(prefs: SavedCharacterPrefs): void {
  try {
    localStorage.setItem(CHAR_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlayerName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function savePlayerName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // Ignore storage quota errors
  }
}
