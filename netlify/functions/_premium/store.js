'use strict';
// Small state store for single-use links, rate limits and revocations.
// createMemoryStore: used by the local tests (no network). createBlobsStore: Netlify Blobs adapter, WRITTEN BUT NOT YET RUN
// against real Netlify (needs the @netlify/blobs dependency, approval and a deploy preview). Interface:
//   get(key) -> value|null    set(key, value, ttlSec)    setIfNew(key, value, ttlSec) -> true only for the ONE caller that created it
function createMemoryStore(now = () => Math.floor(Date.now() / 1000)) {
  const m = new Map(); const live = (k) => { const e = m.get(k); if (e && e.exp && e.exp < now()) { m.delete(k); return null; } return e || null; };
  return { m, down: false,
    async get(k) { if (this.down) throw new Error('store down'); const e = live(k); return e ? e.v : null; },
    async set(k, v, ttl) { if (this.down) throw new Error('store down'); m.set(k, { v, exp: ttl ? now() + ttl : 0 }); },
    async setIfNew(k, v, ttl) { if (this.down) throw new Error('store down'); if (live(k)) return false; m.set(k, { v, exp: ttl ? now() + ttl : 0 }); return true; } };
}
function createBlobsStore({ getStore, now = () => Math.floor(Date.now() / 1000) }) {
  const st = () => getStore({ name: 'premium-state', consistency: 'strong' });
  const read = async (k) => { const r = await st().getWithMetadata(k, { type: 'json' }); if (!r) return null; const exp = r.metadata && r.metadata.exp; return exp && exp < now() ? null : r; };
  return {
    async get(k) { const r = await read(k); return r ? r.data.v : null; },
    async set(k, v, ttl) { await st().setJSON(k, { v }, { metadata: { exp: ttl ? now() + ttl : 0 } }); },
    async setIfNew(k, v, ttl) {
      const nonce = require('crypto').randomBytes(9).toString('hex'); const meta = { metadata: { exp: ttl ? now() + ttl : 0 } };
      let r = await st().setJSON(k, { v, nonce }, { onlyIfNew: true, ...meta });
      if (r && r.modified === false) { if (await read(k)) return false; await st().delete(k); r = await st().setJSON(k, { v, nonce }, { onlyIfNew: true, ...meta }); if (r && r.modified === false) return false; }
      const back = await st().get(k, { type: 'json' });          // belt and braces: the docs are inconsistent about concurrent writes, so confirm WE won
      return !!back && back.nonce === nonce; } };
}
module.exports = { createMemoryStore, createBlobsStore };
