// Netlify Function: owner sync API for the quotes/invoices tool and the books tool.
// Needs two environment variables in Netlify: OWNER_PASSWORD and SESSION_SECRET.
import { getStore } from '@netlify/blobs';
import { handle } from './lib/core.mjs';

function blobStore() {
  const s = getStore({ name: 'owner', consistency: 'strong' });
  return {
    getJSON: (k) => s.get(k, { type: 'json' }),
    setJSON: (k, v) => s.setJSON(k, v),
    setBytes: (k, bytes, type) => s.set(k, bytes, { metadata: { type } }),
    getBytes: async (k) => {
      const r = await s.getWithMetadata(k, { type: 'arrayBuffer' });
      return r ? { bytes: r.data, type: r.metadata && r.metadata.type } : null;
    }
  };
}

export default async (req, context) => handle(req, {
  env: { password: process.env.OWNER_PASSWORD, secret: process.env.SESSION_SECRET },
  store: blobStore(),
  ip: (context && context.ip) || req.headers.get('x-nf-client-connection-ip') || 'unknown'
});

export const config = { path: '/api/*' };
