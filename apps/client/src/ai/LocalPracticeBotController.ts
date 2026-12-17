import { ArenaMatchSession, EMPTY_INPUT_FRAME, PlayerInputFrame } from '@arena/application';
import { Fighter, Vector2 } from '@arena/domain';

/**
 * Tactical Arena Bot Controller for solo practice & testing 4-8 player chaos locally.
 * Seeks open weapons, punches breakable WeaponCrates open, or jumps under '?' MysteryBlocks!
 */
export function computePracticeBotInput(
  session: ArenaMatchSession,
  bot: Fighter,
): PlayerInputFrame {
  if (!bot.isAlive || session.phase !== 'fighting') {
    return EMPTY_INPUT_FRAME;
  }

  // If trapped in a web net, mash Jump to break free faster!
  if (bot.isNetted) {
    const mash = session.tick % 8 === 0;
    return {
      ...EMPTY_INPUT_FRAME,
      seq: session.tick,
      jumpHeld: mash,
      jumpJustPressed: mash,
    };
  }

  const tick = session.tick;
  const heldCaptive = session.getHeldCapturedFighter(bot);
  // Carrying a netted opponent or dead corpse! Hurl dead corpses right at rivals or netted opponents off the edge!
  if (heldCaptive) {
    if (!heldCaptive.isAlive) {
      const aliveRivals = session.getFighters().filter((f) => f.isAlive && f.id !== bot.id);
      const target = aliveRivals[0];
      const wantRight = target ? target.position.x >= bot.position.x : bot.facing === 'right';
      const aligned =
        !target || ((target.position.x >= bot.position.x) === (bot.facing === 'right'));
      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        left: !wantRight,
        right: wantRight,
        pickupThrowJustPressed: aligned && tick % 6 === 0,
      };
    }
    const throwLeft = bot.position.x < session.currentMap.width / 2;
    const nearEdge =
      throwLeft
        ? bot.position.x < 190
        : bot.position.x > session.currentMap.width - 190;
    const heldLongEnough = tick % 24 === 0;
    return {
      ...EMPTY_INPUT_FRAME,
      seq: tick,
      left: throwLeft,
      right: !throwLeft,
      pickupThrowJustPressed: nearEdge || heldLongEnough,
    };
  }

  const heldItem = session.getHeldItem(bot);
  const allEnemies = session.getFighters().filter((f) => f.isAlive && f.id !== bot.id);
  if (allEnemies.length === 0) {
    return EMPTY_INPUT_FRAME;
  }
  // Bots get fooled by players feigning death if there is another standing rival to fight!
  const obviousEnemies = allEnemies.filter(
    (e) => !e.isFeigningDeath || e.position.sub(bot.position).length() < 90,
  );
  const enemies = obviousEnemies.length > 0 ? obviousEnemies : allEnemies;

  let nearestEnemy = enemies[0]!;
  let nearestEnemyDist = Infinity;
  for (const e of enemies) {
    const d = e.position.sub(bot.position).length();
    if (d < nearestEnemyDist) {
      nearestEnemyDist = d;
      nearestEnemy = e;
    }
  }

  // Throw empty firearm at enemy
  if (heldItem && heldItem.kind !== 'grenade' && heldItem.ammo <= 0) {
    const wantRight = nearestEnemy.position.x > bot.position.x;
    return {
      ...EMPTY_INPUT_FRAME,
      seq: tick,
      left: !wantRight,
      right: wantRight,
      pickupThrowJustPressed: tick % 12 === 0,
    };
  }

  // Unarmed: 0) grab nearby netted opponent to throw them!, 1) grab free item, 2) punch crate, 3) '?' block
  if (!heldItem) {
    const nettedPrey = enemies.find(
      (e) => e.isNetted && !e.isBeingCarried && e.position.sub(bot.position).length() < 180,
    );
    if (nettedPrey) {
      const dx = nettedPrey.position.x - bot.position.x;
      const dy = nettedPrey.position.y - bot.position.y;
      const canGrab = Math.hypot(dx, dy) <= 40;
      const shouldJump = bot.isGrounded && dy < -24;
      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        left: dx < -8,
        right: dx > 8,
        jumpHeld: shouldJump || bot.velocity.y < 0,
        jumpJustPressed: shouldJump,
        pickupThrowJustPressed: canGrab && tick % 5 === 0,
      };
    }

    // Prioritize opening a nearby ready Special Chest!
    const readyChests = session.getSpecialChests().filter((sc) => sc.isReady);
    if (readyChests.length > 0) {
      let bestChest = readyChests[0]!;
      let bestDist = Infinity;
      for (const sc of readyChests) {
        const d = sc.position.sub(bot.position).length();
        if (d < bestDist) {
          bestDist = d;
          bestChest = sc;
        }
      }
      if (bestDist < 260) {
        const dx = bestChest.position.x - bot.position.x;
        const dy = bestChest.position.y - bot.position.y;
        const closeEnough = Math.hypot(dx, dy) <= 40;
        const shouldJump = bot.isGrounded && dy < -24;
        return {
          ...EMPTY_INPUT_FRAME,
          seq: tick,
          left: dx < -10,
          right: dx > 10,
          jumpHeld: shouldJump || bot.velocity.y < 0,
          jumpJustPressed: shouldJump,
          pickupThrowJustPressed: closeEnough && tick % 5 === 0,
        };
      }
    }

    const freeItems = session
      .getItems()
      .filter((it) => !it.consumed && it.carrierFighterId === null && !it.pinPulled);

    if (freeItems.length > 0) {
      let targetItem = freeItems[0]!;
      let bestDist = Infinity;
      for (const it of freeItems) {
        const d = it.position.sub(bot.position).length();
        if (d < bestDist) {
          bestDist = d;
          targetItem = it;
        }
      }

      const dx = targetItem.position.x - bot.position.x;
      const dy = targetItem.position.y - bot.position.y;
      const closeEnoughToGrab = Math.hypot(dx, dy + 12) <= 40;
      const shouldJump =
        bot.isGrounded &&
        (dy < -24 || (Math.abs(bot.velocity.x) < 8 && Math.abs(dx) > 20 && tick % 22 === 0));
      const shouldDrop = bot.isGrounded && dy > 44 && Math.abs(dx) < 64 && tick % 30 === 0;

      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        left: dx < -10,
        right: dx > 10,
        crouch: shouldDrop,
        jumpHeld: shouldJump || shouldDrop || bot.velocity.y < 0,
        jumpJustPressed: shouldJump || shouldDrop,
        pickupThrowJustPressed: closeEnoughToGrab && tick % 5 === 0,
      };
    }

    // Check nearest WeaponCrate to punch open!
    const crates = session.getCrates().filter((c) => !c.destroyed);
    if (crates.length > 0) {
      let targetCrate = crates[0]!;
      let bestDist = Infinity;
      for (const c of crates) {
        const d = c.position.sub(bot.position).length();
        if (d < bestDist) {
          bestDist = d;
          targetCrate = c;
        }
      }
      const dx = targetCrate.position.x - bot.position.x;
      const dy = targetCrate.position.y - bot.position.y;
      const inMeleeRange = Math.abs(dx) <= 30 && Math.abs(dy) <= 28;
      const shouldJump =
        bot.isGrounded &&
        (dy < -24 || (Math.abs(bot.velocity.x) < 8 && Math.abs(dx) > 26 && tick % 22 === 0));

      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        left: inMeleeRange ? dx < 0 && bot.facing !== 'left' : dx < -18,
        right: inMeleeRange ? dx > 0 && bot.facing !== 'right' : dx > 18,
        jumpHeld: shouldJump || bot.velocity.y < 0,
        jumpJustPressed: shouldJump,
        meleeJustPressed: inMeleeRange && tick % 10 === 0,
      };
    }

    // Or jump underneath a ready '?' MysteryBlock!
    const readyBlocks = session.getMysteryBlocks().filter((b) => b.isReady);
    if (readyBlocks.length > 0) {
      const b = readyBlocks[bot.slotIndex % readyBlocks.length]!;
      const targetPos = new Vector2(
        b.bounds.x + b.bounds.width / 2,
        b.bounds.y + b.bounds.height + 64,
      );
      const dx = targetPos.x - bot.position.x;
      const underBlock = Math.abs(dx) < 16;
      const shouldJump = bot.isGrounded && (underBlock || tick % 26 === 0);
      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        left: dx < -8,
        right: dx > 8,
        jumpHeld: shouldJump || bot.velocity.y < 0,
        jumpJustPressed: shouldJump,
      };
    }
  }

  // Armed combat mode
  const dx = nearestEnemy.position.x - bot.position.x;
  const dy = nearestEnemy.position.y - bot.position.y;
  const facingEnemy = (dx >= 0 && bot.facing === 'right') || (dx < 0 && bot.facing === 'left');

  let shootNow = false;
  let holdShoot = false;
  if (heldItem) {
    if (heldItem.kind === 'grenade') {
      if (!heldItem.pinPulled && Math.abs(dx) < 280 && tick % 20 === 0) {
        shootNow = true;
      } else if (heldItem.pinPulled && heldItem.fuseTicksRemaining < 85) {
        shootNow = true;
      }
    } else if (heldItem.kind === 'netgun' && nearestEnemy.isNetted) {
      // Opponent is already trapped in our net — throw netgun to grab a lethal weapon!
      return {
        ...EMPTY_INPUT_FRAME,
        seq: tick,
        pickupThrowJustPressed: true,
      };
    } else {
      const maxRange =
        heldItem.kind === 'shotgun'
          ? 250
          : heldItem.kind === 'netgun'
            ? 340
            : heldItem.kind === 'plasma'
              ? 360
              : 750;
      if (facingEnemy && Math.abs(dy) < 42 && Math.abs(dx) < maxRange) {
        if (heldItem.kind === 'plasma') {
          holdShoot = true;
          shootNow = tick % 5 === 0;
        } else if (tick % 12 === (bot.slotIndex * 3) % 12) {
          shootNow = true;
        }
      }
    }
  }

  const desiredRange = heldItem?.kind === 'shotgun' ? 95 : 170;
  const moveRight = dx > desiredRange || (!facingEnemy && dx > 0);
  const moveLeft = dx < -desiredRange || (!facingEnemy && dx < 0);
  const wantJump =
    bot.isGrounded && (dy < -28 || (tick + bot.slotIndex * 19) % 65 === 0);
  const wantDrop = bot.isGrounded && dy > 48 && Math.abs(dx) < 90 && tick % 40 === 0;

  const nearLeftAbyss = bot.position.x < 115;
  const nearRightAbyss = bot.position.x > session.currentMap.width - 115;

  return {
    ...EMPTY_INPUT_FRAME,
    seq: tick,
    left: nearLeftAbyss ? false : nearRightAbyss ? true : moveLeft,
    right: nearRightAbyss ? false : nearLeftAbyss ? true : moveRight,
    crouch: wantDrop,
    jumpHeld: wantJump || wantDrop || bot.velocity.y < 0,
    jumpJustPressed: wantJump || wantDrop,
    shootHeld: holdShoot,
    shootJustPressed: shootNow,
  };
}
