import { ArenaItem, Fighter, Projectile, Vector2, WeaponCrate } from '@arena/domain';
import { ArenaSnapshot, FIGHTER_FLAG } from '../../dto/ArenaSnapshot';
import type { ArenaMatchState } from './ArenaMatchState';
import { rebuildMapInteractables } from './ArenaRounds';

/** Serializes the full authoritative world state for network replication. */
export function createSnapshot(state: ArenaMatchState): ArenaSnapshot {
  const r = (n: number): number => Math.round(n * 10) / 10;
  return {
    tick: state.tick,
    round: state.roundNumber,
    phase: state.phase,
    phaseTicks: state.phaseTicksRemaining,
    mapId: state.currentMap.id,
    winnerId: state.lastRoundWinnerId,
    tournamentWinnerId: state.tournamentWinnerId,
    fighters: state.fighters.map((f) => ({
      id: f.id,
      sl: f.slotIndex,
      nm: f.displayName,
      sp: f.species,
      pal: f.paletteIndex,
      x: r(f.position.x),
      y: r(f.position.y),
      vx: r(f.velocity.x),
      vy: r(f.velocity.y),
      fc: f.facing === 'right' ? 'r' : 'l',
      aim: f.aimPitch,
      f:
        (f.isAlive ? FIGHTER_FLAG.ALIVE : 0) |
        (f.isGrounded ? FIGHTER_FLAG.GROUNDED : 0) |
        (f.isCrouching ? FIGHTER_FLAG.CROUCH : 0) |
        (f.isSliding ? FIGHTER_FLAG.SLIDE : 0) |
        (f.isFeigningDeath ? FIGHTER_FLAG.FEIGN : 0) |
        (f.corpseHiddenInAbyss ? FIGHTER_FLAG.HIDDEN : 0) |
        (f.hasHelmet ? FIGHTER_FLAG.HELMET : 0) |
        (f.hasChestplate ? FIGHTER_FLAG.CHESTPLATE : 0) |
        (f.hasJetpack ? FIGHTER_FLAG.JETPACK : 0) |
        (f.isJetpacking ? FIGHTER_FLAG.JETPACKING : 0),
      ws: f.wallSlideSide === 'left' ? 1 : f.wallSlideSide === 'right' ? 2 : 0,
      st: f.stunTicks,
      nt: f.nettedTicks,
      tt: f.tauntTicks,
      ma: f.meleeAnimTicks,
      jf: f.jetpackFuelTicks,
      w: f.wins,
      hw: f.heldWeaponId,
      hc: f.heldCapturedFighterId,
      cb: f.carriedByFighterId,
    })),
    items: state.items
      .filter((it) => !it.consumed)
      .map((it) => ({
        id: it.id,
        k: it.kind,
        x: r(it.position.x),
        y: r(it.position.y),
        vx: r(it.velocity.x),
        vy: r(it.velocity.y),
        g: it.isGrounded ? 1 : 0,
        c: it.carrierFighterId,
        am: it.ammo,
        cd: it.cooldownTicksRemaining,
        pin: it.pinPulled ? 1 : 0,
        fu: it.fuseTicksRemaining,
        sp: it.sourceSpawnerId,
      })),
    crates: state.crates
      .filter((c) => !c.destroyed)
      .map((c) => ({
        id: c.id,
        k: c.containedItemKind,
        x: r(c.position.x),
        y: r(c.position.y),
        hp: c.hp,
        fl: c.hitFlashTicks,
      })),
    blocks: state.mysteryBlocks.map((b) => ({
      id: b.id,
      cd: b.cooldownTicksRemaining,
      bn: b.bounceTicks,
    })),
    doors: state.doors.map((d) => ({
      id: d.id,
      o: d.isOpen ? 1 : 0,
    })),
    chests: state.specialChests.map((c) => ({
      id: c.id,
      o: c.isOpen ? 1 : 0,
      cd: c.cooldownTicksRemaining,
    })),
    projectiles: state.projectiles
      .filter((p) => p.alive)
      .map((p) => ({
        id: p.id,
        o: p.ownerFighterId,
        wk: p.weaponKind,
        st: p.style,
        x: r(p.position.x),
        y: r(p.position.y),
        px: r(p.previousPosition.x),
        py: r(p.previousPosition.y),
        vx: r(p.velocity.x),
        vy: r(p.velocity.y),
      })),
  };
}

/**
 * Overwrites this session's state with a server snapshot. Used by network clients
 * so the existing renderer can draw a replica without running any simulation.
 */
export function applySnapshot(state: ArenaMatchState, s: ArenaSnapshot): void {
  const mapIdx = state.maps.findIndex((m) => m.id === s.mapId);
  if (mapIdx >= 0 && mapIdx !== state.currentMapIndex) {
    state.currentMapIndex = mapIdx;
    rebuildMapInteractables(state);
  }
  state.tick = s.tick;
  state.roundNumber = s.round;
  state.phase = s.phase;
  state.phaseTicksRemaining = s.phaseTicks;
  state.lastRoundWinnerId = s.winnerId;
  state.tournamentWinnerId = s.tournamentWinnerId;

  const fightersById = new Map(state.fighters.map((f) => [f.id, f]));
  state.fighters.length = 0;
  for (const fs of s.fighters) {
    let f = fightersById.get(fs.id);
    if (!f) {
      f = new Fighter({
        id: fs.id,
        slotIndex: fs.sl,
        displayName: fs.nm,
        position: new Vector2(fs.x, fs.y),
        species: fs.sp,
        paletteIndex: fs.pal,
      });
    }
    f.displayName = fs.nm;
    f.species = fs.sp;
    f.paletteIndex = fs.pal;
    f.position = new Vector2(fs.x, fs.y);
    f.velocity = new Vector2(fs.vx, fs.vy);
    f.facing = fs.fc === 'r' ? 'right' : 'left';
    f.aimPitch = fs.aim;
    f.isAlive = (fs.f & FIGHTER_FLAG.ALIVE) !== 0;
    f.isGrounded = (fs.f & FIGHTER_FLAG.GROUNDED) !== 0;
    f.isCrouching = (fs.f & FIGHTER_FLAG.CROUCH) !== 0;
    f.isSliding = (fs.f & FIGHTER_FLAG.SLIDE) !== 0;
    f.isFeigningDeath = (fs.f & FIGHTER_FLAG.FEIGN) !== 0;
    f.corpseHiddenInAbyss = (fs.f & FIGHTER_FLAG.HIDDEN) !== 0;
    f.hasHelmet = (fs.f & FIGHTER_FLAG.HELMET) !== 0;
    f.hasChestplate = (fs.f & FIGHTER_FLAG.CHESTPLATE) !== 0;
    f.hasJetpack = (fs.f & FIGHTER_FLAG.JETPACK) !== 0;
    f.isJetpacking = (fs.f & FIGHTER_FLAG.JETPACKING) !== 0;
    f.wallSlideSide = fs.ws === 1 ? 'left' : fs.ws === 2 ? 'right' : null;
    f.stunTicks = fs.st;
    f.nettedTicks = fs.nt;
    f.tauntTicks = fs.tt;
    f.meleeAnimTicks = fs.ma;
    f.jetpackFuelTicks = fs.jf ?? 0;
    f.wins = fs.w;
    f.heldWeaponId = fs.hw;
    f.heldCapturedFighterId = fs.hc;
    f.carriedByFighterId = fs.cb;
    state.fighters.push(f);
  }

  const itemsById = new Map(state.items.map((it) => [it.id, it]));
  state.items.length = 0;
  for (const is of s.items) {
    let it = itemsById.get(is.id);
    if (!it) {
      it = new ArenaItem({
        id: is.id,
        kind: is.k,
        position: new Vector2(is.x, is.y),
        sourceSpawnerId: is.sp,
      });
    }
    it.consumed = false;
    it.position = new Vector2(is.x, is.y);
    it.velocity = new Vector2(is.vx, is.vy);
    it.isGrounded = is.g === 1;
    it.carrierFighterId = is.c;
    it.ammo = is.am;
    it.cooldownTicksRemaining = is.cd;
    it.pinPulled = is.pin === 1;
    it.fuseTicksRemaining = is.fu;
    it.sourceSpawnerId = is.sp;
    state.items.push(it);
  }

  const cratesById = new Map(state.crates.map((c) => [c.id, c]));
  state.crates.length = 0;
  for (const cs of s.crates) {
    let c = cratesById.get(cs.id);
    if (!c) {
      c = new WeaponCrate({
        id: cs.id,
        position: new Vector2(cs.x, cs.y),
        containedItemKind: cs.k,
      });
    }
    c.destroyed = false;
    c.position = new Vector2(cs.x, cs.y);
    c.hp = cs.hp;
    c.hitFlashTicks = cs.fl;
    state.crates.push(c);
  }

  const blocksById = new Map(s.blocks.map((b) => [b.id, b]));
  for (const block of state.mysteryBlocks) {
    const bs = blocksById.get(block.id);
    if (bs) {
      block.cooldownTicksRemaining = bs.cd;
      block.bounceTicks = bs.bn;
    }
  }

  if (s.doors) {
    const doorsById = new Map(s.doors.map((d) => [d.id, d]));
    for (const door of state.doors) {
      const ds = doorsById.get(door.id);
      if (ds) {
        door.isOpen = ds.o === 1;
      }
    }
  }

  if (s.chests) {
    const chestsById = new Map(s.chests.map((c) => [c.id, c]));
    for (const chest of state.specialChests) {
      const cs = chestsById.get(chest.id);
      if (cs) {
        chest.isOpen = cs.o === 1;
        chest.cooldownTicksRemaining = cs.cd;
      }
    }
  }

  state.projectiles.length = 0;
  for (const ps of s.projectiles) {
    const p = new Projectile({
      id: ps.id,
      burstId: '',
      ownerFighterId: ps.o,
      weaponKind: ps.wk,
      style: ps.st,
      position: new Vector2(ps.x, ps.y),
      velocity: new Vector2(ps.vx, ps.vy),
      remainingTicks: 60,
    });
    p.previousPosition = new Vector2(ps.px, ps.py);
    state.projectiles.push(p);
  }
}
