import {
  ArenaDoor,
  ArenaItem,
  ArenaMap,
  CHAMELEON_PALETTES,
  CHARACTER_SPECIES_CATALOG,
  CharacterSpecies,
  Fighter,
  isWeaponKind,
  MAX_JETPACK_FUEL_TICKS,
  segmentIntersectsAABB,
  Vector2,
  WEAPON_SPECS,
} from '@arena/domain';
import { Container, Graphics } from 'pixi.js';
import type { ArenaEffects } from './ArenaEffects';
import type { ArenaRenderAssets } from './ArenaRenderAssets';
import { ITEM_BADGE_INFO } from './PixelArtItemFactory';

import { createFighterNode, FighterVisualNode } from './createFighterNode';

export class ArenaFighterView {
  readonly laserLayer = new Graphics();
  readonly fightersLayer = new Container();
  private readonly fighterNodes = new Map<string, FighterVisualNode>();

  constructor(
    private readonly assets: ArenaRenderAssets,
    private readonly effects: ArenaEffects,
  ) {}

  locateFighter(id: string): { x: number; y: number } | undefined {
    return this.fighterNodes.get(id)?.container;
  }

  syncFighters(
    map: ArenaMap,
    doors: readonly ArenaDoor[],
    fighters: readonly Fighter[],
    items: readonly ArenaItem[],
    dtSeconds: number,
    elapsedClockSec: number,
  ): void {
    this.laserLayer.clear();
    const activeIds = new Set<string>();
    const itemById = new Map(items.map((it) => [it.id, it]));
    const fighterById = new Map(fighters.map((f) => [f.id, f]));

    for (const fighter of fighters) {
      activeIds.add(fighter.id);
      let node = this.fighterNodes.get(fighter.id);
      if (!node) {
        node = createFighterNode(fighter, this.assets);
        this.fighterNodes.set(fighter.id, node);
        this.fightersLayer.addChild(node.container);
      }

      // Keep eliminated corpses visible on platforms until they fall into the abyss!
      node.container.visible = !fighter.corpseHiddenInAbyss;
      if (fighter.corpseHiddenInAbyss) {
        continue;
      }

      const speciesSet =
        this.assets.characterSprites[fighter.species] ?? this.assets.characterSprites.chameleon;
      const palette = CHAMELEON_PALETTES[fighter.paletteIndex % CHAMELEON_PALETTES.length]!;
      node.sprite.tint = palette.tintHex;
      node.label.text = fighter.displayName;
      node.label.style.fill =
        fighter.species === 'outlaw_duck' && palette.slotIndex === 0 ? '#f8fafc' : palette.cssColor;
      node.tauntBubble.text = CHARACTER_SPECIES_CATALOG[fighter.species].tauntText;

      const animState = fighter.getAnimationState();
      const dirSign = fighter.facing === 'right' ? 1 : -1;
      const isKnockedOutPose = animState === 'knockedOut';

      const punchLungeOffsetX =
        !isKnockedOutPose && fighter.meleeAnimTicks >= 4 && fighter.meleeAnimTicks <= 9
          ? dirSign * 3
          : !isKnockedOutPose && fighter.meleeAnimTicks >= 10
            ? -dirSign * 1
            : 0;

      const wallFlushOffsetX =
        animState === 'wallSlide' ? (fighter.wallSlideSide === 'left' ? -2 : 2) : 0;
      node.container.position.set(
        Math.round(fighter.position.x + wallFlushOffsetX + punchLungeOffsetX),
        Math.round(fighter.position.y),
      );

      const hasDedicatedSlide = speciesSet.slideEast.length > 0;
      const hasDedicatedWallSlide = speciesSet.wallSlideEast.length > 0;

      if (isKnockedOutPose) {
        node.animTimer = 0;
        node.sprite.texture = speciesSet.knockedOutEast;
      } else if (animState === 'slide' && hasDedicatedSlide) {
        node.animTimer += dtSeconds * 10;
        const frameIdx = Math.floor(node.animTimer) % speciesSet.slideEast.length;
        node.sprite.texture = speciesSet.slideEast[frameIdx]!;
      } else if (animState === 'wallSlide' && hasDedicatedWallSlide) {
        node.animTimer += dtSeconds * 7;
        const frameIdx = Math.floor(node.animTimer) % speciesSet.wallSlideEast.length;
        node.sprite.texture = speciesSet.wallSlideEast[frameIdx]!;
      } else if (animState === 'crouch') {
        node.animTimer = 0;
        node.sprite.texture = speciesSet.idleEast;
      } else if (animState === 'run') {
        node.animTimer += dtSeconds * 14;
        const frameIdx = Math.floor(node.animTimer) % speciesSet.runEast.length;
        node.sprite.texture = speciesSet.runEast[frameIdx]!;
      } else if (animState === 'jump') {
        node.sprite.texture = speciesSet.runEast[1] ?? speciesSet.idleEast;
      } else if (animState === 'fall') {
        node.sprite.texture = speciesSet.runEast[4] ?? speciesSet.idleEast;
      } else {
        node.animTimer = 0;
        node.sprite.texture = speciesSet.idleEast;
      }

      const isLow = animState === 'crouch' || animState === 'slide' || animState === 'netted';
      const isCarriedAlive = fighter.isBeingCarried && fighter.isAlive;
      const squashY = isCarriedAlive
        ? 0.86
        : animState === 'crouch' || animState === 'netted'
          ? 0.75
          : 1.0;
      const stretchX = isCarriedAlive
        ? 1.05
        : animState === 'crouch' || animState === 'netted'
          ? 1.13
          : 1.0;
      node.sprite.scale.set(dirSign * stretchX, squashY);

      const punchTilt =
        !isKnockedOutPose && fighter.meleeAnimTicks >= 4 && fighter.meleeAnimTicks <= 9
          ? dirSign * 0.09
          : 0;
      node.sprite.rotation = isCarriedAlive ? dirSign * 1.32 : punchTilt;
      node.sprite.alpha = fighter.stunTicks > 0 && fighter.stunTicks % 4 < 2 ? 0.55 : 1.0;
      node.shadow.visible = !fighter.isBeingCarried && animState !== 'wallSlide';
      node.shadow.scale.set(isKnockedOutPose ? 1.5 : 1, 1);

      // Hide the name tag and weapon while lying motionless.
      node.label.visible = !isKnockedOutPose;
      if (isKnockedOutPose) {
        node.webCocoonSprite.visible = false;
        node.punchArm.visible = false;
        node.jetpackFlame.visible = false;
        node.jetpackSprite.visible = fighter.hasJetpack;
        if (fighter.hasJetpack) {
          node.jetpackSprite.scale.set(dirSign * 1.3, 1.3);
          node.jetpackSprite.position.set(0, -5);
        }
        node.chestplateSprite.visible = fighter.hasChestplate;
        if (fighter.hasChestplate) {
          node.chestplateSprite.scale.set(dirSign * 1.25, 1.25);
          node.chestplateSprite.position.set(-dirSign * 2, -9);
        }
        node.helmetSprite.visible = fighter.hasHelmet;
        if (fighter.hasHelmet) {
          node.helmetSprite.scale.set(dirSign * 1.35, 1.35);
          node.helmetSprite.position.set(-dirSign * 14, -10);
        }
        node.weaponSprite.visible = false;
        node.ammoText.visible = false;
        node.tauntBubble.visible = false;
        continue;
      }

      // Jetpack back mount + thruster flame + billowing smoke trail!
      node.jetpackSprite.visible = fighter.hasJetpack;
      node.jetpackFlame.visible = fighter.hasJetpack && fighter.isJetpacking;
      if (fighter.hasJetpack) {
        const jpX = animState === 'slide' ? -dirSign * 11 : -dirSign * 9;
        const jpY = animState === 'slide' ? -13 : isLow ? -15 : -21;
        node.jetpackSprite.scale.set(dirSign * 1.5, 1.5);
        node.jetpackSprite.position.set(jpX, jpY);

        if (fighter.isJetpacking) {
          node.jetpackFlame.clear();
          const flameLen = 7 + Math.floor(Math.random() * 6);
          node.jetpackFlame.rect(jpX - 5, jpY + 8, 4, flameLen).fill(0xf97316);
          node.jetpackFlame.rect(jpX + 1, jpY + 8, 4, flameLen).fill(0xf97316);
          node.jetpackFlame.rect(jpX - 4, jpY + 8, 2, flameLen - 3).fill(0xfef08a);
          node.jetpackFlame.rect(jpX + 2, jpY + 8, 2, flameLen - 3).fill(0xfef08a);

          this.effects.spawnJetpackSmokePuff(
            fighter.position.x + jpX,
            fighter.position.y + jpY + 12,
            dirSign,
          );
        }
      }

      if (animState === 'slide' && Math.random() < 0.55) {
        this.effects.spawnBurst(
          fighter.position.x - dirSign * 10,
          fighter.position.y - 2,
          1,
          0xcbd5e1,
          45,
        );
      } else if (animState === 'wallSlide' && Math.random() < 0.45) {
        const wallX =
          fighter.wallSlideSide === 'left' ? fighter.position.x - 11 : fighter.position.x + 11;
        this.effects.spawnBurst(wallX, fighter.position.y - 18, 1, 0xe2e8f0, 35);
      }

      node.webCocoonSprite.visible = fighter.isNetted;
      if (fighter.isNetted) {
        const wiggle = Math.sin(elapsedClockSec * 26) * 1.5;
        node.webCocoonSprite.position.set(wiggle, -15);
      }

      // Chestplate (Pechera) torso armor overlay
      node.chestplateSprite.visible = fighter.hasChestplate;
      if (fighter.hasChestplate) {
        node.chestplateSprite.scale.set(dirSign * 1.4, 1.4);
        const chestY = animState === 'slide' ? -11 : isLow ? -13 : -20;
        const chestX = animState === 'slide' ? -dirSign * 2 : dirSign * 1;
        node.chestplateSprite.position.set(chestX, chestY);
      }

      // Species-specific Arm / Wing Punch Animation!
      node.punchArm.visible = fighter.meleeAnimTicks > 0;
      if (fighter.meleeAnimTicks > 0) {
        const shoulderY = animState === 'slide' ? -10 : isLow ? -13 : -19;
        this.drawSpeciesPunchArm(
          node.punchArm,
          fighter.species,
          fighter.meleeAnimTicks,
          palette.tintHex,
        );
        node.punchArm.scale.set(dirSign, 1);
        node.punchArm.position.set(dirSign * 3, shoulderY);
      }

      node.helmetSprite.visible = fighter.hasHelmet;
      if (fighter.hasHelmet) {
        node.helmetSprite.scale.set(dirSign * 1.45, 1.45);
        const helmetY = animState === 'slide' ? -22 : isLow ? -25 : -35;
        const helmetX = animState === 'slide' ? -dirSign * 4 : dirSign * 1;
        node.helmetSprite.position.set(helmetX, helmetY);
      }

      const heldItem = fighter.heldWeaponId ? itemById.get(fighter.heldWeaponId) : undefined;
      const heldCaptive = fighter.heldCapturedFighterId
        ? fighterById.get(fighter.heldCapturedFighterId)
        : undefined;

      if (fighter.isNetted) {
        node.weaponSprite.visible = false;
        node.ammoText.visible = true;
        node.ammoText.text = fighter.isBeingCarried
          ? `🕸️ ¡SALTA PARA SOLTARTE!`
          : `🕸️ ${(fighter.nettedTicks / 60).toFixed(1)}s (E: AGARRAR)`;
        node.ammoText.style.fill = '#f8fafc';
      } else if (heldCaptive) {
        node.weaponSprite.visible = false;
        node.ammoText.visible = true;
        node.ammoText.text = heldCaptive.isAlive
          ? '¡LANZAR RIVAL (E / F)!'
          : '¡LANZAR CUERPO (E / F)!';
        node.ammoText.style.fill = heldCaptive.isAlive ? '#fde047' : '#fca5a5';
      } else if (heldItem && !heldItem.consumed) {
        node.weaponSprite.visible = true;
        node.weaponSprite.texture = this.assets.itemTextures[heldItem.kind];
        const shoulderY = animState === 'slide' ? -9 : isLow ? -11 : -18;
        node.weaponSprite.position.set(dirSign * 8, shoulderY);
        node.weaponSprite.scale.set(dirSign * 1.85, 1.85);

        if (fighter.aimPitch === 'up') {
          node.weaponSprite.rotation = -dirSign * (Math.PI / 2);
        } else if (fighter.aimPitch === 'down') {
          node.weaponSprite.rotation = dirSign * (Math.PI / 2);
        } else {
          node.weaponSprite.rotation = 0;
        }

        const badge = ITEM_BADGE_INFO[heldItem.kind];
        if (heldItem.pinPulled) {
          const blink = Math.floor(heldItem.fuseTicksRemaining / 5) % 2 === 0;
          node.weaponSprite.tint = blink ? 0xff4444 : 0xffffff;
          node.ammoText.visible = true;
          node.ammoText.text = `💣 ${(heldItem.fuseTicksRemaining / 60).toFixed(1)}s`;
          node.ammoText.style.fill = '#ff4d4d';
        } else if (
          isWeaponKind(heldItem.kind) &&
          !WEAPON_SPECS[heldItem.kind].isThrowableExplosive
        ) {
          node.weaponSprite.tint = 0xffffff;
          node.ammoText.visible = true;
          node.ammoText.text =
            heldItem.ammo > 0 ? `${badge.label} [${heldItem.ammo}]` : 'VACÍA (E)';
          node.ammoText.style.fill = heldItem.ammo > 0 ? badge.textHex : '#f87171';

          if (WEAPON_SPECS[heldItem.kind].hasLaserSight && heldItem.ammo > 0) {
            this.drawSniperLaserSight(map, doors, fighter, shoulderY);
          }
        } else {
          node.weaponSprite.tint = 0xffffff;
          node.ammoText.visible = true;
          node.ammoText.text = badge.label;
          node.ammoText.style.fill = badge.textHex;
        }
      } else if (fighter.hasJetpack && fighter.isJetpacking) {
        node.weaponSprite.visible = false;
        node.ammoText.visible = true;
        const pct = Math.round((fighter.jetpackFuelTicks / MAX_JETPACK_FUEL_TICKS) * 100);
        node.ammoText.text = `🚀 ${pct}%`;
        node.ammoText.style.fill = '#fed7aa';
      } else {
        node.weaponSprite.visible = false;
        node.ammoText.visible = false;
      }

      node.tauntBubble.visible = fighter.tauntTicks > 0;
      if (fighter.tauntTicks > 0) {
        node.tauntBubble.position.set(0, -58 - (18 - fighter.tauntTicks) * 0.4);
      }
    }

    for (const [id, node] of this.fighterNodes.entries()) {
      if (!activeIds.has(id)) {
        this.fightersLayer.removeChild(node.container);
        node.container.destroy({ children: true });
        this.fighterNodes.delete(id);
      }
    }
  }

  private drawSpeciesPunchArm(
    g: Graphics,
    species: CharacterSpecies,
    animTicks: number,
    paletteTintHex: number,
  ): void {
    g.clear();
    const reach = animTicks >= 10 ? 9 : animTicks >= 4 ? 22 : 13;
    const armLen = Math.max(4, reach - 6);
    const showImpactArc = animTicks >= 4 && animTicks <= 9;

    if (species === 'chameleon') {
      const armMain = paletteTintHex === 0xffffff ? 0x65d654 : paletteTintHex;
      // Black pixel outline for arm & oversized fist
      g.rect(0, -4, armLen + 2, 8).fill(0x07090d);
      g.rect(reach - 6, -6, 10, 12).fill(0x07090d);
      // Scaly chameleon forearm + tactical dark wrist band
      g.rect(1, -3, armLen, 4).fill(armMain);
      g.rect(1, 1, armLen, 2).fill(0x2f6f28);
      g.rect(Math.max(1, reach - 9), -3, 3, 6).fill(0x334155);
      // Clenched scaly chameleon fist + bright top knuckles
      g.rect(reach - 5, -5, 8, 10).fill(armMain);
      g.rect(reach - 4, -5, 6, 3).fill(0xd9f99d);
      g.rect(reach - 5, 2, 8, 3).fill(0x166534);
      g.rect(reach + 1, -3, 2, 6).fill(0xf8fafc);

      if (showImpactArc) {
        g.rect(reach + 5, -8, 3, 16).fill(0xd9f99d);
        g.rect(reach + 7, -5, 3, 10).fill(0xffffff);
      }
    } else {
      const wingMain = paletteTintHex === 0xffffff ? 0xf8fafc : paletteTintHex;
      // Black pixel outline for feathered wing-arm & puffed wing-fist
      g.rect(0, -4, armLen + 2, 8).fill(0x07090d);
      g.rect(reach - 6, -6, 10, 12).fill(0x07090d);
      // White feathered duck wing-arm + stepped underside plumage shading
      g.rect(1, -3, armLen, 4).fill(wingMain);
      g.rect(1, 1, armLen, 2).fill(0xcbd5e1);
      // Puffed white feathered wing-fist + knuckle ridges
      g.rect(reach - 5, -5, 8, 10).fill(wingMain);
      g.rect(reach - 4, -5, 7, 3).fill(0xffffff);
      g.rect(reach - 5, 2, 8, 3).fill(0x94a3b8);
      g.rect(reach + 1, -3, 2, 6).fill(0xffffff);

      if (showImpactArc) {
        g.rect(reach + 5, -8, 3, 16).fill(0xffd166);
        g.rect(reach + 7, -5, 3, 10).fill(0xffffff);
      }
    }
  }

  private drawSniperLaserSight(
    map: ArenaMap,
    doors: readonly ArenaDoor[],
    fighter: Fighter,
    shoulderOffsetY: number,
  ): void {
    let dirX = fighter.facing === 'right' ? 1 : -1;
    let dirY = 0;
    if (fighter.aimPitch === 'up') {
      dirX = 0;
      dirY = -1;
    } else if (fighter.aimPitch === 'down') {
      dirX = 0;
      dirY = 1;
    }

    const start = new Vector2(
      fighter.position.x + dirX * 26,
      fighter.position.y + shoulderOffsetY + dirY * 26,
    );
    const maxDist = 1100;
    const far = new Vector2(start.x + dirX * maxDist, start.y + dirY * maxDist);

    let bestT = 1;
    for (const plat of map.platforms) {
      if (plat.kind !== 'solid') {
        continue;
      }
      const t = segmentIntersectsAABB(start, far, plat.bounds);
      if (t !== null && t < bestT) {
        bestT = t;
      }
    }
    for (const door of doors) {
      if (door.isOpen) {
        continue;
      }
      const t = segmentIntersectsAABB(start, far, door.bounds);
      if (t !== null && t < bestT) {
        bestT = t;
      }
    }

    const end = start.add(far.sub(start).scale(bestT));
    this.laserLayer
      .moveTo(start.x, start.y)
      .lineTo(end.x, end.y)
      .stroke({ width: 1.5, color: 0xff3b30, alpha: 0.6 });
    this.laserLayer.circle(end.x, end.y, 3).fill({ color: 0xff3b30, alpha: 0.95 });
  }
}
