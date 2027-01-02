// How many emails a day (mailbudget.mjs), the queue (mailqueue.mjs), the welcome and the thank-you (welcomemails.mjs) and the catch-up
// (mailcatchup.mjs), against a stand-in for Resend that refuses at 100. Made-up players only; no email goes out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createMailer, mailersOf } from '../mail.mjs';
import { BUDGET_KEY, createMailBudget, limitsOf } from '../mailbudget.mjs';
import { createMailQueue } from '../mailqueue.mjs';
import { CATCHUP_KEY, createCatchup } from '../mailcatchup.mjs';
import { createWelcomeMails } from '../welcomemails.mjs';
import { createDraw } from '../draw.mjs';
import { createChristmas } from '../christmas.mjs';
import { deletionSteps } from '../server.mjs';
import { versionedStore } from './memstore.mjs';
import { fakeResend } from './fakeresend.mjs';

const HOUR = 3600000, DAY = 24 * HOUR;
const MONTH = '2026-12', WINNER = '900';
// A main site with its machines over one store. accounts: how many, all in the draw with news, beside the winner.
function site({ players = 0, start = '2027-01-01T04:00:00Z', drawn = '2027-01-01T00:06:00Z', limits = undefined, resend: opts = {} } = {}) {
  let t = Date.parse(start);
  const now = () => t, v = versionedStore(), s3 = { ...v, getBuffer: v.get }, logs = [], members = [], plans = {};
  const resend = fakeResend({ now, ...opts });
  const put = (key, o) => s3.put(key, Buffer.from(JSON.stringify(o))), get = async (key) => { const b = await s3.getBuffer(key); return b && JSON.parse(b.toString()); };
  const accounts = async () => (await Promise.all((await s3.list('accounts/')).map((o) => get(o.key)))).filter(Boolean);
  const cloud = { accounts, memberships: async () => ({ members }),
    planOfSub: async (sub) => (await s3.getBuffer(`accounts/${sub}.json`) ? { level: 'free', paidLevel: null, cloud: false, ...plans[sub] } : null), dropCloudFiles: async () => {} };
  const join = async (sub, { created = '2026-11-01T00:00:00Z', ...e } = {}) => {
    await put(`accounts/${sub}.json`, { sub, email: `p${sub}@example.com`, name: 'Ann Player', created });
    await put(`draw/entries/${sub}.json`, { sub, email: `p${sub}@example.com`, name: 'Ann Player', shown: 'Ann P.', news: true, lang: 'en', joined: '2026-12-05T00:00:00Z', ...e });
  };
  const machine = (extra = {}) => {
    const log = (x) => logs.push(x);
    const budget = createMailBudget({ store: s3, limits, log, now });
    const mail = createMailer({ apiKey: 'a made up key', fetch: resend.fetch, log: () => {}, budget, sleep: async () => {}, ...extra.mail });
    const queue = createMailQueue({ s3: extra.s3 ?? s3, mail, log, now, pace: 0 });
    const draw = createDraw({ s3, cloud, mail, queue, now, log, pick: () => 0, pace: 0, site: 'https://cm0102.app', joinUrl: 'https://buymeacoffee.com/x', newsToken: (s) => `tok-${s}-${Math.random()}`, newsSub: (x) => x });
    const mails = createWelcomeMails({ s3, cloud, queue, site: 'https://cm0102.app', now });
    const catchup = createCatchup({ s3, mail, queue, due: async () => [...await draw.mailsOf(MONTH), ...await mails.due()], log, now });
    return { budget, mail, queue, draw, mails, catchup };
  };
  const ready = (async () => {
    await put(`accounts/${WINNER}.json`, { sub: WINNER, email: 'winner@example.com', name: 'Wim Winner', created: '2026-11-01T00:00:00Z' });
    await put(`draws/${MONTH}.json`, { month: MONTH, at: drawn, winner: { sub: WINNER, email: 'winner@example.com', shown: 'Wim W.' }, prize: { from: drawn, until: '2027-01-31T00:06:00Z' } });
    for (let i = 1; i <= players; i++) await join(String(i));
  })();
  const waiting = async () => (await s3.list('mail/queue/')).map((o) => o.key);
  return { s3, resend, cloud, members, plans, logs, put, get, join, machine, ready, waiting, now, at: (iso) => { t = Date.parse(iso); }, after: (ms) => { t += ms; } };
}
// Every kind with a day looked today and none of them waits: the news may go.
const looked = async (b) => { for (const k of ['christmas', 'goodbye', 'prize']) await b.round(k); };
const news = async (m, from, to) => { for (let i = from; i <= to; i++) await m.queue.add('news', String(i), MONTH); };
const counts = (list) => { const out = {}; for (const e of list) out[e.to[0]] = (out[e.to[0]] ?? 0) + 1; return out; };
const memberOf = (email, extra = {}) => ({ email, key: createHash('sha256').update(email).digest('hex'), siteLevel: 'legend', until: '2027-02-01T00:00:00Z', event: 'membership.started', at: '2027-01-01T05:00:00Z', ...extra });

test('250 news on one day: 70 a day, 30 places stay for what somebody waits for; a member who joins meanwhile is thanked at once; each gets one', async () => {
  const s = site({ players: 250 });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 250);
  await m.queue.run();
  assert.equal(s.resend.taken.length, 70);
  s.members.push(memberOf('new.member@example.com'));
  await m.mails.welcome({ email: 'new.member@example.com', level: 'legend' });
  await m.queue.run();
  assert.deepEqual([s.resend.taken.length, s.resend.taken.at(-1).to, s.resend.taken.at(-1).subject], [71, ['new.member@example.com'], 'Thank you for becoming a Club Legend']);
  const v = await m.budget.view(await m.queue.view());
  assert.deepEqual([v.sent, v.limit, v.monthSent, v.last], [71, 100, 71, '2027-01-04'], '180 wait: 70, 70 and 40');
  for (let i = 0; i < 3; i++) { s.after(DAY); await looked(m.budget); await m.queue.run(); }
  assert.equal(s.resend.taken.length, 251);
  assert.ok(Object.values(counts(s.resend.taken)).every((n) => n === 1), 'nobody twice');
  assert.deepEqual(await s.waiting(), []);
  assert.equal(s.resend.asked, 251, 'nothing was asked for in vain');
});

test('two machines at once: never more than the limit, nobody twice', async () => {
  const s = site({ players: 120 });
  await s.ready;
  const a = s.machine(), b = s.machine();
  await looked(a.budget);
  await news(a, 1, 120);
  await Promise.all([a.queue.run(), b.queue.run()]);
  s.after(5 * 60000);
  await Promise.all([a.queue.run(), b.queue.run()]);
  assert.equal(s.resend.taken.length, 70);
  s.after(DAY);
  await looked(a.budget);
  await Promise.all([a.queue.run(), b.queue.run()]);
  s.after(11 * 60000);
  await Promise.all([a.queue.run(), b.queue.run()]);
  assert.equal(s.resend.taken.length, 120);
  assert.ok(Object.values(counts(s.resend.taken)).every((n) => n === 1));
});

test('Resend says full although our count has room: nothing more until midnight UTC, then it goes on', async () => {
  const s = site({ players: 5, resend: { headers: false } });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await s.resend.fetch('https://api.resend.com/emails', { method: 'POST', headers: {}, body: JSON.stringify({ to: ['x@example.com'], subject: 'x' }) });
  s.resend.used = 100;                                       // others took them: our count does not know
  const before = s.resend.asked;
  await news(m, 1, 5);
  await m.queue.run();
  for (let i = 0; i < 6; i++) { s.after(HOUR); await m.queue.run(); }
  assert.equal(s.resend.asked - before, 1, 'asked once, then left alone');
  assert.equal(await m.mail.send({ to: 'a@example.com', subject: 's', text: 't' }), false, 'also what somebody waits for');
  assert.equal(s.resend.asked - before, 1);
  assert.equal((await m.budget.view()).full, true);
  s.at('2027-01-02T00:10:00Z');
  await looked(m.budget);
  await m.queue.run();
  assert.equal(s.resend.taken.length, 6);
});

test('the figures of Resend correct our count: used elsewhere, or a month that began on another day', async () => {
  const s = site();
  await s.ready;
  const m = s.machine();
  await m.mail.send({ to: 'a@example.com', subject: 's', text: 't' });
  s.resend.used = 60; s.resend.monthUsed = 1200;
  await m.mail.send({ to: 'b@example.com', subject: 's', text: 't' });
  let v = await m.budget.view();
  assert.deepEqual([v.sent, v.monthSent], [61, 1201]);
  s.resend.monthUsed = 3;
  await m.mail.send({ to: 'c@example.com', subject: 's', text: 't' });
  v = await m.budget.view();
  assert.deepEqual([v.sent, v.monthSent], [62, 4]);
  s.at('2027-01-02T00:00:01Z');
  assert.deepEqual([(await m.budget.view()).sent, (await m.budget.view()).monthSent], [0, 4], 'the day changes, the month goes on');
});

test('the limit of the month: the news stops 300 before it, what somebody waits for goes to the end, and a new month starts anew', async () => {
  const s = site({ players: 40, start: '2027-01-20T04:00:00Z', drawn: '2027-01-19T00:00:00Z' });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await m.budget.view();
  await s.put(BUDGET_KEY, { day: '2027-01-20', sent: 0, month: '2027-01', monthSent: 2690, dated: Object.fromEntries(['christmas', 'goodbye', 'prize'].map((k) => [k, { day: '2027-01-20', n: 0 }])) });
  s.resend.at = '2027-01-20'; s.resend.monthUsed = 2690;
  await news(m, 1, 40);
  await m.queue.run();
  assert.equal(s.resend.taken.length, 10);
  assert.equal(await m.mail.send({ to: 'a@example.com', subject: 's', text: 't' }), true);
  assert.equal((await m.budget.view(await m.queue.view())).last, '2027-02-01');
  s.at('2027-02-01T04:00:00Z');
  assert.deepEqual([(await m.budget.view()).sent, (await m.budget.view()).monthSent], [0, 0]);
});

test('the settings: a paid plan is one of them', async () => {
  assert.deepEqual([limitsOf(undefined), limitsOf('nonsense'), limitsOf('0/50000')], [{ day: 100, month: 3000 }, { day: 100, month: 3000 }, { day: Infinity, month: 50000 }]);
  const s = site({ players: 150, limits: limitsOf('0/50000'), resend: { day: Infinity, month: 50000 } });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 150);
  await m.queue.run();
  assert.equal(s.resend.taken.length, 150);
  assert.equal((await m.budget.view()).limit, null);
});

test('the Christmas reminders go before the news, over as many days as it takes, and an account with no room is not marked reminded', async () => {
  const s = site({ start: '2027-01-02T00:05:00Z' });
  await s.ready;
  const m = s.machine();
  for (let i = 1; i <= 90; i++) { await s.join(String(i)); s.s3.m.set(`saves/${i}/a.sav.gz`, Buffer.from('x')); }
  const s3 = { ...s.s3, list: async (p) => (await s.s3.list(p)).map((o) => ({ ...o, modified: '2026-12-28T00:00:00Z' })) };
  await s.put('christmas/2026/had.json', { subs: [] });
  const xmas = createChristmas({ s3, cloud: s.cloud, mail: m.mail, now: s.now });
  await news(m, 1, 20);
  await m.queue.run();
  assert.equal(s.resend.taken.length, 0, 'the news waits for the first look of the day');
  await xmas.tick();
  await m.budget.round('goodbye'); await m.budget.round('prize');
  await m.queue.run();
  const isXmas = (e) => /Christmas/.test(e.subject);
  assert.deepEqual([s.resend.taken.length, s.resend.taken.every(isXmas)], [70, true]);
  assert.deepEqual((await m.budget.view()).dated, { christmas: 20 });
  assert.equal([...s.s3.m].filter(([k, b]) => /^christmas\/2026\/\d+\.json$/.test(k) && JSON.parse(b).deleteAfter).length, 70, 'the day of deletion only with an accepted email');
  s.at('2027-01-03T04:00:00Z');
  await m.queue.run();
  assert.equal(s.resend.taken.length, 90, 'after three hours a kind that did not look counts as off');
  s.at('2027-01-04T00:05:00Z');
  await xmas.tick();
  assert.equal(s.resend.taken.filter(isXmas).length, 90);
  assert.ok(Object.values(counts(s.resend.taken.filter(isXmas))).every((n) => n === 1));
});

test('a stop, a leave or a deletion while the news waits: none is sent; the deletion clears the queue at once', async () => {
  const s = site({ players: 4 });
  await s.ready;
  const m = s.machine();
  await news(m, 1, 4);
  await s.put('draw/entries/1.json', { ...await s.get('draw/entries/1.json'), news: false });
  await s.s3.delete('draw/entries/2.json');
  await deletionSteps({ s3: s.s3 }).mails('3');
  assert.deepEqual((await s.waiting()).filter((k) => k.includes('/3/')), []);
  await looked(m.budget);
  await m.queue.run();
  assert.deepEqual(s.resend.taken.map((e) => e.to[0]), ['p4@example.com']);
  assert.deepEqual(await s.waiting(), []);
});

test('the store holds no address and no name, and Resend gets no account id', async () => {
  const s = site({ players: 1 });
  await s.ready;
  const m = s.machine();
  s.members.push(memberOf('new.member@example.com'));
  await news(m, 1, 1);
  const seen = [];
  const put = s.s3.put;
  s.s3.put = async (k, b, o) => { seen.push(k, b.toString()); return put(k, b, o); };
  const q = s.machine();
  await q.mails.hello({ sub: '1', email: 'p1@example.com', name: 'Ann Player', lang: 'de' });
  await q.mails.welcome({ email: 'new.member@example.com', level: 'legend' });
  await q.queue.run();
  const all = `${seen.join('\n')}\n${s.logs.join('\n')}`;
  assert.ok(all.includes('"lang":"de"') && all.includes('m-'));
  assert.doesNotMatch(all, /@|Ann|new\.member/);
  assert.ok(s.resend.requests.every((r) => /^[0-9a-f]{64}$/.test(r.key)));
  assert.match(s.resend.taken.find((e) => e.to[0] === 'p1@example.com').subject, /Ann/, 'made from the account when it goes');
});

test('a machine lost after Resend took the email: the other one clears the entry, and no second email goes', async () => {
  const s = site({ players: 1 });
  await s.ready;
  let lost = true;
  const dying = { ...s.s3, delete: async (k) => { if (lost) return new Promise(() => {}); return s.s3.delete(k); } };
  const a = s.machine({ s3: dying }), b = s.machine();
  await looked(b.budget);
  await news(b, 1, 1);
  a.queue.run();                                             // never ends: the machine is gone
  await new Promise((ok) => setTimeout(ok, 50));
  assert.equal(s.resend.taken.length, 1);
  await b.queue.run();
  assert.equal((await s.waiting()).length, 1, 'claimed: left alone at first');
  s.after(11 * 60000);
  await b.queue.run();
  assert.deepEqual([s.resend.taken.length, await s.waiting()], [1, []]);
});

test('an answer that did not come: asked again under the same key, never twice; not known for a day: dropped', async () => {
  const s = site({ players: 2 });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 1);
  s.resend.down = 'after';
  await m.queue.run();
  s.resend.down = null;
  s.after(11 * 60000);
  await m.queue.run();
  assert.deepEqual([s.resend.taken.length, await s.waiting()], [1, []]);
  await news(m, 2, 2);
  s.resend.down = 'before';
  await m.queue.run();
  s.after(DAY);
  s.resend.down = null;
  await looked(m.budget);
  await m.queue.run();
  assert.deepEqual([s.resend.taken.length, await s.waiting()], [1, []]);
  assert.ok(s.logs.some((l) => /may have gone a day ago/.test(l)));
});

test('too many in one second is not a full day: a moment later it goes', async () => {
  const s = site();
  await s.ready;
  const m = s.machine();
  s.resend.rate = 2;
  assert.equal(await m.mail.send({ to: 'a@example.com', subject: 's', text: 't' }), true);
  assert.deepEqual([(await m.budget.view()).full, (await m.budget.view()).sent], [false, 1]);
});

test('too old: the news after two weeks, a welcome after a week; the log says so without an address', async () => {
  const s = site({ players: 2 });
  await s.ready;
  const m = s.machine();
  await m.queue.add('news', '1', MONTH);
  await m.queue.add('welcome', '2', 'first', { lang: 'en' });
  s.after(8 * DAY);
  await m.queue.run();
  assert.equal((await s.waiting()).length + s.resend.taken.length, 1, 'the welcome is gone, the news goes or waits');
  s.at('2027-01-20T04:00:00Z');
  await s.s3.put('mail/queue/2/news.2026-12.json', Buffer.from(JSON.stringify({ at: '2027-01-01T00:00:00Z' })));
  await m.queue.run();
  assert.deepEqual(await s.waiting(), []);
  assert.equal(s.logs.filter((l) => /dropped: older than/.test(l)).length, 2);
  assert.doesNotMatch(s.logs.join(), /@/);
});

test('a thank-you: of a member with no account; not when a higher level came since, nor for a membership that is over', async () => {
  const s = site();
  await s.ready;
  const m = s.machine();
  s.members.push(memberOf('a@example.com'), memberOf('b@example.com', { until: '2026-12-31T00:00:00Z' }));
  await m.mails.welcome({ email: 'a@example.com', level: 'squad' });     // moved up since: the legend's own goes
  await m.mails.welcome({ email: 'a@example.com', level: 'legend' });
  await m.mails.welcome({ email: 'b@example.com', level: 'legend' });
  await m.queue.run();
  assert.deepEqual(s.resend.taken.map((e) => [e.to[0], e.subject]), [['a@example.com', 'Thank you for becoming a Club Legend']]);
});

test('a draw whose machine stopped before its emails were in the queue: the next hour puts them there, once', async () => {
  const s = site({ players: 3 });
  await s.ready;
  await s.put(`draws/${MONTH}.json`, { ...await s.get(`draws/${MONTH}.json`), queued: true });
  const a = s.machine(), b = s.machine();
  await looked(a.budget);
  await a.draw.tick();
  await a.queue.run();
  await b.draw.tick();
  await b.queue.run();
  assert.deepEqual(counts(s.resend.taken), { 'winner@example.com': 1, 'p1@example.com': 1, 'p2@example.com': 1, 'p3@example.com': 1 });
});

// The December draw as the version before sent it: the winner and the first ones, refused from then on.
async function december({ resend } = {}) {
  const s = site({ players: 6, start: '2027-01-01T00:07:00Z', resend });
  await s.ready;
  const old = createMailer({ apiKey: 'a made up key', fetch: s.resend.fetch }), subject = 'The January 2027 draw: Wim W. won';
  for (const [to, title] of [['winner@example.com', 'You won a month of Club Legend'], ['p1@example.com', subject], ['p2@example.com', subject]]) await old.send({ to, subject: title, text: 't', as: '' });
  await s.join('7', { news: false });
  await s.join('8', { joined: '2027-01-01T09:00:00Z' });
  await s.join('5', { lang: 'de' });
  await old.send({ to: 'p5@example.com', subject: `Die Ziehung ${'x'}`, text: 't', as: '' });
  await s.join('20', { created: '2027-01-01T10:00:00Z', joined: '2027-01-01T10:00:00Z', news: false });     // a welcome that was lost
  await s.join('21', { created: '2027-01-01T10:00:00Z', joined: '2027-01-01T10:00:00Z', news: false });
  s.at('2027-01-01T10:00:01Z');
  await old.send({ to: 'P21@example.com', subject: 'Welcome to CM 01/02 Web, Annie!', text: 't', as: '' });
  s.members.push(memberOf('m1@example.com'), memberOf('m2@example.com'), memberOf('m3@example.com', { at: '2026-12-20T00:00:00Z' }));
  await old.send({ to: 'm2@example.com', subject: 'Thank you for becoming a Club Legend', text: 't', as: '' });
  s.at('2027-01-02T12:00:00Z');
  s.before = s.resend.taken.length;
  return s;
}

test('the catch-up: what the list of Resend does not have goes, once, whatever runs it again', async () => {
  const s = await december();
  s.resend.taken[2].last = 'failed';                          // p2's was taken, then not sent: lost too
  const a = s.machine(), b = s.machine();
  await looked(a.budget);
  await Promise.all([a.catchup.run(), b.catchup.run()]);
  await Promise.all([a.queue.run(), b.queue.run()]);
  s.after(11 * 60000);
  await a.queue.run();
  const got = s.resend.taken.slice(s.before).map((e) => e.to[0]).sort();
  assert.deepEqual(got, ['m1@example.com', 'p20@example.com', 'p2@example.com', 'p3@example.com', 'p4@example.com', 'p5@example.com', 'p6@example.com']);
  assert.deepEqual((await a.catchup.view()).found, { winner: { due: 1, missing: 0 }, news: { due: 6, missing: 5 }, welcome: { due: 2, missing: 1 }, thanks: { due: 2, missing: 1 } });
  for (const m of [a, s.machine()]) { s.after(HOUR); await m.catchup.run(); await m.queue.run(); }
  assert.equal(s.resend.taken.length, s.before + 7, 'the same job again: nothing');
  // Its note lost: the list has them all now.
  await s.s3.delete(CATCHUP_KEY);
  await b.catchup.run(); await b.queue.run();
  assert.equal(s.resend.taken.length, s.before + 7);
  assert.doesNotMatch(s.s3.m.get(CATCHUP_KEY).toString(), /@|Ann/);
});

test('the catch-up with a key that may only send, or an empty list: nothing queued, and it says so; a better key later does it', async () => {
  const s = await december({ resend: { sendOnly: true } });
  const m = s.machine();
  await m.catchup.run(); await m.queue.run();
  assert.equal(s.resend.taken.length, s.before);
  assert.deepEqual([(await m.catchup.view()).state, (await m.catchup.view()).why, (await m.catchup.view()).found.news], ['cannot', 'send-only key', { due: 6, missing: null }]);
  s.resend.sendOnly = false;
  const all = s.resend.taken.splice(0);
  await m.catchup.run(); await m.queue.run();
  assert.deepEqual([(await m.catchup.view()).state, s.resend.taken.length], ['cannot', 0]);
  s.resend.taken.push(...all);
  await looked(m.budget);
  await m.catchup.run(); await m.queue.run();
  assert.equal((await m.catchup.view()).state, 'done');
  assert.ok(s.resend.taken.length > s.before);
});

test('the catch-up sends nothing that is too old, and after 16 January it does not run', async () => {
  const s = await december();
  const m = s.machine();
  s.at('2027-01-12T12:00:00Z');
  await looked(m.budget);
  await m.catchup.run(); await m.queue.run();
  assert.deepEqual(Object.keys((await m.catchup.view()).found).sort(), ['news', 'winner'], 'the week of the welcomes is over');
  await s.s3.delete(CATCHUP_KEY);
  s.at('2027-01-16T00:00:01Z');
  assert.equal(await m.catchup.run(), null);
});

test('the preview: answers only, from the same count', async () => {
  const s = site();
  await s.ready;
  const budget = createMailBudget({ store: s.s3, now: s.now });
  const { site: none, answers } = mailersOf({ RESEND_API_KEY: 'a made up key' }, { channel: 'preview', log: () => {}, fetch: s.resend.fetch, budget });
  assert.equal(none.on, false);
  assert.equal(await none.send({ to: 'a@example.com' }), false);
  assert.equal(await answers.send({ to: 'a@example.com', subject: 's', text: 't' }), true);
  assert.equal((await s.machine().budget.view()).sent, 1);
});
