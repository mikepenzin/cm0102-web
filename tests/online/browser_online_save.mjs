// The host's screen comes back by itself after the online save (docs/investigations/online-save-screen-stall.md), with
// the real engine in Chromium. The host restores a career as a network game and goes on to its human turn. Then the page
// asks for the online save as it does every five minutes (online.js askOnlineSave, reloadpause.js), and the host's
// pointer and keys are left alone: the picture of the canvas after each save must be the picture before it, not the
// darkened screen with "Saving game data" and a full bar. A friend's page can join (--friend): its screen must
// come back too and take keys again; it types in the middle of the saves, and leaves in one and comes back.
//
//   NODE_PATH=$(npm root -g) node tests/online/browser_online_save.mjs <game folder> <build-web> [--shots <folder>]
//     [--cycles <n>] [--friend] [--failing] [--hidden] [--storage] [--leave] [--asyncify]
//
// --cycles: the online saves in a row (3). --failing: also a save that cannot be written: its result must reach the page
// as a failure, the earlier online save must be whole, and the screen must come back too. --hidden: also a save while the
// host's tab is in the background. --storage: also with a slow and a full browser storage. --leave: also the save on
// leaving the page (phonehost.js), alone and asked together with the online save. FIXTURES_DIR (default ~/fixtures) holds start.sav (tests/fixtures/fixtures.py make).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../../web/server.mjs';
import { createOnline as createRelay } from '../../web/online.mjs';
import { signPass } from '../../web/onlinepass.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');     // NODE_PATH, as the web checks
const args = process.argv.slice(2);
const valued = ['--shots', '--cycles'];
const [gameDir, buildDir] = args.filter((a, i) => !a.startsWith('--') && !valued.includes(args[i - 1]));
const opt = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other);
const shots = resolve(opt('--shots', 'online-save-shots'));
const cycles = Number(opt('--cycles', 3));
const asyncify = args.includes('--asyncify');
if (!gameDir || !buildDir) { console.error('usage: browser_online_save.mjs <game folder> <build-web> [--shots <folder>] [--cycles <n>] [--friend] [--failing] [--hidden] [--storage] [--leave] [--asyncify]'); process.exit(2); }
mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

const SECRET = 'browser-online-save-test-secret';
const fails = [];
const t0 = Date.now();
const say = (what) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${what}`);
const check = (ok, what) => { say(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); return ok; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, ms, what) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await Promise.resolve().then(f).catch(() => false)) return true; await wait(100); }
  if (what) check(false, `${what} (waited ${Math.round(ms / 1000)} s)`);
  return false;
};

let relayBase = '';
const site = createApp({ gameDir: resolve(gameDir), buildDir: resolve(buildDir), asyncifyDir: asyncify ? `${resolve(buildDir)}-asyncify` : null, log: () => {}, onlineUrl: null });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${site.address().port}`;
const relay = createRelay({ secret: SECRET, origins: [BASE], trustProxy: false, log: () => {} });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
relayBase = `http://127.0.0.1:${relay.server.address().port}`;
const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyJSPromiseIntegration'] });

async function openPage(name, path, level = 'legend') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const lines = [];                                     // { at, t }: the engine's log
  await ctx.addInitScript(() => {
    let m;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
      for (const k of ['print', 'printErr']) { const f = v[k]; v[k] = (t) => { console.log(`[engine] ${t}`); f?.(t); }; }
      m = v;
    } });
  });
  await ctx.route('**/api/me', async (r) => {
    const res = await r.fetch();
    const me = await res.json();
    await r.fulfill({ response: res, json: { ...me, user: { email: `${name}@example.com`, level, cloud: level !== 'free' },
      early: { ...(me.early ?? {}), legend: level === 'legend' } } });
  });
  await ctx.route('**/api/online/host-pass', (r) => r.fulfill({ json: { pass: signPass(SECRET, name), expireSeconds: 3600 } }));
  await ctx.route('**/files.json', async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, json: { ...(await res.json()), online: relayBase } });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (process.env.PAGE_LOG && !t.startsWith('[engine]')) say(`${name}: ${t}`); if (t.startsWith('[engine] ')) lines.push({ at: Date.now(), t: t.slice(9) }); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) say(`${name}: the page went to ${f.url()}`); });
  page.on('pageerror', (e) => say(`${name}: page error: ${e.message}`));
  await page.goto(`${BASE}${path}${asyncify ? `${path.includes('?') ? '&' : '?'}engine=asyncify` : ''}`);
  const go = page.locator('#go');
  await go.waitFor({ timeout: 120000 }).then(() => go.click()).catch(() => {});
  page.getByText('Skip the tour').click({ timeout: 240000 }).catch(() => {});
  return { page, ctx, lines, name };
}
const has = (p, re, from = 0) => p.lines.slice(from).find((l) => re.test(l.t));
async function click(p, x, y) {                        // the original's 800x600 positions
  const box = await p.page.locator('#canvas').boundingBox();
  await p.page.mouse.click(box.x + (x / 800) * box.width, box.y + (y / 600) * box.height);
}
const shot = (p, n) => p.page.locator('#canvas').screenshot({ path: `${shots}/${p.name}-${n}.png` });
// The canvas as the player sees it, without the page's own parts over it (a toast). parts: the title bar and the bottom
// bar only, which the darkening and the box change, whatever else the screen shows meanwhile.
const HIDE = { style: '#toasts, .toast { visibility: hidden !important }' };
const picture = (p) => p.page.locator('#canvas').screenshot(HIDE);
async function parts(p) {
  const b = await p.page.locator('#canvas').boundingBox();
  const cut = (x1, y1, x2, y2) => ({ x: Math.round(b.x + x1 / 800 * b.width), y: Math.round(b.y + y1 / 600 * b.height),
    width: Math.round((x2 - x1) / 800 * b.width), height: Math.round((y2 - y1) / 600 * b.height) });
  return Buffer.concat([await p.page.screenshot({ ...HIDE, clip: cut(105, 15, 785, 65) }), await p.page.screenshot({ ...HIDE, clip: cut(105, 550, 785, 595) })]);
}
// The host's News screen built anew by two clicks on its tabs (Messages, All): the picture a save must give back.
async function rebuild(host) {
  await click(host, 359, 96); await wait(900);
  await click(host, 186, 96); await wait(1200);
}
async function firstStart(p) {
  await until(() => has(p, /^recomp: /), 240000, `${p.name}: the engine runs`);
  await wait(5000);
  await click(p, 400, 300); await wait(6000);
  await click(p, 522, 272); await wait(800);
  await click(p, 662, 524); await wait(4000);
}
const gameOf = () => JSON.parse(relay.dump())[0] ?? null;
const joined = () => gameOf()?.managers?.length ?? 0;
async function friendJoins(code) {
  const p = await openPage('friend', `/?join=${code}`, 'free');
  await until(() => has(p, /^recomp: /), 240000, 'the friend\'s engine runs');
  await p.page.locator('#online-invite-close').click({ timeout: 5000 }).catch(() => {});
  await firstStart(p);
  await until(() => joined() === 1, 120000, 'the friend is connected through the relay');
  await wait(4000);
  return p;
}
// One online save with no input of the host, from a screen built anew. Returns { ms, back }: the save's time, and the time
// from its end to the host's picture of before it (null: it did not come back in 4 s). A friend's screen must come back
// too, and take a key again (the save's box stops a joiner's input, 0x567013).
async function onlineSave(host, what, { during = null, result = 1, whole = true, ask = 'askOnlineSave' } = {}) {
  await rebuild(host);
  const look = whole ? picture : parts;
  const before = await look(host), friendBefore = friend ? await parts(friend) : null;
  const from = host.lines.length;
  // The second form of the leaving save's lines is the engines' of before 21 December 2026, to run this against them.
  const [starts, ends] = ask === 'askSave' ? [/(save on leaving the page|the host left the page): saving/, /(save on leaving the page|the host's save) ended/]
    : [/online save: saving/, /online save ended/];
  await host.page.evaluate((ask) => { window.__saves ??= []; const o = Module.cmOnline;
    if (!o.__seen) { o.__seen = true; for (const k of ['onlineSaved', 'hostSaved']) { const f = o[k]; o[k] = (...a) => { window.__saves.push(Boolean(a[0])); return f.apply(o, a); }; } }
    window.__saves.length = 0; for (const k of ask.split(' ')) o[k](); }, ask);
  await until(() => has(host, starts, from), 20000, `${what}: the save starts`);
  await during?.();
  if (!await until(() => has(host, ends, from), 120000, `${what}: the save ends`)) return { ms: null, back: null };
  const start = has(host, starts, from), end = has(host, ends, from);
  const comesBack = async (p, was, f) => {
    const until = Date.now() + 4000;
    for (;;) { if (was.equals(await f(p))) return Date.now() - end.at; if (Date.now() > until) return null; await wait(150); }
  };
  const back = await comesBack(host, before, look);
  const name = what.replace(/\W+/g, '-');
  if (back === null) await shot(host, `stuck-${name}`);
  check(back !== null, `${what}: the host's screen came back by itself (the save took ${end.at - start.at} ms${back === null ? '' : `, the screen ${back} ms`})`);
  if (friend) {
    const fb = await comesBack(friend, friendBefore, parts);
    if (fb === null) await shot(friend, `stuck-${name}`);
    check(fb !== null, `${what}: the friend's screen came back by itself`);
    const typed = await picture(friend);
    await friend.page.keyboard.type('b');
    check(await until(async () => !typed.equals(await picture(friend)), 3000), `${what}: the friend's game takes a key again`);
    await friend.page.keyboard.press('Backspace');
  }
  const told = await host.page.evaluate(() => window.__saves.slice()), asked = ask.split(' ').length;
  check(told.length === asked && told.every((ok) => ok === (result === 1)), `${what}: the page heard ${result === 1 ? 'that it is saved' : 'that it failed'}, once for each ask (${told})`);
  return { ms: end.at - start.at, back };
}

let host = null, friend = null;
const times = [];
try {
  host = await openPage('host', '/');
  await firstStart(host);
  const sav = readFileSync(`${process.env.FIXTURES_DIR ?? `${process.env.HOME}/fixtures`}/start.sav`);
  await host.page.evaluate((b64) => Module.FS.writeFile('/user/Mine.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), sav.toString('base64'));
  // Network Play, Restore Network Game, the game's name, Next, Next, the save, Ok (browser_restore_host.mjs).
  await click(host, 277, 346); await wait(3500);
  await click(host, 277, 242); await wait(4000);
  await host.page.keyboard.type('Sunday', { delay: 150 }); await wait(1000);
  await click(host, 705, 572); await wait(1500);
  await click(host, 705, 572); await wait(6000);
  await click(host, 402, 255); await wait(1500);
  await click(host, 705, 572);
  await until(() => relay.counts().games === 1, 240000, 'the restored game is open in the lobby');
  await host.page.locator('#online-close').click({ timeout: 10000 }).catch(() => {});
  const code = gameOf()?.code ?? '';
  await wait(1000);
  await click(host, 150, 188); await wait(3000);           // the host's manager on Manager Status (the resume confirm)
  await click(host, 705, 572); await wait(4000);           // Yes
  await click(host, 705, 572);                             // Finish: the first human turn, and its online save
  await until(() => has(host, /the host's online save ended/), 600000, 'the online save at the first human turn');
  await wait(2000);
  await shot(host, '1-first-turn-after-save');
  for (let i = 1; i <= cycles && !args.includes('--friend'); i++) times.push(await onlineSave(host, `save ${i}`));

  if (args.includes('--friend')) {
    const comes = async () => {
      friend = await friendJoins(code);
      await click(friend, 560, 246); await wait(800);      // Enter Name: the first name takes the keys
    };
    await comes();
    await shot(friend, '3-joined');
    for (let i = 1; i <= cycles; i++) {
      const leaves = i % 10 === 5;                         // a friend who goes in the middle of a save, and comes back
      const types = async () => {
        if (!leaves) { if (friend) { await friend.page.keyboard.type('a'); await friend.page.keyboard.press('Backspace'); } return; }
        await friend.ctx.close(); friend = null;
      };
      if (i % 10 === 7) await comes();
      times.push(await onlineSave(host, `save ${i}${friend ? (leaves ? ', the friend leaves in it' : ', the friend types in it') : ', the friend is away'}`, { during: types, whole: false }));
      if (friend) check(joined() === 1, `save ${i}: the friend is still connected`);
    }
  }

  if (args.includes('--hidden')) {
    const other = await host.ctx.newPage();                // the host's tab goes to the background
    await other.bringToFront();
    const from = host.lines.length;
    await host.page.evaluate(() => { Module.cmOnline.askOnlineSave(); });
    await until(() => has(host, /online save ended/, from), 180000, 'the save in the background ends');
    await host.page.bringToFront(); await other.close(); await wait(1500);
    await shot(host, '4-after-background');
    times.push(await onlineSave(host, 'the save after the background one'));
  }

  if (args.includes('--storage')) {
    // The browser's storage: each write 1.5 s late, then full. The game's save and screen do not wait for it.
    await host.page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__store = 'slow';
      IDBObjectStore.prototype.put = function (...a) {
        if (window.__store === 'slow' && !window.__waited) { window.__waited = true; const end = performance.now() + 1500; while (performance.now() < end); }
        if (window.__store === 'full') { window.__full = true; throw new DOMException('full', 'QuotaExceededError'); }
        return put.apply(this, a);
      }; });
    times.push(await onlineSave(host, 'a save with a slow storage'));
    await wait(2500);
    check(await host.page.evaluate(() => Boolean(window.__waited)), 'the slow storage was written to');
    await host.page.evaluate(() => { window.__store = 'full'; });
    times.push(await onlineSave(host, 'a save with a full storage'));
    check(await until(() => host.page.evaluate(() => Boolean(window.__full)), 15000), 'the full storage refused a write');
    check(await until(() => host.page.getByText(/did not reach this browser's storage/).count(), 10000), 'the page says the save did not reach the storage');
    await host.page.evaluate(() => { window.__store = ''; });
    times.push(await onlineSave(host, 'a save once there is room again'));
  }

  if (args.includes('--leave')) {
    await onlineSave(host, 'the save on leaving the page', { ask: 'askSave' });
    await onlineSave(host, 'both asked at once', { ask: 'askSave askOnlineSave' });
  }

  if (args.includes('--failing')) {
    const size = () => host.page.evaluate(() => { const s = Module.FS.stat('/user/Mine (online).sav'); return `${s.size}:${+s.mtime}`; });
    const was = await size();
    // The save's temporary file cannot be opened: a folder has its name.
    await host.page.evaluate(() => { Module.FS.mkdir('/user/temp_save_file.sav'); });
    await onlineSave(host, 'a save that fails', { result: 0 });
    check(await size() === was, 'the save that failed left the earlier online save whole');
    await host.page.evaluate(() => { Module.FS.rmdir('/user/temp_save_file.sav'); });
    await onlineSave(host, 'the save after it');
  }
  // The host's input works: a click on another part of the left bar gives another screen.
  const last = await picture(host);
  await click(host, 60, 190);
  check(await until(async () => !last.equals(await picture(host)), 10000), 'the host\'s click gives another screen');
  await shot(host, '5-end');
} finally {
  if (host) writeFileSync(`${shots}/host.log`, host.lines.map((l) => l.t).join('\n'));
  if (friend) writeFileSync(`${shots}/friend.log`, friend.lines.map((l) => l.t).join('\n'));
  await browser.close();
  relay.close();
  site.close();
}
const ms = times.map((t) => t.ms).filter((x) => x !== null).sort((a, b) => a - b), back = times.map((t) => t.back).filter((x) => x !== null).sort((a, b) => a - b);
console.log(`saves ${times.length}: ${ms[0]}..${ms.at(-1)} ms, middle ${ms[ms.length >> 1]} ms; the screen back ${back.length} times, at most ${back.at(-1) ?? '-'} ms after the save`);
console.log(fails.length ? `online save: ${fails.length} FAILED (shots in ${shots})` : `online save: all ok (shots in ${shots})`);
process.exit(fails.length ? 1 : 0);
