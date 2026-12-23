// An automatic error report names no save, data set or online game (redact.js): what the page logs goes through the real
// report (stats.js), and the body that leaves the browser is read whole. The names here are made up.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createYearLedger } from '../yearbook.js';
import { withoutNames } from '../redact.js';
import { mountVisitMark } from '../lastvisit.js';
import { createStats } from '../stats.mjs';
import { scrubReports } from '../scrub-reports.mjs';

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.document = { visibilityState: 'visible' };
globalThis.addEventListener = () => {};
const sent = [];
globalThis.fetch = async (path, o) => { sent.push({ path, body: JSON.parse(o.body) }); return { ok: true }; };

const SAVES = ['Zorro.sav', "Zorro's Quxland (2).sav", 'Quxland, Zorro. 2003 [old].sav'];
// names: what the page knows of the user folder at that moment (none: the saves are gone, or the engine is).
async function reportOf(lines, { names = [], message = 'RuntimeError: unreachable' } = {}) {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    const { startStats, setStatsAllowed } = await import('../stats.js');
    setStatsAllowed(true);
    startStats({ info: { stats: { mode: 'optin' } }, state: () => null, names: () => names }).report(message, lines, 'fail');
    await new Promise((r) => setImmediate(r));
    return sent.filter((s) => s.path === '/api/report').at(-1).body;
  } finally { mock.timers.reset(); }
}
const clean = (body, what) => assert.doesNotMatch(JSON.stringify(body), /zorro|quxland/i, what);

test('the year ledger\'s lines of saves it could not read: no name in the report, known to the page or not', async () => {
  const lines = [];
  const FS = { readdir: (d) => (d === '/user' ? ['.', '..', ...SAVES] : []), stat: () => ({ size: 5, mtime: new Date(0), mode: 0o100644 }), isDir: () => false, isFile: () => true,
    analyzePath: () => ({ exists: true }), lookupPath: () => ({ node: {} }) };
  let n = 0;
  const ledger = createYearLedger({ FS, dir: '/user', storage: localStorage, now: () => 0, log: (l) => lines.push(l),
    readBlob: async (fs, path) => { if (n++ === 0) throw new Error(`${path}: gone`); return path; }, openLight: async () => { throw new Error('no career'); } });
  await ledger.refresh();
  assert.equal(lines.filter((l) => SAVES.some((s) => l.includes(s))).length, SAVES.length, `the log names each save: ${lines.join(' | ')}`);
  for (const names of [[], SAVES]) {
    const body = await reportOf(lines, { names });
    assert.match(JSON.stringify(body), /year ledger: \[a save\]: no career read/, 'the line itself stays');
    clean(body, names.length ? 'names known' : 'names not known');
  }
});

test('several saves in one line, and in the message: none stays when the page does not know them', async () => {
  const body = await reportOf([
    `page: the browser's storage no longer has ${SAVES.join(', ')}`,
    `page: downloaded ${SAVES[0]} for the PC game as ${SAVES[1]}: 3 merged parts split into 3 files`,
    `page: ${SAVES[0]} changed here and elsewhere: the other version is ${SAVES[1]}`,
    'page: 12 files (3 MB)',
  ], { message: `the browser's storage no longer has ${SAVES.join(', ')}` });
  clean(body);
  assert.match(JSON.stringify(body), /for the PC game as \[a save\]: 3 merged parts split/, 'the rest of a line stays');
  assert.match(JSON.stringify(body), /page: 12 files \(3 MB\)/);
});

// The online game's name and the career's (its save without ".sav") have no shape to know them by: the lines leave them out.
test('Host again and Resume log no name of the online game or its career', () => {
  const src = readFileSync(new URL('../onlineui.js', import.meta.url), 'utf8');
  const lines = [...src.matchAll(/log\(`page: online: (?:host again|resume)[^\n]*/g)].map((m) => m[0]);
  assert.equal(lines.length, 5);
  for (const l of lines) assert.doesNotMatch(l, /\b[gr]\.(name|game|career)\b/, l);
});

// Review C403, C404: the engine's own lines (src/recomp_rt/win: net_lobby.c, invite.c, savename.c, play.c) name the online
// game, its host and a save without ".sav". Each as it is written, with what has to stay of it.
const ENGINE_LINES = [
  ['recomp: lobby: this game hosts "Zorro "the" league"', 'recomp: lobby: this game hosts "[an online game]"'],
  ['recomp: lobby: list row "Zorro league" from 10.0.0.7', 'recomp: lobby: list row "[an online game]" from 10.0.0.7'],
  ['recomp: lobby: list leaves "Quxland PC" from 10.0.0.7', 'recomp: lobby: list leaves "[an online game]" from 10.0.0.7'],
  ['recomp: invite: ABCD2345 is "Zorro league", hosted by Quxland, Z., version 0.8.1, with a password', 'recomp: invite: ABCD2345 is "[an online game]", version 0.8.1, with a password'],
  ['recomp: invite: Join "Zorro league"', 'recomp: invite: Join "[an online game]"'],
  ['recomp: invite: Join "0.0.0.3"', 'recomp: invite: Join "0.0.0.3"'],
  ['recomp: invite: the list shows no row for ABCD2345', 'recomp: invite: the list shows no row for ABCD2345'],
  ['recomp: save name suggested: Quxland 2003-05-11', 'recomp: save name suggested: [a save]'],
  ['recomp: play: Zorro (Restore Network Game "Quxland: 2"): waiting for the start screen', 'recomp: play: [a save] (Restore Network Game): waiting for the start screen'],
  ['recomp: play: Zorro 2003: the File entry did not take the name', 'recomp: play: [a save]: the File entry did not take the name'],
  // The host's Options box (options_screen.c; review C411): the human managers, often real names.
  ['recomp: options box: Zorro Quxland ping 41 ms', 'recomp: options box: [a manager] ping 41 ms'],
  ['recomp: options box: Zorro ping Quxland ping ...', 'recomp: options box: [a manager] ping ...'],
  ['recomp: options box: New manager ping ...', 'recomp: options box: New manager ping ...'],
  ['recomp: options box: Kick Zorro Quxland? Their club goes on holiday.', 'recomp: options box: Kick [a manager]? Their club goes on holiday.'],
  ['recomp: options box: Kick Zorro? Their clubs go on holiday.', 'recomp: options box: Kick [a manager]? Their clubs go on holiday.'],
  ['recomp: options box: Kick this new human manager? They have no club yet.', 'recomp: options box: Kick this new human manager? They have no club yet.'],
  ['recomp: options box: Kick Zorro: Quxland: gone already', 'recomp: options box: Kick [a manager]: gone already'],
  ['recomp: options box: Kick Zorro Quxland: yes', 'recomp: options box: Kick [a manager]: yes'],
  ['recomp: options box: Kick Zorro Quxland: no', 'recomp: options box: Kick [a manager]: no'],
  ['recomp: options box: rules of this game: fixed', 'recomp: options box: rules of this game: fixed'],
  ["recomp: play: the game's file name is Zorro 2003 again; Exit Game asks to save", "recomp: play: the game's file name is [a save] again; Exit Game asks to save"],
];
test('the engine\'s lines: no name of an online game, its host or a save; the rest stays', async () => {
  const lines = ENGINE_LINES.map(([l]) => l);
  // The page knows the online save, whose name is not the game's; the last visit's tail counts repeated lines.
  const body = await reportOf([...lines, `${lines[0]} (3 times in a row)`, `${lines[7]} (3 times in a row)`], { names: ['Zorro league (online).sav'] });
  clean(body);
  assert.deepEqual(body.log, [...ENGINE_LINES.map(([, l]) => l), `${ENGINE_LINES[0][1]} (3 times in a row)`, `${ENGINE_LINES[7][1]} (3 times in a row)`]);
  assert.deepEqual(withoutNames(body.log), body.log, 'the server\'s pass changes nothing more');
  // A ping line with no "ping" left has nothing to know it by; no line is cut before its names are out (C405).
  for (const l of lines.filter((x) => !/ ping /.test(x))) assert.doesNotMatch(withoutNames([l.slice(0, l.search(/Zorro|Quxland/) + 9)])[0] ?? '', /zorro|quxland/i, `cut in the name: ${l}`);
});

// Review C405: the mark of a visit cut the step and the lines before it took the names out.
test('a visit\'s mark keeps no beginning of a long name, in its step or its last lines', () => {
  const name = `Zorro ${'x'.repeat(110)}.sav`, kept = new Map();
  const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  const visit = mountVisitMark({ storage, id: 'a', scrub: (l) => withoutNames(l) });
  visit.begin();
  visit.step(`getting ${name} from the cloud`);
  visit.alive([`page: ${'y'.repeat(250)}: ${name} kept`, `page: ${name}: ${name} and ${name}`, 'same', 'same']);
  const last = mountVisitMark({ storage, id: 'b' }).takeLastStop();
  assert.equal(last.step, 'getting [a save] from the cloud');
  assert.doesNotMatch(JSON.stringify(last.tail), /zorro/i);
  assert.equal(last.tail.at(-1), 'same (2 times in a row)');
  assert.ok(last.tail.every((l) => l.length <= 330));
});

test('the server takes names out before it cuts, and shows an older report without them', async () => {
  const files = new Map(), store = { get: async (k) => files.get(k) ?? null, put: async (k, b) => { files.set(k, b); return true; }, list: async () => [], delete: async () => {} };
  const stats = createStats({ store, log: () => {} });
  await stats.ready;
  const user = { sub: '7300041' }, name = `Zorro ${'x'.repeat(100)}.sav`;
  const { key } = await stats.report({ message: `${'m'.repeat(450)}: ${name}`, log: [`page: ${'y'.repeat(350)}: ${name} kept`] }, user, '', { account: true });
  const at = JSON.parse(files.get(key).toString());
  clean(at);
  assert.ok(at.message.length <= 500 && at.log[0].length <= 400);
  // Stored by a server of before.
  files.set(key, Buffer.from(JSON.stringify({ ...at, message: 'gone: Zorro.sav', log: ['recomp: lobby: this game hosts "Zorro"'] })));
  clean(await stats.reportFile(key), 'shown');
  // A report the player sent stays as they sent it.
  files.set(key, Buffer.from(JSON.stringify({ ...at, sent: true, log: ['recomp: lobby: this game hosts "Zorro"'] })));
  assert.match((await stats.reportFile(key)).log[0], /Zorro/);
});

test('scrub-reports.mjs cleans these lines in the reports already stored; a second run changes nothing', async () => {
  const key = 'reports/2026-12-01/1764547200000-aaaaaa.json', files = new Map([[key, JSON.stringify({ id: 'a:1', message: 'x', log: ENGINE_LINES.map(([l]) => l) })]]);
  const store = { list: async () => [{ key }], getWithEtag: async (k) => (files.has(k) ? { body: files.get(k), etag: 'e' } : null), put: async (k, b) => { files.set(k, b.toString()); return true; } };
  assert.equal((await scrubReports(store, { write: true, log: () => {} })).written, 1);
  assert.deepEqual(JSON.parse(files.get(key)).log, ENGINE_LINES.map(([, l]) => l));
  assert.equal((await scrubReports(store, { write: true, log: () => {} })).written, 0);
});

test('the engine\'s patterns are quick on a long line', () => {
  const long = (head, x) => `recomp: ${head}${x.repeat(2000 / x.length)}`;
  const lines = ['lobby: list row "', 'invite: ABCD2345 is "', 'invite: Join "', 'save name suggested: ', 'play: ', 'play: the game\'s file name is ', 'options box: ', 'options box: Kick '].flatMap((h) => [long(h, '"'), long(h, ': '), long(h, ' (2 times'), long(h, ', version '), long(h, ' ping '), long(h, '? Their ')]);
  const from = Date.now();
  withoutNames(lines);
  assert.ok(Date.now() - from < 500, `${Date.now() - from} ms`);
});
