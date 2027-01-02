// Once, on the main site (the owner, 2 January 2027): the emails that Resend refused before the queue (mailqueue.mjs) was there, and that
// nobody would send again: the December draw's winner and news, and the welcomes and thank-yous of the last week. Resend's own list of
// what it sent tells which went; those that did not go into the queue. A list that cannot be read whole, or is empty, tells nothing:
// nothing is queued, the admin page says so, and the next hour asks again.
//   mail/catchup-2027-01.json   { state: 'running' | 'done' | 'cannot', at, why?, found: { <kind>: { due, missing } } }   no player in it
// Over on 16 January 2027: everything it could find is too old to send then, and this file can go.
export const CATCHUP_KEY = 'mail/catchup-2027-01.json';
export const CATCHUP_MONTH = '2026-12', CATCHUP_UNTIL = '2027-01-16T00:00:00Z';
const CLAIM_MS = 30 * 60000, SETTLED_MS = 10 * 60000, EARLY_MS = 3600000;

// due(): what should have gone, [{ kind, id, ref, at, lang?, level?, member?, emails, was(subject) }] (draw.mjs mailsOf, welcomemails.mjs due).
export function createCatchup({ s3, mail, queue, due, log = () => {}, now = () => Date.now() }) {
  const put = (v, opts) => s3.put(CATCHUP_KEY, Buffer.from(JSON.stringify({ ...v, at: new Date(now()).toISOString() })), { type: 'application/json', ...opts });
  const read = async () => { const g = await s3.getWithEtag(CATCHUP_KEY); return g && { state: JSON.parse(g.body.toString()), etag: g.etag }; };
  async function run() {
    if (!queue.on || now() >= Date.parse(CATCHUP_UNTIL)) return null;
    const had = await read();
    if (had?.state.state === 'done' || (had?.state.state === 'running' && now() - Date.parse(had.state.at) < CLAIM_MS)) return null;
    if (!await put({ state: 'running' }, had ? { ifMatch: had.etag } : { ifAbsent: true })) return null;     // the other machine has it
    const found = {};
    try {
      // What should have gone first, the list after: an email sent in between is in the list. The last minutes are left out (the machine
      // of before may still be sending them).
      const all = (await due()).filter((c) => c.at <= now() - SETTLED_MS && now() - c.at < queue.kinds[c.kind].days * 86400000);
      for (const c of all) (found[c.kind] ??= { due: 0, missing: null }).due++;
      const sent = all.length ? await mail.sentSince(Math.min(...all.map((c) => c.at)) - EARLY_MS) : [];
      if (all.length && !sent.length) throw new Error('the list of sent emails is empty');
      const byTo = new Map();
      for (const e of sent) if (!e.failed) for (const to of e.to) byTo.set(to, [...(byTo.get(to) ?? []), e]);
      for (const f of Object.values(found)) f.missing = 0;
      for (const c of all) {
        if (c.emails.some((to) => (byTo.get(String(to).trim().toLowerCase()) ?? []).some((e) => e.at >= c.at - EARLY_MS && c.was(e.subject)))) continue;
        found[c.kind].missing++;
        await queue.add(c.kind, c.id, c.ref, c);
      }
      await put({ state: 'done', found });
      log(`mail: the catch-up: ${Object.entries(found).map(([k, f]) => `${k} ${f.missing} of ${f.due} missing`).join(', ') || 'nothing was due'}`);
      queue.kick();
    } catch (err) {
      await put({ state: 'cannot', why: err.sendOnly ? 'send-only key' : 'not read', found });
      log(`mail: the catch-up could not tell what is missing, nothing was queued by it: ${err.message}`);
    }
    return found;
  }
  const view = async () => { const s = (await read())?.state; return s ? { state: s.state, why: s.why ?? null, found: s.found ?? {} } : null; };
  return { run, view,
    start() {
      const go = () => run().catch((err) => log(`mail: the catch-up failed: ${err.message}`));
      setTimeout(go, SETTLED_MS + 60000).unref?.();
      setInterval(go, 3600000).unref?.();
    } };
}
