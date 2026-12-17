import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { startServer } from './server';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = resolve(here, '../../..');

const port = Number(process.env.PORT ?? 8080);
const mapsDir = process.env.MAPS_DIR ?? resolve(repoRoot, 'apps/client/public/maps');
const clientDir = process.env.CLIENT_DIR ?? resolve(repoRoot, 'apps/client/dist');
const maxPlayers = Number(process.env.MAX_PLAYERS ?? 4);

const running = await startServer({ port, mapsDir, clientDir, maxPlayers });

console.log(
  `[Arena Server] Listening on :${running.port} | maxPlayers/sala=${maxPlayers} | WebSocket en /ws | cliente=${clientDir}`,
);

const shutdown = (): void => {
  console.log('[Arena Server] Cerrando...');
  void running.close().then(() => process.exit(0));
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
