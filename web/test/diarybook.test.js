// Tests of the Career diary on the page (diarybook.js, diarystore.js, lookqueue.js): looks at made-up saves, keeping,
// notes and drafts, removing, the players' read, and the account's copy against a stand-in of its server
// (careers.test.js has the real one). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDiary, LOOK_AFTER_MS } from '../diarybook.js';
import { createDiaryStore, eraseDiary, eraseLeft } from '../diarystore.js';
import { createLookQueue } from '../lookqueue.js';
import { createYearLedger } from '../yearbook.js';
import { careerView, cleanCareer, isRemoved, keyOf, MAX_CAREERS, sameFacts, setNote } from '../diary.js';
import { careerOf, FA, look as placeOf, people, results, season } from './diary-fake.mjs';
import { fakeIdb } from './idb-fake.mjs';
import { memFS } from './memfs.mjs';

const DIR = '/user', T0 = Date.parse('2026-12-22T12:00:00Z');
const keyFor = (s) => keyOf(s.y, s.mark);
const three = [season(2001), season(2002, { seed: 1, res: results(21, { won: [FA] }) }), season(2003, { seed: 2 })];
const tick = () => new Promise((r) => { setImmediate(r); });
const settle = async (n = 60) => { for (let i = 0; i < n; i++) await tick(); };

// The account's server as careers.mjs answers it, shared by the devices of a test. on: the switch; since: the account's.
function server({ on = true, since = '2026-12-01T08:00:00.000Z', id = 'acc' } = {}) {
  const kept = new Map(), log = [];
  let n = 0;
  const s = { on, since, id, kept, log, fail: null, status: null, before: null, full: null,
    async fetch(path, { method = 'GET', headers = {}, body } = {}) {
      const who = headers['x-cm-account'], cid = path.split('/')[3];
      log.push(`${method} ${path}`);
      if (s.fail) throw new Error(s.fail);
      await s.before?.(method, cid);
      const answer = (status, o) => new Response(JSON.stringify(o), { status });
      if (s.status) return answer(s.status, {});
      if (!s.on) return answer(404, { off: true });
      if (method === 'GET' && !cid) return answer(200, { account: s.id, since: s.since, careers: [...kept].map(([k, v]) => ({ id: k, etag: v.etag, size: v.text.length })) });
      const there = kept.get(cid);
      if (method === 'GET') return there ? answer(200, { account: s.id, etag: there.etag, career: JSON.parse(there.text) }) : answer(404, {});
      if (who !== s.id) return answer(403, {});
      if (s.full) return answer(413, { why: s.full });
      const base = headers['x-base-etag'];
      if (base === 'none' ? there : there?.etag !== base) return answer(409, { error: 'changed' });
      kept.set(cid, { text: body, etag: `"${++n}"` });
      return answer(200, { etag: `"${n}"` });
    },
    put: (rec) => kept.set(rec.id, { text: JSON.stringify(rec), etag: `"${++n}"` }),
    get: (cid) => { const x = kept.get(cid); return x && JSON.parse(x.text); },
    puts: () => log.filter((l) => l.startsWith('PUT')).length };
  return s;
}

// A browser: its saves (a save is what the reader would find in it), its store, its diary.
function device({ idb = fakeIdb(), cloud = null, phone = false, memoryOnly = new Set(), queue = createLookQueue(), ...more } = {}) {
  const FS = memFS(), games = new Map(), timers = new Map(), watches = new Set(), logs = [], reads = [];
  const d = { FS, games, idb, timers, logs, reads, saving: false, now: T0, running: true, open: 0, most: 0, hold: null, queue };
  let tickNo = 0;
  d.put = (name, seasons, { place = 0, who = 'Tom Hartley', g = 2010200, ppl = {}, error = null } = {}) => {
    games.set(name, { g, error, ppl, places: [{ ...placeOf(seasons, { place, name: who }), g }] });
    FS.writeFile(`${DIR}/${name}`, name + ' '.repeat(++tickNo)); FS.utime(`${DIR}/${name}`, 0, T0 + tickNo * 60000);
  };
  d.openReader = (name) => {
    const game = games.get(name);
    let stop = null;
    const ended = new Promise((_, no) => { stop = () => no(Object.assign(new Error('stopped'), { stopped: true })); });
    ended.catch(() => {});
    d.open++; d.most = Math.max(d.most, d.open);
    const go = (call, fn) => { reads.push({ name, ...call }); return Promise.race([ended, (async () => { await d.hold?.(); await tick(); if (game.error) throw game.error; return fn(); })()]); };
    const bare = (s, keep) => (keep ? s : { ...s, res: undefined, rk: undefined });
    let over = false;
    return {
      look: ({ results: r, known }) => go({ call: 'look', results: r, known }, () => ({ g: game.g, odd: [], places: game.places.map((p) => ({ ...p, seasons: p.seasons.map((s) => bare(s, r)) })) })),
      read: (ids, { results: r }) => go({ call: 'read', results: r, keys: ids.map((x) => x.key) }, () => ({ g: game.g, odd: [],
        places: game.places.map((p) => ({ ...p, seasons: p.seasons.map((s) => bare(s, r && ids.some((x) => x.key === keyFor(s)))) })),
        people: ids.filter((x) => game.ppl[x.key]).map((x) => ({ ...x, ppl: game.ppl[x.key] })) })),
      end() { if (!over) { over = true; d.open--; } stop(); },
    };
  };
  d.store = createDiaryStore({ idb, log: (t) => logs.push(t) });
  d.diary = createDiary({ FS, dir: DIR, log: (t) => logs.push(t), saving: () => d.saving, phone: () => phone, running: () => d.running, now: () => d.now,
    wait: async (ms) => { d.now += ms; await tick(); if (d.savingFor) { d.savingFor--; if (!d.savingFor) d.saving = false; } }, queue, store: d.store, fetch: cloud?.fetch, openReader: d.openReader,
    setTimer: (fn, ms) => { const id = {}; timers.set(id, { fn, ms }); return id; }, clearTimer: (id) => timers.delete(id),
    every: (fn) => { const w = setInterval(fn, 1); watches.add(w); return w; }, stopEvery: (w) => { clearInterval(w); watches.delete(w); },
    storedBlob: async (fs, path) => (memoryOnly.has(path.slice(DIR.length + 1)) ? null : path.slice(DIR.length + 1)), readBlob: async (fs, path) => path.slice(DIR.length + 1), ...more });
  // The timers of so many ms, now.
  d.fire = async (ms) => { for (const [id, t] of [...timers]) if (t.ms === ms) { timers.delete(id); t.fn(); } await settle(); await d.diary.idle; };
  d.start = async (id = null, opts = {}) => { await d.diary.setAccount(id, opts); return d; };
  return d;
}
const cloudOn = (s) => ({ cloud: true, since: s.since });
const names = (d) => d.diary.list().map((c) => c.name);
const only = (d) => d.diary.list()[0];

test('a look: a career from a save, kept in the browser, and there again at the next visit without its save', async () => {
  const d = await device().start();
  d.put('hartley.sav', three);
  await d.diary.refresh();
  const c = d.diary.career(only(d).id);
  assert.deepEqual([c.name, c.totals.seasons, c.save, c.seasons.map((s) => s.year)], ['Tom Hartley', 3, 'hartley.sav', [2003, 2002, 2001]]);
  assert.deepEqual(c.seasons[0].review, { save: 'hartley.sav', place: 0, year: 2003, club: c.seasons[0].club.id, half: null, comp: c.seasons[0].comp.id });
  assert.equal(d.diary.status().cloud, 'off');
  const again = await device({ idb: d.idb }).start();
  assert.equal(again.diary.career(only(again).id).totals.cups, 1);
  await again.diary.refresh();                                  // no save here: the career stays
  assert.deepEqual([only(again).save, again.diary.career(only(again).id).seasons[0].review], [null, null]);
  assert.ok(!d.logs.join().includes('Hartley') && !d.logs.join().includes('hartley.sav'), 'no names in the log');
});

test('a look reads a save only once it changed; nothing before the account is known or while the diary is locked', async () => {
  const d = device();
  d.put('a.sav', three.slice(0, 2));
  d.diary.soon();
  [...d.timers.values()][0].fn();
  await settle();
  assert.equal(d.reads.length, 0, 'whose it is is not known yet');
  await d.start();
  await d.diary.refresh(); await d.diary.refresh();
  assert.equal(d.reads.length, 1);
  assert.deepEqual(Object.values(d.reads[0].known), []);
  d.put('a.sav', three);
  await d.diary.refresh();
  assert.deepEqual([d.reads.length, Object.values(d.reads[1].known)], [2, [2, 2]], 'the reader is told what is kept');
  const locked = await device({ allowed: () => false, cloud: server() }).start('acc', { cloud: true, since: 'x' });
  locked.put('a.sav', three);
  await locked.diary.refresh();
  assert.deepEqual([locked.reads.length, locked.idb.raw('looked')?.size ?? 0, locked.diary.list().length], [0, 0, 0]);
});

test('C229: a save of the game ends a look at once; it comes again later and loses nothing', async () => {
  const d = await device().start();
  d.put('a.sav', three);
  d.hold = async () => { d.saving = true; await new Promise((r) => { setTimeout(r, 30); }); };
  await d.diary.refresh();
  assert.deepEqual([d.diary.list().length, d.open], [0, 0]);
  assert.ok([...d.timers.values()].some((t) => t.ms === LOOK_AFTER_MS), 'a look later');
  d.hold = null; d.savingFor = 3;                              // still saving when the look comes: it waits
  await d.fire(LOOK_AFTER_MS);
  assert.deepEqual(names(d), ['Tom Hartley']);
});

test('C229: an iPhone reads no save that is only in memory, and by itself no matches; a computer does both', async () => {
  const memoryOnly = new Set(['a.sav']);
  const d = await device({ phone: true, memoryOnly }).start();
  d.put('a.sav', three);
  await d.diary.refresh();
  assert.equal(d.reads.length, 0);
  memoryOnly.clear();
  await d.diary.refresh();
  assert.equal(d.reads[0].results, false);
  const c = d.diary.career(only(d).id);
  assert.deepEqual([c.totals.seasons, c.totals.known, c.seasons[0].results], [3, 0, { unread: true }]);
  assert.equal(d.diary.mustAsk(), true);
  d.running = false;
  assert.equal(d.diary.mustAsk(), false);
  await d.diary.readPeople(c.id);
  assert.equal(d.diary.career(c.id).totals.cups, 1, 'the button reads the matches with the players');
  const pc = await device({ memoryOnly: new Set(['a.sav']) }).start();
  pc.put('a.sav', three);
  await pc.diary.refresh();
  assert.equal(pc.reads[0].results, true);
  assert.equal(pc.diary.mustAsk(), false);
});

test('C229: never two looks at once, the year ledger\'s among them', async () => {
  const queue = createLookQueue(), d = await device({ queue }).start();
  let light = 0;
  d.put('a.sav', three); d.put('b.sav', [season(2001, { seed: 7 })], { who: 'Someone Else' });
  const enter = async () => { d.open++; d.most = Math.max(d.most, d.open); await settle(5); d.open--; light++; };
  const ledger = createYearLedger({ FS: d.FS, dir: DIR, now: () => T0, readBlob: async () => 'x', openLight: async () => { await enter(); throw new Error('no career'); }, queue });
  d.hold = () => settle(5);
  await Promise.all([d.diary.refresh(), ledger.refresh(), d.diary.refresh()]);
  assert.deepEqual([d.most, light, d.reads.length], [1, 2, 2]);
});

test('a save that cannot be read is said, and read again only when that can help', async () => {
  const d = await device().start();
  d.put('odd.sav', three, { error: Object.assign(new Error('a member ends early'), { key: 'a member ends early: {got} of {size} bytes', vars: {} }) });
  d.put('busy.sav', three, { error: new Error('NotReadableError') });
  await d.diary.refresh();
  assert.deepEqual(d.diary.status().errors.map((e) => [e.save, e.why]).sort(), [['busy.sav', 'unreadable'], ['odd.sav', 'unreadable']]);
  await d.diary.refresh();
  assert.deepEqual(d.reads.map((r) => r.name).sort(), ['busy.sav', 'busy.sav', 'odd.sav']);
});

test('no IndexedDB: the diary works for the visit and says that it is not kept', async () => {
  const d = await device({ idb: fakeIdb({ fails: true }) }).start();
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), key = keyFor(three[0]);
  await d.diary.setNote(id, key, 'words');
  assert.equal(d.diary.career(id).seasons[2].note.text, 'words');
  assert.equal(d.diary.status().kept, false);
});

test('C267: players read in May are asked for again once a later save is here', async () => {
  const s = season(2001, { gf: 20 }), of = (g, done) => ({ g, ppl: { [keyFor(s)]: people([[1, 'Mats Ekberg', 30, 5, 210, 1]], { g, done }) } });
  const d = await device().start();
  d.put('a.sav', [s], of(2002139));
  await d.diary.refresh();
  await d.diary.readPeople(only(d).id);
  assert.equal(only(d).needsPeople, false, 'nothing newer to read');
  d.put('b.sav', [s], of(2002150));
  await d.diary.refresh();
  assert.equal(only(d).needsPeople, false, 'C271: before the summer there is nothing new');
  d.put('b.sav', [s], of(2002200, 1));
  await d.diary.refresh();
  assert.equal(only(d).needsPeople, true);
  await d.diary.readPeople(only(d).id);
  assert.equal(only(d).needsPeople, false);
});

test('the players: ten seasons at a time, newest first, each part kept; Stop and a save of the game lose nothing', async () => {
  const list = Array.from({ length: 23 }, (_, i) => season(2001 + i, { seed: i, gf: 20 })), ppl = Object.fromEntries(list.map((s) => [keyFor(s), people([[1, 'Mats Ekberg', 30, 19, 210, 1]])]));
  const d = await device().start();
  d.put('a.sav', list, { ppl });
  await d.diary.refresh();
  const { id } = only(d), parts = () => d.reads.filter((r) => r.call === 'read').map((r) => r.keys.length);
  assert.equal(only(d).needsPeople, true);
  const stop = new AbortController(), seen = [];
  const r = await d.diary.readPeople(id, null, { onProgress: (x) => { seen.push(x); if (x > 0.4) stop.abort(); }, signal: stop.signal });
  assert.deepEqual([r, parts()], [{ read: 10, stopped: true }, [10]]);
  assert.ok(d.reads.find((x) => x.call === 'read').keys[0].startsWith('2023.'), 'the newest first');
  let once = true;
  d.hold = async () => { if (once) { once = false; d.saving = true; d.savingFor = 2; await new Promise((x) => { setTimeout(x, 30); }); } };
  assert.deepEqual(await d.diary.readPeople(id), { read: 13, stopped: false });
  assert.deepEqual(parts(), [10, 10, 10, 3], 'the part the save ended was read again');
  const c = d.diary.career(id);
  assert.deepEqual([c.best, c.needsPeople, d.diary.status().reading], [{ name: 'Mats Ekberg', goals: 437 }, false, null]);
  await d.diary.readPeople(id);
  assert.equal(parts().length, 4, 'nothing left: nothing read');
});

test('the players come from the save of the version shown; a save that holds another career now is not mixed in', async () => {
  const branch = [three[0], season(2002, { seed: 8 })], ppl = (n) => Object.fromEntries([...three, ...branch].map((s) => [keyFor(s), people([[1, n, 30, 59, 210, 1]])]));
  const d = await device().start();
  d.put('old.sav', branch, { ppl: ppl('Of the branch') });
  d.put('new.sav', three, { ppl: ppl('Of the long one') });
  await d.diary.refresh();
  const { id } = only(d), c = d.diary.career(id);
  assert.deepEqual([d.diary.list().length, c.versions.map((v) => [v.seasons, v.save, v.shown])], [1, [[3, 'new.sav', true], [2, 'old.sav', false]]]);
  await d.diary.readPeople(id, c.versions[1].tip);
  assert.equal(d.diary.career(id, c.versions[1].tip).seasons[0].topScorer.value.name, 'Of the branch');
  await d.diary.choose(id, c.versions[1].tip);
  assert.equal(d.diary.career(id).tip, c.versions[1].tip);
  // Another game saved under the same name, not looked at yet.
  d.put('new.sav', [season(2001, { seed: 99 })], { who: 'Another', ppl: {} });
  await d.diary.readPeople(id, c.versions[0].tip);
  assert.deepEqual(d.diary.list().map((x) => [x.name, x.totals.seasons]).sort(), [['Another', 1], ['Tom Hartley', 2]]);
});

test('the players: what is read is checked to be this career, whatever the save\'s size and time say', async () => {
  const d = await device().start();
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), before = structuredClone(d.idb.raw('careers').get(`guest/${id}`).rec);
  d.games.get('a.sav').places = [placeOf([season(2001, { seed: 50 }), season(2002, { seed: 51 })], { name: 'Another' })];
  await d.diary.readPeople(id);
  assert.deepEqual(d.idb.raw('careers').get(`guest/${id}`).rec, before);
});

test('a note is kept with its draft gone in one write; when it cannot be written the draft stays', async () => {
  const d = await device().start();
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), key = keyFor(three[1]), s = () => d.diary.career(id).seasons[1];
  for (const t of ['T', 'Th', 'The fi', 'The final']) d.diary.setDraft(id, key, t);
  assert.deepEqual(s().draft, { t: 'The final', stale: false });
  await settle();
  assert.equal([...d.idb.raw('drafts').values()][0].t, 'The final', 'kept without a pause in typing');
  assert.ok(![...d.idb.raw('careers').values()].some((e) => JSON.stringify(e).includes('The final')), 'never in the career');
  const back = await device({ idb: d.idb }).start();
  assert.deepEqual(back.diary.career(id).seasons[1].draft, { t: 'The final', stale: false });
  d.idb.faults.puts = 1;
  await assert.rejects(d.diary.setNote(id, key, 'The final'), (e) => e.why === 'noRoom');
  assert.deepEqual([s().note, s().draft.t], [null, 'The final']);
  await d.diary.setNote(id, key, 'The final');
  await settle();
  assert.deepEqual([s().note.text, s().draft, d.idb.raw('drafts').size], ['The final', null, 0]);
  // The same as the note, or nothing: no draft. Discarded: gone.
  d.diary.setDraft(id, key, 'The final!'); d.diary.setDraft(id, key, 'The final');
  await settle();
  assert.deepEqual([s().draft, d.idb.raw('drafts').size], [null, 0]);
  d.diary.setDraft(id, key, 'other'); d.diary.setDraft(id, key, null);
  await settle();
  assert.deepEqual([s().draft, d.idb.raw('drafts').size], [null, 0]);
  await assert.rejects(d.diary.setNote(id, '1999.00000000', 'x'), (e) => e.why === 'gone');
});

test('C233: a note during a look, and in another tab at the same moment: both are kept', async () => {
  const d = await device().start();
  d.put('a.sav', three.slice(0, 2));
  await d.diary.refresh();
  const { id } = only(d), tab = await device({ idb: d.idb }).start();
  d.put('a.sav', three);
  d.hold = async () => { await d.diary.setNote(id, keyFor(three[0]), 'mine'); };
  await Promise.all([d.diary.refresh(), tab.diary.setNote(id, keyFor(three[1]), 'of the other tab')]);
  const c = (await device({ idb: d.idb }).start()).diary.career(id);
  assert.deepEqual(c.seasons.map((s) => s.note?.text ?? null), [null, 'of the other tab', 'mine']);
});

test('the account\'s copy: two devices end the same, and an unchanged one sends nothing', async () => {
  const s = server(), a = await device({ cloud: s }).start('acc', cloudOn(s)), b = await device({ cloud: s }).start('acc', cloudOn(s));
  a.put('a.sav', three);
  await a.diary.refresh();
  assert.deepEqual([s.puts(), a.diary.status().cloud], [1, 'on']);
  await b.diary.sync();
  const { id } = only(b), key = keyFor(three[0]);
  assert.equal(only(b).totals.seasons, 3);
  // C233: the same facts on both sides are sent by nobody, however often they sync.
  for (let i = 0; i < 4; i++) { await a.diary.sync(); await b.diary.sync(); }
  assert.equal(s.puts(), 1);
  b.put('copy.sav', three);                                   // the same career in a save there, with another file time
  await b.diary.refresh(); await a.diary.sync(); await b.diary.sync();
  assert.equal(s.puts(), 1);
  // Notes on both while apart; the later one shown, the other offered; then quiet again.
  await a.diary.setNote(id, key, 'from a');
  b.now += 5000;
  await b.diary.setNote(id, key, 'from b');
  for (let i = 0; i < 5; i++) { await a.diary.sync(); await b.diary.sync(); }
  const note = (x) => { const n = x.diary.career(id).seasons[2].note; return [n.text, n.others.map((o) => o.text)]; };
  assert.deepEqual([note(a), note(b)], [['from b', ['from a']], ['from b', ['from a']]]);
  const sent = s.puts();
  assert.ok(sent <= 4, `${sent} writes`);
  await a.diary.sync(); await b.diary.sync();
  assert.equal(s.puts(), sent);
  await a.diary.dropAlt(id, key, { id: a.diary.career(id).seasons[2].note.others[0].id, use: true });
  await a.diary.sync(); await b.diary.sync();
  assert.deepEqual(note(b), ['from a', []]);
});

test('C233: a note written during a write to the account goes with the next one; a 409 is read and joined', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc', cloudOn(s));
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), k = three.map(keyFor);
  await d.diary.setNote(id, k[0], 'one');
  s.before = async (method) => { if (method === 'PUT') { s.before = null; await d.diary.setNote(id, k[1], 'two'); } };
  await d.diary.sync();
  assert.deepEqual(Object.values(s.get(id).n).map((n) => n.t), ['one']);
  await d.fire(3000);
  assert.deepEqual(Object.values(s.get(id).n).map((n) => n.t).sort(), ['one', 'two']);
  await d.diary.setNote(id, k[2], 'three');
  s.before = async (method) => { if (method === 'PUT') { s.before = null; s.put(setNote(cleanCareer(s.get(id)), k[0], 'one, by a phone', T0 + 9e6)); } };
  await d.diary.sync();
  assert.deepEqual(Object.values(s.get(id).n).map((n) => n.t).sort(), ['one, by a phone', 'three', 'two']);
  assert.equal(d.diary.status().cloud, 'on');
});

test('C233: gone from the account (Cloud Saves ended and came back): it goes up as new', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc', cloudOn(s));
  d.put('a.sav', three);
  await d.diary.refresh();
  s.kept.clear();
  await d.diary.sync();
  assert.equal(s.kept.size, 1);
});

test('the switch: off, the account is asked once a visit, the diary stays here and says so; on, all of it goes up', async () => {
  const s = server({ on: false }), d = await device({ cloud: s }).start('acc', cloudOn(s));
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d);
  await d.diary.setNote(id, keyFor(three[0]), 'kept here');
  await d.fire(3000); await d.diary.refresh(); await d.diary.sync();
  assert.deepEqual([s.log, d.diary.status().cloud, s.kept.size], [['GET /api/careers'], 'unavailable', 0]);
  s.on = true;
  const next = await device({ idb: d.idb, cloud: s }).start('acc', cloudOn(s));
  assert.equal(next.diary.status().cloud, 'on');
  assert.equal(Object.values(s.get(id).n)[0].t, 'kept here');
  // Off again: what the account has stays there and here, and nothing is sent.
  s.on = false;
  const later = await device({ idb: d.idb, cloud: s }).start('acc', cloudOn(s));
  await later.diary.setNote(id, keyFor(three[1]), 'more');
  await later.fire(3000);
  assert.deepEqual([s.puts(), later.diary.career(id).seasons.length], [1, 3]);
});

test('offline or an error: behind, with no timer of its own, and sent at the next look', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc', cloudOn(s));
  s.fail = 'Failed to fetch';
  d.put('a.sav', three);
  await d.diary.refresh();
  assert.deepEqual([d.diary.status().cloud, d.diary.status().since !== null, d.timers.size <= 1], ['behind', true, true]);
  await d.fire(3000);
  const asked = s.log.length;
  await settle();
  assert.deepEqual([s.log.length, d.timers.size], [asked, 0], 'nothing asks again by itself');
  s.fail = null;
  await d.diary.refresh();
  assert.deepEqual([d.diary.status().cloud, d.diary.status().since, s.kept.size], ['on', null, 1]);
  s.status = 403;
  await d.diary.sync();
  assert.equal(d.diary.status().cloud, 'off', 'no Cloud Saves any more');
});

test('another account: nothing of the one before is shown, sent or written, also when its answer comes late', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc', cloudOn(s));
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d);
  await d.diary.setNote(id, keyFor(three[0]), 'of acc');
  d.diary.setDraft(id, keyFor(three[1]), 'unsent');
  s.before = async () => { s.before = null; d.diary.setAccount(null); };
  await d.diary.sync();
  await settle();
  assert.deepEqual([d.diary.list(), d.diary.status().cloud], [[], 'off']);
  await d.diary.refresh();
  assert.deepEqual([names(d), d.diary.career(id).seasons[2].note], [['Tom Hartley'], null], 'the guest reads the save for itself');
  assert.deepEqual([...d.idb.raw('careers').keys()].sort(), [`acc/${id}`, `guest/${id}`]);
  await d.diary.setAccount('acc', cloudOn(s));
  assert.deepEqual([d.diary.career(id).seasons[2].note.text, d.diary.career(id).seasons[1].draft.t], ['of acc', 'unsent']);
  // A note whose write ends after a change of account is the old account's, and is not shown in the new one.
  const late = d.diary.setNote(id, keyFor(three[2]), 'late');
  await null;
  d.diary.setAccount(null); await late; await settle();
  assert.equal(d.diary.career(id).seasons[0].note, null);
  await d.diary.setAccount('acc', cloudOn(s));
  assert.equal(d.diary.career(id).seasons[0].note.text, 'late');
  // A look on its way when the account changes writes nothing for either.
  d.put('b.sav', [season(2001, { seed: 5 })], { who: 'New One' });
  d.hold = async () => { d.hold = null; d.diary.setAccount('other', {}); await settle(5); };
  await d.diary.refresh();
  assert.ok(![...d.idb.raw('careers').keys()].some((k) => k.startsWith('other/')));
});

test('removing: gone here, in the account and on the other device; its save leaves it alone; brought back it is read again', async () => {
  const s = server(), a = await device({ cloud: s }).start('acc', cloudOn(s)), b = await device({ cloud: s }).start('acc', cloudOn(s));
  a.put('a.sav', three); b.put('b.sav', [...three, season(2004, { seed: 3 })]);
  await a.diary.refresh(); await b.diary.refresh(); await a.diary.sync();
  const { id } = only(a), key = keyFor(three[0]);
  await b.diary.setNote(id, key, 'gone with it');
  b.diary.setDraft(id, keyFor(three[1]), 'half');
  await b.diary.sync(); await a.diary.sync();
  a.now += 1000;
  await a.diary.remove(id);
  await a.diary.sync(); await b.diary.sync(); await settle();
  assert.ok(isRemoved(s.get(id)) && !JSON.stringify(s.get(id)).includes('gone with it') && !JSON.stringify(s.get(id)).includes('Tom'));
  assert.deepEqual([a.diary.list(), b.diary.list(), b.idb.raw('drafts').size], [[], [], 0]);
  assert.deepEqual([a.diary.removed(), b.diary.removed()], [[{ id, saves: ['a.sav'] }], [{ id, saves: ['b.sav'] }]]);
  a.put('a.sav', three); await a.diary.refresh();
  assert.deepEqual(a.diary.list(), [], 'a look at its save does not bring it back');
  a.now += 1000;
  await a.diary.bringBack(id);
  assert.equal(a.diary.career(id).totals.seasons, 3);
  assert.equal(a.diary.career(id).seasons[2].note, null, 'the notes are gone for good');
  await a.diary.sync(); await b.diary.sync();
  // C235: the other device reads its own save again, for the season the first one never had.
  await b.fire(LOOK_AFTER_MS);
  await a.diary.sync();
  assert.deepEqual([b.diary.career(id).totals.seasons, a.diary.career(id).totals.seasons], [4, 4]);
});

test('C246: a career of a newer page is kept as it came, shown, never sent and never changed; joined after a reload', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc', cloudOn(s));
  d.put('a.sav', three.slice(0, 2));
  await d.diary.refresh();
  const { id } = only(d), k = keyFor(three[0]);
  s.fail = 'offline';
  await d.diary.setNote(id, k, 'not sent yet');
  await d.fire(3000);
  s.fail = null;
  const newer = { ...cleanCareer(s.get(id)), v: 2, mood: { great: true } };
  s.put(newer);
  await d.diary.sync();
  const puts = s.puts(), entry = () => d.idb.raw('careers').get(`acc/${id}`);
  assert.deepEqual([only(d).newer, d.diary.career(id).newer], [true, true]);
  assert.deepEqual(entry().newer, newer, 'whole');
  await assert.rejects(d.diary.setNote(id, k, 'x'), (e) => e.why === 'newer');
  await assert.rejects(d.diary.remove(id), (e) => e.why === 'newer');
  d.put('a.sav', three);
  await d.diary.refresh(); await d.diary.sync();
  assert.deepEqual([s.puts(), s.get(id), entry().newer], [puts, newer, newer]);
  // Gone from the account meanwhile: this page's own part of it does not go up in its place.
  const there = s.kept.get(id);
  s.kept.clear();
  await d.diary.sync();
  assert.deepEqual([s.puts(), s.kept.size], [puts, 0]);
  s.kept.set(id, there);
  // The page that knows it (here: the same record as version 1).
  const e = entry();
  d.idb.raw('careers').set(`acc/${id}`, { ...e, newer: { ...e.newer, v: 1 } });
  s.put({ ...newer, v: 1 });
  const next = await device({ idb: d.idb, cloud: s }).start('acc', cloudOn(s));
  const c = next.diary.career(id);
  assert.deepEqual([c.newer, c.totals.seasons, c.seasons[2].note.text], [false, 3, 'not sent yet']);
  assert.equal(s.get(id).n[k].t, 'not sent yet');
});

test('C238, C245: an account made anew: cleared before anything is shown or sent; the first since is taken over', async () => {
  const s = server(), d = await device({ cloud: s }).start('acc');            // kept before the page knew since
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), k = keyFor(three[0]);
  await d.diary.setNote(id, k, 'old words');
  await d.diary.setAccount('acc', { since: s.since });
  assert.equal(d.diary.career(id).seasons[2].note.text, 'old words', 'the first since clears nothing');
  await d.diary.setAccount('acc', {});
  assert.equal(d.diary.list().length, 1, 'no since: nothing cleared');
  d.diary.setDraft(id, keyFor(three[1]), 'old draft');
  await settle();
  // Deleted and made again the same day, without Cloud Saves.
  const later = '2026-12-01T19:30:00.000Z', next = await device({ idb: d.idb, cloud: s }).start('acc', { since: later });
  assert.deepEqual([next.diary.list(), next.idb.raw('drafts').size], [[], 0]);
  next.put('a.sav', three);
  await next.fire(LOOK_AFTER_MS);
  assert.deepEqual([next.diary.list().length, next.diary.career(id).seasons[2].note], [1, null], 'its saves are read as new');
  await next.diary.setNote(id, k, 'new words');
  s.since = later;
  await next.diary.setAccount('acc', cloudOn(s));                             // then Cloud Saves
  assert.deepEqual([next.diary.career(id).seasons[2].note.text, s.get(id).n[k].t], ['new words', 'new words']);
  // A page open all the while learns it from the sync, before it sends.
  s.kept.clear(); s.since = '2026-12-02T00:00:00.000Z';
  await next.diary.setNote(id, k, 'after');
  await next.diary.sync();
  assert.deepEqual([next.diary.list(), s.kept.size], [[], 0]);
});

test('a diary kept signed out is not the account\'s, and signing in clears nothing', async () => {
  const s = server(), d = await device({ cloud: s }).start();
  d.put('a.sav', three);
  await d.diary.refresh();
  await d.diary.setAccount('acc', cloudOn(s));
  assert.deepEqual([d.diary.list().length, s.kept.size], [0, 0]);
  await d.diary.setAccount(null);
  assert.equal(d.diary.list().length, 1);
  d.diary.forget();
  assert.deepEqual(d.diary.list(), []);
});

test('the limits: the 201st career finds no room and says so, until one is removed; the account\'s own is said too', async () => {
  const s = server(), d = device({ cloud: s });
  for (let i = 0; i < MAX_CAREERS; i++) s.put(careerOf(i + 100, 1));
  await d.start('acc', cloudOn(s));
  assert.equal(d.diary.list().length, MAX_CAREERS);
  d.put('a.sav', three);
  await d.diary.refresh();
  assert.deepEqual([d.diary.list().length, d.diary.status().full], [MAX_CAREERS, 'careers']);
  await d.diary.remove(only(d).id);
  await d.diary.refresh();
  assert.deepEqual([d.diary.status().full, names(d).includes('Tom Hartley') && d.diary.list().some((c) => c.totals.seasons === 3)], [null, true]);
  s.full = 'account';
  await d.diary.setNote(only(d).id, Object.keys(d.idb.raw('careers').get(`acc/${only(d).id}`).rec.s)[0], 'x');
  await d.diary.sync();
  assert.equal(d.diary.status().full, 'account');
  assert.equal(d.diary.list().length, MAX_CAREERS, 'nothing is dropped here');
});

test('devices that look, write, remove and sync in any order end the same, and then are quiet', async () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let run = 0; run < 12; run++) {
    const s = server(), devs = [], long = Array.from({ length: 6 }, (_, i) => season(2001 + i, { seed: i + run }));
    for (let i = 0; i < 3; i++) devs.push(await device({ cloud: s }).start('acc', cloudOn(s)));
    for (let step = 0; step < 25; step++) {
      const d = devs[rnd(3)], what = rnd(6), c = only(d);
      d.now += rnd(5000);
      if (what < 2) { d.put('a.sav', long.slice(0, 1 + rnd(6))); await d.diary.refresh(); }
      else if (what === 2 && c) await d.diary.setNote(c.id, d.diary.career(c.id).seasons.find((x) => x.key).key, `${step}`);
      else if (what === 3 && c && !rnd(4)) await d.diary.remove(c.id);
      else if (what === 4 && d.diary.removed()[0]) await d.diary.bringBack(d.diary.removed()[0].id);
      else await d.diary.sync();
    }
    for (let i = 0; i < 4; i++) for (const d of devs) await d.diary.sync();
    const puts = s.puts(), recs = devs.map((d) => [...d.idb.raw('careers')].map(([, e]) => e.rec));
    for (const d of devs) await d.diary.sync();
    assert.equal(s.puts(), puts, `run ${run}: quiet`);
    for (const r of recs) { assert.equal(r.length, recs[0].length); r.forEach((x) => assert.ok(sameFacts(x, recs[0].find((y) => y.id === x.id)), `run ${run}: the same everywhere`)); }
  }
});

test('how far the looks are: from the change of a save to the end of its look, and through a save of the game', async () => {
  const d = await device().start();
  const seen = [], say = () => seen.push(d.diary.status().looking && Object.values(d.diary.status().looking).join('/'));
  assert.equal(d.diary.status().looking, null, 'no saves: nothing to read');
  d.put('a.sav', three); d.put('b.sav', [season(2001, { seed: 70 })], { who: 'Other' }); d.put('c.sav', [season(2001, { seed: 71 })], { who: 'Third' });
  assert.deepEqual(d.diary.status().looking, { done: 0, of: 3 }, 'before the first look: "No careers yet" would be wrong');
  const stop = d.diary.onChange(say);
  await d.diary.refresh();
  stop();
  assert.deepEqual([...new Set(seen)], ['0/3', '1/3', '2/3', null]);
  // A changed save alone; one that cannot be read is an error, not a look without an end.
  d.put('b.sav', [season(2001, { seed: 70 }), season(2002, { seed: 70 })], { who: 'Other' });
  assert.deepEqual(d.diary.status().looking, { done: 0, of: 1 });
  await d.diary.refresh();
  assert.equal(d.diary.status().looking, null);
});

test('whether a read would find anything, without one: the seasons of the version shown', async () => {
  const d = await device().start(), many = Array.from({ length: 12 }, (_, i) => season(2001 + i));
  assert.equal(d.diary.toRead('0'.repeat(24)), 0, 'no such career');
  d.put('a.sav', many, { ppl: Object.fromEntries(many.slice(0, 11).map((s) => [keyFor(s), people([[1, 'Mats Ekberg', 30, 19, 210, 1]])])) });
  await d.diary.refresh();
  const { id } = only(d);
  assert.equal(d.diary.toRead(id), 12);
  await d.diary.readPeople(id);
  assert.equal(d.diary.toRead(id), 0, 'the last one\'s players are not in the save yet: tried, not asked again');
  await d.diary.remove(id);
  assert.equal(d.diary.toRead(id), 0);
});

test('the account changes in the tab while the sync of the one before waits: the new one\'s sync comes after it (C261)', async () => {
  const cloud = server({ id: 'b' }), d = await device({ cloud }).start();
  await d.diary.setAccount('b', { cloud: true, since: cloud.since });
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), key = keyFor(three[0]);
  await d.diary.setAccount('b', { cloud: false, since: cloud.since });
  await d.diary.setNote(id, key, 'Written while nothing is sent');
  assert.equal(cloud.get(id).n?.[key], undefined);
  // A signs in; its first request is on its way when B is back.
  let back = null;
  cloud.id = 'a';
  cloud.before = async () => { cloud.before = null; cloud.id = 'b'; back = d.diary.setAccount('b', { cloud: true, since: cloud.since }); await settle(); };
  await d.diary.setAccount('a', { cloud: true, since: cloud.since });
  await back; await settle(); await d.diary.idle;
  assert.deepEqual([d.diary.status().cloud, cloud.get(id).n?.[key]?.t], ['on', 'Written while nothing is sent']);
});

test('an account deleted here: no look that was still to come writes its diary again', async () => {
  const d = await device().start();
  await d.diary.setAccount('gone', { cloud: false });
  d.put('a.sav', three);
  await d.diary.refresh();
  d.diary.soon();
  d.diary.forget();
  await eraseDiary('gone', { store: createDiaryStore({ idb: d.idb }), storage: { getItem: () => null, setItem() {}, removeItem() {} } });
  assert.deepEqual([d.timers.size, [...d.idb.raw('careers').keys()]], [0, []]);
});

test('C313: a deleted account\'s diary goes without a diary on the page, or at the next visit; another tab does not write it again', async () => {
  const kept = new Map(), storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const ears = [], channel = () => { const c = { onmessage: null, postMessage: (data) => { for (const x of ears) if (x !== c) x.onmessage?.({ data }); } }; ears.push(c); return c; };
  const d = await device({ channel: channel() }).start('gone', { cloud: false });
  d.put('a.sav', three);
  await d.diary.refresh();
  d.diary.setDraft(only(d).id, keyFor(three[0]), 'half');
  await settle();
  await d.store.change('other', null, () => ({ looked: { since: 'x' } }));
  const left = () => ['careers', 'looked', 'drafts'].flatMap((s) => [...d.idb.raw(s).keys()]).filter((k) => k === 'gone' || k.startsWith('gone/'));
  assert.equal(left().length, 3);
  const said = channel(), opts = { store: createDiaryStore({ idb: d.idb }), storage, tell: (id) => said.postMessage({ gone: id }) };
  d.idb.faults.puts = 1;
  await eraseDiary('gone', opts);
  assert.equal(left().length, 3, 'the browser did not write');
  await eraseLeft(opts);
  assert.deepEqual([left(), kept.size, d.idb.raw('looked').size], [[], 0, 1], 'erased at the next visit, the other player\'s stays');
  // The tab with the game: its next look writes nothing until it knows who plays.
  assert.deepEqual(d.diary.list(), []);
  d.put('a.sav', [...three, season(2004)]);
  d.diary.soon();
  const late = d.fire(LOOK_AFTER_MS);
  await settle();
  assert.deepEqual(left(), []);
  await d.diary.setAccount('gone', { cloud: false });
  await late;
  await d.diary.refresh();
  assert.equal(only(d).totals.seasons, 4, 'an account made anew begins its own');
});

test('C314: Delete of a save reads its career whole first; what still goes with it is said', async () => {
  const ppl = (g, done = 1) => Object.fromEntries(three.map((s) => [keyFor(s), people([[1, 'Mats Ekberg', 30, 59, 210, 1]], { g, ...(done ? {} : { done: 0 }) })]));
  const d = await device().start();
  assert.deepEqual(await d.diary.keepWhole('no.sav'), { state: 'none' });
  d.put('a.sav', three, { ppl: ppl(2010200) });
  assert.deepEqual(await d.diary.keepWhole('a.sav'), { state: 'whole' }, 'never looked at before');
  assert.ok(d.diary.career(only(d).id).seasons.every((s) => s.topScorer.value), 'its players are in the diary');
  // The seasons of a save since its last look come too.
  d.put('a.sav', [...three, season(2004, { seed: 4 })], { g: 2005139, ppl: { ...ppl(2010200), [keyFor(season(2004, { seed: 4 }))]: { ...people([[1, 'Mats Ekberg', 30, 5, 210, 1]]), g: 2005139, done: 0 } } });
  assert.deepEqual(await d.diary.keepWhole('a.sav'), { state: 'early', seasons: ['2004/05'] }, 'the game has not put the last players away');
  // The same career in a save that is no older: nothing goes.
  d.put('b.sav', [...three, season(2004, { seed: 4 })], { g: 2005139 });
  await d.diary.refresh();
  assert.deepEqual(await d.diary.keepWhole('a.sav'), { state: 'whole' });
  d.put('new.sav', []);
  assert.deepEqual(await d.diary.keepWhole('new.sav'), { state: 'none' }, 'no finished season');
  await d.diary.remove(only(d).id);
  assert.deepEqual(await d.diary.keepWhole('a.sav'), { state: 'none' }, 'removed: nothing is promised');
});

// Argentina from December to May, a league before its play-offs: the finish is there, the final table not yet (C276).
test('C276: a season that waits for its final table goes with its save, and Delete says which', async () => {
  const late = (y) => ({ ...season(y), whole: false, lg: null, mark: 'f'.repeat(32) }), at = { g: 2004200 };
  const ppl = Object.fromEntries(three.map((s) => [keyFor(s), people([[1, 'Mats Ekberg', 30, 59, 210, 1]], { g: 2004200 })]));
  const d = await device().start();
  d.put('first.sav', [late(2003)], at);
  assert.deepEqual(await d.diary.keepWhole('first.sav'), { state: 'none', waits: ['2003/04'] }, 'the career is not in Careers yet');
  assert.deepEqual(d.diary.list(), []);
  d.put('copy.sav', [late(2003)], at);
  await d.diary.refresh();
  assert.deepEqual(await d.diary.keepWhole('first.sav'), { state: 'none' }, 'another save here has it too');
  d.put('b.sav', [...three.slice(0, 2), late(2003)], { ...at, place: 1, who: 'Ann One', ppl });
  assert.deepEqual(await d.diary.keepWhole('b.sav'), { state: 'whole', waits: ['2003/04'] });
  // A later save of the career has the table: the season is in Careers.
  d.put('c.sav', three, { place: 1, who: 'Ann One', g: 2005001, ppl });
  await d.diary.refresh();
  assert.deepEqual(await d.diary.keepWhole('b.sav'), { state: 'whole' });
  await d.diary.remove(d.diary.list()[0].id);
  assert.deepEqual(await d.diary.keepWhole('b.sav'), { state: 'none' }, 'removed: nothing is said');
});

test('C280: another career of the same club, or another ending, has another season that waits', async () => {
  const late = (pos, w, more = {}) => ({ ...season(2003, { pos, res: results(w) }), whole: false, lg: null, mark: 'f'.repeat(32), ...more }), at = { g: 2004200 };
  const waits = { waits: ['2003/04'] }, goes = async (d, name) => { await d.diary.refresh(); const { waits: w } = await d.diary.keepWhole(name); return w ? { waits: w } : {}; };
  const d = await device().start();
  d.put('old.sav', [season(2003, { pos: 5, res: results(20) }), season(2004)]);            // kept, with its table
  d.put('new.sav', [late(9, 12)], at);
  assert.deepEqual(await goes(d, 'new.sav'), waits, 'another place');
  d.put('new.sav', [late(5, 19)], at);
  assert.deepEqual(await goes(d, 'new.sav'), waits, 'the same place, other results');
  d.put('new.sav', [late(5, 20)], at);
  assert.deepEqual(await goes(d, 'new.sav'), {}, 'the season that is kept');
  d.put('new.sav', [late(5, 20)], { ...at, who: 'Ann One' });
  assert.deepEqual(await goes(d, 'new.sav'), waits, 'another manager');
  d.put('two.sav', [late(1, 25)], { ...at, who: 'Ann One' });
  assert.deepEqual([await goes(d, 'new.sav'), await goes(d, 'two.sav')], [waits, waits], 'two that wait');
  // Seasons before it tell the careers apart, also where a phone has not read the results.
  const p = await device({ phone: true }).start();
  p.put('a.sav', [season(2002, { seed: 1 }), late(5, 20)], at);
  p.put('b.sav', [season(2002, { seed: 2 }), late(5, 20)], at);
  assert.deepEqual([await goes(p, 'a.sav'), await goes(p, 'b.sav')], [waits, waits]);
  p.put('copy.sav', [season(2002, { seed: 1 }), late(5, 20)], at);
  assert.deepEqual([await goes(p, 'a.sav'), await goes(p, 'b.sav')], [{}, waits], 'a copy of the first');
});

test('C314: what can not be read before a Delete is never promised', async () => {
  const d = await device({ phone: true }).start();
  d.put('a.sav', three);
  assert.deepEqual(await d.diary.keepWhole('a.sav'), { state: 'part', n: 3 }, 'a phone with the game running');
  assert.ok(!d.reads.some((r) => r.call === 'read'), 'reads nothing heavy by itself');
  assert.equal(only(d).needsResults, true);
  d.running = false;
  assert.equal((await d.diary.keepWhole('a.sav')).state, 'early', 'read, but the save has no players yet');
  assert.equal(only(d).needsResults, false);
  const only2 = await device({ phone: true, memoryOnly: new Set(['m.sav']) }).start();
  only2.put('m.sav', three);
  assert.deepEqual(await only2.diary.keepWhole('m.sav'), { state: 'unread' });
  const bad = await device().start();
  bad.put('x.sav', three, { error: Object.assign(new Error('cut'), { key: 'cut' }) });
  assert.deepEqual(await bad.diary.keepWhole('x.sav'), { state: 'bad' });
  bad.put('y.sav', three);
  await bad.diary.refresh();
  bad.saving = true;
  bad.put('y.sav', [...three, season(2004)]);
  assert.deepEqual(await bad.diary.keepWhole('y.sav'), { state: 'unread' }, 'the game is saving: not waited for');
});

test('C315: a draft or a note the browser had no room for says so, and is no longer lost once it is written', async () => {
  const d = await device().start();
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d), key = keyFor(three[0]), draft = () => d.diary.career(id).seasons[2].draft;
  d.idb.faults.puts = 1;
  d.diary.setDraft(id, key, 'half');
  await settle();
  assert.deepEqual(draft(), { t: 'half', stale: false, lost: 'full' });
  d.idb.faults.puts = 2;
  await assert.rejects(d.diary.setNote(id, key, 'half'), (e) => e.why === 'noRoom');
  await settle();
  assert.equal(draft().lost, 'full');
  d.diary.setDraft(id, key, 'half of it');
  await settle();
  assert.deepEqual(draft(), { t: 'half of it', stale: false });
  const long = 'x'.repeat(5000);
  d.diary.setDraft(id, key, long);
  await settle();
  assert.equal((await device({ idb: d.idb }).start()).diary.career(id).seasons[2].draft.t.length, 5000, 'whole after a reload');
});

test('C316: a career whose save can not be read stays removed, and is no nameless one meanwhile', async () => {
  const d = await device().start();
  d.put('a.sav', three);
  await d.diary.refresh();
  const { id } = only(d);
  await d.diary.remove(id);
  await d.diary.refresh();
  d.put('a.sav', three, { error: Object.assign(new Error('cut'), { key: 'cut' }) });
  const seen = [];
  d.diary.onChange(() => seen.push([d.diary.list().length, d.diary.career(id), d.diary.removed().map((x) => x.saves.join())]));
  d.now += 1000;
  await assert.rejects(d.diary.bringBack(id), (e) => e.why === 'unreadable' && e.save === 'a.sav');
  assert.ok(seen.length && seen.every(([n, c, r]) => n === 0 && c === null && r[0] === 'a.sav'), JSON.stringify(seen));
  assert.deepEqual(d.diary.removed(), [{ id, saves: ['a.sav'] }]);
  d.put('a.sav', three);
  await d.diary.refresh();
  assert.deepEqual([d.diary.list(), d.diary.removed()], [[], [{ id, saves: ['a.sav'] }]], 'its seasons are still known as removed');
  d.now += 1000;
  await d.diary.bringBack(id);
  assert.deepEqual([only(d).totals.seasons, d.diary.removed()], [3, []]);
});

test('Season review opens for both of two leagues finished in one season at two clubs, and once for one club', async () => {
  const d = await device().start(), a = season(2001), b = season(2002);
  const other = { ...season(2002, { seed: 5 }), club: [77, 'Other Town'], fin: [2002, 300] }, half = { ...season(2002, { seed: 6 }), fin: [2003, 140] };
  d.put('a.sav', [a, other, { ...b, fin: [2003, 120] }, half]);
  await d.diary.refresh();
  const c = d.diary.career(only(d).id), got = c.seasons.filter((s) => s.year === 2002).map((s) => [s.club.id, s.review?.club ?? null]);
  assert.deepEqual(got.reverse(), [[77, 77], [b.club[0], b.club[0]], [b.club[0], null]]);
});

test('C279: Season review opens for both championships of a Brazilian year, each by its league', async () => {
  const d = await device().start(), NAT = [84, 'Campeonato Brasileiro'], STATE = [186, 'Campeonato Paraense'];
  const nat = (y) => ({ ...season(y, { seed: y }), comp: NAT, fin: [y, 334] }), state = (y) => ({ ...season(y, { seed: y + 9 }), comp: STATE, fin: [y, 140] });
  d.put('a.sav', [state(2002), nat(2002), state(2003), nat(2003)]);
  await d.diary.refresh();
  assert.deepEqual(d.diary.career(only(d).id).seasons.map((s) => [s.year, s.comp.id, s.review?.year, s.review?.comp]).reverse(),
    [[2002, 186, 2002, 186], [2002, 84, 2002, 84], [2003, 186, 2003, 186], [2003, 84, 2003, 84]]);
});

test('Season review opens for each half of a season in a league with two tables, and for a second half alone', async () => {
  const half = (y, h) => ({ ...season(y, { half: h, fin: h === 1 ? [y, 349] : [y + 1, 131], seed: h }) });
  const d = await device().start();
  d.put('a.sav', [half(2001, 2), half(2002, 1), half(2002, 2)]);
  await d.diary.refresh();
  const c = d.diary.career(only(d).id);
  assert.deepEqual(c.seasons.map((s) => [s.year, s.half, s.review?.year, s.review?.half]).reverse(), [[2001, 2, 2001, 2], [2002, 1, 2002, 1], [2002, 2, 2002, 2]]);
});

// Forty careers cost a slow phone a third of the tab's opening, when all are worked out before the first is drawn.
test('the ids of the list come without working out a career; row(id) gives one, and list() them all in that order', async () => {
  const d = await device().start(); let asked = 0;
  for (const [place, who] of ['Ann One', 'Ben Two', 'Cat Three'].entries()) d.put(`${who}.sav`, three, { who, place });
  await d.diary.refresh();
  const again = await device({ idb: d.idb, view: (rec, tip) => { asked++; return careerView(rec, tip); } }).start(), ids = again.diary.ids();
  assert.deepEqual([ids.length, asked], [3, 0]);
  assert.deepEqual([again.diary.row(ids[0]).id, asked], [ids[0], 1]);
  assert.deepEqual(again.diary.list().map((c) => c.id), ids);
});
test('the browser\'s database is opened by the first use of the diary, not by the page that has one made', async () => {
  const { createDiaryStore } = await import('../diarystore.js');
  let opened = 0;
  const store = createDiaryStore({ idb: { open() { opened++; throw new Error('none here'); } } });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual([opened, store.kept], [0, true]);
  assert.deepEqual((await store.load('guest')).careers.size, 0);
  assert.deepEqual([opened, store.kept], [1, false], 'and then, with none, it is for this visit only');
});
