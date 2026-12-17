import { describe, expect, it } from 'vitest';
import { ArenaMatchSession, ArenaSnapshot, EMPTY_INPUT_FRAME } from '../src/index';
import { interpolateArenaSnapshots, parseArenaMapFromJson } from '@arena/adapters';
import { Vector2 } from '@arena/domain';

function makeMap(id: string) {
  return parseArenaMapFromJson({
    id,
    name: id,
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
    weaponSpawners: [{ id: 'sp1', col: 12, row: 13, respawnSeconds: 5, deliveryMode: 'crate' }],
    mysteryBlocks: [{ id: 'mb1', col: 8, row: 9, rechargeSeconds: 6 }],
    doors: [{ id: 'd1', col: 16, row: 11, heightRows: 2 }],
    specialChests: [{ id: 'sc1', col: 20, row: 13, respawnSeconds: 18 }],
  });
}

const roundTrip = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('Phase 3 - Snapshots & interpolation', () => {
  it('replicates the full world state losslessly through JSON (server -> client replica)', () => {
    const maps = [makeMap('arena-a'), makeMap('arena-b')];
    const server = new ArenaMatchSession({ maps, config: { roundCountdownTicks: 0 } });
    server.addFighter('p1', 'Pato Uno', 'outlaw_duck', 3);
    server.addFighter('p2', 'Camo Dos', 'chameleon', 1);
    server.startRound(1);
    server.spawnItem('shotgun', new Vector2(300, 416));
    const p1 = server.getFighters()[0]!;
    p1.hasChestplate = true;
    p1.hasJetpack = true;
    p1.jetpackFuelTicks = 210;
    server.getSpecialChests()[0]!.tryOpen();

    for (let i = 0; i < 12; i++) {
      server.stepTick();
    }
    server.setPlayerInput('p1', { ...EMPTY_INPUT_FRAME, right: true, pickupThrowJustPressed: true });
    for (let i = 0; i < 40; i++) {
      server.stepTick();
    }
    p1.jetpackFuelTicks = 185;

    const snap = roundTrip(server.createSnapshot());
    expect(snap.fighters).toHaveLength(2);
    expect(snap.crates.length + snap.items.length).toBeGreaterThan(0);
    expect(snap.blocks).toHaveLength(1);

    const replica = new ArenaMatchSession({ maps });
    replica.applySnapshot(snap);

    // Re-serializing the replica yields exactly the same wire state
    expect(roundTrip(replica.createSnapshot())).toEqual(snap);
    expect(replica.getFighters()[0]!.species).toBe('outlaw_duck');
    expect(replica.getFighters()[0]!.displayName).toBe('Pato Uno');
    expect(replica.getFighters()[0]!.hasChestplate).toBe(true);
    expect(replica.getFighters()[0]!.hasJetpack).toBe(true);
    expect(replica.getFighters()[0]!.jetpackFuelTicks).toBe(185);
    expect(replica.getSpecialChests()[0]!.isOpen).toBe(true);
    expect(replica.getFighters()[1]!.paletteIndex).toBe(1);
    expect(replica.currentMap.id).toBe('arena-a');
  });

  it('follows map rotation and removes entities that vanished between snapshots', () => {
    const maps = [makeMap('arena-a'), makeMap('arena-b')];
    const server = new ArenaMatchSession({ maps, config: { roundCountdownTicks: 0 } });
    server.addFighter('p1', 'Uno');
    server.addFighter('p2', 'Dos');
    server.startRound(1);
    const replica = new ArenaMatchSession({ maps });

    replica.applySnapshot(roundTrip(server.createSnapshot()));
    expect(replica.getCrates().length + replica.getItems().length).toBeGreaterThan(0);

    server.removeFighter('p2');
    server.startRound(2, true); // rotates to arena-b
    replica.applySnapshot(roundTrip(server.createSnapshot()));

    expect(replica.currentMap.id).toBe('arena-b');
    expect(replica.getFighters().map((f) => f.id)).toEqual(['p1']);
  });

  it('assigns the lowest free slot so a late joiner never duplicates a color/spawn', () => {
    const session = new ArenaMatchSession({ maps: [makeMap('arena-a')] });
    session.addFighter('a', 'A');
    session.addFighter('b', 'B');
    session.addFighter('c', 'C');
    session.removeFighter('b');
    const late = session.addFighter('d', 'D');
    expect(late.slotIndex).toBe(1);
    const slots = session.getFighters().map((f) => f.slotIndex);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('interpolates smoothly between snapshots but never blends teleports or map changes', () => {
    const base = (x: number, mapId = 'm'): ArenaSnapshot => ({
      tick: 0,
      round: 1,
      phase: 'fighting',
      phaseTicks: 0,
      mapId,
      winnerId: null,
      tournamentWinnerId: null,
      fighters: [
        {
          id: 'p1', sl: 0, nm: 'A', sp: 'chameleon', pal: 0, x, y: 100, vx: 0, vy: 0,
          fc: 'r', aim: 'forward', f: 1, ws: 0, st: 0, nt: 0, tt: 0, ma: 0, jf: 0, w: 0,
          hw: null, hc: null, cb: null,
        },
      ],
      items: [],
      crates: [],
      blocks: [],
      doors: [],
      chests: [],
      projectiles: [],
    });

    const mid = interpolateArenaSnapshots(base(100), base(200), 0.5);
    expect(mid.fighters[0]!.x).toBe(150);

    // A respawn (jump > 150px) must snap to the new position instead of sliding across the map
    const respawn = interpolateArenaSnapshots(base(100), base(900), 0.5);
    expect(respawn.fighters[0]!.x).toBe(900);

    // Different map -> take the newer snapshot untouched
    const mapChange = interpolateArenaSnapshots(base(100, 'm1'), base(200, 'm2'), 0.5);
    expect(mapChange.mapId).toBe('m2');
    expect(mapChange.fighters[0]!.x).toBe(200);
  });
});
