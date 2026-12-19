import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 80);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg']);

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok\n');
    return;
  }

  let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DIST_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // SPA fallback to index.html if file not found
  if (!fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
  } else {
    filePath = resolved;
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found (run npm run build first)');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const headers = { 'Content-Type': contentType };

  if (urlPath.startsWith('/assets/')) {
    headers['Cache-Control'] = 'public, max-age=2592000, immutable';
  } else if (ext === '.html') {
    headers['Cache-Control'] = 'no-cache';
  }

  const acceptEncoding = req.headers['accept-encoding'] || '';
  const shouldGzip = COMPRESSIBLE.has(ext) && acceptEncoding.includes('gzip');

  if (shouldGzip) {
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
  } else {
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  }
}

const server = http.createServer(serveStatic);

// ================= WEBSOCKET MULTIPLAYER ROOMS =================
const wss = new WebSocketServer({ server, path: '/ws' });

/**
 * rooms: Map<code, {
 *   code: string,
 *   players: { w: WebSocket | null, b: WebSocket | null },
 *   moves: Array<{ from, to, promotion, by }>,
 *   turn: 'w' | 'b',
 *   lastActivity: number,
 * }>
 */
const rooms = new Map();

function generateRoomCode() {
  for (let i = 0; i < 50; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(100000 + Math.random() * 900000));
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload, excludeWs = null) {
  const targets = [room.players.w, room.players.b, ...room.spectators];
  for (const client of targets) {
    if (client && client !== excludeWs) {
      sendJson(client, payload);
    }
  }
}

function detachClientFromRoom(ws, notify = true) {
  const code = ws.roomCode;
  const side = ws.roomSide;
  if (!code || !rooms.has(code)) return;

  const room = rooms.get(code);
  if (side === 's') {
    room.spectators.delete(ws);
    ws.roomCode = null;
    ws.roomSide = null;
    if (notify) {
      broadcastRoom(room, { type: 'spectator_count', count: room.spectators.size });
    }
    return;
  }

  if (room.players[side] === ws) {
    room.players[side] = null;
  }
  ws.roomCode = null;
  ws.roomSide = null;
  room.lastActivity = Date.now();

  const otherSide = side === 'w' ? 'b' : 'w';
  const otherWs = room.players[otherSide];
  if (notify && otherWs) {
    sendJson(otherWs, { type: 'opponent_disconnected', code });
  }

  if (!room.players.w && !room.players.b && room.spectators.size === 0 && room.moves.length === 0) {
    rooms.delete(code);
  }
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.roomCode = null;
  ws.roomSide = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong' });
      return;
    }

    if (msg.type === 'create_room') {
      detachClientFromRoom(ws, true);
      const code = generateRoomCode();
      const room = {
        code,
        players: { w: ws, b: null },
        spectators: new Set(),
        moves: [],
        turn: 'w',
        lastActivity: Date.now(),
      };
      rooms.set(code, room);
      ws.roomCode = code;
      ws.roomSide = 'w';
      sendJson(ws, { type: 'room_created', code, side: 'w' });
      return;
    }

    if (msg.type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'error', message: `未找到房间 ${code}，请检查房间号是否正确` });
        return;
      }

      if (ws.roomCode === code) return;
      detachClientFromRoom(ws, true);

      let assignedSide = null;
      if (!room.players.b) assignedSide = 'b';
      else if (!room.players.w) assignedSide = 'w';
      else assignedSide = 's'; // Spectator mode when both seats are filled!

      room.lastActivity = Date.now();
      ws.roomCode = code;
      ws.roomSide = assignedSide;

      if (assignedSide === 's') {
        room.spectators.add(ws);
        sendJson(ws, {
          type: 'game_start',
          code,
          side: 's',
          moves: room.moves,
          spectators: room.spectators.size,
        });
        broadcastRoom(room, { type: 'spectator_count', count: room.spectators.size }, ws);
        return;
      }

      room.players[assignedSide] = ws;
      const otherSide = assignedSide === 'w' ? 'b' : 'w';
      const otherWs = room.players[otherSide];
      const bothReady = !!(room.players.w && room.players.b);

      sendJson(ws, {
        type: 'room_joined',
        code,
        side: assignedSide,
        moves: room.moves,
        bothReady,
        spectators: room.spectators.size,
      });

      if (bothReady) {
        sendJson(otherWs, { type: 'game_start', code, side: otherSide, moves: room.moves, spectators: room.spectators.size });
        sendJson(ws, { type: 'game_start', code, side: assignedSide, moves: room.moves, spectators: room.spectators.size });
      }
      return;
    }

    if (msg.type === 'move') {
      const code = ws.roomCode;
      const side = ws.roomSide;
      if (!code || !rooms.has(code) || (side !== 'w' && side !== 'b')) return;
      const room = rooms.get(code);
      if (room.turn !== side) return;

      const moveData = {
        from: msg.from,
        to: msg.to,
        promotion: msg.promotion || null,
        by: side,
      };
      room.moves.push(moveData);
      room.turn = side === 'w' ? 'b' : 'w';
      room.lastActivity = Date.now();

      broadcastRoom(room, { type: 'move', ...moveData }, ws);
      return;
    }

    if (msg.type === 'restart') {
      const code = ws.roomCode;
      const side = ws.roomSide;
      if (!code || !rooms.has(code) || (side !== 'w' && side !== 'b')) return;
      const room = rooms.get(code);
      room.moves = [];
      room.turn = 'w';
      room.lastActivity = Date.now();

      broadcastRoom(room, { type: 'restart' }, ws);
      return;
    }

    if (msg.type === 'resign') {
      const code = ws.roomCode;
      const side = ws.roomSide;
      if (!code || !rooms.has(code) || (side !== 'w' && side !== 'b')) return;
      const room = rooms.get(code);
      broadcastRoom(room, { type: 'resign', by: side }, ws);
      return;
    }

    if (msg.type === 'draw_offer' || msg.type === 'draw_accept' || msg.type === 'draw_decline') {
      const code = ws.roomCode;
      const side = ws.roomSide;
      if (!code || !rooms.has(code) || (side !== 'w' && side !== 'b')) return;
      const room = rooms.get(code);
      broadcastRoom(room, { type: msg.type, by: side }, ws);
      return;
    }

    if (msg.type === 'emote') {
      const code = ws.roomCode;
      const side = ws.roomSide;
      if (!code || !rooms.has(code)) return;
      const room = rooms.get(code);
      const text = String(msg.text || '').slice(0, 40);
      if (!text) return;
      broadcastRoom(room, { type: 'emote', by: side, text }, ws);
      return;
    }

    if (msg.type === 'leave_room') {
      detachClientFromRoom(ws, true);
    }
  });

  ws.on('close', () => {
    detachClientFromRoom(ws, true);
  });
});

// 25-second heartbeat keeps WebSocket alive through Nginx reverse proxy (default 60s timeout)
const heartbeatInterval = setInterval(() => {
  const now = Date.now();
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) {
      detachClientFromRoom(ws, true);
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });

  // Clean up rooms idle for > 30 minutes
  for (const [code, room] of rooms.entries()) {
    if (!room.players.w && !room.players.b && now - room.lastActivity > 30 * 60 * 1000) {
      rooms.delete(code);
    }
  }
}, 25000);

wss.on('close', () => clearInterval(heartbeatInterval));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[PlayChess Server] Listening on http://0.0.0.0:${PORT} (WebSocket at /ws)`);
});
