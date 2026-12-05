// Emails from the site (the draw's: draw.mjs), by Resend's API (RESEND_API_KEY; the domain verified at resend.com).
// Without a key nothing is sent, and the log says what would have gone.
export function createMailer({ apiKey = null, from = 'CM 01/02 Web <draw@cm0102.app>', fetch: doFetch = globalThis.fetch, log = () => {} } = {}) {
  return {
    on: Boolean(apiKey),
    // { to, subject, text, html?, headers? }: true when Resend took it. With html, text is the version for apps without
    // HTML. headers: more of the email's headers (List-Unsubscribe).
    async send({ to, subject, text, html, replyTo, headers }) {
      if (!apiKey) { log(`mail: not sent (no RESEND_API_KEY): "${subject}" to ${to}`); return false; }
      try {
        const r = await doFetch('https://api.resend.com/emails', { method: 'POST',
          headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}), ...(replyTo ? { reply_to: replyTo } : {}), ...(headers ? { headers } : {}) }) });
        if (!r.ok) { log(`mail: "${subject}" to ${to} refused: ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`); return false; }
        log(`mail: "${subject}" sent to ${to}`);
        return true;
      } catch (e) { log(`mail: "${subject}" to ${to} failed: ${e.message}`); return false; }
    },
  };
}
