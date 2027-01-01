// Saved teams with the real engine, on a phone (real touches) and on a computer (the mouse) (src/recomp_rt/win/saved_teams.c): a new
// game, the squad, Assistant > Pick best team, Save this team, the name typed, the team in the drop-down, chosen again, Undo team,
// Saved teams...; then a team with an injured player: the box that says who is missing, Change, and Use this team.
// In <picture folder>: every step on both sizes (phone-*.png, computer-*.png; the boxes: *-list, *-missing, *-change).
//
//   NODE_PATH=$(npm root -g) node web/test/savedteams-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify] [--phone | --computer]
//
// --asyncify: the engine in <build-web>-asyncify. By hand (it needs the game files and an engine build).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), asyncify = args.includes('--asyncify');
const [build, game, shots] = args.filter((a) => !a.startsWith('--')).map((a) => resolve(a));
if (!build || !game) { console.error('usage: savedteams-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify]'); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
let ok = true;
const report = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, asyncifyDir: `${build}-asyncify`, log: () => {}, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
// A new game to its first news (tests/smoke/smoke_run.py STEPS, widescreen positions).
const STEPS = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '2500 click 443 236', 'wait leagues', '2500 click 1128 762', 'wait typing 600000', '1000 type Test',
  '3000 click 896 413', '4000 type Smoke', '7000 click 1128 762', 'wait screen:0x821900', '1000 click 1128 762', 'wait screen:0x822260', '1000 click 248 217', 'wait screen:0x454900', '1000 click 1155 18',
  'wait screen:0x822aa0', '1000 click 1128 762', 'wait screen:0x81ff10', '1000 click 1128 762', 'wait first-news 600000'];

const SIZES = { phone: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, computer: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } };
const only = Object.keys(SIZES).filter((n) => args.includes(`--${n}`));
const browser = await chromium.launch();
async function run(size) {
  const phone = size === 'phone', check = (what, cond, detail) => report(`${size}: ${what}`, cond, detail);
  const ctx = await browser.newContext(SIZES[size]);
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
  const picture = async (name) => { if (shots) await p.locator('#canvas').screenshot({ path: join(shots, `${asyncify ? 'asyncify-' : ''}${size}-${name}.png`) }); };
  const place = (x, y) => ({ x: box.x + (x / 1280) * box.width, y: box.y + (y / 800) * box.height });
  // kind: 'item' of an open menu, 'menu' a button of the screen that opens one, 'button' any other.
  const row = async (text, kind = 'item') => { let r; for (let k = 0; k < 40 && !r; k++) { if (k) await wait(250); r = (await screen()).rows.find((a) => (a.menu ? 'item' : a.popup >= 0 ? 'menu' : 'button') === kind && (text instanceof RegExp ? text.test(a.text) : a.text === text)); } if (!r) { await picture('stopped'); throw new Error(`no "${text}" on the screen`); } box = await p.locator('#canvas').boundingBox(); return r; };
  const middle = (r, dy = 0.5) => place((r.at[0] + r.at[2]) / 2, r.at[1] + (r.at[3] - r.at[1]) * dy);
  const tapAt = async (q, ms = 70, then = 700) => {
    if (!phone) { await p.mouse.move(q.x, q.y); await wait(150); await p.mouse.down(); await wait(ms); await p.mouse.up(); await wait(then); return; }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [q] });
    await wait(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await wait(then);
  };
  const tap = async (text, kind, ms, then) => tapAt(middle(await row(text, kind)), ms, then);

  const has = async (text) => (await screen()).rows.some((r) => r.menu && r.text === text);
  await picture('0-news');
  await tap(/^Test Smoke$/, 'menu');
  await tap('Arsenal Squad', 'item', 70, 2500);
  await tap('Assistant', 'menu');
  await tap('Pick best team', 'item', 70, 1500);
  await tap('Assistant', 'menu');
  check('the drop-down offers Save this team', await has('Save this team...'));
  check('... and no Undo or list while there is nothing', !await has('Undo team') && !await has('Saved teams...'));
  await picture('1-menu');
  await tap('Save this team...', 'item', 70, 1500);
  await picture('2-box');
  const type = async (name) => {
    const chip = p.locator('#type-chip'), there = phone && await chip.isVisible().catch(() => false);
    if (phone) check('the page offers its keyboard for the name', there);
    if (there) await chip.tap();
    await wait(400);
    await p.keyboard.type(name, { delay: 90 });
    await wait(800);
  };
  await type('Gunners');
  if (shots) await p.screenshot({ path: join(shots, `${asyncify ? 'asyncify-' : ''}${size}-page-typing.png`) });
  await picture('3-typed');
  await tap('Save', 'button', 70, 1500);
  await picture('4-saved');
  await tap('Assistant', 'menu');
  check('the typed name stands in the drop-down', await has('Gunners'));
  await picture('5-menu');
  await tap('Gunners', 'item', 70, 1500);
  // A new game without a match in the next 30 days: Pick best team takes a player who is out on loan too, and the team's box says so.
  if ((await screen()).rows.some((r) => r.text === 'Use this team')) await tap('Use this team', 'button', 70, 1500);
  await tap('Assistant', 'menu');
  check('a chosen team can be undone', await has('Undo team'));
  await tap('Saved teams...', 'item', 70, 1500);
  await picture('6-list');
  await tap('Close', 'button', 70, 1000);

  // An injured player in the place of a fit one, by hand: his position's box is left of the sign Inj.
  await tap('Assistant', 'menu');
  await tap('Pick best team', 'item', 70, 1500);
  const list = (await screen()).rows.filter((r) => !r.menu && r.at[1] > 340), out = list.find((r) => r.text === 'DC'), inj = list.find((r) => r.text === 'Inj');
  if (!out || !inj) { await picture('stopped'); throw new Error('no DC or no injured player in the squad list'); }
  await tapAt(middle(out), 70, 1200);
  const sign = (await screen()).rows.find((r) => !r.menu && r.text === 'Inj'), at = middle(sign);
  await tapAt({ x: at.x - 1.5 * (sign.at[2] - sign.at[0]) * box.width / 1280, y: at.y }, 70, 1200);
  await picture('7-injured');
  await tap('Assistant', 'menu');
  await tap('Save this team...', 'item', 70, 1500);
  await type('Cup');
  await tap('Save', 'button', 70, 1500);
  await tap('Assistant', 'menu');
  await tap('Cup', 'item', 70, 1500);
  await picture('8-missing');
  const shown = async (text) => (await screen()).rows.some((r) => r.text === text);
  check('somebody is missing: the box asks', await shown('Use this team') && await shown('Change'));
  await tap('Change', 'button', 70, 1500);
  await picture('9-change');
  const other = (await screen()).rows.filter((r) => !r.menu && r.at[1] > 190 && !/^(Back|More)/.test(r.text) && r.text && r.at[3] < 660 && r.at[0] > 180)[0];
  await tapAt(middle(other), 70, 1500);
  await picture('10-chosen');
  await tap('Use this team', 'button', 70, 2000);
  await picture('11-used');
  await tap('Assistant', 'menu');
  check('the team is used, with the manager\'s own man', await has('Undo team'));
  check('no page errors', errors.length === 0, errors.join('; '));
  await ctx.close();
}
try {
  for (const size of only.length ? only : Object.keys(SIZES)) await run(size).catch((e) => report(`${size}: the run went to its end`, false, e.message));
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'saved teams check: all ok' : 'saved teams check: FAILED');
process.exit(ok ? 0 : 1);
