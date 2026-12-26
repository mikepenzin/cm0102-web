// The page's fixed words in Chrome's crash report (crashword.js) and what the server keeps of them (stats.mjs crash). Made-up reports only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRASH_WORDS, crashWordText, crashWordsIn, createCrashWord, wordOfPhase, wordOfStart, wordOfStep } from '../crashword.js';
import { PHASES } from '../breadcrumb.js';
import { createStats } from '../stats.mjs';

const tick = () => new Promise((r) => setTimeout(r, 0));
const chrome = ({ fail = false } = {}) => { const words = {}, all = []; let there = false;
  return { words, all, initialize: async (n) => { assert.ok(n >= 128); if (fail) throw new Error('no'); there = true; }, set(k, v) { if (!there) throw new Error('not yet'); words[k] = v; all.push(v); } }; };

test('the words follow the page; a job beside it goes first, and the end of one leaves the other\'s', async () => {
  const api = chrome(), w = createCrashWord({ api, again: true });
  w.say('files');                                    // before Chrome has made room: the last one is told then
  await tick();
  assert.deepEqual(api.words, { doing: 'files', load: 'again' });
  w.say('game'); assert.equal(api.words.doing, 'game');
  let endA, endB;
  w.during('read', new Promise((r) => { endA = r; })); w.during('read', new Promise((_, no) => { endB = no; })).catch(() => {});
  assert.equal(api.words.doing, 'read');
  endA(); await tick(); assert.equal(api.words.doing, 'read', 'the second read still runs');
  w.phase('save'); assert.equal(api.words.doing, 'read');
  endB(new Error('x')); await tick(); assert.equal(api.words.doing, 'save');
  w.phase(null); assert.equal(api.words.doing, 'game');
  const waits = [], later = createCrashWord({ api, after: (fn, ms) => waits.push([fn, ms]) }); await tick();
  assert.equal(await later.during('read', Promise.resolve(7), 3000), 7); await tick();
  assert.equal(api.words.doing, 'read'); assert.equal(waits[0][1], 3000); waits[0][0](); assert.equal(api.words.doing, 'open');
});

test('an upload beside the game gives way to what the game does; a stored save being read does not (review C580)', async () => {
  const api = chrome(), w = createCrashWord({ api }); await tick();
  let sent; const upload = w.during('cloud', new Promise((r) => { sent = r; }));
  assert.equal(api.words.doing, 'cloud', 'no game yet');
  w.say('game'); assert.equal(api.words.doing, 'cloud', 'in the game');
  w.phase('load'); assert.equal(api.words.doing, 'load'); w.phase('save'); assert.equal(api.words.doing, 'save'); w.phase(null); assert.equal(api.words.doing, 'cloud');
  for (const word of ['new', 'load', 'hub', 'files', 'engine', 'stored']) { w.say(word); assert.equal(api.words.doing, word); }
  let read; w.during('read', new Promise((r) => { read = r; })); assert.equal(api.words.doing, 'read');
  const second = w.during('cloud', Promise.resolve()); assert.equal(api.words.doing, 'read', 'a sync that began after the read');
  await second; read(); await tick();
  w.say('box'); assert.equal(api.words.doing, 'box');
  w.say('game'); sent(); await upload; await tick(); assert.equal(api.words.doing, 'game');
});

test('a browser without it, or one that refuses: nothing happens', async () => {
  for (const api of [undefined, null, {}, { initialize: () => { throw new Error('no'); }, set() {} }, chrome({ fail: true })]) {
    const w = createCrashWord({ api }); w.say('game'); w.phase('save'); assert.equal(await w.during('read', Promise.resolve(1)), 1); await tick();
    assert.deepEqual(api?.words ?? {}, {});
  }
});

test('only words of the list leave the page: never a step\'s own text', async () => {
  const api = chrome(), w = createCrashWord({ api }); await tick();
  for (const s of ['downloading the game files', 'reading the game files', 'starting the engine', 'Loading game data', 'Processing, Please Wait', 'Initialising Leagues', 'in the game', 'sending saves to the cloud', 'in the editor on its own',
    'getting My Name.sav from the cloud', 'getting a\nb.sav from the cloud', 'getting x from the cloud.sav from the cloud', 'Saturday 5th May 2004', 'adding leagues: My set']) { const word = wordOfStep(s); if (word) assert.ok(CRASH_WORDS[word], s); w.say(word); }
  assert.equal(wordOfStep('getting My Name.sav from the cloud'), 'cloud'); assert.equal(wordOfStep('Saturday 5th May 2004'), null);
  w.say('My Name.sav'); w.phase('My Name.sav'); w.say('constructor');
  assert.ok(api.all.every((v) => Object.hasOwn(CRASH_WORDS, v) || v === 'first'), api.all.join());
  for (const p of PHASES) assert.ok(wordOfPhase(p) === null || CRASH_WORDS[wordOfPhase(p)]);
  assert.equal(wordOfStart('vault open'), 'stored'); assert.equal(wordOfStart('files install'), null);
});

test('the server keeps the words of its list and drops everything else', async () => {
  let t = Date.parse('2026-12-26T10:00:00Z');
  const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
  const s = createStats({ now: () => t, log: () => {} }), crash = (crash_report_api) => s.crash([{ type: 'crash', url: 'https://cm0102.app/', user_agent: UA, age: 0, body: { reason: 'oom', visibility_state: 'visible', crash_report_api } }], null, `${t += 60e3}`);
  await crash({ doing: 'load', load: 'again', visit: 'an-id', name: 'My Name.sav' });
  assert.equal(s.data.crashes[0].doing, 'load'); assert.equal(s.data.crashes[0].load, 'again');
  for (const bad of [{ doing: 'My Name.sav', load: 'x' }, { doing: 'constructor' }, { doing: ['load'] }, 'load', null, [], { doing: { load: 1 } }]) { await crash(bad); assert.ok(!('doing' in s.data.crashes[0]) && !('load' in s.data.crashes[0]), JSON.stringify(bad)); }
  assert.ok(!/My Name|an-id/.test(JSON.stringify(s.data)));
  assert.deepEqual(crashWordsIn(undefined), {});
  // Beside the stop it is matched with, and in the counts.
  await s.report({ anon: '11111111-2222-4333-8444-555555555555', message: 'sudden stop: the last visit stopped while in the game', where: 'sudden stop', log: ['page: the last visit was last alive 7 min ago, 3 min after it began loading; its last log lines:'] }, null, UA);
  const sum = await s.summary(), row = sum.crashes.find((c) => c.reason === 'oom');
  assert.deepEqual(row.words, [{ text: 'opening a saved game, the page had been loaded again in the same tab', n: 1 }]);
  assert.equal(row.n, 8);
  assert.equal(sum.reports[0].chromeWord, 'opening a saved game, the page had been loaded again in the same tab');
  assert.equal(crashWordText({}), ''); assert.equal(crashWordText({ load: 'first' }), '');
});
