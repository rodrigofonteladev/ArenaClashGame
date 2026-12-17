import { ArenaItem, MysteryBlock, SpecialChest, WeaponCrate } from '@arena/domain';
import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { ArenaRenderAssets } from './ArenaRenderAssets';
import { ITEM_BADGE_INFO } from './PixelArtItemFactory';

interface SpecialChestVisualNode {
  container: Container;
  aura: Graphics;
  sprite: Sprite;
  badgeText: Text;
}

interface WorldItemVisualNode {
  container: Container;
  aura: Graphics;
  sprite: Sprite;
  badgeText: Text;
}

interface CrateVisualNode {
  sprite: Sprite;
}

interface MysteryBlockVisualNode {
  sprite: Sprite;
}

export class ArenaItemView {
  readonly mysteryBlocksLayer = new Container();
  readonly specialChestsLayer = new Container();
  readonly cratesLayer = new Container();
  readonly itemsLayer = new Container();
  private readonly itemNodes = new Map<string, WorldItemVisualNode>();
  private readonly crateNodes = new Map<string, CrateVisualNode>();
  private readonly mysteryNodes = new Map<string, MysteryBlockVisualNode>();
  private readonly specialChestNodes = new Map<string, SpecialChestVisualNode>();

  constructor(private readonly assets: ArenaRenderAssets) {}

  resetMapItems(): void {
    this.mysteryBlocksLayer.removeChildren();
    this.specialChestsLayer.removeChildren();
    this.mysteryNodes.clear();
    this.specialChestNodes.clear();
  }

  syncMysteryBlocks(blocks: readonly MysteryBlock[], elapsedClockSec: number): void {
    const activeIds = new Set<string>();
    for (const block of blocks) {
      activeIds.add(block.id);
      let node = this.mysteryNodes.get(block.id);
      if (!node) {
        const sprite = new Sprite(this.assets.blockTextures.mysteryReady);
        sprite.scale.set(2, 2);
        node = { sprite };
        this.mysteryNodes.set(block.id, node);
        this.mysteryBlocksLayer.addChild(sprite);
      }

      node.sprite.texture = block.isReady
        ? this.assets.blockTextures.mysteryReady
        : this.assets.blockTextures.mysteryCooldown;

      const bounceOffsetY =
        block.bounceTicks > 0 ? -Math.sin((block.bounceTicks / 10) * Math.PI) * 9 : 0;
      const readyPulse =
        block.isReady && block.bounceTicks === 0 ? Math.sin(elapsedClockSec * 5) * 1.2 : 0;

      node.sprite.position.set(
        Math.round(block.bounds.x),
        Math.round(block.bounds.y + bounceOffsetY + readyPulse),
      );
    }

    for (const [id, node] of this.mysteryNodes.entries()) {
      if (!activeIds.has(id)) {
        this.mysteryBlocksLayer.removeChild(node.sprite);
        node.sprite.destroy();
        this.mysteryNodes.delete(id);
      }
    }
  }

  syncCrates(crates: readonly WeaponCrate[]): void {
    const activeIds = new Set<string>();
    for (const crate of crates) {
      if (crate.destroyed) {
        continue;
      }
      activeIds.add(crate.id);

      let node = this.crateNodes.get(crate.id);
      if (!node) {
        const sprite = new Sprite(this.assets.blockTextures.crateFull);
        sprite.anchor.set(0.5, 1.0);
        sprite.scale.set(1.85, 1.85);
        node = { sprite };
        this.crateNodes.set(crate.id, node);
        this.cratesLayer.addChild(sprite);
      }

      if (crate.hp >= 3) {
        node.sprite.texture = this.assets.blockTextures.crateFull;
      } else if (crate.hp === 2) {
        node.sprite.texture = this.assets.blockTextures.crateCrack1;
      } else {
        node.sprite.texture = this.assets.blockTextures.crateCrack2;
      }

      node.sprite.tint = crate.hitFlashTicks > 0 ? 0xff9999 : 0xffffff;
      const hitJitterX = crate.hitFlashTicks > 0 ? (Math.random() - 0.5) * 4 : 0;
      node.sprite.position.set(
        Math.round(crate.position.x + hitJitterX),
        Math.round(crate.position.y),
      );
    }

    for (const [id, node] of this.crateNodes.entries()) {
      if (!activeIds.has(id)) {
        this.cratesLayer.removeChild(node.sprite);
        node.sprite.destroy();
        this.crateNodes.delete(id);
      }
    }
  }

  syncWorldItems(items: readonly ArenaItem[], elapsedClockSec: number): void {
    const activeWorldIds = new Set<string>();

    for (const item of items) {
      if (item.consumed || item.carrierFighterId !== null) {
        continue;
      }
      activeWorldIds.add(item.id);
      const badge = ITEM_BADGE_INFO[item.kind];

      let node = this.itemNodes.get(item.id);
      if (!node) {
        const container = new Container();

        const aura = new Graphics();
        aura.ellipse(0, -10, 19, 10).fill({ color: badge.glowHex, alpha: 0.22 });
        aura.ellipse(0, -10, 19, 10).stroke({ width: 1.5, color: badge.glowHex, alpha: 0.65 });

        const sprite = new Sprite(this.assets.itemTextures[item.kind]);
        sprite.anchor.set(0.5, 0.78);
        sprite.scale.set(2.0, 2.0);

        const badgeText = new Text({
          text: badge.label,
          style: new TextStyle({
            fontFamily: 'monospace',
            fontSize: 9,
            fontWeight: 'bold',
            fill: badge.textHex,
            stroke: { color: '#000000', width: 3 },
          }),
        });
        badgeText.anchor.set(0.5, 1);
        badgeText.position.set(0, -24);

        container.addChild(aura, sprite, badgeText);
        node = { container, aura, sprite, badgeText };
        this.itemNodes.set(item.id, node);
        this.itemsLayer.addChild(container);
      }

      const hoverBob =
        item.isGrounded || item.sourceSpawnerId ? Math.sin(elapsedClockSec * 4.2) * 3 : 0;
      node.container.position.set(
        Math.round(item.position.x),
        Math.round(item.position.y - 2 + hoverBob),
      );

      if (!item.isGrounded && item.velocity.length() > 80) {
        node.sprite.rotation += 0.24 * Math.sign(item.velocity.x || 1);
        node.aura.visible = false;
      } else {
        node.sprite.rotation = 0;
        node.aura.visible = true;
      }

      if (item.pinPulled) {
        const blinkFast = Math.floor(item.fuseTicksRemaining / 5) % 2 === 0;
        node.sprite.tint = blinkFast ? 0xff4444 : 0xffffff;
        node.badgeText.text = `💣 ${(item.fuseTicksRemaining / 60).toFixed(1)}s`;
        node.badgeText.style.fill = '#ff4d4d';
      } else {
        node.sprite.tint = 0xffffff;
        node.badgeText.text = badge.label;
        node.badgeText.style.fill = badge.textHex;
      }
    }

    for (const [id, node] of this.itemNodes.entries()) {
      if (!activeWorldIds.has(id)) {
        this.itemsLayer.removeChild(node.container);
        node.container.destroy({ children: true });
        this.itemNodes.delete(id);
      }
    }
  }

  syncSpecialChests(chests: readonly SpecialChest[], elapsedClockSec: number): void {
    const activeIds = new Set<string>();
    for (const chest of chests) {
      activeIds.add(chest.id);
      let node = this.specialChestNodes.get(chest.id);
      if (!node) {
        const container = new Container();
        const aura = new Graphics();
        aura.ellipse(0, -10, 25, 13).fill({ color: 0xffd166, alpha: 0.22 });
        aura.ellipse(0, -10, 25, 13).stroke({ width: 1.8, color: 0xffd166, alpha: 0.8 });

        const sprite = new Sprite(this.assets.blockTextures.specialChestClosed);
        sprite.anchor.set(0.5, 1.0);
        sprite.scale.set(2.0, 2.0);

        const badgeText = new Text({
          text: '★ COFRE ESPECIAL (E)',
          style: new TextStyle({
            fontFamily: 'monospace',
            fontSize: 9,
            fontWeight: 'bold',
            fill: '#fde047',
            stroke: { color: '#000000', width: 3 },
          }),
        });
        badgeText.anchor.set(0.5, 1);
        badgeText.position.set(0, -28);

        container.addChild(aura, sprite, badgeText);
        node = { container, aura, sprite, badgeText };
        this.specialChestNodes.set(chest.id, node);
        this.specialChestsLayer.addChild(container);
      }

      node.container.position.set(Math.round(chest.position.x), Math.round(chest.position.y));
      if (chest.isReady) {
        node.sprite.texture = this.assets.blockTextures.specialChestClosed;
        node.aura.visible = true;
        node.aura.alpha = 0.72 + Math.sin(elapsedClockSec * 5) * 0.25;
        node.badgeText.text = '★ COFRE ESPECIAL (E)';
        node.badgeText.style.fill = '#fde047';
      } else {
        node.sprite.texture = this.assets.blockTextures.specialChestOpen;
        node.aura.visible = false;
        const secsLeft = Math.ceil(chest.cooldownTicksRemaining / 60);
        node.badgeText.text = `COFRE (${secsLeft}s)`;
        node.badgeText.style.fill = '#94a3b8';
      }
    }

    for (const [id, node] of this.specialChestNodes.entries()) {
      if (!activeIds.has(id)) {
        this.specialChestsLayer.removeChild(node.container);
        node.container.destroy({ children: true });
        this.specialChestNodes.delete(id);
      }
    }
  }
}
