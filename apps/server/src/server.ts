import { existsSync, readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { RawData, WebSocket, WebSocketServer } from 'ws';
import {
  ClientMessage,
  OFFICIAL_MAP_FILES,
  parseArenaMapFromJson,
  ArenaMapJsonSchema,
  sanitizePalette,
  sanitizePlayerName,
  sanitizeSpecies,
  ServerMessage,
} from '@arena/adapters';
import { ArenaMap } from '@arena/domain';
import { Room } from './Room';
import { RoomManager } from './RoomManager';

export { OFFICIAL_MAP_FILES } from '@arena/adapters';

export function loadArenaMapsFromDir(mapsDir: string): ArenaMap[] {
  return OFFICIAL_MAP_FILES.map((file) => {
    const raw = JSON.parse(readFileSync(join(mapsDir, file), 'utf-8')) as ArenaMapJsonSchema;
    return parseArenaMapFromJson(raw);
  });
}

export interface ServerOptions {
  port: number;
  host?: string;
  mapsDir: string;
  /** Built client (apps/client/dist). When present the same port serves game + WebSocket. */
  clientDir?: string;
  maxPlayers?: number;
}

export interface RunningServer {
  port: number;
  manager: RoomManager;
  close(): Promise<void>;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};

const HEARTBEAT_MS = 30_000;
const MAX_MESSAGE_BYTES = 1024;

function sendJson(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

async function serveStatic(
  clientDir: string,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
  const relative = urlPath === '/' ? 'index.html' : urlPath.replace(/^[/\\]+/, '');
  const filePath = normalize(join(clientDir, relative));

  // Block path traversal outside the client directory
  if (!filePath.startsWith(resolve(clientDir))) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    if (!info.isFile()) {
      throw new Error('not a file');
    }
    const body = await readFile(filePath);
    const ext = extname(filePath).toLowerCase();
    const cacheable = ext !== '.html' && ext !== '.json';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream',
      'Cache-Control': cacheable ? 'public, max-age=3600' : 'no-cache',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}

export async function startServer(options: ServerOptions): Promise<RunningServer> {
  const maps = loadArenaMapsFromDir(options.mapsDir);
  const manager = new RoomManager(maps, options.maxPlayers ?? 4);
  manager.startReaper();

  const clientDir =
    options.clientDir && existsSync(join(options.clientDir, 'index.html'))
      ? resolve(options.clientDir)
      : null;

  const httpServer = createServer((req, res) => {
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({ ok: true, rooms: manager.roomCount, players: manager.playerCount }),
      );
      return;
    }
    if (clientDir) {
      void serveStatic(clientDir, req, res);
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Arena server running. Build the client (npm run build) to serve the game here.');
  });

  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: MAX_MESSAGE_BYTES,
  });

  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      const tagged = client as WebSocket & { isAlive?: boolean };
      if (tagged.isAlive === false) {
        client.terminate();
        continue;
      }
      tagged.isAlive = false;
      client.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  wss.on('connection', (socket: WebSocket) => {
    const tagged = socket as WebSocket & { isAlive?: boolean };
    tagged.isAlive = true;
    socket.on('pong', () => {
      tagged.isAlive = true;
    });

    let room: Room | null = null;
    let playerId: string | null = null;

    const joinRoom = (
      target: Room,
      name: string,
      species: ReturnType<typeof sanitizeSpecies>,
      pal: number,
    ): void => {
      try {
        playerId = target.addPlayer(socket, name, species, pal);
        room = target;
        sendJson(socket, {
          t: 'welcome',
          you: playerId,
          room: target.code,
          maxPlayers: target.maxPlayers,
        });
      } catch (err) {
        sendJson(socket, { t: 'error', msg: (err as Error).message });
      }
    };

    socket.on('message', (data: RawData, isBinary: boolean) => {
      if (isBinary) {
        if (room && playerId) {
          const buf = data as Buffer;
          room.handleInputBytes(
            playerId,
            new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength),
          );
        }
        return;
      }

      let msg: ClientMessage;
      try {
        msg = JSON.parse(data.toString()) as ClientMessage;
      } catch {
        return;
      }

      switch (msg.t) {
        case 'create': {
          if (room) return;
          try {
            const created = manager.createRoom();
            joinRoom(
              created,
              sanitizePlayerName(msg.name),
              sanitizeSpecies(msg.species),
              sanitizePalette(msg.pal),
            );
          } catch (err) {
            sendJson(socket, { t: 'error', msg: (err as Error).message });
          }
          break;
        }
        case 'join': {
          if (room) return;
          const target = typeof msg.room === 'string' ? manager.getRoom(msg.room) : undefined;
          if (!target) {
            sendJson(socket, { t: 'error', msg: 'No existe una sala con ese código.' });
            return;
          }
          joinRoom(
            target,
            sanitizePlayerName(msg.name),
            sanitizeSpecies(msg.species),
            sanitizePalette(msg.pal),
          );
          break;
        }
        case 'look':
          if (room && playerId) {
            room.setLook(playerId, sanitizeSpecies(msg.species), sanitizePalette(msg.pal));
          }
          break;
        case 'ping':
          sendJson(socket, { t: 'pong', ts: typeof msg.ts === 'number' ? msg.ts : 0 });
          break;
        default:
          break;
      }
    });

    socket.on('close', () => {
      if (room && playerId) {
        room.removePlayer(playerId);
      }
      room = null;
      playerId = null;
    });
    socket.on('error', () => socket.terminate());
  });

  await new Promise<void>((resolveListen) => {
    httpServer.listen(options.port, options.host ?? '0.0.0.0', resolveListen);
  });
  const address = httpServer.address();
  const port = typeof address === 'object' && address ? address.port : options.port;

  return {
    port,
    manager,
    close: () =>
      new Promise<void>((resolveClose) => {
        clearInterval(heartbeat);
        manager.dispose();
        for (const client of wss.clients) {
          client.terminate();
        }
        wss.close(() => {
          httpServer.close(() => resolveClose());
        });
      }),
  };
}
