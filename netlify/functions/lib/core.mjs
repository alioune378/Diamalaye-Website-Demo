// Owner sync API: one password, signed session tokens, JSON documents and receipt photos.
// Storage is passed in (Netlify Blobs in production, a Map in tests), so this file has no dependencies.
import { createHmac, createHash, timingSafeEqual } from 'node:crypto';

export const APPS = ['billing', 'books'];
const TOKEN_DAYS = 400;
const MAX_FAILS = 8;
const LOCK_MIN = 15;
const MAX_JSON = 4 * 1024 * 1024;
const MAX_FILE = 3 * 1024 * 1024;

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function pwTag(pw) { return createHash('sha256').update('dhr:' + pw).digest('hex').slice(0, 12); }
function sign(secret, payload) { return createHmac('sha256', secret).update(payload).digest('base64url'); }

export function makeToken(env, now = Date.now()) {
  const payload = b64u(JSON.stringify({ exp: now + TOKEN_DAYS * 864e5, v: pwTag(env.password) }));
  return payload + '.' + sign(env.secret, payload);
}
export function checkToken(env, token, now = Date.now()) {
  if (!token || token.indexOf('.') < 1) return false;
  const [payload, sig] = token.split('.');
  const good = sign(env.secret, payload);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try { const p = JSON.parse(Buffer.from(payload, 'base64url').toString()); return p.exp > now && p.v === pwTag(env.password); } catch (e) { return false; }
}
function samePw(a, b) {
  const x = createHash('sha256').update(String(a)).digest(), y = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(x, y);
}

// store: { getJSON(key), setJSON(key, value), getBytes(key), setBytes(key, bytes, type), getMeta(key) }
export async function handle(req, { env, store, ip = 'unknown', now = Date.now() }) {
  if (!env.password || !env.secret) return json(503, { error: 'Sync is not set up yet (missing password).' });
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, '').split('/').slice(1); // drop "api"
  const [route, name] = parts;

  if (route === 'login' && req.method === 'POST') {
    const lockKey = 'auth/fails/' + createHash('sha256').update(ip).digest('hex').slice(0, 16);
    const rec = (await store.getJSON(lockKey)) || { n: 0, until: 0 };
    if (rec.until > now) return json(429, { error: 'Too many wrong passwords. Try again in ' + Math.ceil((rec.until - now) / 60000) + ' minutes.' });
    let body = {}; try { body = await req.json(); } catch (e) { /* empty */ }
    if (!body.password || !samePw(body.password, env.password)) {
      const n = rec.n + 1;
      await store.setJSON(lockKey, { n: n >= MAX_FAILS ? 0 : n, until: n >= MAX_FAILS ? now + LOCK_MIN * 60000 : 0 });
      return json(401, { error: 'Wrong password.' });
    }
    if (rec.n) await store.setJSON(lockKey, { n: 0, until: 0 });
    return json(200, { token: makeToken(env, now) });
  }

  const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!checkToken(env, auth, now)) return json(401, { error: 'Please sign in again.' });

  if (route === 'ping') return json(200, { ok: true });

  if (route === 'data' && APPS.includes(name)) {
    const key = 'data/' + name;
    if (req.method === 'GET') {
      const cur = (await store.getJSON(key)) || { version: 0, data: null };
      return json(200, cur);
    }
    if (req.method === 'PUT') {
      const text = await req.text();
      if (text.length > MAX_JSON) return json(413, { error: 'Data too large.' });
      let body; try { body = JSON.parse(text); } catch (e) { return json(400, { error: 'Bad data.' }); }
      if (!body || typeof body.data !== 'object' || body.data === null) return json(400, { error: 'Bad data.' });
      const cur = (await store.getJSON(key)) || { version: 0, data: null };
      if ((body.base | 0) !== cur.version) return json(409, cur);
      const next = { version: cur.version + 1, data: body.data, saved: new Date(now).toISOString() };
      await store.setJSON(key, next);
      // keep a daily backup copy, so a bad save can always be undone
      await store.setJSON('backup/' + name + '/' + next.saved.slice(0, 10), next);
      return json(200, { version: next.version });
    }
  }

  if (route === 'file' && /^[a-z0-9]{6,40}$/i.test(name || '')) {
    const key = 'files/' + name;
    if (req.method === 'PUT') {
      const type = req.headers.get('content-type') || '';
      if (!/^image\/(jpeg|png|webp)$/.test(type)) return json(415, { error: 'Photos only.' });
      const buf = new Uint8Array(await req.arrayBuffer());
      if (buf.length > MAX_FILE) return json(413, { error: 'Photo too large.' });
      await store.setBytes(key, buf, type);
      return json(200, { ok: true });
    }
    if (req.method === 'GET') {
      const got = await store.getBytes(key);
      if (!got) return json(404, { error: 'Not found.' });
      return new Response(got.bytes, { status: 200, headers: { 'content-type': got.type || 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
    }
  }
  return json(404, { error: 'Not found.' });
}
