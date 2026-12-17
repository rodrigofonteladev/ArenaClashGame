import { ArenaItemKind, ArenaVisualTheme, CharacterSpecies } from '@arena/domain';
import { Assets, Rectangle, Texture } from 'pixi.js';
import {
  ArenaBlockTextures,
  createPixelArtBlockTextures,
  createPixelArtItemTextures,
} from './PixelArtItemFactory';

interface SpritesheetLayoutJson {
  spritesheet: {
    cell_size: { width: number; height: number };
    columns: number;
    rows: Array<{
      row: number;
      type: 'rotations' | 'animation';
      frame_count: number;
      directions?: string[];
      animation?: string;
    }>;
  };
}

interface TilesetMetadataJson {
  tileset_data: {
    tiles: Array<{
      name: string;
      corners: {
        NW: 'upper' | 'lower';
        NE: 'upper' | 'lower';
        SW: 'upper' | 'lower';
        SE: 'upper' | 'lower';
      };
      bounding_box: { x: number; y: number; width: number; height: number };
    }>;
  };
}

interface LoadedThemeTileset {
  wang: Map<string, Texture>;
  catwalkCaps: { left: Texture; mid: Texture; right: Texture };
}

interface LoadedCharacterSprites {
  idleEast: Texture;
  idleSouth: Texture;
  runEast: Texture[];
  slideEast: Texture[];
  wallSlideEast: Texture[];
  knockedOutEast: Texture;
}

export class ArenaRenderAssets {
  characterSprites!: Record<CharacterSpecies, LoadedCharacterSprites>;
  itemTextures!: Record<ArenaItemKind, Texture>;
  blockTextures!: ArenaBlockTextures;
  themeTilesets!: Record<ArenaVisualTheme, LoadedThemeTileset>;

  private async loadCharacterSheet(
    pngUrl: string,
    jsonUrl: string,
  ): Promise<LoadedCharacterSprites> {
    const [sheetTex, layoutRes] = await Promise.all([Assets.load<Texture>(pngUrl), fetch(jsonUrl)]);
    sheetTex.source.scaleMode = 'nearest';
    const layout = (await layoutRes.json()) as SpritesheetLayoutJson;
    const cw = layout.spritesheet.cell_size.width;
    const ch = layout.spritesheet.cell_size.height;

    const idleSouth = new Texture({
      source: sheetTex.source,
      frame: new Rectangle(0 * cw, 0, cw, ch),
    });
    const idleEast = new Texture({
      source: sheetTex.source,
      frame: new Rectangle(2 * cw, 0, cw, ch),
    });

    const extractAnimRow = (animName: string): Texture[] => {
      const rowInfo = layout.spritesheet.rows.find((r) => r.animation === animName);
      if (!rowInfo) {
        return [];
      }
      const frames: Texture[] = [];
      for (let i = 0; i < rowInfo.frame_count; i++) {
        frames.push(
          new Texture({
            source: sheetTex.source,
            frame: new Rectangle(i * cw, rowInfo.row * ch, cw, ch),
          }),
        );
      }
      return frames;
    };

    const runEast = extractAnimRow('run');
    const rawImg = sheetTex.source.resource as CanvasImageSource;
    const composed = this.composeDistinctSlidePoses(rawImg, cw, ch, layout);

    return {
      idleEast,
      idleSouth,
      runEast: runEast.length > 0 ? runEast : [idleEast],
      slideEast: composed.groundSlideFrames,
      wallSlideEast: composed.wallSlideFrames,
      knockedOutEast: composed.knockedOutFrame,
    };
  }

  private composeDistinctSlidePoses(
    sheetImg: CanvasImageSource,
    cw: number,
    ch: number,
    layout: SpritesheetLayoutJson,
  ): {
    groundSlideFrames: Texture[];
    wallSlideFrames: Texture[];
    knockedOutFrame: Texture;
  } {
    const eastCol = 2; // Facing right (outward)
    const westCol = 6; // Facing left (pressing into wall behind)
    const slideRowInfo = layout.spritesheet.rows.find((r) => r.animation === 'slide');
    const slideRowY = slideRowInfo ? slideRowInfo.row * ch : ch;

    // --- 1. Ground Baseball Slide (2 animated frames for lively floor-skid) ---
    const groundSlideFrames: Texture[] = [0, 1].map((frameIdx) => {
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      const srcCol = slideRowInfo ? Math.min(frameIdx + 2, slideRowInfo.frame_count - 1) : eastCol;
      const srcY = slideRowInfo ? slideRowY : 0;

      // Draw lower torso & legs reclined far back (-58 deg) low along the floor (y ~ 50)
      ctx.save();
      ctx.translate(cw * 0.5 + 3, ch * 0.75);
      ctx.rotate(-1.02);
      ctx.drawImage(
        sheetImg,
        srcCol * cw,
        srcY + Math.floor(ch * 0.44),
        cw,
        Math.ceil(ch * 0.56),
        -cw * 0.5,
        -ch * 0.22,
        cw,
        Math.ceil(ch * 0.56),
      );
      ctx.restore();

      // Draw upper head/hat/eyes lowered (+11px) and slightly reclined (-16 deg) looking straight ahead!
      ctx.save();
      ctx.translate(cw * 0.5 - 5, ch * 0.58 + frameIdx);
      ctx.rotate(-0.26);
      ctx.drawImage(
        sheetImg,
        eastCol * cw,
        0,
        cw,
        Math.ceil(ch * 0.53),
        -cw * 0.5,
        -ch * 0.42,
        cw,
        Math.ceil(ch * 0.53),
      );
      ctx.restore();

      const tex = Texture.from(canvas);
      tex.source.scaleMode = 'nearest';
      return tex;
    });

    // --- 2. Wall-Cling / Wall-Slide Pose (2 animated frames) ---
    const wallSlideFrames: Texture[] = [0, 1].map((frameIdx) => {
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      // Lower body & gripping arms/feet from 'west' (col 6) pressed against the left wall!
      const headSplitY = Math.floor(ch * 0.51);
      ctx.drawImage(
        sheetImg,
        westCol * cw,
        headSplitY,
        cw,
        ch - headSplitY,
        -5,
        headSplitY - 3 + frameIdx,
        cw,
        ch - headSplitY,
      );

      // Head from 'east' (col 2) turned over the shoulder looking outward into the arena!
      ctx.drawImage(sheetImg, eastCol * cw, 0, cw, headSplitY + 2, -4, -1, cw, headSplitY + 2);

      const tex = Texture.from(canvas);
      tex.source.scaleMode = 'nearest';
      return tex;
    });

    // --- 3. Flat Horizontal Knocked-Out / Feigning-Death Floor Pose ---
    // Identical pixel-snapped horizontal sprite lying flat on back right on the floor line (y ~ 57)
    const koCanvas = document.createElement('canvas');
    koCanvas.width = cw;
    koCanvas.height = ch;
    const koCtx = koCanvas.getContext('2d')!;
    koCtx.imageSmoothingEnabled = false;
    koCtx.save();
    // Place horizontal body flat along bottom anchor (0.85 * 68 = 57.8px)
    koCtx.translate(cw * 0.5, ch * 0.72);
    koCtx.rotate(-Math.PI / 2);
    koCtx.drawImage(sheetImg, eastCol * cw, 0, cw, ch, -cw * 0.5, -ch * 0.5, cw, ch);
    koCtx.restore();
    const knockedOutFrame = Texture.from(koCanvas);
    knockedOutFrame.source.scaleMode = 'nearest';

    return { groundSlideFrames, wallSlideFrames, knockedOutFrame };
  }

  private async loadThemeTileset(folder: string): Promise<LoadedThemeTileset> {
    const [tilesetTex, tilesetMetaRes] = await Promise.all([
      Assets.load<Texture>(`/assets/tilesets/${folder}/tileset.png`),
      fetch(`/assets/tilesets/${folder}/metadata.json`),
    ]);
    tilesetTex.source.scaleMode = 'nearest';

    const wang = new Map<string, Texture>();
    const tilesetMeta = (await tilesetMetaRes.json()) as TilesetMetadataJson;
    for (const tile of tilesetMeta.tileset_data.tiles) {
      const key = `${tile.corners.NW}|${tile.corners.NE}|${tile.corners.SW}|${tile.corners.SE}`;
      const bb = tile.bounding_box;
      wang.set(
        key,
        new Texture({
          source: tilesetTex.source,
          frame: new Rectangle(bb.x, bb.y, bb.width, bb.height),
        }),
      );
    }

    const topLeftFull = wang.get('upper|upper|upper|lower')!;
    const topMidFull = wang.get('upper|upper|lower|lower')!;
    const topRightFull = wang.get('upper|upper|lower|upper')!;

    return {
      wang,
      catwalkCaps: {
        left: new Texture({
          source: tilesetTex.source,
          frame: new Rectangle(topLeftFull.frame.x, topLeftFull.frame.y + 12, 32, 16),
        }),
        mid: new Texture({
          source: tilesetTex.source,
          frame: new Rectangle(topMidFull.frame.x, topMidFull.frame.y + 12, 32, 16),
        }),
        right: new Texture({
          source: tilesetTex.source,
          frame: new Rectangle(topRightFull.frame.x, topRightFull.frame.y + 12, 32, 16),
        }),
      },
    };
  }

  async load(): Promise<void> {
    this.itemTextures = createPixelArtItemTextures();
    this.blockTextures = createPixelArtBlockTextures();
    const [chameleonSprites, duckSprites, industrialSet, forestSet, crimsonSet, dojoSet] =
      await Promise.all([
        this.loadCharacterSheet(
          '/assets/characters/chameleon/Tactical_Chameleon-Idle.png',
          '/assets/characters/chameleon/Tactical_Chameleon-Idle.json',
        ),
        this.loadCharacterSheet(
          '/assets/characters/outlaw_duck/Outlaw_Duck-Idle.png',
          '/assets/characters/outlaw_duck/Outlaw_Duck-Idle.json',
        ),
        this.loadThemeTileset('industrial'),
        this.loadThemeTileset('forest'),
        this.loadThemeTileset('crimson'),
        this.loadThemeTileset('dojo'),
      ]);

    this.characterSprites = {
      chameleon: chameleonSprites,
      outlaw_duck: duckSprites,
    };

    this.themeTilesets = {
      industrial: industrialSet,
      forest: forestSet,
      crimson: crimsonSet,
      dojo: dojoSet,
    };
  }
}
