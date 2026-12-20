import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || 'playlists';
const port = Number(process.argv[3] || 8777);
const types = { '.m3u': 'application/vnd.apple.mpegurl; charset=utf-8', '.m3u8': 'application/vnd.apple.mpegurl; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.json': 'application/json; charset=utf-8' };
http.createServer((req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
  let file = path.resolve(root, rel);
  if (!file.startsWith(path.resolve(root))) { res.writeHead(403).end(); return; }
  try {
    if (statSync(file).isDirectory()) file = path.join(file, 'index.html');
    const body = readFileSync(file);
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Access-Control-Allow-Origin': '*' });
    res.end(body);
  } catch { res.writeHead(404).end('not found'); }
}).listen(port, '0.0.0.0', () => console.log(`serving ${root} at http://0.0.0.0:${port}/  (use LAN IP on TV)`));
