import { ElasticArenaCamera } from '@arena/adapters';
import {
  ArenaDoor,
  ArenaItem,
  ArenaMap,
  DomainEvent,
  Fighter,
  MysteryBlock,
  Projectile,
  SpecialChest,
  WeaponCrate,
} from '@arena/domain';
import { Application, Container, TextureStyle } from 'pixi.js';
import { ArenaEffects } from './ArenaEffects';
import { ArenaFighterView } from './ArenaFighterView';
import { ArenaItemView } from './ArenaItemView';
import { ArenaMapView } from './ArenaMapView';
import { ArenaProjectileView } from './ArenaProjectileView';
import { ArenaRenderAssets } from './ArenaRenderAssets';

/** Composes the Pixi scene, synchronizes its layers and positions the camera. */
export class PixiArenaRenderer {
  private readonly app = new Application();
  private readonly worldContainer = new Container();
  private readonly camera = new ElasticArenaCamera();
  private renderedMapId: string | null = null;
  private elapsedClockSec = 0;
  private readonly assets = new ArenaRenderAssets();
  private readonly effects = new ArenaEffects();
  private readonly mapView = new ArenaMapView(this.assets);
  private readonly itemView = new ArenaItemView(this.assets);
  private readonly fighterView = new ArenaFighterView(this.assets, this.effects);
  private readonly projectileView = new ArenaProjectileView(this.effects);

  async init(mountElement: HTMLElement): Promise<void> {
    TextureStyle.defaultOptions.scaleMode = 'nearest';

    await this.app.init({
      resizeTo: mountElement,
      background: '#030507',
      antialias: false,
      roundPixels: true,
    });

    mountElement.appendChild(this.app.canvas);

    this.worldContainer.addChild(
      this.mapView.bgLayer,
      this.mapView.decorBackLayer,
      this.mapView.mapLayer,
      this.mapView.doorsLayer,
      this.itemView.mysteryBlocksLayer,
      this.itemView.specialChestsLayer,
      this.mapView.spawnerLayer,
      this.itemView.cratesLayer,
      this.fighterView.laserLayer,
      this.itemView.itemsLayer,
      this.fighterView.fightersLayer,
      this.projectileView.projectilesLayer,
      this.effects.vfxLayer,
    );
    this.app.stage.addChild(this.worldContainer);

    await this.assets.load();
  }

  render(
    map: ArenaMap,
    fighters: readonly Fighter[],
    items: readonly ArenaItem[],
    crates: readonly WeaponCrate[],
    mysteryBlocks: readonly MysteryBlock[],
    doors: readonly ArenaDoor[],
    specialChests: readonly SpecialChest[],
    projectiles: readonly Projectile[],
    dtSeconds: number,
  ): void {
    this.elapsedClockSec += dtSeconds;

    if (this.renderedMapId !== map.id) {
      this.itemView.resetMapItems();
      this.mapView.rebuildArenaVisuals(map);
      this.camera.reset();
      this.renderedMapId = map.id;
    }

    this.mapView.syncDoors(doors);
    this.itemView.syncMysteryBlocks(mysteryBlocks, this.elapsedClockSec);
    this.itemView.syncSpecialChests(specialChests, this.elapsedClockSec);
    this.itemView.syncCrates(crates);
    this.itemView.syncWorldItems(items, this.elapsedClockSec);
    this.fighterView.syncFighters(map, doors, fighters, items, dtSeconds, this.elapsedClockSec);
    this.projectileView.drawProjectiles(projectiles);
    this.effects.updateParticles(dtSeconds);

    const screenW = this.app.screen.width;
    const screenH = this.app.screen.height;
    const camState = this.camera.update(fighters, map, screenW, screenH);

    const shake = this.effects.sampleShake(dtSeconds);

    this.worldContainer.scale.set(camState.zoom);
    this.worldContainer.position.set(
      Math.round(screenW / 2 - camState.centerX * camState.zoom + shake.x),
      Math.round(screenH / 2 - camState.centerY * camState.zoom + shake.y),
    );
  }

  onDomainEvent(event: DomainEvent): void {
    this.effects.onDomainEvent(event, (id) => this.fighterView.locateFighter(id));
  }
}
