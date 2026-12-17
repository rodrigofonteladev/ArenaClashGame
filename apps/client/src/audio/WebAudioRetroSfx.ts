import { DomainEvent } from '@arena/domain';

/**
 * Pure Infrastructure Audio Adapter:
 * Synthesizes zero-latency 16-bit arcade sound effects directly via Web Audio API.
 */
export class WebAudioRetroSfx {
  private ctx: AudioContext | null = null;
  muted = false;

  constructor() {
    const unlock = () => {
      if (!this.ctx) {
        this.ctx = new AudioContext();
      } else if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    };
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  onDomainEvent(event: DomainEvent): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      return;
    }

    switch (event.type) {
      case 'FIGHTER_JUMPED':
        this.playTone(230, 480, 0.08, 'square', 0.08);
        break;
      case 'FIGHTER_SLIDE_STARTED':
        this.playNoiseBurst(0.11, 0.09);
        this.playTone(280, 160, 0.09, 'triangle', 0.08);
        break;
      case 'FIGHTER_FEIGN_TOGGLED':
        if (event.feigning) {
          this.playTone(190, 82, 0.1, 'triangle', 0.11);
        } else {
          this.playTone(210, 380, 0.08, 'square', 0.09);
        }
        break;
      case 'FIGHTER_GROUND_BOOSTED':
        this.playNoiseBurst(0.14, 0.18);
        this.playTone(150, 520, 0.13, 'sawtooth', 0.14);
        break;
      case 'FIGHTER_TAUNTED':
        if (event.species === 'outlaw_duck') {
          // Authentic retro nasal Duck QUACK!
          this.playTone(390, 235, 0.12, 'sawtooth', 0.14);
          this.playNoiseBurst(0.06, 0.05);
        } else {
          this.playTone(540, 780, 0.07, 'sawtooth', 0.09);
        }
        break;
      case 'FIGHTER_MELEE_SWUNG':
        this.playTone(260, 120, 0.06, 'triangle', 0.1);
        break;
      case 'CRATE_DAMAGED':
        this.playNoiseBurst(0.06, 0.14);
        this.playTone(220, 115, 0.07, 'square', 0.13);
        break;
      case 'CRATE_BROKEN':
        this.playNoiseBurst(0.14, 0.22);
        this.playTone(280, 85, 0.14, 'sawtooth', 0.16);
        break;
      case 'SPECIAL_CHEST_OPENED':
        this.playTone(440, 880, 0.1, 'square', 0.14);
        setTimeout(() => {
          if (!this.muted && this.ctx?.state === 'running') {
            this.playTone(660, 1320, 0.14, 'square', 0.15);
          }
        }, 70);
        break;
      case 'DOOR_TOGGLED':
        this.playTone(event.isOpen ? 240 : 420, event.isOpen ? 460 : 210, 0.06, 'sine', 0.06);
        break;
      case 'MYSTERY_BLOCK_STRUCK':
        if (event.grantedWeapon) {
          this.playTone(523, 784, 0.08, 'square', 0.11);
          setTimeout(() => {
            if (!this.muted && this.ctx?.state === 'running') {
              this.playTone(659, 1046, 0.11, 'square', 0.12);
            }
          }, 65);
        } else {
          this.playTone(150, 95, 0.06, 'triangle', 0.1);
        }
        break;
      case 'ITEM_PICKED_UP':
        this.playTone(420, 680, 0.07, 'triangle', 0.11);
        break;
      case 'ITEM_THROWN':
        this.playTone(320, 140, 0.08, 'triangle', 0.09);
        break;
      case 'WEAPON_DRY_CLICK':
        this.playTone(900, 650, 0.03, 'square', 0.07);
        break;
      case 'GRENADE_PIN_PULLED':
        this.playTone(1150, 1450, 0.06, 'sine', 0.12);
        break;
      case 'WEAPON_FIRED':
        if (event.weaponKind === 'pistol') {
          this.playNoiseBurst(0.07, 0.13);
          this.playTone(380, 110, 0.07, 'sawtooth', 0.12);
        } else if (event.weaponKind === 'shotgun') {
          this.playNoiseBurst(0.18, 0.24);
          this.playTone(180, 55, 0.17, 'sawtooth', 0.18);
        } else if (event.weaponKind === 'magnum') {
          this.playNoiseBurst(0.14, 0.22);
          this.playTone(260, 65, 0.16, 'sawtooth', 0.2);
        } else if (event.weaponKind === 'plasma') {
          this.playTone(760, 290, 0.06, 'square', 0.1);
        } else if (event.weaponKind === 'netgun') {
          this.playNoiseBurst(0.09, 0.12);
          this.playTone(460, 240, 0.1, 'triangle', 0.13);
        } else if (event.weaponKind === 'sniper') {
          this.playTone(980, 190, 0.16, 'sawtooth', 0.16);
        } else if (event.weaponKind === 'grenade_launcher') {
          this.playNoiseBurst(0.13, 0.19);
          this.playTone(210, 75, 0.15, 'triangle', 0.2);
        } else if (event.weaponKind === 'ricochet_revolver') {
          this.playNoiseBurst(0.11, 0.2);
          this.playTone(640, 180, 0.15, 'sawtooth', 0.19);
        }
        break;
      case 'PROJECTILE_RICOCHETED':
        this.playTone(1350, 2450, 0.09, 'sine', 0.13);
        break;
      case 'FIGHTER_NETTED':
        this.playTone(620, 210, 0.15, 'sine', 0.15);
        break;
      case 'NETTED_FIGHTER_GRABBED':
        this.playTone(260, 520, 0.11, 'triangle', 0.14);
        break;
      case 'NETTED_FIGHTER_THROWN':
        this.playNoiseBurst(0.1, 0.14);
        this.playTone(460, 140, 0.14, 'sawtooth', 0.16);
        break;
      case 'EXPLOSION_TRIGGERED':
        this.playNoiseBurst(0.36, 0.32);
        this.playTone(130, 32, 0.35, 'sawtooth', 0.24);
        break;
      case 'HELMET_BROKEN':
      case 'CHESTPLATE_BROKEN':
      case 'FIGHTER_DISARMED':
        this.playTone(980, 520, 0.11, 'square', 0.14);
        break;
      case 'FIGHTER_ELIMINATED':
        this.playTone(300, 75, 0.22, 'sawtooth', 0.16);
        break;
      case 'ROUND_ENDED':
        this.playTone(440, 660, 0.18, 'triangle', 0.14);
        break;
      default:
        break;
    }
  }

  private playTone(
    startHz: number,
    endHz: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
  ): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), now + durationSec);

    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec);
  }

  private playNoiseBurst(durationSec: number, gainPeak: number): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const sampleCount = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }
}
