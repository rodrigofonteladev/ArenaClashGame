import { PlayerInputFrame } from '@arena/application';

const BIT_LEFT = 1 << 0;
const BIT_RIGHT = 1 << 1;
const BIT_UP = 1 << 2;
const BIT_CROUCH = 1 << 3;
const BIT_JUMP_HELD = 1 << 4;
const BIT_JUMP_JUST = 1 << 5;
const BIT_SHOOT_JUST = 1 << 6;
const BIT_PICKUP_JUST = 1 << 7;
const BIT_TAUNT_JUST = 1 << 8;
const BIT_MELEE_JUST = 1 << 9;
const BIT_SHOOT_HELD = 1 << 10;
const BIT_FEIGN_JUST = 1 << 11;

/**
 * Compact 6-byte Binary Network Codec for WebSocket Multiplayer:
 * Bytes 0..3: uint32 sequence number
 * Bytes 4..5: uint16 button bitmask
 */
export function encodeInputFrameBinary(frame: PlayerInputFrame): Uint8Array {
  const buf = new ArrayBuffer(6);
  const view = new DataView(buf);
  let mask = 0;
  if (frame.left) mask |= BIT_LEFT;
  if (frame.right) mask |= BIT_RIGHT;
  if (frame.up) mask |= BIT_UP;
  if (frame.crouch) mask |= BIT_CROUCH;
  if (frame.jumpHeld) mask |= BIT_JUMP_HELD;
  if (frame.jumpJustPressed) mask |= BIT_JUMP_JUST;
  if (frame.shootJustPressed) mask |= BIT_SHOOT_JUST;
  if (frame.pickupThrowJustPressed) mask |= BIT_PICKUP_JUST;
  if (frame.tauntJustPressed) mask |= BIT_TAUNT_JUST;
  if (frame.meleeJustPressed) mask |= BIT_MELEE_JUST;
  if (frame.shootHeld) mask |= BIT_SHOOT_HELD;
  if (frame.feignDeathJustPressed) mask |= BIT_FEIGN_JUST;

  view.setUint32(0, frame.seq >>> 0, true);
  view.setUint16(4, mask, true);
  return new Uint8Array(buf);
}

export function decodeInputFrameBinary(bytes: Uint8Array): PlayerInputFrame {
  if (bytes.byteLength < 6) {
    throw new Error('Invalid input packet length; expected 6 bytes.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const seq = view.getUint32(0, true);
  const mask = view.getUint16(4, true);

  return {
    seq,
    left: (mask & BIT_LEFT) !== 0,
    right: (mask & BIT_RIGHT) !== 0,
    up: (mask & BIT_UP) !== 0,
    crouch: (mask & BIT_CROUCH) !== 0,
    jumpHeld: (mask & BIT_JUMP_HELD) !== 0,
    jumpJustPressed: (mask & BIT_JUMP_JUST) !== 0,
    shootHeld: (mask & BIT_SHOOT_HELD) !== 0,
    shootJustPressed: (mask & BIT_SHOOT_JUST) !== 0,
    meleeJustPressed: (mask & BIT_MELEE_JUST) !== 0,
    pickupThrowJustPressed: (mask & BIT_PICKUP_JUST) !== 0,
    tauntJustPressed: (mask & BIT_TAUNT_JUST) !== 0,
    feignDeathJustPressed: (mask & BIT_FEIGN_JUST) !== 0,
  };
}
