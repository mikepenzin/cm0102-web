// The 2D match (matchview.js) with the real engine: start.sav is loaded, the game goes on to the match of 24.7.01, with the option
// 2D match on it opens on the pitch, and the match is played to full time under it. Checks: the button shows on the match
// screen alone, from kick-off on; every commentary line of the game stands under the pitch before the next one comes; the picture never shows a goal
// before its line; the figures are those of the game's Last 5 Mins and Match Stats; a press on the pitch makes it large and does not reach the game; the other tabs
// have no pitch; and, with --save, the save of the
// day after is written out, to compare (--off: the same run without the view).
//
//   NODE_PATH=$(npm root -g) node web/test/matchview-check.mjs <build-web folder> <game folder> <start.sav> [--shots folder] [--save file] [--off [--press] [--focus] [--tabs]] [--time] [--no-press] [--look folder] [--speed fastest|fast|medium|slowest] [--canvas] [--view 2560x1600] [--slow n] [--phone]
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
const speed = value('--speed') ?? (pictures ? 'medium' : 'fast');
STEPS[STEPS.indexOf('1000 click 192 365')] = `1000 click 192 ${{ fastest: 327, fast: 365, medium: 403, slowest: 460 }[speed]}`;
STEPS.splice(kick + 1, 0, '15000 move 400 30');              // time to open the view before kick-off

// What is on the pitch: a disc for each man of the picture and no other (one sent off or taken off leaves none behind), each with his number, and the grass drawn once.
const discs = () => {
  const V = window.__matchView, q = document.getElementById('matchview-pitch'), men = [...q.querySelectorAll('g[transform]')];
  return { men: men.length, places: V.picture.places().length, numbers: men.filter((m) => /^\d+$/.test(m.querySelector('text').textContent)).length, stripes: q.firstChild.querySelectorAll(':scope > rect').length };
};
process.env.CM_WEB_SKIP_VERIFY = '1';
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, asyncifyDir: `${build}-asyncify`, log: () => {}, manifestPath: join(ROOT, 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend', options: { match_view: off ? 'off' : 'on' } }, early: { hidden: [], legend: true, features: {} }, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
const problems = [], browser = await chromium.launch();
try {
  const ctx = await browser.newContext(flag('--phone') ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: value('--view') ? { width: Number(value('--view').split('x')[0]), height: Number(value('--view').split('x')[1]) } : { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  if (flag('--canvas')) { await ctx.route('**/files.json', async (r) => { const a = await r.fetch(), j = await a.json(); await r.fulfill({ response: a, json: { ...j, channel: 'preview' } }); }); await ctx.addInitScript(() => localStorage.setItem('cm0102-pitch-canvas', '1')); }          // the drawing on canvases, the preview's switch (matchview.js flatTest)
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
  // What the engine's script cannot answer: Tactics after an injury or a red card, and the captain. Answered when the match has stood still for four seconds, and said here.
  let stood = '', since = Date.now(), asking = true;
  const answers = (async () => {
    while (asking && !p.isClosed()) {
      await wait(500);
      const s = await p.evaluate(() => {
        if (!window.wasmMemory) return null;
        const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), d = v.getUint32(0xb74c4c, true) + 0xba95e, on = []; if (!top || !d) return null;
        for (let w = d; w < d + 1200 * 0x18c; w += 0x18c) { if ((v.getUint32(w + 0x0c, true) & 3) !== 3) continue; let t = ''; for (let e = w + 0x80; e < w + 0x18c && v.getUint8(e); e++) t += String.fromCharCode(v.getUint8(e)); t = t.replace(/\s+/g, ' ').trim(); if (t) on.push([t, (v.getInt32(w + 0x10, true) + v.getInt32(w + 0x18, true)) >> 1, (v.getInt32(w + 0x14, true) + v.getInt32(w + 0x1c, true)) >> 1]); }
        const r = document.getElementById('canvas').getBoundingClientRect(), fn = v.getUint32(top, true);
        return { fn: fn.toString(16), state: fn === 0x718e90 ? v.getInt32(top + 0x1c, true) : -1, lines: window.__matchView?.notes?.lines ?? 0, ticks: window.__matchView?.notes?.ticks ?? 0, on, box: [r.left, r.top, r.width / 1280, r.height / 800] };
      }).catch(() => null);
      if (!s || !inMatch()) { since = Date.now(); continue; }
      const now = [s.fn, s.state, s.lines, s.ticks].join(); if (now !== stood) { stood = now; since = Date.now(); continue; }
      if (Date.now() - since < 4000) continue;
      const yes = s.on.find(([t]) => t === 'Yes'), go = s.on.find(([t]) => /^(Resume|Re-start)/.test(t)), at = yes ? yes.slice(1) : s.fn === '899ea0' ? [1120, 754] : s.fn === '718e90' && s.state === 3 && go ? go.slice(1) : null;
      if (!at) continue;
      console.log(`… the game asks (${s.fn}, state ${s.state}, tick ${s.ticks}): ${JSON.stringify(s.on.slice(0, 12).map((w) => w[0]))}; pressed ${at}`);
      const x = s.box[0] + at[0] * s.box[2], y = s.box[1] + at[1] * s.box[3]; if (flag('--phone')) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y);
      since = Date.now();
    }
  })();
  let begun = false; const inMatch = () => begun;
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
  begun = true;
  // Watch from inside, each frame: the engine's score and lines against what the picture shows; the frame times.
  if (!flag('--time')) await p.evaluate(() => {
    const W = window.__watch = { early: 0, times: [], cuts: 0, goals: 0, linked: 0, told: 0, hidden: [], late: [], signs: [] };
    let was = 0, read = 0, open = null;
    (function look(now) {
      const V = window.__matchView, P = V?.picture, N = V?.notes;
      if (was) W.times.push(Math.round(now - was));
      was = now;
      if (P && N) {
        const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), w = v.getUint32(0xb74c4c, true) + 0xba95e + v.getInt32(top + 0x54, true) * 0x18c;
        // Each line of the game is to be under the pitch, whole and to be read, before the next one comes. And the possession is what the game's own bar has.
        const letters = (w) => { let s = ''; for (let e = w + 0x80; e < w + 0x18c && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); return s.replace(/\s+/g, ' ').replace(/ !/g, '!').trim(); };
        const seen = () => {
          if (!V.shown) return true;                           // the usual screen: the game's own bar
          const c = document.getElementById('matchview-line'), p = c.firstElementChild, r = p.getBoundingClientRect(), q = c.getBoundingClientRect();
          return p.textContent === letters(w) && p.textContent !== '' && p.scrollWidth <= p.clientWidth + 1 && r.height >= 9 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1 && document.getElementById('matchview-pitch').getBoundingClientRect().bottom <= q.top + 0.5;
        };
        // Its two parts, by their widths on the game's bar.
        const [a, b] = [3, 4].map((k) => { const x = v.getUint32(0xb74c4c, true) + 0xba95e + (v.getInt32(top + 0x14 + 8 * 0x21, true) + k) * 0x18c; return v.getInt32(x + 0x18, true) - v.getInt32(x + 0x10, true); }), mine = parseInt(document.querySelector('#matchview-five b').textContent, 10);
        if (V.shown && v.getUint32(top, true) === 0x718e90 && mine >= 0 && a + b > 0 && Math.abs(100 * a / (a + b) - mine) > 1) { W.apart = (W.apart ?? 0) + 1; W.most = Math.max(W.most ?? 0, W.apart); W.last = [100 * a / (a + b), mine, N.ticks, N.lines]; } else W.apart = 0;
        if (V.shown && a + b > 0) W.compared = (W.compared ?? 0) + 1;
        if (open) { const p = document.getElementById('matchview-say'); open.why = [letters(w), p.textContent, p.scrollWidth, p.clientWidth, V.full, V.shown, v.getUint32(w + 0x0c, true) & 1]; const now = `${letters(w)}|${p.textContent}`; if (open.saw.at(-1) !== now) open.saw.push(now); }
        if (open && seen()) { W.told++; W.late.push(Math.round(now - open.now)); open = null; }
        for (; read < N.lines; read++) {
          // Over already: seen if our bar had it in any frame. On neither bar in any frame: the game itself took it away before a frame was drawn (a slow machine), counted apart.
          if (open) { const text = N.line(open.read).text.replace(/\s+/g, ' ').replace(/ !/g, '!').trim(), saw = (k) => open.saw.some((s) => s.split('|')[k] === text); if (saw(1)) { W.told++; open = null; } else if (!saw(0)) { W.neither = (W.neither ?? 0) + 1; open = null; } }
          if (open) W.hidden.push([open.read, W.times.length - open.frame, Math.round(now - open.now), N.line(open.read).text, open.why, open.saw]);          // never seen: which, for how many frames, and what was there
          open = { read, now, frame: W.times.length, saw: [] };
          if (seen()) { W.told++; W.late.push(0); open = null; }
          else { const mine = open, c = new MessageChannel(); c.port1.onmessage = () => { if (open === mine && seen()) { W.told++; W.late.push(0); open = null; } }; c.port2.postMessage(0); }   // the view may draw later in this same frame
          const l = N.line(read), high = v.getInt32(w + 0x1c, true) - v.getInt32(w + 0x14, true);
          if (high > 120 || v.getUint32(w + 0x0c, true) & 0x1000) W.signs.push([letters(w), high, V.shown && document.getElementById('matchview-line').classList.contains('flash')]);          // the game's large sign over the whole panel
          if (l.event) W.linked++;
          if (l.event && N.event(l.event - 1).id === 8191 && !(read > 0 && N.line(read - 1).event === l.event)) { W.goals++; (W.told2 ??= []).push({ now: Math.round(now), tick: N.ticks, shown: V.shown, full: V.full, drawn: P.goals }); }
        }
        if (P.goals > W.goals) W.early++;
        // When the pitch was away (the button, another screen of the game), and when each goal was played out on it.
        if (V.shown !== W.was) { W.was = V.shown; (W.view ??= []).push([Math.round(now), V.shown, N.ticks]); }
        if (P.goals > (W.played ?? 0)) { W.played = P.goals; (W.out ??= []).push(Math.round(now)); }
        W.cuts = P.cuts;
      }
      requestAnimationFrame(look);
    })(0);
  });
  const shot = async (n) => { if (shots) await p.screenshot({ path: join(shots, `${n}.png`) }); };
  if (off) {
    await wait(1500);
    check('the option off: no button on the match screen, no pitch, no notes', !(await p.locator('#matchview-open').isVisible()) && !(await p.locator('#matchview').isVisible()) && await p.evaluate(() => !window.__matchView.notes));
  } else {
    await wait(1500);
    check('before kick-off: the usual screen, with the button', !(await p.locator('#matchview').isVisible()) && await p.locator('#matchview-open').isVisible());
    await shot('0-screen');
    await p.waitForSelector('#matchview:visible', { timeout: 60000 });
    check('the option on: the match opens on the pitch at kick-off, with the button', await p.locator('#matchview-open').isVisible());
  }
  if (slow > 1) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  if (flag('--time')) {
    await p.evaluate(() => { const F = window.__gaps = []; let was = 0; requestAnimationFrame(function f(now) { if (was) F.push(now - was); was = now; requestAnimationFrame(f); }); });
    // How long the same match lasts in real time, nothing pressed: with the option on and with --off, on a machine as slow as --slow says.
    await p.waitForFunction(() => { const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true); return v.getUint32(top, true) === 0x718e90 && v.getInt32(top + 0x1c, true) === 4; }, null, { polling: 50, timeout: 120000 });
    const from = Date.now(); await said('script reached label:Continue', 900000);
    console.log(`the match took ${((Date.now() - from) / 1000).toFixed(1)} s from kick-off to Continue Game (${off ? 'off' : 'on'}, ${flag('--phone') ? 'phone' : 'desktop'}, ${value('--speed')}, ${slow} times slower)`);
    console.log('frames', await p.evaluate(() => { const F = window.__gaps.sort((a, b) => a - b), all = F.reduce((a, b) => a + b, 0), at = (q) => Math.round(F[Math.min(F.length - 1, Math.floor(F.length * q))]); return `${(1000 * F.length / all).toFixed(1)} a second; ms: middle ${at(0.5)}, 95 % ${at(0.95)}, 99 % ${at(0.99)}, longest ${at(1)}; over 50 ms ${F.filter((x) => x > 50).length}; pace ${window.__matchView?.pace?.gap ?? '-'}`; }));
    process.exit(0);
  }
  if (pictures) {
    const look = async (n) => { const path = join(pictures, `${flag('--phone') ? 'phone' : 'desktop'}-${n}.png`); await p.screenshot({ path }); console.log(path); };
    // The page itself stops the picture at the moment (a screenshot takes longer than a moment lasts).
    const when = (what) => p.evaluate((w) => new Promise((done, no) => {
      const P = window.__matchView.picture, late = setTimeout(() => { delete P.frame; no(new Error(`no moment of ${w}`)); }, 500000);
      let seen = { goals: P.goals, lines: P.delays.length, goal: false, at: P.wall };
      P.frame = function (dt) {
        Object.getPrototypeOf(P).frame.call(P, dt);
        const goals = P.goals, lines = P.delays.length;
        if (goals !== seen.goals || lines !== seen.lines) seen = { goals, lines, goal: goals > seen.goals, at: P.wall };
        if (P.shade || P.wall - seen.at < 0.25 || lines < 8 || !(w === 'goal' ? seen.goal : !seen.goal && P.play.ballAt(P.play.now)?.who >= 0)) return;
        P.frame = () => {};
        clearTimeout(late); setTimeout(done, 100);
      };
    }), what);
    const on = () => p.evaluate(() => { delete window.__matchView.picture.frame; });
    await when('play'); await look('play'); await on();
    await when('goal'); await look('goal'); await on();
    const tap = () => p.evaluate(() => { const r = document.getElementById('matchview-pitch').getBoundingClientRect(); return [r.left + r.width * 0.4, r.top + r.height * 0.4]; }).then((at) => (flag('--phone') ? p.touchscreen.tap(...at) : p.mouse.click(...at)));
    await tap(); await wait(600); await when('play'); await look('full'); await on(); await tap();
    await wait(1500); await p.click('#matchview-open'); await wait(600); await look('usual-screen');
    await browser.close(); server.close();
    process.exit(0);
  }
  if (!off && !flag('--no-press')) {
    // On the screen itself: the line in its bar and the figures at the right are drawn, with nothing over them; the tabs are as on the usual screen.
    await p.waitForFunction(() => window.__matchView.line && window.__matchView.figures.record, null, { timeout: 120000, polling: 'raf' });
    const more = []; for (let i = 0; i < 4; i++) { more.push((await p.screenshot()).toString('base64')); await wait(200); }      // the browser once left a strip of the tabs black, beside the view's edge
    const pitch = await p.screenshot(), at = await p.evaluate(() => Object.fromEntries(['line', 'side', 'pitch', 'attacks', 'five'].map((n) => { const r = document.getElementById(`matchview-${n}`).getBoundingClientRect(); return [n, [r.left, r.top, r.width, r.height]]; })));
    await shot('0-line');
    // A press on the pitch is not one for the game under it: it makes the pitch large, and small again.
    const tap = (x, y) => (flag('--phone') ? p.touchscreen.tap(x, y) : p.mouse.click(x, y)), [px, py, pw, ph] = at.pitch, box = () => p.evaluate(() => { const r = document.getElementById('matchview').getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return window.__matchView.full && r.width === s.width && r.height === s.height; });
    await tap(px + pw / 2, py + ph / 2); await wait(400);
    check('a press on the pitch: as large as the page', await box());
    await shot('0-large');
    await tap(...await p.evaluate(() => { const r = document.getElementById('matchview-pitch').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })); await wait(400);
    check('one more: the usual size, still on the match', !await p.evaluate(() => window.__matchView.full) && await p.locator('#matchview').isVisible());
    await p.click('#matchview-open');
    check('a press of the button goes to the usual screen', !(await p.locator('#matchview').isVisible()));
    await wait(300);
    const usual = await p.screenshot();
    await shot('0-usual');
    const compare = (a) => p.evaluate(async ([a, b, at]) => {
      const read = async (s) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0); return { g, d: i.width / innerWidth }; };
      const A = await read(a), B = await read(b), px = (I, x, y, w, h) => I.g.getImageData(Math.round(x * I.d), Math.round(y * I.d), Math.max(1, Math.round(w * I.d)), Math.max(1, Math.round(h * I.d))).data;
      const c = document.getElementById('canvas').getBoundingClientRect(), k = c.width / 1280, q = c.height / 800;
      // How often the colour changes from one pixel to the next: letters and drawings do, an empty block does not.
      const edges = ([x, y, w, h]) => { const m = px(A, x + 4, y + 4, w - 8, h - 8), wide = Math.round((w - 8) * A.d) * 4; let n = 0; for (let i = 4; i < m.length; i += 4) if (i % wide && Math.abs(m[i] - m[i - 4]) + Math.abs(m[i + 1] - m[i - 3]) + Math.abs(m[i + 2] - m[i - 2]) > 90) n++; return n; };
      const same = [[170, 112, 1080, 36], [170, 686, 1080, 36], [170, 745, 1080, 36], [170, 20, 1080, 66]].map(([X, Y, W, H]) => { const m = px(A, c.left + X * k, c.top + Y * q, W * k, H * q), n = px(B, c.left + X * k, c.top + Y * q, W * k, H * q); let s = 0; for (let i = 0; i < m.length; i++) s += Math.abs(m[i] - n[i]); return Math.round(s / m.length * 10) / 10; });
      return { line: edges(at.line), pitch: edges(at.pitch), side: edges(at.side), five: edges(at.five), same };
    }, [a, usual.toString('base64'), at]);
    const screen = await compare(pitch.toString('base64')), bars = []; for (const a of more) bars.push((await compare(a)).same);
    check('on the screen: the line, the pitch and the figures drawn; the tabs, the score bar and the stadium bar as on the usual screen', screen.line > 40 && screen.pitch > 200 && screen.side > 200 && screen.five > 40 && [screen.same, ...bars].every((s) => s.every((n) => n < 4)), JSON.stringify({ ...screen, bars }));
    await p.click('#matchview-open');
    check('a press goes back to the pitch', await p.locator('#matchview').isVisible());
    // A match with far too many events, made up: what stays is in order of weight, how many are left out is said, nothing runs out of its row.
    const crowd = async () => p.evaluate(() => {
      const V = window.__matchView, F = V.figures, N = V.notes, real = N.player;
      N.player = function (id) { const o = real.call(this, id); return id === 39 ? { ...o, name: '' } : id % 20 > 14 ? { ...o, name: `Papastathopoulos-Vennegoor of Hesselink ${id}` } : o; };
      const kinds = ['yellow', 'sub', 'penalty', 'yellow', 'goal', 'red', 'yellow', 'missed', 'own', 'hurt'], made = Array.from({ length: 40 }, (_, i) => ({ minute: 90 - 2 * i, what: kinds[i % 10], id: [18, 17, 38, 37][i % 4], side: i % 2, off: 5 })), all = [...made, { minute: 1, what: 'goal', id: 39, side: 1 }];
      Object.defineProperty(F, 'events', { configurable: true, get: () => all }); F.read = () => false; const sign = F.sign; F.sign = 'made up'; V.refresh();
      const list = document.getElementById('matchview-events'), li = [...list.children], box = list.getBoundingClientRect(), what = li.filter((e) => e.dataset.what).map((e) => e.dataset.what), left = 41 - what.length;
      const good = { rows: li.length, what: what.join(), more: li.at(-1).textContent, left, inside: li.every((e) => e.getBoundingClientRect().bottom <= box.bottom + 1),
        words: li.every((e) => { const w = e.querySelector('em'); return !w?.textContent || (w.scrollWidth <= w.clientWidth + 1 && w.getBoundingClientRect().right <= box.right + 1); }), weight: what[0] === 'yellow' && !what.slice(1).some((x) => ['sub', 'hurt'].includes(x)) && (!what.slice(1).includes('yellow') || what.filter((x) => x === 'red').length === 4) };
      window.__crowdGone = () => { delete F.events; delete F.read; delete N.player; F.sign = `${sign} `; V.refresh(); };
      return good;
    });
    const many = await crowd();
    check('far too many events: the weightiest stay, the rest is counted, no word is cut off', many.rows > 2 && many.left > 0 && many.more.includes(String(many.left)) && many.inside && many.words && many.weight, JSON.stringify(many));
    // "+ n more": a press shows them all in the same place, to scroll, and one more the few again. The game gets none of it.
    await shot('0-many');
    const list = () => p.evaluate(() => { const l = document.getElementById('matchview-events'), r = l.getBoundingClientRect(), m = l.lastElementChild.getBoundingClientRect(); return { rows: l.children.length, more: [m.left + 20, Math.min(m.top + m.height / 2, r.bottom - 3)], box: [r.left, r.top, r.width, r.height], scroll: l.scrollTop, can: l.scrollHeight > l.clientHeight + 10, full: window.__matchView.full, got: window.__gotten ?? 0, name: getComputedStyle(document.getElementById('matchview-events-name'), '::after').content }; });
    await p.evaluate(() => { window.__gotten = 0; for (const k of ['mousedown', 'mouseup', 'wheel', 'touchstart']) document.getElementById('canvas').addEventListener(k, () => window.__gotten++); });
    const few = await list(); await tap(...few.more); await wait(300); const all = await list(); await shot('0-many-open');
    if (flag('--phone')) { const cdp = await ctx.newCDPSession(p), x = few.box[0] + few.box[2] / 2, y = few.box[1] + few.box[3] - 8, touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); await touch('touchStart', { x, y }); for (let i = 1; i <= 10; i++) { await touch('touchMove', { x, y: y - 6 * i }); await wait(20); } await touch('touchEnd'); } else { await p.mouse.move(few.box[0] + 30, few.box[1] + 20); await p.mouse.wheel(0, 120); }
    await wait(500); const down = await list(); await wait(700); const stays = await list(); await tap(few.box[0] + 40, few.box[1] + few.box[3] / 2); await wait(300); const again = await list();
    check('"+ n more": a press shows every event, to scroll; one more, the few again; nothing for the game', few.rows === many.rows && all.rows === 41 && all.can && down.scroll > 20 && Math.abs(stays.scroll - down.scroll) < 40 && again.rows === few.rows && again.scroll === 0 && again.got === 0 && !again.full, JSON.stringify([few, all, down.scroll, stays.scroll, again]));
    await p.evaluate(() => window.__crowdGone());
  }
  // --press, --focus: with the option off, a press of another button of the page (Help), or the keyboard's focus going there and back: what
  // they do to a save is not the view's.
  if (flag('--focus')) await p.evaluate(async () => { document.getElementById('help-open').focus(); await new Promise((r) => setTimeout(r, 80)); document.getElementById('canvas').focus({ preventScroll: true }); });
  if (flag('--press')) { await p.click('#help-open'); await wait(400); await p.keyboard.press('Escape'); await wait(200); await p.evaluate(() => document.getElementById('canvas').focus()); }
  await wait(1500);
  await shot('1-before');
  // Large when half time comes: the game's stop brings the usual size back, so that its buttons can be reached.
  if (!off) await p.evaluate(() => { const v = () => new DataView(wasmMemory.buffer), S = () => { const d = v(), top = d.getUint32(0xb74c32, true); return d.getUint32(top, true) === 0x718e90 ? d.getInt32(top + 0x1c, true) : 0; };
    window.__half = { full: 0, frames: 0 }; const f = () => { if (S() === 3) { window.__half.frames++; if (window.__matchView.full) window.__half.full++; } if (S() !== 5) requestAnimationFrame(f); }; f(); });
  if (!off && !flag('--no-press')) { const at = await p.evaluate(() => { const r = document.getElementById('matchview-pitch').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); if (flag('--phone')) await p.touchscreen.tap(...at); else await p.mouse.click(...at); }
  await said('script reached label:Re-start', 900000).catch(() => check('half time came', false));
  await shot('2-half');
  if (!off && !flag('--no-press')) { const h = await p.evaluate(() => ({ ...window.__half, now: window.__matchView.full })); check('large at half time: the usual size again', !h.now && h.frames > 0 && h.full <= 2, JSON.stringify(h)); }
  await wait(8000);
  await shot('2-second');
  if (!off && !flag('--no-press')) {
    // The game's Match Stats against the figures: the shots of both sides.
    const c = await p.evaluate(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left, r.top, r.width / 1280, r.height / 800]; }), press = (x, y) => (flag('--phone') ? p.touchscreen.tap(c[0] + x * c[2], c[1] + y * c[3]) : p.mouse.click(c[0] + x * c[2], c[1] + y * c[3]));
    await press(574, 130); await wait(700);
    const read = () => p.evaluate(() => {
      const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), k = v.getInt32(top + 0x14 + 72, true), text = (i) => { let s = ''; for (let e = v.getUint32(0xb74c4c, true) + 0xba95e + i * 0x18c + 0x80; v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); return s.trim(); }, F = window.__matchView.figures;
      window.__matchView.refresh();
      return { game: [text(k), text(k + 2)], record: F.record.shots, marks: [0, 1].map((s) => F.shots.filter((x) => x.side === s).length), shown: window.__matchView.shown };
    });
    let r = await read();
    for (let i = 0; i < 12 && r.game.join() !== r.record.join(); i++) { await wait(250); r = await read(); }      // the tab is drawn again a moment after the record
    check('on another tab no pitch; the shots are those of Match Stats', !r.shown && r.game.join() === r.record.join() && r.marks.every((n, i) => n <= r.record[i]), JSON.stringify(r));
    await shot('2-stats');
    await press(297, 130); await wait(700);
    check('back on Match Overview: the pitch again', await p.locator('#matchview').isVisible());
  }
  // --tabs: with the option off, the same two presses of the game's own tabs: they change what comes after them in the match, so the save of a run with them is to be compared with one that has them too.
  if (off && flag('--tabs')) {
    const c = await p.evaluate(() => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left, r.top, r.width / 1280, r.height / 800]; }), press = (x, y) => (flag('--phone') ? p.touchscreen.tap(c[0] + x * c[2], c[1] + y * c[3]) : p.mouse.click(c[0] + x * c[2], c[1] + y * c[3]));
    await press(574, 130); await wait(1400); await press(297, 130); await wait(700);
  }
  await said('script reached label:Continue', 900000).catch(async () => {
    const at = await p.evaluate(() => { const v = new DataView(wasmMemory.buffer), d = v.getUint32(0xb74c4c, true) + 0xba95e, all = []; for (let w = d; w < d + 400 * 0x18c; w += 0x18c) { if (!(v.getUint32(w + 0x0c, true) & 1)) continue; let s = ''; for (let e = w + 0x80; e < w + 0x18c && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); if (s.trim()) all.push(s.trim()); } return [v.getUint32(v.getUint32(0xb74c32, true), true).toString(16), ...all]; });
    check('full time came ', false, JSON.stringify(at).slice(0, 700));
  });
  await shot('3-end');
  asking = false; await answers;
  const pace = await p.evaluate(() => { const t = [...window.__watch.times].sort((a, b) => a - b), at = (q) => t[Math.floor((t.length - 1) * q)]; return `${t.length} frames from the match screen to full time, ${at(0.5)} ms the middle one, ${at(0.95)} ms at 95 %, ${at(1)} ms the longest`; });
  console.log(`… ${pace}`);
  if (!off) {
    const r = await p.evaluate(() => {
      const W = window.__watch, N = window.__matchView.notes, P = window.__matchView.picture, l = [...P.delays].sort((a, b) => a - b), at = (q) => Number(l[Math.floor((l.length - 1) * q)].toFixed(2));
      return { early: W.early, lag: [at(0.5), at(0.9), at(1)], reached: l.length, skipped: P.skipped, cuts: W.cuts, linked: W.linked, told: W.told, wait: W.late.sort((a, b) => a - b).at(-1), hidden: W.hidden, neither: W.neither ?? 0, goals: W.goals, goalsShown: P.goals, goalsTold: W.told2, goalsOut: W.out, view: W.view, signs: W.signs, share: [W.most ?? 0, W.compared ?? 0, W.last], figures: { shots: window.__matchView.figures.record?.shots, marks: window.__matchView.figures.shots.map((s) => [s.side, Math.round(s.x), Math.round(s.y), s.goal]), events: window.__matchView.figures.events.map((e) => `${e.minute} ${e.what} ${N.player(e.id).name}`) }, lines: N.lines, ticks: N.ticks, events: N.events,
        numbers: Array.from({ length: 40 }, (_, i) => N.player(i)).filter((x) => x.name).map((x) => `${x.number} ${x.name}`) };
    });
    r.discs = flag('--canvas') ? null : await p.evaluate(discs);
    console.log(JSON.stringify(r));
    check('a match was noted', r.ticks > 500 && r.lines > 50, `${r.ticks} ticks, ${r.lines} lines`);
    check('every line of the game is on its bar, in view under the pitch', r.told + r.neither >= r.lines - 1 && r.neither <= r.lines * 0.03 && r.hidden.length === 0, `${r.told} of ${r.lines}, ${r.neither} gone from the game's own bar before a frame was drawn`);
    check('nearly every line is known by its event', r.linked > r.lines * 0.9, `${r.linked} of ${r.lines} known, the picture came to ${r.reached}`);
    // Told on the pitch, and then the check itself was on another screen for longer than a goal is owed: it may be played or not.
    const left = (g) => (r.view ?? []).some(([t, on], i) => !on && t >= g.now && t < g.now + 6000 && (r.view[i + 1]?.[0] ?? Infinity) - t > 6000);
    check('every goal told while the pitch was there is shown on it', r.goals > 0 && r.goalsShown >= r.goalsTold.filter((g) => g.shown && !left(g)).length && r.goalsShown <= r.goals, `${r.goalsShown} of ${r.goals}, ${r.goalsTold?.filter((g) => !g.shown).length} told on the usual screen, ${r.goalsTold?.filter((g) => g.shown && left(g)).length} told just before the pitch was away for over six seconds`);
    check('never a goal before its line', r.early === 0);
    check('Last 5 Mins is the game\'s own at every moment (half a second at most behind)', r.share[0] < 40 && r.share[1] > 1000, JSON.stringify(r.share));
    // A goal that does not stand is told too ("GOAL FOR ...!!", "But the goal won't stand!").
    { const rings = r.figures.marks.filter((m) => m[3]).length, stood = r.figures.events.filter((e) => /goal|penalty/.test(e)).length; check('goals and shots with a ring agree', rings === stood && stood <= r.goals, JSON.stringify(r.figures)); }
    if (flag('--canvas')) check('drawn on canvases', await p.evaluate(() => document.getElementById('matchview-pitch').tagName === 'CANVAS')); else check('a disc with its number for each man on the pitch, and no other', r.discs.men === r.discs.places && r.discs.men > 12 && r.discs.numbers === r.discs.men && r.discs.stripes === 12, JSON.stringify(r.discs));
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
