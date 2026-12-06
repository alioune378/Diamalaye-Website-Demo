// Unit test for the owner sync API core, with an in-memory store. Run: node tests/api.test.mjs
import { handle } from '../netlify/functions/lib/core.mjs';
import assert from 'node:assert/strict';
const mem = new Map();
const store = { getJSON: async (k) => mem.has(k) ? JSON.parse(mem.get(k)) : null, setJSON: async (k, v) => { mem.set(k, JSON.stringify(v)); },
  setBytes: async (k, b, t) => { mem.set(k, { b, t }); }, getBytes: async (k) => mem.has(k) ? { bytes: mem.get(k).b, type: mem.get(k).t } : null };
const env = { password: 'green-shield-2026', secret: 'test-secret-xyz' };
const call = (method, path, { body, token, type, ip = '1.1.1.1', now } = {}) => handle(new Request('https://x.test' + path, {
  method, body: body === undefined ? undefined : (typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body)),
  headers: Object.assign({}, token ? { authorization: 'Bearer ' + token } : {}, type ? { 'content-type': type } : {}) }), { env, store, ip, now });

let r = await call('GET', '/api/data/billing'); assert.equal(r.status, 401);
r = await call('POST', '/api/login', { body: { password: 'nope' } }); assert.equal(r.status, 401);
r = await call('POST', '/api/login', { body: { password: env.password } }); assert.equal(r.status, 200);
const { token } = await r.json(); assert.ok(token);
r = await call('GET', '/api/data/billing', { token }); assert.deepEqual(await r.json(), { version: 0, data: null });
r = await call('PUT', '/api/data/billing', { token, body: { base: 0, data: { docs: [1] } } }); assert.equal((await r.json()).version, 1);
r = await call('PUT', '/api/data/billing', { token, body: { base: 0, data: { docs: [2] } } }); assert.equal(r.status, 409);
assert.deepEqual((await r.json()).data, { docs: [1] });
r = await call('GET', '/api/data/nope', { token }); assert.equal(r.status, 404);
r = await call('PUT', '/api/file/abc123def', { token, body: new Uint8Array([1, 2, 3]), type: 'image/jpeg' }); assert.equal(r.status, 200);
r = await call('GET', '/api/file/abc123def', { token }); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal((await r.arrayBuffer()).byteLength, 3);
r = await call('PUT', '/api/file/abc123def', { token, body: 'x', type: 'text/html' }); assert.equal(r.status, 415);
// changing the password signs every device out
r = await handle(new Request('https://x.test/api/ping', { headers: { authorization: 'Bearer ' + token } }), { env: { password: 'new-pass', secret: env.secret }, store });
assert.equal(r.status, 401);
// lockout after 8 wrong tries from one address
for (let i = 0; i < 8; i++) await call('POST', '/api/login', { body: { password: 'bad' }, ip: '9.9.9.9' });
r = await call('POST', '/api/login', { body: { password: env.password }, ip: '9.9.9.9' }); assert.equal(r.status, 429);
r = await call('POST', '/api/login', { body: { password: env.password }, ip: '9.9.9.9', now: Date.now() + 16 * 60000 }); assert.equal(r.status, 200);
console.log('api core: all checks passed');
