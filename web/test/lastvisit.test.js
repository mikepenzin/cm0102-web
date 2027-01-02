// Tests of the sudden-stop mark (lastvisit.js). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closedInBackground } from '../breadcrumb.js';
import { createLastNote, isSuddenStop, leaveInCloud, mountVisitMark } from '../lastvisit.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('a visit that the system closed is found by the next one, with its last step', () => {
  const s = store();
  let t = 1_000_000;
  const first = mountVisitMark({ storage: s, now: () => t });
  assert.equal(first.takeLastStop(), null);
  first.step('ignored before the start');
  assert.equal(s.m.size, 0, 'nothing marked before the game starts loading');
  first.begin({ step: 'downloading the game files', device: 'iPhone', engine: 'jspi' });
  t += 5000;
  first.step('Loading game data');
  // The tab is closed by the system here: no pagehide, no end().
  t += 120_000;
  const next = mountVisitMark({ storage: s, now: () => t });
  assert.deepEqual(next.takeLastStop(), { step: 'Loading game data', at: 1_005_000, device: 'iPhone', engine: 'jspi' });
  assert.equal(s.m.size, 0, 'the mark is read once');
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), null);
});

test('a visit that closed (pagehide) or stopped on its own leaves no mark; one older than a day is not told', () => {
  const s = store();
  let t = 0;
  const a = mountVisitMark({ storage: s, now: () => t });
  a.begin({ step: 'in the game' });
  a.end();
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), null);
  const b = mountVisitMark({ storage: s, now: () => t });
  b.begin({ step: 'in the game' });
  t += 2 * 86400e3;
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), null, 'two days old');
});

test('a page hidden into the back-forward cache comes back marked; a storage that throws marks nothing', () => {
  const s = store();
  const a = mountVisitMark({ storage: s });
  a.begin({ step: 'in the game' });
  a.end({ hide: true });
  assert.equal(s.m.size, 0);
  assert.equal(a.active, false);
  a.resume();
  assert.equal(a.active, true);
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).step, 'in the game');
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const c = mountVisitMark({ storage: broken });
  assert.equal(c.takeLastStop(), null);
  c.begin({ step: 'x' });
  c.step('y');
  c.end();
  assert.equal(mountVisitMark({ storage: null }).takeLastStop(), null);
});

test('tabs share the storage: a tab takes off only its own mark', () => {
  const s = store();
  const old = mountVisitMark({ storage: s, id: 'old' }), now = mountVisitMark({ storage: s, id: 'new' });
  old.begin({ step: 'in the game' });
  old.end();                                          // the old tab handed the game over
  now.begin({ step: 'in the game' });
  old.end();                                          // and closes later: the playing tab keeps its mark
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).id, 'new');
  assert.equal(now.takeLastStop(), null, 'a tab does not tell its own mark');
});

test('a step\'s own details go with it: the cloud save that came when the tab closed', () => {
  const s = store();
  const a = mountVisitMark({ storage: s, id: 'a' });
  a.begin({ step: 'downloading the game files', device: 'iPhone' });
  a.step('getting Hertha BSC 2011-12-11.sav from the cloud', { cloudFile: 'Hertha BSC 2011-12-11.sav' });
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).cloudFile, 'Hertha BSC 2011-12-11.sav');
  a.step('in the game');
  assert.equal(JSON.parse(s.m.get('cm0102-visit')).cloudFile, undefined, 'the next step has none');
  a.step('getting Big.sav from the cloud', { cloudFile: 'Big.sav' });
  const last = mountVisitMark({ storage: s, id: 'b' }).takeLastStop();
  assert.deepEqual([last.step, last.cloudFile, last.device], ['getting Big.sav from the cloud', 'Big.sav', 'iPhone']);
});

test('a cloud save tried again while the game runs stays with the mark through the game\'s steps, until it is done; only a stop on the screen leaves it in the cloud (review C639)', () => {
  const visit = (end, note = null) => {
    const s = store(), a = mountVisitMark({ storage: s, id: 'a', now: () => 0 });
    a.begin({ step: 'in the game' });
    a.trying('Big.sav');
    a.step('Loading game data');
    end(a);
    return leaveInCloud(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(note));
  };
  assert.equal(visit(() => {}), 'Big.sav');
  assert.equal(visit(() => {}, noteOf('a', 'here')), 'Big.sav');
  assert.equal(visit((a) => a.trying(null)), null, 'it was done');
  assert.equal(visit((a) => a.end()), null, 'the player closed the tab');
  assert.equal(visit(() => {}, noteOf('a', 'closed')), null);
  assert.equal(visit((a) => a.away(true)), null, 'in the background');
  assert.equal(visit(() => {}, noteOf('a', 'away')), null);
  assert.equal(leaveInCloud(null), null);
  assert.equal(leaveInCloud({ cloudFile: 'X', closed: true }), 'X', 'one that came at the start: however the tab ended');
});

test('a visit closed while in the background says so; back on screen, it is a sudden stop again', () => {
  const s = store();
  let t = 0;
  const a = mountVisitMark({ storage: s, now: () => t });
  a.begin({ step: 'in the game', device: 'iPhone' });
  a.away(true);                                     // the player went to another app
  a.step('in the game');                            // a step while away keeps it
  assert.deepEqual(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), { step: 'in the game', at: 0, device: 'iPhone', away: true },
    'iOS closed the tab in the background: told as away');
  const b = mountVisitMark({ storage: s, now: () => t });
  b.begin({ step: 'in the game' });
  b.away(true);
  b.away(false);                                    // back on screen
  assert.deepEqual(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), { step: 'in the game', at: 0 }, 'on screen when it stopped');
  const c = mountVisitMark({ storage: s, now: () => t });
  c.away(true);
  assert.equal(s.m.size, 0, 'nothing marked before the game starts loading');
});

test('a visit alive while marked leaves its last log lines, and what goes with them, for the next one', () => {
  const s = store();
  let t = 1000;
  const first = mountVisitMark({ storage: s, now: () => t });
  first.alive(['before the start']);
  assert.equal(s.m.size, 0, 'nothing marked before the game starts loading');
  first.begin({ step: 'in the game' });
  t = 11_000;
  const lines = Array.from({ length: 50 }, (_, i) => `line ${i}`);
  first.alive(lines, { ran: 10, memory: 4 });
  t = 20_000;
  first.step('Processing, Please Wait ...');
  t = 90_000;
  const last = mountVisitMark({ storage: s, now: () => t }).takeLastStop();
  assert.equal(last.step, 'Processing, Please Wait ...');
  assert.equal(last.seenAt, 11_000);
  assert.equal(last.ran, 10);
  assert.equal(last.memory, 4);
  assert.deepEqual(last.tail, lines.slice(-30));
  const again = mountVisitMark({ storage: s, now: () => t });
  again.begin({ step: 'in the game' });
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop().tail, undefined, 'a new visit starts without the old lines');
});

test('a mark is as old as its last sign of life: a day on one step, alive a second ago, is still told', () => {
  const s = store();
  let t = 0;
  const a = mountVisitMark({ storage: s, now: () => t });
  a.begin({ step: 'in the game' });
  t = 25 * 3600e3;                                  // 25 hours on the same step, alive all along
  a.alive(['the last line'], { ran: 90000 });
  t += 1000;
  const last = mountVisitMark({ storage: s, now: () => t }).takeLastStop();
  assert.ok(last, 'not dropped as a day old');
  assert.deepEqual(last.tail, ['the last line'], 'with its log');
  const b = mountVisitMark({ storage: s, now: () => t });
  b.begin({ step: 'in the game' });
  b.alive(['x']);
  t += 25 * 3600e3;                                  // nothing since then for 25 hours: too old
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop(), null);
});

test('the kept lines fold a line repeated in a row, so the last 30 say more than one repeated line', () => {
  const s = store();
  const visit = mountVisitMark({ storage: s, now: () => 1000 });
  visit.begin({ step: 'in the game' });
  const more = 'recomp: menu rows: a menu of more than 24 competitions has a sub menu More (area 10, item 90)';
  const lines = ['recomp: progress: Processing, Please Wait ...', ...Array.from({ length: 40 }, (_, i) => `line ${i}`),
    'recomp: progress: Processing, Please Wait ... took 20.6 s', ...Array(26).fill(more), 'last'];
  visit.alive(lines);
  const tail = mountVisitMark({ storage: s, now: () => 2000 }).takeLastStop().tail;
  assert.equal(tail.length, 30);
  assert.deepEqual(tail.slice(-3), ['recomp: progress: Processing, Please Wait ... took 20.6 s', `${more} (26 times in a row)`, 'last']);
  assert.equal(tail[0], 'line 13');
});

// The iPhone hint (no early access, the owner's choice): a line after a second sudden stop in a row during a new game.
test('new-game stops: one stop gives no hint, a second does, on an iPhone only', async () => {
  const { newGameStops } = await import('../lastvisit.js');
  const s = store();
  const counter = newGameStops({ storage: s });
  assert.equal(counter.after({ step: 'Initialising Leagues', newGame: true }, 'iPhone'), false, 'one stop: nothing');
  assert.equal(counter.after({ step: 'Creating Shortlists', newGame: true }, 'iPhone'), true, 'a second in a row: the hint');
  const other = newGameStops({ storage: store() });
  other.after({ step: 'Initialising Leagues', newGame: true }, null);
  assert.equal(other.after({ step: 'Initialising Leagues', newGame: true }, null), false, 'not an iPhone: nothing');
  const ipad = newGameStops({ storage: store() });
  ipad.after({ step: 'Initialising Leagues', newGame: true }, 'iPad');
  assert.equal(ipad.after({ step: 'Initialising Leagues', newGame: true }, 'iPad'), false, 'an iPad: nothing');
});

test('new-game stops: a stop outside a new game neither counts nor resets; a made game resets', async () => {
  const { newGameStops } = await import('../lastvisit.js');
  const s = store();
  const counter = newGameStops({ storage: s });
  counter.after({ step: 'Player Initialisation', newGame: true }, 'iPhone');
  assert.equal(counter.after({ step: 'in the game' }, 'iPhone'), false, 'a stop while playing a loaded game: no hint');
  assert.equal(counter.after({ step: 'Initialising Leagues', newGame: true }, 'iPhone'), true, 'still the second new-game stop');
  counter.made();
  assert.equal(newGameStops({ storage: s }).after({ step: 'Initialising Leagues', newGame: true }, 'iPhone'), false,
    'after a new game that was made, the count starts again');
});

test('the mark says a new game: newGame() marks it, alive() 2 minutes after its last step calls made', () => {
  const s = store();
  let t = 0, made = 0;
  const visit = mountVisitMark({ storage: s, now: () => t, onNewGameMade: () => { made++; } });
  visit.begin({ step: 'reading the game files' });
  visit.newGame();
  visit.step('Initialising Leagues');
  t = 30_000;
  const found = mountVisitMark({ storage: s, now: () => t }).takeLastStop();
  assert.equal(found.newGame, true, 'a stop during a new game says so');
  visit.begin({ step: 'reading the game files' });
  visit.newGame();
  visit.newGameDone();
  t = 100_000; visit.alive([]);
  assert.equal(made, 0, 'not yet: 70 s after the last step');
  t = 150_000; visit.alive([]);
  assert.equal(made, 1, '2 minutes after the last step: made');
  t = 160_000; visit.alive([]);
  assert.equal(made, 1, 'once');
  t = 170_000;
  assert.equal(mountVisitMark({ storage: s, now: () => t }).takeLastStop().newGame, undefined, 'a made game is no longer a new game');
});

test('the last lines are kept without the names of saves (scrub: redact.js, review C70)', () => {
  const s = store();
  const first = mountVisitMark({ storage: s, now: () => 1000, scrub: (ls) => ls.map((l) => l.replace('Leeds.sav', '[a save]')) });
  first.begin({ step: 'in the game' });
  first.alive(['page: play Leeds.sav: Ok pressed']);
  assert.ok(!s.m.get([...s.m.keys()][0]).includes('Leeds'), 'not in the browser\'s storage either');
  assert.deepEqual(mountVisitMark({ storage: s, now: () => 2000 }).takeLastStop().tail, ['page: play [a save]: Ok pressed']);
});

// The browser killed as a whole (a player swipes Chrome away on an Android phone; docs/research/2026-12-23-android-stops.md):
// localStorage had not kept the mark's last change, so the mark on disk is one of a visit still on screen. The note
// (createLastNote) had: it says how that visit went away.
const noteOf = (id, how) => ({ id, how, at: 5 });
test('the last note: a mark whose page had closed (pagehide) is no sudden stop, though the storage still has it', () => {
  const s = store();
  mountVisitMark({ storage: s, id: 'a', now: () => 0 }).begin({ step: 'in the game' });
  assert.equal(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(noteOf('a', 'closed')), null);
  assert.equal(s.m.size, 0, 'the mark is taken off all the same');
});
test('the last note: a mark whose page had gone to the background counts as away, and says that the note knew it', () => {
  const s = store();
  mountVisitMark({ storage: s, id: 'a', now: () => 0 }).begin({ step: 'in the game' });
  assert.deepEqual(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(noteOf('a', 'away')), { step: 'in the game', at: 0, away: true, byNote: true });
});
test('the last note: a stop on screen, an earlier visit\'s note and no note change nothing, but that the note confirms it (here)', () => {
  const before = (how) => ({ ...noteOf('x', how), at: -5 });
  for (const note of [noteOf('a', 'here'), before('closed'), before('away'), null, undefined, 'odd']) {
    const s = store();
    mountVisitMark({ storage: s, id: 'a', now: () => 0 }).begin({ step: 'in the game' });
    assert.deepEqual(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(note), { step: 'in the game', at: 0, ...(note?.how === 'here' ? { here: true } : {}) }, JSON.stringify(note));
  }
});
test('the last note: a visit closed while a cloud save came still names the save (it stays in the cloud), and is no sudden stop', () => {
  const s = store(), a = mountVisitMark({ storage: s, id: 'a', now: () => 0 });
  a.begin({ step: 'in the game' });
  a.step('the cloud saves', { cloudFile: 'X' });
  assert.deepEqual(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(noteOf('a', 'closed')), { step: 'the cloud saves', at: 0, cloudFile: 'X', closed: true });
});
test('which stops go to the developer: not one whose page had closed or was in the background, by the note or without a cloud save coming', () => {
  for (const [stop, want] of [[{}, true], [{ cloudFile: 'X' }, true], [{ away: true }, false], [{ away: true, byNote: true }, false],
    [{ cloudFile: 'X', closed: true }, false], [{ cloudFile: 'X', away: true, byNote: true }, false],
    [{ cloudFile: 'X', away: true }, true], [null, false]])   // the system closed a tab in the background while the save came: the save may be why
    assert.equal(isSuddenStop(stop), want, JSON.stringify(stop));
});
test('the visit says in the note where it is: here, away, back, closed; nothing before it begins or after it ends', () => {
  const said = [], v = mountVisitMark({ storage: store(), id: 'a', note: { say: (id, how) => said.push(`${id} ${how}`) } });
  v.away(true); v.away(false); v.end();
  assert.deepEqual(said, []);
  v.begin({ step: 'in the game' });
  v.away(true); v.away(true); v.away(false);
  v.end({ hide: true });
  v.away(true);
  v.resume();
  v.end(); v.end();
  assert.deepEqual(said, ['a here', 'a away', 'a here', 'a closed', 'a away', 'a closed']);
});

test('the last note: a mark that was alive after the note knows better (C324: the browser had closed the note\'s database)', () => {
  for (const how of ['away', 'closed']) {
    const s = store();
    let t = 0;
    const a = mountVisitMark({ storage: s, id: 'a', now: () => t });
    a.begin({ step: 'in the game', device: 'iPhone' });
    t = 20; a.alive(['x']);                            // back on screen; its note was not kept
    const stop = mountVisitMark({ storage: s, id: 'b', now: () => 30 }).takeLastStop({ id: 'a', how, at: 10 });
    assert.equal(stop?.step, 'in the game', how);
    assert.equal(stop.away, undefined, how);
  }
});
test('the last note: a mark that itself says away is told as before, though the page closed after it', () => {
  const s = store(), a = mountVisitMark({ storage: s, id: 'a', now: () => 0 });
  a.begin({ step: 'in the game' });
  a.away(true);
  assert.deepEqual(mountVisitMark({ storage: s, id: 'b', now: () => 9 }).takeLastStop(noteOf('a', 'closed')), { step: 'in the game', at: 0, away: true });
});
// A stand-in of IndexedDB with one store: each open gives a connection that the test can close, as a browser does.
function fakeIdb() {
  const kept = new Map(), dbs = [];
  const later = (r, result) => { queueMicrotask(() => { r.result = result; r.onsuccess?.(); }); return r; };
  return { kept, dbs, open: () => {
    const db = { closed: false, close() { this.closed = true; }, transaction() {
      if (this.closed) throw new Error('InvalidStateError');
      return { commit() {}, objectStore: () => ({ get: (k) => later({}, kept.get(k)), put: (v, k) => { kept.set(k, v); return {}; } }) };
    } };
    dbs.push(db);
    return later({}, db);
  } };
}
const tick = () => new Promise((r) => setTimeout(r, 5));
test('the last note: its database closed by the browser is opened again at the next word, and the newest word is kept', async () => {
  for (const told of [true, false]) {                  // with a close event, and without one
    const idb = fakeIdb(), note = createLastNote({ idb, now: () => 7 });
    assert.equal(await note.last(), null);
    note.say('a', 'away');
    idb.dbs[0].closed = true;
    if (told) idb.dbs[0].onclose();
    note.say('a', 'here'); note.say('a', 'closed');
    await tick();
    assert.deepEqual(idb.kept.get('last'), { id: 'a', how: 'closed', at: 7 }, `close event ${told}`);
    assert.equal(idb.dbs.length, 2, 'opened once more');
  }
});
test('the last note: no database, or one that never answers, is no note', async () => {
  for (const idb of [undefined, null, { open: () => ({}) }, { open() { throw new Error('refused'); } }]) {
    const note = createLastNote({ idb: idb ?? null });
    note.say('a', 'here');
    assert.equal(await note.last(20), null);
  }
});
test('the last note: why it was not read is told (none there, a failure by its name, too slow), and nothing when it was', async () => {
  const named = (name) => Object.assign(new Error('x'), { name });
  const fails = (what) => ({ open: () => { const r = {}; queueMicrotask(() => { if (what === 'open') { r.error = named('UnknownError'); r.onerror({}); } else { r.result = { transaction: () => { if (what === 'store') throw named('NotFoundError'); return { objectStore: () => ({ get: () => { const g = { error: named('DataError') }; queueMicrotask(() => g.onerror({})); return g; } }) }; } }; r.onsuccess(); } }); return r; } });
  for (const [idb, want] of [[fakeIdb(), 'none there'], [null, 'failed (TypeError)'], [fails('open'), 'failed (UnknownError)'], [fails('store'), 'failed (NotFoundError)'], [fails('get'), 'failed (DataError)'], [{ open: () => ({}) }, 'too slow']]) {
    const note = createLastNote({ idb });
    assert.equal(await note.last(20), null, want);
    assert.equal(note.unread(), want);
  }
  const idb = fakeIdb(); idb.kept.set('last', { id: 'a', how: 'here', at: 1 });
  const note = createLastNote({ idb });
  assert.equal((await note.last()).how, 'here'); assert.equal(note.unread(), null);
});
test('the last note: one that is not the stop\'s own last word is told as such (C393), a later visit\'s on screen and the stop\'s own are not', () => {
  const gap = (last, more = () => {}) => { const s = store(); let t = 100; const a = mountVisitMark({ storage: s, id: 'a', now: () => t }); a.begin({ step: 'in the game' }); t = 200; a.alive(['x']); more(a); const v = mountVisitMark({ storage: s, id: 'c', now: () => 900 }); assert.equal(v.noteGap(), null); assert.ok(v.takeLastStop(last)); return v.noteGap(); };
  for (const how of ['here', 'away', 'closed', 'told']) assert.equal(gap({ id: 'x', how, at: 50 }), 'of an earlier visit', how);
  for (const how of ['away', 'closed']) assert.equal(gap({ id: 'a', how, at: 150 }), 'not kept to the end', how);      // alive after it (C324)
  for (const last of [{ id: 'a', how: 'here', at: 100 }, { id: 'a', how: 'away', at: 250 }, { id: 'b', how: 'here', at: 500 }, null]) assert.equal(gap(last), null, JSON.stringify(last));
  assert.equal(gap({ id: 'a', how: 'here', at: 100 }, (a) => a.away(true)), null, 'the mark itself says away');
});

test('a later visit wrote its note after the mark was last alive: the mark is an old one on the disk, judged by that visit already', () => {
  const left = (more = {}) => { const s = store(); let t = 0; const a = mountVisitMark({ storage: s, id: 'a', now: () => t }); a.begin({ step: 'in the game', ...more }); t = 100; a.alive(['x']); return s; };
  const take = (s, last) => mountVisitMark({ storage: s, id: 'c', now: () => 9000 }).takeLastStop(last);
  for (const how of ['away', 'closed', 'told']) assert.equal(take(left(), { id: 'b', how, at: 5000 }), null, how);
  assert.equal(take(left(), { id: 'b', how: 'here', at: 5000 })?.step, 'in the game', 'the later visit was on screen: a stop');
  assert.equal(take(left(), { id: 'b', how: 'closed', at: 50 })?.step, 'in the game', 'an earlier visit\'s note says nothing of this one');
  const s = store(), a = mountVisitMark({ storage: s, id: 'a', now: () => 100 });
  a.begin({ step: 'in the game' }); a.step('getting X from the cloud', { cloudFile: 'X' });
  const c = take(s, { id: 'b', how: 'closed', at: 5000 });
  assert.deepEqual([c.cloudFile, c.closed, isSuddenStop(c)], ['X', true, false], 'a cloud save was coming: it stays in the cloud, for what the visit between kept of that is not on the disk either');
});
test('a stop that is told is noted as told, so the mark that comes back from the disk is not told again', () => {
  const s = store(), said = [], note = { say: (id, how) => said.push([id, how]) };
  mountVisitMark({ storage: s, id: 'a', now: () => 0 }).begin({ step: 'in the game' });
  const onDisk = s.m.get('cm0102-visit');
  assert.ok(mountVisitMark({ storage: s, id: 'b', now: () => 50, note }).takeLastStop(noteOf('a', 'here')));
  assert.deepEqual(said, [['a', 'told']]);
  s.m.set('cm0102-visit', onDisk);
  assert.equal(mountVisitMark({ storage: s, id: 'c', now: () => 90, note }).takeLastStop({ id: 'a', how: 'told', at: 50 }), null);
  s.m.set('cm0102-visit', JSON.stringify({ ...JSON.parse(onDisk), cloudFile: 'X' }));
  const again = mountVisitMark({ storage: s, id: 'c', now: () => 90 }).takeLastStop({ id: 'a', how: 'told', at: 50 });
  assert.deepEqual([again.cloudFile, isSuddenStop(again)], ['X', false]);
  // Two tabs in a browser without Web Locks: the one that was told of plays on, and stops later (review C513).
  s.m.set('cm0102-visit', JSON.stringify({ ...JSON.parse(onDisk), seenAt: 70 }));
  assert.ok(isSuddenStop(mountVisitMark({ storage: s, id: 'c', now: () => 90 }).takeLastStop({ id: 'a', how: 'told', at: 50 })), 'alive after it was told: a stop');
  // Its line on an Android phone ("The game stopped while it was in the background") does not come a second time either.
  s.m.set('cm0102-visit', JSON.stringify({ ...JSON.parse(onDisk), android: true, away: true, cloudFile: 'X' }));
  assert.equal(closedInBackground(mountVisitMark({ storage: s, id: 'c', now: () => 90 }).takeLastStop({ id: 'a', how: 'told', at: 50 })), false);
  assert.equal(mountVisitMark({ storage: store(), id: 'd', now: () => 90, note }).takeLastStop(null), null);
  assert.equal(said.length, 2, 'no mark, no word');
});
