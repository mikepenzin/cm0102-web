// An automatic error report names no save, data set or online game (redact.js): what the page logs goes through the real
// report (stats.js), and the body that leaves the browser is read whole. The names here are made up.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createYearLedger } from '../yearbook.js';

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
