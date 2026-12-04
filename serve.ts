// Local static server for VOIDCHART (Node 22, erasable TypeScript, no deps).
//
// Serves the game/ directory on 127.0.0.1 so the browser gets proper ES
// module MIME types. Pass --port <n> to pick a port (default 8080).

import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const gameRoot = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const flagIndex = process.argv.indexOf('--port');
const listenPort = flagIndex === -1 ? 8080 : Number(process.argv[flagIndex + 1]) || 8080;

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer((req, res) => {
  const parsed = new URL(req.url ?? '/', 'http://localhost');

  let route: string;
  try {
    route = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400);
    res.end('bad request');
    return;
  }
  if (route.endsWith('/')) route += 'index.html';

  const filePath = resolve(join(gameRoot, normalize(route)));
  if (filePath !== gameRoot && !filePath.startsWith(gameRoot + sep)) {
    res.writeHead(403);
    res.end('forbidden');
    return;
  }

  try {
    const stat = statSync(filePath);
    if (!stat.isFile()) throw new Error('not a file');
    res.writeHead(200, {
      'content-type': CONTENT_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream',
      'content-length': stat.size,
      'cache-control': 'no-store',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

server.listen(listenPort, '127.0.0.1', () => {
  console.log(`VOIDCHART is on http://localhost:${listenPort}`);
});
