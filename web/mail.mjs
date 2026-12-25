// Emails from the site (the draw's: draw.mjs), by Resend's API (RESEND_API_KEY; the domain verified at resend.com).
// Without a key nothing is sent, and the log says what would have gone.
export const ANSWER_FROM = 'CM 01/02 Web <support@cm0102.app>';   // the answers to reports (CM_ANSWER_FROM): people reply to these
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
          const said = (await r.text().catch(() => '')).slice(0, 200);
          log(`mail: "${subject}" to ${as} refused: ${r.status} ${as === to ? said : said.replaceAll(to, 'the address')}`);
          onFail(r.status === 429 ? 'the mail service takes no more for now (429)' : `the mail service refused it (${r.status})`);
          return false;
        }
        log(`mail: "${subject}" sent to ${as}`);
        return true;
      } catch (e) { log(`mail: "${subject}" to ${as} failed: ${e.message}`); onFail(e.name === 'TimeoutError' ? 'the mail service did not answer in time, so it may have gone all the same' : 'the mail service was not reached', { maybe: true }); return false; }
    },
  };
}
