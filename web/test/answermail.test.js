// The developer's answer to a report by email (answermail.mjs, web/README.md "Answers to reports"): sent only by an admin's own press on
// the admin page, once, with a stand-in for the mail service. No real email. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStats } from '../stats.mjs';
import { answerLinks, createApp, statsRoute } from '../server.mjs';
import { createAnswerMail } from '../answermail.mjs';
import { createMailer, mailersOf } from '../mail.mjs';

const A = '11111111-2222-4333-8444-555555555555', ADMIN = 'a'.repeat(32), SUPPORT = 's'.repeat(32), SITE = 'https://example.test';
const memoryStore = () => { const m = new Map(); return { m, get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); },
  list: async (p) => [...m.keys()].filter((k) => k.startsWith(p)).map((key) => ({ key })), delete: async (k) => { m.delete(k); } }; };

async function fixture(t, { lang = 'en', on = true, playSite, contact = 'dev@example.test', supportAnswers = false } = {}) {
  const clock = { t: Date.parse('2026-12-23T10:00:00Z') }, store = memoryStore(), mails = [], logs = [], say = (l) => logs.push(l), mode = { fail: null, wait: null };
  const stats = createStats({ store, now: () => clock.t, log: say });
  const mail = { on, send: async (m) => { await mode.wait; if (mode.fail) { m.onFail(mode.fail, { maybe: Boolean(mode.maybe) }); return false; } mails.push(m); return true; } };
  let address = 'player@example.com';
  const cloud = { userOf: (r) => ({ admin: { sub: '1', email: 'boss@example.com' }, player: { sub: '42', email: 'player@example.com' } })[r.headers.cookie] ?? null,
    hasAccount: async (sub) => { if (mode.unread) throw new Error('the store has a bad moment'); return sub === '42' && Boolean(address); },
    adminIdentity: async (sub) => ((sub === '42' || sub === mode.also) && address ? { sub, email: address } : null), directReady: Promise.resolve(false), planOf: async () => null };
  cloud.liveUserOf = async (r) => cloud.userOf(r);
  const answerMail = createAnswerMail({ stats, cloud, mail, links: answerLinks('k'.repeat(40)), langOf: async () => { await mode.preparing?.(); return lang; }, site: SITE, ...(playSite ? { playSite } : {}), contact, supportAnswers, log: say });
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-answermail-'));
  mkdirSync(join(tmp, 'game')); writeFileSync(join(tmp, 'manifest.tsv'), '');
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), stats, cloud, answerMail,
    admins: ['boss@example.com'], adminToken: ADMIN, supportToken: SUPPORT, log: say });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.close(); rmSync(tmp, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const answer = async (body, headers = { cookie: 'admin', 'x-cm': '1' }) => {
    const r = await fetch(`${base}/api/admin/report-answer`, { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
    return { status: r.status, ...await r.json() };
  };
  const report = (body = {}, sub = '42') => stats.send({ anon: A, note: 'It stops after six seasons', log: ['the secret log'], ...body }, sub && { sub, email: 'player@example.com' });
  return { clock, store, stats, mails, logs, mode, base, answer, report, answerMail, gone: () => { address = null; } };
}

test('an answer by email: once, at the admin\'s press; the player\'s words, the answer, a link to Help, a way to stop', async (t) => {
  const f = await fixture(t), { key } = await f.report({ note: 'It stops <b>after</b> six seasons' });
  const plain = await f.answer({ key, text: 'Which save?' });
  assert.equal(plain.status, 200); assert.equal(plain.mail, undefined); assert.equal(f.mails.length, 0, 'not ticked: no email');
  f.clock.t += 60000;
  const r = await f.answer({ key, text: 'Fixed.\n\nStart it <again>.', email: true });
  assert.equal(r.status, 200); assert.ok(r.mail.at); assert.equal(r.answer.emailed, r.mail.at);
  assert.equal(f.mails.length, 1);
  const [m] = f.mails;
  assert.equal(m.to, 'player@example.com'); assert.equal(m.replyTo, 'dev@example.test'); assert.equal(m.subject, 'An answer to your report');
  for (const s of ['On 23 December 2026 you sent this report:', 'It stops <b>after</b> six seasons', 'Start it <again>.', `${SITE}/?help=answers`, `${SITE}/api/report/mail-off?t=`]) assert.ok(m.text.includes(s), s);
  assert.ok(m.html.includes('six seasons') && !/<b>after|<again>/.test(m.html) && m.html.includes('&lt;again&gt;'), 'escaped');
  assert.ok(!/<img|secret log/.test(m.html + m.text), 'no tracking picture, no log');
  assert.match(m.headers['List-Unsubscribe'], /^<https:\/\/example\.test\/api\/report\/mail-off\?t=[^>]+>$/);
  // An edit sends nothing again unless ticked; the admin sees when it went, the player sees nothing of it.
  f.clock.t += 60000;
  const edit = await f.answer({ key, text: 'Fixed in the next version.' });
  assert.equal(edit.answer.emailed, r.mail.at); assert.ok(edit.answer.at > edit.answer.emailed); assert.equal(f.mails.length, 1);
  assert.equal((await f.stats.errorsList()).find((x) => x.key === key).answer.emailed, r.mail.at);
  assert.ok(!('emailed' in (await f.stats.answersOf(['g:42']))[0]));
  assert.ok((await f.answer({ key, text: 'Fixed in the next version.', email: true })).mail.at);
  assert.equal(f.mails.length, 2);
  assert.ok(!f.logs.some((l) => /@example\.com|six seasons|Fixed|g:42/.test(l)), f.logs.join('\n'));
});

test('no log and no save\'s name; an automatic report says what it is; the player\'s language; a report of Help with no words', async (t) => {
  const f = await fixture(t, { lang: 'de', contact: '' });
  const auto = await f.stats.report({ message: 'Could not read /user/Private Save.sav', log: ['x'] }, { sub: '42' }, '', { account: true });
  assert.ok((await f.answer({ key: auto.key, text: 'Yes', email: true })).mail.at);
  const [m] = f.mails;
  assert.ok(!/Private Save/.test(m.text + m.html)); assert.match(m.subject, /Meldung/); assert.match(m.text, /23\. Dezember 2026/);
  assert.equal(m.replyTo, undefined);
  const empty = await f.report({ note: '' });
  assert.ok((await f.answer({ key: empty.key, text: 'Yes', email: true })).mail.at);
  assert.ok(!/No error box/.test(f.mails[1].text));
  const long = await f.report({ note: 'x'.repeat(2000) });
  await f.answer({ key: long.key, text: 'Yes', email: true });
  assert.ok(!f.mails[2].text.includes('x'.repeat(501)));
});

test('from the preview to a player of the main site: the plain site, and where the answer is there', async (t) => {
  const f = await fixture(t, { playSite: () => 'https://main.example' }), { key } = await f.report();
  await f.answer({ key, text: 'Yes', email: true });
  const [m] = f.mails;
  assert.ok(!m.html.includes(`report from your account on ${SITE.slice(8)}`) && m.text.includes('account on main.example.'), 'it names the plain site');
  assert.ok(m.html.includes('href="https://main.example/"') && m.html.includes('>Open CM 01/02<') && !/help=answers|Open Help/.test(m.html + m.text));
  assert.ok(m.text.includes('The answer is also in Help on the site, when you are signed in.'));
  assert.ok(m.text.includes(`${SITE}/api/report/mail-off?t=`), 'the stop link stays this site\'s, which made it');
});

test('never by a token or the MCP, and never to a report without an account', async (t) => {
  const f = await fixture(t), { key } = await f.report();
  const byToken = await f.answer({ key, text: 'a', email: true }, { authorization: `Bearer ${ADMIN}` });
  assert.equal(byToken.status, 200); assert.match(byToken.mail.error, /only from the admin page/);
  assert.equal((await f.answer({ key, text: 'a', email: true }, { authorization: `Bearer ${SUPPORT}` })).status, 403);
  assert.equal((await f.answer({ key, text: 'a', email: true }, { cookie: 'player', 'x-cm': '1' })).status, 403);
  const { panelApi } = await import('../admin-tools.mjs');
  const byMcp = await panelApi(statsRoute, { stats: f.stats, answerMail: f.answerMail, cloud: {}, admins: new Set(['boss@example.com']) })({ sub: '1', email: 'boss@example.com' })('report-answer', 'PUT', { key, text: 'a', email: true });
  assert.match(byMcp.mail.error, /only from the admin page/);
  assert.equal(f.mails.length, 0);
  const guest = await f.report({}, null);
  const g = await f.answer({ key: guest.key, text: 'a', email: true });
  assert.ok(g.answer); assert.match(g.mail.error, /no account/); assert.equal(f.mails.length, 0);
});

test('it does not go: the answer stays, the page hears why, and the next press sends it; two presses at once send one', async (t) => {
  const f = await fixture(t), { key } = await f.report();
  f.mode.fail = 'the mail service refused it (422)';
  const r = await f.answer({ key, text: 'Yes', email: true });
  assert.equal(r.status, 200); assert.equal(r.answer.text, 'Yes'); assert.equal(r.answer.emailed, undefined); assert.equal(r.mail.error, f.mode.fail);
  f.mode.fail = null;
  let go;
  f.mode.wait = new Promise((ok) => { go = ok; });
  const both = [f.answer({ key, text: 'Yes', email: true }), f.answer({ key, text: 'Yes', email: true })];
  setTimeout(go, 200);
  const got = await Promise.all(both);
  assert.equal(got.filter((x) => x.mail.at).length, 1); assert.equal(f.mails.length, 1);
  f.gone();
  assert.match((await f.answer({ key, text: 'Yes!', email: true })).mail.error, /no address/);
  const off = await fixture(t, { on: false }), other = await off.report();
  assert.match((await off.answer({ key: other.key, text: 'Yes', email: true })).mail.error, /sends no emails/);
});

test('the stop link: a GET only asks; a press or a mail app\'s one click stops; again; a bad link; gone with the account', async (t) => {
  const f = await fixture(t), { key } = await f.report();
  await f.answer({ key, text: 'Yes', email: true });
  const link = f.base + /mail-off\S+/.exec(f.mails[0].text)[0].replace(/^/, '/api/report/');
  const says = async (r) => (await r).text();
  const mine = async () => (await (await fetch(`${f.base}/api/report/answers`, { headers: { cookie: 'player', 'x-cm': '1' } })).json()).mail;
  assert.equal(await mine(), true);
  assert.match(await says(fetch(link)), /Stop emails with answers\?/);
  assert.equal(await mine(), true, 'a mail scanner\'s GET stops nothing');
  assert.match(await says(fetch(link, { method: 'POST', body: new URLSearchParams({ 'List-Unsubscribe': 'One-Click' }) })), /Stopped/);
  assert.equal(await mine(), false, 'the report box no longer promises an email');
  assert.match((await f.answer({ key, text: 'Yes, again', email: true })).mail.error, /stopped emails/);
  assert.equal(f.mails.length, 1);
  assert.match(await says(fetch(link, { method: 'POST', body: new URLSearchParams({ on: '1' }) })), /come by email again/);
  assert.equal(await mine(), true);
  const bad = await fetch(link.replace(/t=[^&]+/, 't=x"><script>'));
  assert.equal(bad.status, 400); assert.ok(!/<script/.test(await bad.text()));
  // The draw's stop link is another right: its token does not open this one.
  const { newsLinks } = await import('../server.mjs');
  assert.equal((await fetch(`${f.base}/api/report/mail-off?t=${encodeURIComponent(newsLinks('k'.repeat(40)).newsToken('42'))}`)).status, 400);
  await fetch(link, { method: 'POST', body: new URLSearchParams({ on: '0' }) });
  await f.stats.forget('42');
  assert.ok(!/42/.test(f.store.m.get('reports/nomail.json').toString()), 'nothing of a deleted account stays');
});

const stops = (f) => Object.keys(JSON.parse(f.store.m.get('reports/nomail.json')?.toString() ?? '{}'));
test('Stop in an old email of an account that was deleted: the same page, and nothing is written (review C298)', async (t) => {
  const f = await fixture(t), { key } = await f.report();
  await f.answer({ key, text: 'Yes', email: true });
  const link = f.base + /mail-off\S+/.exec(f.mails[0].text)[0].replace(/^/, '/api/report/');
  const press = async (on = '0') => { const r = await fetch(link, { method: 'POST', body: new URLSearchParams({ on }) }); return [r.status, await r.text()]; };
  // Whether the account is there cannot be read: the stop is written, so no email goes on a guess.
  f.mode.unread = true;
  assert.match((await press())[1], /Stopped/); assert.deepEqual(stops(f), ['g:42']);
  f.mode.unread = false;
  await f.stats.forget('42'); f.gone();
  const [status, page] = await press();
  assert.equal(status, 200); assert.match(page, /Stopped: no more emails with answers\./);
  assert.deepEqual(stops(f), []);
  assert.equal((await press('1'))[0], 200); assert.deepEqual(stops(f), []);
});
test('an account deleted by a server that does not know the list: its id goes at the next tidy-up, the others stay (review C298)', async (t) => {
  const f = await fixture(t);
  await f.stats.mailStop('42', true); await f.stats.mailStop('43', true);           // 43 is gone
  f.mode.unread = true;
  assert.equal(await f.answerMail.tidy(), 0); assert.deepEqual(stops(f), ['g:42', 'g:43'], 'not read: kept');
  f.mode.unread = false;
  assert.equal(await f.answerMail.tidy(), 1); assert.deepEqual(stops(f), ['g:42']);
  assert.equal(await f.answerMail.tidy(), 0);
  assert.ok(!f.logs.some((l) => /4[23]/.test(l)));
});

test('the mailer: a service that does not answer in time is given up, and the admin hears that it may have gone', async () => {
  let why = '';
  const fetch = (url, { signal }) => new Promise((ok, no) => { const hold = setTimeout(ok, 5000); signal.addEventListener('abort', () => { clearTimeout(hold); no(signal.reason); }); });
  assert.equal(await createMailer({ apiKey: 'k', fetch }).send({ to: 'a@example.com', subject: 's', text: 't', timeoutMs: 50, onFail: (w) => { why = w; } }), false);
  assert.match(why, /it may have gone all the same/);
});
test('the mailer: the log names no address when told so, also when the service says it back', async () => {
  const logs = [], fetch = async () => new Response('bad address someone@example.com', { status: 422 });
  let why = '';
  assert.equal(await createMailer({ apiKey: 'k', fetch, log: (l) => logs.push(l) }).send({ to: 'someone@example.com', subject: 's', text: 't', as: 'a player', onFail: (w) => { why = w; } }), false);
  assert.ok(logs.length === 1 && !logs[0].includes('@'), logs[0]);
  assert.equal(why, 'the mail service refused it (422)');
});

// ---- The support token's answers (CM_SUPPORT_ANSWERS=1): one report by its key, one email a report, 20 a day.
const BY_SUPPORT = { authorization: `Bearer ${SUPPORT}` };
const DAY = 86400e3;
test('support: off without its own switch, for the answer and the email', async (t) => {
  const f = await fixture(t), { key } = await f.report();
  for (const body of [{ key, text: 'a' }, { key, text: 'a', email: true }]) assert.equal((await f.answer(body, BY_SUPPORT)).status, 403);
  assert.equal(f.mails.length, 0); assert.equal((await f.stats.errorsList())[0].answer, undefined);
});

test('support: answers a report and has it emailed, once; the reply and the log name no player', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  const first = await f.answer({ key, text: 'Which save?', email: true }, BY_SUPPORT);
  assert.deepEqual(first, { status: 200, key, saved: true, mail: 'sent' });
  assert.equal(f.mails.length, 1); assert.equal(f.mails[0].to, 'player@example.com'); assert.equal(f.mails[0].replyTo, 'dev@example.test');
  assert.ok(f.mails[0].text.includes('Which save?'));
  f.clock.t += 60000;
  assert.equal((await f.answer({ key, text: 'Which save?', email: true }, BY_SUPPORT)).mail, 'sent', 'the same again: as before, and nothing goes');
  f.clock.t += 60000;
  assert.equal((await f.answer({ key, text: 'Which save was it?', email: true }, BY_SUPPORT)).mail, 'already', 'one email a report');
  assert.equal(f.mails.length, 1);
  const row = (await f.stats.errorsList())[0];
  assert.equal(row.answer.text, 'Which save was it?'); assert.equal(row.answer.by, 'support');
  assert.ok(!f.logs.some((l) => /@example\.com|six seasons|Which save|g:42/.test(l)), f.logs.join('\n'));
  assert.ok(f.logs.some((l) => /^support: an answer to report/.test(l)) && f.logs.some((l) => /^support: the answer to report .* sent by email/.test(l)));
  // Not the developer's words: the email and Help say whose they are.
  for (const w of [f.mails[0].text, f.mails[0].html]) assert.ok(w.includes('Answer from the CM 01/02 Web team') && !/The developer/.test(w));
  assert.deepEqual((await f.stats.answersOf(['g:42'])).map(({ site, by }) => [site, by]), [[true, undefined]]);
  await f.answer({ key, text: 'Which save was it, please?', email: true });
  assert.ok(f.mails[1].text.includes('The developer answers:') && !f.mails[1].text.includes('Answer from'), 'edited by the owner: the owner\'s');
  assert.equal((await f.stats.answersOf(['g:42']))[0].site, undefined);
});

test('support: two at once send one', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  let go; f.mode.wait = new Promise((ok) => { go = ok; });
  const both = [1, 2].map(() => f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT));
  setTimeout(go, 200);
  assert.deepEqual((await Promise.all(both)).map((x) => x.mail).sort(), ['already', 'sent']); assert.equal(f.mails.length, 1);
});

test('support: the owner\'s word stands: an answer of the admin is not written over, one taken back stays away', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report(), { key: other } = await f.report();
  await f.answer({ key, text: 'Mine' });
  assert.equal((await f.answer({ key, text: 'Another', email: true }, BY_SUPPORT)).status, 409);
  assert.equal((await f.stats.errorsList()).find((r) => r.key === key).answer.text, 'Mine');
  assert.ok(!('by' in (await f.stats.errorsList()).find((r) => r.key === key).answer), 'an admin\'s address goes to nobody');
  await f.answer({ key: other, text: 'From support' }, BY_SUPPORT);
  assert.equal((await f.answer({ key: other, text: 'Edited' })).answer.text, 'Edited');
  assert.equal((await f.answer({ key: other, text: 'Again' }, BY_SUPPORT)).status, 409, 'edited by the owner: the owner\'s now');
  await f.answer({ key: other, text: '' });
  assert.equal((await f.answer({ key: other, text: 'Again', email: true }, BY_SUPPORT)).status, 409, 'taken back');
  assert.equal(f.mails.length, 0);
  // An answer the owner emailed and took back: no second email of that report.
  const { key: third } = await f.report();
  await f.answer({ key: third, text: 'By the owner', email: true }); await f.answer({ key: third, text: '' });
  assert.equal((await f.answer({ key: third, text: 'Again', email: true }, BY_SUPPORT)).status, 409);
  assert.equal(f.mails.length, 1);
});

test('support: only a report that the player sent, or an error that stopped the game, of the last 30 days', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), auto = async (message, where) => { const r = await f.stats.report({ message, where, log: [] }, { sub: '42' }, '', { account: true }); f.clock.t += 1000; return r.key; };
  const stopped = await auto('The game stopped: RuntimeError: unreachable', 'fail');
  assert.equal((await f.answer({ key: stopped, text: 'Yes', email: true }, BY_SUPPORT)).mail, 'sent');
  for (const [m, w] of [['Could not read the file', 'page'], ['sudden stop: the last visit stopped while in the game', 'sudden stop'], ['blocked: no WebAssembly', 'requirements']]) {
    assert.equal((await f.answer({ key: await auto(m, w), text: 'Yes', email: true }, BY_SUPPORT)).status, 403, w);
  }
  const { key } = await f.report();
  f.clock.t += 30 * DAY + 1000;
  assert.equal((await f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT)).status, 403, 'too old');
  assert.equal((await f.answer({ key: 'reports/2026-12-23/1-abc.json', text: 'Yes' }, BY_SUPPORT)).status, 404);
  assert.equal((await f.answer({ key: 'reports/answers.json', text: 'Yes' }, BY_SUPPORT)).status, 404);
  const { key: now } = await f.report();
  for (const text of ['', '   ', null]) assert.equal((await f.answer({ key: now, text }, BY_SUPPORT)).status, 400, 'support takes no answer away');
  assert.equal((await f.answer({ key: [now, stopped], text: 'Yes' }, BY_SUPPORT)).status, 404, 'one report at a time');
  assert.equal(f.mails.length, 1);
});

test('support: signed out, stopped by the player, failed; a refused email can be tried again, one that may have gone cannot', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), say = async (key) => f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT);
  // Sent signed out: no email; the answer shows in Help in that browser, and only there.
  const guest = (await f.report({}, null)).key;
  assert.deepEqual(await say(guest), { status: 200, key: guest, saved: true, mail: 'in Help only' });
  const help = async (anon) => (await (await fetch(`${f.base}/api/report/answers?anon=${anon}`, { headers: { 'x-cm': '1' } })).json()).answers;
  assert.deepEqual((await help(A)).map((x) => x.text), ['Yes']); assert.deepEqual(await help(A.replace('1111', '2222')), []);
  await f.stats.mailStop('42', true);
  const { key } = await f.report();
  assert.equal((await say(key)).mail, 'stopped');
  await f.stats.mailStop('42', false);
  f.mode.fail = 'the mail service refused it (422)';
  assert.deepEqual(await say(key), { status: 200, key, saved: true, mail: 'failed' });
  f.mode.fail = null;
  assert.equal((await say(key)).mail, 'sent');
  const { key: slow } = await f.report();
  f.mode.fail = 'no answer in time'; f.mode.maybe = true;
  assert.equal((await say(slow)).mail, 'failed');
  f.mode.fail = null; f.clock.t += 3600e3;
  assert.equal((await say(slow)).mail, 'already');
  assert.equal(f.mails.length, 1);
  f.gone();
  assert.equal((await say((await f.report()).key)).mail, 'no account');
});

test('support: 20 emails a day in all, and 20 answers written or changed; the next day again', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), keys = [], S = (n) => ({ sub: `9${n % 3}`, email: 'player@example.com' });
  for (let n = 0; n < 24; n++) keys.push((await f.stats.send({ anon: A, note: `n${n}`, log: [] }, S(n))).key);
  const put = async (key, body) => { f.clock.t += 1000; const r = await f.answer({ key, ...body }, BY_SUPPORT); return r.mail ?? (r.saved ? 'saved' : r.status); };
  const run = async (list, body) => { const out = []; for (const k of list) out.push(await put(k, body)); return out; };
  assert.deepEqual(await run(keys.slice(0, 19), { text: 'Yes' }), Array(19).fill('saved'));
  assert.equal(await put(keys[0], { text: 'Yes' }), 'saved', 'the same text again is no new one');
  assert.equal(await put(keys[0], { text: 'Yes, now' }), 'saved', 'a change is');
  assert.equal(await put(keys[1], { text: 'Yes, now' }), 429); assert.equal(await put(keys[19], { text: 'Yes' }), 429);
  assert.equal((await f.stats.errorsList()).find((r) => r.key === keys[19]).answer, undefined);
  f.clock.t += DAY;
  const mails = await run([...keys.slice(1, 19), ...keys.slice(19, 24)], { text: 'Yes', email: true });
  assert.deepEqual([mails.filter((x) => x === 'no account').length, mails.length], [23, 23], 'these accounts are gone: nothing is counted');
});

test('support: 20 emails a day in all, then the answer is saved without one', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), keys = [];
  for (let n = 0; n < 22; n++) { if (n === 15) f.clock.t += DAY; keys.push((await f.stats.send({ anon: A, note: `n${n}`, log: [] }, { sub: n === 1 ? '43' : '42', email: 'player@example.com' })).key); }
  f.mode.also = '43';                                   // of another player: a player keeps 20 answers
  const put = async (key, body) => { f.clock.t += 1000; return f.answer({ key, text: 'Yes', ...body }, BY_SUPPORT); };
  for (const key of keys.slice(0, 11)) await put(key, {});
  f.clock.t += DAY;
  const got = []; for (const key of [...keys.slice(2, 22)]) got.push((await put(key, { email: true })).mail);
  assert.deepEqual(got, Array(20).fill('sent')); assert.equal(f.mails.length, 20);
  assert.deepEqual(await put(keys[1], { email: true }), { status: 200, key: keys[1], saved: true, mail: 'limit' });
  f.clock.t += DAY;
  assert.equal((await put(keys[1], { email: true })).mail, 'sent');
});

test('support: what cannot be written down is not sent', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report(), put = f.store.put;
  await f.answer({ key, text: 'Yes' }, BY_SUPPORT);
  f.store.put = async (k, v) => { if (/support-answers/.test(k)) throw new Error('the store has a bad moment'); return put(k, v); };
  assert.notEqual((await f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT)).mail, 'sent'); assert.equal(f.mails.length, 0);
});

test('the sender: these emails have their own, the others keep theirs', async () => {
  const sent = [], mail = createMailer({ apiKey: 're_x', from: 'Draw <draw@example.test>', fetch: async (u, o) => { sent.push(JSON.parse(o.body).from); return { ok: true }; } });
  await mail.send({ to: 'a@example.test', subject: 's', text: 't' });
  await mail.send({ to: 'a@example.test', subject: 's', text: 't', from: 'Support <support@example.test>' });
  assert.deepEqual(sent, ['Draw <draw@example.test>', 'Support <support@example.test>']);
  const lost = createMailer({ apiKey: 're_x', fetch: async () => { throw new Error('reset'); } }), no = createMailer({ apiKey: 're_x', fetch: async () => ({ ok: false, status: 422, text: async () => '' }) }), how = [];
  for (const m of [lost, no]) await m.send({ to: 'a@example.test', subject: 's', text: 't', onFail: (w, x) => how.push(Boolean(x?.maybe)) });
  assert.deepEqual(how, [true, false], 'a request that was cut off may have gone');
});

test('support: answers in Help only (CM_SUPPORT_ANSWERS=1): an email asked for is refused, and nothing is saved', async (t) => {
  for (const o of [{ supportAnswers: 'help' }, { supportAnswers: 'email', on: false }]) {
    const f = await fixture(t, o), { key } = await f.report();
    const r = await f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT);
    assert.equal(r.status, 403); assert.match(r.error, /emails are off.*nothing was saved/i); assert.equal(r.saved, undefined);
    assert.equal((await f.stats.errorsList())[0].answer, undefined); assert.equal(f.mails.length, 0);
    assert.deepEqual(await f.answer({ key, text: 'Yes' }, BY_SUPPORT), { status: 200, key, saved: true });
  }
});

test('support: no way out of the site in the text, for Help and email alike (review C368)', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  const bad = { link: ['See https://evil.example/x', 'http://cm0102.app/', 'https://cm0102.app.evil.example/', 'https://cm0102.app@evil.example/', 'https://evil.example/https://cm0102.app/', 'https://cm0102.app:8443/', 'https://cm0102.app\\@evil.example', 'ftp://cm0102.app/x', 'HTTPS://EVIL.EXAMPLE', '//evil.example/a', 'https://preview.cm0102.app/'],
    'web address': ['go to evil.example', 'www.evil.example', 'evil.com/login', 'évil.com', 'evil.xn--p1ai', 'evil.com.sav', 'cm0102.app', '10.20.30.40', 'my.zip'],
    email: ['write to a@evil.example', 'a@b', 'support@cm0102.app.evil.example', 'xsupport@cm0102.app', 'mailto:support'], 'phone number': ['call +44 20 7946 0958', '020 7946 0958', '(555) 123-4567', 'tel:12345', '555\u2013123\u20134567', '555\u2014123\u20144567', '555.123.4567', '555_123_4567', '555 * 123 * 4567', '555,123,4567', '555·123·4567'],
    'no character': ['evil\u200b.com', 'a\u202eb', 'evil.c\u034fom', 'evil.c\ufe00om', 'evil.c\ufe0fom', 'evil.c\u180bom', 'evil.c\u17b4om', '555\u034f123\u034f4567', 'evil。com', 'ｅｖｉｌ．ｃｏｍ', 'пример.рф', 'еvil', 'evil.\u2139o', 'evil.co\u24c2', 'evil.\u2139\ufe0fo', 'a\u00a0b', 'a\u2028b', 'a\u00adb', '\u{e0061}', '٥٥٥١٢٣٤٥٦٧', 'e\u0301\u0302\u0303'],
    characters: ['x'.repeat(1001)] };
  for (const [rule, list] of Object.entries(bad)) for (const text of list) for (const email of [false, true]) {
    const r = await f.answer({ key, text, email }, BY_SUPPORT);
    assert.equal(r.status, 400, text); assert.match(r.error, new RegExp(rule), `${text}: ${r.error}`);
  }
  assert.equal((await f.stats.errorsList())[0].answer, undefined); assert.equal(f.mails.length, 0);
  const good = 'It is fixed in version 0.8.1 of 25 December 2026 (2026-12-25 17:40, 25/12/2026).\nOpen "Leeds 2004.sav" again: https://cm0102.app/?help=answers. It costs 1,000,000, e.g. a player... 2004/05 too!\nWrite to support@cm0102.app, or see https://cm0102.app.';
  assert.deepEqual(await f.answer({ key, text: good, email: true }, BY_SUPPORT), { status: 200, key, saved: true, mail: 'sent' });
  assert.ok(f.mails[0].text.includes(good));
  // The ten languages, their quotes, and a heart.
  for (const ok of ['It costs 10,000,000, in 2004, 2005, 2006 and 2007.', '¿Qué? ¡Sí! «où ça» „Größe“ ‘Æ’ ø å ñ ç ĳ œ Šuker, Hagi Țepeș: 175 £, 20 €… – it’s fine ❤️ 👍', 'cafe\u0301', 'Settings → Options']) assert.equal((await f.answer({ key: (await f.report()).key, text: ok }, BY_SUPPORT)).status, 200, ok);
  // The admin's own are as before.
  assert.equal((await f.answer({ key, text: 'See https://example.org' })).status, 200);
});

test('support: an answer that an admin took back never comes again, whoever wrote it (review C369)', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  await f.answer({ key, text: 'Mine' }); await f.answer({ key, text: '' });
  assert.equal((await f.answer({ key, text: 'Again', email: true }, BY_SUPPORT)).status, 409); assert.equal(f.mails.length, 0);
  // At the same moment: whichever comes first, it is not there in the end.
  for (const [first, start] of [['By support', BY_SUPPORT], ['By the admin', undefined]]) for (let n = 0; n < 40; n++) {
    const { key: k } = await f.report(); f.clock.t += DAY;            // a day each: the day's limit is another test's
    const { get, put } = f.store, slow = (fn, d) => async (...a) => { for (let i = 0; i < d(); i++) await null; return fn(...a); };
    await f.answer({ key: k, text: first }, start);
    let x = n * 7 + 1; const d = () => (x = (x * 31 + 7) % 97) % 9;
    f.store.get = slow(get, d); f.store.put = slow(put, d);
    const [, r] = await Promise.all([f.answer({ key: k, text: '' }), f.answer({ key: k, text: 'Changed' }, BY_SUPPORT)]);
    f.store.get = get; f.store.put = put;
    assert.equal((await f.stats.answers(true))[k], undefined, `${first} ${n}: ${JSON.stringify(r)}`);
    assert.equal((await f.answer({ key: k, text: 'Once more' }, BY_SUPPORT)).status, 409);
    f.clock.t -= DAY / 2;
  }
});

test('support: after an admin emailed the token\'s answer, no second email of that report (review C370)', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  await f.answer({ key, text: 'Yes' }, BY_SUPPORT);
  f.clock.t += 1000; assert.ok((await f.answer({ key, text: 'Yes', email: true })).mail.at);
  f.clock.t += 1000; assert.equal((await f.answer({ key, text: 'Yes, now', email: true }, BY_SUPPORT)).mail, 'already');
  assert.equal(f.mails.length, 1);
});

test('support: a text of control characters alone is no text (review C371)', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report();
  assert.equal((await f.answer({ key, text: '\u0001', email: true }, BY_SUPPORT)).status, 400);
  await f.answer({ key, text: 'Yes' }, BY_SUPPORT);
  assert.equal((await f.answer({ key, text: '\u0001\u007f' }, BY_SUPPORT)).status, 400);
  assert.equal((await f.stats.errorsList())[0].answer.text, 'Yes');
});

test('the mailer: a 5xx may have gone; the address is out of the log also in another case or cut in half', async () => {
  const logs = [], how = [], mail = createMailer({ apiKey: 're_x', log: (l) => logs.push(l), fetch: async () => ({ ok: false, status: 502, text: async () => `${'x'.repeat(190)}Player@Example.com refused` }) });
  await mail.send({ to: 'player@example.com', subject: 's', text: 't', as: 'the player', onFail: (w, x) => how.push(x?.maybe) });
  assert.deepEqual(how, [true]); assert.ok(!/player@|example/i.test(logs.join()), logs.join());
});

test('stopped, or the account deleted, while the email is being prepared: nothing goes, and nothing is counted, by the token or an admin', async (t) => {
  const cases = { stopped: [(f) => f.stats.mailStop('42', true), 'stopped', /stopped emails/], 'no account': [(f) => f.gone(), 'no account', /no address/], 'taken back': [(f) => f.stats.setAnswer(f.key, '', 'boss@example.com'), 'failed', /taken back/] };
  for (const [name, [happens, word, why]] of Object.entries(cases)) {
    const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report(); f.key = key;
    f.mode.preparing = async () => { f.mode.preparing = null; await happens(f); };
    assert.deepEqual(await f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT), { status: 200, key, saved: true, mail: word }, name);
    assert.equal(f.mails.length, 0);
    assert.equal(JSON.parse(f.store.m.get('reports/support-answers.json').toString())[key].mailed, undefined, 'the email of the report and of the day is free again');
    assert.equal((await f.stats.errorsList()).find((r) => r.key === key).answer?.text, name === 'taken back' ? undefined : 'Yes', 'the answer stays in Help');
    const g = await fixture(t), { key: k } = await g.report(); g.key = k;
    g.mode.preparing = async () => { g.mode.preparing = null; await happens(g); };
    const r = await g.answer({ key: k, text: 'Yes', email: true });
    assert.equal(r.answer.text, 'Yes'); assert.equal(r.answer.emailed, undefined); assert.match(r.mail.error, why); assert.equal(g.mails.length, 0);
    if (name === 'stopped') { await f.stats.mailStop('42', false); assert.equal((await f.answer({ key, text: 'Yes', email: true }, BY_SUPPORT)).mail, 'sent'); }
  }
});

test('support: a change whose last note cannot be written keeps an answer, and the same again goes through (review C373)', async (t) => {
  const f = await fixture(t, { supportAnswers: 'email' }), { key } = await f.report(), put = f.store.put, now = async () => (await f.stats.answers(true))[key]?.text;
  await f.answer({ key, text: 'Old' }, BY_SUPPORT); f.clock.t += 1000;
  let n = 0;
  f.store.put = async (k, v) => { if (/support-answers/.test(k) && ++n === 2) throw new Error('the store has a bad moment'); return put(k, v); };
  assert.equal((await f.answer({ key, text: 'New' }, BY_SUPPORT)).status, 503); assert.equal(await now(), 'New');
  assert.equal((await f.answer({ key, text: 'New' }, BY_SUPPORT)).status, 200); assert.equal(await now(), 'New');
  // The answer itself cannot be written: the one there stays.
  f.store.put = async (k, v) => { if (/answers\.json/.test(k) && !/support/.test(k)) throw new Error('the store has a bad moment'); return put(k, v); };
  assert.ok((await f.answer({ key, text: 'Newer' }, BY_SUPPORT)).status >= 500); assert.equal(await now(), 'New');
  f.store.put = put;
  assert.equal((await f.answer({ key, text: 'Newer' }, BY_SUPPORT)).status, 200); assert.equal(await now(), 'Newer');
});

test('the preview sends answers to reports and no other email, also with the mail key', async () => {
  const sent = [], logs = [], fetch = async (u, o) => { sent.push(JSON.parse(o.body).subject); return { ok: true }; };
  const go = async (env, channel) => { const m = mailersOf(env, { channel, fetch, log: (l) => logs.push(l) }); sent.length = 0;
    for (const [k, x] of Object.entries(m)) await x.send({ to: 'player@example.com', subject: k, text: 't', as: 'a player' }); return [sent.join(), m.site.on, m.answers.on]; };
  assert.deepEqual(await go({ RESEND_API_KEY: 're_x' }, 'preview'), ['answers', false, true]);
  assert.deepEqual(await go({ RESEND_API_KEY: 're_x' }, null), ['site,answers', true, true]);
  assert.deepEqual(await go({}, 'preview'), ['', false, false]);
  assert.ok(!logs.some((l) => /@example/.test(l)));
});
