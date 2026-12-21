// Static + WebSocket multiplayer server on port 3000 (`npm run dev`, or `--dist` for production).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { attachMultiplayerServer, getMultiplayerStats } from '../server/index.js';

const projectRoot = path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), '..');
const useDist = process.argv.includes('--dist');
const root = useDist && fs.existsSync(path.join(projectRoot, 'dist', 'index.html'))
  ? path.join(projectRoot, 'dist')
  : projectRoot;
const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  const reqUrl = new URL(req.url || '/', 'http://localhost');
  if (reqUrl.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, ...getMultiplayerStats() }));
    return;
  }

  let p;
  try {
    p = decodeURIComponent(reqUrl.pathname);
  } catch {
    res.writeHead(400);
    return res.end('bad request');
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(root, p));
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404);
      return res.end('not found');
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': useDist ? 'public, max-age=300' : 'no-store',
    });
    res.end(data);
  });
});

const mp = attachMultiplayerServer(server, { path: '/ws' });

function shutdown() {
  mp.close(() => {
    server.close(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 1500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.listen(port, host, () => {
  console.log(`AVADRA server (${useDist ? 'dist' : 'dev'}): http://${host}:${port} (ws: /ws)`);
});
