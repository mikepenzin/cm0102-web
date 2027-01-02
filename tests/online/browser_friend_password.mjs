// A friend's password box takes the typing at once, as the host's does (a player's report of 31 December 2026;
// docs/research/2026-12-31-friend-field-focus.md), with the real engine: a host page and a friend's page through a local
// relay start a network game, the friend's manager has a password. The friend leaves (On Holiday) and joins again: the
// game's Manager Status. The friend clicks their name, with the button down for 15, 100 and 400 ms, and types with no click
// in the box: the letters are in the field. Then Enter and Ok: the manager is back.
// Before that, on the list of clubs, a host screen that the friend's click on Next opened: the wheel and the arrow key move the
// list with no further click (review C398).
// At the end the same for the box of a squad selection preset (src/recomp_rt/win/squad_presets.c): in the game, the friend presses
// Save on the squad screen and types the name with no click in the box.
//
//   NODE_PATH=$(npm root -g) node tests/online/browser_friend_password.mjs <game folder> <build-web> [--link <ms>] [--asyncify] [--shots <folder>]
//
// --link: the relay's round trip for the friend (0). <game folder>, <build-web>: as browser_two_pages.mjs. About two
// minutes; by hand (needs the game files).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../../web/server.mjs';
import { createOnline as createRelay } from '../../web/online.mjs';
import { signPass, signListPass } from '../../web/onlinepass.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');     // NODE_PATH, as the web checks
const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other);
const [gameDir, buildDir] = args.filter((a, i) => !a.startsWith('--') && !['--shots', '--link'].includes(args[i - 1]));
if (!gameDir || !buildDir) { console.error('usage: browser_friend_password.mjs <game folder> <build-web> [--link <ms>] [--asyncify] [--shots <folder>]'); process.exit(2); }
const shots = resolve(opt('--shots', 'online-friend-password')), link = Number(opt('--link', 0)), asyncify = args.includes('--asyncify');
mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

const SECRET = 'browser-friend-password-test-secret', fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const site = createApp({ gameDir: resolve(gameDir), buildDir: resolve(buildDir), asyncifyDir: asyncify ? `${resolve(buildDir)}-asyncify` : null, log: () => {}, onlineUrl: null });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${site.address().port}`;
const relay = createRelay({ secret: SECRET, origins: [BASE], trustProxy: false, log: () => {} });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
const relayBase = `http://127.0.0.1:${relay.server.address().port}`;
const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyJSPromiseIntegration'] });

const contexts = {}, P = {};
async function context(name) {
  if (contexts[name]) return contexts[name];
  const ctx = contexts[name] = await browser.newContext({ viewport: { width: 1280, height: 860 } }), level = name === 'host' ? 'legend' : 'free';
  await ctx.addInitScript(() => { let m; Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
    for (const k of ['print', 'printErr']) { const f = v[k]; v[k] = (t) => { console.log(`[engine] ${t}`); f?.(t); }; } m = v; } }); });
  await ctx.route('**/api/me', async (r) => { const res = await r.fetch(), me = await res.json();
    await r.fulfill({ response: res, json: { ...me, user: { email: `${name}@example.com`, level, cloud: level !== 'free' }, early: { ...(me.early ?? {}), legend: level === 'legend', hidden: [] } } }); });
  await ctx.route('**/api/online/host-pass', (r) => r.fulfill({ json: { pass: signPass(SECRET, name), listPass: signListPass(SECRET, name), expireSeconds: 3600 } }));
  await ctx.route('**/files.json', async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, json: { ...await res.json(), online: relayBase } }); });
  if (name === 'friend' && link) await ctx.routeWebSocket(/\/relay/, (ws) => { const up = ws.connectToServer();
    ws.onMessage((m) => setTimeout(() => up.send(m), link / 2)); up.onMessage((m) => setTimeout(() => ws.send(m), link / 2)); });
  return ctx;
}
async function open(name, path = '/') {
  await P[name]?.page.close().catch(() => {});
  const page = await (await context(name)).newPage(), p = P[name] = { page, lines: [] };
  page.on('console', (m) => p.lines.push(m.text()));
  page.on('pageerror', (e) => console.log(`${name}: page error: ${e.stack ?? e.message}`));
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.goto(`${BASE}${path}${asyncify ? `${path.includes('?') ? '&' : '?'}engine=asyncify` : ''}`);
  await page.locator('#go').click({ timeout: 20000 }).catch(() => {});
  page.getByText('Skip the tour').click({ timeout: 240000 }).catch(() => {});
}
const seen = async (n, re, ms = 90000) => { const end = Date.now() + ms; while (Date.now() < end) { if (P[n].lines.some((l) => re.test(l))) return true; await wait(200); } check(false, `${n}: no ${re}`); return false; };
const place = async (n, x, y) => { const b = await P[n].page.locator('#canvas').boundingBox(); return [b.x + x / 800 * b.width, b.y + y / 600 * b.height]; };
const click = async (n, x, y, after = 900, hold = 60) => { const [a, b] = await place(n, x, y), m = P[n].page.mouse; await m.move(a, b); await m.down(); await wait(hold); await m.up(); await wait(after); };
const type = async (n, t) => { await P[n].page.keyboard.type(t, { delay: 120 }); await wait(500); };
// The box's field on the friend's page: the Display's widget 9 (Guio, 0x18c bytes each from +0xba95e: flags +0xc, cursor +0x44, text +0x80).
const field = () => P.friend.page.evaluate(() => { const v = new DataView(window.wasmMemory.buffer), w = v.getUint32(0xb74c4c, true) + 0xba95e + 9 * 0x18c; let text = '';
  for (let i = 0; i < 60 && v.getUint8(w + 0x80 + i); i++) text += String.fromCharCode(v.getUint8(w + 0x80 + i));
  return { flags: v.getUint32(w + 0xc, true), cursor: v.getInt32(w + 0x44, true), text }; });
// The first row of the friend's longest list (its areas: count +0xb78, first +0xb7a; user32.c click_log).
const list = () => P.friend.page.evaluate(() => { const v = new DataView(window.wasmMemory.buffer), d = v.getUint32(0xb74c4c, true); let best = { rows: 0, first: 0 };
  for (let k = 0; k < Math.min(500, v.getUint16(d + 0x12f4f6, true)); k++) { const a = d + v.getUint16(d + 0x12e9a2 + k * 2, true) * 0xbf1, rows = v.getUint16(a + 0xb78, true);
    if (rows < 2000 && rows > best.rows) best = { rows, first: v.getUint16(a + 0xb7a, true) }; }
  return best; });
async function scrolls() {
  const { page } = P.friend, was = await list(), [x, y] = await place('friend', 300, 300), seen = {};
  await page.mouse.move(x, y); await wait(400);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, 120); await wait(250); }
  await wait(500); seen.wheel = (await list()).first;
  for (let i = 0; i < 3; i++) { await page.keyboard.press('ArrowDown'); await wait(300); }
  await wait(500); seen.key = (await list()).first;
  await page.screenshot({ path: resolve(shots, 'list.png') });
  check(was.rows > 20 && seen.wheel > was.first, `the wheel moves a list that a click opened (${was.rows} rows, first ${was.first}, then ${seen.wheel})`);
  check(seen.key > seen.wheel, `so does the arrow key (first ${seen.wheel}, then ${seen.key})`);
  for (let i = 0; i < 60 && (await list()).first > was.first; i++) { await page.mouse.wheel(0, -120); await wait(150); }
}
const missing = () => P.host.page.evaluate(async () => (await import('/managerstatus.js')).managersToTakeBack(window.Module));
async function manager(n, first, second, password, row) {
  const f = async (y, t) => { await click(n, 560, y); await click(n, 560, y); await type(n, t); };
  await f(246, first); await f(310, second);
  if (password) { await f(372, password); await f(434, password); }
  await click(n, 705, 572, 1500); await click(n, 705, 572, 2000);
  if (n === 'friend') await scrolls();
  await click(n, 155, 190 + row * 30, 2000); await click(n, 722, 14, 2000); await click(n, 705, 572, 2500);
}
const join = async (code) => { await open('friend', `/?join=${code}`); await seen('friend', /the join runs again|net box|Unable/); await wait(4000); };

try {
  await open('host'); await seen('host', /screen mode at start/); await wait(9000);
  await click('host', 400, 300, 6000); await click('host', 522, 272); await click('host', 662, 524, 3000);        // the first start's settings
  // The friend's first start, for the same.
  await open('friend'); await seen('friend', /screen mode at start/); await wait(9000);
  await click('friend', 400, 300, 6000); await click('friend', 522, 272); await click('friend', 662, 524, 3000);
  await click('host', 277, 346, 3500); await click('host', 277, 177, 5000); await type('host', 'Trial');
  await click('host', 705, 572, 1500); await click('host', 705, 572, 4000); await click('host', 705, 572);
  await seen('host', /host entry open/);
  const code = JSON.parse(relay.dump()).at(-1).code;
  await P.host.page.locator('#online-close').click({ timeout: 3000 }).catch(() => {});
  await join(code);
  const engine = await P.friend.page.evaluate(() => (typeof window.Module?.Asyncify?.whenDone === 'function' || performance.getEntriesByType('resource').some((r) => r.name.includes('/engine/asyncify/')) ? 'Asyncify' : 'JSPI'));
  check(engine === (asyncify ? 'Asyncify' : 'JSPI'), `the ${engine} engine`);
  await manager('host', 'Ann', 'Host', '', 0); await manager('friend', 'Ben', 'One', 'bb', 1);
  await P.friend.page.close(); await wait(8000);
  check(await missing() === 1, 'the friend left: On Holiday with a password holds Finish');
  await join(code);
  await P.friend.page.screenshot({ path: resolve(shots, 'manager-status.png') });
  for (const hold of [15, 100, 400]) {
    await click('friend', 150, 209, 2500 + link, hold);
    const at = await field();
    await type('friend', 'bb'); await wait(500 + link);
    const typed = await field();
    await P.friend.page.screenshot({ path: resolve(shots, `typed-${hold}.png`) });
    check(at.flags === 0x18 && at.cursor === 0 && typed.text === 'bb', `the button down for ${hold} ms: the box takes the typing at once (${JSON.stringify({ at, typed })})`);
    if (hold !== 400) await click('friend', 277, 572, 1500 + link), await click('friend', 277, 572, 1500 + link);   // the typing ends, then Cancel
  }
  await P.friend.page.keyboard.press('Enter'); await wait(1500 + link);
  await click('friend', 705, 572, 3000 + link);
  check(await missing() === 0, 'Enter and Ok: the friend has their team back');
  await P.friend.page.screenshot({ path: resolve(shots, 'back.png') });
  await click('host', 705, 572, 3000); await click('friend', 705, 572, 3000);
  const play = async () => { for (let i = 0; i < 60 && !P.host.lines.some((l) => /game date .* at a human turn/.test(l)); i++) await wait(1000); await wait(12000); };
  await play();
  await click('friend', 45, 165, 2000); await click('friend', 150, 156, 3000);
  await click('friend', 592, 135, 1500); await click('friend', 580, 154, 3000);       // Assistant, Pick best team
  await P.friend.page.screenshot({ path: resolve(shots, 'preset-squad.png') });
  await click('friend', 519, 135, 2500 + link, 100);
  await type('friend', 'Friendly'); await wait(500 + link);
  await P.friend.page.screenshot({ path: resolve(shots, 'preset-box.png') });
  await click('friend', 600, 371, 2000 + link);
  check(P.host.lines.some((l) => /preset Friendly kept/.test(l)), 'the name of a squad selection preset: the box takes the typing at once, and Save keeps it');
  await P.friend.page.screenshot({ path: resolve(shots, 'preset-saved.png') });
} finally {
  await browser.close(); relay.server.close(); site.close();
}
console.log(fails.length ? `friend password: ${fails.length} failed` : 'friend password: all ok');
process.exit(fails.length ? 1 : 0);
