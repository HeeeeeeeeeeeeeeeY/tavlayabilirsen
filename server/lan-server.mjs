import http from 'node:http';
import os from 'node:os';

const PORT = Number(process.env.PORT) || 4040;
const HOST = '0.0.0.0';
const ROOM_TTL_MS = 2 * 60 * 1000;
const MAX_BODY_BYTES = 16 * 1024;

/** @type {Map<string, { code: string; host: string; gameId: string; updatedAt: number }>} */
const rooms = new Map();

function pruneExpiredRooms() {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    if (now - room.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
  });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

function getLanAddresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const iface of Object.values(nets)) {
    if (!iface) continue;
    for (const addr of iface) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push(addr.address);
      }
    }
  }
  return ips;
}

const cleanupTimer = setInterval(pruneExpiredRooms, 30_000);
cleanupTimer.unref();

const server = http.createServer(async (req, res) => {
  const method = req.method || 'GET';
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (method === 'GET' && pathname === '/rooms') {
    pruneExpiredRooms();
    const list = Array.from(rooms.values()).map(({ code, host, gameId }) => ({
      code,
      host,
      gameId,
    }));
    sendJson(res, 200, list);
    return;
  }

  if (method === 'POST' && pathname === '/rooms') {
    try {
      const body = await readJsonBody(req);
      const rawCode = typeof body.code === 'string' ? body.code : String(body.code ?? '');
      const code = rawCode.replace(/\D/g, '').slice(0, 4);

      if (code.length !== 4) {
        sendJson(res, 400, { error: '4 haneli geçerli bir oda kodu gerekli.' });
        return;
      }

      const host =
        typeof body.host === 'string' && body.host.trim()
          ? body.host.trim().slice(0, 24)
          : 'Oyuncu';
      const gameId =
        typeof body.gameId === 'string' && body.gameId.trim()
          ? body.gameId.trim().slice(0, 32)
          : 'tavla';

      const entry = { code, host, gameId, updatedAt: Date.now() };
      rooms.set(code, entry);
      sendJson(res, 201, { ok: true, room: { code, host, gameId } });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bad request';
      sendJson(res, 400, { error: message });
    }
    return;
  }

  if (method === 'DELETE' && pathname.startsWith('/rooms/')) {
    const rawCode = decodeURIComponent(pathname.slice('/rooms/'.length));
    const code = rawCode.replace(/\D/g, '').slice(0, 4);
    const deleted = code ? rooms.delete(code) : false;
    sendJson(res, 200, { ok: true, deleted });
    return;
  }

  sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, HOST, () => {
  const ips = getLanAddresses();
  console.log(`[LAN Server] Dinleniyor: http://localhost:${PORT}/rooms`);
  for (const ip of ips) {
    console.log(`[LAN Server] Yerel Ağ:   http://${ip}:${PORT}/rooms`);
  }
});
