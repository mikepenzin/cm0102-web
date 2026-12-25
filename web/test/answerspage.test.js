// The page's side of the developer's answers (web/answers.js): an account change (sign-in, sign-out, another account)
// clears what the page showed at once, and an answer to an earlier request never shows after it (review of 8 December
// 2026: the previous account's answers stayed when the new account's request failed, and a request still in flight
// was used for the new account).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mountAnswers } from '../answers.js';

// Stand-ins: Help's section and list, Help's button (its dot), the Help dialog.
function page() {
  globalThis.document = { createElement: () => ({ className: '', textContent: '', setAttribute() {}, append() {} }) };
  const box = { hidden: true }, list = { items: [], replaceChildren(...xs) { this.items = xs; } };
  const dot = new Set(), helpOpen = { classList: { toggle: (c, on) => (on ? dot.add(c) : dot.delete(c)), remove: (c) => dot.delete(c) } };
  const help = { open: false, addEventListener() {} };
  return { box, list, helpOpen, help, dot };
}
// fetch: each GET /api/report/answers waits for the test to answer it (reply(i, answers) or fail(i)).
function server() {
  const calls = [];
  globalThis.fetch = (url, opts = {}) => new Promise((resolve, reject) => {
    if (opts.method === 'POST') { resolve({ ok: true, status: 204 }); return; }
    calls.push({ url, resolve, reject });
  });
  const answer = (text) => ({ key: `reports/2026-12-08/1-${text.length}.json`, text, at: '2026-12-08T10:00:00.000Z', seen: false });
  return {
    calls,
    reply: async (i, texts) => { calls[i].resolve({ ok: true, status: 200, json: async () => ({ answers: texts.map(answer) }) }); await tick(); },
    fail: async (i, status = 500) => { calls[i].resolve({ ok: false, status, json: async () => ({}) }); await tick(); },
    drop: async (i) => { calls[i].reject(new Error('no connection')); await tick(); },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 0));
// The list's texts: answers.js builds each item as [date, text]; the stand-in element keeps what append got.
const texts = (p) => p.list.items.map((li) => li.parts?.[1]?.textContent);

function mount(p, toasts = []) {
  globalThis.document = { createElement: () => { const el = { className: '', textContent: '', parts: [], setAttribute() {}, append(...xs) { el.parts.push(...xs); } }; return el; } };
  return mountAnswers({ box: p.box, list: p.list, helpOpen: p.helpOpen, help: p.help, toast: (t) => toasts.push(t), signedIn: () => true });   // an account
}

test('sign-out while the account\'s request is still on its way: its answers never show', async () => {
  const p = page(), s = server(), a = mount(p);
  a.refresh();                                              // account A, the reply delayed
  a.accountChanged();                                       // signed out meanwhile
  assert.equal(s.calls.length, 2, 'the guest asks again: the request in flight is not used for it');
  await s.reply(0, ['For account A']);                      // A's reply arrives late
  assert.deepEqual(texts(p), [], 'A\'s answer is not shown');
  assert.equal(p.box.hidden, true);
  assert.equal(p.dot.has('answer'), false, 'no dot for it');
  await s.reply(1, []);
  assert.deepEqual(texts(p), []);
});

test('sign-out, and the guest\'s request fails: nothing of the account stays', async () => {
  const p = page(), s = server(), a = mount(p);
  a.refresh();
  await s.reply(0, ['For account A']);
  assert.deepEqual(texts(p), ['For account A']);
  assert.equal(p.dot.has('answer'), true);
  a.accountChanged();                                       // signed out
  assert.deepEqual(texts(p), [], 'cleared at once');
  assert.equal(p.box.hidden, true);
  assert.equal(p.dot.has('answer'), false, 'the dot goes at once');
  await s.fail(1);
  assert.deepEqual(texts(p), [], 'still nothing after the failed request');
  assert.equal(p.dot.has('answer'), false);
});

test('account A, then account B whose request fails: A\'s answers do not show; B\'s own do when they come', async () => {
  const p = page(), s = server(), toasts = [], a = mount(p, toasts);
  a.refresh();
  await s.reply(0, ['For account A']);
  a.accountChanged();                                       // B signs in
  await s.drop(1);                                          // no connection
  assert.deepEqual(texts(p), [], 'A\'s answer is gone');
  assert.equal(p.box.hidden, true);
  a.accountChanged();                                       // B again (the account checked once more)
  await s.reply(2, ['For account B']);
  assert.deepEqual(texts(p), ['For account B']);
  assert.equal(toasts.length, 2, 'B hears of its own answer too');
});

test('the same account asked again while a request is on its way: one request (no account change)', async () => {
  const p = page(), s = server(), a = mount(p);
  a.refresh(); a.refresh();
  assert.equal(s.calls.length, 1);
  await s.reply(0, ['One']);
  assert.deepEqual(texts(p), ['One']);
  a.refresh();
  await s.fail(1);                                          // a failed refresh of the same account keeps what it showed
  assert.deepEqual(texts(p), ['One']);
});

// A guest who has not allowed the statistics has no id to ask with (who() gives no browser id), and no account: the
// page asks nothing (page-check: before an answer about the statistics, nothing goes to /api/stats or /api/report).
test('no account and no browser id (statistics not allowed): no request at all; one once there is an id', async () => {
  const p = page(), s = server();
  let anon = null, signedIn = false;
  globalThis.document = { createElement: () => { const el = { className: '', textContent: '', parts: [], setAttribute() {}, append(...xs) { el.parts.push(...xs); } }; return el; } };
  const a = mountAnswers({ box: p.box, list: p.list, helpOpen: p.helpOpen, help: p.help, who: () => (anon ? { anon } : {}), signedIn: () => signedIn });
  await a.refresh();
  assert.equal(s.calls.length, 0, 'nothing asked');
  assert.equal(p.box.hidden, true);
  anon = '11111111-2222-4333-8444-555555555555';      // the statistics allowed: the browser has its id
  a.refresh();
  assert.equal(s.calls.length, 1);
  assert.match(s.calls[0].url, /\?anon=11111111-/);
  await s.reply(0, []);
  anon = null; signedIn = true;                          // signed in, statistics off: the account's own answers
  a.accountChanged();
  assert.equal(s.calls.length, 2);
  assert.doesNotMatch(s.calls[1].url, /anon=/);
});

test('an answer with the support token is the team\'s: its head, the message, and no line that the developer read it', async () => {
  const p = page(), s = server(), toasts = [], lead = { hidden: false };
  globalThis.document = { createElement: () => { const el = { className: '', textContent: '', parts: [], setAttribute() {}, append(...xs) { el.parts.push(...xs); } }; return el; } };
  const a = mountAnswers({ ...p, lead, toast: (t) => toasts.push(t), signedIn: () => true });
  const row = (key, site) => ({ key, text: key, at: '2026-12-25T10:00:00.000Z', seen: false, ...(site ? { site } : {}) }), says = () => p.list.items.map((li) => li.parts.slice(1).map((x) => x.textContent));
  const reply = async (i, answers) => { s.calls[i].resolve({ ok: true, status: 200, json: async () => ({ answers }) }); await tick(); };
  a.refresh(); await reply(0, [row('one', true)]);
  assert.deepEqual(says(), [['Answer from the CM 01/02 Web team', 'one']]); assert.equal(lead.hidden, true);
  assert.deepEqual(toasts, ['Your report has an answer: open Help to read it.']);
  a.accountChanged(); await reply(1, [row('one', true), row('two', false)]);
  assert.deepEqual(says(), [['Answer from the CM 01/02 Web team', 'one'], ['two']]); assert.equal(lead.hidden, true);
  assert.equal(toasts[1], 'The developer answered your report: open Help to read it.');
  a.accountChanged(); await reply(2, [row('two', false)]);
  assert.deepEqual(says(), [['two']]); assert.equal(lead.hidden, false);
});
