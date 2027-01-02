// Emails from the site (the draw's: draw.mjs), by Resend's API (RESEND_API_KEY; the domain verified at resend.com).
// Without a key nothing is sent, and the log says what would have gone.
import { createHash } from 'node:crypto';
export const ANSWER_FROM = 'CM 01/02 Web team <support@cm0102.app>';   // the answers to reports (CM_ANSWER_FROM): people reply to these
// The server's two: site, for every email but the answers to reports, and answers. The preview has the main site's players, whose emails
// the main site sends, so its own never sends one, with the key or not. budget: the count both share (mailbudget.mjs), or null.
export function mailersOf(env, { channel = null, log, fetch, budget = null } = {}) {
  const made = (from) => createMailer({ apiKey: env.RESEND_API_KEY || null, from, log, budget, ...(fetch ? { fetch } : {}) });
  return { site: channel ? { on: false, send: async () => false } : made(env.CM_MAIL_FROM || 'CM 01/02 Web <draw@cm0102.app>'), answers: made(env.CM_ANSWER_FROM || ANSWER_FROM) };
}
const API = 'https://api.resend.com/emails';
const SEND_MS = 30000, RATE_TRIES = 3;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const figure = (r, name) => { const v = r.headers?.get?.(name); return /^\d+/.test(v ?? '') ? parseInt(v, 10) : null; };
export function createMailer({ apiKey = null, from = 'CM 01/02 Web <draw@cm0102.app>', fetch: doFetch = globalThis.fetch, log = () => {}, budget = null, sleep = wait } = {}) {
  return {
    on: Boolean(apiKey),
    // { to, subject, text, html?, headers? }: true when Resend took it. With html, text is the version for apps without
    // HTML. headers: more of the email's headers (List-Unsubscribe). as: whom the log names in place of the address.
    // onFail(why, { maybe, room }): why it was not taken, without the address; maybe: it may have gone all the same; room: there is no
    // room for it now (the day, the month). timeoutMs: given up after that long. from: another sender than the site's (its domain is
    // verified at Resend, not each address). tier: who goes first (mailbudget.mjs); kind: of an email with a day, for its count.
    // key: names this one email, so that Resend takes it once in 24 hours however often it is asked (Idempotency-Key; sent as a hash,
    // for it has an account's id in it). One it took before under that key counts as sent.
    async send({ from: sender = from, to, subject, text, html, replyTo, headers, as = to, onFail = () => {}, timeoutMs = SEND_MS, tier = 1, kind = null, key = null }) {
      if (!apiKey) { log(`mail: not sent (no RESEND_API_KEY): "${subject}" to ${as}`); onFail('no key of the mail service'); return false; }
      const slot = budget ? await budget.take(tier, kind) : null;
      if (budget && !slot) { onFail('no emails are left for today or this month: try again tomorrow', { room: true }); return false; }
      const settle = (what) => budget?.settle(slot, what).catch((e) => log(`mail: the count not corrected: ${e.message}`));
      try {
        let r;
        for (let i = 1; ; i++) {
          r = await doFetch(API, { method: 'POST', ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
            headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json', ...(key ? { 'idempotency-key': createHash('sha256').update(key).digest('hex') } : {}) },
            body: JSON.stringify({ from: sender, to: [to], subject, text, ...(html ? { html } : {}), ...(replyTo ? { reply_to: replyTo } : {}), ...(headers ? { headers } : {}) }) });
          if (r.ok) break;
          // The address goes before the cut, which could leave half of it, and in any case of its letters.
          let said = await r.text().catch(() => '');
          const has = (name) => said.includes(name), quota = r.status === 429 && has('_quota_exceeded');
          if (r.status === 429 && !quota && i < RATE_TRIES) { await sleep(Math.min(5, figure(r, 'retry-after') || 1) * 1000); continue; }   // too many in one second
          const counts = { used: figure(r, 'x-resend-daily-quota'), monthUsed: figure(r, 'x-resend-monthly-quota') };
          if (r.status === 409 && has('invalid_idempotent_request')) {
            await settle({ ...counts, back: true });
            log(`mail: "${subject}" to ${as}: sent before`);
            return true;
          }
          const maybe = r.status >= 500 || (r.status === 409 && has('concurrent_idempotent_requests'));
          await settle({ ...counts, back: !maybe, quota });
          if (as !== to) said = said.replace(new RegExp(to.replace(/[^\w@]/g, '\\$&'), 'gi'), 'the address');
          log(`mail: "${subject}" to ${as} refused: ${r.status} ${said.slice(0, 200)}`);
          onFail(r.status === 429 ? 'the mail service takes no more for now (429)' : `the mail service refused it (${r.status})`, { maybe, ...(quota ? { room: true } : {}) });
          return false;
        }
        const before = r.headers?.get?.('idempotent-replayed') === 'true';
        await settle({ used: figure(r, 'x-resend-daily-quota'), monthUsed: figure(r, 'x-resend-monthly-quota'), back: before });
        log(`mail: "${subject}" ${before ? 'was sent before' : 'sent'} to ${as}`);
        return true;
      } catch (e) { log(`mail: "${subject}" to ${as} failed: ${e.message}`); onFail(e.name === 'TimeoutError' ? 'the mail service did not answer in time, so it may have gone all the same' : 'the mail service was not reached', { maybe: true }); return false; }
    },
    room: async (tier) => (budget ? budget.room(tier) : true),
    round: async (kind) => budget?.round(kind),
    // What Resend sent since a moment (ms), newest first: [{ to: [address], subject, at, failed }], for the catch-up (mailcatchup.mjs).
    // Throws when it cannot be read whole; a key that may only send: err.sendOnly.
    async sentSince(since, { pages = 60 } = {}) {
      const out = [];
      for (let after = null, i = 0; i < pages; i++) {
        const r = await doFetch(`${API}?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`, { headers: { authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(SEND_MS) });
        if (!r.ok) {
          const sendOnly = r.status === 401 && (await r.text().catch(() => '')).includes('restricted_api_key');
          throw Object.assign(new Error(sendOnly ? 'the key of Resend may only send' : `the list of sent emails: ${r.status}`), { sendOnly });
        }
        const page = await r.json();
        if (!Array.isArray(page?.data)) throw new Error('the list of sent emails is not as expected');
        for (const e of page.data) {
          const at = Date.parse(String(e.created_at).replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
          if (Number.isNaN(at) || !Array.isArray(e.to)) throw new Error('the list of sent emails is not as expected');
          out.push({ to: e.to.map((a) => String(a).toLowerCase()), subject: String(e.subject ?? ''), at, failed: e.last_event === 'failed' });
        }
        after = page.data.at(-1)?.id;
        if (!page.has_more || !after || out.at(-1).at < since) return out;
        await sleep(200);
      }
      throw new Error('the list of sent emails is too long');
    },
  };
}
