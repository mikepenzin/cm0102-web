// The size of the Angular screens against their budget (docs/superpowers/specs/2026-12-22-angular-foundation-design.md,
// "The budget"), in kB of brotli at quality 11, as web/deploy/stage.mjs compresses them. CI runs it; the builds first:
// node web/build-app.mjs && node web/build-app.mjs --check && node web/test/app-size.mjs
//
// A screen that misses a limit is not merged: first its Material parts give way to the page's own, then its rare parts
// are loaded when they are needed. Only the owner raises a limit.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { appIn } from '../server.mjs';

// shared was 95: raised for the preview by the orchestrator on 23 December 2026; the owner confirms it before the main site.
// Why: the career diary uses Material's menu and dialog but not its tabs, so the build splits the shared code into two files,
// which compress worse than one (97.4 kB). What a player feels, the first opening, keeps its limit.
export const LIMITS = { first: 125, shared: 100, own: 25 };
// A screen that takes the place of a plain one may weigh what that one's code did (kB, brotli) besides: { settings: 6.1 }.
export const REPLACED = {};

// The windows whose tabs are screens of their own, named after the window: hub-clubs is one of Squad Hub's (web/README.md). What
// only the tabs of one window use together counts as theirs, not as what all screens share: no one else fetches it.
export const WINDOWS = ['hub'];
const windowOf = (name) => WINDOWS.find((w) => name.startsWith(`${w}-`)) ?? name;

// Which files the screens fetch. code: the build's scripts, { name: text }, main: the entry. Read from the scripts
// themselves: browser-stats.json names some files as they were before the build's last step. names: the screens there must
// be (screens.ts); one that is not found throws, or its limits would go unchecked. start: the entry with what it imports;
// per screen: its own file with what that imports (a Set each).
export function openingsOf(code, main, names = []) {
  const named = (file, form) => [...code[file].matchAll(form)].map((m) => m[1]).filter((f) => f in code);
  // A file with all it imports at once; what it loads later (import()) is not part of its opening.
  const withImports = (file, seen = new Set()) => {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const f of named(file, /\b(?:from|import)\s*["']\.\/([\w.-]+)["']/g)) withImports(f, seen);
    return seen;
  };
  const start = withImports(main);
  // The build chooses which file holds the table of screens: main, or one that main imports.
  const opened = new Set([...start].flatMap((f) => named(f, /\bimport\(\s*["'`]\.\/([\w.-]+)["'`]/g)));
  const screens = [...opened].map((f) => ({ name: f.replace(/-[\w-]{8}\.js$/, ''), files: withImports(f) }));
  const lost = names.filter((n) => !screens.some((s) => s.name === n));
  if (lost.length) throw new Error(`not found in the build: ${lost.join(', ')}`);
  return { start, screens };
}

// weigh(file): its kB. Per screen what its first opening fetches (first) and the files that are its alone, or its window's
// (own); shared: the entry with what it imports, and what the screens of more than one window import.
export function sizesOf(code, main, weigh, names = []) {
  const { start, screens } = openingsOf(code, main, names);
  const sum = (files) => [...files].reduce((n, f) => n + weigh(f), 0);
  const users = (f) => new Set(screens.filter((s) => s.files.has(f)).map((s) => windowOf(s.name))).size;
  const shared = new Set([...start, ...screens.flatMap((s) => [...s.files].filter((f) => users(f) > 1))]);
  return { shared: sum(shared), screens: screens.map(({ name, files }) => ({ name, first: sum(new Set([...start, ...files])), own: sum([...files].filter((f) => !shared.has(f))) })) };
}

// The names of the screens a table of them (screens.ts) loads: '…/sample/sample2' is sample2.
export const screensIn = (text) => [...text.matchAll(/\bimport\(\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1].split('/').pop());

// The lines [what, kB, limit]. With one screen the split into shared and own says nothing (Material's parts are in that
// screen's own file), so those two limits hold from the second screen on.
export function budgetOf({ shared, screens }, replaced = REPLACED) {
  const lines = screens.map((s) => [`the first opening of ${s.name}`, s.first, LIMITS.first]);
  if (screens.length > 1) {
    lines.push(['what all screens share', shared, LIMITS.shared]);
    for (const s of screens) lines.push([`${s.name}'s own files`, s.own, LIMITS.own + (replaced[s.name] ?? 0)]);
  }
  return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let ok = true;
  for (const build of ['dist', 'dist-check']) {
    const dir = join(dirname(fileURLToPath(import.meta.url)), '../app', build), { main, files } = appIn(dir);
    if (!main) { console.error(`FAIL ${build} is not built: node web/build-app.mjs${build === 'dist' ? '' : ' --check'}`); process.exit(1); }
    const names = ['screens.ts', build === 'dist' ? 'extra.ts' : 'extra.check.ts'].flatMap((f) => screensIn(readFileSync(join(dir, '../src', f), 'utf8')));
    let sizes;
    try { sizes = sizesOf(Object.fromEntries(files.map((f) => [f, readFileSync(join(dir, f), 'utf8')])), main,
      (f) => brotliCompressSync(readFileSync(join(dir, f)), { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length / 1000, names); } catch (e) { console.log(`FAIL ${build}: ${e.message}`); ok = false; continue; }
    for (const [what, kb, limit] of budgetOf(sizes)) {
      console.log(`${kb <= limit ? 'ok  ' : 'FAIL'} ${build}: ${what}: ${kb.toFixed(1)} kB of ${limit}`);
      ok &&= kb <= limit;
    }
    if (!sizes.screens.length) console.log(`     ${build}: no screen yet; the shared code alone: ${sizes.shared.toFixed(1)} kB`);
  }
  console.log(ok ? 'app-size check: all ok' : 'app-size check: FAILED');
  process.exit(ok ? 0 : 1);
}
