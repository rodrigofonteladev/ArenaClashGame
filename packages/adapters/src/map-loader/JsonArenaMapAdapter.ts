import {
  ArenaDoorDefinition,
  ArenaItemKind,
  ArenaMap,
  ArenaPlatform,
  ArenaVisualTheme,
  ForestTreeDecoration,
  MysteryBlockDefinition,
  PlatformCollisionKind,
  SpawnerDeliveryMode,
  SpecialChestDefinition,
  Vector2,
} from '@arena/domain';

export interface ArenaMapJsonSchema {
  readonly id: string;
  readonly name: string;
  readonly theme?: ArenaVisualTheme;
  readonly tileSize: number;
  readonly gridCols: number;
  readonly gridRows: number;
  readonly platforms: readonly {
    readonly id: string;
    readonly col: number;
    readonly row: number;
    readonly widthCols: number;
    readonly heightRows?: number;
    readonly kind: PlatformCollisionKind;
  }[];
  readonly spawnPoints: readonly { readonly col: number; readonly row: number }[];
  readonly weaponSpawners?: readonly {
    readonly id: string;
    readonly col: number;
    readonly row: number;
    readonly respawnSeconds?: number;
    readonly fixedItemKind?: ArenaItemKind;
    readonly deliveryMode?: SpawnerDeliveryMode;
  }[];
  readonly mysteryBlocks?: readonly {
    readonly id: string;
    readonly col: number;
    readonly row: number;
    readonly rechargeSeconds?: number;
  }[];
  readonly doors?: readonly {
    readonly id: string;
    readonly col: number;
    readonly row: number;
    readonly heightRows?: number;
  }[];
  readonly specialChests?: readonly {
    readonly id: string;
    readonly col: number;
    readonly row: number;
    readonly respawnSeconds?: number;
  }[];
  readonly trees?: readonly ForestTreeDecoration[];
}

/**
 * Adapter translating grid-based JSON Arena Maps into validated Domain ArenaMap objects.
 */
export function parseArenaMapFromJson(schema: ArenaMapJsonSchema): ArenaMap {
  if (schema.spawnPoints.length < 8) {
    throw new Error(
      `Arena "${schema.id}" has only ${schema.spawnPoints.length} spawn points; at least 8 are required for future 8-player scaling.`,
    );
  }

  const ts = schema.tileSize;
  const width = schema.gridCols * ts;
  const height = schema.gridRows * ts;

  const platforms: ArenaPlatform[] = schema.platforms.map((p) => ({
    id: p.id,
    kind: p.kind,
    bounds: {
      x: p.col * ts,
      y: p.row * ts,
      width: p.widthCols * ts,
      height: p.kind === 'oneWay' ? Math.max(10, Math.round(ts * 0.35)) : (p.heightRows ?? 1) * ts,
    },
  }));

  const spawnPoints = schema.spawnPoints.map(
    (sp) => new Vector2((sp.col + 0.5) * ts, sp.row * ts),
  );

  const weaponSpawners = (schema.weaponSpawners ?? []).map((ws) => ({
    id: ws.id,
    position: new Vector2((ws.col + 0.5) * ts, ws.row * ts),
    respawnSeconds: ws.respawnSeconds ?? 8,
    fixedItemKind: ws.fixedItemKind,
    deliveryMode: ws.deliveryMode ?? 'mixed',
  }));

  const mysteryBlocks: MysteryBlockDefinition[] = (schema.mysteryBlocks ?? []).map((mb) => ({
    id: mb.id,
    bounds: {
      x: mb.col * ts,
      y: mb.row * ts,
      width: ts,
      height: ts,
    },
    rechargeSeconds: mb.rechargeSeconds ?? 9,
  }));

  const doorWidth = 12;
  const doors: ArenaDoorDefinition[] = (schema.doors ?? []).map((d) => ({
    id: d.id,
    bounds: {
      x: d.col * ts + Math.round((ts - doorWidth) / 2),
      y: d.row * ts,
      width: doorWidth,
      height: (d.heightRows ?? 2) * ts,
    },
  }));

  const specialChests: SpecialChestDefinition[] = (schema.specialChests ?? []).map((sc) => ({
    id: sc.id,
    position: new Vector2((sc.col + 0.5) * ts, sc.row * ts),
    respawnSeconds: sc.respawnSeconds ?? 18,
  }));

  return {
    id: schema.id,
    name: schema.name,
    theme: schema.theme ?? 'industrial',
    width,
    height,
    tileSize: ts,
    killY: height + ts * 3,
    platforms,
    spawnPoints,
    weaponSpawners,
    mysteryBlocks,
    doors,
    specialChests,
    trees: schema.trees ?? [],
  };
}
