// How a visit ended (visitend.js), with the real engine: a new game is made and played to its first news, the page is loaded again, and what the next visit sends has the
// game's leagues and season, read from the engine's own memory. The checks with the stand-in engine cannot tell this: the stand-in once had a view of the memory on Module
// that the real engine does not export, so both numbers were missing on the preview (26 December 2026).
//
//   NODE_PATH=$(npm root -g) node web/test/visitend-real-check.mjs <build-web folder> <game folder> [--asyncify] [--all-leagues]
//
// --asyncify: the folder is an Asyncify build. --all-leagues: a game of every league, whose memory grows past the start size (minutes).
// Needs Playwright, a browser build of the engine (web/README.md, step 4) and the game files of tools/clean_files/manifest.tsv, so it runs in no CI.
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { createStats } from '../stats.mjs';

const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), all = args.includes('--all-leagues'), asyncify = args.includes('--asyncify');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
// The clicks of a new game (memory-check.mjs STEPS, of tests/smoke/smoke_run.py), to the first news.
const LEAGUES = all ? '2500 click 947 206; 4500 click 1128 762; wait screen:0x81e8d0; 3000 click 347 380; 5000 click 1128 762' : '2500 click 1128 762';
const STEPS = `wait screen:0x823950 600000; 8200 click 835 362; 8500 click 1059 698; wait setup; 2500 click 443 236; wait leagues; ${LEAGUES}; `
  + 'wait typing 3600000; 1000 type Test; 3000 click 896 413; 4000 type Smoke; 7000 click 1128 762; wait screen:0x821900; 1000 click 1128 762; '
  + `wait screen:0x822260; ${all ? '1000 click 248 253' : '1000 click 248 217'}; wait screen:0x454900; 1000 click 1155 18; wait screen:0x822aa0; 1000 click 1128 762; `
  + 'wait screen:0x81ff10; 1000 click 1128 762; wait first-news 3600000';

const server = createApp({ gameDir: resolve(args[1] ?? ''), buildDir: resolve(args[0] ?? ''), manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv'),
  stats: createStats({ log: () => {} }), statsMode: 'optout', yearInvite: false });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } }), sent = [];
  await ctx.route('**/api/me', (r) => r.fulfill({ json: { auth: false } }));
  ctx.on('request', (r) => { if (r.url().endsWith('/api/stats/end')) sent.push(r.postDataJSON()); });
  await ctx.addInitScript(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
  const p = await ctx.newPage(), logText = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  p.on('dialog', (d) => d.accept());
  p.on('pageerror', (e) => check('no error on the page', false, e.message));
  const start = async () => {
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.Module?.FS && /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 900000 });
  };
  await p.goto(`http://127.0.0.1:${server.address().port}/`);
  await start();
  check(`the page plays the ${asyncify ? 'Asyncify' : 'JSPI'} engine`, (await logText()).includes(`(${asyncify ? 'asyncify' : 'jspi'} build`));
  await p.evaluate((all) => window.Module.FS.writeFile('/user/settings.txt', `display = widescreen\ndatabase = 3.9.68\nchanging_rules = ${all ? 'on' : 'off'}\nfaster_days = on\n`), all);
  await p.waitForTimeout(8000);                       // the user folder goes to the browser's storage
  await ctx.addInitScript((steps) => {
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (v) => {
      mod = v;
      if (Array.isArray(v?.preRun)) v.preRun.push(() => { Object.assign(v.ENV, { RECOMP_SCRIPT: steps, RECOMP_NO_BOX: '1' }); });
    } });
  }, STEPS);
  await p.reload();
  await start();
  await p.waitForFunction(() => /script reached first-news/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 3600000 });
  const mb = await p.evaluate(() => window.Module._rt_web_memory_size() / 1048576);
  if (all) check('the memory has grown past its start', mb > 896, `${mb} MB`);
  sent.length = 0;
  await p.reload();
  for (let i = 0; i < 300 && !sent.length; i++) await p.waitForTimeout(200);
  const [end] = sent;
  check('the next visit says how this one ended, once', sent.length === 1 && end.how === 'closed', JSON.stringify(sent));
  check('with the season of the game', end?.season === 2001, String(end?.season));
  check(`with the number of its leagues, ${all ? 'every one' : 'England alone'}`, all ? end?.leagues >= 20 : end?.leagues === 1, String(end?.leagues));
  check('with its data set, made in this browser, and the memory of its files', end?.set === '3.9.68' && end?.work > 0, `${end?.set}, ${end?.work} MB`);
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'visit end, real engine: all ok' : 'visit end, real engine: FAILED');
process.exit(ok ? 0 : 1);
