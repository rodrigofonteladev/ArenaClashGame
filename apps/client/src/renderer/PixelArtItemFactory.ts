import { Texture } from 'pixi.js';
import { ArenaItemKind } from '@arena/domain';

const COLOR_MAP: Readonly<Record<string, string>> = {
  '.': '', // transparent
  'K': '#07090d', // deep black outline
  'O': '#f8fafc', // pure white highlight / web silk
  'D': '#334155', // dark steel
  'M': '#64748b', // mid steel
  'L': '#cbd5e1', // bright silver steel
  'W': '#7c3f16', // dark wood
  'w': '#d97724', // bright warm orange-wood
  'C': '#22f3ff', // neon cyan laser core
  'c': '#0891b2', // deep cyan
  'P': '#e879f9', // bright neon plasma magenta
  'p': '#9333ea', // deep plasma violet
  'Y': '#ffd166', // bright gold / yellow
  'y': '#d97706', // rich amber shadow
  'G': '#2f6f28', // dark green
  'g': '#65d654', // vivid lime green
  'R': '#ff3b3b', // bright red accent
  'B': '#3b82f6', // cobalt armor blue
  'b': '#1d4ed8', // deep armor blue
};

const PISTOL_GRID = [
  '.....KKKKKKKKKKKKK..',
  '....KOOOOOOOOOOOODK.',
  '....KLLLLLLLLLLLLRK.',
  '....KMMMMMMMMMMMMDK.',
  '....KDDDDDKKKKDDDK..',
  '...KKwwwwK..K..K....',
  '..KWwwwwwK..KKKK....',
  '..KWWWWWK...........',
  '.KWWWWWWK...........',
  '.KKKKKKK............',
];

const SHOTGUN_GRID = [
  '........KKKKKKKKKKKKKKKKKKK.',
  '.......KOOOOOOOOOOOOOOOOOODK',
  '......KLLLLLLLLLLLLLLLLLLMDK',
  '.....KDDDDDDDDDDDDDDDDDDDDDK',
  '..KKKKwwwwKKKKRRRRRRKKKKKK..',
  '.KWwwwwwwwK..KwwwwwwK.......',
  'KWWWWWWWWK...KKKKKKKK.......',
  'KWWWWWWWK...................',
  'KKKKKKKK....................',
];

const SNIPER_GRID = [
  '.........KKKKKKKK.............',
  '........KOOOOOOORK............',
  '.........KKKKKKK.KKKKKKKKKKKKK',
  '....KKKKKKKKKKKKOOOOOOOOOOOOOK',
  '...KLLLLLLLLLLLLCCCCCCCCCCCCCK',
  '...KDDDDDDDDDDDDccccccccccccDK',
  '..KWwwwwwK..KKKKDDDDDDDDDDDDK.',
  '.KWWWWWWK....K..K.............',
  'KWWWWWWK.....KKKK.............',
  'KKKKKKK.......................',
];

const MAGNUM_GRID = [
  '.....KKKKKKKKKKKKKKKKKKK..',
  '....KOOOOOOOOOOOOOOOOOORK.',
  '....KLLLLYYYYYYLLLLLLLLDK.',
  '...KKDDDDYYYYYYDDDDDDDDK..',
  '..KWwwwwKDDDDDDKKKKKKK....',
  '.KWwwwwWK..K..K...........',
  '.KWWWWWK...KKKK...........',
  'KWWWWWWK..................',
  'KKKKKKK...................',
];

const PLASMA_GRID = [
  '......KKKKKKKKKKKKKKKKK...',
  '.....KOOOOOOOOOOOOOOOOPK..',
  '....KDDDDPPPPPPPPPPPPPPPK.',
  '...KDDDDDppppppppppppppDK.',
  '..KKLLLLKKKKDDDDDDDDKKKK..',
  '.KDDDDDK...K..K..KDDD.....',
  '.KDDDDK....KKKK..KKKK.....',
  '.KKKKK....................',
];

const NETGUN_GRID = [
  '.................KKKKK.',
  '.....KKKKKKKKKKKKOOOOOK',
  '....KgggggggggggOOKOOOK',
  '...KGGGGGGGGGGGGOOKOOK.',
  '..KKYYYYKKKKDDDDKOOKOO.',
  '.KWwwwwwK..K..K..KKKKK.',
  'KWWWWWWK...KKKK........',
  'KKKKKKK................',
];

const GRENADE_GRID = [
  '.....KKKKKK.....',
  '....KYYYYYYK....',
  '.....KDDDDK.KKK.',
  '...KKggggggKKKK.',
  '..KgOgggggggGGK.',
  '.KggggggggggggGK',
  '.KgggGGGGGGgggGK',
  '.KggggggggggggGK',
  '..KGGGGGGGGGGGK.',
  '..KYYYYYYYYYYYK.',
  '...KKKKKKKKKKK..',
];

const GRENADE_LAUNCHER_GRID = [
  '........KKKKKK.KKKKKKKKKK.',
  '.......KOOOOOOKOOOOOOOOORK',
  '......KLLLLLLLKDDDDDDDDMRK',
  '..KKKKKMRRRRRMKDDDDDDDDDDK',
  '.KwwwwKMRYYYRMKKKKKKKKKKK.',
  'KWwwwwKMMMMMMMK..K..K.....',
  'KWWWWWK.KKKKKK...KKKK.....',
  'KWWWWK....................',
  'KKKKK.....................',
];

const RICOCHET_REVOLVER_GRID = [
  '......KKKKKKKKKKKKKKKKKKK.',
  '.....KYYYYYYYYCCCCCCCCCCOK',
  '....KYYYYYYYYYccccccccccCK',
  '...KKyyyyDDDDDYYYYYYYYYYDK',
  '..KWwwwwKDDDDDKKKKKKKKKK..',
  '.KWwwwwWK..K..K...........',
  '.KWWWWWK...KKKK...........',
  'KWWWWWWK..................',
  'KKKKKKK...................',
];

const HELMET_GRID = [
  '....KKKKKKKKKK....',
  '..KKOOOOOOOOOOKK..',
  '.KOOLLLLLLLLLLLMK.',
  'KOLLLLMMMMMMMMMMMK',
  'KLLLLMMMMMMMMMMMMK',
  'KYYYYYYDDDDYYYYYYK',
  'KDDDDDDDDDDDDDDDDK',
  '.KKKKK......KKKKK.',
];

const CHESTPLATE_GRID = [
  '..KKKK......KKKK..',
  '.KBBBBKKKKKKBBBBK.',
  'KBOOOOBBBBBBOOOOBK',
  'KBLLLLBBBBBBLLLLBK',
  'KBBBBBBYYYYBBBBBBK',
  '.KbbbbbbYYbbbbbbK.',
  '.KbbbbbbbbbbbbbbK.',
  '..KDDDDDDDDDDDDK..',
  '...KKKKKKKKKKKK...',
];

const JETPACK_GRID = [
  '..KKKK..KKKK..',
  '.KOOOOKKOOOOK.',
  '.KLLLLKKLLLLK.',
  '.KRRRRYYRRRRK.',
  '.KLLLLYYLLLLK.',
  '.KMMMMMMMMMMK.',
  '.KDDDDKKDDDDK.',
  '..KYYK..KYYK..',
  '..KKKK..KKKK..',
];

/** 18x18 Sticky Spiderweb / Net Cocoon Overlay wrapped over netted fighters */
const WEB_COCOON_GRID = [
  '....KK......KK....',
  '..KKOOKKKKKKOOKK..',
  '.KOO..KOOOOK..OOK.',
  '.KO.KKO....OKK.OK.',
  'KKOKOO..KK..OOKOKK',
  'KOOO..KKOOKK..OOOK',
  'KO..KKOO..OOKK..OK',
  'KOOOO..K..K..OOOOK',
  'KK..KKOOOOOOKK..KK',
  'KOOOO..K..K..OOOOK',
  'KO..KKOO..OOKK..OK',
  'KOOO..KKOOKK..OOOK',
  'KKOKOO..KK..OOKOKK',
  '.KO.KKO....OKK.OK.',
  '.KOO..KOOOOK..OOK.',
  '..KKOOKKKKKKOOKK..',
  '....KK......KK....',
];

const CRATE_FULL_GRID = [
  'KKKKKKKKKKKKKKKK',
  'KYYYYwwwwwwYYYYK',
  'KYWWwwwwwwwwWWYK',
  'KwwwwWWwwwwwwwwK',
  'KwwwwwWWwwwwwwwK',
  'KwwwwwwWWwOOOOwK',
  'KwwwwOOOOWOOOOwK',
  'KwwwwOOWWWwKKwwK',
  'KwwwwKKwwwWWwwwK',
  'KwwwwwwwwwwwWWwK',
  'KwwwwwwwwwwwwWWK',
  'KwwwwwwwwwwwwwwK',
  'KwwwwwwwwwwwwwwK',
  'KYWWwwwwwwwwWWYK',
  'KYYYYwwwwwwYYYYK',
  'KKKKKKKKKKKKKKKK',
];

const CRATE_CRACK1_GRID = [
  'KKKKKKKKKKKKKKKK',
  'KYYYYwwKwwwYYYYK',
  'KYWWwwwKwwwwWWYK',
  'KwwwwWWwKwwwwwwK',
  'KwwwwwWWKwwwwwwK',
  'KwwwwwwWKOOOOOwK',
  'KwwwwOOOOWOOOOwK',
  'KwwwwOOWWWwKKwwK',
  'KwwwwKKwwwKWwwwK',
  'KwwwwwwwwwwKWWwK',
  'KwwwwwwwwwwwKWWK',
  'KwwwwwwwwwwwwwwK',
  'KwwwwwwwwwwwwwwK',
  'KYWWwwwwwwwwWWYK',
  'KYYYYwwwwwwYYYYK',
  'KKKKKKKKKKKKKKKK',
];

const CRATE_CRACK2_GRID = [
  'KKKKKKKKKKKKKKKK',
  'KYYYYwwKwwwYYYYK',
  'KYWWwwwKwwwwWWYK',
  'KwwKwwWwKwwwKwwK',
  'KwwwKwWWKwwKwwwK',
  'KwwwwKwWKOKOOOwK',
  'KwwwwOKOOWOOOOwK',
  'KwwwwOOKWWwKKwwK',
  'KwwwwKKKwwKWwwwK',
  'KwwwwKwwwwwKWWwK',
  'KwwwKwwwwwwwKWWK',
  'KwwKwwwwwwKwwwwK',
  'KwwwwwwwwKwwwwwK',
  'KYWWwwwwKwwwWWYK',
  'KYYYYwwwwwwYYYYK',
  'KKKKKKKKKKKKKKKK',
];

const SPECIAL_CHEST_CLOSED_GRID = [
  '..KKKKKKKKKKKKKKKK..',
  '.KYYYYYYYYYYYYYYYYK.',
  'KYOOOOYYYYYYYYOOOOYK',
  'KYYYYRRRRRRRRRRYYYYK',
  'KKKKKKKKKKKKKKKKKKKK',
  'KYYYYYYYKKKKYYYYYYYK',
  'KYRRRRRKOCCOKRRRRRYK',
  'KYRRRRRKOCCOKRRRRRYK',
  'KYyyyyyyKKKKyyyyyyYK',
  'KYRRRRRRRRRRRRRRRRYK',
  'KYYYYYYYYYYYYYYYYYYK',
  '.KKKKKKKKKKKKKKKKKK.',
];

const SPECIAL_CHEST_OPEN_GRID = [
  '.KKKKKKKKKKKKKKKKKK.',
  'KYYYYRRRRRRRRRRYYYYK',
  'KYyyyyyyyyyyyyyyyyYK',
  'KKKKKKKKKKKKKKKKKKKK',
  '.KDDDDDDDDDDDDDDDDK.',
  '.KDDKKKKKKKKKKKKDDK.',
  'KKKKKKKKKKKKKKKKKKKK',
  'KYYYYYYYKKKKYYYYYYYK',
  'KYRRRRRKDDDDKRRRRRYK',
  'KYyyyyyyKKKKyyyyyyYK',
  'KYYYYYYYYYYYYYYYYYYK',
  '.KKKKKKKKKKKKKKKKKK.',
];

const MYSTERY_READY_GRID = [
  'KKKKKKKKKKKKKKKK',
  'KOOOOOOOOOOOOOOK',
  'KOKYYYYYYYYYYKOK',
  'KYYYYOOOOOOYYYYK',
  'KYYYOOyyyyOOYYYK',
  'KYYYOOyYYYYOOYYK',
  'KYYYYYyYYOOOyYYK',
  'KYYYYYYYOOyYYYYK',
  'KYYYYYYYOOyYYYYK',
  'KYYYYYYYYyYYYYYK',
  'KYYYYYYYOOYYYYYK',
  'KYYYYYYYOOyYYYYK',
  'KYYYYYYYYyYYYYYK',
  'KOKyyyyyyyyyyKOK',
  'KyyyyyyyyyyyyyyK',
  'KKKKKKKKKKKKKKKK',
];

const MYSTERY_COOLDOWN_GRID = [
  'KKKKKKKKKKKKKKKK',
  'KLLLLLLLLLLLLLLK',
  'KLKMMMMMMMMMMKLK',
  'KMMMMMMMMMMMMMMK',
  'KMMMMDDDDDDMMMMK',
  'KMMMDDMMMMDDMMMK',
  'KMMMMMMMDDMMMMMK',
  'KMMMMMMDDMMMMMMK',
  'KMMMMMMDDMMMMMMK',
  'KMMMMMMMMMMMMMMK',
  'KMMMMMMDDMMMMMMK',
  'KMMMMMMDDMMMMMMK',
  'KMMMMMMMMMMMMMMK',
  'KLKDDDDDDDDDDKLK',
  'KDDDDDDDDDDDDDDK',
  'KKKKKKKKKKKKKKKK',
];

function buildPixelArtTexture(rows: readonly string[]): Texture {
  const height = rows.length;
  const width = Math.max(...rows.map((r) => r.length));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, width, height);

  for (let y = 0; y < height; y++) {
    const row = rows[y]!;
    for (let x = 0; x < row.length; x++) {
      const ch = row[x]!;
      const hex = COLOR_MAP[ch];
      if (hex) {
        ctx.fillStyle = hex;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  const tex = Texture.from(canvas);
  tex.source.scaleMode = 'nearest';
  return tex;
}

export interface ArenaBlockTextures {
  readonly crateFull: Texture;
  readonly crateCrack1: Texture;
  readonly crateCrack2: Texture;
  readonly specialChestClosed: Texture;
  readonly specialChestOpen: Texture;
  readonly mysteryReady: Texture;
  readonly mysteryCooldown: Texture;
  readonly webCocoon: Texture;
}

export function createPixelArtItemTextures(): Record<ArenaItemKind, Texture> {
  return {
    pistol: buildPixelArtTexture(PISTOL_GRID),
    shotgun: buildPixelArtTexture(SHOTGUN_GRID),
    sniper: buildPixelArtTexture(SNIPER_GRID),
    magnum: buildPixelArtTexture(MAGNUM_GRID),
    plasma: buildPixelArtTexture(PLASMA_GRID),
    netgun: buildPixelArtTexture(NETGUN_GRID),
    grenade: buildPixelArtTexture(GRENADE_GRID),
    grenade_launcher: buildPixelArtTexture(GRENADE_LAUNCHER_GRID),
    ricochet_revolver: buildPixelArtTexture(RICOCHET_REVOLVER_GRID),
    helmet: buildPixelArtTexture(HELMET_GRID),
    chestplate: buildPixelArtTexture(CHESTPLATE_GRID),
    jetpack: buildPixelArtTexture(JETPACK_GRID),
  };
}

export function createPixelArtBlockTextures(): ArenaBlockTextures {
  return {
    crateFull: buildPixelArtTexture(CRATE_FULL_GRID),
    crateCrack1: buildPixelArtTexture(CRATE_CRACK1_GRID),
    crateCrack2: buildPixelArtTexture(CRATE_CRACK2_GRID),
    specialChestClosed: buildPixelArtTexture(SPECIAL_CHEST_CLOSED_GRID),
    specialChestOpen: buildPixelArtTexture(SPECIAL_CHEST_OPEN_GRID),
    mysteryReady: buildPixelArtTexture(MYSTERY_READY_GRID),
    mysteryCooldown: buildPixelArtTexture(MYSTERY_COOLDOWN_GRID),
    webCocoon: buildPixelArtTexture(WEB_COCOON_GRID),
  };
}

export const ITEM_BADGE_INFO: Readonly<
  Record<
    ArenaItemKind,
    { readonly label: string; readonly glowHex: number; readonly textHex: string }
  >
> = {
  pistol: { label: 'PISTOLA', glowHex: 0xe2e8f0, textHex: '#f8fafc' },
  shotgun: { label: 'ESCOPETA', glowHex: 0xfb923c, textHex: '#fdba74' },
  sniper: { label: 'LÁSER', glowHex: 0x22f3ff, textHex: '#67e8f9' },
  magnum: { label: 'MAGNUM', glowHex: 0xfacc15, textHex: '#fef08a' },
  plasma: { label: 'PLASMA', glowHex: 0xe879f9, textHex: '#f5d0fe' },
  netgun: { label: 'REDES', glowHex: 0xa3e635, textHex: '#d9f99d' },
  grenade: { label: 'GRANADA', glowHex: 0x65d654, textHex: '#bef264' },
  grenade_launcher: { label: 'LANZAGRANADAS', glowHex: 0xf97316, textHex: '#fdba74' },
  ricochet_revolver: { label: 'REBOTE ★', glowHex: 0x22f3ff, textHex: '#67e8f9' },
  helmet: { label: 'CASCO', glowHex: 0xffd166, textHex: '#fde047' },
  chestplate: { label: 'PECHERA', glowHex: 0x3b82f6, textHex: '#93c5fd' },
  jetpack: { label: 'JETPACK', glowHex: 0xf97316, textHex: '#fed7aa' },
};
