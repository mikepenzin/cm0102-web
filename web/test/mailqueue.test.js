// How many emails a day (mailbudget.mjs), the queue (mailqueue.mjs), the welcome and the thank-you (welcomemails.mjs),
// and the counts on the admin page, against a stand-in for Resend that refuses at 100. Made-up players only; no email goes out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createMailer, mailersOf } from '../mail.mjs';
import { BUDGET_KEY, createMailBudget, limitsOf } from '../mailbudget.mjs';
import { createMailQueue } from '../mailqueue.mjs';
import { createWelcomeMails } from '../welcomemails.mjs';
import { createDraw } from '../draw.mjs';
import { createChristmas } from '../christmas.mjs';
import { createCloudEnd } from '../cloudend.mjs';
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
    const draw = createDraw({ s3: extra.s3 ?? s3, cloud, mail, queue, now, log, pick: () => 0, pace: 0, site: 'https://cm0102.app', joinUrl: 'https://buymeacoffee.com/x', newsToken: (s) => `tok-${s}-${Math.random()}`, newsSub: (x) => x });
    const mails = createWelcomeMails({ s3, cloud, queue, site: 'https://cm0102.app', now });
    return { budget, mail, queue, draw, mails };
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

for (const down of ['before', 'error']) test(`C399: Resend fails for five minutes (${down}) after a draw: the news of all 120 players arrives, once each`, async () => {
  const s = site({ players: 120, start: '2027-01-01T00:40:00Z' });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 120);
  s.resend.down = down;
  await m.queue.run();
  assert.ok(s.resend.asked <= 2, `two asked tell that it fails, not ${s.resend.asked}`);
  assert.equal((await m.budget.view()).sent, 0, 'no answer: no place is taken');
  s.resend.down = null;
  for (let i = 0; i < 2 * 288; i++) { s.after(5 * 60000); if (i % 12 === 0) await looked(m.budget); await m.queue.run(); }
  assert.deepEqual([s.resend.taken.length, Object.values(counts(s.resend.taken)).every((n) => n === 1), await s.waiting()], [120, true, []]);
});

test('C399: four hours without Resend: the same two are asked again, and an answer to a report still goes after', async () => {
  const s = site({ players: 120, start: '2027-01-01T00:40:00Z' });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 120);
  s.resend.down = 'before';
  for (let i = 0; i < 48; i++) { await m.queue.run(); s.after(5 * 60000); }
  assert.equal(new Set(s.resend.requests.map((r) => r.key)).size, 2);
  assert.equal((await m.budget.view()).sent, 0);
  s.resend.down = null;
  assert.equal(await m.mail.send({ to: 'a@example.com', subject: 's', text: 't' }), true);
  for (let i = 0; i < 2 * 288; i++) { s.after(5 * 60000); if (i % 12 === 0) await looked(m.budget); await m.queue.run(); }
  assert.equal(Object.values(counts(s.resend.taken)).filter((n) => n === 1).length, 121);
});

test('C399: one email that always fails does not hold the others', async () => {
  const s = site({ players: 20 });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await news(m, 1, 20);
  s.resend.poison = (x) => x.to[0] === 'p7@example.com';
  for (let i = 0; i < 4; i++) { await m.queue.run(); s.after(5 * 60000); }
  assert.deepEqual([s.resend.taken.length, (await s.waiting()).length], [19, 1]);
});

test('C701: the store refuses the count: what somebody waits for goes, the news waits, and no look fails', async () => {
  const s = site();
  await s.ready;
  const store = { ...s.s3, put: async (k, ...a) => { if (k === BUDGET_KEY) throw new Error('503'); return s.s3.put(k, ...a); } };
  const budget = createMailBudget({ store, now: s.now });
  const mail = createMailer({ apiKey: 'a made up key', fetch: s.resend.fetch, budget });
  assert.equal(await mail.send({ to: 'a@example.com', subject: 's', text: 't' }), true);
  assert.equal(await mail.send({ to: 'a@example.com', subject: 's', text: 't', tier: 3 }), false);
  await mail.round('christmas');
  assert.equal(s.resend.taken.length, 1);
});

test('C702: a key used up by a request that failed is no sign of an email: nothing is deleted before Resend took the goodbye', async () => {
  const s = site({ players: 1, start: '2027-01-20T22:30:00Z', resend: { keepsFailed: true } });
  await s.ready;
  const dropped = [], s3 = { ...s.s3, head: async () => null, list: async (p) => (p === 'saves/1/' ? [{ key: 'saves/1/a.sav.gz', modified: '2026-12-01T00:00:00Z' }] : s.s3.list(p)) };
  const end = createCloudEnd({ s3, cloud: { ...s.cloud, dropCloudFiles: async (x) => { dropped.push(x); } }, mail: s.machine().mail, now: s.now });
  await end.tick();
  s.after(HOUR);
  s.resend.down = 'error';
  await end.tick();                                          // 23:30: a 500
  s.resend.down = null;
  s.after(HOUR);
  await end.tick();                                          // another day in the text: 409
  const mine = () => s.resend.taken.filter((x) => x.to[0] === 'p1@example.com').length;
  assert.deepEqual([mine(), (await s.get('cloudend/1.json')).deleteAfter], [0, undefined]);
  for (let i = 0; i < 26; i++) { s.after(HOUR); await end.tick(); }
  const rec = await s.get('cloudend/1.json');
  assert.equal(mine(), 1);
  assert.ok(Date.parse(rec.deleteAfter) >= s.resend.taken.find((x) => x.to[0] === 'p1@example.com').at + 14 * DAY, 'two weeks from the email that went');
  assert.deepEqual(dropped, []);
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

// A store where writes of some keys fail, or that stops dead (the machine is gone) at one.
const failing = (s, bad) => ({ ...s.s3, put: async (k, ...a) => { if (bad(k)) throw new Error('503'); return s.s3.put(k, ...a); } });
const drawnNow = async (s) => s.put(`draws/${MONTH}.json`, { ...await s.get(`draws/${MONTH}.json`), queued: true });
const DONE = (id, kind = 'news') => `mail/done/${id}/${kind}.${MONTH}.json`;

test('the mark that a draw is queued fails for days: a day later nobody gets its email again, and who was never queued gets it', async () => {
  const s = site({ players: 4 });
  await s.ready;
  await drawnNow(s);
  let add4 = false;
  const store = failing(s, (k) => k.startsWith('draw/mailed/') || (!add4 && k === `mail/queue/4/news.${MONTH}.json`));
  const a = s.machine({ s3: store }), b = s.machine({ s3: store });
  await looked(a.budget);
  await a.draw.tick().catch(() => {});
  await a.queue.run();
  const first = { 'winner@example.com': 1, 'p1@example.com': 1, 'p2@example.com': 1, 'p3@example.com': 1 };
  assert.deepEqual(counts(s.resend.taken), first);
  add4 = true;
  for (let i = 0; i < 30; i++) {
    s.after(HOUR);
    await looked(a.budget);
    await Promise.all([a.draw.tick().catch(() => {}), b.draw.tick().catch(() => {})]);
    await Promise.all([a.queue.run(), b.queue.run()]);
  }
  assert.deepEqual(counts(s.resend.taken), { ...first, 'p4@example.com': 1 });
  assert.deepEqual(await s.waiting(), []);
});

test('the mark that a draw is queued fails: the hourly look still goes on to the prizes', async () => {
  const s = site({ players: 1 });
  await s.ready;
  await drawnNow(s);
  await s.put('prizes/1.json', { sub: '1', level: 'legend', month: '2026-12', from: '2026-12-01T00:00:00Z', until: '2026-12-31T00:00:00Z', deleteAfter: '2027-01-14T00:00:00Z' });
  await s.machine({ s3: failing(s, (k) => k.startsWith('draw/mailed/')) }).draw.tick();
  assert.ok((await s.get('prizes/1.json')).handedOver);
});

test('a stop between the note that an email is done and the end of its entry, and a note that is not written: never a second email', async () => {
  const s = site({ players: 2 });
  await s.ready;
  // 1: the note is there, the entry stayed (the machine stopped between), and Resend's key has lapsed.
  const dying = { ...s.s3, delete: async (k) => (k.startsWith('mail/queue/') ? new Promise(() => {}) : s.s3.delete(k)) };
  const a = s.machine({ s3: dying }), b = s.machine();
  await looked(b.budget);
  await news(b, 1, 1);
  a.queue.run();
  await new Promise((ok) => setTimeout(ok, 50));
  assert.ok(await s.get(DONE(1)), 'the note first');
  assert.deepEqual([s.resend.taken.length, (await s.waiting()).length], [1, 1]);
  await s.put(`mail/queue/1/news.${MONTH}.json`, { at: '2027-01-01T00:06:00Z' });
  s.after(25 * HOUR);
  await looked(b.budget);
  await b.queue.run();
  assert.deepEqual([s.resend.taken.length, await s.waiting()], [1, []]);
  // 2: the note is refused: the entry stays, and the same email asked again is Resend's replay.
  let refuse = true;
  const c = s.machine({ s3: failing(s, (k) => refuse && k.startsWith('mail/done/')) });
  await news(c, 2, 2);
  await c.queue.run();
  assert.deepEqual([s.resend.taken.length, (await s.waiting()).length], [2, 1]);
  refuse = false;
  s.after(11 * 60000);
  await c.queue.run();
  assert.deepEqual([s.resend.taken.length, await s.waiting()], [2, []]);
  assert.ok(await s.get(DONE(2)));
});

test('an email dropped for good is done too: a news that was not wanted is not queued again', async () => {
  const s = site({ players: 1 });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  await s.put('draw/entries/1.json', { ...await s.get('draw/entries/1.json'), news: false });
  await news(m, 1, 1);
  await m.queue.run();
  await news(m, 1, 1);
  assert.deepEqual([await s.waiting(), s.resend.taken.length], [[], 0]);
  assert.ok(await s.get(DONE(1)));
});

test('the notes of what is done: no address and no name; swept once the 14 days are over, not before; Delete Account clears them, also in the middle of a send', async () => {
  const s = site({ players: 3 });
  await s.ready;
  const m = s.machine();
  await looked(m.budget);
  for (const id of ['1', '2']) await m.queue.add('news', id, MONTH, { at: Date.parse('2027-01-01T00:06:00Z') });
  await m.queue.run();
  const notes = async () => (await s.s3.list('mail/done/')).map((o) => o.key);
  assert.deepEqual((await notes()).sort(), [DONE(1), DONE(2)]);
  for (const k of await notes()) assert.deepEqual(Object.keys(await s.get(k)), ['until']);
  await deletionSteps({ s3: s.s3 }).mails('2');
  assert.deepEqual(await notes(), [DONE(1)]);
  s.at('2027-01-15T00:00:00Z');
  await m.queue.sweep();
  assert.deepEqual(await notes(), [DONE(1)], 'the draw may still queue its emails again');
  s.at('2027-01-16T01:00:00Z');
  await m.queue.sweep();
  assert.deepEqual(await notes(), []);
  // Deleted while the email was on its way: no note of the account stays.
  s.at('2027-01-16T04:00:00Z');
  await looked(m.budget);
  await news(m, 3, 3);
  const fetch = s.resend.fetch;
  const d = s.machine({ mail: { fetch: async (...a) => { const r = await fetch(...a); await deletionSteps({ s3: s.s3 }).mails('3'); return r; } } });
  await d.queue.run();
  assert.deepEqual([s.resend.taken.length, await notes(), await s.waiting()], [3, [], []]);
});

test('C704: two machines drop the same email in doubt at once: its note stays, and the draw queues it no second time', async () => {
  const s = site({ players: 1 });
  await s.ready;
  const b = s.machine();
  await looked(b.budget);
  // The other machine looks at the entry right after this one wrote the note.
  const a = s.machine({ s3: { ...s.s3, put: async (k, ...x) => { const r = await s.s3.put(k, ...x); if (k === DONE(1)) await b.queue.run(); return r; } } });
  await s.put(`mail/queue/1/news.${MONTH}.json`, { at: '2027-01-01T00:06:00Z', tried: '2027-01-01T00:10:00Z' });
  s.after(DAY);
  await a.queue.run();
  assert.ok(await s.get(DONE(1)));
  await news(a, 1, 1);
  assert.deepEqual([await s.waiting(), s.resend.taken.length], [[], 0]);
});

test('a member who leaves and joins again within two weeks is thanked again: a new start, not the same email', async () => {
  const s = site();
  await s.ready;
  const m = s.machine();
  s.members.push(memberOf('again@example.com'));
  await m.mails.welcome({ email: 'again@example.com', level: 'legend' });
  await m.queue.run();
  s.after(3 * DAY);
  await m.mails.welcome({ email: 'again@example.com', level: 'legend' });
  await m.queue.run();
  assert.deepEqual(counts(s.resend.taken), { 'again@example.com': 2 });
});

test('who gets the Christmas reminder: every account counted once, found = reminded + waiting + a member now + deleted; kept 10 minutes', async () => {
  const s = site({ players: 12, start: '2027-01-02T00:05:00Z' });
  await s.ready;
  const files = (id, modified) => ({ key: `saves/${id}/a.sav.gz`, modified });
  const saves = [1, 2, 3, 4, 5, 6, 8, 9].map((i) => files(i, '2026-12-28T00:00:00Z'));
  const s3 = { ...s.s3, list: async (p) => (p.startsWith('saves/') ? saves.filter((o) => o.key.startsWith(p)) : s.s3.list(p)) };
  await s.put('christmas/2026/had.json', { subs: ['7'] });
  const rec = (sub, x) => s.put(`christmas/2026/${sub}.json`, { sub, ...x });
  await rec('1', { reminded: 'x' }); await rec('2', { reminded: 'x' }); await rec('3', { tries: 1 }); await rec('4', { kept: 'Cloud Saves' }); await rec('5', { reminded: 'x', deleted: 'x' });
  s.plans[6] = { cloud: true }; s.plans[10] = { readFailed: true };
  await s.put('prizes/8.json', { sub: '8', month: '2026-12', deleteAfter: '2027-02-14T00:00:00Z' });
  const cloud = { ...s.cloud, plansOf: async (subs) => new Map(await Promise.all(subs.map(async (x) => [x, await s.cloud.planOfSub(x)]))) };
  const xmas = createChristmas({ s3, cloud, now: s.now });
  const v = await xmas.view();
  assert.deepEqual(v, { accounts: 13, reminded: 2, waiting: 1, kept: 1, deleted: 1, none: 3, before: 1, own: 1, prize: 1, missed: 1, ended: 0, unread: 1 });
  const { accounts, ...rest } = v;
  assert.equal(Object.values(rest).reduce((a, n) => a + n, 0), accounts);
  await rec('9', { reminded: 'x' });
  assert.equal((await xmas.view()).missed, 1);
  s.after(11 * 60000);
  assert.deepEqual([(await xmas.view()).missed, (await xmas.view()).reminded], [0, 3]);
  // C703: once the two days are over Christmas looks for nobody: files with no record are of Cloud Saves that ended since, the goodbye's.
  await s.s3.delete('christmas/2026/9.json');
  s.at('2027-01-20T00:00:00Z');
  const later = await xmas.view();
  assert.deepEqual([later.missed, later.ended], [0, 1]);
  for (const [id, x] of [['1', { told: 'x', deleteAfter: 'x' }], ['2', { seen: 'x' }], ['3', { deleteAfter: 'x', deleted: 'x' }]]) await s.put(`cloudend/${id}.json`, x);
  assert.deepEqual(await createCloudEnd({ s3: s.s3, cloud, now: s.now }).view(), { told: 1, waiting: 1, deleted: 1 });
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
