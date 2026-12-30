// A tap on an item of a menu that has a submenu opens the submenu (touch.js, submenu.js), with the real engine and real
// touches: a phone held sideways, a new game, then the menus of the side bar, the search, a player and the tactics. A tap on
// any other item still chooses it, one outside closes the menu, a long press opens the submenu as before, and a mouse on the
// same device does what it does in the original (0x560c30): resting opens the submenu, a click on its item closes the menu.
//
//   NODE_PATH=$(npm root -g) node web/test/submenu-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify]
//
// --asyncify: the engine in <build-web>-asyncify. About a minute and a half; by hand (it needs the game files and an engine build).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), asyncify = args.includes('--asyncify');
const [build, game, shots] = args.filter((a) => !a.startsWith('--')).map((a) => resolve(a));
if (!build || !game) { console.error('usage: submenu-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify]'); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, asyncifyDir: `${build}-asyncify`, log: () => {}, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
// A new game to its first news (tests/smoke/smoke_run.py STEPS, widescreen positions).
const STEPS = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '2500 click 443 236', 'wait leagues', '2500 click 1128 762', 'wait typing 600000', '1000 type Test',
  '3000 click 896 413', '4000 type Smoke', '7000 click 1128 762', 'wait screen:0x821900', '1000 click 1128 762', 'wait screen:0x822260', '1000 click 248 217', 'wait screen:0x454900', '1000 click 1155 18',
  'wait screen:0x822aa0', '1000 click 1128 762', 'wait screen:0x81ff10', '1000 click 1128 762', 'wait first-news 600000'];

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.addInitScript((s) => {
    localStorage.setItem('cm0102-tour-seen', '1');
    localStorage.setItem('cm0102-news-seen', '9999-12-31');
    localStorage.setItem('cm0102-stats', 'no');
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1' }); });
    } });
  }, STEPS.join('; '));
  const p = await ctx.newPage(), cdp = await ctx.newCDPSession(p), errors = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(`http://127.0.0.1:${server.address().port}/${asyncify ? '?engine=asyncify' : ''}`);
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 60000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => /script reached first-news/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 300000, polling: 200 });
  check(`the ${asyncify ? 'Asyncify' : 'JSPI'} engine runs`, await p.evaluate(() => Boolean(window.Module?.Asyncify)) === asyncify);
  await wait(800);

  // What the game shows, from its memory: the screen's input mode (1: a menu is open), the open menus and all buttons in view.
  const screen = () => p.evaluate(() => {
    const v = new DataView(wasmMemory.buffer), u = (a) => v.getUint32(a, true), s = (a) => v.getInt16(a, true), D = u(0xb74c4c), menus = new Set(), rows = [];
    for (let i = 0; i < s(D + 0x12e99e); i++) if (u(D + i * 0xbf1 + 0xbed) && s(D + i * 0xbf1 + 0x212) !== -1) menus.add(i);
    for (let i = 0; i < s(D + 0x12e9a0); i++) {
      const w = D + 0xba95e + i * 0x18c, area = s(w + 0x7a);
      let text = '';
      for (let k = 0, c; k < 60 && (c = v.getUint8(w + 0x80 + k)); k++) text += String.fromCharCode(c);
      if ((u(w + 0xc) & 2) && u(w + 0x18)) rows.push({ text: text.trim().replace(/\s+/g, ' '), area, menu: menus.has(area), popup: s(w + 0x7c), action: u(w + 8), at: [0x10, 0x14, 0x18, 0x1c].map((o) => u(w + o)) });
    }
    return { mode: u(D), top: u(u(0xb74c32)), menus: [...menus], rows };
  });
  let box;
  const picture = async (name) => { if (shots) await p.locator('#canvas').screenshot({ path: join(shots, `${asyncify ? 'asyncify-' : ''}${name}.png`) }); };
  const place = (x, y) => ({ x: box.x + (x / 1280) * box.width, y: box.y + (y / 800) * box.height });
  // kind: 'item' of an open menu, 'menu' a button of the screen that opens one, 'button' any other.
  const row = async (text, kind = 'item') => { const r = (await screen()).rows.find((a) => (a.menu ? 'item' : a.popup >= 0 ? 'menu' : 'button') === kind && (text instanceof RegExp ? text.test(a.text) : a.text === text)); if (!r) { await picture('stopped'); throw new Error(`no "${text}" on the screen`); } box = await p.locator('#canvas').boundingBox(); return r; };
  const middle = (r, dy = 0.5) => place((r.at[0] + r.at[2]) / 2, r.at[1] + (r.at[3] - r.at[1]) * dy);
  const tapAt = async (q, ms = 70, then = 700) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] });
    await wait(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(then);
  };
  const tap = async (text, kind, ms, then) => tapAt(middle(await row(text, kind)), ms, then);
  const open = async (r) => { const s = await screen(); return s.mode === 1 && s.menus.includes(r.popup); };
  // A tap on an item with a submenu: it opens, a second tap does not lose it. false: the menu is gone (the fault).
  const opens = async (text) => {
    const r = await row(text);
    await tapAt(middle(r));
    const first = await open(r);
    check(`a tap on "${r.text}" opens its submenu`, first);
    if (!first) return false;
    const x = (await screen()).rows.find((a) => a.area === r.popup).at[0];
    await tapAt(middle(r));
    check(`... on the ${x < r.at[0] ? 'left' : 'right'}; a second tap there keeps it`, await open(r));
    return true;
  };
  const close = async () => { if ((await screen()).mode) await tapAt(place(700, 797)); };

  // The side bar.
  await tap('Competitions', 'menu');
  if (await opens('England')) {
    await picture('england');
    if (await opens('European')) check('the submenu of the item before is closed', (await screen()).menus.length === 2);
    await tapAt(place(700, 797));
    check('a tap outside closes the menus', (await screen()).mode === 0);
    await tap('Competitions', 'menu');
    await tap('England');
    const before = (await screen()).top;
    await tap('FA Premier League', 'item', 70, 2500);
    const after = await screen();
    check('a tap on an item of the submenu chooses it', after.mode === 0 && after.top !== before);
  }
  await close();
  // Every place of the item, to its first and last pixels: what the page takes for it the game must too.
  await tap('Competitions', 'menu');
  const england = await row('England');
  await close();
  let lost = [];
  for (const dy of [0, 0.15, 0.85, 1]) {
    await tap('Competitions', 'menu', 70, 300);
    await tapAt(middle(england, dy), 70, 500);
    if (!await open(england)) {
      const { at } = await p.evaluate(() => { const v = new DataView(wasmMemory.buffer); return { at: [v.getInt32(0xb67a20, true), v.getInt32(0xb67a14, true)] }; });
      if (at[1] >= england.at[1] && at[1] <= england.at[3]) lost.push(`${dy} (${at})`);          // the finger's whole pixel may be the next row's
    }
    await close();
  }
  check('the submenu opens from any place of its item', lost.length === 0, lost.join(' '));
  await tap('Competitions', 'menu');
  await tap('England', 'item', 600);
  check('a long press on the item opens the submenu, as before', await open(england));
  await close();

  // The report's place: Player & Staff Search, Scout #3, Search, Assign Scout, Nation.
  await tap(/^Test Smoke$/, 'menu');
  await tap('Player & Staff Search', 'item', 70, 2500);
  await tap('Scout #3', 'button', 70, 1500);
  await tap('Search', 'menu');
  if (await opens('Assign Scout') && await opens('Nation')) {
    await picture('nations');
    const nation = (await screen()).rows.filter((r) => r.menu).at(-1);
    await tap('Nation');
    await tapAt(middle((await screen()).rows.find((r) => r.menu && r.text === 'France') ?? nation), 70, 1500);
    check('a tap on a nation of the third menu chooses it: the game asks to confirm', (await screen()).rows.some((r) => r.text === 'No'));
    await tap('No', 'button', 70, 2000);
  }
  await close();

  // The mouse on the same page: the original's own ways.
  await tap('Search', 'menu');
  const scout = await row('Assign Scout'), q = middle(scout);
  await p.mouse.move(q.x, q.y);
  await wait(700);
  check('a mouse that rests on the item opens the submenu', await open(scout));
  await p.mouse.click(q.x, q.y, { delay: 90 });
  await wait(500);
  check('a click of a mouse on the item closes the menu, as in the original', (await screen()).mode === 0);
  await close();

  // A player's Action (at the right edge) and the tactics' Set To Default.
  await tap('Player Search', 'button', 70, 2000);
  await tapAt(middle((await screen()).rows.find((r) => !r.menu && r.action === 2007)), 70, 2500);
  await tap('Action', 'menu');
  await opens('Compare Players');
  await picture('player');
  await close();
  await tap(/^Test Smoke$/, 'menu');
  await tap('Arsenal Squad', 'item', 70, 2500);
  await tap('Tactics', 'button', 70, 2500);
  await tap('Tactics', 'menu');
  await opens('Set To Default');
  await picture('tactics');
  await close();
  check('no page errors', errors.length === 0, errors.join('; '));
} catch (e) { check('the run went to its end', false, e.message); } finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'submenu check: all ok' : 'submenu check: FAILED');
process.exit(ok ? 0 : 1);
