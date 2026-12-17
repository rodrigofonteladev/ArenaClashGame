import { Projectile } from '@arena/domain';
import { Graphics } from 'pixi.js';
import type { ArenaEffects } from './ArenaEffects';

export class ArenaProjectileView {
  readonly projectilesLayer = new Graphics();

  constructor(private readonly effects: ArenaEffects) {}

  drawProjectiles(projectiles: readonly Projectile[]): void {
    this.projectilesLayer.clear();

    for (const proj of projectiles) {
      const p0 = proj.previousPosition;
      const p1 = proj.position;

      if (proj.style === 'net') {
        const r = 9;
        this.projectilesLayer
          .circle(p1.x, p1.y, r)
          .stroke({ width: 2, color: 0xf8fafc, alpha: 0.95 });
        this.projectilesLayer
          .moveTo(p1.x - r, p1.y)
          .lineTo(p1.x + r, p1.y)
          .moveTo(p1.x, p1.y - r)
          .lineTo(p1.x, p1.y + r)
          .moveTo(p1.x - r * 0.7, p1.y - r * 0.7)
          .lineTo(p1.x + r * 0.7, p1.y + r * 0.7)
          .moveTo(p1.x - r * 0.7, p1.y + r * 0.7)
          .lineTo(p1.x + r * 0.7, p1.y - r * 0.7)
          .stroke({ width: 1.5, color: 0xe2e8f0, alpha: 0.9 });
      } else if (proj.style === 'grenade_shell') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 4.5, color: 0xf97316, alpha: 0.85 });
        this.projectilesLayer.circle(p1.x, p1.y, 5).fill(0x07090d);
        this.projectilesLayer.circle(p1.x, p1.y, 3.6).fill(0xef4444);
        this.projectilesLayer.circle(p1.x + 1, p1.y - 1, 1.6).fill(0xfef08a);
        if (Math.random() < 0.65) {
          this.effects.spawnBurst(p1.x, p1.y, 1, 0xcbd5e1, 35);
        }
      } else if (proj.style === 'ricochet') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 4.5, color: 0x22f3ff, alpha: 0.95 });
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 2, color: 0xfef08a, alpha: 1 });
        this.projectilesLayer.circle(p1.x, p1.y, 3.5).fill(0xffffff);
      } else if (proj.style === 'plasma') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 4, color: 0xe879f9, alpha: 0.95 });
        this.projectilesLayer.circle(p1.x, p1.y, 3).fill(0xffffff);
      } else if (proj.style === 'magnum') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 4, color: 0xfacc15, alpha: 1 });
        this.projectilesLayer.rect(p1.x - 2.5, p1.y - 2.5, 5, 5).fill(0xffffff);
      } else if (proj.style === 'laser') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 4, color: 0x22f3ff, alpha: 0.95 });
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 1.8, color: 0xffffff, alpha: 1 });
      } else if (proj.style === 'pellet') {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 2.2, color: 0xffb703, alpha: 0.9 });
        this.projectilesLayer.rect(p1.x - 2, p1.y - 2, 4, 4).fill(0xfff3b0);
      } else {
        this.projectilesLayer
          .moveTo(p0.x, p0.y)
          .lineTo(p1.x, p1.y)
          .stroke({ width: 3, color: 0xffd166, alpha: 0.95 });
        this.projectilesLayer.rect(p1.x - 2, p1.y - 2, 4.5, 4.5).fill(0xffffff);
      }
    }
  }
}
