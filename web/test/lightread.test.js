// The year ledger's look at a save (yearbook.js): a piece at a time in a worker (savepieces.js light), and the same managers,
// seasons and marks as career.js gives from the save's parts read whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSeasons } from '../career.js';
import { createYearLedger, LEDGER_KEY, openLight } from '../yearbook.js';
import { readerOf, SaveReader, serve } from '../savepieces.js';
import { brazil, builtSave, careerSave, halves } from './career-fake.mjs';
import { memFS } from './memfs.mjs';

const blobOf = (b) => new Blob([b]);
const all = (c) => c.managers().map((m) => {
  const seasons = c.seasons(m.id), first = seasons.at(-1);
  return { ...m, seasons, mark: c.mark(m.id), older: c.older(m.id), row: first && !first.running ? c.leagueRowOf(first) : null };
});
const tom = (list) => list.find((m) => m.name === 'Tom Hartley');
async function same(bytes, label) {
  const old = all(await openSeasons(blobOf(bytes), { marks: true }));
  assert.deepEqual(all(await openLight(blobOf(bytes))), old, label);
  return old;
}
const [YORK, LEEDS, DERBY] = [0, 2, 5], HOME = 40;
const TOOK = [2001, 200, LEEDS, true];
const table = (y, places) => [LEEDS, YORK, DERBY].map((club, i) => [y, HOME, club, places[i], 4, 4 - places[i], 0, places[i], 9, 4, 3 * (4 - places[i])]);
// Croatia writes no finish of most seasons, Poland one of the autumn's group (review C266).
const nation = (name, finishes, more = {}) => ({ clubs: [['York', 1], 'Italy', ['Leeds', 1], 'Bury', 'Hull', ['Derby', 1]], nations: ['England', name], comps: [[HOME, 'League', 1]], date: [2003, 200],
  managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, jobs: [TOOK], finishes }, { first: 'Free', second: 'Man', club: -1, finishes: [[2002, 130, YORK, HOME, 2]] }, { first: 'New', second: 'Man', club: 3, finishes: [] }],
  tables: [...table(2001, [2, 1, 3]), ...table(2002, [1, 2, 3])], ...more });

test('the ledger\'s look gives what career.js gives: whole seasons, two clubs, no club, no finish', async () => {
  const list = await same(await builtSave(nation('Norway', [[2002, 130, LEEDS, HOME, 2], [2002, 300, LEEDS, HOME, 1], [2003, 125, YORK, HOME, 2]])), 'a plain save');
  assert.ok(tom(list).mark && list.find((m) => m.name === 'New Man').seasons[0].running && list.find((m) => m.name === 'Free Man').seasons.length === 1);
  await same(await careerSave(), 'the review\'s own stand-in');
  await same(await builtSave(nation('Norway', [[2002, 130, LEEDS, HOME, 2]], { date: [2002, 100], tables: [], without: ['club league history.tmp'] })), 'the first winter: no tables yet');
});

test('the ledger\'s look: seasons without a written finish, both halves, and Brazil\'s two leagues', async () => {
  const croatia = await same(await builtSave(nation('Croatia', [])), 'Croatia');
  assert.ok(tom(croatia).seasons.filter((s) => s.unwritten).length === 2);
  const poland = await same(await builtSave(nation('Poland', [[2001, 330, LEEDS, HOME, 1], [2002, 330, LEEDS, HOME, 3]])), 'Poland');
  assert.ok(tom(poland).seasons.some((s) => s.autumn) && tom(poland).older);
  await same(await builtSave(nation('Poland', [[2002, 330, LEEDS, HOME, 3]], { date: [2003, 20] })), 'Poland, a winter');
  const two = await same(await builtSave(halves({ pos: [3, 1, 2, 4], titles: [[2002, 0, 3], [2002, 2, 0]] })), 'two halves');
  assert.deepEqual(two.find((m) => m.seasons.length > 2).seasons.filter((s) => !s.running).map((s) => s.half), [2, 1, 2, 1]);
  await same(await builtSave(halves({ pos: [3, 1, 2], only: [1, 2] })), 'came in January');
  await same(await builtSave(halves({ pos: [2] })), 'the first December');
  for (const more of [{}, { date: [2003, 60] }, { date: [2003, 330] }]) {
    const b = await same(await builtSave(brazil([[1, 2], [2, 1], [3, 0]], more)), 'Brazil');
    assert.ok(tom(b).seasons.some((s) => s.spring) && tom(b).seasons.some((s) => s.was) && tom(b).older);
  }
});

test('the ledger\'s look: a running season has the same name, by the country where no finish tells it', async () => {
  for (const [name, called] of [['Sweden', '2002'], ['Norway', '2002'], ['Scotland', '2001/02']]) {
    const list = await same(await builtSave(nation(name, [], { date: [2002, 100], tables: [] })), name);
    assert.deepEqual(tom(list).seasons.map((s) => [s.running, s.called]), [[true, called]], name);
  }
});

test('the ledger\'s look: what is no career is refused as before; a reader that breaks off says so, and that is no word on the save', async () => {
  for (const bytes of [await careerSave({ withCareer: false }), new Uint8Array(500)]) {
    const [a, b] = await Promise.all([openSeasons, openLight].map((f) => f(blobOf(bytes)).then(() => null, (e) => e)));
    assert.ok(a && b && !b.broke);
    assert.equal(b.key, a.key);
  }
  const bytes = await careerSave(), dead = () => { const w = { postMessage: () => setImmediate(() => { w.onmessage({ data: { n: 0 } }); w.onerror(); }), terminate() {} }; return w; };
  await assert.rejects(openLight(blobOf(bytes), { makeWorker: dead }), (e) => e.broke === true);
  let ended = false;
  await assert.rejects(openLight(blobOf(bytes), { makeWorker: () => ({ postMessage() {}, terminate() { ended = true; } }), limit: 20 }), (e) => e.broke === true);
  assert.ok(ended, 'no answer: its worker is ended');
});

test('the year ledger keeps the same from it as from a whole read; a reader that broke off is asked again at the next look', async () => {
  const saves = { 'a.sav': await careerSave(), 'b.sav': await builtSave(brazil([[1, 2], [2, 1]])), 'no.sav': 'no save' }, kept = [];
  const ledger = (more) => {
    const FS = memFS(), storage = { data: new Map(), getItem(k) { return this.data.get(k) ?? null; }, setItem(k, v) { this.data.set(k, v); } };
    for (const name of Object.keys(saves)) { FS.writeFile(`/user/${name}`, 'x'); FS.utime(`/user/${name}`, 0, 1000); }
    const l = createYearLedger({ FS, dir: '/user', storage, now: () => Date.parse('2026-12-23T12:00:00Z'), readBlob: async (fs, path) => new Blob([saves[path.slice(6)]]), ...more });
    return { l, of: () => JSON.parse(storage.getItem(LEDGER_KEY)) };
  };
  for (const more of [{ openLight: (b) => openSeasons(b, { marks: true }) }, {}]) { const { l, of } = ledger(more); await l.refresh(); kept.push(of()); }
  assert.deepEqual(kept[1], kept[0]);
  assert.ok(Object.keys(kept[1].ledger.careers).length >= 2 && kept[1].looked['no.sav'], 'both careers, and the file that is no save is not read again');
  let asked = 0;
  const { l, of } = ledger({ openLight: async () => { asked++; throw Object.assign(new Error('the reader broke off'), { broke: true }); } });
  await l.refresh(); await l.refresh();
  assert.deepEqual([asked, of().looked, of().marks.saves], [6, {}, false]);
});

// The worker's files are fetched when a look begins: after a rollback, or in a tab that stayed open, they can be of another version.
test('C287: a worker of another version is no word on the save: it is asked again at the next look', async () => {
  const bytes = await careerSave(), worker = (answer) => () => { const w = { postMessage: ({ n, call }) => setImmediate(() => w.onmessage({ data: { n, ...answer(call) } })), terminate() {} }; return w; };
  const light = await (await SaveReader.open(blobOf(bytes))).light();
  const others = { 'one that answers with look()': () => ({ value: { g: 1, places: [] } }), 'nothing': () => ({ value: undefined }) };
  for (const k of ['kinds', 'years', 'tables', 'lands', 'clubs', 'comps', 'managers']) others[`one without ${k}`] = () => ({ value: { ...light, [k]: undefined } });
  for (const [label, answer] of Object.entries(others)) await assert.rejects(openLight(blobOf(bytes), { makeWorker: worker(answer) }), (e) => e.broke === true, label);
  assert.equal((await openLight(blobOf(bytes), { makeWorker: worker(() => ({ value: light })) })).managers().length, light.managers.length);

  const FS = memFS(), kept = new Map(); FS.writeFile('/user/a.sav', 'x'); FS.utime('/user/a.sav', 0, 1000);
  let makeWorker = worker(others['one that answers with look()']);
  const l = createYearLedger({ FS, dir: '/user', storage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, now: () => Date.parse('2026-12-23T12:00:00Z'), readBlob: async () => blobOf(bytes), openLight: (b) => openLight(b, { makeWorker }) });
  await l.refresh();
  assert.deepEqual(JSON.parse(kept.get(LEDGER_KEY) ?? '{"looked":{}}').looked, {});
  makeWorker = () => null;
  await l.refresh();
  const { looked, ledger } = JSON.parse(kept.get(LEDGER_KEY));
  assert.ok(looked['a.sav'] && Object.keys(ledger.careers).length);
});

test('C287: the worker gives no other answer for a call that it does not know', async () => {
  const bytes = await careerSave(), port = {}, makeWorker = (rename) => () => { const w = { postMessage: (m) => port.onmessage({ data: { ...m, call: rename(m.call) } }), terminate() {} }; port.postMessage = (data) => w.onmessage({ data }); return w; };
  serve(port);
  assert.ok((await openLight(blobOf(bytes), { makeWorker: makeWorker((c) => c) })).managers().length);
  for (const call of ['later', 'managers', 'constructor']) {
    const r = readerOf(blobOf(bytes), { makeWorker: makeWorker(() => call) });
    await assert.rejects(r.light(), (e) => e.broke === true && !e.key, call);
    r.end();
  }
});
