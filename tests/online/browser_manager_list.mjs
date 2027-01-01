// Manager Status with more managers than rows (F220, docs/research/2027-01-01-manager-list-scroll.md), with the real engine: a host
// makes a network game of 16 managers, the game saves itself, and the host comes back with Text size Large: 13 rows and a scroll
// bar. On the host's page and on a friend's: the bar's arrow and its track, the wheel, the arrow keys and (the friend's page is a touch
// screen) two fingers move the list and take no manager; a click on each of the 16 rows asks for that manager; the friend takes the
// 16th. Before, each way of scrolling took the manager of a row under the bar. Then the host goes back to Normal text: 16 rows, no bar,
// and a row's right end still takes its manager.
//
//   NODE_PATH=$(npm root -g) node tests/online/browser_manager_list.mjs <game folder> <build-web> [--link <ms>] [--asyncify] [--shots <folder>]
//
// --link: the relay's round trip for the friend (0). <game folder>, <build-web>: as browser_two_pages.mjs. About fifteen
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
if (!gameDir || !buildDir) { console.error('usage: browser_manager_list.mjs <game folder> <build-web> [--link <ms>] [--asyncify] [--shots <folder>]'); process.exit(2); }
const shots = resolve(opt('--shots', 'online-manager-list')), link = Number(opt('--link', 0)), asyncify = args.includes('--asyncify');
mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

const SECRET = 'browser-manager-list-test-secret', fails = [];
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
  const ctx = contexts[name] = await browser.newContext({ viewport: { width: 1280, height: 860 }, hasTouch: name === 'friend' }), level = name === 'host' ? 'legend' : 'free';
  await ctx.addInitScript(() => { let m; Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
    for (const k of ['print', 'printErr']) { const f = v[k]; v[k] = (t) => { console.log(`[engine] ${t}`); f?.(t); }; } m = v; } }); });
  await ctx.route('**/api/me', async (r) => { const res = await r.fetch(), me = await res.json();
    await r.fulfill({ response: res, json: { ...me, user: { email: `${name}@example.com`, level, cloud: level !== 'free' }, early: { ...(me.early ?? {}), legend: level === 'legend' } } }); });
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
  page.locator('#yi-start').click({ timeout: 60000 }).catch(() => {});        // the year card's start, for a browser with a career
}
const seen = async (n, re, ms = 90000) => { const end = Date.now() + ms; while (Date.now() < end) { if (P[n].lines.some((l) => re.test(l))) return true; await wait(200); } check(false, `${n}: no ${re}`); return false; };
const place = async (n, x, y) => { const b = await P[n].page.locator('#canvas').boundingBox(); return [b.x + x / 800 * b.width, b.y + y / 600 * b.height]; };
const click = async (n, x, y, after = 900, hold = 60) => { const [a, b] = await place(n, x, y), m = P[n].page.mouse; await m.move(a, b); await m.down(); await wait(hold); await m.up(); await wait(after); };
const type = async (n, t) => { await P[n].page.keyboard.type(t, { delay: 120 }); await wait(500); };
// Which screen a page shows, and the list's first row and the rows that fit: the area with the 16 managers (Display +0x12f4f6 areas of
// 0xbf1 bytes: the rows that fit +0xbb0, the first row +0xb9a).
const list = (n) => P[n].page.evaluate(() => { const v = new DataView(window.wasmMemory.buffer), d = v.getUint32(0xb74c4c, true), a = d + 3 * 0xbf1, texts = [];
  for (let i = 0; i < 90; i++) { let s = ''; for (let k = 0; k < 30; k++) { const c = v.getUint8(d + 0xba95e + i * 0x18c + 0x80 + k); if (!c) break; s += String.fromCharCode(c); } texts.push(s); }
  return { confirm: texts.includes('Please Confirm'), status: texts.includes('Manager Status'), fit: v.getUint8(a + 0xbb0), first: v.getUint32(a + 0xb9a, true) }; });
async function first(n) {
  await open(n); await seen(n, /screen mode at start/); await wait(9000);
  await click(n, 400, 300, 6000); await click(n, 522, 272); await click(n, 662, 524, 3000);        // the first start's settings
}
async function manager(i) {                            // i: 0 to 15, on the host's page, each with a club of its own
  await click('host', 560, 246); await type('host', `M${i}`); await click('host', 560, 310, 1200); await click('host', 560, 310); await type('host', `Man${i}`);
  await click('host', 705, 572, 2000); await click('host', 705, 572, 2500);
  if (i > 11) { const [x, y] = await place('host', 300, 300); await P.host.page.mouse.move(x, y); for (let k = 0; k < 4; k++) { await P.host.page.mouse.wheel(0, 120); await wait(300); } }
  await (i > 11 ? click('host', 466, 496 - (i - 12) * 44, 2500) : click('host', 155, 190 + i * 30, 2500));
  await click('host', 722, 14, 2500); await click('host', 705, 572, 2500);
  if (i < 15) await click('host', 44, 121, 2200);
}
// Each way to scroll, from the top of the list; what took a manager shows Please Confirm (No leads back).
async function scrolls(n) {
  const { page } = P[n], slow = 1500 + link, [x, y] = await place(n, 300, 300);
  const top = async () => { if ((await list(n)).confirm) await click(n, 300, 572, 2500 + link); await page.mouse.move(x, y); for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await wait(300); } await wait(slow);
    if ((await list(n)).confirm) await click(n, 300, 572, 2500 + link); };
  for (const [what, act] of [
    ['the arrow of the scroll bar', () => click(n, 773, 522, slow)],
    ['the bar below its thumb', () => click(n, 773, 495, slow)],
    ['the wheel', async () => { await page.mouse.move(x, y); await page.mouse.wheel(0, 120); await wait(slow); }],
    ...(n === 'friend' ? [['two fingers', async () => {
      const cdp = await page.context().newCDPSession(page), at = (dy) => [0, 60].map((dx, id) => ({ x: x + dx, y: y + dy, id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (let i = 1; i <= 8; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(-12 * i) }); await wait(40); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(slow);
    }]] : []),
    ['the arrow key', async () => { await page.keyboard.press('ArrowDown'); await wait(slow); }],
  ]) {
    await top(); const was = await list(n); await act(); const now = await list(n);
    await page.screenshot({ path: resolve(shots, `${n}-${what.split(' ').pop()}.png`) });
    check(!was.confirm && !now.confirm && now.status && now.first > was.first, `${n}: ${what} moves the list and takes no manager (${JSON.stringify([was, now])})`);
  }
}
// The texts on the page's screen, in one string.
const texts = (n) => P[n].page.evaluate(() => { const v = new DataView(window.wasmMemory.buffer), d = v.getUint32(0xb74c4c, true); let all = '';
  for (let i = 0; i < 30; i++) for (let k = 0; k < 40; k++) { const c = v.getUint8(d + 0xba95e + i * 0x18c + 0x80 + k); if (!c) { all += '|'; break; } all += String.fromCharCode(c); } return all; });
// A click on each of the 16 rows, at x: the one clicked is the one asked for. fit: the rows that fit, 16 with Normal text and 13 with Large.
async function each(n, fit, x = 300) {
  const { page } = P[n], [a, b] = await place(n, 300, 300), row = fit === 16 ? (k) => 187 + 22.2 * k : (k) => 189 + 27.2 * k, wrong = [];
  for (let i = 0; i < 16; i++) {
    const first = i < fit ? 0 : 16 - fit;
    await page.mouse.move(a, b); for (let k = 0; fit < 16 && k < 4; k++) { await page.mouse.wheel(0, first ? 120 : -120); await wait(300 + link); }
    await wait(700); await click(n, x, row(i - first), 1800 + link);
    const t = await texts(n);
    if (!t.includes('Please Confirm') || !t.includes(`M${i} Man${i}|`)) { wrong.push(`${i}: ${t.slice(0, 120)}`); await page.screenshot({ path: resolve(shots, `${n}-row-${i}.png`) }); }
    if (t.includes('Please Confirm')) await click(n, 300, 572, 1800 + link);
  }
  check(!wrong.length, `${n}: each of the 16 rows asks for its own manager, ${fit} rows, at x ${x}${wrong.length ? ` (${wrong.length} wrong: ${wrong.slice(0, 3).join('; ')})` : ''}`);
}
const playing = async () => 16 - await P.host.page.evaluate(async () => (await import('/managerstatus.js')).managersToTakeBack(window.Module));

try {
  await first('host'); await first('friend');
  await click('host', 277, 346, 3500); await click('host', 277, 177, 5000); await type('host', 'Trial');
  await click('host', 705, 572, 1500); await click('host', 705, 572, 4000); await click('host', 705, 572);
  await seen('host', /host entry open/);
  await P.host.page.locator('#online-close').click({ timeout: 3000 }).catch(() => {});
  for (let i = 0; i < 16; i++) await manager(i);
  await P.host.page.screenshot({ path: resolve(shots, 'sixteen.png') });
  await click('host', 705, 572, 5000); await seen('host', /online save ended/);
  await wait(4000);
  // Text size, as a player sets it, then the page again and Resume, or Host again in My games.
  const size = async (value) => {
    const { page } = P.host;
    await page.getByRole('button', { name: 'Settings' }).first().click(); await wait(1000); await page.selectOption('#opt-text_size', value); await wait(4000);
    await page.locator('#account').getByRole('button', { name: 'Close' }).click(); await wait(2000);
    await open('host'); await seen('host', /screen mode at start/); await wait(6000);
    check(P.host.lines.some((l) => /text size large/.test(l)) === (value === 'large'), `the host starts with ${value} text`);
    if (await P.host.page.locator('#online-resume-go').isVisible().catch(() => false)) await P.host.page.click('#online-resume-go');
    else { await P.host.page.getByRole('button', { name: 'Not now' }).click({ timeout: 1500 }).catch(() => {}); await P.host.page.click('#online-open'); await P.host.page.click('#online-tab-mine'); await wait(800); await P.host.page.click('#mine-again-0'); }
    await seen('host', /host entry open/); await wait(5000);
    await P.host.page.locator('#online-close').click({ timeout: 4000 }).catch(() => {}); await wait(1500);
  };
  await size('large');                                 // the friend keeps Normal: the host's page lays out the list for both
  const engine = await P.host.page.evaluate(() => (typeof window.Module?.Asyncify?.whenDone === 'function' || performance.getEntriesByType('resource').some((r) => r.name.includes('/engine/asyncify/')) ? 'Asyncify' : 'JSPI'));
  check(engine === (asyncify ? 'Asyncify' : 'JSPI'), `the ${engine} engine`);
  const at = await list('host');
  check(at.status && at.fit === 13 && at.first === 0, `13 of the 16 managers fit (${JSON.stringify(at)})`);
  await scrolls('host'); await each('host', 13);
  await open('friend', `/?join=${JSON.parse(relay.dump()).at(-1).code}`); await seen('friend', /the join runs again|net box|Unable/); await wait(4000);
  await scrolls('friend'); await each('friend', 13);
  // The last row, scrolled to by the wheel: the 16th manager, by name.
  const [x, y] = await place('friend', 300, 300); await P.friend.page.mouse.move(x, y);
  for (let i = 0; i < 4; i++) { await P.friend.page.mouse.wheel(0, 120); await wait(400 + link); }
  await wait(1500); await P.friend.page.screenshot({ path: resolve(shots, 'end-of-list.png') });
  await click('friend', 300, 517, 2500 + link);
  const title = await texts('friend');
  await P.friend.page.screenshot({ path: resolve(shots, 'sixteenth.png') });
  check(/M15 Man15/.test(title) && /Please Confirm/.test(title), 'the last row is the 16th manager');
  await click('friend', 705, 572, 3000 + link);
  check(await playing() === 1, `the friend has the 16th manager (${await playing()} of 16 play)`);
  // The way round for a host with an engine before the fix: Normal text.
  await P.friend.page.close(); await wait(3000); await size('normal');
  const all = await list('host'); await P.host.page.screenshot({ path: resolve(shots, 'normal.png') });
  check(all.status && all.fit === 16, `all 16 fit with Normal text (${JSON.stringify(all)})`);
  await each('host', 16); await each('host', 16, 775);
} finally {
  await browser.close(); relay.server.close(); site.close();
}
console.log(fails.length ? `manager list: ${fails.length} failed` : 'manager list: all ok');
process.exit(fails.length ? 1 : 0);
