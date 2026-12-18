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
