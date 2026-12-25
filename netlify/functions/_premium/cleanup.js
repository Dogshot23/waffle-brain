'use strict';
// Retention clean-up for the Premium state store. Deletes ONLY records whose own expiry time has already passed.
// Those records are already treated as non-existent by store.js (read() ignores them), so deleting them cannot change any decision.
// Never deleted: records with no expiry (exp = 0, e.g. the once-only purchase claim marker), records still in force (exp >= now),
// and anything outside the three prefixes below. No Stripe access, no personal data is read (keys hold only keyed hashes or random ids).
const PREFIXES = ['rl/', 'used/', 'rev/'];     // rate-limit slots, used one-time links, switched-off links
async function cleanup({ blobs, now = () => Math.floor(Date.now() / 1000), maxChecks = 3000, log = () => {} }) {
  const t = now(); let checked = 0, deleted = 0, kept = 0, errors = 0;
  for (const prefix of PREFIXES) {
    let list; try { list = await blobs.list({ prefix }); } catch (e) { errors++; log('cleanup_list_failed'); continue; }
    for (const b of (list && list.blobs) || []) {
      if (checked >= maxChecks) { log('cleanup_check_limit_reached'); return { checked, deleted, kept, errors, capped: true }; }
      checked++;
      try {
        const m = await blobs.getMetadata(b.key); const exp = m && m.metadata && Number(m.metadata.exp);
        if (!exp || exp >= t) { kept++; continue; }                      // no expiry, or still active: never touched
        const again = await blobs.getMetadata(b.key); const exp2 = again && again.metadata && Number(again.metadata.exp);   // re-check just before deleting (a key can be re-created)
        if (!exp2 || exp2 >= t) { kept++; continue; }
        await blobs.delete(b.key); deleted++;
      } catch (e) { errors++; }
    }
  }
  return { checked, deleted, kept, errors, capped: false };
}
module.exports = { cleanup, PREFIXES };
