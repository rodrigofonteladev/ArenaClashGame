import { DomainEvent } from '@arena/domain';
import { Container, Graphics } from 'pixi.js';

interface VfxParticle {
  gfx: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  vr: number;
  life: number;
  maxLife: number;
}

export class ArenaEffects {
  readonly vfxLayer = new Container();
  private readonly particles: VfxParticle[] = [];
  private shakeMagnitudePx = 0;

  onDomainEvent(
    event: DomainEvent,
    locateFighter: (id: string) => { x: number; y: number } | undefined,
  ): void {
    switch (event.type) {
      case 'FIGHTER_JUMPED':
      case 'FIGHTER_LANDED':
        this.spawnBurst(event.x, event.y, event.type === 'FIGHTER_JUMPED' ? 6 : 4, 0xcbd5e1, 80);
        break;
      case 'FIGHTER_SLIDE_STARTED':
        this.spawnBurst(event.x, event.y - 2, 7, 0xe2e8f0, 110);
        break;
      case 'FIGHTER_GROUND_BOOSTED':
        this.spawnGroundBoostRing(event.x, event.y);
        this.addScreenShake(6);
        break;
      case 'FIGHTER_NETTED':
        this.spawnBurst(event.x, event.y, 12, 0xf8fafc, 140);
        this.addScreenShake(3);
        break;
      case 'FIGHTER_TAUNTED':
        this.spawnBurst(
          event.x,
          event.y - 26,
          5,
          event.species === 'outlaw_duck' ? 0xffd166 : 0x6ee748,
          70,
        );
        break;
      case 'CRATE_DAMAGED':
        this.spawnWoodSplinters(event.x, event.y, 6);
        this.addScreenShake(2.5);
        break;
      case 'CRATE_BROKEN':
        this.spawnWoodSplinters(event.x, event.y, 16);
        this.spawnBurst(event.x, event.y, 8, 0xffd166, 130);
        this.addScreenShake(5);
        break;
      case 'SPECIAL_CHEST_OPENED':
        this.spawnBurst(event.x, event.y, 18, 0xffd166, 185);
        this.spawnBurst(event.x, event.y, 10, 0x22f3ff, 145);
        this.addScreenShake(5.5);
        break;
      case 'FIGHTER_MELEE_SWUNG':
        this.spawnBurst(event.x, event.y, 4, 0xf8fafc, 75);
        break;
      case 'MYSTERY_BLOCK_STRUCK':
        if (event.grantedWeapon) {
          this.spawnBurst(event.x, event.y, 12, 0xffd166, 150);
          this.addScreenShake(3);
        }
        break;
      case 'WEAPON_FIRED': {
        const flashColor =
          event.weaponKind === 'sniper' || event.weaponKind === 'ricochet_revolver'
            ? 0x22f3ff
            : event.weaponKind === 'plasma'
              ? 0xe879f9
              : event.weaponKind === 'netgun'
                ? 0xf8fafc
                : event.weaponKind === 'grenade_launcher'
                  ? 0xf97316
                  : 0xffd166;
        this.spawnMuzzleFlash(event.muzzleX, event.muzzleY, flashColor);
        if (
          event.weaponKind !== 'sniper' &&
          event.weaponKind !== 'plasma' &&
          event.weaponKind !== 'netgun'
        ) {
          this.spawnShellCasing(
            event.muzzleX - event.dirX * 10,
            event.muzzleY - 3,
            -event.dirX * 70,
          );
        }
        this.addScreenShake(
          event.weaponKind === 'shotgun' ||
            event.weaponKind === 'magnum' ||
            event.weaponKind === 'grenade_launcher'
            ? 5.5
            : event.weaponKind === 'sniper' || event.weaponKind === 'ricochet_revolver'
              ? 4
              : 1.8,
        );
        break;
      }
      case 'PROJECTILE_IMPACTED_WALL':
        this.spawnBurst(event.x, event.y, 5, 0xffd166, 110);
        break;
      case 'PROJECTILE_RICOCHETED':
        this.spawnBurst(event.x, event.y, 9, 0x22f3ff, 155);
        this.spawnBurst(event.x, event.y, 5, 0xffd166, 120);
        break;
      case 'HELMET_BROKEN':
        this.spawnFlyingBrokenHelmet(event.x, event.y);
        this.spawnBurst(event.x, event.y, 10, 0xffd166, 150);
        this.addScreenShake(4.5);
        break;
      case 'CHESTPLATE_BROKEN':
        this.spawnFlyingBrokenChestplate(event.x, event.y);
        this.spawnBurst(event.x, event.y, 12, 0x60a5fa, 165);
        this.addScreenShake(5);
        break;
      case 'FIGHTER_DISARMED':
        this.spawnBurst(event.x, event.y, 7, 0x5ce1e6, 120);
        this.addScreenShake(3);
        break;
      case 'EXPLOSION_TRIGGERED':
        this.spawnExplosionVisual(event.x, event.y, event.radiusPx);
        this.addScreenShake(12);
        break;
      case 'FIGHTER_ELIMINATED': {
        const fNode = locateFighter(event.fighterId);
        if (fNode) {
          this.spawnBurst(fNode.x, fNode.y - 16, 16, 0xff6b6b, 190);
        }
        this.addScreenShake(7);
        break;
      }
      default:
        break;
    }
  }

  private addScreenShake(amount: number): void {
    this.shakeMagnitudePx = Math.min(16, Math.max(this.shakeMagnitudePx, amount));
  }

  spawnJetpackSmokePuff(x: number, y: number, dirSign: number): void {
    const count = 2;
    for (let i = 0; i < count; i++) {
      const gfx = new Graphics();
      const size = 4 + Math.floor(Math.random() * 5);
      const shade = Math.random() < 0.22 ? 0xfdba74 : Math.random() < 0.55 ? 0xf8fafc : 0xcbd5e1;
      gfx.rect(-size / 2, -size / 2, size, size).fill({ color: shade, alpha: 0.9 });
      gfx.position.set(x + (Math.random() - 0.5) * 9, y + (Math.random() - 0.5) * 4);
      this.vfxLayer.addChild(gfx);
      const maxLife = 0.34 + Math.random() * 0.2;
      this.particles.push({
        gfx,
        vx: -dirSign * (12 + Math.random() * 24) + (Math.random() - 0.5) * 32,
        vy: 95 + Math.random() * 75,
        gravity: -155, // Smoke shoots down from thruster, then billows & drifts lazily!
        vr: (Math.random() - 0.5) * 5,
        life: maxLife,
        maxLife,
      });
    }
  }

  private spawnFlyingBrokenChestplate(x: number, y: number): void {
    for (const side of [-1, 1]) {
      const gfx = new Graphics();
      gfx.rect(-5, -5, 10, 10).fill(0x3b82f6);
      gfx.rect(-3, -3, 6, 4).fill(0xcbd5e1);
      gfx.position.set(x + side * 4, y);
      this.vfxLayer.addChild(gfx);
      this.particles.push({
        gfx,
        vx: side * (85 + Math.random() * 75),
        vy: -190 - Math.random() * 50,
        gravity: 780,
        vr: side * 14,
        life: 0.62,
        maxLife: 0.62,
      });
    }
  }

  private spawnGroundBoostRing(x: number, y: number): void {
    const ring = new Graphics();
    ring.ellipse(0, 0, 22, 7).stroke({ width: 3, color: 0xffd166, alpha: 0.95 });
    ring.position.set(x, y - 2);
    this.vfxLayer.addChild(ring);
    this.particles.push({
      gfx: ring,
      vx: 0,
      vy: 15,
      gravity: 0,
      vr: 0,
      life: 0.16,
      maxLife: 0.16,
    });
    this.spawnBurst(x, y - 2, 10, 0xffd166, 150);
  }

  private spawnWoodSplinters(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const gfx = new Graphics();
      gfx.rect(-3, -1.5, 6, 3).fill(i % 2 === 0 ? 0xd97724 : 0x7c3f16);
      gfx.position.set(x + (Math.random() - 0.5) * 14, y + (Math.random() - 0.5) * 14);
      this.vfxLayer.addChild(gfx);
      this.particles.push({
        gfx,
        vx: (Math.random() - 0.5) * 190,
        vy: -80 - Math.random() * 140,
        gravity: 650,
        vr: (Math.random() - 0.5) * 18,
        life: 0.42,
        maxLife: 0.42,
      });
    }
  }

  private spawnMuzzleFlash(x: number, y: number, color: number): void {
    const gfx = new Graphics();
    gfx.circle(0, 0, 8).fill({ color, alpha: 0.95 });
    gfx.circle(0, 0, 4).fill(0xffffff);
    gfx.position.set(x, y);
    this.vfxLayer.addChild(gfx);
    this.particles.push({
      gfx,
      vx: 0,
      vy: 0,
      gravity: 0,
      vr: 0,
      life: 0.06,
      maxLife: 0.06,
    });
  }

  private spawnShellCasing(x: number, y: number, vxBase: number): void {
    const gfx = new Graphics();
    gfx.rect(-2, -1, 4, 2).fill(0xfbbf24);
    gfx.position.set(x, y);
    this.vfxLayer.addChild(gfx);
    this.particles.push({
      gfx,
      vx: vxBase + (Math.random() - 0.5) * 40,
      vy: -110 - Math.random() * 50,
      gravity: 620,
      vr: (Math.random() - 0.5) * 18,
      life: 0.45,
      maxLife: 0.45,
    });
  }

  private spawnFlyingBrokenHelmet(x: number, y: number): void {
    const gfx = new Graphics();
    gfx.rect(-7, -4, 14, 8).fill(0xcbd5e1);
    gfx.rect(-7, 0, 14, 2.5).fill(0xffd166);
    gfx.position.set(x, y);
    this.vfxLayer.addChild(gfx);
    this.particles.push({
      gfx,
      vx: (Math.random() - 0.5) * 160,
      vy: -220,
      gravity: 780,
      vr: 14,
      life: 0.65,
      maxLife: 0.65,
    });
  }

  private spawnExplosionVisual(x: number, y: number, radiusPx: number): void {
    const ring = new Graphics();
    ring.circle(0, 0, radiusPx * 0.85).fill({ color: 0xff9f1c, alpha: 0.75 });
    ring.circle(0, 0, radiusPx * 0.48).fill({ color: 0xffffff, alpha: 0.95 });
    ring.position.set(x, y);
    this.vfxLayer.addChild(ring);
    this.particles.push({
      gfx: ring,
      vx: 0,
      vy: 0,
      gravity: 0,
      vr: 0,
      life: 0.18,
      maxLife: 0.18,
    });

    this.spawnBurst(x, y, 22, 0xff6b35, 240);
    this.spawnBurst(x, y, 12, 0xffd166, 170);
  }

  spawnBurst(x: number, y: number, count: number, color: number, speed: number): void {
    for (let i = 0; i < count; i++) {
      const gfx = new Graphics();
      gfx.rect(-2, -2, 3.5, 3.5).fill(color);
      gfx.position.set(x + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10);
      this.vfxLayer.addChild(gfx);
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const maxLife = 0.26 + Math.random() * 0.18;
      this.particles.push({
        gfx,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        gravity: 340,
        vr: 0,
        life: maxLife,
        maxLife,
      });
    }
  }

  updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life -= dt;
      if (p.life <= 0) {
        this.vfxLayer.removeChild(p.gfx);
        p.gfx.destroy();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.gfx.x += p.vx * dt;
      p.gfx.y += p.vy * dt;
      p.gfx.rotation += p.vr * dt;
      p.gfx.alpha = Math.max(0, p.life / p.maxLife);
    }
  }

  sampleShake(dtSeconds: number): { x: number; y: number } {
    this.shakeMagnitudePx = Math.max(0, this.shakeMagnitudePx - dtSeconds * 28);
    return {
      x: (Math.random() - 0.5) * 2 * this.shakeMagnitudePx,
      y: (Math.random() - 0.5) * 2 * this.shakeMagnitudePx,
    };
  }
}
