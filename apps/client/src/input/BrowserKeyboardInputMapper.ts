import { EMPTY_INPUT_FRAME, PlayerInputFrame } from '@arena/application';

export interface KeyBindingProfile {
  left: string[];
  right: string[];
  jump: string[];
  crouch: string[];
  shoot: string[];
  melee: string[];
  pickupThrow: string[];
  up: string[];
  taunt: string[];
  feignDeath: string[];
}

export type BindableAction = keyof KeyBindingProfile;

export const BINDABLE_ACTIONS_ORDER: readonly {
  readonly action: BindableAction;
  readonly label: string;
}[] = [
  { action: 'left', label: 'Mover Izquierda' },
  { action: 'right', label: 'Mover Derecha' },
  { action: 'jump', label: 'Saltar / Wall-Jump' },
  { action: 'crouch', label: 'Agacharse / Slide / Apuntar Abajo' },
  { action: 'shoot', label: 'Disparar / Lanzar Rival / Golpear' },
  { action: 'pickupThrow', label: 'Agarrar / Lanzar Arma o Rival en Red' },
  { action: 'melee', label: 'Golpear Caja (Dedicado)' },
  { action: 'up', label: 'Apuntar Arriba' },
  { action: 'taunt', label: 'Grito / ¡Cuac!' },
  { action: 'feignDeath', label: 'Tirarse / Fingir Muerte' },
];

export const DEFAULT_PLAYER_1_KEYS: KeyBindingProfile = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW', 'Space'],
  crouch: ['KeyS'],
  shoot: ['KeyF', 'Mouse0'],
  pickupThrow: ['KeyE', 'Mouse2'],
  melee: ['KeyV', 'KeyC'],
  up: ['KeyR', 'KeyI'],
  taunt: ['KeyQ'],
  feignDeath: ['KeyZ', 'KeyX'],
};

export const DEFAULT_PLAYER_2_KEYS: KeyBindingProfile = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp', 'Numpad0'],
  crouch: ['ArrowDown'],
  shoot: ['Enter', 'Numpad1'],
  pickupThrow: ['Period', 'Numpad2'],
  melee: ['Slash', 'Numpad3'],
  up: ['Numpad8'],
  taunt: ['ShiftRight'],
  feignDeath: ['Comma', 'Numpad4'],
};

const STORAGE_KEY = 'camo_clash_keybindings_v1';

export function cloneProfile(p: KeyBindingProfile): KeyBindingProfile {
  return {
    left: [...p.left],
    right: [...p.right],
    jump: [...p.jump],
    crouch: [...p.crouch],
    shoot: [...p.shoot],
    melee: [...p.melee],
    pickupThrow: [...p.pickupThrow],
    up: [...p.up],
    taunt: [...p.taunt],
    feignDeath: [...p.feignDeath],
  };
}

export function loadSavedKeyBindings(): { p1: KeyBindingProfile; p2: KeyBindingProfile } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { p1: cloneProfile(DEFAULT_PLAYER_1_KEYS), p2: cloneProfile(DEFAULT_PLAYER_2_KEYS) };
    }
    const parsed = JSON.parse(raw) as {
      p1?: Partial<KeyBindingProfile>;
      p2?: Partial<KeyBindingProfile>;
    };
    return {
      p1: { ...cloneProfile(DEFAULT_PLAYER_1_KEYS), ...parsed.p1 },
      p2: { ...cloneProfile(DEFAULT_PLAYER_2_KEYS), ...parsed.p2 },
    };
  } catch {
    return { p1: cloneProfile(DEFAULT_PLAYER_1_KEYS), p2: cloneProfile(DEFAULT_PLAYER_2_KEYS) };
  }
}

export function saveKeyBindings(p1: KeyBindingProfile, p2: KeyBindingProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ p1, p2 }));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function mouseButtonToCode(button: number): string {
  return `Mouse${button}`;
}

export function formatKeyCode(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  const map: Record<string, string> = {
    Mouse0: '🖱️ Clic Izq',
    Mouse1: '🖱️ Clic Rueda',
    Mouse2: '🖱️ Clic Der',
    Mouse3: '🖱️ Lateral 4',
    Mouse4: '🖱️ Lateral 5',
    Space: 'Espacio',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    ShiftLeft: 'Shift Izq',
    ShiftRight: 'Shift Der',
    ControlLeft: 'Ctrl Izq',
    ControlRight: 'Ctrl Der',
    AltLeft: 'Alt Izq',
    AltRight: 'Alt Der',
    Enter: 'Enter',
    Period: '.',
    Comma: ',',
    Slash: '/',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Tab: 'Tab',
  };
  return map[code] ?? code;
}

function isInteractiveUiElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) {
    return false;
  }
  return Boolean(target.closest('button, .hud-card, .modal-backdrop'));
}

export class BrowserKeyboardInputMapper {
  private readonly heldCodes = new Set<string>();
  private readonly justPressedCodes = new Set<string>();
  private seqCounter = 0;
  private enabled = true;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (ev) => {
      if (!this.enabled) {
        return;
      }
      if (
        ev.code === 'Space' ||
        ev.code === 'ArrowUp' ||
        ev.code === 'ArrowDown' ||
        ev.code === 'ArrowLeft' ||
        ev.code === 'ArrowRight'
      ) {
        ev.preventDefault();
      }
      if (!this.heldCodes.has(ev.code)) {
        this.justPressedCodes.add(ev.code);
      }
      this.heldCodes.add(ev.code);
    });

    target.addEventListener('keyup', (ev) => {
      this.heldCodes.delete(ev.code);
    });

    // Support Mouse Buttons (Left, Middle/Wheel, Right, Side 4 & 5) on the game canvas!
    target.addEventListener('mousedown', (ev) => {
      if (!this.enabled || isInteractiveUiElement(ev.target)) {
        return;
      }
      if (ev.button === 1 || ev.button === 2) {
        ev.preventDefault();
      }
      const code = mouseButtonToCode(ev.button);
      if (!this.heldCodes.has(code)) {
        this.justPressedCodes.add(code);
      }
      this.heldCodes.add(code);
    });

    target.addEventListener('mouseup', (ev) => {
      this.heldCodes.delete(mouseButtonToCode(ev.button));
    });

    target.addEventListener('contextmenu', (ev) => {
      if (!isInteractiveUiElement(ev.target)) {
        ev.preventDefault();
      }
    });

    target.addEventListener('blur', () => {
      this.clearState();
    });
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.clearState();
    }
  }

  clearState(): void {
    this.heldCodes.clear();
    this.justPressedCodes.clear();
  }

  sampleProfile(profile: KeyBindingProfile): PlayerInputFrame {
    if (!this.enabled) {
      return EMPTY_INPUT_FRAME;
    }
    this.seqCounter++;
    return {
      seq: this.seqCounter,
      left: this.isAnyHeld(profile.left),
      right: this.isAnyHeld(profile.right),
      up: this.isAnyHeld(profile.up),
      crouch: this.isAnyHeld(profile.crouch),
      jumpHeld: this.isAnyHeld(profile.jump),
      jumpJustPressed: this.consumeAnyJustPressed(profile.jump),
      shootHeld: this.isAnyHeld(profile.shoot),
      shootJustPressed: this.consumeAnyJustPressed(profile.shoot),
      meleeJustPressed: this.consumeAnyJustPressed(profile.melee),
      pickupThrowJustPressed: this.consumeAnyJustPressed(profile.pickupThrow),
      tauntJustPressed: this.consumeAnyJustPressed(profile.taunt),
      feignDeathJustPressed: this.consumeAnyJustPressed(profile.feignDeath),
    };
  }

  endTickFrame(): void {
    this.justPressedCodes.clear();
  }

  private isAnyHeld(codes: readonly string[]): boolean {
    for (const c of codes) {
      if (this.heldCodes.has(c.trim())) {
        return true;
      }
    }
    return false;
  }

  private consumeAnyJustPressed(codes: readonly string[]): boolean {
    for (const c of codes) {
      if (this.justPressedCodes.has(c.trim())) {
        return true;
      }
    }
    return false;
  }
}
