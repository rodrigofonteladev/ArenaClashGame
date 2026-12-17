import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ArenaMatchSession, EMPTY_INPUT_FRAME } from '../src/index';
import { ArenaMapJsonSchema, parseArenaMapFromJson } from '@arena/adapters';
import {
  rollWeightedRandomItem,
  SeededRandomGenerator,
  SPECIAL_CHEST_ITEM_POOL,
  Vector2,
  WEAPON_ONLY_POOL,
} from '@arena/domain';

const FLAT_COMBAT_ARENA = parseArenaMapFromJson({
  id: 'flat-combat-test',
  name: 'Flat Combat Test',
  tileSize: 32,
  gridCols: 30,
  gridRows: 16,
  platforms: [{ id: 'floor', col: 1, row: 13, widthCols: 28, heightRows: 2, kind: 'solid' }],
  spawnPoints: [
    { col: 6, row: 13 },
    { col: 14, row: 13 },
    { col: 20, row: 13 },
    { col: 24, row: 13 },
    { col: 4, row: 13 },
    { col: 10, row: 13 },
    { col: 17, row: 13 },
    { col: 26, row: 13 },
  ],
});

const SECOND_ARENA = parseArenaMapFromJson({
  ...FLAT_COMBAT_ARENA,
  id: 'second-arena',
  name: 'Second Arena',
  tileSize: 32,
  gridCols: 30,
  gridRows: 16,
  platforms: [{ id: 'floor', col: 1, row: 13, widthCols: 28, heightRows: 2, kind: 'solid' }],
  spawnPoints: [
    { col: 6, row: 13 },
    { col: 14, row: 13 },
    { col: 20, row: 13 },
    { col: 24, row: 13 },
    { col: 4, row: 13 },
    { col: 10, row: 13 },
    { col: 17, row: 13 },
    { col: 26, row: 13 },
  ],
});

describe('Phase 2 - Weapons, Helmets, Recoil, Disarm & Grenades', () => {
  it('requires a chestplate (pechera) to withstand bullets (helmet alone does not stop bullets), and rotates map on win', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA, SECOND_ARENA],
      config: { roundCountdownTicks: 0, roundEndDelayTicks: 5 },
    });

    const p1 = session.addFighter('p1', 'Shooter');
    const p2 = session.addFighter('p2', 'ChestplateTarget');
    const p3 = session.addFighter('p3', 'HelmetOnlyTarget');
    p2.position = new Vector2(p1.position.x + 110, p1.position.y);
    p3.position = new Vector2(p1.position.x - 110, p1.position.y);
    p1.facing = 'right';
    session.stepTick(); // fighting
    session.stepTick(); // settle on floor

    // Equip chestplate on p2, helmet on p3, and shotgun on p1
    session.spawnItem('chestplate', p2.position);
    session.spawnItem('helmet', p3.position);
    session.spawnItem('shotgun', p1.position);

    session.setPlayerInput('p2', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.setPlayerInput('p3', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    expect(p2.hasChestplate).toBe(true);
    expect(p2.heldWeaponId).toBeNull();
    expect(p3.hasHelmet).toBe(true);
    expect(p1.heldWeaponId).not.toBeNull();

    // 1. Helmet alone does NOT stop bullets! Turn left and fire shotgun at p3 -> p3 eliminated immediately!
    p1.facing = 'left';
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
    for (let i = 0; i < 34; i++) {
      session.stepTick();
    }
    expect(p3.isAlive).toBe(false);

    // 2. Turn right toward chestplate-armored p2: point-blank 5-pellet shotgun blast breaks chestplate, p2 survives!
    p1.facing = 'right';
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
    for (let i = 0; i < 34; i++) {
      session.stepTick();
    }
    expect(p2.isAlive).toBe(true);
    expect(p2.hasChestplate).toBe(false);

    // 3. Second shotgun blast -> eliminates now-unarmored p2 & rotates map!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
    for (let i = 0; i < 20; i++) {
      session.stepTick();
    }

    expect(p1.wins).toBe(1);
    expect(session.currentMap.id).toBe('second-arena');
  });

  it('propels airborne fighter upward when firing shotgun downward (Duck Game shotgun jump-boost)', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'RocketCamo');
    session.stepTick();
    session.stepTick();

    session.spawnItem('shotgun', p1.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    // Jump into the air and wait until falling downward (velocity.y > 0)
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    for (let i = 0; i < 28; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, jumpHeld: true });
      session.stepTick();
    }
    expect(p1.isGrounded).toBe(false);
    expect(p1.velocity.y).toBeGreaterThan(0);

    // Hold crouch in mid-air (aimPitch = 'down') + shoot shotgun -> upward recoil impulse!
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      crouch: true,
      shootJustPressed: true,
    });
    session.stepTick();
    expect(p1.aimPitch).toBe('down');
    expect(p1.velocity.y).toBeLessThan(-200);
  });

  it('disarms an armed opponent when struck by a fast thrown weapon and detonates live grenades', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Thrower');
    const p2 = session.addFighter('p2', 'Defender');
    // Place p2 close in front of p1
    p2.position = new Vector2(p1.position.x + 70, p1.position.y);

    session.stepTick();
    session.stepTick();

    session.spawnItem('pistol', p1.position);
    session.spawnItem('sniper', p2.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.setPlayerInput('p2', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(p2.heldWeaponId).not.toBeNull();

    // p1 throws pistol horizontally at p2 -> disarms p2!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    for (let i = 0; i < 15; i++) {
      session.stepTick();
    }
    expect(p2.heldWeaponId).toBeNull();
    expect(p2.stunTicks).toBeGreaterThan(0);

    // Spawn grenade at p2, pull pin, let fuse expire -> eliminates p2!
    const nade = session.spawnItem('grenade', p2.position);
    nade.pinPulled = true;
    nade.fuseTicksRemaining = 3;
    for (let i = 0; i < 5; i++) {
      session.stepTick();
    }
    expect(p2.isAlive).toBe(false);
  });

  it('validates all 5 official client JSON arenas (including automatic doors and special chests on the 2 new maps)', () => {
    const mapsDir = resolve(process.cwd(), 'apps/client/public/maps');
    const mapFiles = [
      'forest-ruins-00.json',
      'crimson-girders-01.json',
      'wooden-dojo-02.json',
      'crimson-vault-03.json',
      'dojo-fortress-04.json',
    ];
    for (const file of mapFiles) {
      const fullPath = resolve(mapsDir, file);
      const raw = JSON.parse(readFileSync(fullPath, 'utf-8')) as ArenaMapJsonSchema;
      const parsed = parseArenaMapFromJson(raw);
      expect(parsed.spawnPoints.length).toBeGreaterThanOrEqual(8);
      expect(parsed.weaponSpawners.length).toBeGreaterThanOrEqual(4);
      expect(parsed.mysteryBlocks.length).toBeGreaterThanOrEqual(1);
      if (file === 'crimson-vault-03.json' || file === 'dojo-fortress-04.json') {
        expect(parsed.doors.length).toBeGreaterThanOrEqual(4);
        expect(parsed.specialChests.length).toBeGreaterThanOrEqual(1);
      }
    }

    const session = new ArenaMatchSession({ maps: [FLAT_COMBAT_ARENA] });
    const p1 = session.addFighter('p1', 'Pato P1', 'outlaw_duck', 0);
    expect(p1.species).toBe('outlaw_duck');
    session.setFighterAppearance('p1', 'chameleon', 2);
    expect(p1.species).toBe('chameleon');
    expect(p1.paletteIndex).toBe(2);
  });

  it('breaks WeaponCrates with 3 melee punches to reveal a weapon while dealing ZERO damage to enemy fighters', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Brawler');
    const p2 = session.addFighter('p2', 'Bystander');
    // Stand p2 and a weapon crate right in front of p1 inside melee reach!
    p1.facing = 'right';
    p2.position = new Vector2(p1.position.x + 16, p1.position.y);
    const crate = session.spawnCrate(
      'sniper',
      new Vector2(p1.position.x + 20, p1.position.y),
      null,
      3,
    );

    session.stepTick(); // fighting
    session.stepTick(); // settle

    // Punch 3 times (waiting out meleeCooldownTicks=13 between swings)
    for (let swing = 0; swing < 3; swing++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
      for (let t = 0; t < 15; t++) {
        session.stepTick();
      }
    }

    // Enemy fighter took ZERO damage, ZERO stun, and remains 100% alive!
    expect(p2.isAlive).toBe(true);
    expect(p2.stunTicks).toBe(0);

    // Crate shattered and released the sniper rifle into the world!
    expect(crate.destroyed).toBe(true);
    expect(session.getCrates()).toHaveLength(0);
    expect(session.getItems().some((it) => it.kind === 'sniper')).toBe(true);
  });

  it('dispenses a random weapon from top when fighter jumps and headbutts a Mario-style ? MysteryBlock', () => {
    const mysteryArena = parseArenaMapFromJson({
      id: 'mystery-block-test',
      name: 'Mystery Block Test',
      tileSize: 32,
      gridCols: 20,
      gridRows: 16,
      platforms: [{ id: 'floor', col: 1, row: 13, widthCols: 18, heightRows: 2, kind: 'solid' }],
      spawnPoints: [
        { col: 8, row: 13 },
        { col: 14, row: 13 },
        { col: 4, row: 13 },
        { col: 16, row: 13 },
        { col: 6, row: 13 },
        { col: 10, row: 13 },
        { col: 12, row: 13 },
        { col: 17, row: 13 },
      ],
      mysteryBlocks: [{ id: 'mb-1', col: 8, row: 10, rechargeSeconds: 9 }],
    });

    const session = new ArenaMatchSession({
      maps: [mysteryArena],
      config: { roundCountdownTicks: 0 },
    });
    session.addFighter('p1', 'MarioCamo');
    session.startRound(1);
    session.stepTick(); // fighting
    session.stepTick(); // settle right beneath mb-1 (col 8, row 13 -> y=416; block bottom is row 11 -> y=352)

    expect(session.getItems()).toHaveLength(0);
    expect(session.getMysteryBlocks()[0]!.isReady).toBe(true);

    // Jump straight up into the underside of the '?' block!
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    for (let i = 0; i < 20; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, jumpHeld: true });
      session.stepTick();
    }

    // MysteryBlock went into cooldown and spawned 1 random weapon (never helmet)!
    expect(session.getMysteryBlocks()[0]!.isReady).toBe(false);
    expect(session.getItems()).toHaveLength(1);
    expect(WEAPON_ONLY_POOL).toContain(session.getItems()[0]!.kind);
  });

  it('launches fighter upward from the floor when aiming down stationary (S + F ground-recoil boost)', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'GroundBooster');
    session.stepTick();
    session.stepTick();
    expect(p1.isGrounded).toBe(true);

    session.spawnItem('shotgun', p1.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    // Standing on ground + holding S (crouch stationary) + pressing F shoots the ground & rockets upward!
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      crouch: true,
      shootJustPressed: true,
    });
    session.stepTick();

    expect(p1.aimPitch).toBe('down');
    expect(p1.isGrounded).toBe(false);
    expect(p1.velocity.y).toBeLessThan(-500);
  });

  it('triggers high-speed ground slide (sprint + S) and supports wall-slide + outward wall-shooting', () => {
    const wallArena = parseArenaMapFromJson({
      id: 'wall-slide-test',
      name: 'Wall Slide Test',
      tileSize: 32,
      gridCols: 24,
      gridRows: 18,
      platforms: [
        { id: 'floor', col: 1, row: 15, widthCols: 22, heightRows: 2, kind: 'solid' },
        { id: 'left-wall', col: 2, row: 4, widthCols: 2, heightRows: 11, kind: 'solid' },
      ],
      spawnPoints: [
        { col: 8, row: 15 },
        { col: 18, row: 15 },
        { col: 10, row: 15 },
        { col: 12, row: 15 },
        { col: 14, row: 15 },
        { col: 16, row: 15 },
        { col: 20, row: 15 },
        { col: 21, row: 15 },
      ],
    });

    const session = new ArenaMatchSession({
      maps: [wallArena],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'ParkourCamo');
    session.stepTick();
    session.stepTick();

    // 1. Sprint right to build speed, then hold S -> triggers boosted low-profile Power-Slide!
    for (let i = 0; i < 10; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true });
      session.stepTick();
    }
    const speedBeforeSlide = p1.velocity.x;
    expect(speedBeforeSlide).toBeGreaterThan(250);

    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true, crouch: true });
    session.stepTick();
    expect(p1.isSliding).toBe(true);
    expect(p1.velocity.x).toBeGreaterThan(speedBeforeSlide);
    expect(p1.getBounds().height).toBe(18);

    // 2. Equip pistol, place airborne next to left-wall (right edge of left-wall is col 4 = 128px)
    session.spawnItem('pistol', p1.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    p1.isSliding = false;
    p1.isCrouching = false;
    p1.isGrounded = false;
    p1.position = new Vector2(128 + 11, 220);
    p1.velocity = new Vector2(-50, 400);

    // Press Left into the left wall while falling -> clamps fall speed & auto-faces RIGHT to shoot outward!
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      left: true,
      shootJustPressed: true,
    });
    session.stepTick();

    expect(p1.isWallSliding).toBe(true);
    expect(p1.facing).toBe('right'); // Facing outward away from left wall!
    expect(p1.velocity.y).toBeLessThanOrEqual(130);
    expect(session.getProjectiles()).toHaveLength(1);
    expect(session.getProjectiles()[0]!.velocity.x).toBeGreaterThan(0); // Shot fired outward to the right!
  });

  it('traps and immobilizes rival for seconds with Net Gun (Lanzarredes) without killing them', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Trapper');
    const p2 = session.addFighter('p2', 'Prey');
    p1.facing = 'right';
    p2.position = new Vector2(p1.position.x + 85, p1.position.y);

    session.stepTick();
    session.stepTick();

    session.spawnItem('netgun', p1.position);
    session.spawnItem('pistol', p2.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.setPlayerInput('p2', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    // p1 fires net at p2
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
    for (let i = 0; i < 15; i++) {
      session.stepTick();
    }

    // p2 is alive, disarmed, and trapped inside the web net!
    expect(p2.isAlive).toBe(true);
    expect(p2.isNetted).toBe(true);
    expect(p2.heldWeaponId).toBeNull();

    // While netted, p2 cannot run horizontally
    session.setPlayerInput('p2', { ...EMPTY_INPUT_FRAME, right: true });
    for (let i = 0; i < 12; i++) {
      session.stepTick();
    }
    expect(Math.abs(p2.velocity.x)).toBeLessThan(5);
  });

  it('allows grabbing a netted rival, carrying them overhead, and hurling them into a third rival', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Carrier');
    const p2 = session.addFighter('p2', 'NettedVictim');
    const p3 = session.addFighter('p3', 'BowlingPin');

    session.stepTick();
    session.stepTick();

    // Net p2 right next to unarmed p1, and arm p3 further right
    p1.facing = 'right';
    p2.position = new Vector2(p1.position.x + 18, p1.position.y);
    p2.trapInNet(200, Vector2.ZERO);

    p3.position = new Vector2(p1.position.x + 135, p1.position.y);
    session.spawnItem('sniper', p3.position);
    session.setPlayerInput('p3', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(p3.heldWeaponId).not.toBeNull();

    // 1. p1 presses Pickup/Throw -> hoists netted p2 overhead!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(p1.heldCapturedFighterId).toBe(p2.id);
    expect(p2.isBeingCarried).toBe(true);
    expect(p2.position.y).toBeLessThan(p1.position.y - 20);

    // 2. p1 walks right a couple ticks carrying p2, then hurls p2 forward into armed p3!
    for (let i = 0; i < 4; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true });
      session.stepTick();
    }
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    expect(p1.heldCapturedFighterId).toBeNull();
    expect(p2.isBeingCarried).toBe(false);
    expect(p2.velocity.x).toBeGreaterThan(450);

    // Let hurled p2 slam into p3 like a bowling ball -> stuns & disarms p3!
    for (let i = 0; i < 16; i++) {
      session.stepTick();
    }
    expect(p3.heldWeaponId).toBeNull();
    expect(p3.stunTicks).toBeGreaterThan(0);
  });

  it('keeps eliminated bodies visibly lying on platforms and matches Feign Death pose identically', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Trickster');
    const p2 = session.addFighter('p2', 'FallenRival');
    const p3 = session.addFighter('p3', 'Observer');

    session.stepTick();
    session.stepTick();

    // Eliminate p2 with a direct hit on the platform (3rd player p3 keeps round active)
    expect(p2.applyHit(new Vector2(180, -140))).toBe('eliminated');
    for (let i = 0; i < 30; i++) {
      session.stepTick();
    }

    // p2's corpse did NOT vanish: settled on the platform in 'knockedOut' state!
    expect(p2.isAlive).toBe(false);
    expect(p2.corpseHiddenInAbyss).toBe(false);
    expect(p2.isGrounded).toBe(true);
    expect(p2.getAnimationState()).toBe('knockedOut');

    // Now alive p1 presses Feign Death -> flops onto the floor with the EXACT same 'knockedOut' state & 14px height!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, feignDeathJustPressed: true });
    for (let i = 0; i < 25; i++) {
      session.stepTick();
    }
    expect(p1.isAlive).toBe(true);
    expect(p1.isFeigningDeath).toBe(true);
    expect(p1.getAnimationState()).toBe(p2.getAnimationState());
    expect(p1.getBounds().height).toBe(p2.getBounds().height);

    // Pressing Jump springs p1 right back up out of Feign Death for a surprise ambush!
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    expect(p1.isFeigningDeath).toBe(false);
    expect(p3.isAlive).toBe(true);
  });

  it('allows grabbing a dead player corpse, throwing it at an alive opponent, and dealing lethal damage on impact', () => {
    const session = new ArenaMatchSession({
      maps: [FLAT_COMBAT_ARENA],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'CorpseThrower');
    const p2 = session.addFighter('p2', 'DeadBody');
    const p3 = session.addFighter('p3', 'EnemyVictim');
    const p4 = session.addFighter('p4', 'KeepRoundAlive');

    session.stepTick();
    session.stepTick();

    p4.position = new Vector2(820, p1.position.y);
    p1.facing = 'right';
    p2.position = new Vector2(p1.position.x + 18, p1.position.y);
    p3.position = new Vector2(p1.position.x + 125, p1.position.y);

    // Eliminate p2 so their corpse rests right beside unarmed p1
    expect(p2.applyHit(Vector2.ZERO)).toBe('eliminated');
    for (let i = 0; i < 15; i++) {
      session.stepTick();
    }
    expect(p2.isAlive).toBe(false);

    // 1. p1 grabs p2's dead corpse onto their shoulders!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(p1.heldCapturedFighterId).toBe(p2.id);
    expect(p2.isBeingCarried).toBe(true);

    // 2. p1 hurls p2's corpse horizontally into alive unarmored p3 -> eliminates p3!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    for (let i = 0; i < 18; i++) {
      session.stepTick();
    }
    expect(p3.isAlive).toBe(false);
    expect(p4.isAlive).toBe(true);
  });

  it('supports automatic doors (blocking bullets when closed, opening on proximity) and Special Chests + Jetpack + Ricochet Revolver + weighted rarity', () => {
    const doorChestArena = parseArenaMapFromJson({
      id: 'door-chest-test',
      name: 'Door & Chest Test',
      tileSize: 32,
      gridCols: 30,
      gridRows: 16,
      platforms: [{ id: 'floor', col: 1, row: 13, widthCols: 28, heightRows: 2, kind: 'solid' }],
      spawnPoints: [
        { col: 4, row: 13 },
        { col: 22, row: 13 },
        { col: 8, row: 13 },
        { col: 18, row: 13 },
        { col: 6, row: 13 },
        { col: 10, row: 13 },
        { col: 14, row: 13 },
        { col: 25, row: 13 },
      ],
      doors: [{ id: 'vault-door', col: 12, row: 11, heightRows: 2 }],
      specialChests: [{ id: 'vault-chest', col: 4, row: 13, respawnSeconds: 18 }],
    });

    const session = new ArenaMatchSession({
      maps: [doorChestArena],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Explorer');
    const p2 = session.addFighter('p2', 'TargetBehindDoor');
    p1.facing = 'right';
    session.stepTick();
    session.stepTick();

    const door = session.getDoors()[0]!;
    const chest = session.getSpecialChests()[0]!;
    expect(door.isOpen).toBe(false);
    expect(chest.isReady).toBe(true);

    // 1. Open the Special Chest right next to p1 -> spawns exclusively one of the 3 power items!
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(chest.isOpen).toBe(true);
    expect(session.getItems()).toHaveLength(1);
    expect(SPECIAL_CHEST_ITEM_POOL).toContain(session.getItems()[0]!.kind);
    session.getItems()[0]!.consumed = true;
    session.stepTick();

    // 2. Closed door blocks normal pistol bullet aimed at p2 on the other side, AND bounces Ricochet Revolver bullets!
    session.spawnItem('ricochet_revolver', p1.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();

    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, shootJustPressed: true });
    session.stepTick();
    expect(session.getProjectiles()).toHaveLength(1);
    expect(session.getProjectiles()[0]!.velocity.x).toBeGreaterThan(0);

    // Step until ricochet bullet hits the closed door at col 12 (~394px) -> reflects back left (vx < 0)!
    let bounced = false;
    for (let i = 0; i < 30; i++) {
      session.stepTick();
      const proj = session.getProjectiles()[0];
      if (proj && proj.velocity.x < 0) {
        bounced = true;
        break;
      }
    }
    expect(bounced).toBe(true);
    expect(p2.isAlive).toBe(true);

    // Finite duration: after remainingTicks (~210 ticks) the bouncing bullet disappears cleanly
    for (let i = 0; i < 220; i++) {
      session.stepTick();
    }
    expect(session.getProjectiles()).toHaveLength(0);

    // 3. Walking up to the door opens it automatically, and walking past closes it behind p1!
    p1.position = new Vector2(door.bounds.x - 10, p1.position.y);
    session.stepTick();
    expect(door.isOpen).toBe(true);

    p1.position = new Vector2(140, p1.position.y);
    for (let i = 0; i < 20; i++) {
      session.stepTick();
    }
    expect(door.isOpen).toBe(false);

    // 4. Equip Jetpack -> holding Jump in mid-air engages thrusters & climbs upward!
    p1.heldWeaponId = null;
    session.spawnItem('jetpack', p1.position);
    session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, pickupThrowJustPressed: true });
    session.stepTick();
    expect(p1.hasJetpack).toBe(true);

    p1.isGrounded = false;
    p1.position = new Vector2(p1.position.x, p1.position.y - 30);
    p1.velocity = new Vector2(0, 60);
    for (let i = 0; i < 12; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, jumpHeld: true });
      session.stepTick();
    }
    expect(p1.isJetpacking).toBe(true);
    expect(p1.velocity.y).toBeLessThan(0);

    // 5. Weighted probability check: ricochet_revolver is ultra-rare (< 3%) in random crate/spawner rolls
    const rng = new SeededRandomGenerator(123456);
    let ricochetCount = 0;
    let newGearCount = 0;
    const samples = 2000;
    for (let i = 0; i < samples; i++) {
      const k = rollWeightedRandomItem(rng, false);
      if (k === 'ricochet_revolver') ricochetCount++;
      if (k === 'grenade_launcher' || k === 'jetpack' || k === 'chestplate') newGearCount++;
    }
    expect(ricochetCount).toBeLessThan(samples * 0.025);
    expect(newGearCount).toBeGreaterThan(ricochetCount * 4);
    expect(newGearCount).toBeLessThan(samples * 0.22);
  });
});
