// Two how-to videos of the page (web/README.md, "How-to videos"): how to edit a saved game (and a data set), and how
// to use the app around the game. A player asked where the editor is (18 November 2026). The page is recorded in
// Chromium on a real site (the real engine and the game's files), with a pointer drawn on it, so the game's own screens
// are in the films. The waits (the game files' download, the game starting, a save loading) are cut out. Each step's
// words and the box it points at go into a log, and videos-compose.mjs makes the film of it with HyperFrames: a title
// card, the capture in a frame with a caption under it for each step and a zoom on what the step points at, an end card.
// CM_VIDEO_SAVE=<a .sav of a Juventus game> NODE_PATH=$(npm root -g) node web/test/make-videos.mjs <folder> [editor|app]
//   → <folder>/editor.mp4 and <folder>/app.mp4 (and <folder>/<name>-project/, the HyperFrames project, to edit or
//   render again: node .claude/skills/hyperframes/scripts/plugin-cli.mjs render, in it)
// squadhub (named only, not in the two above): <folder>/squadhub.mp4, Squad Hub: the full tour (every tab; it only looks),
//   recorded as a made-up member on the local mirror (test/video-site.mjs, role "member"); CM_VIDEO_SITE is not used.
// squadhubdeep (named only): <folder>/squadhubdeep.mp4, Squad Hub: the deep dive (worked examples, each checked in the
//   game; it saves the recording save and makes a data set and a new game, all in the throwaway browser profile), as squadhub.
// settings (named only): <folder>/settings.mp4, Settings: the options tour (every option of Options and Patches, four
//   effects shown in the game), signed out on the local mirror.
// The online films (online play: hosting, and a friend joining), no CM_VIDEO_SAVE needed:
//   NODE_USE_ENV_PROXY=1 NODE_PATH=$(npm root -g) node web/test/make-videos.mjs <folder> online
//   → online-host.mp4, online-join.mp4 (a friend in the browser) and online-pc.mp4 (a friend on the standard PC game).
//   `online` makes the three from one game; online-host, online-join or online-pc alone make one (the join films
//   need the host's game, so they play it too). They are recorded on a local mirror of the live site (test/video-site.mjs):
//   the page, the engine and the game files are the live site's, the lobby and relay are a local one (the host pass
//   needs a member's account), so the game code is ours and the game ends with the film. The films of the PC route use
//   the Link installer's pictures (CM_VIDEO_SHOTS: the artifact `link-installer-shots` of the workflow run, unzipped;
//   desktop/ci/installer-shots.ps1 makes them) and the window of CM01/02.app Link (desktop/ui) with its commands faked.
//   online-pc-address alone makes the fourth, not part of `online`: a host in the browser and a friend on the standard PC game
//   who joins by address, with no download (features.js online-pc-address). It joins two recordings (the host's page, the friend's
//   page and the game's Network Play screens) into one film, on the same local relay with an example address.
// CM_VIDEO_SITE: the site to record (default https://cm0102-web.fly.dev; or a local server with the game's files,
// http://127.0.0.1:8080). Each film starts in a new browser profile, so it downloads the game files once (cut out).
// The page's scripts (web/*.js) come from this checkout, so a change to the page shows before it is deployed.
// CM_VIDEO_SAVE: a saved game of the real game, Juventus in 2001/02 (the editor film edits Del Piero in it); a new game
// with Italy and Juventus, saved on its first day, is enough. The music is the film's take of "Matchday Manager"
// (test/video-music/); CM_VIDEO_MUSIC (or CM_VIDEO_MUSIC_APP, CM_VIDEO_MUSIC_EDITOR) names another file, or none.
// Other music on a film already made: node web/test/videos-music.mjs <folder> [editor|app].
import { createRequire } from 'node:module';
import { execFileSync, spawn } from 'node:child_process';
import http from 'node:http';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { playEnd } from './playlog.mjs';
import { composeVideo, musicOf, render } from './videos-compose.mjs';
import { clock, composeChapters } from './videos-chapters.mjs';
import { startSite } from './video-site.mjs';
import { createFrameWriter, exited } from './screencast-writer.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = resolve(process.argv[2] ?? '.');
const BASE = (process.env.CM_VIDEO_SITE || 'https://cm0102-web.fly.dev').replace(/\/+$/, '');
const SITE = new URL(BASE).host;
const WHICH = process.argv[3];
const ONLINE = ['online', 'online-host', 'online-join', 'online-pc', 'online-pc-address', 'online-overview'];
if (!process.env.CM_VIDEO_SAVE && !ONLINE.includes(WHICH)) throw new Error('CM_VIDEO_SAVE: a .sav of the real game (Juventus, 2001/02)');
const SAVE = process.env.CM_VIDEO_SAVE ? { name: basename(process.env.CM_VIDEO_SAVE), buffer: readFileSync(process.env.CM_VIDEO_SAVE), mimeType: 'application/octet-stream' } : null;
mkdirSync(OUT, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-videos-'));
const WEB = resolve(fileURLToPath(import.meta.url), '../..');
const PAGE_JS = new Set(readdirSync(WEB).filter((f) => f.endsWith('.js') && f !== 'sw.js'));

// Places on the game's own screen, in its pixels (the picture is 1280x800, scaled into the canvas's box).
const GAME = { w: 1280, h: 800 };
const AT = {
  ok: [1060, 698],            // Game Settings (the first start): Ok; on the main menu, an empty place
  options: [71, 459],         // in a game: Game Options (Save Game is its first line)
  find: [72, 400],            // in a game: Find
  findPlayer: [176, 444],     // Find's list: Player
  found: [267, 274],          // the first player the search found
  physical: [1060, 336],      // a player's Profile: Pace, in the Physical column
};

// On the page: the pointer (with a ring at each click). It is a popover, raised above each dialog the page opens
// (dialogs sit in the top layer).
const OVERLAY = String.raw`(() => {
  if (window.top !== window) return;                 // a frame (the Link window in the PC film) has no pointer of its own
  const css = '#vid-ptr{position:fixed;inset:auto;margin:0;padding:0;border:0;background:transparent;overflow:visible;pointer-events:none;color:inherit}'
    + '#vid-ptr{left:0;top:0;width:30px;height:30px}'
    + '#vid-ptr .ring{position:absolute;left:-16px;top:-16px;width:34px;height:34px;border-radius:50%;border:3px solid #35b673;opacity:0}'
    + '#vid-ptr.down .ring{animation:vring .55s ease-out}@keyframes vring{from{transform:scale(.35);opacity:1}to{transform:scale(1.5);opacity:0}}';
  const raise = () => { const el = document.getElementById('vid-ptr'); if (!el) return; try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch {} };
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style'); style.textContent = css; document.head.append(style);
    const ptr = document.createElement('div'); ptr.id = 'vid-ptr'; ptr.popover = 'manual';
    ptr.innerHTML = '<div class="ring"></div><svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l15 10.5-6.6 1.3 3.9 7.2-2.7 1.4-3.9-7.3L4 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
    ptr.style.left = '640px'; ptr.style.top = '400px'; document.body.append(ptr);
    raise();
    new MutationObserver(raise).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  });
  addEventListener('mousemove', (e) => { const p = document.getElementById('vid-ptr'); if (p) { p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px'; } }, true);
  addEventListener('mousedown', () => { const p = document.getElementById('vid-ptr'); if (!p) return; p.classList.remove('down'); void p.offsetWidth; p.classList.add('down'); }, true);
})();`;

// 4K by default (the owner, 19 December 2026): the page is recorded at a device scale factor of 2 (a 1280x800 viewport in
// CSS pixels, 2560x1600 pixels), so the page's own text and the pointer are sharp. Playwright's recordVideo does not give 2x
// frames (with a scale factor of 2 it puts a 1280x800 picture in the corner of a 2560x1600 frame), so the page is
// recorded with the browser's screencast (CDP Page.startScreencast), which gives the real 2560x1600 frames when the browser
// itself runs at scale 2 (--force-device-scale-factor=2 and no emulated viewport). CM_VIDEO_4K=0 records 1280x800 (1080p films).
const FOURK = process.env.CM_VIDEO_4K !== '0';
const VIDEO_DAY = process.env.CM_VIDEO_DAY || '2026-12-19';
const browser = await chromium.launch(FOURK ? { args: ['--force-device-scale-factor=2', '--window-size=1280,800'] } : {});

// The screencast of a page into an MP4 of constant 30 fps (JPEG frames piped into ffmpeg; the screencast sends a frame
// when the page changes, so the last frame is repeated to the wall clock). The capture starts when this returns.
async function startScreencast(ctx, p, file) {
  const cdp = await ctx.newCDPSession(p);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '14', '-r', '30', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
  // The frames go through test/screencast-writer.mjs: a bounded queue (no write while ffmpeg's input is full, the due frames are
  // caught up after 'drain'), a clear error if ffmpeg falls more than 10 s behind the clock, and a rejected stop() if ffmpeg dies.
  const fw = createFrameWriter({ stream: ff.stdin, done: exited(ff) });
  cdp.on('Page.screencastFrame', async (f) => {
    fw.setFrame(Buffer.from(f.data, 'base64'));
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  const timer = setInterval(() => fw.tick(), 15);
  return { async stop() {
    clearInterval(timer);
    await cdp.send('Page.stopScreencast').catch(() => {});
    await fw.finish();
    return file;
  } };
}
// CM_VIDEO_PACE: the time each caption stays, as a share of what the script says (the overview is 0.75: about 3 minutes).
const PACE = Number(process.env.CM_VIDEO_PACE) > 0 ? Number(process.env.CM_VIDEO_PACE) : (process.argv[3] === 'online-overview' ? 0.75 : 1);
let current = null;                                      // the film being recorded: a failure leaves its screen

// The parts of the capture that are cut out of the film ([start, end] on its clock), and a time on the film's clock.
function cutTime(cuts, t) {
  let gone = 0;
  for (const c of cuts) {
    if (t >= c.end) gone += c.end - c.start;
    else if (t > c.start) gone += t - c.start;
  }
  return Math.round((t - gone) * 1000) / 1000;
}

async function recorder(name, { base = BASE, role = null, mirror = false } = {}) {
  const dir = join(tmp, `video-${name}`);
  // A new profile: no game files, no saves, the game's first start (its Game Settings).
  const ctx = await browser.newContext({ viewport: FOURK ? null : { width: 1280, height: 800 }, acceptDownloads: true,
    serviceWorkers: 'block', ...(FOURK ? {} : { recordVideo: { dir, size: { width: 1280, height: 800 } } }),
    ...(role ? { permissions: ['clipboard-read', 'clipboard-write'] } : {}) });
  if (role) await ctx.addCookies([{ name: 'video-role', value: role, url: base }]);       // video-site.mjs: who the page is
  await ctx.addInitScript(OVERLAY);
  // The page's clock is pinned to a day outside the Christmas windows (christmas.js: the year card "Your 2026 in CM", the
  // snow and the hat), so a film made on another day shows the same page: the card has no Start button of the game's own
  // and a film made while it is on is black (20 December 2026). The Date of the page is the real one moved by a fixed
  // offset (it still runs). CM_VIDEO_DAY=<YYYY-MM-DD> picks another day, none leaves the real clock.
  if (VIDEO_DAY !== 'none') await ctx.addInitScript((day) => {
    const RD = Date, off = RD.parse(`${day}T12:00:00Z`) - RD.now();
    const pinned = new Proxy(RD, {
      construct: (t, a, nt) => Reflect.construct(t, a.length ? a : [RD.now() + off], nt),
      apply: (t) => new RD(RD.now() + off).toString(),
      get: (t, k, r) => (k === 'now' ? () => RD.now() + off : Reflect.get(t, k, r)),
    });
    window.Date = pinned;
  }, VIDEO_DAY);
  // The monthly draw's card (a site notice) is not in the films.
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '#draw-card,#consent-card,#consent{display:none!important}'; document.head.append(s); }));
  // The first-visit tour (tour.js) is not in the films: they show the buttons themselves.
  await ctx.addInitScript(() => { try { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); } catch { /* none */ } });
  // The page's own scripts from this checkout (the films show the page about to be released); the engine, the game
  // files and the server's answers from the site. The service worker is off: it would answer for the page.
  if (!mirror) await ctx.route((url) => url.origin === new URL(BASE).origin && PAGE_JS.has(url.pathname.slice(1)), (route) =>
    route.fulfill({ contentType: 'text/javascript', body: readFileSync(join(WEB, new URL(route.request().url()).pathname.slice(1))) }));
  const p = await ctx.newPage();
  current = { name, p };
  const cap = FOURK ? await startScreencast(ctx, p, join(tmp, `${name}-raw.mp4`)) : null;
  const t0 = Date.now();                                 // the capture starts with the page
  const now = () => (Date.now() - t0) / 1000;
  p.on('dialog', (d) => d.accept());
  p.on('download', (d) => d.cancel().catch(() => {}));
  const pause = (ms) => p.waitForTimeout(ms);
  // A step: its words, shown for ms, in the log; the box pointed at just before it (point, not click) is its zoom.
  const captions = [];
  const cuts = [];
  const marks = {};                                      // mark(name): a chapter's start, on the capture's clock before the cuts
  const mark = (name) => { marks[name] = now(); };
  let pointed = null;
  const say = async (text, sub = '', ms = 3000) => {
    const start = now();
    const dialog = await p.evaluate(() => Boolean(document.querySelector('dialog[open]'))).catch(() => false);   // the tall (9:16) version crops to a dialog
    await pause(ms * PACE);
    captions.push({ text, sub, start, end: now(), focus: pointed, dialog });
    pointed = null;
  };
  const point = async (sel, { steps = 24, wait = 350 } = {}) => {
    const el = typeof sel === 'string' ? p.locator(sel).first() : sel;       // a selector, or a locator (in the PC film's frame)
    await el.scrollIntoViewIfNeeded();
    const b = await el.boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps });
    await pause(wait);
    pointed = { x: b.x, y: b.y, w: b.width, h: b.height };
    return b;
  };
  const click = async (sel, opts) => { const b = await point(sel, opts); pointed = null; await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await pause(500); };
  const type = async (sel, text) => {
    const b = await point(sel);
    await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 3 });
    await p.keyboard.press('ControlOrMeta+A');
    await p.keyboard.type(text, { delay: 85 });
    await pause(400);
  };
  // The game's own screen: a place in its pixels → the page; a press held as a hand would (a quick one can be missed).
  const onGame = async (x, y) => {
    const b = await p.locator('#canvas').boundingBox();
    return { x: b.x + x * b.width / GAME.w, y: b.y + y * b.height / GAME.h, s: b.width / GAME.w };
  };
  const pointGame = async ([x, y], [w, h] = [0, 0], { steps = 24, wait = 350 } = {}) => {
    const c = await onGame(x, y);
    await p.mouse.move(c.x, c.y, { steps });
    await pause(wait);
    pointed = w ? { x: c.x - (w * c.s) / 2, y: c.y - (h * c.s) / 2, w: w * c.s, h: h * c.s } : null;
    return c;
  };
  const clickGame = async (at, opts) => {
    const c = await pointGame(at, undefined, opts);
    pointed = null;
    await p.mouse.down(); await pause(150); await p.mouse.up(); await pause(600);
    return c;
  };
  const typeGame = async (text) => {
    await p.evaluate(() => document.activeElement?.blur());          // a key goes to the game, not to a page's button
    for (const ch of text) { await p.keyboard.down(ch); await pause(70); await p.keyboard.up(ch); await pause(70); }
  };
  const keyGame = async (key) => { await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.down(key); await pause(80); await p.keyboard.up(key); await pause(300); };
  // The game busy (its progress in the bar's status) until it has been quiet for a few seconds.
  const settle = async (min = 2000, quiet = 4) => {
    await pause(min);
    for (let n = 0, t = Date.now(); n < quiet && Date.now() - t < 600000; await pause(1000)) {
      const s = await p.evaluate(() => document.getElementById('status')?.textContent.trim() ?? '');
      n = !s || s === 'Ready' ? n + 1 : 0;
    }
  };
  // The game's screen is on the page: not a black canvas (a film of a black game is not made). A game screen is a picture, so
  // its PNG is large; a black canvas is a few KB.
  const expectGame = async (what) => {
    const png = await p.screenshot({ clip: { x: 300, y: 120, width: 800, height: 520 }, scale: 'css' });
    if (png.length < 60000) throw new Error(`${what}: the game's screen is not there (a black canvas, ${png.length} bytes)`);
  };
  // After a Play click: until the game pressed Ok for the save and has loaded it, then quiet. A fixed wait is not enough:
  // the game types the name one key per input poll, slowly under the recording, and a click or key of the next step
  // ended the typing at "Juventus-2" and ran Ok on it ("File Doesn't Exist", 19 December 2026; playlog.mjs).
  const played = async (name) => {
    const logText = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
    const from = await logText().then((l) => l.length, () => 0);
    for (const t = Date.now(); ; await pause(500)) {
      if (Date.now() - t > 600000) throw new Error(`Play ${name}: no end in 10 minutes`);
      const log = await logText().catch(() => null);   // null: the page reloads (a game was in play)
      const end = log === null ? null : playEnd(log.length < from ? log : log.slice(from), name);
      if (end === 'ok') break;
      if (end) throw new Error(`Play ${name}: ${end}`);
    }
    await p.waitForFunction(() => window.Module?._rt_web_in_game?.() === 1, null, { timeout: 600000, polling: 500 });
    await settle(3000, 4);
    await expectGame(`Play ${name}`);
  };
  // Work that is not in the film: what it shows is cut from the capture.
  const offscreen = async (fn) => {
    const start = now();
    await fn();
    cuts.push({ start, end: now() });
    pointed = null;
  };
  // After Start: the game files come down, the game starts; on its first start, its Game Settings: Ok. The press goes
  // on until the main menu is surely there (on the menu that place is empty).
  const boot = async () => {
    await p.waitForFunction(() => !/Loading the game files/.test(document.getElementById('overlay')?.innerText ?? ''), null, { timeout: 600000 });
    await settle(20000);
    // Ok is pressed only while Game Settings is up: the Bosman Edition's main menu has Extras where Ok is (the menu's
    // photo makes a much larger PNG than the dialog's flat colours), and a press there opens Extras, not the menu.
    for (let i = 0; i < 15; i++) {
      const png = await p.screenshot({ clip: { x: 300, y: 120, width: 800, height: 520 }, scale: 'css' });
      if (png.length > 200000) break;
      await clickGame(AT.ok, { steps: 2, wait: 100 });
      await pause(4000);
    }
    await settle(1000);
    await expectGame('The first start of the game');
  };
  const uploadSave = async () => {
    await click('#saves-open');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), click('#saves-upload')]);
    await chooser.setFiles(SAVE);
    await p.waitForSelector(`#saves-list tr:has-text("${SAVE.name}")`, { timeout: 60000 });
  };
  // queue: the render waits in it (the online films: the host's game stays open while the others are recorded).
  // The capture at 30 fps without the cut parts, and the steps' times on the cut clock (finish makes the film of them;
  // the film made of two recordings, online-pc-address, joins them first).
  const harvest = async () => {
    let webm;
    if (cap) { webm = await cap.stop(); await ctx.close(); }
    else { const video = p.video(); await ctx.close(); webm = await video.path(); }
    const capture = join(tmp, `${name}-capture.mp4`);
    const keep = cuts.length ? `,select='not(${cuts.map((c) => `between(t,${c.start.toFixed(3)},${c.end.toFixed(3)})`).join('+')})',setpts=N/30/TB` : '';
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', webm, '-vf', `fps=30${keep}`, '-c:v', 'libx264', '-preset', FOURK ? 'veryfast' : 'slow', '-crf', '14', '-r', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', capture]);
    const at = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, cutTime(cuts, v)]));
    return { capture, steps: captions.map((c) => ({ ...c, start: cutTime(cuts, c.start), end: cutTime(cuts, c.end) })), cuts, marks: at };
  };
  const finish = async (file, queue = null) => {
    const { capture, steps, cuts: cut } = await harvest();
    const mp4 = join(OUT, file), project = join(OUT, `${name}-project`);
    rmSync(project, { recursive: true, force: true });
    const music = musicOf(name);
    const seconds = composeVideo({ dir: project, capture, log: { captions: steps }, music });
    writeFileSync(join(project, 'steps.json'), JSON.stringify({ steps, cuts: cut }, null, 1));
    const make = async () => {
      render(project, `${mp4}.part.mp4`);
      renameSync(`${mp4}.part.mp4`, mp4);
      console.log(`made ${mp4} (${Math.round(seconds)} s)`);
    };
    if (queue) queue.push(make); else await make();
  };
  // The page before the film's first step: the statistics question answered (No thanks).
  const open = async (url = base) => {
    await p.goto(url);
    await p.getByText('Got it', { exact: true }).click({ timeout: role === 'host' || role === 'member' ? 6000 : 1 }).catch(() => {});   // a Club Legend's What's new
    await p.waitForSelector('#go');
    await p.click('#consent-no', { timeout: 8000 }).catch(() => {});
  };
  return { p, ctx, mark, pause, say, point, click, type, pointGame, clickGame, typeGame, keyGame, settle, played, expectGame, offscreen, boot, uploadSave, open, harvest, finish };
}

// In a game: Find, Player, the name, the first player found; his Profile, pointed at his Pace.
async function findPlayer(v, name) {
  await v.clickGame(AT.find);
  await v.clickGame(AT.findPlayer);
  await v.typeGame(name);
  await v.keyGame('Enter');
  await v.settle(1500, 2);
  await v.clickGame(AT.found);
  await v.settle(1500, 2);
  await v.pointGame(AT.physical, [330, 60]);
}

// ---- How to edit a saved game (and a data set) ----
async function editorVideo() {
  const v = await recorder('editor');
  const { p } = v;
  await v.open();
  await v.say('How to edit a saved game', 'its players, or your own database for new games', 3800);
  await v.point('#go');
  await v.say('Start the game as usual', '', 2000);
  await v.click('#go');
  await v.offscreen(async () => { await v.boot(); await v.uploadSave(); await v.click('#saves-close'); });
  await v.point('#saves-open');
  await v.say('The editor is in Saved games', 'the button at the top of the page', 2600);
  await v.click('#saves-open');
  const row = `#saves-list tr:has-text("${SAVE.name}")`;
  await p.waitForSelector(`${row} button[data-more]`);
  await v.say('Edit in Squad Hub is in each saved game\'s ⋯ menu', '', 2200);
  await v.click(`${row} button[data-more]`);   // Edit is in the row's ⋯ menu
  await v.click(`${row} button[data-edit]`);
  await p.waitForSelector('#editor[open] .ed-row', { timeout: 120000 });
  await v.say('The editor lists the players of the save, best first', 'Search by a player\'s name or by a club', 3600);
  await v.type('#editor-search', 'del piero');
  await p.waitForFunction(() => /piero/i.test(document.querySelector('.ed-row')?.textContent ?? ''), null, { timeout: 60000 });
  await v.say('Pick the player', '', 1400);
  await v.click('.ed-row');
  await p.waitForSelector('#editor-form [data-f="Pace"]');
  await v.say('His ability, positions, attributes and hidden attributes', 'Attributes go from 1 to 20, ability from 1 to 200', 3800);
  await v.type('[data-f="ca"]', '190');
  await v.type('[data-f="Pace"]', '20');
  await p.press('[data-f="Pace"]', 'Tab');
  await v.say('A changed field is marked, and counts at once', 'change as many as you like, then pick another, or save', 3400);
  await v.point('#editor-save');
  await v.say('Save writes them into the saved game', 'The save as it was is kept too, as an older copy', 3400);
  await v.click('#editor-save');
  await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent), null, { timeout: 120000 });
  await v.pause(1200);
  await v.click('#editor-close');
  // The edited save in the game: Play, then Find.
  await v.click('#saves-open');
  await v.point(`${row} button[data-play]`);
  await v.say('Play it: the game loads the edited save', '', 2400);
  await v.click(`${row} button[data-play]`);
  await v.offscreen(() => v.played(SAVE.name));
  await v.pointGame(AT.find, [110, 50]);
  await v.say('In the game, Find the player', '', 2200);
  await findPlayer(v, 'Del Piero');
  await v.say('He has his new ratings', 'Pace 20, as set in the editor', 4200);
  // A data set: the Editor button.
  await v.point('#editor-open');
  await v.say('The Editor button edits data sets too', 'your own copy of the game\'s database, for new games', 3600);
  await v.click('#editor-open');
  await p.waitForSelector('#editor[open] #editor-new');
  await v.say('Make one from the game\'s own data', 'give it a name', 2400);
  await v.type('#editor-new-name', 'My database');
  await v.click('#editor-new');
  await p.waitForSelector('#editor .ed-row', { timeout: 180000 });
  await v.type('#editor-search', 'del piero');
  await p.waitForFunction(() => /piero/i.test(document.querySelector('.ed-row')?.textContent ?? ''), null, { timeout: 60000 });
  await v.click('.ed-row');
  await p.waitForSelector('#editor-form [data-f="club"]');
  await v.say('Move a player to another club, change his contract or ratings', '', 2800);
  await v.type('[data-f="club"]', 'AC Milan (Italy)');
  await p.press('[data-f="club"]', 'Tab');
  await v.point('#editor-add');
  await v.say('Add a player creates a new one', '', 2400);
  await v.click('#editor-save');
  await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent), null, { timeout: 180000 });
  await v.pause(800);
  await v.click('#editor-close');
  await v.click('#saves-open');
  await v.click('#saves .tabs [data-tab="sets"]');
  await p.waitForSelector('#sets-list [data-set-use]');
  await v.point('#sets-list [data-set-use]');
  await v.say('To play it: Saved games, Databases, Use', 'then start a new game: it uses your database', 4000);
  await v.click('#saves-close');
  await v.say('Have fun!', SITE, 3200);
  await v.finish('editor.mp4');
}

// ---- How to use the app ----
async function appVideo() {
  const v = await recorder('app');
  const { p } = v;
  await v.open();
  await v.say('How to play in your browser', 'the whole game, free, nothing to install', 3800);
  await v.point('#go');
  await v.say('The first visit downloads the game files into this browser', 'once; the next visits start at once', 3600);
  await v.click('#go');
  await v.pause(2500);
  await v.offscreen(() => v.boot());
  await v.pointGame([640, 420]);
  await v.say('The game runs in this tab', 'mouse and keys as in the original; on a touch screen, tap and long press', 3800);
  await v.point('#saves-open');
  await v.say('Your saved games stay in this browser', 'Saved games lists them', 2600);
  await v.click('#saves-open');
  await v.point('#saves-upload');
  await v.say('Upload brings a save in', 'a .sav file from the PC game, or a .zip of saves', 3000);
  const [chooser] = await Promise.all([p.waitForEvent('filechooser'), v.click('#saves-upload')]);
  await chooser.setFiles(SAVE);
  await p.waitForSelector(`#saves-list tr:has-text("${SAVE.name}")`, { timeout: 60000 });
  await v.say('It is in the list, ready to play', '', 2200);
  await v.point('#saves-list button[data-kind="save"]');
  await v.say('Download keeps a copy as a file', 'for the PC game, or to bring it to another device', 3200);
  await v.point('#saves-all');
  await v.say('Download all keeps a copy of everything', 'a browser may delete a site\'s data by itself: keep copies', 3800);
  await v.point('#saves-list button[data-play]');
  await v.say('Play loads a save at once', '', 2200);
  await v.click('#saves-list button[data-play]');
  await v.offscreen(() => v.played(SAVE.name));
  await v.say('Your game, where you left it', '', 3000);
  await v.pointGame(AT.options, [110, 50]);
  await v.clickGame(AT.options);                        // Game Options opens its menu, Save Game the first line
  await v.say('Save in the game as usual: Game Options, Save Game', 'the save goes to Saved games', 3600);
  await v.keyGame('Escape');                            // closes the menu (checked: a second click on Game Options closes it too)
  await v.click('#saves-open');
  await v.click('#saves .tabs [data-tab="tactics"]');
  await v.say('Tactics: the ones you saved in the game', 'download them, or upload a .tct from the PC game or a friend', 3800);
  await v.click('#saves .tabs [data-tab="sets"]');
  await p.waitForSelector('#sets-lib button[data-lib-get]', { timeout: 30000 });
  await v.say('Databases: play another season', 'free databases to download, or your own', 3600);
  await v.point('#sets-lib button[data-lib-get]');
  await v.say('Get one from the list', '', 2200);
  await v.click('#sets-lib button[data-lib-get]');
  await p.waitForSelector('#sets-season', { timeout: 180000 });
  await v.point('[data-set-go]');
  await v.say('Use it for your next new game', 'its season is chosen for you; the next new game is played with it', 4000);
  await v.click('[data-set-go]');
  await v.pause(1200);
  if (await p.isVisible('#saves[open]')) await v.click('#saves-close');
  if (await p.isVisible('#fullscreen')) {
    await v.point('#fullscreen');
    await v.say('Full screen gives the game the whole screen', '', 2600);
  }
  await v.click('#account-open');
  await p.waitForSelector('#account[open]');
  await v.say('Cloud Saves: your saves on every computer, iPad and phone', 'an optional membership; the game itself is free', 4000);
  await v.point('#account-signin');
  await v.say('Sign in with Google, then become a member', 'each save goes to the cloud, and comes to your other devices', 4000);
  await v.click('#account-close');
  await v.click('#help-open');
  await p.waitForSelector('#help[open]');
  await v.say('Help has the controls, the touch gestures and tips', '', 3200);
  if (await p.isVisible('#help-report-open')) {
    await v.point('#help-report-open');
    await v.say('Something wrong? Send to the developer', 'your note, the log and your save', 3600);
  }
  await v.click('#help-close').catch(() => p.keyboard.press('Escape'));
  await v.say('On an iPhone or iPad: Share, Add to Home Screen', 'it then opens like an app', 3800);
  await v.say('Have fun!', SITE, 3200);
  await v.finish('app.mp4');
}

// ---- Squad Hub: the full tour (every tab, and what it is for) ----
// Recorded as a member (the owner, 19 December 2026), on the local mirror (video-site.mjs, role "member": a made-up
// Squad Player, Membership and no early access; the page, the engine and the game files are the live site's). What
// Squad Hub gives a member the page decides from /api/me alone (scout.js scoutAccess: user.cloud) and reads from the
// save in the browser, so the mirror fakes nothing else for it; the member's Cloud Saves are refused on the mirror. Each
// part a free player does not have says "Members only" (editor.js: access() !== 'full'; the price is the server's offer,
// cloud.mjs CM_PRICE, "$5 a month"). It only looks: the star and the eye are taken back off the film, nothing is saved.
// The early features show as the page shows them to a member who is no Club Legend: their locked line with the day
// (the live site's /api/me early.features on 19 December 2026: own-club 22 December, plain-pc-download 28 December).
// A day that has passed makes those captions wrong: check them before a new recording.
async function squadhubVideo(site) {
  const v = await recorder('squadhub', { base: site.base, role: 'member', mirror: true });
  const { p } = v;
  await v.open();
  await v.say('Squad Hub: the full tour', 'every tab, and what it is for', 3800);
  await p.click('#go');
  await startOnline(v);                                      // the game files, the game's first start: cut out
  await v.offscreen(async () => { await v.uploadSave(); await v.click('#saves-close'); });
  const row = `#saves-list tr:has-text("${SAVE.name}")`;
  await v.say('Some parts of Squad Hub are for members only', 'Membership is $5 a month; the game itself is free. This tour is a member\'s', 4400);
  // Its start page
  await v.point('#editor-open');
  await v.say('Squad Hub is in the bar at the top', 'the players of your saved games, and data sets for new games', 3800);
  await v.click('#editor-open');
  await p.waitForSelector('#editor[open] #editor-new');
  await v.say('Its start page: a saved game, or a data set', 'a data set is your own copy of the game\'s database, for new games', 3400);
  await v.click('#editor-close');
  await v.click('#saves-open');
  await p.waitForSelector(`${row} button[data-more]`);
  await v.click(`${row} button[data-more]`);
  await v.point(`${row} button[data-edit]`);
  await v.say('Or from Saved games: a save\'s ⋯ menu, Edit in Squad Hub', 'Download for the PC game, under it: Club Legends first, everyone from 28 December 2026', 4800);
  await v.click(`${row} button[data-edit]`);
  await p.waitForSelector('#editor[open] .ed-row', { timeout: 120000 });
  await v.point('#editor-tabs');
  await v.say('A saved game opens on four tabs', 'Players, Scout, Staff and Clubs', 3200);
  // Players
  await v.point('#editor-results');
  await v.say('Players: everyone in the save, best first', 'search by name or club; current and potential ability on the right', 3400);
  await v.point('#editor-league');
  await p.selectOption('#editor-league', 'Serie A');
  await v.pause(600);
  const juve = await p.$$eval('#editor-club option', (o) => o.find((x) => x.textContent === 'Juventus')?.value);
  await v.point('#editor-club');
  await p.selectOption('#editor-club', juve);
  await p.waitForFunction(() => /Del Piero/.test(document.getElementById('editor-results')?.textContent ?? ''), null, { timeout: 60000 });
  await v.point('.ed-filters');
  await v.say('Filter by nationality, league and club', 'here Serie A and Juventus: the whole squad', 3400);
  await v.click('#editor-results .ed-row:has-text("Del Piero")');
  await p.waitForSelector('#editor-form [role="tab"]');
  const tab = (name) => `#editor-form [role="tab"]:has-text("${name}")`;
  await v.click(tab('Details'));
  await v.point('#editor-form [role="tablist"]');
  await v.say('A player, in tabs: Details first', 'Members only · nationality, caps, value, squads, condition', 4200);
  await v.click(tab('Attributes'));
  await v.say('Attributes: as on his profile in the game', 'positions and attributes, 1 to 20: free players have these too', 4000);
  await v.point('#ed-colours');
  await p.selectOption('#ed-colours', 'red');
  await v.say('Colours: green or red for the best values', 'your choice, kept in this browser', 3400);
  await p.selectOption('#ed-colours', 'green');
  await v.pause(300);
  await v.point('#editor-form h4:has-text("Hidden")');
  await v.say('And the hidden attributes the game never shows', 'consistency, important matches, injury proneness and more', 3800);
  await v.click(tab('Personality'));
  await v.say('Personality: the seven traits the game hides', 'Members only · and his favourite and disliked people and clubs', 4000);
  await v.click(tab('Contract'));
  await v.say('Contract: wage, dates, bonuses, clauses, transfer status', 'Members only', 3000);
  // Scout
  await v.click('#editor-tab-scout');
  await p.waitForSelector('#scout-filters [data-preset="wonderkids"]');
  await v.point('#scout-filters');
  await v.say('Scout: players by age, nationality and position', 'and by lowest potential, ability and up to three attributes', 4000);
  await v.click('[data-preset="wonderkids"]');
  await p.waitForSelector('#scout-results .sl-star', { timeout: 60000 });
  await v.point('#scout-results');
  await v.say('Wonderkids: 19 or younger, potential 180 or more', 'Members only · the best 100 matches; a free player sees the first 3', 4200);
  await v.click('#scout-results .sl-star');
  await v.point('#scout-results .sl-star');
  await v.say('The star puts him on your manager\'s Short List', 'Members only · Save the game file keeps it', 3800);
  await v.click('#scout-results .sr-eye');
  await v.point('#scout-results .sr-eye');
  await v.say('The eye asks your club\'s scouts to watch him', 'Members only · their reports come in the game\'s news', 3800);
  await v.offscreen(async () => {                             // both taken back: nothing changed
    await p.click('#scout-results .sl-star'); await p.click('#scout-results .sr-eye');
    await p.waitForSelector('#editor-save', { state: 'hidden' });
  });
  // Staff, Clubs
  await v.click('#editor-tab-managers');
  await p.waitForSelector('#managers-results [data-mgr]');
  await v.click('#managers-results [data-mgr]');
  await p.waitForSelector('#editor-form [data-attr]');
  await v.say('Staff: the attributes the game keeps hidden', 'Members only · here your own manager, Sam Demo', 3600);
  await v.point('#managers-job');
  await p.selectOption('#managers-job', { label: 'Scout' });
  await v.pause(500);
  await v.say('Any member of staff, by name, club or job', 'Members only · managers, coaches, scouts, physios, chairmen', 3200);
  await v.click('#editor-tab-clubs');
  await p.waitForSelector('#clubs-search');
  await v.type('#clubs-search', 'Juventus');
  const club = p.locator('#clubs-results [data-club]').filter({ hasText: /^Juventus$/ });
  await club.waitFor();
  await v.click(club);
  await p.waitForSelector('#editor-form h4:has-text("Finances")');
  await v.say('Clubs: any club\'s details, kits and stadium', 'Members only · each value can be changed', 3800);
  // Its finances to the top of the panel (a heading at the panel's foot is "visible" and would not scroll).
  await p.$eval('#editor-form h4:has-text("Finances")', (h) => h.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  await v.pause(900);
  await v.point('#editor-form h4:has-text("Finances")');
  await v.say('And its finances: balance, wages, money in and out', 'Members only · the game shows them for your own club only', 4000);
  await v.point('#editor-review');
  await v.say('Season review: a finished season of this save', 'and a picture to share; this new game has none yet', 3600);
  // A data set
  await v.click('#editor-home-button');
  await p.waitForSelector('#editor-new');
  await v.point('#editor-new');
  await v.say('A data set: name it, then New data set', 'a copy of the game\'s own database, about 60 MB', 3400);
  await v.offscreen(async () => {                             // the name typed and the copy: cut out
    await p.fill('#editor-new-name', 'My database');
    await p.click('#editor-new');
    await p.waitForSelector('#editor-results .ed-row', { timeout: 180000 });
  });
  await v.click('#editor-results .ed-row:has-text("Totti")');
  await p.waitForSelector('#editor-form [data-f="club"]');
  await v.say('Its players: name, nationality, club and contract too', 'and ability, positions and attributes; Add a player makes a new one', 3800);
  await v.click('#editor-tab-ownclub');
  await p.waitForSelector('#editor-ownclub .early-locked');
  await v.point('#editor-ownclub .early-locked');
  await v.say('Create club: your own club in any league, with its squad', 'Club Legends first, everyone from 22 December 2026', 4200);
  await v.click('#editor-tab-ownplayer');
  await p.waitForSelector('#editor-ownplayer .early-locked');
  await v.say('Create player: a new player of your own', 'Club Legends first, everyone from 22 December 2026', 3600);
  await v.click('#editor-home-button');
  await p.waitForSelector('#editor-databases');
  await v.point('#editor-databases');
  await v.say('To play a data set: Saved games, Databases, Use', 'then start a new game with it', 3600);
  await v.click('#editor-close');
  await v.say('Have fun!', 'cm0102.app', 3200);
  await v.finish('squadhub.mp4');
}

// ---- Squad Hub: the deep dive (how to use it, with worked examples) ----
// The tour shows what each tab is; this shows how to use them, each result checked in the game. As the tour: a made-up
// member on the local mirror (video-site.mjs, role "member"), "Members only" on each part a free player lacks
// (editor.js access(); the price: cloud.mjs CM_PRICE, "$5 a month"). The worked examples, on the recording save only
// (a copy in this throwaway browser profile; the page keeps the save as it was as an older copy):
// 1. a wonderkid from the Scout onto the Short List (the star) and to the scouts (the eye); 2. a player's Pace and
// contract; 3. a coach picked by the ratings the game hides (Staff); 4. a club's money (Clubs, read only); the save is
// saved, played, and each change shown on the game's own screens (Find; Player & Staff Search, Short List). The scouts'
// reports come as news about 30 days later (README, "Scout a player"): not shown, the film plays no days.
// 5. a data set with a new player, chosen with Use, and a new game started with it, where he plays.
// The page is started again (reload) before the new game, as the game's first screen is where Start New Game is.
const P = (x, y) => [Math.round((x - 56) * 1280 / 1168), Math.round((y - 44) * 800 / 730)];   // a place on the page → the game's picture
const IN = {
  contract: P(705, 161), manager: P(122, 245), search: P(255, 362), shortList: P(302, 161), listRow: P(705, 348),
  expires: P(705, 293), database: P(461, 178), startNew: P(461, 267), italyOff: P(632, 432), italyOn: P(632, 594),
  next: P(1084, 741), extras: P(951, 647), back: P(578, 741), second: P(800, 420), italian: P(255, 513), juventus: P(265, 593), takeControl: P(1110, 61),
};
async function squadhubDeepVideo(site) {
  const v = await recorder('squadhubdeep', { base: site.base, role: 'member', mirror: true });
  const { p } = v;
  const row = `#saves-list tr:has-text("${SAVE.name}")`;
  await v.open();
  await v.say('Squad Hub: the deep dive', 'how to use it, with worked examples', 3800);
  await p.click('#go');
  await startOnline(v);                                      // the game files, the game's first start: cut out
  await v.offscreen(async () => {
    await p.click('#saves-open');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.click('#saves-upload')]);
    await chooser.setFiles(SAVE);
    await p.waitForSelector(row, { timeout: 60000 });
    await p.click('#saves-close');
  });
  await v.say('Some parts of Squad Hub are for members only', 'Membership is $5 a month; the game itself is free. This film is a member\'s', 4800);
  // 1. A wonderkid
  await v.click('#saves-open');
  await v.click(`${row} button[data-more]`);
  await v.point(`${row} button[data-edit]`);
  await v.say('Open your save: Saved games, ⋯, Edit in Squad Hub', 'a new Juventus game, on its first day', 3800);
  await v.click(`${row} button[data-edit]`);
  await p.waitForSelector('#editor[open] .ed-row', { timeout: 120000 });
  await v.click('#editor-tab-scout');
  await p.waitForSelector('[data-preset="wonderkids"]');
  await v.click('[data-preset="wonderkids"]');
  await p.waitForSelector('#scout-results .sl-star', { timeout: 60000 });
  const kid = (await p.textContent('#scout-results .scout-item b')).trim();
  await v.point('#scout-results .scout-item');
  await v.say('1. Find a wonderkid: Scout, Wonderkids', 'Members only · 19 or younger, potential 180 or more, best first', 4200);
  await v.click('#scout-results .sl-star');
  await v.point('#scout-results .sl-star');
  await v.say(`The star puts ${kid} on Sam Demo's Short List`, 'Members only', 3400);
  await v.click('#scout-results .sr-eye');
  await v.point('#scout-results .sr-eye');
  await v.say('The eye: your club\'s scouts watch him', 'Members only · their reports come as news about 30 days later', 4200);
  // 2. A player
  await v.click('#editor-tab-players');
  await v.type('#editor-search', 'del piero');
  await p.waitForFunction(() => /piero/i.test(document.querySelector('#editor-results .ed-row')?.textContent ?? ''), null, { timeout: 60000 });
  await v.click('#editor-results .ed-row');
  await p.waitForSelector('#editor-form [role="tab"]');
  await v.click('#editor-form [role="tab"]:has-text("Attributes")');
  const pace = await p.inputValue('#editor-form [data-f="Pace"]');
  await v.type('#editor-form [data-f="Pace"]', '20');
  await p.press('#editor-form [data-f="Pace"]', 'Tab');
  await v.point('#editor-form [data-f="Pace"]');
  await v.say(`2. Change a player: Del Piero's Pace, ${pace} to 20`, 'a changed field is marked, and counts when you leave it', 4200);
  await v.click('#editor-form [role="tab"]:has-text("Contract")');
  await p.fill('#editor-form [data-f="c:end"]', '2006-06-30');
  await p.press('#editor-form [data-f="c:end"]', 'Tab');
  await v.point('#editor-form [data-f="c:end"]');
  await v.say('His contract now ends in June 2006', 'Members only · wage, bonuses, clauses and squad status are here too', 4200);
  await v.point('#editor-save');
  await v.say('Save the game file writes every change', 'the Short List, the scouts and Del Piero, in one go', 3600);
  await v.click('#editor-save');
  await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent), null, { timeout: 120000 });
  await v.point('#editor-note');
  await v.say('Saved. The save as it was is kept too', 'Saved games, Older copies', 3400);
  // 3. A coach
  await v.click('#editor-tab-managers');
  await p.waitForSelector('#managers-job');
  await v.point('#managers-job');
  await p.selectOption('#managers-job', { label: 'Coach' });
  await p.waitForSelector('#managers-results [data-mgr]');
  await v.say('3. Pick a coach: Staff, Job: Coach', 'Members only · every coach of the save, best first by ability', 4000);
  await v.click('#managers-results [data-mgr]');
  await p.waitForSelector('#editor-form h4:has-text("Coaching")');
  await v.point('#editor-form h4:has-text("Coaching")');
  await v.say('His ratings the game keeps hidden', 'Members only · Coaching Outfield Players, Working With Youngsters and more', 4600);
  // 4. A club's money
  await v.click('#editor-tab-clubs');
  await p.waitForSelector('#clubs-search');
  await v.type('#clubs-search', 'Juventus');
  const club = p.locator('#clubs-results [data-club]').filter({ hasText: /^Juventus$/ });
  await club.waitFor();
  await v.click(club);
  const budget = '#editor-form p:has-text("transfer budget")';
  await p.waitForSelector(budget);
  await p.$eval('#editor-form h4:has-text("Finances")', (h) => h.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  await v.pause(900);
  await v.point(budget);
  await v.say('4. A club\'s money: Clubs, Juventus, Finances', 'Members only · a larger balance, a larger transfer budget; left as it is here', 4600);
  await v.click('#editor-close');
  // The save in the game
  await v.click('#saves-open');
  await v.point(`${row} button[data-play]`);
  await v.say('Play loads the edited save in the game', '', 2600);
  await v.click(`${row} button[data-play]`);
  await v.offscreen(() => v.played(SAVE.name));
  await v.pointGame(AT.find, [110, 50]);
  await v.say('Check it in the game: Find, Player, Del Piero', '', 2600);
  await findPlayer(v, 'Del Piero');
  await v.say('In the game: Del Piero\'s Pace is 20', 'Find, Player, his profile', 3800);
  await v.clickGame(IN.contract);
  await v.pause(800);
  await v.pointGame(IN.expires, [1100, 26]);
  await v.say('His contract expires 30.6.06', 'the game\'s own Contract page', 3400);
  await v.clickGame(IN.manager);
  await v.clickGame(IN.search);
  await v.clickGame(IN.shortList);
  await v.pause(800);
  await v.pointGame(IN.listRow, [1080, 26]);
  await v.say(`${kid} is on Sam Demo's Short List`, 'Sam Demo, Player & Staff Search, Short List', 4000);
  // 5. A data set, and a new game with it
  await v.click('#editor-open');
  await p.waitForSelector('#editor-new');
  await v.point('#editor-new');
  await v.say('5. Your own database: New data set', 'a copy of the game\'s data, for new games', 3400);
  await v.offscreen(async () => {                             // the name typed and the copy: cut out
    await p.fill('#editor-new-name', 'My database');
    await p.click('#editor-new');
    await p.waitForSelector('#editor-results .ed-row', { timeout: 180000 });
  });
  await v.click('#editor-add');
  await p.waitForSelector('#editor-apply');
  await v.say('Add a player opens a new player\'s form', 'attributes left at 0 are random: the game sets them when a new game starts', 3400);
  await v.type('#editor-form [data-f="first"]', 'Nico');
  await v.type('#editor-form [data-f="second"]', 'Demo');
  await v.type('#editor-form [data-f="club"]', 'Juventus (Italy)');
  await p.press('#editor-form [data-f="club"]', 'Tab');
  await v.type('#editor-form [data-f="ca"]', '150');
  await v.type('#editor-form [data-f="pa"]', '190');
  await p.press('#editor-form [data-f="pa"]', 'Tab');
  await v.point('#editor-form .ed-name');
  await v.say('Add a player: Nico Demo, at Juventus', 'ability 150, potential 190, born 1983', 3800);
  await v.click('#editor-apply');
  await v.pause(600);
  await v.point('#editor-save');
  await v.say('Add this player, then Save the data set', '', 2800);
  await v.click('#editor-save');
  await p.waitForFunction(() => /^Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 180000 });
  await v.click('#editor-close');
  // Start New Game is on the game's first screen: the page started again, the game files from this browser (cut out).
  await v.say('Here the page is reloaded, for the game\'s first screen', 'Start New Game is there', 3200);
  await v.offscreen(async () => {
    await p.reload();
    await p.getByText('Got it', { exact: true }).click({ timeout: 6000 }).catch(() => {});   // What's new, again after the reload
    await p.click('#go', { timeout: 15000 }).catch(() => {});     // a reload starts the game by itself (no Start to press)
    if (await p.isVisible('#go').catch(() => false)) throw new Error('The page after the reload shows a start box that is not the game (the year card?)');
  });
  await startOnline(v);
  await v.click('#saves-open');
  await v.click('#saves .tabs [data-tab="sets"]');
  await p.waitForSelector('#sets-list [data-set-use]');
  await v.click('#sets-list [data-set-use]');
  await p.waitForSelector('[data-set-go]');
  await v.point('[data-set-go]');
  await v.say('Saved games, Databases, Use', 'then Use for my next new game', 3400);
  await v.click('[data-set-go]');
  await v.pause(800);
  await v.click('#saves-close');
  // The screen shows the new choice the next time it opens (the page says so): Extras and Back, off the film.
  await v.offscreen(async () => { await v.clickGame(IN.extras); await v.pause(1500); await v.clickGame(IN.back); await v.pause(1500); });
  await v.pointGame(IN.database, [537, 82]);
  await v.say('The first screen says it: 2001/02, My database', '', 3200);
  await v.clickGame(IN.startNew);
  await v.say('Start New Game, as usual', 'the new-game steps (Italy, a name, Juventus) are cut here', 3400);
  await v.offscreen(async () => {
    await v.clickGame(IN.italyOff); await v.clickGame(IN.italyOn);
    await v.clickGame(IN.next); await v.pause(70000);
    await v.typeGame('Sam'); await v.clickGame(IN.second); await v.typeGame('Demo');
    await v.clickGame(IN.next); await v.pause(3000);
    await v.clickGame(IN.italian); await v.clickGame(IN.next); await v.pause(3000);
    await v.clickGame(IN.juventus); await v.clickGame(IN.next); await v.pause(3000);
    await v.clickGame(IN.takeControl); await v.pause(4000);
    await v.clickGame(IN.next); await v.pause(15000);
    await v.clickGame(IN.next); await v.pause(30000);
    await v.settle(2000, 4);
  });
  await v.pointGame(AT.find, [110, 50]);
  await v.say('Your new game: Find, Player, Nico Demo', '', 2600);
  await findPlayer(v, 'Nico Demo');
  await v.say('Nico Demo plays for Juventus in the new game', 'the game set his attributes from his ability', 4200);
  await v.say('Have fun!', 'cm0102.app', 3200);
  // The music: the app's take, then the editor's (the film is longer than one take).
  if (!process.env.CM_VIDEO_MUSIC_SQUADHUBDEEP && !process.env.CM_VIDEO_MUSIC) {
    const music = join(tmp, 'music-deep.mp3'), dir = join(WEB, 'test', 'video-music');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(dir, 'matchday-manager-app.mp3'), '-i', join(dir, 'matchday-manager-editor.mp3'),
      '-filter_complex', '[0][1]acrossfade=d=6', music]);
    process.env.CM_VIDEO_MUSIC_SQUADHUBDEEP = music;
  }
  await v.finish('squadhubdeep.mp4');
}

// ---- Settings: the options tour (every option, what it does, who has it) ----
// The rows, their tabs and their words are settings.js GROUPS (Options: the game's own, under their group headings;
// Patches: the ones this site added, each with a feature key) and features.js; who has each is early.js on the live
// /api/me. Recorded signed out (no member role: nothing in Settings' options is Membership's), on the local mirror only
// for the page's scripts from this checkout. The early options show as the page shows them to a player who is no Club
// Legend: the locked line with the day (the live site's early.features on 19 December 2026: history-appearances
// 21 December, pause-injury-levels 22 December, squad-size-limit and rules-this-game 28 December, contract-back and
// quick-result-button 1 January 2027). A day that has passed makes those captions wrong: check them before a new
// recording. Four effects are shown in the game on the recording save (Hidden attributes column with Red for the best,
// Your manager's attributes, Chairmen's attributes, School: wonderkids only); the others are said, with their row.
const OPT = (x, y) => [Math.round((x - 56) * 1280 / 1168), Math.round((y - 44) * 800 / 730)];   // a place on the page → the game's picture
const FIND = { club: [191, 403], nonPlayer: [191, 423], player: [191, 443], first: [267, 274], second: OPT(250, 320),
  profileTab: OPT(302, 161), generalInfo: OPT(1108, 161), chairman: OPT(290, 527) };
async function settingsVideo(site) {
  const v = await recorder('settings', { base: site.base, mirror: true });
  const { p } = v;
  const row = `#saves-list tr:has-text("${SAVE.name}")`;
  const locked = (box, label) => p.locator(`${box} p.row:has-text("${label}") + .early-locked`);
  const set = async (id, value) => { await v.point(`#opt-${id}`); await p.selectOption(`#opt-${id}`, value); await v.pause(500); };
  // In the game: Find, a tab of its menu, a name, Enter, the first one found.
  const find = async (tab, name, pick = FIND.first) => {
    await v.clickGame(AT.find); await v.clickGame(tab); await v.typeGame(name); await v.keyGame('Enter');
    await v.settle(1500, 2); await v.clickGame(pick); await v.settle(1500, 2);
  };
  await v.open();
  await v.say('Settings: the options tour', 'every option, what it does, and who has it', 3800);
  await p.click('#go');
  await startOnline(v);                                      // the game files, the game's first start: cut out
  await v.offscreen(async () => {
    await v.uploadSave();
    await p.click(`${row} button[data-play]`);
    await v.played(SAVE.name);
  });
  await v.point('#settings-open');
  await v.say('Settings is in the bar at the top', 'the game\'s options from the page; the game\'s own Options box has them too', 4000);
  await v.click('#settings-open');
  await p.waitForSelector('#opt-display');
  await v.point('#settings-tabs');
  await v.say('Options, Patches and Backgrounds', 'Options: the game\'s own; Patches: the ones this site added (Backgrounds: its pictures)', 4400);
  await v.point('#help-colours');
  await v.say('This page: Language, and Colours of the attribute numbers', 'green or red for the best, in the game and in Squad Hub', 4200);
  await p.selectOption('#help-colours-pick', 'red');            // for the example in the game, below
  await v.point('#settings-game h4:has-text("Screen")');
  await v.say('Screen: display mode, sharp picture, sound, colours and more', 'display mode and sound apply when the page loads again', 4200);
  await v.point('#settings-game h4:has-text("Game")');
  await v.say('Game: space to continue, shortcuts, clickable names, team views', 'full player search, faster holidays, save backups, changing rules', 4600);
  await v.point('#opt-squad_numbers_99');
  await v.say('Squads: squad numbers 1 to 99', 'new numbers from now on; new games keep database numbers', 3800);
  await v.point('#rules-this-game');
  await v.say('Rules of the game in play: six rules for the game you play', 'Club Legends first, everyone from 28 December 2026', 4200);
  // Patches
  await v.click('#settings-tab-patches');
  await p.waitForSelector('#opt-hidden_attributes');
  await v.say('Patches: the options this site added', 'each new option is Club Legends\' first, then everyone\'s', 3600);
  await v.click('#settings-patches button.info-tag[data-info="pause_minor_injury"]');
  await v.point('#settings-patches [data-info-text="pause_minor_injury"]');
  await v.say('Pause on injury: Off or the game\'s own warnings, for all', 'Bigger knocks and Every knock: Club Legends first, everyone from 22 December 2026', 5000);
  await v.click('#settings-patches button.info-tag[data-info="pause_minor_injury"]');
  await v.point(locked('#settings-patches', 'Quick Result button'));
  await v.say('Quick Result button: off, so it is not pressed by accident', 'Club Legends first, everyone from 1 January 2027', 4200);
  await v.point(locked('#settings-patches', 'History appearances'));
  await v.say('History appearances: starts (subs), total, or league only', 'Club Legends first, everyone from 21 December 2026', 4200);
  await v.point(locked('#settings-patches', 'Contract back'));
  await v.say('Contract back: change your offer before the player answers', 'Club Legends first, everyone from 1 January 2027', 4200);
  await v.point(locked('#settings-patches', 'Squad size limit'));
  await v.say('Squad size limit: 60 or 75 players, for a new game', 'Club Legends first, everyone from 28 December 2026', 4200);
  await v.point('#opt-board_allows_any_fee');
  await v.say('Board allows any fee: your deals go through', 'board confidence still drops; it needs a transfer, not shown here', 4200);
  await v.point('#opt-uncapped_attributes');
  await v.say('Attributes above 20, Any club\'s finances, All jobs together', 'for everyone; not shown here (this save has one nation, no attribute above 20)', 4600);
  // The examples: on, then seen in the game
  await set('hidden_attributes', 'on');
  await v.say('Example: Hidden attributes column, On', 'a 4th column on the profile with the attributes the game hides', 3800);
  await set('manager_attributes', 'on');
  await set('chairman_attributes', 'on');
  await set('school_wonderkids', 'on');
  await v.say('And Your manager\'s, Chairmen\'s attributes, School: wonderkids', 'each applies when the game next waits for you', 3800);
  await v.click('#account-close');
  await v.pointGame(AT.find, [110, 50]);
  await v.say('In the game: Find, Player, Del Piero', '', 2400);
  await find(AT.findPlayer, 'Del Piero');
  await v.pointGame(OPT(1000, 370), [285, 274]);
  await v.say('Del Piero\'s profile: the Hidden column', 'and the numbers in Red for the best (This page, Colours)', 4400);
  await v.pointGame(AT.find, [110, 50]);
  await v.say('Find, Non-Player, Sam Demo', '', 2400);
  await find(FIND.nonPlayer, 'Sam Demo');
  await v.clickGame(FIND.profileTab);
  await v.pause(800);
  await v.pointGame(OPT(700, 265), [1100, 200]);
  await v.say('Your manager\'s attributes, on Sam Demo\'s profile', 'the game hides them for your own manager', 4000);
  await v.pointGame(AT.find, [110, 50]);
  await v.say('Find, Club, Milan', '', 2400);
  await find(FIND.club, 'Milan', FIND.second);
  await v.clickGame(FIND.generalInfo);
  await v.pause(800);
  await v.clickGame(FIND.chairman);
  await v.pause(1000);
  await v.pointGame(OPT(700, 315), [1080, 170]);
  await v.say('Chairmen\'s attributes: Milan\'s chairman', 'Find, Club, General Info, the chairman', 4000);
  await v.pointGame(AT.find, [110, 50]);
  await v.say('Find, Player, type School', '', 2400);
  await v.clickGame(AT.find); await v.clickGame(AT.findPlayer); await v.typeGame('School'); await v.keyGame('Enter');
  await v.settle(1500, 2);
  await v.pointGame(OPT(530, 470), [1060, 330]);
  await v.say('School: wonderkids only', 'the list holds the wonderkids only', 4000);
  await v.say('Have fun!', 'cm0102.app', 3200);
  await v.finish('settings.mp4');
}

// ---- Online play: hosting, and a friend joining (browser or the standard PC game) ----
// The game's own screens in the 800x600 places of tests/online/browser_two_pages.mjs (network_run.py), in the film's 1280x800.
const G = ([x, y]) => [Math.round(x * 1.6), Math.round(y * 4 / 3)];
const NET = { networkPlay: G([277, 346]), startNetwork: G([277, 177]), next: G([705, 572]), ok: AT.ok };
const REPO = resolve(WEB, '..');
const SHOTS = process.env.CM_VIDEO_SHOTS ? resolve(process.env.CM_VIDEO_SHOTS) : null;

// The first start of an online film's page: the game files down, Game Settings: Ok. The Bosman Edition's main menu has
// Extras where Ok was, so Ok is pressed only while Game Settings is up (the menu's photo makes a much larger PNG
// than the dialog's flat colours). The statistics question and the site's notices are cleared, off the film.
async function startOnline(v, done = () => false) {
  const { p } = v;
  await v.offscreen(async () => {
    await p.waitForFunction(() => !/Loading the game files/.test(document.getElementById('overlay')?.innerText ?? ''), null, { timeout: 600000 });
    await v.settle(20000);
    for (let i = 0; i < 15; i++) {
      const png = await p.screenshot({ clip: { x: 300, y: 120, width: 800, height: 520 }, scale: 'css' });
      if (png.length > 200000 || done()) break;
      await v.clickGame(AT.ok, { steps: 2, wait: 100 });
      await v.pause(4000);
    }
    await clearNotices(p);
    await v.expectGame('The start of the game');
  });
}
async function clearNotices(p) {
  await p.click('#consent-no', { timeout: 1500 }).catch(() => {});
  await p.getByRole('button', { name: 'OK', exact: true }).click({ timeout: 1500 }).catch(() => {});
}

// Host: Network Play, Start Network Game, a new game; the invite card, the Invite button, Settings, Online. While the
// host's game is open (the tab stays in front), `during` plays the friends' films; their time is cut out of this one.
async function hostVideo(site, during, queue) {
  const v = await recorder('online-host', { base: site.base, role: 'host', mirror: true });
  const { p } = v;
  await v.open();
  await v.say('How to host an online game', 'your friends join from a link, free', 3800);
  await v.point('#go');
  await v.say('Start the game as usual', 'in your browser: the game runs in this tab', 2400);
  await v.click('#go');
  await startOnline(v);
  await v.pointGame(NET.networkPlay, [150, 50]);
  await v.say('On the start screen: Network Play', '', 2600);
  await v.clickGame(NET.networkPlay);
  await v.pause(2500);
  await v.pointGame(NET.startNetwork, [250, 50]);
  await v.say('Then Start Network Game', 'for a new game; Restore Network Game continues a saved one', 3400);
  await v.clickGame(NET.startNetwork);
  await v.pause(5000);
  await v.say('A new game: give it a name', 'then Next, as in the game', 2600);
  await v.typeGame('Sunday');
  await v.pause(800);
  await v.clickGame(NET.next);
  await v.pause(1500);
  await v.clickGame(NET.next);
  await v.offscreen(() => v.pause(4000));
  await v.say('Select League(s), then Next', 'the game opens online', 2600);
  await v.clickGame(NET.next);
  await v.offscreen(async () => { for (let i = 0; i < 480 && !(site.code() && await p.isVisible('#online-host-link')); i++) await v.pause(500); });
  if (!(await p.isVisible('#online-host-link'))) throw new Error('the Online window did not open on the invite');
  await v.say('Your game is online: the Online window opens on the invite', 'a code and a link, for each game', 3400);
  await v.point('#online-host-link');
  await v.say('The invite link holds the game code', '', 2400);
  await v.point('#online-host-copy');
  await v.say('Copy link, then send it to your friends', 'or Share, where your phone or browser has a share sheet', 3600);
  await v.click('#online-host-copy');
  await v.pause(800);
  await v.point('#online-host-share');
  await v.say('Share sends it from your device\'s own share sheet', 'friends open it and join free', 3000);
  await v.click('#online-close');
  await v.point('#online-open');
  await v.say('The Online button, with its dot, brings the invite back', 'for as long as the game is online', 3400);
  await v.click('#online-open');
  await p.waitForSelector('#online-host-link');
  await v.point('#online-plain');
  await v.say('A friend on the standard PC game (3.9.68)? Tick "Friends on the PC game may join"', 'it is new, and not yet tried with a real 3.9.68 game', 5000);
  await v.click('#online-plain');
  await v.pause(600);
  await v.click('#account-close');
  await v.pointGame([640, 420]);
  await v.say('Keep this tab open and in front while your friends play', 'closing it ends the game for them', 3600);
  await v.say('On a phone, switching apps pauses the game', 'it goes on when you are back', 3200);
  if (during) await v.offscreen(() => during());
  await v.say('Have fun!', 'cm0102.app', 3200);
  await v.finish('online-host.mp4', queue);
}

// A friend in the browser: the invite link, Start the game, and the game joins by itself.
async function joinVideo(site, queue) {
  const code = site.code();
  const v = await recorder('online-join', { base: site.base, role: 'friend', mirror: true });
  const { p } = v;
  await v.open(`${site.base}/?join=${code}`);
  await v.say('How to join a friend\'s online game', 'in your browser: free, no account, nothing to install', 3800);
  await v.say('Your friend sends you an invite link', `cm0102.app/?join=${code}`, 3000);
  await v.point('#online-invite');
  await v.say('Open it: the page says which game you join', 'and the game goes to it by itself', 3600);
  await v.point('#go');
  const goText = (await p.locator('#go').first().innerText()).trim();
  await v.say(`Press "${goText}"`, 'the first visit downloads the game files into this browser: once', 3600);
  await v.click('#go');
  await startOnline(v, () => site.managers() >= 1);
  await v.offscreen(async () => {
    for (let i = 0; i < 240 && site.managers() < 1; i++) await v.pause(500);      // the game joins by itself
    await v.pause(6000);
    await clearNotices(p);
  });
  if (site.managers() < 1) throw new Error('the friend did not join');
  await v.pointGame([640, 400]);
  await v.say('The game joins by itself', 'no list to pick, no address to type', 3400);
  await v.say('You are in your friend\'s game: the host\'s screens are yours', 'you enter your name and choose a club, as the host lets you', 4200);
  await v.say('Keep the tab open and in front while you play', 'on a phone, switching apps pauses the game', 3600);
  await v.say('Have fun!', 'cm0102.app', 3200);
  await v.finish('online-join.mp4', queue);
}

// A friend on the standard PC game (3.9.68): the join page's download, the installer's warning, CM01/02.app Link, the
// game's menus. The installer's pictures are real (CI, desktop/ci/installer-shots.ps1); the app's window is the real UI
// (desktop/ui) with its commands faked; the game's menus are drawn (not a real 3.9.68 here).
async function pcVideo(site, tmpDir, queue, code = site.code()) {
  if (!SHOTS) throw new Error('CM_VIDEO_SHOTS: the folder of the Link installer pictures (artifact link-installer-shots)');
  const stage = join(tmpDir, 'stage');
  mkdirSync(stage, { recursive: true });
  for (const f of ['02-smartscreen.png', '03-smartscreen-more-info.png', '04-page-1.png', '07-finish.png']) copyFileSync(join(SHOTS, f), join(stage, f));
  writeFileSync(join(stage, 'stage.html'), stageHtml(pathToFileURL(join(REPO, 'desktop', 'ui', 'index.html')).href));
  const v = await recorder('online-pc', { base: site.base, role: 'friend', mirror: true });
  const { p, ctx } = v;
  // The Link window's commands, faked as tests/online/link_ui_check.mjs does (every frame of the stage).
  await ctx.addInitScript(({ code }) => {
    if (!location.pathname.endsWith('/ui/index.html')) return;
    const listeners = {};
    window.__TAURI__ = {
      core: { invoke: async (cmd) => {
        if (cmd === 'version') return '0.1.0';
        if (cmd === 'open_code' || cmd === 'find_game') return { code, name: 'Sunday', hostName: 'Host', season: 2001, day: '2001-07-14', database: 'Original', managersOnline: 1, freeSeats: 15, password: false };
        return null;
      } },
      event: { listen: (name, f) => { listeners[name] = f; } },
    };
    window.fire = (name, payload) => listeners[name]?.({ payload });
  }, { code });
  const link = p.frameLocator('#linkui');
  const fire = (payload) => p.frames().find((f) => f.url().endsWith('/ui/index.html')).evaluate((x) => window.fire('link', x), payload);
  // The join page: its card, with the download.
  await v.open(`${site.base}/?join=${code}`);
  await v.say('How to join from the standard PC game', 'CM 01/02 3.9.68: no Bosman Edition needed', 3800);
  await v.say('This route is new', 'it is not yet tried with a real 3.9.68 game', 3800);
  await v.say('Open your friend\'s invite link in your browser', `cm0102.app/?join=${code}`, 2800);
  await p.waitForSelector('#online-invite-download', { timeout: 15000 });
  await v.point('#online-invite-download');
  await v.say('The card has a download for Windows: CM01/02.app Link', 'a small app that connects your game to your friend\'s game', 4200);
  await v.point('#online-invite p:has-text("Windows may say")');
  await v.say('Windows may say "Windows protected your PC"', 'the app is not signed yet', 3400);
  // The stage: the installer pictures, the app, the game.
  await p.goto(pathToFileURL(join(stage, 'stage.html')).href);
  await p.evaluate(() => window.scene('smart'));
  await v.pause(600);
  await v.say('Windows protected your PC', 'that is Windows being careful with a new app', 3200);
  await v.point('#hs-more');
  await v.say('Click More info', '', 2200);
  await v.click('#hs-more');
  await p.evaluate(() => window.scene('more'));
  await v.pause(500);
  await v.point('#hs-run');
  await v.say('Then Run anyway', '', 2200);
  await v.click('#hs-run');
  await p.evaluate(() => window.scene('setup'));
  await v.pause(500);
  await v.point('#hs-next');
  await v.say('The installer: Next, Next, then Finish', 'it installs for you only, with no administrator rights', 4000);
  await v.click('#hs-next');
  await p.evaluate(() => window.scene('finish'));
  await v.pause(500);
  await v.point('#hs-finish');
  await v.say('Finish: the app opens', '', 2200);
  await v.click('#hs-finish');
  await p.evaluate(() => window.scene('link'));
  await link.locator('#code').waitFor();
  await v.say('CM01/02.app Link', 'its window says it too: not yet tried with a real 3.9.68 game', 3800);
  await v.point('#linkui');
  // paste the link, Find the game
  await v.click(link.locator('#code'));
  await p.keyboard.insertText(`https://cm0102.app/?join=${code}`);
  await v.pause(600);
  await v.say('Paste the invite link, or just the game code', 'opening the link with the app installed does it for you', 3800);
  await v.click(link.locator('#code-go'));
  await link.locator('#v-game').waitFor({ state: 'visible' });
  await v.pause(600);
  await v.say('The app finds the game', 'its host, season and places left; a password is asked here if the game has one', 3800);
  await v.point(link.locator('#join-go'));
  await v.say('Click Join', 'now the app waits for your game', 2800);
  await v.click(link.locator('#join-go'));
  await link.locator('#v-play').waitFor({ state: 'visible' });
  await v.pause(500);
  // The game: drawn stills of the menus.
  await p.evaluate(() => window.scene('g-start'));
  await v.pause(400);
  await v.say('Start CM 01/02 in a window, not full screen', 'a full screen game cannot find the app', 3800);
  await v.point('#g-start-net');
  await v.say('Click Network Play', '', 2400);
  await v.click('#g-start-net');
  await p.evaluate(() => window.scene('g-net'));
  await v.point('#g-net-btn');
  await v.say('Then Join Network Game', '', 2000);
  await p.evaluate(() => window.scene('g-list'));
  await v.point('#g-list-row');
  await v.say('Pick the game in the list', 'the name your friend gave it', 3000);
  await v.point('#g-list-addr');
  await v.say('If the list is empty, type the address the app shows', 'then click Join', 3800);
  await p.evaluate(() => window.scene('link'));
  await fire({ event: 'waiting', addresses: ['192.168.1.23'] });
  await fire({ event: 'listAnswered' });
  await v.pause(400);
  await fire({ event: 'gameConnected' });
  await fire({ event: 'joined' });
  await v.pause(400);
  await v.say('You are in the game', 'the app says so: you play in your own 3.9.68 game', 3400);
  await v.say('Keep the app open while you play', 'closing it leaves the game', 3400);
  await v.say('Remember: this route is new', 'tell us how it went on cm0102.app', 3400);
  await v.say('Have fun!', 'cm0102.app', 3200);
  await v.finish('online-pc.mp4', queue);
}

// ---- Joining from the PC game by address (features.js online-pc-address) ----
// The address the film shows: 203.0.113.7 is reserved for examples (RFC 5737), as the films show example codes; the real
// address is the relay's setting (web/deploy/README.md), and the page shows whatever the relay names. The arming call goes
// to a host name that is answered in the browser (arm.video.test), and from there to the local relay: the page asks for an
// https address of the relay, as it does live.
const PC_EXAMPLE = '203.0.113.7';
const PC_ARM = 'https://arm.video.test';
const JOIN_NETWORK = [980, 322];                    // the Network Play screen: Join Network Game (the 4th button, right column)

async function armRoute(ctx, site) {
  const cors = { 'access-control-allow-origin': site.base, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
  await ctx.route(`${PC_ARM}/**`, async (route) => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const r = await new Promise((done, fail) => {
      const q = http.request(site.relayBase + new URL(req.url()).pathname, { method: req.method(), headers: { 'content-type': 'application/json', origin: site.base } }, (res) => {
        const chunks = []; res.on('data', (c) => chunks.push(c)); res.on('end', () => done({ status: res.statusCode, body: Buffer.concat(chunks) }));
      });
      q.on('error', fail); q.end(req.postData() ?? undefined);
    });
    return route.fulfill({ status: r.status, headers: { ...cors, 'content-type': 'application/json' }, body: r.body });
  });
}

// The friend's part: his invite card (Join from the PC game, the address), then his CM 01/02 (Network Play, Join Network
// Game, the address typed). Returns the recording to join to the host's.
async function pcAddressFriend(site) {
  const code = site.code();
  const v = await recorder('online-pc-address-friend', { base: site.base, role: 'friend', mirror: true });
  const { p } = v;
  await armRoute(v.ctx, site);
  await v.offscreen(async () => {
    await v.open(`${site.base}/?join=${code}`);
    await p.waitForSelector('#online-invite-pc-go', { timeout: 30000 });
  });
  await v.point('#online-invite');
  await v.say('Your friend opens your invite link', 'on the PC where he plays CM 01/02: in a browser, free', 3600);
  await v.point('#online-invite-pc-go');
  await v.say('He presses "Join from the PC game"', 'no download, no account; if the game has a password, he types it first', 3600);
  await v.click('#online-invite-pc-go');
  await p.waitForSelector('#online-invite-pc b', { timeout: 15000 });
  await v.point('#online-invite-pc');
  await v.say('The page shows the address to type', `${PC_EXAMPLE}: good for 2 minutes (the address here is an example)`, 3800);
  // Then his own game on the same PC: the page's engine plays the part of CM 01/02 (the Bosman Edition's screens are close to 3.9.68's).
  await v.offscreen(async () => {
    await v.open(site.base);
    await p.click('#go');
    await v.pause(500);
  });
  await startOnline(v);
  await v.pointGame(NET.networkPlay, [150, 50]);
  await v.say('Now, in your CM 01/02: click Network Play', 'start it in a window, not full screen. The screens here are the Bosman Edition\'s, close to 3.9.68\'s', 3600);
  await v.clickGame(NET.networkPlay);
  await v.pause(1000);
  await v.pointGame(JOIN_NETWORK, [240, 50]);
  await v.say('Then Join Network Game', '', 2000);
  await v.clickGame(JOIN_NETWORK);
  await v.pause(1000);
  await v.pointGame([700, 190], [330, 50]);
  await v.say('Type the address from the page', 'in the box next to Join', 2800);
  await v.typeGame(PC_EXAMPLE);
  await v.pause(800);
  await v.say(`${PC_EXAMPLE}, then Join: he is in`, 'the page said it: within 2 minutes', 3600);
  await v.say('Have fun!', 'cm0102.app', 3200);
  return v.harvest();
}

// The film: the host's part (the tick, the line under it, the link), then the friend's, joined into one capture.
async function pcAddressVideo(site, queue) {
  const v = await recorder('online-pc-address', { base: site.base, role: 'host', mirror: true });
  const { p } = v;
  await v.open();
  await v.say('Friends on the PC game join by address', 'no download for them, free: how it works', 3800);
  // The host's game online, as in the host film (cut out here): Network Play, Start Network Game, a new game.
  await p.click('#go');
  await startOnline(v);
  await v.offscreen(async () => {
    await v.clickGame(NET.networkPlay);
    await v.pause(2500);
    await v.clickGame(NET.startNetwork);
    await v.pause(5000);
    await v.typeGame('Sunday');
    await v.pause(800);
    await v.clickGame(NET.next);
    await v.pause(1500);
    await v.clickGame(NET.next);
    await v.pause(4000);
    await v.clickGame(NET.next);
    for (let i = 0; i < 480 && !(site.code() && await p.isVisible('#online-host-link')); i++) await v.pause(500);
  });
  if (!(await p.isVisible('#online-host-link'))) throw new Error('the Online window did not open on the invite');
  await v.say('You host your game online as usual', 'the Online window shows your invite', 2600);
  await v.point('#online-plain');
  await v.say('Step 1: tick "Friends on the PC game may join"', 'it is new, and not yet tried with a real 3.9.68 game', 3400);
  await v.click('#online-plain');
  // The tick draws the line under it at once (C196).
  await p.waitForSelector('#online-pc-line', { timeout: 15000 });
  await v.point('#online-pc-line');
  await v.say('That is the address your friend types', `here ${PC_EXAMPLE}, an example; yours shows the real one`, 3800);
  await v.point('#online-host-copy');
  await v.say('Step 2: send your friend the invite link', 'Copy link, or Share', 2400);
  await v.click('#online-host-copy');
  await v.pause(600);
  // The relay has the game's PC offer before the friend's page asks.
  await v.offscreen(async () => {
    for (let i = 0; i < 60 && !JSON.parse(site.relay.dump())[0]?.pcAddress; i++) await v.pause(500);
    if (!JSON.parse(site.relay.dump())[0]?.pcAddress) throw new Error('the game does not offer the PC address to the relay');
  });
  let friend;
  await v.offscreen(async () => { friend = await pcAddressFriend(site); });
  const host = await v.harvest();
  queue.push(async () => {
    const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }));
    const offset = dur(host.capture);
    const list = join(tmp, 'pc-address-list.txt'), capture = join(tmp, 'pc-address-capture.mp4');
    writeFileSync(list, `file '${host.capture}'\nfile '${friend.capture}'\n`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', capture]);
    const steps = [...host.steps, ...friend.steps.map((c) => ({ ...c, start: Math.round((c.start + offset) * 1000) / 1000, end: Math.round((c.end + offset) * 1000) / 1000 }))];
    const mp4 = join(OUT, 'online-pc-address.mp4'), project = join(OUT, 'online-pc-address-project');
    rmSync(project, { recursive: true, force: true });
    const seconds = composeVideo({ dir: project, capture, log: { captions: steps }, music: musicOf('online-pc-address') });
    writeFileSync(join(project, 'steps.json'), JSON.stringify({ steps }, null, 1));
    render(project, `${mp4}.part.mp4`);
    renameSync(`${mp4}.part.mp4`, mp4);
    console.log(`made ${mp4} (${Math.round(seconds)} s)`);
  });
}


// The stage of the PC film: pictures and the app's window on a plain desktop; scene(name) shows one.
function stageHtml(uiUrl) {
  const shot = (id, img, w, h, hs) => `<div class="scene" id="${id}"><div class="shot" style="width:${w}px;height:${h}px;left:${Math.round((1280 - w) / 2)}px;top:${Math.round((800 - h) / 2)}px"><img src="${img}" style="width:100%;height:100%">${hs}</div><p class="tag">A picture of the installer on Windows, from our own test run</p></div>`;
  const hs = (id, [x, y, w, h], [W, H]) => `<div class="hs" id="${id}" style="left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%"></div>`;
  const S = [1136, 1054], I = [1046, 820];
  return `<!doctype html><meta charset="utf-8"><style>
  html,body{margin:0;width:1280px;height:800px;overflow:hidden;font-family:"Segoe UI",Inter,system-ui,sans-serif}
  body{background:linear-gradient(135deg,#0a3f7a,#1b78c4 55%,#6fb8ea)}
  .scene{position:absolute;inset:0;display:none}.scene.on{display:block}
  .shot{position:absolute;box-shadow:0 12px 40px #0008}.hs{position:absolute}
  .tag{position:absolute;left:0;right:0;bottom:10px;margin:0;text-align:center;color:#fffc;font-size:14px;text-shadow:0 1px 3px #0008}
  #win{position:absolute;left:410px;top:50px;width:460px;height:700px;background:#0b0d10;border:1px solid #444;box-shadow:0 14px 46px #000a;border-radius:8px;overflow:hidden}
  #win .bar{height:32px;background:#1b1b1b;color:#ddd;font-size:13px;line-height:32px;padding-left:12px}
  #linkui{position:absolute;top:32px;left:0;width:460px;height:640px;border:0;background:#0b0d10}
  .gwin{position:absolute;left:220px;top:90px;width:840px;height:620px;background:#050c05;border:2px solid #7a7a7a;box-shadow:0 14px 46px #000a;font-family:Verdana,Arial,sans-serif}
  .gwin .bar{height:28px;background:#1d4d1d;color:#e8e8a0;font-size:14px;line-height:28px;padding-left:10px;font-weight:700}
  .gwin .body{padding:26px 36px;color:#f0f0b0}
  .gbtn{display:block;width:300px;margin:0 0 12px;padding:13px 0;text-align:center;background:#16431c;border:2px solid #c8c850;color:#f0f0b0;font-size:19px;font-weight:700}
  .gbtn.dim{border-color:#3d5d3d;color:#8fa070}
  .gnote{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:14px;color:#fffc;text-shadow:0 1px 3px #0008}
  .row{padding:9px 12px;border-bottom:1px solid #2d5a2d;font-size:17px}.row.sel{background:#1b5a28;color:#fff}
  .addr{margin-top:18px;border:2px solid #c8c850;padding:10px 14px;font-size:18px;width:360px;background:#000}
  h4{margin:0 0 14px;font-size:20px}
  </style>
  ${shot('smart', '02-smartscreen.png', 798, 740, hs('hs-more', [76, 262, 130, 34], S))}
  ${shot('more', '03-smartscreen-more-info.png', 798, 740, hs('hs-run', [598, 898, 218, 70], S))}
  ${shot('setup', '04-page-1.png', 944, 740, hs('hs-next', [676, 730, 146, 40], I))}
  ${shot('finish', '07-finish.png', 944, 740, hs('hs-finish', [676, 730, 146, 40], I))}
  <div class="scene" id="link"><div id="win"><div class="bar">CM01/02.app Link</div><iframe id="linkui" src="${uiUrl}"></iframe></div></div>
  <div class="scene" id="g-start"><div class="gwin"><div class="bar">CM 01/02 &nbsp; (a window, not full screen)</div><div class="body"><h4>Championship Manager 01/02</h4><span class="gbtn">Start New Game</span><span class="gbtn">Restore Saved Game</span><span class="gbtn" id="g-start-net">Network Play</span></div></div><p class="gnote">Drawn for this film: not a screenshot of 3.9.68</p></div>
  <div class="scene" id="g-net"><div class="gwin"><div class="bar">CM 01/02</div><div class="body"><h4>Network Play</h4><span class="gbtn dim">Start Network Game</span><span class="gbtn" id="g-net-btn">Join Network Game</span><span class="gbtn dim">Restore Network Game</span><span class="gbtn dim">Quick Start Network Game</span></div></div><p class="gnote">Drawn for this film: not a screenshot of 3.9.68</p></div>
  <div class="scene" id="g-list"><div class="gwin"><div class="bar">CM 01/02 &nbsp; Join Network Game</div><div class="body"><h4>Games</h4><div class="row sel" id="g-list-row">Sunday</div><div class="addr" id="g-list-addr">192.168.1.23</div><div style="margin-top:22px"><span class="gbtn" style="width:180px;display:inline-block">Join</span> <span class="gbtn dim" style="width:180px;display:inline-block">Cancel</span></div></div></div><p class="gnote">Drawn for this film: not a screenshot of 3.9.68</p></div>
  <script>window.scene = (n) => { for (const e of document.querySelectorAll('.scene')) e.classList.toggle('on', e.id === n); };</script>`;
}


// ---- The overview of online play, in chapters, and its clips (docs/videos/online-overview.md is the script) ----
// One host page (the host's chapters), then a friend in the browser, then a friend on the PC game's page (the PC game's own
// step is a card of words, not a recording), then the host's page again (My games, Open games). The friends are recorded while
// the host's game is open (their time is cut from the host's capture). The film is made of parts of the three recordings
// (videos-chapters.mjs); the clips (host, join, PC) and their 9:16 versions are cut from the same parts.
// CM_OVERVIEW_MAKE=main,host,join,pc,tall names what is rendered (default all); the text files (chapters, title, description) always.
async function overviewVideo(site, queue) {
  const make = new Set((process.env.CM_OVERVIEW_MAKE || 'main,host,join,pc,tall').split(','));
  // ---- the host: chapters 1 (what it is), 2 (host a game) ----
  const h = await recorder('ov-host', { base: site.base, role: 'host', mirror: true });
  const { p } = h;
  await h.open();
  h.mark('c1');
  await h.say('Online play: a network game with your friends', 'one hosts, the others join: all in the browser', 4200);
  await h.point('#online-open');
  await h.say('The Online button, at the top of the page', 'everything about online play is in its window', 3200);
  await h.click('#online-open');
  await h.say('The Online window has four tabs', '', 2200);
  await h.click('#online-tab-games');
  await h.say('Open games', 'games other players have listed: tap one to join it', 3400);
  await h.click('#online-tab-mine');
  await h.say('My games', 'the online games you hosted and joined in this browser', 3400);
  await h.click('#online-tab-play');
  await h.say('Host a game: three steps', 'step 1 is the one to do now; the others wait for it', 3400);
  await h.point('#online-host-step-2');
  await h.say('Each step shows where you are', 'done, to do now, or waiting for the step before', 3200);
  await h.click('#online-tab-join');
  await h.point('#online-join-step-2');
  await h.say('Join a game', 'type the code from a friend\'s invite: the Join buttons wait for it', 3600);
  await h.click('#online-close');
  // ---- chapter 2: host a game ----
  h.mark('c2');
  await h.say('Host a game', 'you start the game; the page gives you the invite', 3000);
  await h.point('#go');
  await h.click('#go');
  await startOnline(h);
  await h.pointGame(NET.networkPlay, [150, 50]);
  await h.say('In the game: Network Play', 'on the start screen', 2400);
  await h.clickGame(NET.networkPlay);
  await h.pause(2500);
  await h.pointGame(NET.startNetwork, [250, 50]);
  await h.say('Then Start Network Game', 'for a new game; Restore Network Game continues a saved one', 3400);
  await h.clickGame(NET.startNetwork);
  await h.pause(5000);
  await h.say('Name the game, then Next, as in the game', '', 2400);
  await h.typeGame('Sunday');
  await h.pause(800);
  await h.clickGame(NET.next);
  await h.pause(1500);
  await h.clickGame(NET.next);
  await h.offscreen(() => h.pause(4000));
  await h.clickGame(NET.next);
  await h.offscreen(async () => { for (let i = 0; i < 480 && !(site.code() && await p.isVisible('#online-host-link')); i++) await h.pause(500); });
  if (!(await p.isVisible('#online-host-link'))) throw new Error('the Online window did not open on the invite');
  await h.say('The game is online: the Online window opens on Host a game', 'step 1 is done, step 2 is next', 3400);
  await h.point('#online-host-code');
  await h.say('Step 2: invite your friends', 'a code and a link, for each game', 3000);
  await h.point('#online-list');
  await h.say('List my game in Open games', 'on by default: other players find your game in the Open games tab', 4000);
  await p.selectOption('#online-max', '4');
  await h.point('#online-max');
  await h.say('Players from Open games, you included', 'from 2 to 16; friends with your link or code can always join', 3800);
  await h.point('#online-plain');
  await h.say('A friend on the PC game (3.9.68)? Tick "Friends on the PC game may join"', 'they join with no download', 4000);
  await h.click('#online-plain');
  await p.waitForSelector('#online-pc-line', { timeout: 15000 });
  await h.point('#online-host-copy');
  await h.say('Copy the link and send it', 'or Share: step 2 is done once you have', 3200);
  await h.click('#online-host-copy');
  await h.pause(600);
  await h.point('#online-host-step-3');
  await h.say('Step 3 is next: how your friends join', 'in a browser with your link; on the PC game with an address', 4000);
  await h.say('Keep this tab open while your friends play', 'closing it ends the game for them', 3600);
  await h.click('#online-close');
  await h.offscreen(async () => {
    for (let i = 0; i < 60 && !JSON.parse(site.relay.dump())[0]?.pcAddress; i++) await h.pause(500);
    if (!JSON.parse(site.relay.dump())[0]?.pcAddress) throw new Error('the game does not offer the PC address to the relay');
  });
  const code = site.code();

  // ---- chapter 3: a friend joins in the browser (and My games, as a friend) ----
  let friend;
  await h.offscreen(async () => {
    const v = await recorder('ov-join', { base: site.base, role: 'friend', mirror: true });   // a free player, as the captions say (C223)
    const q = v.p;
    await v.offscreen(() => v.open());
    v.mark('j1');
    await v.say('A friend joins from the browser', 'free, no account, nothing to install', 3400);
    await v.point('#online-open');
    await v.click('#online-open');
    await v.click('#online-tab-join');
    await v.point('#online-join-step-2');
    await v.say('Join a game: step 1 is the code', 'step 2 waits for it, and the Join buttons too', 3200);
    await v.type('#online-code', code);
    await v.say('The code is in: step 2 is now to do', 'or open the invite link your friend sent: it does the same', 3400);
    await v.point('#online-join');
    await v.say('Join, here in this browser', 'the page loads again with the invite', 2800);
    await v.click('#online-join');
    await q.waitForSelector('#go', { timeout: 60000 });
    await v.point('#online-invite');
    await v.say('The page says which game you join', 'and the game goes to it by itself', 3400);
    await v.point('#go');
    const goText = (await q.locator('#go').first().innerText()).trim();
    await v.say(`Press "${goText}"`, 'the first visit downloads the game files into this browser: once', 3400);
    await v.click('#go');
    // The invite card stays while the pointer is on it and covers the game's Ok button: it is put away (it goes by itself after 30 s).
    await q.evaluate(() => { const c = document.getElementById('online-invite'); if (c) c.hidden = true; });
    await startOnline(v, () => site.managers() >= 1);
    await v.offscreen(async () => {
      for (let i = 0; i < 240 && site.managers() < 1; i++) await v.pause(500);
      await v.pause(6000);
      await clearNotices(q);
    });
    if (site.managers() < 1) throw new Error('the friend did not join');
    await v.pointGame([640, 400]);
    await v.say('The game joins by itself', 'you are in your friend\'s game: its screens are yours', 4000);
    // My games is Club Legends' first until 30 December 2026 (features.js): the page is loaded again as the made-up Club Legend
    // (the same browser profile, so its joined game is there), cut from the film, for the last chapter.
    await v.offscreen(async () => { await q.context().addCookies([{ name: 'video-role', value: 'host', url: site.base }]);
      await q.goto(site.base);
      await q.getByText('Got it', { exact: true }).click({ timeout: 15000 }).catch(() => {});      // a Club Legend's What's new
      await q.waitForSelector('#online-open', { timeout: 120000 });      // the game files are in this browser: the game starts by itself
      await v.pause(3000);
      await clearNotices(q);
    });
    v.mark('j2');
    await v.click('#online-open');
    await v.click('#online-tab-mine');
    await q.waitForSelector('#mine-join-0', { timeout: 15000 });
    await v.point('#mine-joined');
    await v.say('My games: Games you joined', 'Join again, and whether the host is online now', 4200);
    await v.click('#online-close');
    friend = await v.harvest();
  });

  // ---- chapter 4: a friend on the PC game, no download ----
  let pc;
  await h.offscreen(async () => {
    const v = await recorder('ov-pc', { base: site.base, role: 'friend', mirror: true });
    const q = v.p;
    await armRoute(v.ctx, site);
    await v.offscreen(() => v.open());
    v.mark('p1');
    await v.say('A friend on the PC game, CM 01/02 3.9.68', 'no download: the page tells the PC game to let them in', 3800);
    await v.click('#online-open');
    await v.click('#online-tab-join');
    await v.type('#online-code', code);
    await v.say('Type the code on the PC where the friend plays', 'on the page, not in the PC game', 3200);
    await v.point('#online-join-pc-step-3');
    await v.say('Step 3 waits for step 2', 'the page first asks the game to let this PC in', 3000);
    await v.point('#online-join-pc-go');
    await v.say('Join from the PC game', 'if the game has a password, the friend types it first', 3200);
    await v.click('#online-join-pc-go');
    await q.waitForSelector('#online-join-pc-state', { timeout: 20000 });
    await q.waitForFunction(() => /Ready for one PC attempt/.test(document.getElementById('online-join-pc-state')?.textContent ?? ''), null, { timeout: 20000 });
    const three = await q.locator('#online-join-pc-step-3').innerText();
    if (!/within 10 minutes/i.test(three)) throw new Error(`the PC step does not say 10 minutes: ${three}`);
    await v.point('#online-join-pc-step-3 .online-address');
    await v.say('The page shows the address to type', `here ${PC_EXAMPLE}, an example: your page shows the real one`, 4200);
    await v.point('#online-join-pc-step-3');
    await v.say('Now, within 10 minutes, in the PC game', '', 3400);
    pc = await v.harvest();
  });

  // ---- chapter 5: back on the host's page: My games, Open games ----
  h.mark('c5');
  await h.click('#online-open');
  await h.click('#online-tab-mine');
  await p.waitForSelector('#mine-hosted .mine-game', { timeout: 15000 });
  await h.point('#mine-hosted .mine-game');
  await h.say('My games: Games you host', 'its code and link, Copy and Share; Online now while the game is open', 4200);
  await h.say('A game keeps its code', 'host it again later and your friends open the same link', 3600);
  await h.click('#online-tab-games');
  await p.waitForSelector('#online-games-list .online-game', { timeout: 40000 });
  await h.point('#online-games-list .online-game');
  await h.say('Open games: your game is in the list', 'other players tap it to join; it shows how many places are taken', 4400);
  await h.click('#online-close');
  h.mark('end');
  const host = await h.harvest();

  // ---- the film ----
  const M = host.marks, JM = friend.marks;
  const part = (file, rec, a, b) => ({ file, from: a, to: b, steps: rec.steps });
  const joinEnd = Math.max(...friend.steps.map((s) => s.end)) + 0.8, pcEnd = Math.max(...pc.steps.map((s) => s.end)) + 0.8;
  const pcCard = { seconds: 11, card: { label: 'In the PC game (3.9.68), on the same PC', title: 'Network Game, then Join Network Game', lines: [
    'Start CM 01/02 in a window and click <b>Network Game</b>', 'Click <b>Join Network Game</b>', `Type the address from the page (<b>${PC_EXAMPLE}</b> here) and click <b>Join</b>`],
  note: 'A card of words: the PC game itself is not recorded here. The address is an example.' } };
  const chapters = [
    { id: 'what', title: 'What online play is', sub: 'one hosts, the others join', parts: [part('host.mp4', host, M.c1, M.c2)] },
    { id: 'host', title: 'Host a game', sub: 'start it in the game, invite your friends', parts: [part('host.mp4', host, M.c2, M.c5)] },
    { id: 'join', title: 'Join from the browser', sub: 'a friend types the code, or opens your link', parts: [part('join.mp4', friend, JM.j1, JM.j2)] },
    { id: 'pc', title: 'Join from the PC game', sub: 'CM 01/02 3.9.68: no download', parts: [part('pc.mp4', pc, pc.marks.p1, pcEnd), pcCard] },
    { id: 'games', title: 'My games and Open games', sub: 'play it again, or find a game', parts: [part('host.mp4', host, M.c5, M.end), part('join.mp4', friend, JM.j2, joinEnd)] },
  ];
  const captures = { 'host.mp4': host.capture, 'join.mp4': friend.capture, 'pc.mp4': pc.capture };
  const music = overviewMusic();
  const only = (...ids) => chapters.filter((c) => ids.includes(c.id));
  const films = [
    { name: 'online-overview', make: 'main', chapters, title: 'Online play in CM 01/02 in the Browser', sub: 'host a game, join a game, and friends on the PC game', layout: 'wide', cards: true },
    { name: 'online-host', make: 'host', chapters: only('host'), title: 'How to host an online game', sub: 'start it in the game, invite your friends', layout: 'wide' },
    { name: 'online-join', make: 'join', chapters: only('join'), title: 'How to join an online game from the browser', sub: 'free, no account, nothing to install', layout: 'wide' },
    { name: 'online-join-pc', make: 'pc', chapters: only('pc'), title: 'Join from the PC game: no download', sub: 'CM 01/02 3.9.68, with a friend\'s game in the browser', layout: 'wide' },
    { name: 'online-host-9x16', make: 'host,tall', chapters: only('host'), title: 'How to host an online game', sub: 'start it in the game, invite your friends', layout: 'tall' },
    { name: 'online-join-9x16', make: 'join,tall', chapters: only('join'), title: 'How to join an online game from the browser', sub: 'free, no account, nothing to install', layout: 'tall' },
    { name: 'online-join-pc-9x16', make: 'pc,tall', chapters: only('pc'), title: 'Join from the PC game: no download', sub: 'CM 01/02 3.9.68', layout: 'tall' },
  ];
  const report = [];
  for (const f of films) {
    const project = join(OUT, `${f.name}-project`);
    rmSync(project, { recursive: true, force: true });
    const r = composeChapters({ dir: project, chapters: f.chapters, captures, title: f.title, sub: f.sub, endSub: SITE_NAME, layout: f.layout, chapterCards: Boolean(f.cards), music });
    report.push({ name: f.name, seconds: r.total, chapters: r.chapters.map((c) => ({ title: c.title, at: clock(c.at) })) });
    if (f.make.split(',').every((m) => make.has(m))) queue.push(async () => {
      const mp4 = join(OUT, `${f.name}.mp4`);
      render(project, `${mp4}.part.mp4`);
      renameSync(`${mp4}.part.mp4`, mp4);
      console.log(`made ${mp4} (${Math.round(r.total)} s)`);
    });
  }
  writeFileSync(join(OUT, 'overview-report.json'), JSON.stringify({ code, films: report }, null, 1));
}
const SITE_NAME = 'cm0102.app';
// The music under the films: the app film's take, played twice with a crossfade, so it covers the overview (about 3 minutes).
function overviewMusic() {
  const one = musicOf('online-overview');
  if (!one) return null;
  const out = join(tmp, 'overview-music.mp3');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', one, '-i', one, '-filter_complex', 'acrossfade=d=6:c1=tri:c2=tri', '-c:a', 'libmp3lame', '-q:a', '3', out]);
  return out;
}

try {
  const which = process.argv[3];
  if (!which || which === 'editor') await editorVideo();
  if (!which || which === 'app') await appVideo();
  if (which === 'squadhub') {
    // On the local mirror (video-site.mjs), as a member: the page's scripts from this checkout, as for the online films.
    const site = await startSite({ upstream: process.env.CM_VIDEO_UPSTREAM || 'https://cm0102.app', cacheDir: join(tmpdir(), 'cm0102-video-mirror'),
      localJs: (path) => (PAGE_JS.has(path.slice(1)) ? readFileSync(join(WEB, path.slice(1))) : null), log: () => {} });
    try { await squadhubVideo(site); } finally { await site.close(); }
  }
  if (which === 'squadhubdeep') {
    const site = await startSite({ upstream: process.env.CM_VIDEO_UPSTREAM || 'https://cm0102.app', cacheDir: join(tmpdir(), 'cm0102-video-mirror'),
      localJs: (path) => (PAGE_JS.has(path.slice(1)) ? readFileSync(join(WEB, path.slice(1))) : null), log: () => {} });
    try { await squadhubDeepVideo(site); } finally { await site.close(); }
  }
  if (which === 'settings') {
    const site = await startSite({ upstream: process.env.CM_VIDEO_UPSTREAM || 'https://cm0102.app', cacheDir: join(tmpdir(), 'cm0102-video-mirror'),
      localJs: (path) => (PAGE_JS.has(path.slice(1)) ? readFileSync(join(WEB, path.slice(1))) : null), log: () => {} });
    try { await settingsVideo(site); } finally { await site.close(); }
  }
  if (ONLINE.includes(which)) {
    // One game for the three films: the host's film plays the friends' films while its game is open, then ends the game.
    const site = await startSite({ upstream: process.env.CM_VIDEO_UPSTREAM || 'https://cm0102.app', cacheDir: join(tmpdir(), 'cm0102-video-mirror'),
      // The page's scripts from this checkout; the invite link is the live site's address, not the mirror's (the only
      // change: onlineui.js builds the link from location.origin).
      // The page (index.html) too for the overview: the live site may be a release behind the checkout, and the Online window's steps are in it.
      localFile: (path) => (which === 'online-overview' && path === '/' ? { type: 'text/html; charset=utf-8', body: readFileSync(join(WEB, 'index.html')) } : null),
      localJs: (path) => {
        if (!PAGE_JS.has(path.slice(1))) return null;
        const code = readFileSync(join(WEB, path.slice(1)), 'utf8');
        return Buffer.from(path === '/onlineui.js' ? code.replace('base = () => location.origin', "base = () => 'https://cm0102.app'") : code);
      }, log: () => {}, pc: which === 'online-pc-address' || which === 'online-overview' ? { address: PC_EXAMPLE, arm: PC_ARM } : null });
    const queue = [];
    try {
      // online-pc alone does not play a game (the app's window is faked, the page's card only needs a code): the
      // glossary's example code. `online` plays the one game of the host's film.
      if (which === 'online-overview') await overviewVideo(site, queue);
      else if (which === 'online-pc-address') await pcAddressVideo(site, queue);
      else if (which === 'online-pc') await pcVideo(site, tmp, queue, 'K7M2Q9RT');
      else await hostVideo(site, async () => {
        if (which === 'online' || which === 'online-join') await joinVideo(site, queue);
        if (which === 'online' || which === 'online-pc') await pcVideo(site, tmp, queue);
      }, queue);
    } finally { await site.close(); }          // the game ends here, before the films are rendered
    for (const make of queue) await make();
  }
} catch (err) {
  if (current) await current.p.screenshot({ path: join(OUT, `${current.name}-failed.png`) }).catch(() => {});
  throw err;
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}
