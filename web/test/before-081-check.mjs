// The browser keeps what players had before Bosman Edition 0.8.1 (the owner's ruling of 7 December 2026: "keep the
// same behaviour as before 0.8.1, as close as possible"), with the real engine through the page:
// - star_players is off by default in the browser (0.8.1 made it on): no stars unless a player turns them on;
// - the game's Options box has the Transfers tab again (tab 6 in the browser, options_screen.c), whose row is
//   board_allows_any_fee, for a Club Legend (the option open).
//
//   NODE_PATH=$(npm root -g) node web/test/before-081-check.mjs <build-web folder> <game folder>
//
// Needs Playwright, a browser build of the engine (web/README.md, step 4) and the game files of
// tools/clean_files/manifest.tsv.
import { createRequire } from 'node:module';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? '');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const me = { auth: true, user: { email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
// The runtime's test script (user32.c), widescreen positions: the intro, the settings screen of a first start, then
// Setup Game's Bosman Edition Options and the box's fourth tab (Transfers in the browser: x 480..575 of 800).
const SCRIPT = 'wait screen:0x823950 600000; 8200 click 835 362; 8500 click 1059 698; wait setup; 1500 click 443 566; '
  + '3500 click 843 206; 4500 move 640 746';

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.addInitScript((s) => {
    localStorage.setItem('cm0102-tour-seen', '1');
    localStorage.setItem('cm0102-stats', 'no');
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { m.ENV.RECOMP_SCRIPT = s; m.ENV.RECOMP_NO_BOX = '1'; });
    } });
  }, SCRIPT);
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  const log = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  await p.waitForFunction(() => /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 });
  const star = await p.evaluate(() => {
    const line = String(window.Module.ccall('rt_web_options', 'string', [], [])).split('\n').find((l) => l.startsWith('star_players='));
    return line ? line.slice(line.indexOf('=') + 1) : null;
  });
  check('star_players is off by default in the browser', star === 'off', `engine says ${star}`);
  await p.waitForFunction(() => /options box built, tab [2-9]/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 300000 }).catch(() => {});
  const built = (await log()).match(/options box built, tab (\d+)/g) ?? [];
  check('the box\'s fourth tab is Transfers (tab 6)', built.includes('options box built, tab 6'), built.join(', '));
  check('board_allows_any_fee is not left out for a Club Legend', !/board_allows_any_fee left out/.test(await log()));
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'before-0.8.1 check: all ok' : 'before-0.8.1 check: FAILED');
process.exit(ok ? 0 : 1);
