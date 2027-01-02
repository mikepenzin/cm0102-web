// The list of the checks (checks.mjs) against the files and the workflows, and the command that runs them (run-all.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKS, PARTS, RUN, UNIT_ONLY, matches, partsOf, touchedBy } from './checks.mjs';
import { envOf, failLines, helpersOf, lastLine, limitOf, plan, runPool, runTask } from './run-all.mjs';

const TEST = dirname(fileURLToPath(import.meta.url)), ROOT = join(TEST, '../..'), FLOWS = join(ROOT, '.github/workflows');
const files = (names) => names.map((c) => c.file ?? c).sort();
const named = (...n) => n.sort();

test('every check file is in the list, once, and every line of it is a file', () => {
  const here = readdirSync(TEST).filter((f) => /-check\.[mc]?js$/.test(f));
  assert.deepEqual(files(CHECKS), here.sort(), 'a new check needs its line in web/test/checks.mjs');
});
test('a line has its time and what it is for, or why it is run by hand', () => {
  for (const c of CHECKS) {
    if (c.why) assert.ok(c.why.length > 5 && !c.time && !c.touches, c.file);
    else assert.ok(c.time > 0 && c.touches.length, c.file);
  }
});
test('what a check is for is there', () => {
  const below = (d) => readdirSync(join(ROOT, d), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => `${d}/${e.name}`);
  const known = [...below('web'), ...below('web/test')];
  for (const p of [...RUN.flatMap((c) => c.touches), ...UNIT_ONLY]) assert.ok(p.includes('*') ? known.some((f) => matches(f, p)) : existsSync(join(ROOT, p)), p);
});
test('the workflow for an emergency runs the same checks', () => {
  const flow = [...readFileSync(join(FLOWS, 'web.yml'), 'utf8').matchAll(/^ +checks: (.+)$/gm)].flatMap((m) => m[1].split(' '));
  assert.deepEqual(flow.sort(), files(RUN));
  const vault = [...new Set(readFileSync(join(FLOWS, 'vault-browsers.yml'), 'utf8').match(/[\w-]+-check\.[mc]js/g))];
  assert.deepEqual(vault.sort(), files(RUN.filter((c) => c.browsers)));
});
test('no test run starts by itself at GitHub (the owner, 2 January 2027)', () => {
  // These two do: the site's pages, and the join of an online game at a push to a branch kept for it.
  const alone = ['online-release-join.yml', 'pages.yml'], own = [];
  for (const f of readdirSync(FLOWS).filter((n) => /\.ya?ml$/.test(n))) {
    const on = /^on:\n((?: .*\n|\n)+)/m.exec(readFileSync(join(FLOWS, f), 'utf8'))?.[1] ?? '';
    const starts = [...on.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
    if (starts.join() !== 'workflow_dispatch') own.push(f);
  }
  assert.deepEqual(own.sort(), alone);
});

// The files outside web/ that a text names: what is in quotes, a folder for a name that is put together.
const outside = (text) => [...text.replace(/^\s*\/\/.*$/gm, '').matchAll(/['"`](?:\.\.\/)*([\w.-]+(?:\/[\w.-]+)*\/?)/g)].map((m) => m[1])
  .map((p) => (existsSync(join(ROOT, p)) ? p : p.includes('/') ? `${dirname(p)}/` : '')).filter((p) => p && !p.includes('..') && /^(?!web\/|\.)[\w-]+\//.test(p) && existsSync(join(ROOT, p)));
test('a change of a file outside web/ that a unit test reads runs the unit tests (review C705)', () => {
  const calls = (f) => plan({ changed: [f] }).parts.has('unit');
  // Read by the tests on 2 January 2027, as the system saw it (strace): also by the tools they start, which no text here names.
  for (const f of ['src/recomp_rt/win/options_screen.c', 'src/recomp_rt/win/rules_list.h', 'src/recomp_rt/host/web.c', 'src/recomp_rt/rt_layout.h', 'src/cm3/key_ids_table.c',
    'docs/admin-mcp.md', 'docs/admin-mcp-coverage.md', 'docs/research/rules-0.6.0/eng.tsv', 'docs/web-port/bosman-base.txt', 'skills/cm0102-admin-stats/SKILL.md', 'server/src/filter.ts',
    'tools/research/merge_leagues/save_sites.py', 'tools/seasons/a.py', 'tools/clean_files/manifest.tsv', 'tests/smoke/a_run.py', 'tests/online/vectors/game-packets.json', 'LICENSE', '.gitignore']) assert.ok(calls(f), f);
  const tests = readdirSync(TEST).filter((f) => f.endsWith('.test.js') && f !== 'checks.test.js');
  const named = new Map(tests.flatMap((f) => [f, ...helpersOf(f)]).flatMap((f) => outside(readFileSync(join(TEST, f), 'latin1')).map((p) => [p, f])));
  assert.ok(named.size >= 12 && named.has('src/recomp_rt/win/options_screen.c') && named.has('skills/'), [...named.keys()].join(' '));
  for (const [p, f] of named) assert.ok(calls(p.endsWith('/') ? `${p}x` : p) || PARTS.unit.paths.some((q) => q.startsWith(`${p.replace(/\/$/, '')}/`)), `${f} reads ${p}: it needs its place in PARTS.unit (checks.mjs)`);
  assert.deepEqual([...plan({ changed: ['src/a.c'] }).parts], ['unit', 'native']);
  assert.deepEqual(plan({ touched: true, changed: ['src/a.c'] }).checks, []);
});
test('the last line says what was left out (review C706)', () => {
  const r = { ok: true, task: { name: 'a' } }, more = { say: 'the parts this branch changes: web', commit: 'abc', took: 61, logs: '/l' };
  assert.equal(lastLine([r, r], more), 'run-all: PASSED, 2 of 2 ok; the parts this branch changes: web; commit abc; 1 min 1 s; logs in /l');
  assert.match(lastLine([r, { ...r, second: true }], { ...more, missing: ['x in webkit'] }), /^run-all: PASSED, 2 of 2 ok, 1 at the second try, without Firefox and WebKit; /);
  assert.match(lastLine([r, { ...r, ok: false }], more), /^run-all: FAILED, 1 of 2 ok; /);
  assert.match(lastLine([r], { ...more, moved: true }), /^run-all: FAILED, .*the files changed during the run/);
});
test('a BROWSER of the shell does not reach the runs named as Chromium\'s', () => inFolder(async (d) => {
  process.env.BROWSER = 'firefox';
  try {
    const run = async (b) => { const r = await runTask(node(`b${b}`, 'console.log(String(process.env.BROWSER))', { env: envOf({}, b) }), d); return readFileSync(r.log, 'utf8').trim(); };
    assert.deepEqual([await run(), await run('webkit')], ['undefined', 'webkit']);
  } finally { delete process.env.BROWSER; }
}));

test('the parts a change calls for', () => {
  assert.deepEqual(partsOf(['web/vault.js']), ['web']);
  assert.deepEqual(partsOf(['src/recomp_rt/host/net.c']), ['unit', 'native']);
  assert.deepEqual(partsOf(['web/online.mjs']), ['web', 'link']);
  assert.deepEqual(partsOf(['web/web.cmake', 'desktop/Cargo.toml']), ['web', 'native', 'link']);
  assert.deepEqual(partsOf(['docs/research/a-note.md', 'docs/codereview/x.md', 'CLAUDE.md']), []);
  assert.deepEqual(partsOf(['docs/research/function-map/a.md']), ['native']);
  assert.deepEqual(partsOf(['docs/research/round-names.tsv']), ['native']);
  const whole = plan({ changed: ['web/info.js'] });
  assert.deepEqual([...whole.parts], ['unit', 'angular', 'browser']);
  assert.equal(whole.checks, RUN);
  assert.deepEqual([...plan({ all: true }).parts], ['unit', 'angular', 'browser', 'native', 'link']);
  assert.equal(plan({ changed: ['README.md'] }).parts.size, 0);
});
test('--touched: what a change touches, and everything for a file used everywhere', () => {
  const of = (...changed) => files(touchedBy(changed, helpersOf).checks);
  assert.deepEqual(of('web/planner.js'), ['planner-check.mjs']);
  assert.deepEqual(of('web/info.js', 'web/move.js'), named('info-check.mjs', 'move-check.mjs'));
  for (const f of ['web/loader.js', 'web/index.html', 'web/server.mjs', 'web/a-new-file.js']) assert.deepEqual(of('web/info.js', f), files(RUN), f);
  assert.deepEqual(of('web/test/tour-check.mjs'), ['tour-check.mjs']);
  assert.deepEqual(of('web/test/planner-fake.mjs'), named('hub-look-check.mjs', 'oldbrowsers-check.mjs', 'planner-check.mjs', 'tabs-check.mjs'));
  assert.ok(of('web/test/fake-emscripten.js').length > 20, 'the stand-in engine, which demo-site.mjs copies by its name');
  assert.deepEqual(of('web/deploy/packs.mjs'), ['packed-check.mjs']);
  assert.deepEqual(of('web/README.md', 'web/deploy/stage.mjs', 'web/test/vault.test.js', 'web/test/colours-check.mjs', 'docs/a.md', 'src/a.c'), []);
  const unit = plan({ touched: true, changed: ['web/info.js'] });
  assert.deepEqual([[...unit.parts], files(unit.checks)], [['unit'], ['info-check.mjs']]);
  assert.ok(plan({ touched: true, changed: ['web/app/src/poll/poll.ts'] }).parts.has('angular'));
});
test('checks and parts by name', () => {
  const p = plan({ words: ['scout-check', 'vault-check.cjs'] });
  assert.deepEqual([p.parts.size, files(p.checks)], [0, ['scout-check.mjs', 'vault-check.cjs']]);
  assert.deepEqual(files(plan({ words: ['careers'] }).checks), ['careers-account-check.mjs', 'careers-check.mjs']);
  assert.deepEqual([...plan({ words: ['native'] }).parts], ['native']);
  assert.throws(() => plan({ words: ['colours-check'] }), /by hand: needs the real engine/);
  assert.throws(() => plan({ words: ['nothing-such'] }), /no check/);
});

const inFolder = async (f) => { const d = mkdtempSync(join(tmpdir(), 'cm-run-')); try { await f(d); } finally { rmSync(d, { recursive: true, force: true }); } };
const node = (name, code, more = {}) => ({ name, cmd: [process.execPath, '-e', code], limit: 30, ...more });

test('a check that passes, fails, cannot start: its log and the lines that say why', () => inFolder(async (d) => {
  const good = await runTask(node('good', 'console.log("ok   all well")'), d);
  assert.deepEqual([good.ok, readFileSync(good.log, 'utf8')], [true, 'ok   all well\n']);
  const bad = await runTask(node('bad', 'console.log("ok   one\\nFAIL two: 3\\nok   four"); process.exit(1)'), d);
  assert.deepEqual([bad.ok, failLines(readFileSync(bad.log, 'utf8'))], [false, ['FAIL two: 3']]);
  const none = await runTask({ name: 'none', cmd: ['/nowhere/at-all'], limit: 5 }, d);
  assert.ok(!none.ok && /could not start/.test(none.why));
  const killed = await runTask(node('killed', 'process.kill(process.pid, "SIGKILL")'), d);
  assert.ok(!killed.ok && /SIGKILL/.test(killed.why));
}));
test('a check over its limit is stopped with all it started, also in a group of its own and deaf to the first signal', () => inFolder(async (d) => {
  const child = 'process.on("SIGTERM",()=>{});setInterval(()=>{},1e3);console.log("child "+process.pid)';
  const r = await runTask(node('hangs', `process.on("SIGTERM",()=>{});require("child_process").spawn(process.execPath,["-e",${JSON.stringify(child)}],{detached:true,stdio:"inherit"});setInterval(()=>{},1e3)`, { limit: 2 }), d, { graceMs: 300 });
  const text = readFileSync(r.log, 'utf8'), pid = Number(/child (\d+)/.exec(text)[1]);
  assert.ok(!r.ok && /stopped after its limit of 2 s/.test(text), text);
  assert.deepEqual(failLines(text), ['stopped after its limit of 2 s']);
  for (let i = 0; i < 50; i++) { try { process.kill(pid, 0); } catch { return; } if (/^State:\s+Z/m.test(readFileSync(`/proc/${pid}/status`, 'utf8'))) return; await new Promise((ok) => setTimeout(ok, 50)); }
  process.kill(pid, 'SIGKILL');
  assert.fail('what the check started still runs');
}));
test('a check that waits for what can never come has failed, though node ends with 0', () => inFolder(async (d) => {
  const ended = join(TEST, 'ended.cjs'), stuck = '(async () => { console.log("ok   one"); await new Promise(() => {}); process.exit(0); })()';
  const bare = await runTask(node('bare', stuck), d);
  assert.ok(bare.ok, 'node alone calls it a pass');
  const r = await runTask({ name: 'stuck', cmd: [process.execPath, '--require', ended, '-e', stuck], limit: 30 }, d);
  assert.deepEqual([r.ok, failLines(readFileSync(r.log, 'utf8')).length], [false, 1]);
  assert.ok((await runTask({ name: 'whole', cmd: [process.execPath, '--require', ended, '-e', 'setTimeout(() => process.exit(0), 50)'], limit: 30 }, d)).ok);
}));
test('side by side: never more than there is room for, never two of a group, each once', async () => {
  let now = 0, most = 0; const groups = new Set(), order = [];
  const tasks = [{ name: 'a', weight: 2 }, { name: 'b', group: 'g' }, { name: 'c', group: 'g' }, { name: 'd' }, { name: 'e', weight: 9 }, { name: 'f' }];
  const results = await runPool(tasks, { room: 3, run: async (t) => {
    const w = Math.min(t.weight ?? 1, 3); now += w; most = Math.max(most, now); order.push(t.name);
    assert.ok(!t.group || !groups.has(t.group)); groups.add(t.group);
    await new Promise((r) => setTimeout(r, 10));
    groups.delete(t.group); now -= w;
    return { task: t, ok: true };
  } });
  assert.equal(most, 3);
  assert.deepEqual(order.toSorted(), ['a', 'b', 'c', 'd', 'e', 'f']);
  assert.equal(results.length, 6);
  assert.deepEqual(await runPool([], { room: 3 }), []);
});
test('the limit is three times the time, and never under three minutes', () => assert.deepEqual([limitOf(5), limitOf(1000)], [180, 3000]));
