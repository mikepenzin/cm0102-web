// What an automatic error report may say (redact.js): no name of a save or a data set (privacy.html), counts and sizes kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withoutNames, namesIn } from '../redact.js';

test('the names the page knows, and any .sav name, go; the rest of the line stays', () => {
  const names = ['Leeds United 2003.sav', 'My squads'];
  const out = withoutNames([
    'page: the vault: Leeds United 2003.sav (77 MB)',
    'page: play Leeds United 2003: the game opens it',
    'page: the vault: Databases/My squads: 20 files (20 MB)',
    'page: data set My squads came from the cloud',
    'recomp: load /user/Gone Away.sav',
    'page: season review of /user/backups/Old.Times.sav: no',
    'recomp: progress: Initialising Leagues took 3.4 s',
  ], names);
  assert.deepEqual(out, [
    'page: the vault: [a save] (77 MB)',
    'page: play [a save]: the game opens it',
    'page: the vault: Databases/[a data set]: 20 files (20 MB)',
    'page: data set [a data set] came from the cloud',
    'recomp: load /user/[a save]',
    'page: season review of /user/backups/[a save]: no',
    'recomp: progress: Initialising Leagues took 3.4 s',
  ]);
});

test('a short name is not taken out of other words', () => {
  assert.deepEqual(withoutNames(['page: the game files are in'], ['in.sav', 'a']), ['page: the game files are in']);
});

test('the names of the user folder: saves, older copies and data sets', () => {
  const tree = { '/user': ['.', '..', 'A b.sav', 'settings.txt', 'backups', 'Databases'], '/user/backups': ['A b.sav.1'], '/user/Databases': ['Set one'] };
  const FS = { readdir: (d) => { if (!tree[d]) throw new Error('no'); return tree[d]; } };
  assert.deepEqual(namesIn(FS).sort(), ['A b.sav', 'A b.sav.1', 'Set one'].sort());
  assert.deepEqual(namesIn(null), []);
});

// Review C70: the sudden stop's report goes before the game's files are there (no names known), as the server's scrub.
test('with no names known: a name with brackets before .sav, a data set and a background set', () => {
  assert.deepEqual(withoutNames([
    'page: the vault: backups/X (before edit).sav (77 MB)',
    'page: play Leeds (2).sav: the game opens it',
    'page: data set My squads chosen for the next new game, 2001/02 (now)',
    'page: backgrounds: 12 pictures (mine, background set Holiday snaps) for the game, 1280x800',
  ], []), [
    'page: the vault: backups/[a save] (77 MB)',
    'page: [a save]: the game opens it',
    'page: data set [a data set] chosen for the next new game, 2001/02 (now)',
    'page: backgrounds: 12 pictures (mine, background set [a set]) for the game, 1280x800',
  ]);
});

test('the log lines of a chosen data set and of the background pictures say what the name is', async () => {
  const { readFileSync } = await import('node:fs');
  const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(src('setspanel.js'), /log\(`page: data set \$\{set\.name\} chosen for the next new game/);
  assert.match(src('backgrounds.js'), /background set \$\{set\.name\}/);
});

test('names of training schedules, searches, tactics and zips go too (a second net)', () => {
  assert.deepEqual(withoutNames([
    'page: uploaded training/Pre season.tsh through Saved games (from My saves.zip)',
    'page: x: Wonderkids.pls and Wide.tct left',
    'userfiles: uploaded 1 training schedule',
  ], []), [
    'page: uploaded training/[a file] through Saved games (from [a file])',
    'page: x: [a file] and [a file] left',
    'userfiles: uploaded 1 training schedule',
  ]);
});

// Review C201: names with brackets.
test('names with brackets go whole: tactics, a zip, a save', () => {
  assert.deepEqual(withoutNames([
    "page: tactics in the cloud: Jose's 4-3-3 [v2].tct",
    'page: upload: Matt [backup].zip: it holds no saved game',
    'page: the vault: Matt [old].sav (1 MB)',
    'page: uploaded 3 files (from Matt [backup].zip)',
    'page: tactics: Plan [A].tct here differs from the cloud\'s: it stays as Plan [A] (2).tct',
    'page: the vault: backups/X [v2].sav (77 MB)',
  ], []), [
    'page: tactics in the cloud: [a file]',
    'page: upload: [a file]: it holds no saved game',
    'page: the vault: [a save] (1 MB)',
    'page: uploaded 3 files (from [a file])',
    "page: tactics: [a file] here differs from the cloud's: it stays as [a file]",
    'page: the vault: backups/[a save] (77 MB)',
  ]);
});

// Review C203: a line of many brackets must not make the pattern backtrack for seconds.
test('a line of many parentheses is redacted fast and comes out unchanged', () => {
  const line = `page: x ${'(a)'.repeat(40)}`;
  const start = Date.now();
  assert.deepEqual(withoutNames([line], []), [line]);
  assert.ok(Date.now() - start < 50, `took ${Date.now() - start} ms`);
});

// Review C203 (suggestion): a report is cut before it is scrubbed, so a very long line never reaches the patterns.
test('cutReport: the last 60 lines of 400 characters and a message of 500, then the scrub is quick', async () => {
  const { cutReport } = await import('../redact.js');
  const { readFileSync } = await import('node:fs');
  const long = `page: x ${'(a)'.repeat(5000)}`;
  const lines = Array.from({ length: 80 }, (_, i) => (i === 79 ? long : `line ${i}`));
  const cut = cutReport('m'.repeat(900), lines);
  assert.equal(cut.length, 61);
  assert.equal(cut[0].length, 500);
  assert.equal(cut[60].length, 400);
  assert.equal(cut[1], 'line 20');
  const start = Date.now();
  withoutNames(cut, []);
  assert.ok(Date.now() - start < 100);
  assert.match(readFileSync(new URL('../stats.js', import.meta.url), 'utf8'), /withoutNames\(cutReport\(message, lines, \{ line: 2000/, 'stats.js cuts wide, then scrubs');
});

// Review C203: a name across the 400 mark must not leave its stem: the scrub runs on the wide cut, the 400 cut after it.
test('a name across the 400 mark leaves no part of itself', async () => {
  const { cutReport } = await import('../redact.js');
  const head = 'page: tactic /user/tactics/';
  const line = `${head}${'x'.repeat(0)}`.padEnd(400 - 8, 'x').replace(/x*$/, (m) => m) + '/Jose 4-3-3.tct kept';
  assert.ok(line.indexOf('Jose') < 400 && line.indexOf('.tct') > 400, 'the name is across the mark');
  // The old order (cut, then scrub) leaves the stem; the new one (wide cut, scrub, cut) leaves none.
  assert.match(withoutNames(cutReport('m', [line]), [])[1], /Jose/);
  const [, one] = cutReport('m', withoutNames(cutReport('m', [line], { line: 2000, message: 2000 }), []).slice(1));
  assert.ok(!/Jose|4-3-3|tct/.test(one) && one.length <= 400, one.slice(-30));
});
