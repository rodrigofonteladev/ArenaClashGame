import { CHAMELEON_PALETTES, CHARACTER_SPECIES_CATALOG, Fighter } from '@arena/domain';
import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import type { ArenaRenderAssets } from './ArenaRenderAssets';

export interface FighterVisualNode {
  container: Container;
  jetpackSprite: Sprite;
  jetpackFlame: Graphics;
  sprite: Sprite;
  chestplateSprite: Sprite;
  helmetSprite: Sprite;
  webCocoonSprite: Sprite;
  weaponSprite: Sprite;
  punchArm: Graphics;
  shadow: Graphics;
  label: Text;
  ammoText: Text;
  tauntBubble: Text;
  animTimer: number;
}

export function createFighterNode(fighter: Fighter, assets: ArenaRenderAssets): FighterVisualNode {
  const palette = CHAMELEON_PALETTES[fighter.paletteIndex % CHAMELEON_PALETTES.length]!;
  const speciesSet = assets.characterSprites[fighter.species] ?? assets.characterSprites.chameleon;
  const container = new Container();

  const shadow = new Graphics();
  shadow.ellipse(0, -1, 11, 3).fill({ color: 0x000000, alpha: 0.42 });

  const jetpackFlame = new Graphics();
  jetpackFlame.visible = false;

  const jetpackSprite = new Sprite(assets.itemTextures.jetpack);
  jetpackSprite.anchor.set(0.5, 0.5);
  jetpackSprite.visible = false;

  const sprite = new Sprite(speciesSet.idleSouth);
  sprite.anchor.set(0.5, 0.85);
  sprite.tint = palette.tintHex;

  const chestplateSprite = new Sprite(assets.itemTextures.chestplate);
  chestplateSprite.anchor.set(0.5, 0.5);
  chestplateSprite.visible = false;

  const helmetSprite = new Sprite(assets.itemTextures.helmet);
  helmetSprite.anchor.set(0.5, 0.5);
  helmetSprite.visible = false;

  const webCocoonSprite = new Sprite(assets.blockTextures.webCocoon);
  webCocoonSprite.anchor.set(0.5, 0.5);
  webCocoonSprite.scale.set(2.1, 2.1);
  webCocoonSprite.visible = false;

  const weaponSprite = new Sprite(assets.itemTextures.pistol);
  weaponSprite.anchor.set(0.24, 0.55);
  weaponSprite.visible = false;

  const punchArm = new Graphics();
  punchArm.visible = false;

  const label = new Text({
    text: fighter.displayName,
    style: new TextStyle({
      fontFamily: 'monospace',
      fontSize: 10,
      fontWeight: 'bold',
      fill: palette.cssColor,
      stroke: { color: '#000000', width: 3 },
    }),
  });
  label.anchor.set(0.5, 1);
  label.position.set(0, -47);

  const ammoText = new Text({
    text: '',
    style: new TextStyle({
      fontFamily: 'monospace',
      fontSize: 9,
      fontWeight: 'bold',
      fill: '#f8fafc',
      stroke: { color: '#000000', width: 3 },
    }),
  });
  ammoText.anchor.set(0.5, 1);
  ammoText.position.set(0, -37);
  ammoText.visible = false;

  const tauntBubble = new Text({
    text: CHARACTER_SPECIES_CATALOG[fighter.species].tauntText,
    style: new TextStyle({
      fontFamily: 'monospace',
      fontSize: 10,
      fontWeight: 'bold',
      fill: '#ffffff',
      stroke: { color: '#000000', width: 3 },
    }),
  });
  tauntBubble.anchor.set(0.5, 1);
  tauntBubble.visible = false;

  container.addChild(
    shadow,
    jetpackFlame,
    jetpackSprite,
    sprite,
    chestplateSprite,
    helmetSprite,
    webCocoonSprite,
    weaponSprite,
    punchArm,
    label,
    ammoText,
    tauntBubble,
  );
  return {
    container,
    jetpackSprite,
    jetpackFlame,
    sprite,
    chestplateSprite,
    helmetSprite,
    webCocoonSprite,
    weaponSprite,
    punchArm,
    shadow,
    label,
    ammoText,
    tauntBubble,
    animTimer: 0,
  };
}
