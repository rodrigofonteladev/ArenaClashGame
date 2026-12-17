export interface PlayerInputFrame {
  readonly seq: number;
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly crouch: boolean;
  readonly jumpHeld: boolean;
  readonly jumpJustPressed: boolean;
  readonly shootHeld?: boolean;
  readonly shootJustPressed: boolean;
  readonly meleeJustPressed?: boolean;
  readonly pickupThrowJustPressed: boolean;
  readonly tauntJustPressed: boolean;
  readonly feignDeathJustPressed?: boolean;
}

export const EMPTY_INPUT_FRAME: PlayerInputFrame = {
  seq: 0,
  left: false,
  right: false,
  up: false,
  crouch: false,
  jumpHeld: false,
  jumpJustPressed: false,
  shootHeld: false,
  shootJustPressed: false,
  meleeJustPressed: false,
  pickupThrowJustPressed: false,
  tauntJustPressed: false,
  feignDeathJustPressed: false,
};
