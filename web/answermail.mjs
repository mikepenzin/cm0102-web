// The developer's answer to a report, by email (web/README.md, "Answers to reports"). An admin's own click on the admin page sends
// one (server.mjs /api/admin/report-answer), or the support token's request (bySupport), only with a switch of its own; nothing here goes out by itself.
import { withoutNames } from './redact.js';
import { answerMail, answerStopPage } from './drawmail.js';
import { dayIn, loaded, tOf } from './cloudend.mjs';
import { SUPPORT, reportInLog } from './stats.mjs';

const MAX_SAID = 500;                  // of the player's words in the email
const SEND_MS = 30000;                 // less than the mark "on its way" is good for (stats.mjs MAIL_CLAIM_MS)
const NO_WORDS = 'No error box: sent from Help';

// stats: reportFile, mailClaim, mailDone, mailStop, mailStopped (stats.mjs). cloud: adminIdentity (the account's address, read
// fresh), hasAccount. mail: mail.mjs. langOf(sub): the language of the site's emails to the account. links: { token(sub), sub(token) }, the stop link's.
// site: this site's address, where the stop link goes. playSite(report): where its player plays, for the link to Help: on another
// site than this one the plain address, as that site may run a version whose page does not know /?help=answers. from: the sender
// of these emails. supportAnswers (CM_SUPPORT_ANSWERS): 'help', the support token may answer, in Help only;
// 'email', by email too; without it there is no bySupport. supportAi (CM_SUPPORT_AI): its answers say that an AI assistant wrote them.
export function createAnswerMail({ stats, cloud, mail, links, langOf = async () => 'en', site = '', playSite = () => site, contact = '', from = undefined, supportAnswers = false, supportAi = false, log = () => {} }) {
  const on = Boolean(mail?.on && links?.token && site);
  const subOf = (id) => /^g:([0-9A-Za-z_-]{1,64})$/.exec(String(id ?? ''))?.[1] ?? null;
  // { at } or { error, how }. The answer is saved before, and stays whatever comes of this. support: with the support token, one email
  // a report and so many a day (stats.mjs supportClaim). how: the same in a word that tells nothing of the account.
  async function send(key, { support = false } = {}) {
    if (!on) return { error: 'this server sends no emails' };
    const r = await stats.reportFile(key), sub = subOf(r?.id);
    if (!sub) return { how: 'in Help only', error: 'the report has no account: the answer is in Help, in that browser' };
    if (await stats.mailStopped(sub)) return { how: 'stopped', error: 'this player stopped emails with answers: the answer is in Help' };
    const who = await cloud.adminIdentity(sub).catch(() => null);
    if (!who?.email) return { error: 'the account has no address, or it could not be read' };
    const claim = support ? await stats.supportClaim(key) : 'ok';
    if (claim !== 'ok') return { how: claim, error: 'not sent' };
    const answer = await stats.mailClaim(key);
    if (!answer) { if (support) await stats.supportRelease(key); return { error: 'it is being sent already, or the answer is gone' }; }
    let why = 'it was not sent', sent = false, maybe = false;
    try {
      await loaded;
      const lang = await langOf(sub).catch(() => 'en'), t = tOf(lang), stopUrl = `${site}/api/report/mail-off?t=${encodeURIComponent(links.token(sub))}&l=${lang}`;
      // No log and no save's name: the player's own words, or the error's with the names taken out (redact.js).
      const words = r.sent && r.note?.trim() ? r.note.trim() : r.message === NO_WORDS ? '' : withoutNames([r.message ?? ''])[0];
      const m = answerMail(t, { on: dayIn(r.at, lang), sent: Boolean(r.sent), said: words.length > MAX_SAID ? `${words.slice(0, MAX_SAID)}…` : words, answer: answer.text, bySite: answer.site, ai: answer.site && supportAi,
        helpUrl: playSite(r) === site ? `${site}/?help=answers` : `${playSite(r)}/`, stopUrl, site: site.replace(/^https?:\/\//, ''), contact });
      sent = await mail.send({ to: who.email, ...(from ? { from } : {}), as: 'the player of a report', timeoutMs: SEND_MS, ...(contact ? { replyTo: contact } : {}), ...m, onFail: (w, x) => { why = w; maybe = Boolean(x?.maybe); },
        headers: { 'List-Unsubscribe': `<${stopUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } });
    } catch (e) { log(`answer mail: ${e.message}`); }
    const at = await stats.mailDone(key, sent);
    if (support && !sent && !maybe) await stats.supportRelease(key);
    // An admin's: the support token sends no other when the admin takes it back.
    if (!support && sent) await stats.supportNote(key).catch(() => false);
    return sent ? { at } : { error: why };
  }
  // The support token's answer to one report, and its email when asked: { status, body }. The body says that the answer is saved and what
  // became of the email, in one word: sent, already (one went, or may have gone, for this report), limit (of the day), in Help only (sent signed
  // out: it shows in that browser), stopped, failed. Never whose report it is, nor why it failed.
  async function bySupport({ key, text, email } = {}) {
    const no = (r) => ({ status: r.status ?? 400, body: { error: r.error } });
    if (typeof text !== 'string' || !text.trim()) return no({ error: 'an answer needs a text' });
    if (email === true && !(supportAnswers === 'email' && on)) return no({ error: 'emails are off for the support token here: ask again without email for an answer in Help only; nothing was saved', status: 403 });
    const may = await stats.supportReport(key);
    if (may.error) return no(may);
    const r = await stats.setAnswer(key, text, SUPPORT, { own: true });
    if (r.error) return no(r);
    if (!await stats.supportNote(key)) return no({ error: 'the answer is saved, but not written down as the support token\'s: try again', status: 503 });
    log(`support: an answer to report ${reportInLog(key)}`);
    if (email !== true) return { status: 200, body: { key, saved: true } };
    // The same text again, after it went: as before.
    if (r.answer.emailed && r.answer.emailed >= r.answer.at) return { status: 200, body: { key, saved: true, mail: 'sent' } };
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
  return { on, send, ...(supportAnswers ? { bySupport } : {}), supportAi, tidy, stopPage, stopped: (sub) => stats.mailStopped(sub) };
}
