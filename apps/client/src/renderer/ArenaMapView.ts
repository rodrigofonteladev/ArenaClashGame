import { ArenaDoor, ArenaMap, ForestTreeDecoration } from '@arena/domain';
import { Container, Graphics, Sprite } from 'pixi.js';
import type { ArenaRenderAssets } from './ArenaRenderAssets';

export class ArenaMapView {
  readonly bgLayer = new Graphics();
  readonly decorBackLayer = new Graphics();
  readonly mapLayer = new Container();
  readonly doorsLayer = new Graphics();
  readonly spawnerLayer = new Graphics();

  constructor(private readonly assets: ArenaRenderAssets) {}

  rebuildArenaVisuals(map: ArenaMap): void {
    this.mapLayer.removeChildren();
    this.doorsLayer.clear();
    this.bgLayer.clear();
    this.decorBackLayer.clear();
    this.spawnerLayer.clear();

    const activeSet = this.assets.themeTilesets[map.theme] ?? this.assets.themeTilesets.forest;

    // Deep pitch-black retro arcade sky across all arenas (matching reference screenshots!)
    this.bgLayer.rect(-400, -400, map.width + 800, map.height + 800).fill(0x020406);

    if (map.theme === 'dojo') {
      this.drawDojoBackgroundPillars(map);
    } else if (map.theme === 'crimson') {
      this.drawCrimsonBackgroundDecor(map);
    }

    // Any map can feature pixel-art trees (Forest Ruins & Dojo Fortress courtyard/garden!)
    for (const tree of map.trees) {
      this.drawPixelArtForestTree(tree, map.tileSize);
    }

    // Subtle abyss danger horizon glow
    this.bgLayer.rect(0, map.height - 6, map.width, 96).fill({ color: 0xff3b30, alpha: 0.07 });

    const ts = map.tileSize;
    const cols = Math.ceil(map.width / ts);
    const rows = Math.ceil(map.height / ts);

    const solidGrid = new Set<string>();
    for (const plat of map.platforms) {
      if (plat.kind !== 'solid') {
        continue;
      }
      const c0 = Math.round(plat.bounds.x / ts);
      const r0 = Math.round(plat.bounds.y / ts);
      const cw = Math.round(plat.bounds.width / ts);
      const rh = Math.round(plat.bounds.height / ts);
      for (let r = r0; r < r0 + rh; r++) {
        for (let c = c0; c < c0 + cw; c++) {
          solidGrid.add(`${c},${r}`);
        }
      }
    }

    const isSolidCell = (c: number, r: number): 'lower' | 'upper' =>
      solidGrid.has(`${c},${r}`) ? 'lower' : 'upper';

    for (let vy = 0; vy <= rows + 1; vy++) {
      for (let vx = 0; vx <= cols + 1; vx++) {
        const nw = isSolidCell(vx - 1, vy - 1);
        const ne = isSolidCell(vx, vy - 1);
        const sw = isSolidCell(vx - 1, vy);
        const se = isSolidCell(vx, vy);
        if (nw === 'upper' && ne === 'upper' && sw === 'upper' && se === 'upper') {
          continue;
        }
        const tex = activeSet.wang.get(`${nw}|${ne}|${sw}|${se}`);
        if (tex) {
          const tileSprite = new Sprite(tex);
          tileSprite.position.set(vx * ts - ts / 2, vy * ts - ts / 2);
          this.mapLayer.addChild(tileSprite);
        }
      }
    }

    // Theme-specific One-Way jump-through platforms
    for (const plat of map.platforms) {
      if (plat.kind !== 'oneWay') {
        continue;
      }
      if (map.theme === 'forest') {
        this.drawWoodenBranchCatwalk(plat.bounds.x, plat.bounds.y, plat.bounds.width);
      } else if (map.theme === 'dojo') {
        this.drawDojoLacqueredCatwalk(plat.bounds.x, plat.bounds.y, plat.bounds.width);
      } else if (map.theme === 'crimson') {
        this.drawCrimsonBracketCatwalk(plat.bounds.x, plat.bounds.y, plat.bounds.width);
      } else {
        const c0 = Math.round(plat.bounds.x / ts);
        const cw = Math.round(plat.bounds.width / ts);
        const yTop = plat.bounds.y - 4;
        const leftCap = new Sprite(activeSet.catwalkCaps.left);
        leftCap.position.set(c0 * ts - ts / 2, yTop);
        this.mapLayer.addChild(leftCap);
        for (let i = 0; i < cw; i++) {
          const mid = new Sprite(activeSet.catwalkCaps.mid);
          mid.position.set((c0 + i) * ts, yTop);
          this.mapLayer.addChild(mid);
        }
        const rightCap = new Sprite(activeSet.catwalkCaps.right);
        rightCap.position.set((c0 + cw) * ts - ts / 2, yTop);
        this.mapLayer.addChild(rightCap);
      }
    }

    for (const spawner of map.weaponSpawners) {
      const padColor =
        map.theme === 'forest' ? 0xa3e635 : map.theme === 'crimson' ? 0xff4d6d : 0xf59e0b;
      this.spawnerLayer
        .rect(spawner.position.x - 13, spawner.position.y - 3, 26, 3)
        .fill({ color: padColor, alpha: 0.78 });
    }
  }

  private drawCrimsonBackgroundDecor(map: ArenaMap): void {
    const g = this.decorBackLayer;
    const ts = map.tileSize;
    // Decorative purple upper dispenser pods inspired by the crimson girders reference map
    for (const mb of map.mysteryBlocks) {
      const cx = mb.bounds.x + ts / 2;
      const topY = mb.bounds.y - 14;
      g.rect(cx - 10, topY, 20, 12).fill(0x7e22ce);
      g.rect(cx - 8, topY + 2, 16, 4).fill(0xc084fc);
      g.rect(cx - 6, topY - 6, 12, 5).fill(0x94a3b8);
    }
  }

  private drawCrimsonBracketCatwalk(x: number, y: number, width: number): void {
    const g = new Graphics();
    // Crisp crimson-red top rail over bolted grey steel truss bracket
    g.rect(x - 1, y - 1, width + 2, 11).fill(0x07090d);
    g.rect(x, y, width, 3).fill(0xe11d48);
    g.rect(x + 3, y + 3, Math.max(4, width - 6), 5).fill(0x64748b);
    g.rect(x + 5, y + 4, Math.max(2, width - 10), 2).fill(0x94a3b8);
    this.mapLayer.addChild(g);
  }

  private drawDojoBackgroundPillars(map: ArenaMap): void {
    const g = this.decorBackLayer;
    const ts = map.tileSize;
    // Slender amber-orange wooden architectural support columns between dojo stories
    const pillarSpecs = [
      { col: 8, r0: 3, r1: 8 },
      { col: 29, r0: 3, r1: 8 },
      { col: 14, r0: 5, r1: 8 },
      { col: 23, r0: 5, r1: 8 },
      { col: 11, r0: 8, r1: 13 },
      { col: 26, r0: 8, r1: 13 },
      { col: 14, r0: 13, r1: 19 },
      { col: 23, r0: 13, r1: 19 },
    ];
    for (const p of pillarSpecs) {
      const px = (p.col + 0.5) * ts - 4;
      const py = p.r0 * ts;
      const ph = (p.r1 - p.r0) * ts;
      g.rect(px - 1, py, 10, ph).fill(0x07090d);
      g.rect(px, py, 8, ph).fill(0xc86d25);
      g.rect(px, py, 2.5, ph).fill(0xf59e0b);
      g.rect(px - 2, py, 12, 4).fill(0x94a3b8);
      g.rect(px - 2, py + ph - 4, 12, 4).fill(0x94a3b8);
    }
  }

  private drawDojoLacqueredCatwalk(x: number, y: number, width: number): void {
    const g = new Graphics();
    // Red-lacquered dojo top plank over timber notches & grey stone sill
    g.rect(x - 2, y - 1, width + 4, 13).fill(0x07090d);
    g.rect(x, y, width, 3).fill(0xdc2626);
    g.rect(x, y + 3, width, 4).fill(0x451a03);
    for (let rx = x + 4; rx < x + width - 4; rx += 12) {
      g.rect(rx, y + 4, 4, 3).fill(0xd97724);
    }
    g.rect(x + 2, y + 7, Math.max(4, width - 4), 4).fill(0x94a3b8);
    this.mapLayer.addChild(g);
  }

  private drawPixelArtForestTree(tree: ForestTreeDecoration, ts: number): void {
    const g = this.decorBackLayer;
    const baseCenterX = (tree.col + 0.5) * ts;
    const baseBottomY = tree.baseRow * ts;
    const trunkW = 14;
    const jogRows = tree.jogAtHeightRows ?? tree.trunkHeightRows;
    const jogOffsetPx = (tree.upperJogCols ?? 0) * ts;

    const lowerH = Math.min(jogRows, tree.trunkHeightRows) * ts;
    const lowerTopY = baseBottomY - lowerH;
    this.drawPixelTrunkRect(baseCenterX - trunkW / 2, lowerTopY, trunkW, lowerH);

    let topCenterX = baseCenterX;
    let canopyBaseY = lowerTopY;
    if (tree.upperJogCols && tree.trunkHeightRows > jogRows) {
      topCenterX = baseCenterX + jogOffsetPx;
      const minX = Math.min(baseCenterX, topCenterX) - trunkW / 2;
      const spanW = Math.abs(jogOffsetPx) + trunkW;
      this.drawPixelTrunkRect(minX, lowerTopY - 6, spanW, 12);

      const upperH = (tree.trunkHeightRows - jogRows) * ts;
      canopyBaseY = lowerTopY - upperH;
      this.drawPixelTrunkRect(topCenterX - trunkW / 2, canopyBaseY, trunkW, upperH);
    }

    const canopyW = (tree.canopyWidthCols ?? 3) * ts;
    const canopyH = (tree.canopyHeightRows ?? 3) * ts;
    const cx = topCenterX - canopyW / 2;
    const cy = canopyBaseY - canopyH + 14;
    const px = 6;

    g.rect(cx + px, cy, canopyW - px * 2, canopyH).fill(0x133814);
    g.rect(cx, cy + px, canopyW, canopyH - px * 2).fill(0x133814);
    g.rect(cx + px, cy + px, canopyW - px * 2, canopyH - px * 2).fill(0x2d7a27);

    for (let ly = cy + px; ly < cy + canopyH - px * 2; ly += px * 2) {
      for (let lx = cx + px; lx < cx + canopyW - px * 2; lx += px * 2) {
        const hash = Math.abs(Math.sin(lx * 12.9898 + ly * 78.233));
        if (hash > 0.32) {
          g.rect(lx, ly, px, px).fill(hash > 0.72 ? 0x9ce64c : 0x57b846);
        }
      }
    }
  }

  private drawPixelTrunkRect(x: number, y: number, w: number, h: number): void {
    const g = this.decorBackLayer;
    g.rect(x - 2, y, w + 4, h).fill(0x07090d);
    g.rect(x, y, w, h).fill(0xc86d25);
    g.rect(x, y, 4, h).fill(0xe48d3d);
    g.rect(x + w - 4, y, 4, h).fill(0x7c3f16);
  }

  private drawWoodenBranchCatwalk(x: number, y: number, width: number): void {
    const g = new Graphics();
    g.rect(x - 2, y - 1, width + 4, 9).fill(0x07090d);
    g.rect(x, y, width, 6).fill(0xc86d25);
    g.rect(x, y, width, 2).fill(0xe48d3d);
    g.rect(x, y + 4, width, 2).fill(0x7c3f16);

    for (let lx = x + 8; lx < x + width - 8; lx += 22) {
      g.rect(lx, y + 7, 4, 5).fill(0x2d7a27);
      g.rect(lx + 1, y + 8, 3, 3).fill(0x74d64c);
    }
    this.mapLayer.addChild(g);
  }

  syncDoors(doors: readonly ArenaDoor[]): void {
    this.doorsLayer.clear();
    const g = this.doorsLayer;

    for (const door of doors) {
      const { x, y, width, height } = door.bounds;

      // Top & bottom doorway frame sills + guide rails
      g.rect(x - 3, y - 4, width + 6, 5).fill(0x0f172a);
      g.rect(x - 2, y - 3, width + 4, 3).fill(0x64748b);
      g.rect(x - 2, y + height - 2, width + 4, 3).fill(0x475569);

      // Proximity sensor indicator LED on top lintel (green = open, cyan/red = locked/closed)
      g.rect(x + width / 2 - 2, y - 3, 4, 2).fill(door.isOpen ? 0x4ade80 : 0x38bdf8);

      if (door.isOpen) {
        // Retracted shutter tucked into top frame + subtle open doorway guide lines
        g.rect(x, y, width, 7).fill(0x07090d);
        g.rect(x + 1, y + 1, width - 2, 5).fill(0x38bdf8);
        g.rect(x + width / 2 - 1, y + 8, 2, height - 10).fill({ color: 0x38bdf8, alpha: 0.14 });
      } else {
        // Solid closed armored cyan bulkhead panel (blocks bullets & bounces ricochets!)
        g.rect(x - 1, y, width + 2, height).fill(0x07090d);
        g.rect(x, y + 1, width, height - 2).fill(0x0284c7);
        g.rect(x + 2, y + 2, width - 4, height - 4).fill(0x38bdf8);
        g.rect(x + 4, y + 4, 2, height - 8).fill(0xe0f2fe);
        // Center horizontal armor lock clasp
        const midY = y + Math.floor(height / 2);
        g.rect(x, midY - 3, width, 6).fill(0x0f172a);
        g.rect(x + 2, midY - 1, width - 4, 2).fill(0xfbbf24);
      }
    }
  }
}
