// Emails from the site (the draw's: draw.mjs), by Resend's API (RESEND_API_KEY; the domain verified at resend.com).
// Without a key nothing is sent, and the log says what would have gone.
export const ANSWER_FROM = 'CM 01/02 Web team <support@cm0102.app>';   // the answers to reports (CM_ANSWER_FROM): people reply to these
// The server's two: site, for every email but the answers to reports, and answers. The preview has the main site's players, whose emails
// the main site sends, so its own never sends one, with the key or not.
export function mailersOf(env, { channel = null, log, fetch } = {}) {
  const made = (from) => createMailer({ apiKey: env.RESEND_API_KEY || null, from, log, ...(fetch ? { fetch } : {}) });
  return { site: channel ? { on: false, send: async () => false } : made(env.CM_MAIL_FROM || 'CM 01/02 Web <draw@cm0102.app>'), answers: made(env.CM_ANSWER_FROM || ANSWER_FROM) };
}
export function createMailer({ apiKey = null, from = 'CM 01/02 Web <draw@cm0102.app>', fetch: doFetch = globalThis.fetch, log = () => {} } = {}) {
  return {
    on: Boolean(apiKey),
    // { to, subject, text, html?, headers? }: true when Resend took it. With html, text is the version for apps without
    // HTML. headers: more of the email's headers (List-Unsubscribe). as: whom the log names in place of the address.
    // onFail(why, { maybe }): why it was not taken, without the address; maybe: it may have gone all the same. timeoutMs: given up
    // after that long. from: another sender than the site's (its domain is verified at Resend, not each address).
    async send({ from: sender = from, to, subject, text, html, replyTo, headers, as = to, onFail = () => {}, timeoutMs = 0 }) {
      if (!apiKey) { log(`mail: not sent (no RESEND_API_KEY): "${subject}" to ${as}`); onFail('no key of the mail service'); return false; }
      try {
        const r = await doFetch('https://api.resend.com/emails', { method: 'POST', ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: sender, to: [to], subject, text, ...(html ? { html } : {}), ...(replyTo ? { reply_to: replyTo } : {}), ...(headers ? { headers } : {}) }) });
        if (!r.ok) {
          // The address goes before the cut, which could leave half of it, and in any case of its letters.
          let said = await r.text().catch(() => '');
          if (as !== to) said = said.replace(new RegExp(to.replace(/[^\w@]/g, '\\$&'), 'gi'), 'the address');
          log(`mail: "${subject}" to ${as} refused: ${r.status} ${said.slice(0, 200)}`);
          onFail(r.status === 429 ? 'the mail service takes no more for now (429)' : `the mail service refused it (${r.status})`, { maybe: r.status >= 500 });
          return false;
        }
        log(`mail: "${subject}" sent to ${as}`);
        return true;
      } catch (e) { log(`mail: "${subject}" to ${as} failed: ${e.message}`); onFail(e.name === 'TimeoutError' ? 'the mail service did not answer in time, so it may have gone all the same' : 'the mail service was not reached', { maybe: true }); return false; }
    },
  };
}
