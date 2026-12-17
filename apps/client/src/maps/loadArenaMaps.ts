import type { ArenaMapJsonSchema } from '@arena/adapters';
import { OFFICIAL_MAP_FILES, parseArenaMapFromJson } from '@arena/adapters';
import type { ArenaMap } from '@arena/domain';

export async function loadArenaMaps(): Promise<ArenaMap[]> {
  const responses = await Promise.all(OFFICIAL_MAP_FILES.map((file) => fetch(`/maps/${file}`)));
  const schemas = (await Promise.all(responses.map((r) => r.json()))) as ArenaMapJsonSchema[];
  return schemas.map((s) => parseArenaMapFromJson(s));
}
