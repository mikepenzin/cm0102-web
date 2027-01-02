// The welcome on the first sign-in and the thank-you to a new member (web/README.md, "The site's emails"), through the queue
// (mailqueue.mjs): an entry says whose, and the email is made from the account's or the membership's record when it goes.
import { memberKey, normalEmail } from './billing.mjs';
import { loaded, tOf } from './cloudend.mjs';
import { signupMail, welcomeMail } from './drawmail.js';
import { rank } from './levels.mjs';

const DAYS = 7;                                            // older than this, neither is sent any more
const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
const hashOf = (email) => /members\/(\w+)\.json/.exec(memberKey(email))[1];

// cloud: accounts, memberships (cloud.mjs).
export function createWelcomeMails({ s3, cloud, queue, site = '', joinUrl = '', contact = '', now = () => Date.now() }) {
  const getJson = async (key) => { const b = await s3.getBuffer(key); return b ? JSON.parse(b.toString()) : null; };
  const reply = contact ? { replyTo: contact } : {};
  const langOf = async (sub) => { const l = (await getJson(`draw/entries/${sub}.json`))?.lang; return LANGS.includes(l) ? l : null; };

  queue.kind('welcome', { tier: 1, days: DAYS, what: 'the welcome', make: async ({ id, lang }) => {
    const a = await getJson(`accounts/${id}.json`);
    if (!a?.email) return null;
    await loaded;
    return { to: a.email, ...reply, ...signupMail(tOf(LANGS.includes(lang) ? lang : 'en'), { name: a.name ?? '', email: a.email, site, joinUrl, contact }) };
  } });
  // member: the key of the membership's record (a hash of its email). Its level as it is now; over, or moved up since (that
  // one's own thank-you says it): none.
  queue.kind('thanks', { tier: 1, days: DAYS, what: 'the thank-you', make: async ({ id, member, level }) => {
    const m = (await cloud.memberships({ fresh: true })).members.find((x) => x.key === member);
    if (!m) { if (await s3.getBuffer(`members/${member}.json`)) throw new Error('its membership was not read'); return null; }
    if ((m.until && Date.parse(m.until) <= now()) || rank(m.siteLevel) > rank(level)) return null;
    await loaded;
    const lang = id.startsWith('m-') ? 'en' : await langOf(id) ?? 'en';
    return { to: m.email, ...reply, ...welcomeMail(tOf(lang), { email: m.email, level: m.siteLevel, site, contact }) };
  } });

  const thanks = async (email, level, at) => {
    const e = normalEmail(email), member = hashOf(e);
    const sub = (await cloud.accounts().catch(() => [])).find((a) => normalEmail(a.email) === e)?.sub;
    return { kind: 'thanks', id: sub ?? `m-${member}`, ref: level, at, member, level };
  };
  // cloud.mjs onAccountCreated and onMemberStarts.
  async function hello({ sub, email, lang }) {
    if (!email) return;
    await queue.add('welcome', sub, 'first', { lang });
    queue.kick();
  }
  async function welcome({ email, level }) {
    const c = await thanks(email, level);
    await queue.add(c.kind, c.id, c.ref, c);
    queue.kick();
  }
  // For the catch-up (mailcatchup.mjs): those of the last days, each with its address and how its subject reads, which the caller
  // keeps to itself. A membership's start that another event followed cannot be told any more, so it is not here.
  async function due() {
    await loaded;
    const from = now() - DAYS * 86400000, out = [], fresh = (t) => Date.parse(t) > from;
    for (const a of await cloud.accounts({ fresh: true })) {
      if (!a.email || !fresh(a.created)) continue;
      out.push({ kind: 'welcome', id: a.sub, ref: 'first', at: Date.parse(a.created), lang: await langOf(a.sub) ?? 'en', emails: [a.email],
        // With any name: it may have changed since.
        was: (s) => LANGS.some((l) => { const [x, y] = tOf(l)('Welcome to CM 01/02 Web, {name}!').split('{name}'); return s === tOf(l)('Welcome to CM 01/02 Web!') || (s.startsWith(x) && s.endsWith(y ?? '')); }) });
    }
    for (const m of (await cloud.memberships({ fresh: true })).members) {
      if (!/started/.test(m.event ?? '') || !fresh(m.at) || (m.until && Date.parse(m.until) <= now())) continue;
      const subjects = new Set(LANGS.map((l) => welcomeMail(tOf(l), { email: '', level: m.siteLevel, site: '', contact: '' }).subject));
      out.push({ ...await thanks(m.email, m.siteLevel, Date.parse(m.at)), emails: [m.email], was: (s) => subjects.has(s) });
    }
    return out;
  }
  return { hello, welcome, due };
}
