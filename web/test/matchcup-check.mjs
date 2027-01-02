// The 2D match in a cup tie, played by hand as a manager would: this program reads the game's screen from the engine's memory and presses what is asked. For extra
// time, a penalty shoot-out, a penalty in the match, a red card, and any Commentary Speed. It says what the match had and what of it was seen; a tie is a matter of
// luck, so --seed takes another match of the same save (and --want extra|kicks|penalty|missed|red says whether this one had it: exit code 2 when it had not).
//
//   NODE_PATH=$(npm root -g) node web/test/matchcup-check.mjs <build-web folder> <game folder> <save> [--seed n] [--speed n] [--phone] [--off] [--large] [--asyncify: the engine in <build-web folder>-asyncify]
//       [--look folder] [--save file] [--want what] [--slow n] [--steps file] [--notes file] [--hands] [--no-webgl] [--tries n] [--film file] [--late] [--pace] [--quick] [--next] [--brief] [--away] [--pause] [--goal-pause] [--held] [--view 2560x1440]
// --tries n: with --want, on with the next seed until a match has it, at most n matches. Two runs of one seed are not the same match: the presses come at other moments.
// --film: the page is filmed from the kick-off to half time (or --seconds n of it), and when each line was told and each goal was drawn is written beside it (matchfilm.mjs uses it, with --whole:
// the whole match played out at any speed, as it was before the main moments alone were).
// --no-hold: the next line does not wait for the pitch (online play has it so), to compare.
// --pace: Commentary Speed changed during the match, both ways and while a goal is on its way, Pause Match and on, the large view at the fastest and the slowest.
// --held: in the middle of a hold (the next line waits for the pitch) Pause Match, Tactics, the speed menu, the usual screen, a stopped tab: each free at once, but in a pause everything stands and goes on after Resume. With --speed 5, 6 or 7.
// --quick: Quick Result before the kick-off (the game has the button only there). --next: after the match on to the next one, which has to open in 2D again; nothing is saved.
// --brief: only the main moments at any speed, to try it.
// --away: again and again to the usual screen with the button, for four seconds, and back: a goal told there is not played on the pitch afterwards, one told on the pitch is.
// --pause: the option is off; it is switched on in Settings before the kick-off, and again in a pause at minute 2: the button and the pitch have to be there at once. Then the match goes on.
// --late: at the kicks the picture says it still owes a goal: the pitch has to stay for it, and go after six seconds all the same.
// --hands: presses, drags, the wheel and two fingers on the pitch and across its edge (the game may get none of what began there), the option off and on again in Settings
// during the match, and the page's end. --no-webgl: the canvas gives the game no WebGL, so that it is drawn on the page's second canvas (drawing.js).
//
// The saves of the eve of a cup tie: tests/fixtures/cup_eves.py. By hand (it needs the game files, a browser build of the engine and the save).
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), args = process.argv.slice(2);
const flag = (n) => args.includes(n), value = (n) => (flag(n) ? args[args.indexOf(n) + 1] : null);
const [build, game, save] = args.slice(0, 3).map((a) => resolve(a)), look = value('--look'), film = value('--film'), off = flag('--off'), phone = flag('--phone'), seed = value('--seed') ?? '1', slow = Number(value('--slow') ?? 1);
if (look) mkdirSync(look, { recursive: true });
if (value('--tries')) {
  const at = args.indexOf('--tries'), rest = args.filter((_, i) => i !== at && i !== at + 1 && !(flag('--seed') && [args.indexOf('--seed'), args.indexOf('--seed') + 1].includes(i)));
  let code = 2;
  for (let i = 0; i < Number(value('--tries')) && code === 2; i++) { console.log(`== match ${i + 1}, seed ${Number(seed) + i}`); code = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...rest, '--seed', String(Number(seed) + i)], { stdio: 'inherit' }).status; }
  process.exit(code);
}
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const LOAD = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '1000 click 443 322', 'wait screen:0x58f7c0', '1000 click 712 342', '2000 click 1128 764', 'wait loaded 600000', '7000000 quit'], steps = value('--steps') && readFileSync(value('--steps'), 'utf8');

process.env.CM_WEB_SKIP_VERIFY = '1';
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, asyncifyDir: `${build}-asyncify`, log: () => {}, manifestPath: join(ROOT, 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend', options: { match_view: off || flag('--pause') ? 'off' : 'on' } }, early: { hidden: [], legend: true, features: {} }, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
const browser = await chromium.launch();
let had = {};
try {
  const ctx = await browser.newContext(film ? { viewport: { width: 1280, height: 860 }, recordVideo: { dir: dirname(film), size: { width: 1280, height: 860 } } } : phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: value('--view') ? { width: Number(value('--view').split('x')[0]), height: Number(value('--view').split('x')[1]) } : { width: 1280, height: 860 }, deviceScaleFactor: look && !value('--view') ? 2 : 1 });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.route('**/start.sav', (r) => r.fulfill({ body: readFileSync(save) }));
  let exit = null;
  await ctx.exposeFunction('__matchExit', (o) => { exit = o; });
  if (flag('--no-webgl')) await ctx.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { return this.id === 'canvas' ? null : real.apply(this, a); }; });
  await ctx.addInitScript(([s, seed]) => {
    for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-stats', 'no']]) localStorage.setItem(k, v);
    // After each frame's drawing: what is on the page then is what is painted.
    const frame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (f) => frame((now) => { f(now); window.__painted?.(); });
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (!m || !Array.isArray(m.preRun)) return;
      if (localStorage.getItem('check-ready')) m.preRun.push(() => {
        Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1', RECOMP_SCRIPT_SOFT_WAIT: '1', ...(window.__next ? {} : { RECOMP_SAVE_AFTER_DAYS: '3' }) });
        if (Array.isArray(m.arguments) && !m.arguments.includes('-seed')) m.arguments.push('-seed', seed);
      });
      const was = m.onExit;
      m.onExit = (code) => {
        const got = { code };
        try { let t = ''; const b = m.FS.readFile('/user/samesave.sav'); for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768)); got.save = btoa(t); } catch { /* none */ }
        window.__matchExit(got);
        return was?.call(m, code);
      };
    } });
  }, [steps ?? LOAD.join('; '), seed]);
  const p = await ctx.newPage(), errors = [], filmed = Date.now();
  p.on('pageerror', (e) => errors.push(`${e.message} ${(e.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim()).join(' ')}`));
  p.on('dialog', (d) => d.accept());
  const start = async () => { await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 120000 }); if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go'); };
  const said = (text) => p.waitForFunction((t) => (document.getElementById('log')?.textContent ?? '').includes(t), text, { timeout: 600000, polling: 300 });
  if (flag('--next')) await p.addInitScript(() => { window.__next = true; });
  await p.goto(`${base}${flag('--asyncify') ? '?engine=asyncify' : ''}`);
  await start();
  await said('recomp: rules table');
  if (flag('--asyncify')) check('the Asyncify engine runs', await p.evaluate(() => (document.getElementById('log')?.textContent ?? '').includes('page: engine /engine/asyncify/')));
  await p.evaluate(async () => {
    const { FS } = window.Module;
    FS.writeFile('/user/start.sav', new Uint8Array(await (await fetch('/start.sav')).arrayBuffer()));
    FS.writeFile('/user/settings.txt', 'display = windowed\nwidescreen = on\n');
    localStorage.setItem('check-ready', '1');
  });
  await wait(8000);                                          // the user folder goes to the browser's storage
  await p.reload();
  await start();
  await said('script reached loaded');
  await wait(1500);

  // The game's screen: its function, the date, whether a menu is open, and what can be clicked with its words.
  const screen = () => p.evaluate(() => {
    const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), d = v.getUint32(0xb74c4c, true), n = d ? Math.min(1200, v.getInt16(d + 0x12e9a0, true)) : 0, on = [], fn = top ? v.getUint32(top, true) : 0;
    const text = (w) => { let s = ''; for (let e = w + 0x80; e < w + 0xc0 && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); return s.replace(/\s+/g, ' ').trim(); };
    for (let i = 0; i < n; i++) { const w = d + 0xba95e + i * 0x18c; if (v.getUint32(w + 0x0c, true) & 2) on.push([text(w), (v.getInt32(w + 0x10, true) + v.getInt32(w + 0x18, true)) >> 1, (v.getInt32(w + 0x14, true) + v.getInt32(w + 0x1c, true)) >> 1]); }
    const s = { fn: fn.toString(16), day: v.getInt32(0xae2c90, true), menu: v.getUint32(d, true) === 1, on };
    if (fn !== 0x718e90) return s;
    const V = window.__matchView, value = (i) => v.getInt32(top + 0x14 + 8 * i, true), w = (i) => text(d + 0xba95e + value(i) * 0x18c), rec = v.getUint32(value(0) + 0x5f, true), F = V?.figures;
    return { ...s, st: value(1), tab: value(2), minute: w(3), rec: [v.getInt16(rec + 0x4d, true), v.getInt32(rec + 0x53, true)], shown: V?.shown, full: V?.full, button: !document.getElementById('matchview-open').hidden, lines: V?.notes?.lines ?? 0, bars: F?.record ? F.bars.length : 0, shots: F?.record?.shots,
      men: V?.picture ? [0, 1].map((k) => [...V.picture.play.players.values()].filter((q) => q.on && (q.id < 20 ? 0 : 1) === k).length) : null, reds: F?.record ? F.events.map((e) => e.side) : [], events: F?.record ? F.events.map((e) => `${e.minute} ${e.what} ${V.notes.player(e.id).name}${e.off != null ? ` / ${V.notes.player(e.off).name}` : ''}`) : [], marks: F?.record ? F.shots.map((q) => [q.side, Math.round(q.x), Math.round(q.y), q.goal]) : [] };
  });
  // With --steps the engine's own script presses, for the same match each time: nothing is pressed here then.
  const strike = async (k) => { if (!steps) await p.keyboard.press(k); };
  const press = async (x, y) => {
    if (steps) return;
    const [a, b] = await p.evaluate(([x, y]) => { const r = document.getElementById('canvas').getBoundingClientRect(); return [r.left + x * r.width / 1280, r.top + y * r.height / 800]; }, [x, y]);
    if (phone) await p.touchscreen.tap(a, b); else { await p.mouse.move(a, b); await p.mouse.down(); await wait(60); await p.mouse.up(); }
  };
  const find = (s, re) => s.on.find(([t]) => re.test(t)), pitch = async () => { const r = await p.evaluate(() => { const r = document.getElementById('matchview-pitch').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); if (phone) await p.touchscreen.tap(...r); else await p.mouse.click(...r); };
  const shot = async (n) => { if (look) { const path = join(look, `${phone ? 'phone' : 'desktop'}-${n}.png`); await p.screenshot({ path }); console.log(path); } };
  // --hands. What the game gets is what arrives at its canvas.
  const hands = async () => {
    // The match may stop meanwhile (half time, a question): on with it first.
    const runs = async () => { for (let i = 0; i < 60; i++) { const s = await screen(); if (s.fn === '899ea0') { if (i < 2) await shot(`question-${i}`); await press(...find(s, /^Ok/)?.slice(1) ?? find(s, /^Back/)?.slice(1) ?? [1120, 754]); } else if (s.fn === '718e90' && (s.st === 3 || !s.on.some(([t]) => /^Pause/.test(t)))) await press(72, 160); else if (s.fn === '718e90' && s.st === 4) return s; await wait(700); } const s = await screen(); throw new Error(`the match does not go on: ${s.fn} ${s.st} ${JSON.stringify(s.on.slice(0, 30))}`); };
    const where = () => p.evaluate(() => { const r = (id) => { const q = document.getElementById(id).getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width, h: q.height }; }; return { pitch: r('matchview-pitch'), box: r('matchview'), canvas: r('canvas') }; });
    await p.evaluate(() => { window.__got = []; for (const k of ['mousedown', 'mouseup', 'wheel']) document.getElementById('canvas').addEventListener(k, (e) => window.__got.push(`${k === 'wheel' ? k : k.slice(5)}${e.button || ''}`)); });
    const got = async () => { await wait(350); return p.evaluate(() => window.__got.splice(0).join(' ')); }, full = () => p.evaluate(() => window.__matchView.full);
    const { pitch: q, canvas: c } = await where(), on = [q.x + q.w * 0.4, q.y + q.h * 0.5], on2 = [q.x + q.w * 0.6, q.y + q.h * 0.6], still = [c.x + 72 * c.w / 1280, c.y + 44 * c.h / 800];          // still: the minute in the side bar, where a press does nothing
    if (phone) {
      const cdp = await ctx.newCDPSession(p), touch = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
      const drag = async (a, b) => { await touch('touchStart', a); for (let i = 1; i <= 8; i++) { await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); await wait(25); } await touch('touchEnd'); };
      await touch('touchStart', on); await wait(800); await touch('touchEnd');
      check('a long press on the pitch: nothing for the game, no large view', await got() === '' && !await full());
      await drag(on, still); check('a drag off the pitch: nothing for the game', await got() === '' && !await full());
      await drag(still, on); { const g = await got(); check('a drag onto the pitch: the game\'s, down and up', g === 'down up' && !await full(), g); }
      const zoom = () => p.evaluate(() => Number(document.getElementById('canvas').style.getPropertyValue('--zs') || 1)), two = async (from, to) => { const at = (d) => [[on[0] - d, on[1]], [on[0] + d, on[1]]]; await touch('touchStart', ...at(from)); for (let i = 1; i <= 8; i++) { await touch('touchMove', ...at(from + (to - from) * i / 8)); await wait(25); } await touch('touchEnd'); };
      await two(20, 60); await wait(400);
      const z = await zoom(), w = await where(); check('two fingers apart on the pitch: the picture is larger, the 2D match with it', z > 1.2 && w.pitch.w > q.w * 1.2 && await got() === '', JSON.stringify([z, q.w, w.pitch.w]));
      await two(60, 15); await wait(500); check('and together: as before', await zoom() === 1 && await got() === '');
    } else {
      const drag = async (a, b, button = 'left') => { await p.mouse.move(...a); await p.mouse.down({ button }); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(...b, { steps: 4 }); await p.mouse.up({ button }); };
      await p.mouse.click(...on, { button: 'right' }); check('the right button on the pitch: nothing for the game, no large view', await got() === '' && !await full());
      await p.mouse.move(...on); await p.mouse.wheel(0, 300); check('the wheel over the pitch: nothing for the game', await got() === '');
      await drag(on, still); check('a drag off the pitch: nothing for the game', await got() === '' && !await full());
      await drag(still, on); { const g = await got(); check('a drag onto the pitch: the game\'s, down and up', g === 'down up' && !await full(), g); }
      await p.mouse.move(...on); await p.mouse.down(); await p.mouse.move(c.x + 5, 5); await p.mouse.up(); await p.mouse.click(...still); { const g = await got(); check('a press let go outside the game does not keep the next one', g === 'down up', g); }
      await drag(on, on2); if (await full()) await pitch(); await got();
    }
    await runs(); await wait(500); await got(); await pitch(); await wait(500); check('a tap on the pitch: large', await full());
    // The option in Settings, from the large view and from the usual size.
    for (const size of ['the large view', 'the usual size']) {
      const set = async (to) => { await p.evaluate(() => document.getElementById('settings-open').click()); await p.click('#settings-tab-patches'); await p.selectOption('#settings-patches select[data-option="match_view"]', to); await wait(300); await p.evaluate(() => document.querySelector('dialog[open]')?.close()); await wait(600); };
      if (size === 'the usual size') await runs();
      const before = await full();
      await set('off');
      const gone = await p.evaluate(() => { const V = window.__matchView, c = document.getElementById('canvas').getBoundingClientRect(), at = document.elementFromPoint(c.left + c.width * 0.4, c.top + c.height * 0.45); return [V.shown, V.full, V.notes === null, V.picture === null, document.getElementById('matchview').hidden, document.getElementById('matchview-open').hidden, at.id]; });
      const lines = await p.evaluate(() => new Promise((done) => { const v = () => { const d = new DataView(wasmMemory.buffer), top = d.getUint32(0xb74c32, true), w = d.getUint32(0xb74c4c, true) + 0xba95e + d.getInt32(top + 0x54, true) * 0x18c; return d.getUint32(w + 0x0c, true) & 1 && d.getUint8(w + 0x80) !== 0; }, end = Date.now() + 20000; (function f() { if (v()) done(true); else if (Date.now() > end) done(false); else setTimeout(f, 50); })(); }));
      await shot(`option-off-${before ? 'large' : 'usual'}`);
      check(`the option off during the match, from ${size}: the usual screen whole, no recorder, the game's own bar speaks`, before === (size === 'the large view') && gone.slice(0, 6).join() === 'false,false,true,true,true,true' && /^canvas/.test(gone[6]) && lines, JSON.stringify([before, ...gone, lines]));
      await runs(); await got(); const [x, y] = [574, 130]; await press(x, y); await wait(900); const tab = (await screen()).tab; await press(297, 130); await wait(900);
      check('and its tabs take a press', tab !== (await screen()).tab && await got() === 'down up down up');
      await runs(); await set('on'); await p.waitForFunction(() => window.__matchView.shown, null, { timeout: 30000 }).catch(() => {});
      const back = await screen(); back.men = await p.evaluate(() => { const all = window.__matchView.picture?.places() ?? []; return [0, 1].map((k) => all.filter((m) => (m.id < 20 ? 0 : 1) === k).length); }); check('on again: the pitch, with its men', back.shown === true && !back.full && back.men.every((n) => n > 6), JSON.stringify([back.shown, back.full, back.men]));
      if (flag('--no-webgl')) { const r = await p.evaluate(() => { const a = document.getElementById('canvas-2d')?.getBoundingClientRect(), b = document.getElementById('canvas').getBoundingClientRect(), v = document.getElementById('matchview').getBoundingClientRect(); return a && [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height, (v.left - a.left) / a.width, (v.top - a.top) / a.height].map((n) => Number(n.toFixed(3))); }); check('without WebGL: the second canvas exactly over the first, the 2D match at its place on it', r && r.slice(0, 4).every((n) => Math.abs(n) < 1) && Math.abs(r[4] - 0.13) < 0.02, JSON.stringify(r)); }
    }
  };
  // --pause.
  const setting = async (to) => { await p.evaluate(() => document.getElementById('settings-open').click()); await p.click('#settings-tab-patches'); await p.selectOption('#settings-patches select[data-option="match_view"]', to); await p.evaluate(() => document.querySelector('dialog[open]')?.close()); };
  const stands = () => p.evaluate(() => { const V = window.__matchView, q = document.getElementById('matchview-pitch'), vis = (id) => { const e = document.getElementById(id); return !e.hidden && e.getBoundingClientRect().width > 0; }; return { shown: V.shown, pitch: vis('matchview'), button: vis('matchview-open'), ticks: V.notes?.ticks, men: q.querySelectorAll('circle').length ? V.picture?.places().length : 0, numbers: [...q.querySelectorAll('text')].filter((t) => /^\d+$/.test(t.textContent)).length, ball: Boolean(V.picture?.ball), figures: Boolean(V.figures?.record), says: document.getElementById('matchview-say').textContent }; });
  const before = async () => {
    await setting('on'); await wait(900); const a = await stands(); await shot('before-kick-off');
    check('the option on before the kick-off: the button is there, the usual screen stays', a.button && !a.pitch, JSON.stringify(a));
    const lit = () => p.evaluate(() => { const b = document.getElementById('matchview-open'), was = b.getAttribute('aria-pressed'); b.click(); const then = b.getAttribute('aria-pressed'); b.click(); return [was, then, b.getAttribute('aria-pressed'), document.getElementById('matchview').hidden].join(); });
    { const l = await lit(); check('it is lit: the match will open on the pitch; a press changes that', l === 'true,false,true,true', l); }
    await setting('off'); await wait(600);
  };
  // The page lets go of the view in a pause before its notes began: nothing of the engine's memory stays with it.
  const left = async () => {
    await press(72, 160); for (let i = 0; i < 30 && !find(await screen(), /^Resume/); i++) await wait(200);
    await wait(1500); await setting('off'); await wait(700); await setting('on'); await wait(900);
    const r = await p.evaluate(async () => {
      const V = window.__matchView, look = () => ({ early: V.early, notes: V.notes, picture: V.picture, figures: V.figures }), none = (o) => Object.values(o).every((x) => x === null);
      const had = look(); let plain = true; try { structuredClone(had.early); } catch { plain = false; }
      V.dispose(); return { had: had.early?.men.length ?? 0, plain, none: none(look()), hidden: document.getElementById('matchview').hidden };
    });
    check('the page lets go of the view: no notes, no picture, no men of the pause left', r.had === 40 && r.plain && r.none && r.hidden, JSON.stringify(r));
  };
  const paused = async () => {
    await press(72, 160); for (let i = 0; i < 30 && !find(await screen(), /^Resume/); i++) await wait(200);
    await wait(1500); const off1 = await stands(); await setting('on'); await wait(700); const a = await stands(), places = await p.evaluate(() => window.__matchView.picture?.places() ?? []); await shot('pause');
    check('the option on in a pause: the button and the pitch at once, the men with their numbers, the figures', !off1.button && a.button && a.pitch && a.ticks === 0 && a.men === 22 && a.numbers === 22 && a.figures && new Set(places.map((m) => `${Math.round(m.x / 9)} ${Math.round(m.y / 8)}`)).size > 9, JSON.stringify(a));
    await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(400); const u = await stands(); await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(400); const c = await stands();
    check('the button: to the usual screen and back, still in the pause', !u.pitch && u.button && c.pitch && c.men === 22, JSON.stringify([u.pitch, c.pitch]));
    await press(72, 160); await p.waitForFunction(() => window.__matchView.notes?.ticks > 0, null, { polling: 'raf', timeout: 30000 }); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const far = await p.evaluate((was) => { const now = new Map(window.__matchView.picture.places().map((m) => [m.id, m])); return Math.max(...was.map((m) => { const n = now.get(m.id); return n ? Math.hypot(n.x - m.x, n.y - m.y) : 99; })); }, places);
    await wait(5000); const d = await stands(), jumps = await p.evaluate(() => window.__watch.jumps);
    check('the match goes on: the men from where they stood, and the pitch stays', d.pitch && d.men === 22 && d.ball && far < 4 && jumps === 0, JSON.stringify([d, far, jumps]));
  };
  // --pace.
  const PACE = [10, 15, 20, 55, 90, 125, 150];
  const pace = async () => {
    const now = () => p.evaluate(() => { const V = window.__matchView, P = V.picture, W = window.__watch; return { shown: V.shown, full: V.full, brief: P.brief, goals: P.goals, told: W.goals, lines: V.notes.lines, jumps: W.jumps, early: W.early, frames: W.times.length, owes: P.owes, at: (() => { try { const v = new DataView(wasmMemory.buffer), e = v.getUint32(v.getUint32(v.getUint32(0xb74c32, true) + 0x14, true) + 0x57, true); return v.getUint8(v.getUint32(e + 0x8f7a, true) + 0x2db0); } catch { return 0; } })(), men: P.places().length, ball: Boolean(P.ball) }; });
    const runs = async () => { for (let i = 0; i < 80; i++) { const s = await screen(); const yes = find(s, /^Yes$/); if (yes) await press(yes[1], yes[2]); else if (s.fn === '899ea0') await press(1120, 754); else if (s.fn === '718e90' && (s.st === 3 || (s.st === 4 && !s.on.some(([t]) => /^Pause/.test(t))))) await press(72, 160); else if (s.fn === '718e90' && [4, 5].includes(s.st)) return s.st === 4; await wait(700); } throw new Error('the match does not go on'); };
    const to = async (n) => { if (!await runs()) return null; for (let i = 0; i < 3; i++) { await speed(n); await wait(2500); if (!await runs()) return null; if ((await now()).at === PACE[n - 1]) break; console.log(`… the menu once more for ${PACE[n - 1]}`); } return now(); };
    for (const [n, what] of [[1, 'Fastest'], [7, 'Very Slow'], [1, 'Fastest'], [4, 'Fast'], [2, 'Faster'], [5, 'Medium']]) { const r = await to(n); if (!r) break; check(`changed to ${what} (${PACE[n - 1]}): the match goes on in 2D`, r.shown && r.at === PACE[n - 1] && r.brief === (n <= 2) && r.ball && r.men > 12 && r.early === 0 && r.jumps === 0, JSON.stringify(r)); }
    // The pause: nothing goes on, and then it does.
    if (await runs()) {
      // Pause is pause (the owner, 2 January 2027): from the moment the game has it, nothing on the pitch moves.
      await press(72, 160); await p.waitForFunction(() => { const v = new DataView(wasmMemory.buffer), e = v.getUint32(v.getUint32(0xb74c32, true) + 0x14, true); return v.getUint8(v.getUint32(e + 0x5b, true) + 0x108) > 0; }, null, { polling: 'raf', timeout: 15000 }); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const drawn = () => p.evaluate(() => { const V = window.__matchView; return JSON.stringify([V.picture.places().map((m) => [m.id, m.x, m.y, m.a]), V.picture.ball, document.getElementById('matchview-pitch').innerHTML]); }), still = [await drawn()];
      await wait(4000); const a = await now(), s = await screen(); still.push(await drawn()); await wait(4000); const b = await now(); still.push(await drawn());
      check('Pause Match: nothing on the pitch moves, no man and no ball', still.every((x) => x === still[0]), still.map((x) => x.length).join());
      check('Pause Match: the picture stays, no line comes', b.shown && a.lines === b.lines && s.on.some(([t]) => /^Resume/.test(t)), JSON.stringify([a.lines, b.lines, s.on.slice(4, 10).map((w) => w[0])]));
      await shot('pause'); await press(72, 160); await wait(1500); console.log(`… ${(await screen()).on.slice(4, 5).map((w) => w[0])}`); await wait(4500); await runs(); await wait(2500); const c = await now(); check('and on again', c.shown && c.lines > b.lines, `${b.lines}, ${c.lines}`);
    }
    for (const [n, what] of [[7, 'Very Slow'], [1, 'Fastest']]) { const r = await to(n); if (!r) break; if (!r.full) await pitch(); await wait(300); const a = await now(); await wait(6000); const b = await now(), s = await screen(); await shot(`large-${what.replace(' ', '-')}`); check(`the large view at ${what}`, a.full && (b.full || s.st !== 4) && b.jumps === 0, `${((b.frames - a.frames) / 6).toFixed(0)} frames a second, ${b.lines - a.lines} lines in six seconds`); if (b.full) await pitch(); await wait(400); }
    // A goal on its way when the speed is changed: from the fastest to a slow one, and the other way.
    for (const [a, b] of [[1, 5], [4, 1]]) {
      if (!await to(a)) break;
      const due = await (async () => { for (const until = Date.now() + 240000; Date.now() < until;) { const s = await screen(); if (s.fn === '899ea0' || s.st === 3 || find(s, /^Yes$/) || (s.st === 4 && !s.on.some(([t]) => /^Pause/.test(t)))) await runs(); if (s.st === 5) return null; const r = await now().catch(() => null); if (r?.owes || (r && r.told > r.goals)) return r; await wait(20); } return null; })();
      if (!due) { console.log(`… no goal came for the change from ${PACE[a - 1]} to ${PACE[b - 1]}`); continue; }
      await speed(b); await wait(9000); const r = await now(); check(`a goal on its way while the speed changes from ${PACE[a - 1]} to ${PACE[b - 1]}: it is played out, and not before its line`, r.goals === due.told && r.early === 0 || r.goals > due.goals, JSON.stringify([due.goals, due.told, r.goals, r.told]));
    }
    await to(1);
  };
  // The page goes with the pitch open: nothing of the 2D match runs on or keeps the engine's memory.
  // In the middle of a hold (a line has just come, and the next one waits for the pitch): whatever the player does then is taken at once, and the match goes on after it.
  const held = async () => {
    const now = () => p.evaluate(() => { const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), at = top && v.getUint32(top, true) === 0x718e90 ? v.getUint32(top + 0x14, true) : 0, q = at && at + 0x6d < v.byteLength ? v.getUint32(at + 0x5b, true) : 0; return { holds: q > 0 && q + 0x110 < v.byteLength && v.getUint8(q) === 8 && v.getUint32(q + 0x109, true) === 15000, kept: (window.__matchView.shown && window.__matchView.picture?.patient && window.__matchView.notes.lines > window.__matchView.picture.said) ?? false, lines: window.__matchView.notes?.lines ?? -1, shown: window.__matchView.shown }; });
    const until = async (f, ms) => { const from = Date.now(); while (Date.now() - from < ms) { if (await f()) return Date.now() - from; await wait(15); } return null; };
    const runs = async () => { for (let i = 0; i < 80; i++) { const s = await screen(), yes = find(s, /^Yes$/); if (yes) await press(yes[1], yes[2]); else if (s.fn === '899ea0') await press(...find(s, /^Ok/)?.slice(1) ?? find(s, /^Back/)?.slice(1) ?? [1120, 754]); else if (s.fn === '718e90' && (s.st === 3 || (s.st === 4 && !s.on.some(([x]) => /^Pause/.test(x))))) await press(72, 160); else if (s.fn === '718e90' && s.st === 4 && s.shown) return true; else if (s.st === 5) return false; await wait(600); } throw new Error('the match does not go on'); };
    // A hold that has just begun: one seen after a moment without.
    const begins = async () => { for (let i = 0; i < 40; i++) { await runs(); if (flag('--no-hold')) { const { lines } = await now(); if (await until(async () => (await now()).lines > lines, 9000) !== null) return; } else if (await until(async () => !(await now()).holds, 6000) !== null && await until(async () => (await now()).holds, 6000) !== null) return; } throw new Error('no hold'); };
    const goesOn = async (from) => until(async () => (await now()).lines > from, 40000);          // a quiet minute of the match has no line for many seconds
    const button = async (re) => find(await screen(), re)?.slice(1);
    // Pause is pause (the owner, 2 January 2027): a move half played and a line kept back stand for the whole of it, and both come after Resume.
    const stands = async () => { const has = () => p.evaluate(() => { const P = window.__matchView.picture; return JSON.stringify([window.__matchView.notes.lines, P.said, P.places(), P.ball, document.getElementById('matchview-say').textContent]); }); await wait(700); const a = await has(); await wait(6000); return a === await has(); };
    // Tactics: the game itself opens it only when the ball is out of play, with the hold or without (9.8 s without, 9.2 s with it, 1 January 2027).
    for (const [what, act, came, back, most = 1000] of [
      ['Pause Match', async () => press(72, 160), async () => find(await screen(), /^Resume/), async () => press(72, 160)],
      ['Tactics', async () => press(...await button(/ Tactics$/)), async () => (await screen()).fn !== '718e90', async () => { await wait(1200); await runs(); }, 60000],
      ['the Commentary Speed menu', async () => press(72, 338), async () => (await screen()).menu, async () => press(700, 760)],
      ['the button to the usual screen', async () => p.evaluate(() => document.getElementById('matchview-open').click()), async () => !(await now()).shown, async () => p.evaluate(() => document.getElementById('matchview-open').click())],
    ]) {
      await begins(); await act();
      const paused = what === 'Pause Match', seen = await until(came, most), still = !paused || await stands(); if (paused) await back();
      const free = await until(async () => !(await now()).holds, 16000), s = await screen(); await wait(600); if (flag('--say')) console.log(what, JSON.stringify([s.fn, s.st, s.on.slice(0, 14).map((w) => w[0])])); if (!paused) await back(); const on = await goesOn((await now()).lines);
      check(`in the middle of a hold, ${what}: ${most > 1000 ? 'there at the next stop, as without a hold' : paused ? 'taken at once, and nothing moves or comes' : 'taken at once'}, and the match goes on after it`, seen !== null && still && free !== null && free < (paused ? 15000 : 2500) && on !== null, `there after ${seen} ms, free ${free} ms later, the next line ${on} ms after going on`);
    }
    // The same while the page still keeps the line of the game back (the pitch is on its way to where the line begins): no line is left out of sight.
    for (const [what, act, back] of [
      ['Pause Match', async () => press(72, 160), async () => press(72, 160)],
      ['the Commentary Speed menu', async () => press(72, 338), async () => press(700, 760)],
      ['the button to the usual screen', async () => p.evaluate(() => document.getElementById('matchview-open').click()), async () => p.evaluate(() => document.getElementById('matchview-open').click())],
    ]) {
      await runs(); const was = await until(async () => (await now()).kept, 40000); await act(); const paused = what === 'Pause Match'; let still = true, early = false;
      if (paused) { await until(async () => find(await screen(), /^Resume/), 1000); await wait(300); early = !(await now()).kept; still = await stands(); await back(); }
      const open = await until(async () => !(await now()).kept, 16000); await wait(600); if (!paused) await back(); const on = await goesOn((await now()).lines);
      check(`a line kept back, ${what}: the line is there ${paused ? 'only after Resume' : 'at once'}, and the match goes on`, was !== null && still && open !== null && open < (paused ? 14000 : 1500) && on !== null, `${early ? 'it came before the pause was there; ' : ''}there after ${open} ms, the next line ${on} ms after going on`);
    }
    // The tab stops (a locked phone), and the match with it: after it the line may still wait for its move, no longer than the longest hold, and the match goes on.
    { const cdp = await ctx.newCDPSession(p); await begins(); await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await wait(6000); await cdp.send('Page.setWebLifecycleState', { state: 'active' }); const free = await until(async () => !(await now()).holds, 15000), on = await goesOn((await now()).lines); check('the tab stopped in the middle of a hold for six seconds: free after it, and the match goes on', free !== null && on !== null, `free after ${free} ms, the next line ${on} ms later`); }
    // The pitch is drawn no more (a page in the background draws nothing, the match runs on): free within half a second.
    { await begins(); await p.evaluate(() => { window.__raf = window.requestAnimationFrame; window.__kept = []; window.requestAnimationFrame = (f) => (/picture\.brief/.test(String(f)) ? window.__kept.push(f) : window.__raf.call(window, f)); }); const free = await until(async () => !(await now()).holds, 6000); await p.evaluate(() => { window.requestAnimationFrame = window.__raf; for (const f of window.__kept) window.requestAnimationFrame(f); }); check('the pitch is no longer drawn: the hold ends by itself', free !== null && free < 900, `${free} ms`); }
    // The same for ten seconds while the match goes on, as in another tab of the browser: back in it the bar has the newest line at once, and the match goes on (C653).
    for (const gone of [10000, 30000]) {
      await runs(); const before = (await now()).lines; await p.evaluate(() => { window.__raf = window.requestAnimationFrame; window.__kept = []; window.requestAnimationFrame = (f) => (/picture\.brief/.test(String(f)) ? window.__kept.push(f) : window.__raf.call(window, f)); });
      await wait(gone); const at = Date.now(); await p.evaluate(() => { window.requestAnimationFrame = window.__raf; for (const f of window.__kept) window.requestAnimationFrame(f); });
      // Between two lines the game's own bar is empty too: then there is no text to have.
      const own = await p.evaluate(() => { const v = new DataView(wasmMemory.buffer), w = v.getUint32(0xb74c4c, true) + 0xba95e + v.getInt32(v.getUint32(0xb74c32, true) + 0x54, true) * 0x18c; return Boolean(v.getUint32(w + 0x0c, true) & 1 && v.getUint8(w + 0x80)); });
      const text = await until(() => p.evaluate(() => { const V = window.__matchView; return !V.shown || (document.getElementById('matchview-say').textContent !== '' && V.picture.said >= V.notes.lines - 1); }), 20000), back = (await now()).lines, s = await screen(); await wait(30000); await runs(); const later = (await now()).lines;
      check(`${gone / 1000} s in another tab: the bar has the newest line at once, and the match goes on`, (!own || (text !== null && text < 2500)) && later > back, `${back - before} lines meanwhile, text after ${text} ms${own ? '' : ', the game had none'} (shown ${s.shown}), ${later - back} more in ${Math.round((Date.now() - at) / 1000)} s`);
    }
    // The match stops for a question meanwhile, or while the player watches (Tactics): back from it nothing from before is kept back, and what was watched is not skipped.
    for (const away of [true, false]) {
      await runs(); const was = await p.evaluate(() => window.__matchView.picture.skipped), before = (await now()).lines;
      if (away) { await p.evaluate(() => { window.__raf = window.requestAnimationFrame; window.__kept = []; window.requestAnimationFrame = (f) => (/picture\.brief/.test(String(f)) ? window.__kept.push(f) : window.__raf.call(window, f)); }); await until(async () => (await now()).lines > before + 6, 40000); }
      await press(...await button(/ Tactics$/)); const open = await until(async () => (await screen()).fn !== '718e90', 60000); await wait(1200);
      if (away) await p.evaluate(() => { window.requestAnimationFrame = window.__raf; for (const f of window.__kept) window.requestAnimationFrame(f); });
      await p.evaluate(() => { window.__due = null; (function f() { const V = window.__matchView; if (V.shown && V.picture.seen >= V.notes.lines) window.__due = V.picture.due.length; else window.__raf0 = requestAnimationFrame(f); })(); });
      await runs(); await wait(300); const r = await p.evaluate(() => [window.__due, window.__matchView.picture.skipped]), text = await until(() => p.evaluate(() => document.getElementById('matchview-say').textContent !== ''), 20000);
      check(`Tactics ${away ? 'while the page is in another tab' : 'while the player watches'}: back on the pitch nothing from before is kept back${away ? '' : ', and nothing watched is left out'}`, open !== null && r[0] !== null && r[0] <= 1 && text !== null && (away || r[1] === was), `${(await now()).lines - before} lines meanwhile, ${r[0]} kept back, ${r[1] - was} left out, text after ${text} ms`);
    }
    // To the usual screen and back with the button, all the while drawn: that is the player's own wish, with its own rule (back()), and never an absence of the page: a goal told a moment before the way back is still played.
    { await runs(); await p.evaluate(() => { const P = window.__matchView.picture, was = P.missed; window.__missed = 0; P.missed = function (gap) { window.__missed++; return was.call(this, gap); }; });
      await wait(3000); await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(5000); await p.evaluate(() => document.getElementById('matchview-open').click()); const on = await until(async () => (await now()).shown, 5000); await wait(500);
      const n = await p.evaluate(() => { delete window.__matchView.picture.missed; return window.__missed; }); check('five seconds on the usual screen with the button: not taken for a page out of sight', on !== null && n === 0, `${n} times`); }
    check('no page errors in a hold', errors.length === 0, errors.join('; '));
  };
  const leave = async () => {
    const r = await p.evaluate(async () => {
      const V = window.__matchView, shown = V.shown; let frames = 0; const real = window.requestAnimationFrame;
      dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
      for (let i = 0; i < 100 && window.wasmMemory; i++) await new Promise((r) => setTimeout(r, 50));
      window.requestAnimationFrame = (f) => { if (/picture\.brief/.test(String(f))) frames++; return real.call(window, f); };
      await new Promise((r) => setTimeout(r, 1200)); V.refresh();
      return { shown, memory: window.wasmMemory ?? null, view: window.__matchView ?? null, kept: [V.notes, V.picture, V.figures].map((x) => x === null), shownNow: V.shown, frames };
    });
    check('the page goes with the pitch open: the picture, its figures and their views of the memory are let go, nothing runs on', r.shown && r.memory === null && r.view === null && r.kept.every(Boolean) && !r.shownNow && r.frames === 0, JSON.stringify(r));
  };
  // On to the next match screen: every question answered as the match check does.
  const toMatch = async (what) => {
    let picked = false, was = '', same = 0;
    for (const until = Date.now() + 400000; Date.now() < until;) {
      const s = await screen();
      if (s.fn === '718e90' && s.st !== 5) return s;
      if (exit) return null;
      if (same > 25 && value('--want')) { console.log('… the game waits for an answer this check does not give (a bid for a player): another match'); throw 0; }
      const key = `${s.fn} ${s.day} ${s.menu}`; same = key === was ? same + 1 : 0; was = key;
      if (flag('--say')) console.log(key, s.on.slice(0, 9).map((o) => o[0]).join('|'));
      if (s.fn === '7260f0') await press(1128, 764);
      else if (s.fn === '454900' && !picked) { picked = true; await press(947, 180); await wait(900); await press(928, 205); await wait(500); }
      else if (s.fn === '475520') { await press(946, 206); await wait(600); await press(1126, 762); }
      else if (s.fn === '591b70') await press(1128, 764);
      else if (find(s, /^Continue/)) await strike('Space');
      else if (find(s, /^Offer Contract/)) { const [, x, y] = find(s, /^Offer Contract/); await press(x, y); }          // news that waits for an answer: a role, the offer, Ok
      else if (s.fn === '4dd6c0') { const role = find(s, /backup/) ?? [0, 460, 318]; await press(role[1], role[2]); await wait(600); await press(1128, 764); }
      else if (same > 3) { if (same === 4) { console.log(`… another screen: ${s.fn} ${JSON.stringify(s.on.slice(7).map((w) => w[0]))}`); await shot(s.fn); } await press(1128, 764); }
      await wait(s.fn === '7881e0' ? 160 : 700);
    }
    throw new Error(`no ${what}: ${JSON.stringify((await screen()))}`);
  };
  let s = await toMatch('match');
  check('at the match', Boolean(s), JSON.stringify(s?.on.slice(0, 12).map((o) => o[0])));
  // Watch each frame, as matchview-check does: every line of the game is to be painted, and no goal before its line.
  await p.evaluate(() => {
    const W = window.__watch = { times: [], told: 0, hidden: [], both: [], early: 0, goals: 0, jumps: 0, far: 0, usual: 0 }, clean = (s) => s.replace(/\s+/g, ' ').replace(/ !/g, '!').trim();
    let was = 0, read = 0, cuts = 0; const open = [], places = new Map();
    // What the game's own bar has now (between two lines it has none), and ours.
    const bars = () => {
      const V = window.__matchView, v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true);
      if (v.getUint32(top, true) !== 0x718e90) return ['', '', false];
      const w = v.getUint32(0xb74c4c, true) + 0xba95e + v.getInt32(top + 0x54, true) * 0x18c, q = document.getElementById('matchview-say'); let s = '';
      if (v.getUint32(w + 0x0c, true) & 1) for (let e = w + 0x80; e < w + 0x18c && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e));
      const on = V.shown && document.getElementById('matchview').style.visibility !== 'hidden';          // under a menu of the game the view is out of the way: the player reads the game's own bar
      return [clean(s), on ? (q.scrollWidth <= q.clientWidth + 1 ? q.textContent : '') : clean(s), on];
    };
    // The two numbers of the game's score bar: the first widgets of digits alone over the tabs, from the left.
    W.numbers = () => {
      const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true); if (!top || v.getUint32(top, true) !== 0x718e90) return '';
      const base = v.getUint32(0xb74c4c, true) + 0xba95e, minute = v.getInt32(top + 0x14 + 24, true), all = [];
      for (let i = 0; i < 40; i++) { const w = base + i * 0x18c; if (i === minute || !(v.getUint32(w + 0x0c, true) & 1) || v.getInt32(w + 0x14, true) > 80) continue; let s = ''; for (let e = w + 0x80; e < w + 0x88 && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); if (/^\d{1,2}$/.test(s.trim())) all.push([v.getInt32(w + 0x10, true), s.trim()]); }
      return all.length === 2 ? all.sort((a, b) => a[0] - b[0]).map((a) => a[1]).join('-') : '';
    };
    const mark = (frame) => { const [game, ours, on] = bars(); for (const o of open) { if (frame && game === o.text) o.game = true; if (ours === o.text) { if (!o.told && !on) W.usual++; o.told = true; } } };
    // A line that is over: seen, or on the game's bar alone (hidden), or on neither (both): the engine was so far behind that it came and went between two frames.
    const close = (keep) => { while (open.length > keep) { const o = open.shift(); if (o.told) W.told++; else (o.game ? W.hidden : W.both).push([o.read, o.text]); } };
    W.end = () => close(0); window.__painted = () => { if (open.length && window.wasmMemory) mark(true); };
    (function look(now) {
      if (!window.wasmMemory) return;                        // the page goes (--hands)
      requestAnimationFrame(look);
      const V = window.__matchView, P = V?.picture, N = V?.notes;
      // ran: how long the match has run, with the option on or off: not its stops (half time), nor a screen over it.
      if (was) { const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true); if (top && v.getUint32(top, true) === 0x718e90 && v.getInt32(top + 0x1c, true) === 4) W.ran = (W.ran ?? 0) + now - was; }
      if (was) W.times.push(now - was); was = now;
      // The score: for each "GOAL FOR" when its line was on the game's bar, when on ours, when the ball was in the net, when the game's own score changed, when the one the player sees did, and when the list of events had it. With the option off the game's alone.
      if (now - (W.scoreAt ?? 0) > 15 && document.body) {
        W.scoreAt = now; const Z = W.score ??= { goals: [], was: {} }, [game, ours, on] = bars(), nums = W.numbers(), large = V?.full, mine = large || !document.getElementById('matchview-score')?.hidden ? [...document.querySelectorAll(large ? '#matchview-side .matchview-board span:last-child' : '#matchview-score b')].map((b) => b.textContent).join('-') : '', told = (s) => s.startsWith('GOAL FOR'), at = Math.round(now), last = () => Z.goals.findLast((g) => at - g.line < 30000) ?? {};
        const x = { nums, seen: on && mine ? mine : nums, net: P?.goals ?? 0, list: V?.figures?.events.filter((e) => ['goal', 'own', 'penalty'].includes(e.what)).length ?? 0 };
        if (told(game) && !told(Z.was.game ?? '')) Z.goals.push({ text: game, line: at, from: Z.was.seen, on, waits: P?.patient || P?.holds, least: P?.patient ? 1000 : 400, blank: 0 });
        if (told(ours) && !told(Z.was.ours ?? '')) last().ours ??= at;
        { const g = last(); if (g.on && on && !g.ours && !ours) g.blank++; if (g.ours && !g.gone && !told(ours)) g.gone = at; }
        if (V?.shown && !on && !last().net) last().covered = true;          // a menu of the game: the whole view is out of its way, and the game's own numbers are there
        for (const k of ['net', 'list']) if (x[k] > (Z.was[k] ?? 0)) last()[k] ??= at;
        for (const k of ['nums', 'seen']) if (nums && Z.was[k] && x[k] && x[k] !== Z.was[k]) { const g = last(); g[k] ??= at; g[`${k}To`] ??= x[k]; (Z.all ??= []).push([at, k, x[k]]); }
        Z.was = { ...x, nums: x.nums || Z.was.nums, seen: x.seen || Z.was.seen, game, ours };
      }
      if (!P || !N) { places.clear(); return; }
      for (; read < N.lines; read++) { open.push({ read, text: clean(N.line(read).text) }); const e = N.line(read).event; if (e && N.event(e - 1).id === 8191 && !(read > 0 && N.line(read - 1).event === e)) { W.goals++; (W.goalAt ??= []).push(now); } }
      if (!V.shown) (W.away ??= []).push(now);
      // What became of each goal: told when, and the picture's state at each change of it.
      if (V.picture) { const P = V.picture, s = JSON.stringify([V.shown, W.goals, P.goals, P.owes, P.lines.filter((l) => l.goal).length, P.moments.filter((m) => m.sure).map((m) => [m.from, m.end, Boolean(m.at)]), P.moment && [P.moment.from, P.moment.end, P.moment.on]]); if (s !== W.state) { W.state = s; (W.path ??= []).push(`${Math.round(now)} t${N.ticks} ${s}`); } }
      if (W.notes) { const r = W.notes, x = { now, ticks: [], events: [], lines: [] }; for (; r.t < N.ticks; r.t++) { const k = N.tick(r.t); x.ticks.push({ ...k, cells: [...k.cells], keepers: [...k.keepers] }); } for (; r.e < N.events; r.e++) x.events.push(N.event(r.e)); for (; r.l < N.lines; r.l++) x.lines.push(N.line(r.l)); r.all.push([now, x.ticks, x.events, x.lines, N.waits, N.over]); }
      mark(true); close(4);
      if (P.goals > W.goals) W.early++;
      // The list of events beside the pitch: how many rows of it are seen whole when it has four or more, the fewest at any moment.
      if (V.shown && !V.full && (W.looked = (W.looked ?? 0) + 1) % 60 === 0) { const ul = document.getElementById('matchview-events'), box = ul.getBoundingClientRect(), all = [...ul.querySelectorAll('li')], seen = all.filter((li) => { const r = li.getBoundingClientRect(); return r.height && r.top >= box.top - 1 && r.bottom <= box.bottom + 1; }).length; if (V.figures?.events.length >= 4) W.rows = Math.min(W.rows ?? 99, seen); }
      // A move on the pitch before the first line that tells it (C651). Not in the main moments alone: there a moment is only played when it is told.
      // Nor from the main moments to a slower speed until it is dark: what is drawn then is where the men stood, not the play (fades).
      if (!P.brief && !P.fades) {
        if (W.of !== P) { W.of = P; W.movedAt = new Map(); W.lineSeen = N.lines; const real = P.play.event.bind(P.play); P.play.event = (e) => { const o = real(e); if (o) o.ofEvent = true; return o; }; }
        for (const o of P.play.touches) if (o.ofEvent && o.event !== undefined && o.t <= P.play.now && !W.movedAt.has(o.event)) W.movedAt.set(o.event, now);
        // A line that waits for the pitch is told when the page shows it.
        const shown = P.patient ? P.said : N.lines; W.lineSeen = Math.max(W.lineSeen, N.lines - 30);
        for (; W.lineSeen < shown; W.lineSeen++) { const e = N.line(W.lineSeen).event; if (!e || W.toldOnce?.has(e)) continue; (W.toldOnce ??= new Set()).add(e); W.moves = (W.moves ?? 0) + 1; const at = W.movedAt.get(e - 1); const E = N.event(e - 1), twice = [0, 1, 2, 3].some((k) => e + k < N.events && N.event(e + k).id === E.id && N.event(e + k).who === E.who);          // the same again right after it: the notes give a line to the first of the two, it can be the other's
          if (at !== undefined && at < now - 50 && !twice) (W.ahead ??= []).push([Math.round(now - at), N.line(W.lineSeen).text]); }
      }
      if (V.shown) { W.seen = (W.seen ?? 0) + 1; if (P.playing) W.played = (W.played ?? 0) + 1; if (!P.ball && !P.out) W.noBall = (W.noBall ?? 0) + 1; }
      // At the speeds where the match waits for the pitch nobody hurries: how often a man is quicker than one can run, the ball quicker than it flies, and how long the ball
      // moves that nobody has kicked (out of play, or lying loose). In the picture's own seconds.
      if (V.shown && P.patient && !P.out && !P.come) {
        const q = W.human ??= { secs: 0, men: 0, most: 0, ball: 0, ballMost: 0, loose: 0, kept: [], cuts: 0, glides: 0 }, now = new Map(P.places().map((m) => [m.id, m])), b = P.ball, dt = P.wall - (W.wall ?? P.wall), T = P.play.touches, i = T.findLastIndex((o) => o.t <= P.play.now), from = T[i];
        if (dt > 0 && W.wasMen && dt < 0.3) {
          let top = 0; for (const [id, m] of now) { const o = W.wasMen.get(id); if (o) top = Math.max(top, Math.hypot(m.x - o.x, m.y - o.y) / dt); }
          const fly = b && W.wasBall ? Math.hypot(b.x - W.wasBall.x, b.y - W.wasBall.y) / dt : 0;
          q.secs += dt; q.most = Math.max(q.most, top); q.ballMost = Math.max(q.ballMost, fly); if (top > 9.3) q.men++; if (fly > 31) q.ball++;
          if (from?.who < 0 && T[i + 1] && fly > 1 && P.play.now > from.t + from.w + 0.05) q.loose += dt;
        }
        if (dt > 0 || !W.wasMen) { W.wasMen = now; W.wasBall = b && { x: b.x, y: b.y }; W.wall = P.wall; }
        if (W.cutsWas?.of === P) { q.cuts += P.cuts - W.cutsWas.cuts; q.glides += P.glides - W.cutsWas.glides; } W.cutsWas = { of: P, cuts: P.cuts, glides: P.glides };
        for (const d of P.due) if (!d.noted) { d.noted = true; q.kept.push(d); }
      } else { W.wasMen = null; W.wall = undefined; W.cutsWas = null; }
      // A man who is somewhere else at once, though the picture has not cut to another moment. While the picture glides to one (P.left, seconds to go) he may go
      // across the pitch in the second it takes, with a soft start and end: 105 m, at most 1.9 times the mean speed.
      // Half time is no jump either: they run off, and come from the tunnel.
      if (!V.shown || P.dim > 0.1 || P.out || P.come) { places.clear(); return; }
      const glided = W.glided, cut = P.cuts !== cuts, dt = V.pace?.gap ? 0.1 : Math.min(0.1, Math.max(...W.times.slice(-2), 17) / 1000), now2 = P.places(); cuts = P.cuts; 
      if (!cut) for (const { id, x, y } of now2) { const o = places.get(id); if (o) { const d = Math.hypot(x - o[0], y - o[1]); W.far = Math.max(W.far, d); if (d > 0.5 + (P.left > 0 || glided ? 200 : 26) * dt) W.jumps++; } }
      W.glided = P.left > 0; places.clear(); for (const { id, x, y } of now2) places.set(id, [x, y]);
    })(0);
  });
  if (value('--notes')) await p.evaluate(() => { window.__watch.notes = { t: 0, e: 0, l: 0, all: [] }; });          // the match as the page got it, frame by frame, to try the drawing without the game
  if (slow > 1) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: slow });
  // Commentary Speed: its menu, the entry from above.
  const speed = async (n) => { await press(72, 338); await wait(900); const m = await screen(); if (!m.menu) return []; const list = m.on.filter((o) => o[1] > 145 && o[1] < 330 && o[2] > 300 && o[2] < 520).sort((a, b) => a[2] - b[2]); if (n && list[n - 1]) await press(list[n - 1][1], list[n - 1][2]); else await press(700, 760); await wait(500); if (flag('--say')) console.log(JSON.stringify(list)); return list.map((o) => o[0]); };
  if (value('--speed') && !steps) console.log(`… the speeds: ${JSON.stringify(await speed(Number(value('--speed'))))}`);
  if (flag('--whole') || flag('--brief')) await p.evaluate((on) => { const at = setInterval(() => { const P = window.__matchView.picture; if (!P) return; clearInterval(at); Object.defineProperty(P, 'brief', { configurable: true, get: () => on, set() {} }); }, 5); }, flag('--brief'));
  if (flag('--no-hold')) await p.evaluate(() => { const at = setInterval(() => { const M = window.Module; if (M?._rt_web_match_hold) { clearInterval(at); M._rt_web_match_hold = () => {}; } }, 5); });
  if (film) {
    if (value('--label')) await p.evaluate((text) => { const l = document.createElement('div'); l.textContent = text; l.style.cssText = 'position:fixed;left:165px;top:0;width:1096px;height:44px;z-index:99;background:#10161d;color:#fff;font:700 24px/44px system-ui;text-align:center'; document.body.append(l); }, value('--label'));
    await p.evaluate(() => { const W = window.__watch; W.film = { lines: [], goals: [], drawn: [] }; let l = 0, g = 0, d = 0; (function f() { const V = window.__matchView, N = V?.notes, P = V?.picture; for (; N && l < N.lines; l++) W.film.lines.push([N.line(l).text, Date.now()]); if (W.goals > g) { g = W.goals; W.film.goals.push(Date.now()); } if ((P?.goals ?? 0) > d) { d = P.goals; W.film.drawn.push(Date.now()); } requestAnimationFrame(f); })(); });
    if (!steps) await press(72, 160);          // Kick Off: with --steps the steps press it
    for (const until = Date.now() + 300000; Date.now() < until;) { s = await screen(); if (s.fn === '718e90' && s.st === 3 && !value('--seconds')) break; const at = value('--seconds') && await p.evaluate(() => window.__watch.film.lines[0]?.[1]); if (at && Date.now() - at > value('--seconds') * 1000) break; await wait(200); }
    if (!value('--seconds')) await wait(4000);
    const f = await p.evaluate(() => window.__watch.film), made = p.video(), rel = (x) => (x - filmed) / 1000;
    await ctx.close(); await made.saveAs(film); await made.delete();
    writeFileSync(`${film}.json`, JSON.stringify({ lines: f.lines.map(([a, b]) => [a, rel(b)]), goals: f.goals.map(rel), drawn: f.drawn.map(rel) }));
    console.log(`… filmed: ${f.lines.length} lines, goals told at ${f.goals.map(rel)}, drawn at ${f.drawn.map(rel)}`);
    throw 0;
  }
  had = { extra: false, kicks: false, penalty: false, missed: false, red: false };
  let last = '', moved = '', since = Date.now(), stop = 0, large = false, started = false; const log = [];
  for (const until = Date.now() + 1500000; Date.now() < until;) {
    s = await screen();
    if (s.fn === '899ea0') { check('the game asks (tactics or penalty takers): nothing of ours on its screen', !await p.evaluate(() => window.__matchView?.shown || !document.getElementById('matchview-open').hidden || !document.getElementById('matchview-score').hidden)); await shot('asks'); await press(1120, 754); await wait(1200); continue; }
    const yes = find(s, /^Yes$/); if (yes) { await press(yes[1], yes[2]); await wait(900); continue; }          // no captain any more: back to the match?
    if (s.fn !== '718e90') { await wait(300); if (++stop > 40) throw new Error(`another screen: ${s.fn}`); continue; }
    stop = 0;
    if (flag('--late') && !had.late && parseInt(s.minute, 10) > 80 && s.shown) { had.late = true; await p.evaluate(() => { const P = window.__matchView.picture; let at = null; Object.defineProperty(P, 'owes', { configurable: true, get: () => { const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), on = v.getUint32(top, true) === 0x718e90, e = on ? v.getUint32(v.getUint32(top + 0x14, true) + 0x57, true) : 0; if (e && e < v.byteLength - 0x9000 && v.getUint8(e + 0x8eb3)) { at ??= P.wall; window.__owed = P.wall - at; } return true; } }); }); }
    const kicks = s.rec[1] !== 0, state = `${s.st} ${kicks}`;
    if (state !== last) { last = state; log.push(`${s.minute}' ${{ 0: "before", 2: "before", 3: 'stop', 4: 'runs', 5: 'end' }[s.st] ?? s.st}${kicks ? ' kicks' : ''} 2D ${s.shown ? 'on' : 'off'}${s.full ? ' large' : ''} button ${s.button} lines ${s.lines}`); }
    if (s.st === 5) break;
    const minute = parseInt(s.minute, 10);
    if (!off && flag('--large') && s.shown && !s.full && s.st === 4 && !kicks && !large) { large = true; await wait(300); await pitch(); await wait(500); console.log(`… large: ${(await screen()).full}`); }
    // Two pictures of the pitch where only the main moments are played out: between two of them, and in one.
    if (look && s.shown && s.st === 4 && minute > 8) for (const [k, n] of [[false, 'between'], [true, 'moment']]) if (!had[n] && await p.evaluate((k) => { const P = window.__matchView.picture; return P.brief && P.playing === k && (k ? P.dim === 0 : P.dim > 0.2); }, k)) { had[n] = true; await shot(n); }
    if (flag('--hands') && s.shown && s.st === 4 && minute > 3) { await hands(); await p.waitForFunction(() => window.__matchView.shown, null, { timeout: 30000 }).catch(() => {}); await leave(); check('no page errors', errors.length === 0, errors.join('; ')); throw 0; }
    if (flag('--away') && await p.evaluate(() => { const b = document.getElementById('matchview-open'), due = window.__again && !b.hidden && !window.__matchView.shown; if (due) { window.__again = false; b.click(); } return due; })) had.back = Date.now();      // it was away with the game's own screen
    if (flag('--away') && s.shown && s.st === 4 && minute > 2 && Date.now() - (had.back ?? 0) > 5000) { await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(4000); await p.evaluate(() => { const b = document.getElementById('matchview-open'); if (!b.hidden && !window.__matchView.shown) b.click(); else window.__again = true; }); had.back = Date.now(); had.times = (had.times ?? 0) + 1; continue; }
    if (flag('--held') && !had.held && s.shown && s.st === 4 && minute > 2) { had.held = true; await held(); throw 0; }
    if (flag('--pace') && !had.pace && s.shown && s.st === 4 && minute > 2) { had.pace = true; await pace(); continue; }
    // --goal-pause: Pause Match while a goal's ball flies, longer than the match can wait (15 s): nothing moves, the line is not there, and after it the ball goes in and the line comes with it.
    if (flag('--goal-pause') && !had.goalPause && s.st === 4 && s.shown) {
      const flies = await p.waitForFunction(() => { const P = window.__matchView.picture; return P && (P.kept || P.due[0]?.goal) || !window.__matchView.shown; }, null, { polling: 'raf', timeout: 400000 }).then(() => p.evaluate(() => window.__matchView.shown), () => false);
      if (flies) {
        had.goalPause = true; await press(72, 160); await wait(700);
        const at = () => p.evaluate(() => { const V = window.__matchView, P = V.picture; return { goals: P.goals, kept: Boolean(P.kept || P.due[0]?.goal), says: document.getElementById('matchview-say').textContent, men: JSON.stringify([P.places(), P.ball]) }; }), a = await at();
        if (!a.kept) { had.goalPause = false; console.log('… the ball was in before the pause'); await press(72, 160); await wait(1500); } else {
          await shot('goal-pause'); await wait(18000); const b = await at(); await press(72, 160);
          const net = await p.waitForFunction((was) => window.__matchView.picture.goals > was, a.goals, { polling: 'raf', timeout: 8000 }).then(() => true, () => false); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); const says = (await at()).says;
          check('Pause Match while the ball flies to the net, for 18 seconds: nothing moves, no line of a goal', a.men === b.men && b.kept && a.says !== '' && !/^GOAL FOR/.test(b.says), JSON.stringify([a.says, b.says]));
          check('and then the ball goes in, and the line comes with it', net && /^GOAL FOR/.test(says), JSON.stringify([net, says])); throw 0;
        }
      }
    }
    if (flag('--pause') && s.st === 4 && minute >= 2) { await paused(); await left(); check('no page errors', errors.length === 0, errors.join('; ')); throw 0; }
    // Half time, with the pitch shown: everybody runs off, the pitch is empty, and with the second half all are back.
    if (s.st === 3 && !had.half && !off && s.shown && minute < 50 && await p.waitForFunction(() => window.__matchView.picture.out, null, { timeout: 1500 }).then(() => true, () => false)) {
      had.half = true; const men = () => p.evaluate(() => { const P = window.__matchView.picture, q = document.getElementById('matchview-pitch'); return { men: P.places().length, ball: Boolean(P.ball), numbers: [...q.querySelectorAll('text')].filter((x) => /^\d+$/.test(x.textContent)).length, shown: window.__matchView.shown }; });
      await wait(2500); const a = await men(); await shot('half-time-off'); let t = 0; while ((await men()).men && t < 25000) { await wait(200); t += 200; } await wait(600); const b = await men(); await shot('half-time');
      check('half time: they run off, and the pitch stands empty', (a.men > 0 || flag('--away')) && b.men === 0 && !b.ball && b.numbers === 0 && b.shown, JSON.stringify([a, b, t + 2500]));
      // The usual screen and back: still empty, and no run again.
      await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(400); await p.evaluate(() => document.getElementById('matchview-open').click()); await wait(300); const c = await men(); check('half time: to the usual screen and back, empty at once', c.shown && c.men === 0 && !c.ball, JSON.stringify(c));
      await press(72, 160); await p.waitForFunction(() => window.__matchView.picture.places().length > 0, null, { polling: 'raf', timeout: 30000 }); await shot('half-time-on'); await wait(2200); const d = await men();
      const q = await screen(), asks = q.fn !== '718e90' ? q.fn : '';          // an injury just after the restart: the game asks on a screen of its own, and the view is away
      check('the second half: all are back on the pitch, with the ball', d.men >= 18 && d.ball && (d.shown || asks), JSON.stringify([d, asks])); continue;
    }
    if (s.st === 3 && !had.stops) { had.stops = true; console.log(`… the buttons at a stop: ${JSON.stringify(s.on.slice(4, 10).map((w) => w[0]))}`); }
    if (s.st === 3) large = false;
    if (minute > 92 && !had.extra && s.st === 4 && s.bars >= 40 && !kicks) { had.extra = true; check('extra time: the chart to 120 minutes, on the pitch', s.shown && s.men.every((n) => n > 6 && n < 12), JSON.stringify([s.minute, s.men, s.bars])); await wait(1500); await shot('extra-time'); }
    if (kicks && !had.kicks && !(flag('--late') && s.st !== 3)) { had.kicks = true; await wait(800); if (flag('--late')) { const k = await screen(), had6 = await p.evaluate(() => window.__owed ?? 0); await shot('late'); check('back from Penalty Takers the pitch is there for a goal owed, at the stop, unless it had its six seconds before (from Medium on the match waits for the pitch)', (k.shown || had6 > 5.5) && !k.full && k.st === 3, JSON.stringify([k.shown, k.full, k.st, had6])); } for (let i = 0; i < 40 && (await screen()).shown; i++) await wait(200); await wait(300); const k = await screen(); if (flag('--late')) { const o = await p.evaluate(() => window.__owed); check('a goal owed at the kicks: the pitch stays for it, six seconds at most', o > 5.5 && o < 7, String(o)); } if (!off) check('the shoot-out is on the usual screen, no pitch, no large view, no button', !k.shown && !k.full && !k.button, JSON.stringify([k.shown, k.full, k.button])); }
    if (kicks && s.st === 4) { had.shoot = true; if (look && Math.random() < 0.2) await shot('kicks'); }
    // The page's score before the game's own has followed, and after it: the same look.
    if (look && !off && had.score !== 2 && s.shown) { const [mine, own] = await p.evaluate(() => [[...document.querySelectorAll('#matchview-score b')].map((b) => b.textContent).join('-'), window.__watch.numbers()]); if (!had.score && mine !== own) { had.score = 1; await shot('score'); } else if (had.score === 1 && mine === own) { had.score = 2; await shot('score-after'); } }
    for (const [k, re] of [['penalty', / penalty /], ['missed', / missed /], ['red', / red /]]) if (!had[k] && s.events.some((e) => re.test(e))) { had[k] = true; await shot(k); console.log(`… ${k}: ${s.events.filter((e) => re.test(e)).join(', ')}`); if (k === 'red' && s.men) console.log(`… men on the pitch: ${s.men}`); }
    if (flag('--quick') && find(s, /^Quick Result/) && !started) { started = true; const q = find(s, /^Quick Result/); await press(q[1], q[2]); await wait(300); continue; }
    if (s.st !== 4 && find(s, /^Kick/) && !started) { started = true; if (flag('--pause')) await before(); await wait(600); await press(72, 160); }
    if (s.st === 3 && find(s, /^Re-start/)) { if (kicks && !had.wait) { had.wait = true; await shot('before-the-kicks'); } await wait(700); await press(72, 160); await wait(500); }
    // Nothing moves: say what the game waits for, and press its match button (Re-start, or whatever it is but Pause).
    const now = `${s.lines} ${s.minute} ${s.st}`; if (now !== moved) { moved = now; since = Date.now(); }
    if (Date.now() - since > 10000) { since = Date.now(); console.log(`… it waits: ${s.minute}' state ${s.st}, tab ${s.tab}, menu ${s.menu}, ${JSON.stringify(s.on.slice(0, 14).map((w) => w[0]))}`); await shot('waits'); if (s.menu) await strike('Escape'); else if (!s.on.some(([t]) => /^Pause/.test(t))) await press(72, 160); }
    await wait(200);
  }
  // The picture is a little behind the lines: a goal that ends the match (a golden goal) is still to be played out on the pitch, which stays after the last whistle.
  const late = await p.evaluate(async () => { const at = performance.now(); while (performance.now() - at < 9000 && window.__matchView?.picture && window.__matchView.shown && window.__matchView.picture.goals < window.__watch.goals) await new Promise((r) => setTimeout(r, 50)); return Math.round(performance.now() - at); });
  if (late > 100) console.log(`… after the last whistle the picture played on for ${late} ms to the last goal`);
  if (!steps) await wait(1200);
  { const now = await screen(); if (now.fn === '718e90') s = now; }
  await shot('end');
  console.log(`… ${log.join('; ')}`);
  console.log(`… events: ${s.events.join(', ')}; shots ${s.shots}; marks ${JSON.stringify(s.marks)}`);
  check('the match came to its end', s.st === 5);
  if (flag('--quick')) check('Quick Result: no pitch and no button, the game\'s own screen', !s.shown && !s.button && !s.full, JSON.stringify([s.shown, s.button, s.rec]));
  if (had.red && !off) { const gone = [0, 1].map((k) => s.events.filter((e) => / red /.test(e)).filter((e) => s.reds[s.events.indexOf(e)] === k).length); check('after a red card that side has a man fewer on the pitch', s.men.every((n, k) => n <= 11 - gone[k] && n >= 7), JSON.stringify([s.men, gone])); }
  const r = await p.evaluate(() => { const W = window.__watch, P = window.__matchView?.picture ; W.end(); const N = window.__matchView?.notes, t = [...W.times].sort((a, b) => a - b), l = P ? [...P.delays].sort((a, b) => a - b) : [], at = (a, q) => (a.length ? Number(a[Math.floor((a.length - 1) * q)].toFixed(2)) : null);
    const H = W.human && { ...W.human, kept: W.human.kept.map((d) => (d.kept ?? 0)).sort((a, b) => a - b) }; if (H) { const k = H.kept; H.kept = { median: at(k, 0.5), nine: at(k, 0.9), most: at(k, 1), over3: k.filter((x) => x > 3).length }; for (const n of ['secs', 'most', 'ballMost', 'loose']) H[n] = Number(H[n].toFixed(1)); }
    return { score: W.score?.goals ?? [], path: W.path, human: H, ran: Math.round((W.ran ?? 0) / 1000), rows: W.rows ?? null, ahead: [W.ahead?.length ?? 0, W.moves ?? 0, (W.ahead ?? []).sort((a, b) => b[0] - a[0]).slice(0, 3)], lines: N?.lines ?? 0, told: W.told, usual: W.usual, hidden: W.hidden, both: W.both.length, early: W.early, goals: W.goals, goalsDrawn: P?.goals ?? 0, goalsAway: (W.goalAt ?? []).filter((g) => [g, g + 1300].every((x) => (W.away ?? []).some((a) => Math.abs(a - x) < 100))).length, goalsDue: (W.goalAt ?? []).filter((g) => !(W.away ?? []).some((a) => Math.abs(a - g) < 300)).length, drawn: l.length, skipped: P?.skipped ?? 0, cuts: P?.cuts ?? 0, delay: [at(l, 0.5), at(l, 0.9), at(l, 1)], goalDelay: P ? [at([...P.waits].sort((a, b) => a - b), 0.5), at([...P.waits].sort((a, b) => a - b), 1)] : null, moments: P?.drawn, played: Number(((W.played ?? 0) / (W.seen || 1)).toFixed(2)), noBall: W.noBall ?? 0, jumps: W.jumps, far: Number(W.far.toFixed(1)), ms: [at(t, 0.5), at(t, 0.95), at(t, 1)] }; });
  if (value('--notes')) writeFileSync(value('--notes'), await p.evaluate(() => JSON.stringify(window.__watch.notes.all)));
  if (value('--notes')) writeFileSync(`${value('--notes')}.names.json`, await p.evaluate(() => JSON.stringify(Array.from({ length: 40 }, (_, i) => window.__matchView.notes.player(i).name))));
  if (flag('--away')) console.log(`path\n${(r.path ?? []).join('\n')}`); delete r.path;
  console.log(`= ${JSON.stringify({ seed, speed: value('--speed'), phone, ...r, had })}`);
  if (!off) {
    check('every line of the game was seen, on our bar or on the game\'s', r.hidden.length === 0 && r.told + r.both === r.lines, `${r.told} of ${r.lines}, ${r.usual} of them on the usual screen; ${r.both} came and went between two frames, on no screen`);
    if (r.human?.secs > 20) check('the match waits for the pitch: nobody runs quicker than a man can, no ball too quick, no cut and no slide', r.human.men === 0 && r.human.ball === 0 && r.human.cuts <= 1 && r.human.glides === 0, JSON.stringify(r.human));
    check('the ball is on the pitch all the time', r.noBall <= 2, `${r.noBall} frames without`);
    if (flag('--away')) check('a goal told on the usual screen is not played on the pitch afterwards', r.goalsDrawn <= r.goals - r.goalsAway && had.times > 3, `${r.goalsDrawn} of ${r.goals} drawn, ${r.goalsAway} told there, ${had.times} times away`);
    // The score and the goal among the events: with the ball in the net, never before, and the game's own numbers are the same in the end.
    { const g = (r.score ?? []).filter((g) => g.on && g.ours && g.net && !g.covered), bad = g.filter((g) => g.numsTo && (!g.seen || g.seen < Math.max(g.ours, g.net) - 60 || g.seen > g.net + 400 || g.seenTo !== g.numsTo || !g.list || g.list < g.net - 60 || g.list > g.net + 800));
      check('the score at the top and the goal in the list change when the ball is in the net', bad.length === 0, JSON.stringify(g.map((g) => [g.seenTo, g.seen - g.ours, g.net - g.ours, g.list - g.ours, `the game's own ${g.nums - g.ours}`])));
      const w = g.filter((g) => g.waits); check('where the match waits: the line of a goal comes with the ball in the net, the line before stays on the bar until then, and it stays to be read', w.every((g) => Math.abs(g.net - g.ours) < 60 && g.blank < 2 && (g.gone ?? g.ours + 9999) - g.ours > g.least), JSON.stringify(w.map((g) => [g.ours - g.line, g.net - g.ours, g.blank, g.gone - g.ours]))); }
    check('no goal before its line, every goal drawn', r.early === 0 && r.goalsDrawn >= r.goalsDue, `${r.goalsDrawn} of ${r.goals}, ${r.goals - r.goalsDue} of them told while the game showed another screen`);
    if (!phone && r.rows !== null) check('the list of events beside the pitch shows at least four rows', r.rows >= 4, `${r.rows}`);
    check('no move on the pitch before the line that tells it', r.ahead[0] === 0, `${r.ahead[0]} of ${r.ahead[1]}${r.ahead[0] ? `, the earliest ${JSON.stringify(r.ahead[2])}` : ''}`);
  }
  if (value('--want') && !value('--want').split(',').every((w) => had[w])) throw 0;          // not this match
  // Continue Game, and on: the game goes on, and is saved three days after the load (--next: to the next match's kick-off).
  await press(72, 160); await wait(1500);
  if (flag('--next')) {
    let q; for (const until = Date.now() + 600000; Date.now() < until;) { q = await screen(); if (q.fn === '718e90' && find(q, /^Kick Off/)) break; if (q.fn === '7260f0' || q.fn === '591b70') await press(1128, 764); else if (q.fn === '899ea0') await press(1120, 754); else if (find(q, /^Yes$/)) await press(...find(q, /^Yes$/).slice(1)); else if (find(q, /^Continue/)) await strike('Space'); await wait(500); }
    await press(72, 160); let n; for (let i = 0; i < 60; i++) { await wait(300); n = await screen(); if (n.shown) break; }
    await wait(1500); n = await screen(); await shot('next'); check('the next match opens in 2D again', n.shown && n.button && !n.full && n.men.every((m) => m === 11), JSON.stringify([q.on.slice(4, 8).map((w) => w[0]), n.fn, n.minute, n.men])); throw 0;
  }
  for (const until = Date.now() + 300000; !exit && Date.now() < until;) { const q = await screen().catch(() => null); if (!q || exit) { await wait(500); continue; } if (q.fn === '7260f0' || q.fn === '591b70') await press(1128, 764); else if (find(q, /^Continue/)) await strike('Space'); await wait(q.fn === '7881e0' ? 160 : 700); }
  if (!exit) { const q = await screen().catch(() => null); console.log(`… the game waits at ${q?.fn}: ${JSON.stringify(q?.on.slice(0, 24).map((w) => w[0]))}`); await shot('blocked'); }
  check('Continue Game goes on, and the game is saved', Boolean(exit?.save), `code ${exit?.code}`);
  if (exit?.save && value('--save')) writeFileSync(value('--save'), Buffer.from(exit.save, 'base64'));
  check('no page errors', errors.length === 0, errors.join('; '));
} catch (e) {
  if (e !== 0) check('the run went to its end', false, e.message.slice(0, 900));
  if (look && e !== 0) for (const q of browser.contexts().flatMap((c) => c.pages())) await q.screenshot({ path: join(look, 'lost.png') }).catch(() => {});
} finally { await browser.close(); server.close(); }
console.log(ok ? 'match cup check: all ok' : 'match cup check: FAILED');
if (ok && value('--want') && !value('--want').split(',').every((w) => had[w])) { console.log(`this match had no ${value('--want')}`); process.exitCode = 2; }
if (!ok) process.exitCode = 1;
