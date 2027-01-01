// Squad selection presets with the real engine, on a phone (real touches) and on a computer (the mouse)
// (src/recomp_rt/win/squad_presets.c): a new game, the squad, Assistant > Pick best team, Save, the name typed, a change, a second
// preset, the first chosen again, Undo, Rename, Delete; then a preset with an injured player: the box that says who plays for him.
// In <picture folder>, on both sizes (phone-*.png, computer-*.png): list-empty, save-live, save-box, save-grey, list, changed,
// rename, delete, missing, replaced.
//
//   NODE_PATH=$(npm root -g) node web/test/squadpresets-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify] [--phone | --computer]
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
if (!build || !game) { console.error('usage: squadpresets-check.mjs <build-web folder> <game folder> [picture folder] [--asyncify]'); process.exit(2); }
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
      if ((u(w + 0xc) & 2) && u(w + 0x18)) rows.push({ text: text.trim().replace(/\s+/g, ' '), area, menu: menus.has(area), live: u(w + 8) !== 0, popup: s(w + 0x7c), action: u(w + 8), at: [0x10, 0x14, 0x18, 0x1c].map((o) => u(w + o)) });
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

  const LABEL = 'Squad selection presets', rowsNow = async () => (await screen()).rows;
  // The label of the drop-down left of Save, and Save itself: live or grey.
  const now = async () => {
    const rows = (await rowsNow()).filter((r) => !r.menu), save = rows.find((r) => r.text === 'Save'), sort = rows.find((r) => r.text === 'Sort By');
    const at = save && sort && rows.find((r) => r.at[1] === save.at[1] && r.at[0] > sort.at[0] && r.at[2] <= save.at[0] + 2);
    return `${at?.text}, ${save?.live ? 'live' : 'grey'}`;
  };
  const is = async (what, want) => { let got; for (let k = 0; k < 12 && got !== want; k++) { if (k) await wait(250); got = await now(); } check(what, got === want, got === want ? '' : got); };
  const list = async () => (await rowsNow()).filter((r) => r.menu).map((r) => r.text);
  const open = (label) => tap(new RegExp(`^${label}( \\*)?$`), 'menu');
  const type = async (name, before = 0) => {
    const chip = p.locator('#type-chip'), there = phone && await chip.isVisible().catch(() => false);
    if (phone) check(`the page offers its keyboard for the name ${name}`, there);
    if (there) await chip.tap();
    await wait(400);
    for (let k = 0; k < before; k++) { await p.keyboard.press('Backspace'); await wait(60); }
    await p.keyboard.type(name, { delay: 90 });
    await wait(800);
  };
  // A player's place left of his name: a click takes him out of it, or puts him into the first free one.
  const drop = async (position) => { const r = (await rowsNow()).filter((a) => !a.menu && a.at[1] > 340).find((a) => a.text === position); if (!r) throw new Error(`nobody at ${position}`); await tapAt(middle(r), 70, 1200); };
  const pickBest = async () => { await tap('Assistant', 'menu'); await tap('Pick best team', 'item', 70, 1500); };
  const ready = async () => { if ((await rowsNow()).some((r) => r.text === 'Ok')) await tap('Ok', 'button', 70, 1200); };

  await tap(/^Test Smoke$/, 'menu');
  await tap('Arsenal Squad', 'item', 70, 2500);
  await is('no preset and nobody picked', `${LABEL}, grey`);
  await pickBest();
  await is('a selection that is no preset: Save is live', `${LABEL}, live`);
  await picture('save-live');
  await open(LABEL);
  check('the list of no presets is Save... alone', (await list()).join() === 'Save...', (await list()).join());
  await picture('list-empty');
  await tap('Save...', 'item', 70, 1500);
  check('the box', (await rowsNow()).some((r) => r.text === 'Cancel'));
  await type('Big matches');
  await picture('save-box');
  if (shots) await p.screenshot({ path: join(shots, `${asyncify ? 'asyncify-' : ''}${size}-page-typing.png`) });
  await tap('Save', 'button', 70, 1500);
  await is('the typed name is the label, and Save is grey', 'Big matches, grey');
  await picture('save-grey');
  await drop('DC');
  await is('a change: the mark, and Save is live', 'Big matches *, live');
  await picture('changed');
  await tap('Save', 'button', 70, 1500);
  await type('Ten men', 11);
  await tap('Save', 'button', 70, 1500);
  await is('another name makes a new one', 'Ten men, grey');
  await open('Ten men');
  check('the list: the presets, the line, Save..., Rename..., Delete', (await list()).join() === 'Big matches,Ten men,Save...,Rename...,Delete', (await list()).join());
  await picture('list');
  await tap('Big matches', 'item', 70, 1500);
  await ready();
  check('the preset is in place', /^Big matches/.test(await now()), await now());
  await open('Big matches');
  await tap('Undo', 'item', 70, 1500);
  await is('Undo: the selection from before', 'Ten men, grey');
  await open('Ten men');
  await tap('Rename...', 'item', 70, 1500);
  await picture('rename');
  await type('Ten', 7);
  await tap('Save', 'button', 70, 1500);
  await is('renamed', 'Ten, grey');
  await open('Ten');
  await tap('Delete', 'item', 70, 1500);
  await picture('delete');
  await tap('Yes', 'button', 70, 1500);
  await is('deleted: no preset is in use', `${LABEL}, live`);

  // Two injured players in the places of fit ones: a player's place is left of the sign Inj. The last two of the list, as one with a
  // light injury (the amber sign) can play.
  await pickBest();
  await drop('DC');
  await drop('ML');
  const signs = (await rowsNow()).filter((r) => !r.menu && r.text === 'Inj');
  if (signs.length < 2) { await picture('stopped'); throw new Error('no two injured players in the squad list'); }
  for (const sign of signs.slice(-2)) {
    const at = middle(sign);
    await tapAt({ x: at.x - 1.5 * (sign.at[2] - sign.at[0]) * box.width / 1280, y: at.y }, 70, 1200);
  }
  await tap('Save', 'button', 70, 1500);
  await type('Cup');
  await tap('Save', 'button', 70, 1500);
  await is('saved with two injured players', 'Cup, grey');
  await open('Cup');
  await tap('Cup', 'item', 70, 1500);
  const said = (await p.evaluate(() => document.getElementById('log')?.textContent ?? '')).match(/preset misses \d+: [^\n]*/g) ?? [];
  check('somebody is missing: the box says who, and who plays', said.some((l) => /: Injured, in \d+/.test(l)) && (await rowsNow()).some((r) => r.text === 'Ok'), said.join(' | '));
  await picture('missing');
  await tap('Ok', 'button', 70, 1500);
  await is('another player stands in: Save is live', 'Cup *, live');
  await picture('replaced');
  check('no page errors', errors.length === 0, errors.join('; '));
  await ctx.close();
}
try {
  for (const size of only.length ? only : Object.keys(SIZES)) await run(size).catch((e) => report(`${size}: the run went to its end`, false, e.message));
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'squad presets check: all ok' : 'squad presets check: FAILED');
process.exit(ok ? 0 : 1);
