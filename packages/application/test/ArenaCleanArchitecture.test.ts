import { describe, expect, it } from 'vitest';
import { ArenaMatchSession, EMPTY_INPUT_FRAME, InMemoryGameEventBus } from '../src/index';
import { CHAMELEON_PALETTES, DomainEvent, Vector2 } from '@arena/domain';
import {
  decodeInputFrameBinary,
  ElasticArenaCamera,
  encodeInputFrameBinary,
  parseArenaMapFromJson,
} from '@arena/adapters';

const SAMPLE_ARENA_JSON = {
  id: 'steel-foundry-01',
  name: 'Fundición Acero 01',
  tileSize: 32,
  gridCols: 28,
  gridRows: 16,
  platforms: [
    { id: 'main-floor', col: 3, row: 13, widthCols: 22, heightRows: 2, kind: 'solid' as const },
    { id: 'mid-catwalk', col: 9, row: 9, widthCols: 10, kind: 'oneWay' as const },
    { id: 'left-perch', col: 4, row: 6, widthCols: 5, kind: 'oneWay' as const },
    { id: 'right-perch', col: 19, row: 6, widthCols: 5, kind: 'oneWay' as const },
  ],
  spawnPoints: [
    { col: 5, row: 13 },
    { col: 22, row: 13 },
    { col: 11, row: 9 },
    { col: 16, row: 9 },
    { col: 6, row: 6 },
    { col: 21, row: 6 },
    { col: 8, row: 13 },
    { col: 19, row: 13 },
  ],
};

describe('Clean Architecture - Arena Free-For-All Core', () => {
  it('enforces initial 4-player cap and scales seamlessly to 8 players via MatchConfig', () => {
    const map = parseArenaMapFromJson(SAMPLE_ARENA_JSON);
    const session4 = new ArenaMatchSession({ maps: [map] });

    expect(session4.config.maxPlayers).toBe(4);
    session4.addFighter('p1', 'Jugador 1');
    session4.addFighter('p2', 'Jugador 2');
    session4.addFighter('p3', 'Jugador 3');
    session4.addFighter('p4', 'Jugador 4');
    expect(() => session4.addFighter('p5', 'Jugador 5')).toThrow(/maxPlayers=4/);

    // Scaling up to 8 players requires only changing MatchConfig.maxPlayers
    const session8 = new ArenaMatchSession({ maps: [map], config: { maxPlayers: 8 } });
    for (let i = 1; i <= 8; i++) {
      session8.addFighter(`p${i}`, `Jugador ${i}`);
    }
    expect(session8.getFighters()).toHaveLength(8);
    expect(CHAMELEON_PALETTES.length).toBeGreaterThanOrEqual(8);
  });

  it('supports snappy jump, one-way platform landing, and crouch+jump drop-through', () => {
    const map = parseArenaMapFromJson(SAMPLE_ARENA_JSON);
    const bus = new InMemoryGameEventBus();
    const events: DomainEvent[] = [];
    bus.subscribe((ev) => events.push(ev));

    const session = new ArenaMatchSession({
      maps: [map],
      config: { roundCountdownTicks: 0 },
      eventBus: bus,
    });
    // Spawn slot 2 starts directly on mid-catwalk (oneWay at row 9 -> y = 288)
    session.addFighter('p1', 'P1');
    session.addFighter('p2', 'P2');
    const p3 = session.addFighter('p3', 'P3');

    session.stepTick(); // Unlocks countdown -> fighting
    session.stepTick(); // Settles onto one-way catwalk
    expect(p3.isGrounded).toBe(true);
    expect(p3.position.y).toBe(9 * 32);

    // Crouch + Jump drops cleanly through the one-way catwalk down to main-floor (row 13 -> y = 416)
    session.setPlayerInput('p3', {
      ...EMPTY_INPUT_FRAME,
      crouch: true,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    for (let i = 0; i < 45; i++) {
      session.stepTick();
    }
    expect(p3.isGrounded).toBe(true);
    expect(p3.position.y).toBe(13 * 32);
    expect(events.some((e) => e.type === 'FIGHTER_LANDED')).toBe(true);
  });

  it('resolves chestplate bullet protection, helmet impact protection, and awards FFA round win to last fighter standing', () => {
    const map = parseArenaMapFromJson(SAMPLE_ARENA_JSON);
    const session = new ArenaMatchSession({
      maps: [map],
      config: { roundCountdownTicks: 0, roundEndDelayTicks: 10 },
    });

    const p1 = session.addFighter('p1', 'Camo 1');
    const p2 = session.addFighter('p2', 'Camo 2');
    p2.hasChestplate = true;
    p2.hasHelmet = true;

    session.stepTick(); // enter 'fighting'

    // First bullet hit breaks chestplate (pechera)
    expect(p2.applyHit(Vector2.ZERO, null, 'bullet')).toBe('chestplate_broken');
    expect(p2.isAlive).toBe(true);
    expect(p2.hasChestplate).toBe(false);
    expect(p2.hasHelmet).toBe(true);

    // Impact hit (e.g. thrown corpse) breaks helmet
    expect(p2.applyHit(Vector2.ZERO, null, 'impact')).toBe('helmet_broken');
    expect(p2.isAlive).toBe(true);
    expect(p2.hasHelmet).toBe(false);

    // Next bullet hit eliminates p2 -> p1 wins the FFA round
    expect(p2.applyHit(Vector2.ZERO, null, 'bullet')).toBe('eliminated');
    session.stepTick();

    expect(session.phase).toBe('roundOver');
    expect(session.lastRoundWinnerId).toBe(p1.id);
    expect(p1.wins).toBe(1);
  });

  it('packs and unpacks player input frames losslessly in 6 bytes + frames elastic camera', () => {
    const original = {
      seq: 4091,
      left: false,
      right: true,
      up: true,
      crouch: false,
      jumpHeld: true,
      jumpJustPressed: true,
      shootHeld: true,
      shootJustPressed: true,
      meleeJustPressed: true,
      pickupThrowJustPressed: false,
      tauntJustPressed: true,
      feignDeathJustPressed: true,
    };
    const bytes = encodeInputFrameBinary(original);
    expect(bytes.byteLength).toBe(6);
    expect(decodeInputFrameBinary(bytes)).toEqual(original);

    const map = parseArenaMapFromJson(SAMPLE_ARENA_JSON);
    const session = new ArenaMatchSession({ maps: [map], config: { maxPlayers: 8 } });
    for (let i = 0; i < 8; i++) {
      session.addFighter(`p${i}`, `P${i}`);
    }
    const cam = new ElasticArenaCamera();
    const view = cam.update(session.getFighters(), map, 1280, 720);
    expect(view.zoom).toBeGreaterThanOrEqual(0.75);
    expect(view.zoom).toBeLessThanOrEqual(1.85);
  });

  it('reaches 3-tile high platforms comfortably and honors Coyote Time after leaving a ledge', () => {
    const foundry = parseArenaMapFromJson({
      id: 'jump-metrics-arena',
      name: 'Jump Metrics Arena',
      tileSize: 32,
      gridCols: 32,
      gridRows: 18,
      platforms: [
        { id: 'floor', col: 3, row: 14, widthCols: 11, heightRows: 2, kind: 'solid' },
        { id: 'catwalk-3-up', col: 5, row: 11, widthCols: 6, kind: 'oneWay' },
        { id: 'deck-6-up', col: 11, row: 8, widthCols: 10, heightRows: 1, kind: 'solid' },
        { id: 'perch-9-up', col: 13, row: 5, widthCols: 6, kind: 'oneWay' },
      ],
      spawnPoints: [
        { col: 7, row: 14 },
        { col: 25, row: 14 },
        { col: 7, row: 11 },
        { col: 24, row: 11 },
        { col: 13, row: 8 },
        { col: 18, row: 8 },
        { col: 15, row: 5 },
        { col: 10, row: 14 },
      ],
    });

    const session = new ArenaMatchSession({
      maps: [foundry],
      config: { roundCountdownTicks: 0 },
    });
    const p1 = session.addFighter('p1', 'Climber');
    session.stepTick(); // enter fighting
    session.stepTick(); // settle on floor (row 14 -> y = 448)
    expect(p1.position.y).toBe(14 * 32);

    // 1. Vertical jump from row 14 up 3 tiles to row 11 catwalk (y = 352)
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    for (let i = 0; i < 45; i++) {
      session.stepTick();
    }
    expect(p1.isGrounded).toBe(true);
    expect(p1.position.y).toBe(11 * 32);

    // 2. Diagonal run + jump from catwalk (col ~7, row 11) onto solid center-high-deck (col 11, row 8)
    for (let i = 0; i < 16; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true });
      session.stepTick();
    }
    // Even if p1 just stepped off col 10 ledge, Coyote Time allows jumping onto deck-6-up (row 8)
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      right: true,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    for (let i = 0; i < 32; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true, jumpHeld: true });
      session.stepTick();
    }
    expect(p1.isGrounded).toBe(true);
    expect(p1.position.y).toBe(8 * 32);

    // 3. Jump 3 more tiles up onto top-sniper-perch (row 5 -> y = 160)
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    for (let i = 0; i < 45; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, jumpHeld: true });
      session.stepTick();
    }
    expect(p1.isGrounded).toBe(true);
    expect(p1.position.y).toBe(5 * 32);

    // 4. Verify Coyote Time explicitly: walk off right edge of perch for 4 airborne ticks, then press Jump
    while (p1.isGrounded) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true });
      session.stepTick();
    }
    // Now airborne for 3 more ticks (4 airborne ticks total <= coyoteTicks=6)
    for (let i = 0; i < 3; i++) {
      session.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true });
      session.stepTick();
    }
    expect(p1.isGrounded).toBe(false);
    session.setPlayerInput('p1', {
      ...EMPTY_INPUT_FRAME,
      jumpHeld: true,
      jumpJustPressed: true,
    });
    session.stepTick();
    expect(p1.velocity.y).toBeLessThan(-400);
  });
});
