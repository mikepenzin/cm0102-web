// The attribute colours of the game with the real engine (gamecolours.js, columns.c rt_web_attribute_scheme): a
// player who chose Red for the best once keeps it at every start, with no touch of the choice. The page gives its
// choice in onRuntimeInitialized, before main() reads settings.txt (win_read_settings, display.c); the runtime keeps
// a value the page gave over that read (options.c options_set_running), so the game paints red from the first screen.
// Checked twice: the first start, and a reload of the page.
//
//   NODE_PATH=$(npm root -g) node web/test/colours-check.mjs <build-web folder> <game folder>
//   NODE_PATH=$(npm root -g) node web/test/colours-check.mjs https://cm0102.app     (the live site, as it is now)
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
const live = /^https?:\/\//.test(process.argv[2] ?? '') ? process.argv[2].replace(/\/+$/, '') : null;
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? '');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const server = live ? null : createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
if (server) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = live ?? `http://127.0.0.1:${server.address().port}`;
// A Club Legend (the choice is in early access, features.js 'game-colours').
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: { 'game-colours': '2099-01-01' } },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (live) await ctx.route('**/api/stats/**', (r) => r.fulfill({ status: 204, body: '' }));   // a check is no visit
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  // Red for the best, chosen once (as the choice in Settings or Squad Hub keeps it), before the game starts.
  await p.evaluate(() => { localStorage.setItem('cm0102-attribute-colours', 'red'); localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'no'); });
  // The scheme the running game uses, once main() has read settings.txt: the rules table is read right after it
  // (main.c: win_read_settings, then season_rules_init, which prints "recomp: rules table").
  const scheme = async () => {
    await p.waitForFunction(() => /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 });
    return p.evaluate(() => (window.Module._rt_web_attribute_scheme_now() === 1 ? 'red' : 'green'));
  };
  const startGame = async () => {
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  };
  await p.reload();
  await startGame();
  check('the first start: the game paints red, after it read settings.txt', await scheme() === 'red');
  check('Settings shows Red for the best', await p.$eval('#help-colours-pick', (s) => s.value) === 'red');
  // A reload of the page, the choice untouched.
  await p.reload();
  await startGame();
  check('after a reload, untouched: still red', await scheme() === 'red');
  check('Settings still shows Red for the best', await p.$eval('#help-colours-pick', (s) => s.value) === 'red');
  check('the game was told red at each start', ((await p.textContent('#log')).match(/attribute colours: red/g) ?? []).length >= 1);
  check('no page errors', errors.length === 0, errors.join('; '));
} finally {
  await browser.close();
  server?.close();
}
console.log(ok ? 'colours check: all ok' : 'colours check: FAILED');
process.exit(ok ? 0 : 1);
