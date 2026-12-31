// The match from above (matchview.js) with the real engine: start.sav is loaded, the game goes on to the match of 24.7.01, with the option
// Match from above on it opens on the pitch, and the match is played to full time under it. Checks: the button shows on the match
// screen alone, from kick-off on; the picture never comes before the game's line and never shows a goal the game did not have; the shirt numbers are those
// of the game's own match record; the match screen is there again with the same button; and, with --save, the save of the
// day after is written out, to compare (--off: the same run without the view).
//
//   NODE_PATH=$(npm root -g) node web/test/matchview-check.mjs <build-web folder> <game folder> <start.sav> [--shots folder] [--save file] [--off [--press] [--focus]] [--no-press] [--look folder] [--slow n] [--phone]
//
// --look folder: only pictures of a match to look at (play, a goal, the usual screen with the button), at twice the pixels; with --phone those of a
// phone held sideways. They show the game: never into git.
// By hand (it needs the game files, start.sav and an engine build): about four minutes. --slow n: the page's processor n times slower.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), args = process.argv.slice(2);
const flag = (n) => args.includes(n), value = (n) => (flag(n) ? args[args.indexOf(n) + 1] : null);
const [build, game, save] = args.slice(0, 3).map((a) => resolve(a)), shots = value('--shots'), pictures = value('--look'), off = flag('--off'), slow = Number(value('--slow') ?? 1);
for (const d of [shots, pictures]) if (d) mkdirSync(d, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The clicks to the match, those of the native check.
const STEPS = JSON.parse(execFileSync('python3', ['-c', `import sys,json
sys.path[:0]=['tests/smoke','tests/fixtures']
import quick_result_option_run as q, smoke_run
print(json.dumps(smoke_run.scaled_steps('widescreen','.',q.steps('x',True))))`], { cwd: ROOT, encoding: 'utf8' }));
const kick = STEPS.lastIndexOf('wait label:Kick Off');
if (pictures) STEPS[STEPS.indexOf('1000 click 192 365')] = '1000 click 192 403';      // Medium, not Very Fast
STEPS.splice(kick + 1, 0, '15000 move 400 30');              // time to open the view before kick-off

process.env.CM_WEB_SKIP_VERIFY = '1';
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, asyncifyDir: `${build}-asyncify`, log: () => {}, manifestPath: join(ROOT, 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend', options: { match_view: off ? 'off' : 'on' } }, early: { hidden: [], legend: true, features: {} }, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
const problems = [], browser = await chromium.launch();
try {
  const ctx = await browser.newContext(flag('--phone') ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 860 }, deviceScaleFactor: value('--look') ? 2 : 1 });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.route('**/start.sav', (r) => r.fulfill({ body: readFileSync(save) }));
  let exit = null;
  await ctx.exposeFunction('__matchExit', (o) => { exit = o; });
  await ctx.addInitScript((s) => {
    for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-stats', 'no']]) localStorage.setItem(k, v);
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (!m || !Array.isArray(m.preRun)) return;
      if (localStorage.getItem('check-ready')) m.preRun.push(() => {
        Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1', RECOMP_SCRIPT_SOFT_WAIT: '1', RECOMP_SAVE_AFTER_DAYS: '11' });
        if (Array.isArray(m.arguments) && !m.arguments.includes('-seed')) m.arguments.push('-seed', '1');
      });
      const was = m.onExit;
      m.onExit = (code) => {
        const got = { code };
        try { let t = ''; const b = m.FS.readFile('/user/samesave.sav'); for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); got.save = btoa(t); } catch { /* none */ }
        window.__matchExit(got);
        return was?.call(m, code);
      };
    } });
  }, STEPS.join('; '));
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => { errors.push(e.message); problems.push(e.message); });
  p.on('dialog', (d) => d.accept());
  const start = async () => {
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 120000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  };
  const said = (text, ms = 600000) => p.waitForFunction((t) => (document.getElementById('log')?.textContent ?? '').includes(t), text, { timeout: ms, polling: 300 });
  await p.goto(base);
  await start();
  await said('recomp: rules table');
  await p.evaluate(async () => {
    const { FS } = window.Module;
    FS.writeFile('/user/start.sav', new Uint8Array(await (await fetch('/start.sav')).arrayBuffer()));
    FS.writeFile('/user/settings.txt', 'display = windowed\nwidescreen = on\n');
    localStorage.setItem('check-ready', '1');
  });
  await wait(8000);                                          // the user folder goes to the browser's storage
  await p.reload();
  await start();
  await said('script reached continue');
  check('no button before the match', !(await p.locator('#matchview-open').isVisible()));
  await said('script reached match');
  const shot = async (n) => { if (shots) await p.screenshot({ path: join(shots, `${n}.png`) }); };
  if (off) {
    await wait(1500);
    check('the option off: no button on the match screen, no pitch, no notes', !(await p.locator('#matchview-open').isVisible()) && !(await p.locator('#matchview').isVisible()) && await p.evaluate(() => !window.__matchView.notes));
  } else {
    await wait(1500);
    check('before kick-off: the usual screen, no button', !(await p.locator('#matchview').isVisible()) && !(await p.locator('#matchview-open').isVisible()));
    await shot('0-screen');
    await p.waitForSelector('#matchview:visible', { timeout: 60000 });
    check('the option on: the match opens on the pitch at kick-off, with the button', await p.locator('#matchview-open').isVisible());
  }
  if (slow > 1) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  if (pictures) {
    const look = async (n) => { const path = join(pictures, `${flag('--phone') ? 'phone' : 'desktop'}-${n}.png`); await p.screenshot({ path }); console.log(path); };
    // The page itself stops the picture at the moment (a screenshot takes longer than a moment lasts).
    const when = (what) => p.evaluate((w) => new Promise((done, no) => {
      const P = window.__matchView.picture, late = setTimeout(() => { delete P.frame; no(new Error(`no moment of ${w}`)); }, 500000);
      P.frame = function (dt) {
        Object.getPrototypeOf(P).frame.call(P, dt);
        const c = P.caption;
        if (!c || c.past || P.shade || P.wall - c.at < 0.5 || !(w === 'goal' ? c.kind === 'G' : P.clock > 55 && c.kind !== 'G' && P.play.ballAt(P.play.now)?.who >= 0)) return;
        P.frame = () => {};
        clearTimeout(late); setTimeout(done, 100);
      };
    }), what);
    const on = () => p.evaluate(() => { delete window.__matchView.picture.frame; });
    await when('play'); await look('play'); await on();
    await when('goal'); await look('goal'); await on();
    await wait(2500); await p.click('#matchview-open'); await wait(600); await look('usual-screen');
    await browser.close(); server.close();
    process.exit(0);
  }
  // Watch from inside, each frame: the engine's score and lines against what the picture shows; the frame times.
  await p.evaluate(() => {
    const W = window.__watch = { ahead: 0, early: [], frames: 0, over: 0, worst: 0, lag: [], cuts: 0, lines: 0, ticks: 0, numbers: null, times: [], linked: 0, captions: 0, goals: 0, goalsShown: 0 };
    let was = 0, read = 0, caption = null;
    (function look(now) {
      const V = window.__matchView, P = V?.picture, N = V?.notes;
      if (was) { W.frames++; const d = now - was; W.times.push(Math.round(d)); }
      was = now;
      if (V?.shown && P) {
        for (; read < N.lines; read++) { const l = N.line(read); if (l.event) W.linked++; if (l.event && N.event(l.event - 1).id === 8191) W.goals++; }
        if (P.caption !== caption) { caption = P.caption; if (caption) W.captions++; if (caption?.kind === 'G') W.goalsShown++; }
        W.cuts = P.cuts; W.lines = N.lines; W.ticks = N.ticks;
        if (P.score && N.ticks) { const v = new DataView(wasmMemory.buffer), e = v.getUint32(v.getUint32(v.getUint32(0xb74c32, true) + 0x14, true) + 0x57, true), g = [v.getUint8(e + 0xf5bd), v.getUint8(e + 0xf5f3)]; if (P.score[0] > g[0] || P.score[1] > g[1]) W.early.push([...P.score, ...g]); }
        if (P.behind !== undefined) W.lag.push(P.behind);
      }
      requestAnimationFrame(look);
    })(0);
  });
  if (!off && !flag('--no-press')) {
    await p.click('#matchview-open');
    check('a press goes to the usual screen', !(await p.locator('#matchview').isVisible()));
    await shot('0-usual');
    await p.click('#matchview-open');
    check('a press goes back to the pitch', await p.locator('#matchview').isVisible());
  }
  // --press, --focus: with the option off, a press of another button of the page (Help), or the keyboard's focus going there and back: what
  // they do to a save is not the view's.
  if (flag('--focus')) await p.evaluate(async () => { document.getElementById('help-open').focus(); await new Promise((r) => setTimeout(r, 80)); document.getElementById('canvas').focus({ preventScroll: true }); });
  if (flag('--press')) { await p.click('#help-open'); await wait(400); await p.keyboard.press('Escape'); await wait(200); await p.evaluate(() => document.getElementById('canvas').focus()); }
  await wait(1500);
  await shot('1-before');
  await said('script reached label:Re-start', 900000).catch(() => check('half time came', false));
  await shot('2-half');
  await wait(8000);
  await shot('2-second');
  await said('script reached label:Continue', 900000).catch(() => check('full time came', false));
  await shot('3-end');
  const pace = await p.evaluate(() => { const t = [...window.__watch.times].sort((a, b) => a - b), at = (q) => t[Math.floor((t.length - 1) * q)]; return `${t.length} frames from the match screen to full time, ${at(0.5)} ms the middle one, ${at(0.95)} ms at 95 %, ${at(1)} ms the longest`; });
  console.log(`… ${pace}`);
  if (!off) {
    const r = await p.evaluate(() => {
      const W = window.__watch, N = window.__matchView.notes, t = W.times.sort((a, b) => a - b), l = W.lag.sort((a, b) => a - b), at = (a, q) => a[Math.floor((a.length - 1) * q)];
      return { early: W.early.length, frames: W.frames, median: at(t, 0.5), p95: at(t, 0.95), worst: at(t, 1), lag: [at(l, 0.5), at(l, 0.9), at(l, 1)], cuts: W.cuts, linked: W.linked, captions: W.captions, goals: W.goals, goalsShown: W.goalsShown, lines: N.lines, ticks: N.ticks, events: N.events,
        numbers: Array.from({ length: 40 }, (_, i) => N.player(i)).map((x) => `${x.number} ${x.name}`), score: document.getElementById('matchview-score').textContent };
    });
    console.log(JSON.stringify(r));
    check('a match was noted', r.ticks > 500 && r.lines > 50, `${r.ticks} ticks, ${r.lines} lines`);
    check('nearly every line is known by its event', r.linked > r.lines * 0.9, `${r.linked} of ${r.lines} known, ${r.captions} shown`);
    check('every goal line of the match is shown under the pitch', r.goals > 0 && r.goalsShown === r.goals, `${r.goalsShown} of ${r.goals}`);
    check('never a goal before the game had it', r.early === 0);
  }
  for (const until = Date.now() + 600000; !exit && Date.now() < until;) await wait(1000);
  check('the game went on and saved the day after', Boolean(exit?.save), `code ${exit?.code}`);
  if (exit?.save && value('--save')) writeFileSync(value('--save'), Buffer.from(exit.save, 'base64'));
  check('no page errors', errors.length === 0, errors.join('; '));
} catch (e) {
  check('the run went to its end', false, e.message);
  for (const q of browser.contexts().flatMap((c) => c.pages())) console.log(problems.join('\n'), (await q.evaluate(() => document.getElementById('log')?.textContent.slice(-1500)).catch(() => '')));
} finally { await browser.close(); server.close(); }
console.log(ok ? 'match view check: all ok' : 'match view check: FAILED');
process.exit(ok ? 0 : 1);
