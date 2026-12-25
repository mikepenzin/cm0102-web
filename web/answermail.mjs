// The developer's answer to a report, by email (web/README.md, "Answers to reports"). An admin's own click on the admin page sends
// one (server.mjs /api/admin/report-answer), or the support token's request (bySupport), only with a switch of its own; nothing here goes out by itself.
import { withoutNames } from './redact.js';
import { answerMail, answerStopPage } from './drawmail.js';
import { dayIn, loaded, tOf } from './cloudend.mjs';
import { cleanAnswer, reportInLog } from './stats.mjs';

const MAX_SAID = 500;                  // of the player's words in the email
const SEND_MS = 30000;                 // less than the mark "on its way" is good for (stats.mjs MAIL_CLAIM_MS)
const NO_WORDS = 'No error box: sent from Help';

// What the support token's text may not have, in words, or null. Its answers go out in the site's name, and whoever writes them reads what
// strangers sent: so no way out of the site (review C368). Links only to https://cm0102.app, no other address, no phone number.
const SUPPORT_TEXT = 1000, FILES = /^(?:sav|tct|txt|dat|exe|pdf|csv|cfg|png|jpg)$/i;          // endings of files, none a domain's
const ALLOWED = '\\n !-~A-Za-zÀ-ÖØ-öø-ÿĀ-ſȘ-ț‘’‚“”„«»‹›–—…•·→×°€£§¡¿ªº²³¼½¾';                       // !-~: the plain signs, digits and letters
export function supportTextRule(text) {
  if (!text) return 'an answer needs a text';
  if (text.length > SUPPORT_TEXT) return `an answer with the support token may have ${SUPPORT_TEXT} characters at most`;
  // Only what the ten languages are written with: anything else, above all a mark that shows nothing, could hide an address (review C372).
  let left = text.normalize('NFC').replace(/[\p{Extended_Pictographic}--[\u0000-\u00ff]]\ufe0f?/gv, (x) => (/[\p{L}\d]/u.test(x.normalize('NFKC')) ? x : ' * '));       // ℹ is a letter in an address
  const odd = new RegExp(`[^${ALLOWED}]`, 'u').exec(left)?.[0];
  if (odd) return `no character U+${odd.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')} in the text (letters of the site's languages, digits, usual marks)`;
  left = left.replace(/\S*:\/\/\S*/g, (word) => (/^["'(]*https:\/\/cm0102\.app(?:[/?#][\w\-.~/?#=&%+]*)?[)"'.,;:!?]*$/.test(word) ? ' ' : word));
  if (/:\/\/|\/\/|\b(?:https?|ftp):/i.test(left)) return 'no link but to https://cm0102.app in the text';
  left = left.replace(/(?<![\p{L}\p{N}.+_%-])support@cm0102\.app(?![\p{L}\p{N}_@-]|\.[\p{L}\p{N}])/gu, ' ');
  if (/\S@|@\S|\bmailto:/iu.test(left)) return 'no email address but support@cm0102.app in the text';
  for (const [host] of left.matchAll(/[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu)) {
    if (host.split('.').slice(1).some((x) => /^(?:\p{L}[\p{L}\p{M}-]+|xn--.*)$/iu.test(x) && !FILES.test(x)) || /^\d+(?:\.\d+){3}$/.test(host)) return `no web address in the text ("${host.slice(0, 60)}"; a space after a full stop; a link only as https://cm0102.app/...)`;
  }
  // Days, times, seasons, sums and lists are no numbers to call; any dash or mark may stand between the digits of one.
  const rest = left.replace(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{4}|(?:19|20)\d{2}[/-]\d{2}|\d{1,2}:\d{2})\b/g, 'x').replace(/\b\d{1,3}(?:,\d{3})+(?!,?\d)|, /g, ' x ');
  if (/\b(?:tel|sms):/i.test(rest) || [...rest.matchAll(/\d(?:[^\p{L}\d\n]{0,3}\d)*/gu)].some(([n]) => n.replace(/\D/g, '').length >= 7)) return 'no phone number (seven digits or more in a row) in the text';
  return null;
}

// stats: reportFile, mailClaim, mailDone, mailStop, mailStopped, the support token's (stats.mjs). cloud: adminIdentity (the account's address, read
// fresh), hasAccount. mail: mail.mjs. langOf(sub): the language of the site's emails to the account. links: { token(sub), sub(token) }, the stop link's.
// site: this site's address, where the stop link goes. playSite(report): where its player plays, for the link to Help: on another
// site than this one the plain address, as that site may run a version whose page does not know /?help=answers. from: the sender
// of these emails. supportAnswers (CM_SUPPORT_ANSWERS): 'help', the support token may answer, in Help only;
// 'email', by email too; without it there is no bySupport.
export function createAnswerMail({ stats, cloud, mail, links, langOf = async () => 'en', site = '', playSite = () => site, contact = '', from = undefined, supportAnswers = false, log = () => {} }) {
  const on = Boolean(mail?.on && links?.token && site);
  const subOf = (id) => /^g:([0-9A-Za-z_-]{1,64})$/.exec(String(id ?? ''))?.[1] ?? null;
  // Where an email to this account goes now: { email }, or why none does. The stop is read last, and fresh.
  async function mayGo(sub) {
    let who;
    try { who = await cloud.adminIdentity(sub); } catch { return { error: 'the account could not be read' }; }
    if (!who?.email) return { how: 'no account', error: 'the account is gone or has no address' };
    if (await stats.mailStopped(sub)) return { how: 'stopped', error: 'this player stopped emails with answers: the answer is in Help' };
    return { email: who.email };
  }
  // { at } or { error, how }. The answer is saved before, and stays whatever comes of this. support: with the support token, one email
  // a report and so many a day (stats.mjs supportClaim). how: the same in a word that tells nothing of the account.
  async function send(key, { support = false } = {}) {
    if (!on) return { error: 'this server sends no emails' };
    const r = await stats.reportFile(key), sub = subOf(r?.id);
    if (!sub) return { how: 'in Help only', error: 'the report has no account: the answer is in Help, in that browser' };
    const early = await mayGo(sub);
    if (!early.email) return early;
    const claim = support ? await stats.supportClaim(key) : 'ok';
    if (claim !== 'ok') return { how: claim, error: 'not sent' };
    const answer = await stats.mailClaim(key);
    if (!answer) { if (support) await stats.supportRelease(key); return { error: 'it is being sent already, or the answer is gone' }; }
    let why = 'it was not sent', how, sent = false, maybe = false;
    try {
      await loaded;
      const lang = await langOf(sub).catch(() => 'en'), t = tOf(lang), stopUrl = `${site}/api/report/mail-off?t=${encodeURIComponent(links.token(sub))}&l=${lang}`;
      // No log and no save's name: the player's own words, or the error's with the names taken out (redact.js).
      const words = r.sent && r.note?.trim() ? r.note.trim() : r.message === NO_WORDS ? '' : withoutNames([r.message ?? ''])[0];
      const m = answerMail(t, { on: dayIn(r.at, lang), sent: Boolean(r.sent), said: words.length > MAX_SAID ? `${words.slice(0, MAX_SAID)}…` : words, answer: answer.text, bySite: answer.site,
        helpUrl: playSite(r) === site ? `${site}/?help=answers` : `${playSite(r)}/`, stopUrl, site: playSite(r).replace(/^https?:\/\//, ''), contact });
      // Again, right before it goes: a player who stopped these emails or deleted the account meanwhile gets none, nor one with an
      // answer that was taken back or changed.
      const same = (await stats.answers(true))[key]?.text === answer.text, last = same ? await mayGo(sub) : { error: 'the answer was taken back or changed meanwhile' };
      if (!last.email) ({ error: why, how } = last);
      else sent = await mail.send({ to: last.email, ...(from ? { from } : {}), as: 'the player of a report', timeoutMs: SEND_MS, ...(contact ? { replyTo: contact } : {}), ...m, onFail: (w, x) => { why = w; maybe = Boolean(x?.maybe); },
        headers: { 'List-Unsubscribe': `<${stopUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
    } catch (e) { log(`answer mail: ${e.message}`); }
    const at = await stats.mailDone(key, sent);
    if (support && !sent && !maybe) await stats.supportRelease(key);
    return sent ? { at } : { error: why, how };
  }
  // The support token's answer to one report, and its email when asked: { status, body }. The body says that the answer is saved and what
  // became of the email, in one word: sent, already (one went, or may have gone, for this report), limit (of the day), in Help only (sent signed
  // out: it shows in that browser), no account (deleted), stopped, failed. Never whose report it is, nor why it failed.
  async function bySupport({ key, text: textIn, email } = {}) {
    const no = (r) => ({ status: r.status ?? 400, body: { error: r.error } });
    const text = typeof textIn === 'string' ? cleanAnswer(textIn) : '', rule = supportTextRule(text);
    if (rule) return no({ error: `${rule}; nothing was saved` });
    if (email === true && !(supportAnswers === 'email' && on)) return no({ error: 'emails are off for the support token here: ask again without email for an answer in Help only; nothing was saved', status: 403 });
    const may = await stats.supportReport(key);
    if (may.error) return no(may);
    const r = await stats.supportAnswer(key, text);
    if (r.error) return no(r);
    log(`support: an answer to report ${reportInLog(key)}`);
    if (email !== true) return { status: 200, body: { key, saved: true } };
    // It went by email before, the token's or an admin's: the same text as then, or another one now.
    if (r.answer.emailed) return { status: 200, body: { key, saved: true, mail: r.answer.emailed >= r.answer.at ? 'sent' : 'already' } };
    const m = await send(key, { support: true }), mail = m.at ? 'sent' : m.how ?? 'failed';
    log(`support: the answer to report ${reportInLog(key)} ${mail === 'sent' ? 'sent by email' : 'not sent by email'}`);
    return { status: 200, body: { key, saved: true, mail } };
  }
  // The stop link: GET asks, POST does it (the token in the address is the right to it; a mail app's one-click posts too).
  async function stopPage(url, post = null) {
    await loaded;
    const lang = /^[a-z]{2}$/.test(url.searchParams.get('l') ?? '') ? url.searchParams.get('l') : 'en', token = url.searchParams.get('t') ?? '';
    const sub = links?.sub?.(token) ?? null, page = (status, state) => ({ status, html: answerStopPage(tOf(lang), { state, lang, action: `/api/report/mail-off?t=${encodeURIComponent(token)}&l=${lang}` }) });
    if (!sub) return page(400, 'old');
    if (!post) return page(200, await stats.mailStopped(sub) ? 'stopped' : 'ask');
    const again = post.get('on') === '1';
    // An account that was deleted (the link outlives it): done, and nothing of it is written again (review C298). Not read: written.
    if (!await cloud.hasAccount(sub).catch(() => true)) return page(200, again ? 'started' : 'stopped');
    if (!await stats.mailStop(sub, !again)) return page(503, 'ask');
    return page(200, again ? 'started' : 'stopped');
  }
  // The stops of accounts that are gone: a server of before this list deletes an account without its line here. How many went.
  async function tidy() {
    const gone = [];
    for (const sub of await stats.mailStops()) if (!await cloud.hasAccount(sub).catch(() => true)) gone.push(sub);
    for (const sub of gone) await stats.mailStop(sub, false);
    if (gone.length) log(`answers by email: ${gone.length} stop${gone.length > 1 ? 's' : ''} of deleted accounts cleared`);
    return gone.length;
  }
  return { on, send, ...(supportAnswers ? { bySupport } : {}), tidy, stopPage, stopped: (sub) => stats.mailStopped(sub) };
}
