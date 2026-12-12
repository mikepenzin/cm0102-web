// The game's Open folder button in the browser (loader.js OPEN_FOLDER): the page knows of a press only by the engine's
// log line (options_screen.c open_save_folder), so the line and the page's pattern must stay in step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('the engine logs each Open folder press in one line, through open_save_folder', () => {
  const c = read('src/recomp_rt/win/options_screen.c');
  assert.match(c, /fprintf\(stderr, "recomp: open folder %s: %s\\n", dir, ok \? "started" : "failed"\);/);
  // Both buttons (Load Game and the Save folder row) go through it, and nothing else calls host_open_folder.
  assert.equal((c.match(/host_open_folder\(/g) ?? []).length, 1);
  assert.ok((c.match(/open_save_folder\(/g) ?? []).length >= 3, 'the function and its two callers');
});

test('the page\'s pattern takes that line, and no other', () => {
  const m = /^const OPEN_FOLDER = (\/.+\/);$/m.exec(read('web/loader.js'));
  assert.ok(m, 'loader.js has const OPEN_FOLDER = /…/;');
  const re = eval(m[1]);                                  // a regex literal of our own source
  assert.ok(re.test('recomp: open folder /user: failed'));
  assert.ok(re.test('recomp: open folder /user/My saves: started'));
  assert.ok(!re.test('page: recomp: open folder /user: failed'));
  assert.ok(!re.test('recomp: open folder list of /user: 3'));
  assert.ok(!re.test('recomp: open folder /user: failed and more'));
});
