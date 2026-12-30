// The memory breadcrumb with the real engine (breadcrumb.js, lastvisit.js crumb): while the game runs, the visit
// mark in localStorage holds the engine's memory, the guest heap's top and the size of the save loaded; a tab that
// the system closes (iOS: no pagehide) leaves it, and the next visit's sudden-stop report carries it. Numbers and the
// phase only.
//
//   NODE_PATH=$(npm root -g) node web/test/breadcrumb-check.mjs <build-web folder> <game folder> <a saved game (.sav)>
//
// Needs Playwright, a browser build of the engine (web/README.md, step 4), the game files of
// tools/clean_files/manifest.tsv and a saved game (tests/fixtures: start.sav).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { createStats } from '../stats.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? ''), save = resolve(process.argv[4] ?? '');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv'),
  stats: createStats({ log: () => {} }), statsMode: 'optout' });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const me = { auth: true, user: { email: 'member@example.com', cloud: false, level: 'member' }, early: { hidden: [], legend: false, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };
// The runtime's test script (user32.c), widescreen: the intro, the settings screen of a first start, Load Game, the
// first save, Ok, then the game waits on its news.
const LOAD = 'wait screen:0x823950 600000; 8200 click 835 362; 8500 click 1059 698; wait setup; 1000 click 443 322; '
  + 'wait screen:0x58f7c0; 1000 click 712 342; 2000 click 1128 764; wait first-news';
const MB = 1048576;

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  const reports = [];
  await ctx.route('**/api/report', (r) => { try { reports.push(JSON.parse(r.request().postData() ?? '{}')); } catch { /* not JSON */ } return r.fulfill({ status: 204, body: '' }); });
  const start = async (p) => {
    // What's new shows before the start box; the signed-in member's mark is per account, so close it as a player does.
    await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open]', { timeout: 600000 });
    if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  };
  let p = await ctx.newPage();
  await p.goto(BASE);
  await p.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'on'); });
  await p.reload();
  await start(p);
  await p.waitForFunction(() => window.Module?.FS && /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 });
  console.log('… the engine runs: the save goes into the user folder');
  await p.evaluate((b) => window.Module.FS.writeFile('/user/Breadcrumb.sav', new Uint8Array(b)), [...readFileSync(save)]);
  await new Promise((r) => setTimeout(r, 8000));                  // the vault takes the save
  await ctx.addInitScript((s) => {
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { m.ENV.RECOMP_SCRIPT = s; m.ENV.RECOMP_NO_BOX = '1'; });
    } });
  }, LOAD);
  await p.reload();
  await start(p);
  console.log('… the game loads the save');
  await p.waitForFunction(() => /script reached first-news/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 900000 });
  await new Promise((r) => setTimeout(r, 12000));                 // two breadcrumbs at least (every 5 s)
  const mark = await p.evaluate(() => JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null'));
  const c = mark?.crumb ?? {};
  check('the breadcrumb is in the visit mark while the game runs', Boolean(mark?.crumb), JSON.stringify(c));
  check('it has the engine memory and the guest heap top', c.wasm >= 64 * MB && c.heapTop > 0 && c.heapTop <= c.wasm, `${c.wasm} and ${c.heapTop}`);
  check('it has the engine\'s own heap, below its room', c.hostTop > 0 && c.hostRoom > 0 && c.hostTop < c.hostRoom, `${c.hostTop} of ${c.hostRoom}`);
  check('it has the size of the save loaded', c.loaded === readFileSync(save).length, `${c.loaded}`);
  check('its phase is in game', c.phase === 'in game', c.phase);
  check('Chromium tells the JavaScript heap', c.jsUsed > 0 && c.jsLimit > 0, `${c.jsUsed} of ${c.jsLimit}`);
  check('it holds only numbers and the phase', Object.entries(c).every(([k, v]) => (k === 'phase' ? typeof v === 'string' : typeof v === 'number'))
    && !/sav|@|\//.test(JSON.stringify(c)), JSON.stringify(c));
  // The system closes the tab: no pagehide, so the mark stays in the storage. A crashed renderer takes Playwright's
  // context with it, so the next visit gets the mark as the storage kept it, before the page's code runs.
  console.log('… the tab is closed by the system');
  const kept = JSON.stringify(mark);
  await p.close();
  await ctx.addInitScript((m) => { if (!sessionStorage.getItem('crumb-check')) { sessionStorage.setItem('crumb-check', '1'); localStorage.setItem('cm0102-visit', m); } }, kept);
  p = await ctx.newPage();
  check('the breadcrumb outlives the tab', await p.goto(`${BASE}/robots.txt`).then(() => p.evaluate(() => Boolean(JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.crumb))).catch(() => false));
  // The next visit: its report of the sudden stop carries the breadcrumb.
  await p.goto(BASE);
  await p.waitForFunction(() => /page: memory at the last breadcrumb/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 120000 }).catch(() => {});
  const line = (await p.evaluate(() => document.getElementById('log')?.textContent ?? '')).match(/page: memory at the last breadcrumb[^\n]*?MB(?:, [^,\n]*? MB)*/)?.[0] ?? '';
  check('the next visit logs the memory at the last breadcrumb', /\(in game, \d+ s before this visit\): engine memory [\d.]+ MB, guest heap high-water [\d.]+ MB/.test(line), line);
  await new Promise((r) => setTimeout(r, 3000));
  const sent = reports.find((r) => /sudden stop/.test(r.message ?? ''));
  check('the sudden-stop report carries it', Boolean(sent?.log?.some((l) => /^page: memory at the last breadcrumb \(in game/.test(l))), sent ? sent.message : 'no report');
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'breadcrumb check: all ok' : 'breadcrumb check: FAILED');
process.exit(ok ? 0 : 1);
