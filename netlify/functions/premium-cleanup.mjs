// Premium access: hourly clean-up of EXPIRED state records (rate-limit counters, used and switched-off links). Logic in _premium/cleanup.js.
// Scheduled function: it has no web address of its own that does anything, and it never reads Stripe or personal data.
import { getStore } from '@netlify/blobs';
import cleanupMod from './_premium/cleanup.js';
export default async () => {
  try {
    const r = await cleanupMod.cleanup({ blobs: getStore({ name: 'premium-state', consistency: 'strong' }), log: (m) => console.error('[premium]', m) });
    console.error('[premium] cleanup', JSON.stringify(r));
  } catch (e) { console.error('[premium] cleanup_failed'); }
};
export const config = { schedule: '@hourly' };
