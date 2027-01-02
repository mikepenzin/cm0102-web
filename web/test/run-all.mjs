// Every check of this project on this machine, with one command (web/README.md, "Tests"; the owner, 2 January 2027: "All tests
// do here and not in GitHub"). The list, with each check's time and what it is for: checks.mjs. Linux, as root or with sudo.
//
//   node web/test/run-all.mjs                  the parts this branch changes (web or only its unit tests, native, link), each whole. What a handoff needs
//   node web/test/run-all.mjs --all            everything, whatever changed
//   node web/test/run-all.mjs native           one part or several: web (or its halves unit, angular, browser), native, link
//   node web/test/run-all.mjs scout-check.mjs vault-check     the checks named, or parts of names
//   node web/test/run-all.mjs --touched        while you work: the unit tests, and the browser checks for what changed
//
//   --base <ref>     what "changed" is compared with (origin/main)      --jobs <n>   checks side by side (4, fewer on a small machine)
//   --logs <folder>  where each check's log goes                         --list       only say what would run
//   --chromium-only  not the storage and download checks in Firefox and WebKit too (else installed at the first need, 30 s, 0.7 GB)
//
// The whole web part takes about 35 minutes, the native one 2, link 1: start it in the background. A line for each check as it
// ends; the failed ones again at the end with their FAIL lines. A browser check that fails runs once more with nothing beside it:
// if it then passes the run passes, and the last lines name it ("second try"); say so in the handoff, for it is a fault of the
// check or of the page under load. Exit code 0 passed, 1 failed, 2 could not start.
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism, homedir, tmpdir, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PARTS, RUN, CHECKS, partsOf, touchedBy } from './checks.mjs';

const TEST = dirname(fileURLToPath(import.meta.url)), WEB = join(TEST, '..'), ROOT = join(WEB, '..');
const GRACE_MS = 10_000;

// ---- Running ----

// A process and all below it: Playwright's browsers are in process groups of their own, so the group alone is not enough.
function family(pid) {
  const kids = new Map();
  for (const line of execFileSync('ps', ['-eo', 'pid=,ppid='], { encoding: 'utf8' }).trim().split('\n')) {
    const [p, parent] = line.trim().split(/\s+/).map(Number);
    kids.set(parent, [...(kids.get(parent) ?? []), p]);
  }
  const all = [pid];
  for (const p of all) all.push(...(kids.get(p) ?? []));
  return all;
}
const signal = (pids, sig) => { for (const p of pids) try { process.kill(p, sig); } catch { /* it has ended */ } };

const running = new Set();
// One task: { name, cmd: [program, ...arguments], cwd, env, limit (seconds) }. Its output goes to its log.
export function runTask(task, logs, { graceMs = GRACE_MS } = {}) {
  const log = join(logs, `${task.name.replace(/[^\w.-]+/g, '-')}.log`), fd = openSync(log, 'a'), start = Date.now();
  return new Promise((done) => {
    const child = spawn(task.cmd[0], task.cmd.slice(1), { cwd: task.cwd ?? ROOT, env: { ...process.env, ...task.env }, stdio: ['ignore', fd, fd], detached: true });
    let late = false, hard, all = [];
    const timer = setTimeout(() => {
      late = true;
      all = family(child.pid);
      signal(all, 'SIGTERM');                                   // Playwright closes its browsers on this one
      hard = setTimeout(() => signal(all, 'SIGKILL'), graceMs);
    }, task.limit * 1000);
    const end = (code, why) => {
      clearTimeout(timer); running.delete(child);
      clearTimeout(hard); signal(all, 'SIGKILL');               // what it left behind: a browser does not end with its check
      if (late) why = `stopped after its limit of ${task.limit} s`;
      if (why) writeFileSync(fd, `\n${why}\n`);
      closeSync(fd);
      done({ task, ok: code === 0 && !late, why, log, seconds: Math.round((Date.now() - start) / 1000) });
    };
    child.on('error', (e) => end(1, `could not start: ${e.message}`));
    child.on('exit', (code, sig) => end(code, sig ? `ended by ${sig}` : null));
    running.add(child);
  });
}

// The tasks side by side, in the order given: as many as fit into `room` (a task takes its `weight`, 1 by default), and never
// two of one `group`.
export function runPool(tasks, { room, run, done = () => {} }) {
  const queue = [...tasks], results = [], groups = new Set();
  let free = room, out = 0;
  return new Promise((finish) => {
    const next = () => {
      for (let i = 0; i < queue.length;) {
        const t = queue[i], weight = Math.min(t.weight ?? 1, room);
        if (weight > free) break;                               // what is first in the queue is not overtaken for ever
        if (t.group && groups.has(t.group)) { i++; continue; }
        queue.splice(i, 1); free -= weight; out++;
        if (t.group) groups.add(t.group);
        run(t).then((r) => { free += weight; out--; groups.delete(t.group); results.push(r); done(r); next(); });
      }
      if (!out && !queue.length) finish(results);
    };
    next();
  });
}

// What a log says of a failure: its FAIL lines, else its end.
export function failLines(text, most = 12) {
  const lines = text.split('\n').filter((l) => l.trim());
  const bad = lines.filter((l) => /^\s*(FAIL\b|not ok\b|\w*Error\b|.*\*\*\*(Failed|Timeout)|test .* FAILED|error(\[|:)|stopped after its limit)/.test(l) && !/# (TODO|SKIP)/i.test(l));
  return (bad.length ? bad.slice(0, most) : lines.slice(-6)).map((l) => l.slice(0, 300));
}

// ---- What to run ----

export const limitOf = (time) => Math.max(180, time * 3);
// Firefox and WebKit take up to ten times as long as Chromium for the short checks (2 January 2027: 23 to 190 s).
const timesOf = (time, other) => { const t = other ? Math.max(time, 190) : time; return { time: t, limit: limitOf(t) }; };

const names = new Map();
// Every file of web/test that a check loads, also through another: each name in quotes that is a file there.
export function helpersOf(file, seen = new Set()) {
  if (!names.has(file)) {
    const text = existsSync(join(TEST, file)) ? readFileSync(join(TEST, file), 'utf8') : '';
    names.set(file, [...text.matchAll(/['"`](?:\.\/|\.\.\/test\/)?([\w.-]+\.(?:[mc]?js|json|wasm))['"`]/g)].map((m) => m[1]).filter((n) => existsSync(join(TEST, n))));
  }
  for (const n of names.get(file)) if (!seen.has(n)) { seen.add(n); helpersOf(n, seen); }
  return seen;
}

// The environment of a browser check: a BROWSER of the shell does not reach the runs that are named as Chromium's.
export const envOf = (env, browser) => ({ ...env, BROWSER: browser });

// The result, in the one line that a handoff gives (CLAUDE.md): so what was left out is in it too.
export function lastLine(results, { say, commit, took, logs, missing = [], moved = false }) {
  const good = results.filter((r) => r.ok).length, second = results.filter((r) => r.second).length;
  return `run-all: ${good < results.length || moved ? 'FAILED' : 'PASSED'}, ${good} of ${results.length} ok${second ? `, ${second} at the second try` : ''}${missing.length ? ', without Firefox and WebKit' : ''}; ${say}; `
    + `commit ${commit}${moved ? ' (the files changed during the run: run it again)' : ''}; ${Math.floor(took / 60)} min ${took % 60} s; logs in ${logs}`;
}

const HALVES = ['unit', 'angular', 'browser'];
// What the arguments ask for: { parts: Set of unit, angular, browser, native, link; checks: [lines of checks.mjs]; say }
export function plan({ words = [], all = false, touched = false, changed = [] }) {
  const parts = new Set(), add = (p) => (p === 'web' ? HALVES : [p]).forEach((x) => parts.add(x));
  if (words.length) {
    const checks = [];
    for (const w of words) {
      if (w in PARTS || HALVES.includes(w)) { add(w); continue; }
      const found = RUN.filter((c) => c.file === w || c.file.replace(/\.[mc]js$/, '') === w);
      const like = found.length ? found : RUN.filter((c) => c.file.includes(w));
      const hand = CHECKS.find((c) => c.why && c.file.startsWith(w));
      if (!like.length) throw new Error(hand ? `${hand.file} is run by hand: ${hand.why}` : `no check, and no part, has the name ${w}`);
      checks.push(...like);
    }
    return { parts, checks: parts.has('browser') ? RUN : RUN.filter((c) => checks.includes(c)), say: words.join(', ') };
  }
  const calls = all ? Object.keys(PARTS) : partsOf(changed);
  calls.forEach(add);
  if (!touched || !parts.has('browser')) return { parts, checks: parts.has('browser') ? RUN : [], say: all ? 'everything' : `the parts this branch changes: ${calls.join(', ') || 'none'}` };
  const { checks, because } = touchedBy(changed, helpersOf);
  parts.delete('browser');
  if (!changed.some((f) => f.startsWith('web/app/') || f === 'web/build-app.mjs' || f.startsWith('web/test/app'))) parts.delete('angular');
  return { parts, checks, say: because ? `every check: ${because} is used everywhere (no line of checks.mjs names it)` : 'what the change touches. Not enough for a handoff' };
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const lines = (s) => s.split('\n').filter(Boolean);
// The files that differ from where this branch left the base, with what is not committed yet.
function changedSince(base) {
  const from = git('merge-base', base, 'HEAD');
  return [...new Set([...lines(git('diff', '--name-only', '--no-renames', from)), ...lines(git('ls-files', '--others', '--exclude-standard'))])];
}

// The commit and what is not committed, to tell whether the files changed during the run.
const state = () => createHash('sha256').update(git('rev-parse', 'HEAD')).update(git('diff', 'HEAD')).update(git('status', '--porcelain')).digest('hex');

// ---- Getting ready ----

const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
const root = process.getuid?.() === 0;
const shell = (name, script, more = {}) => ({ name, cmd: ['bash', '-c', `set -e -o pipefail\n${script}`], limit: 900, ...more });
// A folder is made ready once: the stamp, written last, holds what it was made from.
const once = (name, stamp, from, script) => (existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === from ? null : shell(name, `${script}\nprintf %s ${from} > '${stamp}'`));
const apt = (name, packages) => shell(name, `missing=""; for p in ${packages}; do dpkg -s $p >/dev/null 2>&1 || missing="$missing $p"; done
if [ -n "$missing" ]; then ${root ? '' : 'sudo -n '}apt-get update -qq; ${root ? '' : 'sudo -n '}apt-get install -y -qq --no-install-recommends $missing; fi`, { group: 'apt' });

async function main() {
  const args = process.argv.slice(2), take = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args.splice(i, 2)[1]; }, flag = (n) => { const i = args.indexOf(n); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const base = take('--base') ?? 'origin/main', logs = resolve(take('--logs') ?? join(tmpdir(), `cm-checks-${Date.now()}`));
  const room = Number(take('--jobs') ?? Math.max(1, Math.min(4, availableParallelism(), Math.floor(totalmem() / 3.5e9))));
  const all = flag('--all'), touched = flag('--touched'), list = flag('--list'), alone = flag('--chromium-only');
  const words = args.map((a) => (a.replace(/^--/, '') in PARTS ? a.replace(/^--/, '') : a));
  if (!(room >= 1) || words.some((w) => w.startsWith('-'))) throw new Error(`not understood: ${args.join(' ') || '--jobs'} (the first lines of web/test/run-all.mjs say what it takes)`);
  const p = plan({ words, all, touched, changed: words.length || all ? [] : changedSince(base) });
  const has = (x) => p.parts.has(x), browser = p.checks.length > 0, web = browser || has('unit') || has('angular'), old = p.checks.some((c) => c.old);
  const head = git('rev-parse', 'HEAD'), before = state(), dirty = git('status', '--porcelain') !== '';
  const commit = `${head.slice(0, 12)}${dirty ? ' with changes that are not committed' : ''}`;
  console.log(`run-all: ${p.say}\ncommit ${commit}; ${[...p.parts].join(', ') || 'no part whole'}; ${p.checks.length} of ${RUN.length} browser checks, ${room} side by side; logs in ${logs}`);
  if (!p.parts.size && !browser) { console.log('run-all: nothing to run for this change (--all runs everything)'); return 0; }

  let npmRoot = '', absent = [];
  if (browser || has('link')) {
    npmRoot = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    const pw = createRequire(join(npmRoot, 'x.js'))('playwright');
    absent = [...new Set(p.checks.flatMap((c) => c.browsers ?? []))].filter((b) => !alone && !existsSync(pw[b].executablePath()));
  }
  const missing = alone ? p.checks.flatMap((c) => (c.browsers ?? []).map((b) => `${c.file} in ${b}`)) : [];
  const env = { NODE_PATH: npmRoot }, OLD = resolve(process.env.CM_OLD_BROWSERS ?? join(homedir(), '.cache/cm-old-browsers'));
  const checks = p.checks.flatMap((c) => [undefined, ...(alone ? [] : c.browsers ?? [])].map((b) => ({
    name: `${c.file}${b ? ` ${b}` : ''}`, cmd: ['node', '--require', join(TEST, 'ended.cjs'), join(TEST, c.file)], again: true, weight: c.weight,
    ...timesOf(c.time, b), group: c.browsers && c.file,     // one check in two browsers has the same ports
    env: envOf({ ...env, CM_OLD_BROWSERS: OLD }, b),
  }))).sort((a, b) => b.time - a.time);
  if (list) { for (const c of checks) console.log(`  ${c.name}`); for (const m of missing) console.log(`  not run: ${m}`); return 0; }

  mkdirSync(logs, { recursive: true });
  const began = Date.now(), results = [], say = (r) => console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${String(r.seconds).padStart(5)} s  ${r.task.name}${r.why ? ` (${r.why})` : ''}`);
  const phase = async (tasks, size = room) => { const r = await runPool(tasks.filter(Boolean), { room: size, run: (t) => runTask(t, logs), done: say }); results.push(...r); return r.every((x) => x.ok); };

  const ready = await phase([
    (web || has('link')) && once('set up: npm ci in web', join(WEB, 'node_modules/.run-all'), sha(join(WEB, 'package-lock.json')), `cd '${WEB}' && npm ci --no-audit --no-fund`),
    (browser || has('angular')) && shell('set up: the Angular screens', `${has('angular') ? 'node web/build-app.mjs\n' : ''}node web/build-app.mjs --check`),
    old && once('set up: Chrome 109 and Firefox 115', join(OLD, '.run-all'), sha(join(TEST, 'oldbrowsers-check.mjs')), `mkdir -p '${OLD}'; node web/test/oldbrowsers-check.mjs --install '${OLD}'`),
    // Beside Chromium, from the Playwright that is here; its clean-up of other browsers stays off.
    absent.length && shell(`set up: ${absent.join(' and ')}`, `PLAYWRIGHT_SKIP_BROWSER_GC=1 node '${join(npmRoot, 'playwright/cli.js')}' install --with-deps ${absent.join(' ')}`, { group: 'apt' }),
    (old || has('native')) && apt('set up: system packages', [old && 'libdbus-glib-1-2', has('native') && 'build-essential cmake ninja-build libsdl2-dev python3 iproute2'].filter(Boolean).join(' ')),
  ]);
  if (ready) {
    // First what rewrites the builds (app-build --again), so no check reads them meanwhile.
    await phase([
      has('angular') && { name: 'angular: component tests', cmd: ['npx', 'ng', 'test'], cwd: join(WEB, 'app'), limit: 300, group: 'app', env: { NG_CLI_ANALYTICS: 'false' } },
      has('angular') && { name: 'angular: names in Add leagues', cmd: ['node', '--test', 'web/test/leaguesnames.test.js'], limit: 180, group: 'app' },
      has('angular') && { name: 'angular: the built screens', cmd: ['node', 'web/test/app-build.mjs', '--again'], limit: 180, group: 'app' },
      has('angular') && { name: 'angular: their size', cmd: ['node', 'web/test/app-size.mjs'], limit: 180, group: 'app' },
      has('unit') && { name: 'PC game by address, end to end', cmd: ['node', 'tests/online/pc_e2e.mjs'], limit: 180 },
    ]);
    await phase([has('unit') && { name: 'unit tests', cmd: ['npm', 'test'], cwd: WEB, limit: 900, weight: 2 }, ...checks]);
    for (const r of results.filter((x) => !x.ok && x.task.again)) {
      const again = await runTask({ ...r.task, name: `${r.task.name} second try` }, logs);
      say(again);
      if (again.ok) Object.assign(r, { ok: true, second: true }); else r.log = again.log;
    }
    await phase([has('native') && { name: 'native tests', cmd: ['python3', '-I', 'tools/ci/native_tests.py', 'build-run-all'], limit: 1800 }]);
    if (has('link')) {
      const built = await phase([shell('link: Rust tests and link-cli', 'cd desktop; cargo test -p link-core; cargo build -p link-core --bin link-cli')]);
      if (built) await phase([
        { name: 'link: end to end', cmd: ['node', 'tests/online/link_e2e.mjs', 'desktop/target/debug/link-cli'], limit: 300 },
        { name: 'link: its window', cmd: ['node', 'tests/online/link_ui_check.mjs'], limit: 300, env },
      ]);
    }
  }

  const failed = results.filter((r) => !r.ok), second = results.filter((r) => r.second), took = Math.round((Date.now() - began) / 1000);
  for (const r of failed) console.log(`\nFAILED ${r.task.name}: ${r.log}\n${failLines(readFileSync(r.log, 'utf8')).map((l) => `    ${l}`).join('\n')}`);
  console.log('');
  if (!ready) console.log('The checks did not start: what they need is not ready.');
  for (const r of second) console.log(`second try: ${r.task.name} failed once beside the others and passed alone; the first try: ${failLines(readFileSync(r.log, 'utf8'), 2).map((l) => l.trim()).join(' | ')}`);
  if (missing.length) console.log(`not run (--chromium-only): ${missing.join(', ')}`);
  if (has('link')) console.log('not run: the Windows build of CM01/02.app Link and its Rust tests there (link-app.yml, started by hand)');
  const moved = state() !== before;
  console.log(lastLine(results, { say: p.say, commit, took, logs, missing, moved }));
  return failed.length || moved ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { for (const c of running) signal(family(c.pid), 'SIGTERM'); process.exit(1); });
  main().then((code) => process.exit(code), (e) => { console.error(`run-all: ${e.message}`); process.exit(2); });
}
