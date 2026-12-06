// Local dev server: serves dist/ and the owner API with an in-memory store. node tests/dev-server.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { handle } from '../netlify/functions/lib/core.mjs';
const port = +process.argv[2] || 8899, root = new URL('../dist/', import.meta.url).pathname;
const mem = new Map();
const store = { getJSON: async (k) => mem.has(k) ? JSON.parse(mem.get(k)) : null, setJSON: async (k, v) => { mem.set(k, JSON.stringify(v)); },
  setBytes: async (k, b, t) => { mem.set(k, { b, t }); }, getBytes: async (k) => mem.has(k) ? { bytes: mem.get(k).b, type: mem.get(k).t } : null };
const env = { password: process.env.OWNER_PASSWORD || 'test-pass', secret: 'dev-secret' };
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), { env, store, ip: '127.0.0.1' });
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  let p = join(root, decodeURIComponent(url.pathname));
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); const b = await readFile(p); res.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); res.end(b); }
  catch (e) { res.writeHead(404); res.end('not found'); }
}).listen(port, () => console.log('dev server on ' + port));
