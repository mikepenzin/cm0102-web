// The game ends after refusing a save (endtext.js): the page says the save cannot be loaded and what to do, not
// "an error of its own, send to the developer". Another error box before the end keeps that message.
// On the Asyncify engine (Firefox, and every browser without JSPI) a stop must be told as a stop, and Exit Game as the end.
// BROWSER=firefox or webkit where Playwright has them (CI: vault-browsers.yml).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/end-check.mjs
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { [process.env.BROWSER || 'chromium']: browserType } = require('playwright');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite();
const browser = await browserType.launch();
const REFUSED = ['recomp: the save /user/_outside/temp_save_file.sav has no season part and lacks 24 key competition names',
  'cm0102_recomp: the save C:\\\\temp_save_file.sav has renamed competitions but no season part, so the game does not load it.',
  'recomp: season box: Load Game: This save is incomplete. Load an earlier save.',
  'recomp: message box from 0x81c668: Error: v3.9.68 Setup..cpp 1044'];
// A plain save of a database too different from this game's (season.c load_game, key_comps_check 2).
const MODIFIED = ["recomp: the save /user/Career.sav has no season part and its database lacks 127 key ids (after 186 key competition names went to records of the same id): a database too different from this game's",
  "cm0102_recomp: the save C:\\\\Career.sav has a database too different from this game's, so the game does not load it.",
  "recomp: season box: Load Game: This save's database is too different from this game's to load it.",
  'recomp: message box from 0x81c668: Error: v3.9.68 Setup..cpp 1044'];
try {
  for (const [name, lines, want, not, refused] of [
    ['a refused save', REFUSED, /The save did not load.*temp_save_file\.sav cannot be loaded\. This save is incomplete: the game stopped while it was being written\..*Press Start again/s, /error of its own/, true],
    ['a save of a database too different', MODIFIED, /The save did not load.*Career\.sav cannot be loaded\. Its database is too different from this game's: load it in the program it was made with\./s, /error of its own|incomplete/, true],
    ['another error', ['recomp: message box from 0x5a1234: Error: v3.9.68 Match.cpp 99'], /error of its own: "v3\.9\.68 Match\.cpp 99"/, /did not load/, false],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const p = await ctx.newPage();
    const reports = [];
    p.on('request', (r) => { if (r.url().endsWith('/api/report') && r.method() === 'POST') reports.push(r.postData()); });
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fakeEnd, null, { timeout: 30000 });
    await p.evaluate((l) => window.__fakeEnd(l, -1), lines);
    await p.waitForSelector('#fail-again', { timeout: 10000 }).catch(() => {});
    const text = (await p.textContent('#overlay')).replace(/\s+/g, ' ');
    check(`${name}: the page says so`, want.test(text) && !not.test(text), text.slice(0, 300));
    await p.waitForTimeout(800);
    check(refused ? `${name}: no error report sent, no Send to the developer, Start again there` : `${name}: the error report goes, Send to the developer there`,
      refused ? reports.filter((r) => /did not load|Setup/.test(r ?? '')).length === 0 && await p.locator('#fail-report').count() === 0 && await p.locator('#fail-again').count() === 1
        : reports.length > 0 && await p.locator('#fail-report').count() === 1, `${reports.length} reports`);
    await ctx.close();
  }
  // The Asyncify engine: a stop inside the running game reaches the page after an onExit(0) that Emscripten makes itself.
  // Every player on that engine saw "The game ended", with no Send to the developer, and no report went (F153's stop,
  // 24 December 2026). Exit Game, the same onExit(0) with no error behind it, still says the end.
  for (const [name, end, stop, said] of [
    ['a stop', () => window.__fakeTrap(new WebAssembly.RuntimeError('memory access out of bounds')), true, /The game stopped.*RuntimeError: memory access out of bounds/],
    ['a stop with no error', () => window.__fakeTrap(undefined), true, /The game stopped.*ended without an error message/],
    ['a browser with no canvas for the picture', () => window.__fakeTrap(Object.assign(new Error('no canvas'), { noPicture: true })), true, /The game stopped.*nothing to draw its picture on.*Your saves are not touched/],
    ['an abort', () => window.__fakeAbort('no more room'), true, /The game stopped.*no more room/],
    ['Exit Game', () => window.__fakeExit(), false, /The game ended/],
    ['a stop after the page let the engine go', () => { window.dispatchEvent(new Event('pagehide')); window.__fakeTrap(new TypeError('gone')); }, false, null],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    await ctx.addInitScript(() => { window.__asyncify = true; });
    const p = await ctx.newPage();
    const reports = [];
    p.on('request', (r) => { if (r.url().endsWith('/api/report') && r.method() === 'POST') reports.push(r.postData() ?? ''); });
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fakeTrap, null, { timeout: 30000 });
    await p.evaluate(end);
    await p.waitForTimeout(2500);                          // past the store that ends with "The game ended"
    const text = (await p.textContent('#overlay')).replace(/\s+/g, ' ');
    const told = reports.filter((r) => /The game stopped/.test(r)).length;
    if (said) check(`Asyncify: ${name}: the page says so`, said.test(text) && /The game (stopped|ended)/.exec(text)[1] === (stop ? 'stopped' : 'ended'), text.slice(0, 200));
    check(`Asyncify: ${name}: ${stop ? 'one report goes, Send to the developer there' : 'no report goes'}`,
      told === (stop ? 1 : 0) && await p.locator('#fail-report').count() === (stop ? 1 : 0), `${told} reports`);
    await ctx.close();
  }
  // A canvas whose WebGL failed gives no 2D context: the picture goes on a second canvas, at the first one's place, which
  // follows the pinch and lets every touch through to the first (drawing.js; an iPhone, 30 December 2026).
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } });
    const p = await ctx.newPage();
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    const got = await p.evaluate(async () => {
      const first = document.getElementById('canvas');
      // A canvas with a bitmap context is as closed to 2D as one with WebGL, and every browser here can make it.
      first.getContext('bitmaprenderer');
      const c = first.getContext('2d'), image = c?.createImageData(344, 215);
      if (!c) return null;
      image.data.fill(255);
      c.putImageData(image, 0, 0);
      first.style.setProperty('--zs', '2');
      first.classList.add('pinching');
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 50)));
      const over = document.getElementById('canvas-2d'), at = (e) => Object.values(e.getBoundingClientRect().toJSON()).join();
      return { same: at(over) === at(first), size: `${over.width}x${over.height}`, lit: c.getImageData(5, 5, 1, 1).data[0], through: getComputedStyle(over).pointerEvents, next: first.nextElementSibling === over };
    });
    check('a canvas closed to 2D: a second one is drawn on, over it, follows the zoom and takes no touch',
      got?.same && got.size === '344x215' && got.lit === 255 && got.through === 'none' && got.next, JSON.stringify(got));
    await ctx.close();
  }
  // A filter on the way (HTTP 403, 28 December 2026): not for Cpuinf32.dll, which the game never loads; for a file it needs
  // the page says what may have stopped it.
  for (const [path, stops] of [['Data/Cpuinf32.dll', false], ['Data/filtered.dat', true]]) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });   // the worker's own requests pass ctx.route in Firefox and WebKit
    await ctx.route('**/files.json', async (r) => {
      const res = await r.fetch(), info = await res.json();
      info.files.push({ ...info.files[0], path, size: 100 });
      await r.fulfill({ response: res, json: info });
    });
    await ctx.route((u) => decodeURIComponent(u.pathname).endsWith(path), (r) => r.fulfill({ status: 403, body: 'blocked' }));
    const p = await ctx.newPage();
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fake || document.getElementById('fail-again'), null, { timeout: 30000 }).catch(() => {});
    const text = ((await p.textContent('#overlay')) ?? '').replace(/\s+/g, ' '), ran = await p.evaluate(() => Boolean(window.__fake));
    check(`${path} refused with 403: ${stops ? 'the page says what may have stopped it' : 'the game starts without it'}`,
      stops ? /HTTP 403\. The connection may have dropped, or an antivirus program/.test(text) && !ran : ran, text.slice(0, 200));
    await ctx.close();
  }
  // A guest who allowed the statistics (the vault's names, 8 December 2026): the automatic report of an error carries no
  // name of a save or a data set (privacy.html: "Without an account, no saved game and no name of one is sent"), only
  // counts and sizes; the report the player sends from the error box keeps the log as it is (they see and choose it).
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const p = await ctx.newPage();
    const auto = [], sent = [];
    p.on('request', (r) => {
      if (r.method() !== 'POST') return;
      if (r.url().endsWith('/api/report')) auto.push(r.postData() ?? '');
      if (r.url().endsWith('/api/report/send')) sent.push(r.postData() ?? '');
    });
    await p.goto(site.BASE);
    await p.evaluate(() => { localStorage.setItem('cm0102-stats', 'on'); });
    await p.reload();
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fakeEnd, null, { timeout: 30000 });
    await p.evaluate(() => {
      const FS = window.Module.FS;
      FS.mkdirTree('/user/Databases/My squads');
      FS.writeFile('/user/Leeds United 2003.sav', new Uint8Array(10));
      FS.writeFile('/user/Databases/My squads/staff.dat', new Uint8Array(10));
    });
    await p.evaluate(() => window.__fakeEnd(['page: the vault: Leeds United 2003.sav (77 MB)', 'page: the vault: Databases/My squads: 20 files (20 MB)',
      'page: play Leeds United 2003.sav: the game opens it from its start screen', 'page: data set My squads came from the cloud',
      'recomp: load /user/Gone Away.sav', 'page: season review of /user/backups/Old Times.sav: no',
      'recomp: message box from 0x5a1234: Error: v3.9.68 Match.cpp 99'], -1));
    await p.waitForSelector('#fail-report', { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    const body = auto.join('\n');
    check('a guest\'s automatic report goes, with the browser id', auto.length > 0 && /"anon":"[0-9a-f-]{36}"/.test(body), body.slice(0, 200));
    check('it names no save and no data set', !/Leeds|My squads|Gone Away|Old Times|\.sav/.test(body), body.slice(0, 600));
    check('it keeps the counts and sizes', /77 MB/.test(body) && /20 files \(20 MB\)/.test(body), body.slice(0, 600));
    await p.click('#fail-report');
    await p.waitForSelector('#report-send', { timeout: 10000 });
    await p.click('#report-send');
    await p.waitForFunction(() => /sent|Sent/.test(document.getElementById('report-state')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {});
    check('the report the player sends keeps the names', sent.some((b) => /Leeds United 2003\.sav/.test(b) && /My squads/.test(b)), sent.join(' | ').slice(0, 300));
    await ctx.close();
  }
  // A start with the game files here looks for them by their addresses: in WebKit (every iPhone and iPad) the cache's match loads a
  // file whole, and two looks a start were 2 x 468 MB in the tab's first seconds (docs/research/2026-12-30-ipad-start.md).
  {
    // A profile on the disk: Playwright's WebKit keeps nothing of the cache in a context without one.
    const profile = mkdtempSync(join(tmpdir(), 'cm-end-'));
    const ctx = await browserType.launchPersistentContext(profile, { viewport: { width: 1200, height: 800 }, serviceWorkers: 'block' });
    await ctx.route('**/files.json', async (r) => {
      const res = await r.fetch(), info = await res.json();
      info.files.push({ ...info.files[0], path: 'Data/large.dat', size: 200000 });
      for (const e of Object.values(info.engines ?? {})) e.suspend = 'asyncify';     // an engine that reads the large files from the cache, as the real ones
      info.asyncifyReads = 'all';
      await r.fulfill({ response: res, json: info });
    });
    let asked = 0;
    await ctx.route((u) => u.pathname.endsWith('/large.dat'), (r) => { asked++; return r.fulfill({ status: 200, body: Buffer.alloc(200000, 1) }); });
    await ctx.addInitScript(() => {
      window.__matched = 0;
      const real = Cache.prototype.match;
      Cache.prototype.match = function (q, ...a) { if (String(q?.url ?? q).includes('large.dat') && !/files in/.test(document.getElementById('log')?.textContent)) window.__matched++;
        if (String(q?.url ?? q).includes('large.dat') && localStorage.getItem('no-large')) return Promise.resolve(undefined);
        return real.call(this, q, ...a); };
    });
    const p = await ctx.newPage();
    const started = async () => {
      await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
      if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
      await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
      return p.evaluate(() => ({ matched: window.__matched, log: document.getElementById('log').textContent }));
    };
    await p.goto(site.BASE);
    await started();
    await p.reload();
    const { matched, log } = await started();
    check('a start with the game files here loads no large one to see that it is here', matched === 0 && /files in [\d.]+ s: .* from this browser, 0\.0 MB downloaded/.test(log), `${matched} times; ${/page: \d+ files in.*/.exec(log)?.[0]}`);
    // What the list of addresses cannot tell: a copy that the cache lists and does not give, one cut short, and one of an earlier
    // release alone. Each is downloaded again, whole, and the game starts.
    for (const [what, spoil] of [
      ['listed, but not given', () => localStorage.setItem('no-large', '1')],
      ['cut short', async () => { for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) if (r.url.includes('large.dat')) await c.put(r, new Response(new Uint8Array(500))); } }],
      ['only of an earlier release', async () => { for (const n of await caches.keys()) { const c = await caches.open(n); for (const r of await c.keys()) if (r.url.includes('large.dat')) { await c.put(r.url.replace(/v=[^&]*/, 'v=older'), await c.match(r)); await c.delete(r); } } }],
    ]) {
      await p.evaluate(spoil);
      const before = asked;
      await p.reload();
      const ran = await started().then(() => true, () => false);
      const size = ran && await p.evaluate(() => { try { return window.Module.FS.readFile('/game/Data/large.dat').length; } catch (e) { return String(e); } });
      check(`a large file ${what}: downloaded again, and the game starts`, ran && asked === before + 1 && size === 200000, `${asked - before} downloads, ${size} bytes; ${ran ? '' : (await p.textContent('#overlay')).slice(0, 200)}`);
      await p.evaluate(() => localStorage.removeItem('no-large'));
    }
    check('the log says how the page came, for the report of a sudden stop', /page: this page came by reload, load 2 of the page in this tab/.test(log));
    await ctx.close();
    rmSync(profile, { recursive: true, force: true });
  }
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'end check: all ok' : 'end check: FAILED');
process.exit(ok ? 0 : 1);
