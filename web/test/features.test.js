// Every key of features.js has a row in web/README.md, "Features and their checks", and the row is true: each check
// file it names is in the repository, and each file is pinned by a check name the row quotes ("…", found in the file)
// or a case it names (--cases x, a case "x" of the file). So a new feature cannot land without a check that shows it on
// screen, and a check deleted or renamed fails here. A row may name a check still on its own branch, "(branch `b`, until
// YYYY-MM-DD)": it passes until that day, and only while the branch is not merged into origin/main (when git can tell).
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(WEB, '..');
const readme = readFileSync(join(WEB, 'README.md'), 'utf8');
const section = readme.split('## Features and their checks')[1]?.split('\n## ')[0] ?? '';
const rows = new Map(section.split('\n').filter((l) => /^\| `[a-z0-9-]+` \|/.test(l))
  .map((l) => [/^\| `([a-z0-9-]+)`/.exec(l)[1], l]));

// 1 when git can tell the branch is merged into origin/main, 0 when not or when it cannot tell (a shallow checkout).
const mergedIntoMain = (branch) => {
  try {
    execFileSync('git', ['merge-base', '--is-ancestor', `origin/${branch}`, 'origin/main'], { cwd: ROOT, stdio: 'ignore' });
    return true;
  } catch { return false; }
};

// The faults of one row (none: []). env: { exists(path), read(path), today: 'YYYY-MM-DD', merged(branch) }.
export function rowProblems(line, env) {
  const cell = line.split('|').at(-2) ?? '';
  const out = [];
  const files = [...cell.matchAll(/`((?:test|tests\/smoke)\/[\w.-]+\.(?:mjs|cjs|py))(?: --cases ([\w,-]+))?`( \(branch `([\w/.-]+)`(?:, until (\d{4}-\d\d-\d\d))?\))?/g)]
    .map((m) => ({ path: m[1], cases: (m[2] ?? '').split(',').filter(Boolean), branch: m[4], until: m[5], at: m.index, end: m.index + m[0].length }));
  if (!files.length) return ['no check named'];
  // The names and cases after a file, up to the next file, belong to it.
  for (const [i, f] of files.entries()) {
    const part = cell.slice(f.end, files[i + 1]?.at ?? cell.length);
    const names = [...part.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const { cases } = f;
    if (!names.length && !cases.length) out.push(`${f.path}: no check name or case quoted`);
    if (f.branch) {
      if (!f.until) out.push(`${f.path}: branch ${f.branch} with no "until" day`);
      else if (env.today > f.until) out.push(`${f.path}: branch ${f.branch} past its day ${f.until}: name the file on main`);
      if (env.merged(f.branch)) out.push(`${f.path}: branch ${f.branch} is merged: drop "(branch …)"`);
      continue;
    }
    if (!env.exists(f.path)) { out.push(`${f.path} is not in the repository`); continue; }
    const text = env.read(f.path).replace(/\\'/g, "'");
    for (const n of names) if (!text.includes(n)) out.push(`${f.path}: no check "${n}"`);
    for (const c of cases) if (!text.includes(`"${c}"`)) out.push(`${f.path}: no case ${c}`);
  }
  return out;
}

const pathOf = (p) => (p.startsWith('test/') ? join(WEB, p) : join(ROOT, p));
const ENV = {
  exists: (p) => existsSync(pathOf(p)),
  read: (p) => readFileSync(pathOf(p), 'utf8'),
  today: new Date().toISOString().slice(0, 10),
  merged: mergedIntoMain,
};

test('README has the section Features and their checks', () => assert.ok(section.length > 0));

test('every key of features.js has a row, and every row a key', () => {
  const keys = FEATURES.map((f) => f.key);
  assert.deepEqual(keys.filter((k) => !rows.has(k)), [], 'keys with no row');
  assert.deepEqual([...rows.keys()].filter((k) => !keys.includes(k)), [], 'rows with no key');
});

test('every row is true: its checks are there, with the names and cases it quotes', () => {
  const faults = [...rows].flatMap(([key, line]) => rowProblems(line, ENV).map((p) => `${key}: ${p}`));
  assert.deepEqual(faults, []);
});

// The rule itself, on made-up rows.
const FAKE = {
  exists: (p) => p === 'test/a-check.mjs' || p === 'tests/smoke/b_run.py',
  read: (p) => (p === 'test/a-check.mjs' ? "check('the list is there', ok); check('it\\'s red', ok)" : 'CASES = {"school": 1}'),
  today: '2026-12-10',
  merged: (b) => b === 'claude/done',
};
const row = (cell) => `| \`k\` | somewhere | ${cell} |`;

test('a row whose quoted check is in its file passes (an escaped quote too)', () => {
  assert.deepEqual(rowProblems(row('`test/a-check.mjs` ("the list is there", "it\'s red")'), FAKE), []);
  assert.deepEqual(rowProblems(row('`tests/smoke/b_run.py --cases school`'), FAKE), []);
});

test('a row naming an existing file with a quote that is not in it fails', () => {
  assert.deepEqual(rowProblems(row('`test/a-check.mjs` ("the Nationality list")'), FAKE), ['test/a-check.mjs: no check "the Nationality list"']);
  assert.deepEqual(rowProblems(row('`tests/smoke/b_run.py --cases jobs`'), FAKE), ['tests/smoke/b_run.py: no case jobs']);
});

test('a row naming a file and no check name fails, and one naming no file', () => {
  assert.deepEqual(rowProblems(row('`test/a-check.mjs` (the list)'), FAKE), ['test/a-check.mjs: no check name or case quoted']);
  assert.deepEqual(rowProblems(row('by hand'), FAKE), ['no check named']);
  assert.deepEqual(rowProblems(row('`test/gone-check.mjs` ("x")'), FAKE), ['test/gone-check.mjs is not in the repository']);
});

test('a branch row passes until its day, and not once merged', () => {
  assert.deepEqual(rowProblems(row('`tests/smoke/c_run.py` (branch `claude/open`, until 2026-12-14) ("x")'), FAKE), []);
  assert.equal(rowProblems(row('`tests/smoke/c_run.py` (branch `claude/open`, until 2026-12-09) ("x")'), FAKE).length, 1);
  assert.equal(rowProblems(row('`tests/smoke/c_run.py` (branch `claude/open`) ("x")'), FAKE).length, 1);
  assert.equal(rowProblems(row('`tests/smoke/c_run.py` (branch `claude/done`, until 2026-12-14) ("x")'), FAKE).length, 1);
});
