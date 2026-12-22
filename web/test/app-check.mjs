// The browser check of the Angular screens (web/README.md, "Angular screens"), with the sample screen of the checks'
// build (web/app/src/sample) and the stand-in engine: nothing of Angular before the engine runs, nor after it until a
// screen is opened; the focus, the keys and the menus of a screen beside a running game; the language, the account and
// the early access in it; the look of its tabs, menu and question beside the page's own; opening and closing quickly,
// and what ten openings leave; a file that does not come, another release on the server, and the files in the background
// for a start without a connection.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/app-check.mjs [screenshot folder] [--only=<a part: theScreen, onAPhone, failures, kept, dataSaving>]
import { createRequire } from 'node:module';
import { createServer, request } from 'node:http';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startDemoSite } from './demo-site.mjs';
import { appIn } from '../server.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const args = process.argv.slice(2), only = args.find((a) => a.startsWith('--only='))?.slice(7), folder = args.find((a) => !a.startsWith('--'));
const SHOTS = folder ? resolve(folder) : null;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail !== '' ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `app-${name}.png`) }); } };

// The page with two dialogs for the sample, put into index.html on its way to the browser, before loader.js runs: they
// are wired like real ones, and the page needs nothing for the checks. One of them has the screen in a tab of its own.
const dialog = (id) => `
  <dialog id="${id}" aria-labelledby="${id}-title">
    <h2 id="${id}-title">Sample ${id}</h2>
    <div class="dlg-body" id="${id}-body" data-app></div>
    <div class="row dlg-foot"><span class="spacer"></span><button id="${id}-close" onclick="this.closest('dialog').close()">Close</button></div>
  </dialog>`;
const withDialogs = (html) => html
  .replace('<dialog id="help"', `${dialog('sample')}${dialog('sample2')}\n  <dialog id="help"`)
  .replace('<button id="help-open"', '<button id="sample-open" data-app-open="sample">Sample</button><button id="help-open"');

const site = await startDemoSite({ appDir, features: [{ key: 'own-club', name: 'Create your own club', title: 'Create your own club', where: 'squad-hub', line: 'x' }] });
// An address of the site for one part of the check, with what goes wrong there: gone (addresses that give 404, as a file
// of the release before after a deploy), release (what /version.json says), down (no connection).
async function front() {
  const at = { gone: null, release: null, down: false, asked: [] };
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (at.down) { res.destroy(); return; }
    if (path.startsWith('/app/')) at.asked.push([path, Date.now()]);
    if (at.gone?.test(path)) { res.writeHead(404, { 'cache-control': 'no-cache' }); res.end('not found'); return; }
    if (at.release && path === '/version.json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ release: at.release })); return; }
    const up = request(site.BASE + req.url, { method: req.method, headers: { ...req.headers, 'accept-encoding': 'identity' } }, (r) => {
      if (path !== '/') { res.writeHead(r.statusCode, r.headers); r.pipe(res); return; }
      const parts = [];
      r.on('data', (d) => parts.push(d)).on('end', () => {
        const headers = { ...r.headers };
        delete headers['content-length'];
        delete headers.etag;
        res.writeHead(r.statusCode, headers);
        res.end(withDialogs(Buffer.concat(parts).toString()));
      });
    });
    up.on('error', () => res.destroy());
    req.pipe(up);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  fronts.push(server);
  return Object.assign(at, { BASE: `http://127.0.0.1:${server.address().port}` });
}
const fronts = [], namesOf = (asked) => asked.map(([f]) => f).join(' ');

const browser = await chromium.launch();
const seen = () => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v); } catch { /* none */ } };
const keysOf = (p) => p.evaluate(() => window.__sdlKeys);
const focused = (p) => p.evaluate(() => { const e = document.activeElement; return e?.id ? `#${e.id}` : e?.className || e?.tagName; });
const isOpen = (p, id = 'sample') => p.locator(`#${id}[open]`).count().then((n) => n === 1);
const rowsIn = (p, id = 'sample') => p.locator(`#${id} td[data-raw]`).count();
const closed = (p, id = 'sample') => p.waitForFunction((d) => !document.getElementById(d).open && !document.querySelector(`#${d} .cm-app`), id, { timeout: 5000 });
const drawn = (p, id = 'sample') => p.waitForSelector(`#${id} .cm-app td[data-raw]`, { timeout: 10000 });
const toGame = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent, null, { timeout: 30000 });
};
const styleOf = (p, q, props) => p.evaluate(([s, names]) => { const c = getComputedStyle(document.querySelector(s)); return names.map((n) => c.getPropertyValue(n)).join(' | '); }, [q, props]);

// ---- A screen beside a running game, and its look. ----
async function theScreen() {
  const at = await front(), { BASE } = at;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  ctx.setDefaultTimeout(8000);
  await ctx.addInitScript(seen);
  const p = await ctx.newPage(), asked = at.asked, errors = [], logs = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => logs.push(m.text()));
  await p.goto(BASE);
  await toGame(p);
  check('nothing of Angular was fetched before the engine ran', asked.length === 0, namesOf(asked));
  await p.waitForTimeout(3000);
  check('nor by itself in the seconds after', asked.length === 0, namesOf(asked));

  // ---- Opening. ----
  await p.locator('#sample-open').click();
  check('the dialog opens at once, with its title and Close', await isOpen(p));
  await drawn(p);
  check('the screen comes: the entry, the shared code and the screen\'s own file', asked.length === 3, namesOf(asked));
  check('nothing in it has the focus', await focused(p) === '#sample', await focused(p));
  check('it stands inside .cm-app in the dialog, and is no longer busy', await p.locator('#sample-body[data-app]:not([aria-busy]) > .cm-app > cm-sample').count() === 1);
  await shot(p, 'list');

  // ---- The keys: the screen's, and none of them the game's. ----
  const before = await keysOf(p);
  await p.locator('#sample-tab-list').click();
  await p.keyboard.press('ArrowRight');
  check('an arrow goes along the tabs', await focused(p) === '#sample-tab-form', await focused(p));
  await p.keyboard.press('Enter');
  await p.waitForSelector('#sample-note');
  await p.locator('#sample-note').click();
  await p.keyboard.type('Gerrard');
  check('typing goes into a field', await p.inputValue('#sample-note') === 'Gerrard');
  check('a tab the keyboard is on has the page\'s ring', await (async () => {
    await p.keyboard.press('Shift+Tab');
    const s = await styleOf(p, '#sample-tab-form', ['outline-style', 'outline-width']);
    return s === 'solid | 2px' || s;
  })() === true, await styleOf(p, '#sample-tab-form', ['outline-style', 'outline-width', 'outline-color']));
  await p.locator('#sample-tab-list').click();
  await p.waitForSelector('.sample-more');
  await p.locator('.sample-more').first().click();
  await p.waitForSelector('.cm-app .cdk-overlay-container .sample-ask');
  check('a menu opens inside the screen, where a modal dialog lets it live', true);
  await shot(p, 'menu');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('.sample-ask'));
  check('Escape closes the menu and not the screen, and the focus goes back to its button', await isOpen(p) && (await focused(p)).includes('sample-more'), await focused(p));
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.activeElement.classList.contains('sample-ask'));
  check('opened with Enter, the menu has its first row focused', true);
  await p.keyboard.press('Enter');
  await p.waitForSelector('#cm-ask-title');
  check('a question has no button outlined', !(await focused(p)).startsWith('#cm-ask'), await focused(p));
  await shot(p, 'question');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#cm-ask-title'));
  check('Escape answers a question with no, and the screen stays', await isOpen(p) && await rowsIn(p) === 24, await rowsIn(p));
  await p.locator('.sample-gone').first().focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelectorAll('#sample td[data-raw]').length === 23);
  check('none of these keys reached the game, not even of a button that took itself away', await keysOf(p) === before, `${before} -> ${await keysOf(p)}`);
  await p.keyboard.press('Escape');
  await closed(p);
  check('Escape closes the screen, and the canvas has the keys again', await focused(p) === '#canvas', await focused(p));
  const after = await keysOf(p);
  await p.keyboard.press('a');
  check('the game gets the next key', await keysOf(p) === after + 1, `${after} -> ${await keysOf(p)}`);
  // The keys on the dialog itself stay with the page, as in every dialog.
  await p.locator('#sample-open').click();
  await drawn(p);
  const onDialog = await keysOf(p);
  await p.keyboard.press('ArrowDown');
  check('nor does a key pressed on the dialog itself', await keysOf(p) === onDialog);

  // ---- The page's words, account and early access. ----
  const save = () => p.locator('#sample-save').textContent();
  await p.locator('#sample-tab-form').click();
  await p.locator('#sample-note').fill('half a senten');
  const lang = (code) => p.evaluate((c) => import('/i18n.js').then((m) => m.setLanguage(c)), code);
  await lang('de');
  await p.waitForFunction(() => document.querySelector('#sample-save').textContent === 'Übernehmen', null, { timeout: 5000 }).catch(() => {});
  check('another language redraws the open screen and keeps what was typed', await save() === 'Übernehmen' && await p.inputValue('#sample-note') === 'half a senten', await save());
  await lang('en');
  await p.locator('#sample-tab-early').click();
  await p.waitForSelector('#sample-locked .early-locked');
  check('a locked feature: the page\'s line, with Sign in', await p.locator('#sample-locked [data-early-signin]').count() === 1, await p.locator('#sample-locked').textContent());
  await p.locator('#sample-break').click();
  await p.waitForTimeout(100);
  const report = await p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  check('an error in the screen is in the page\'s log', /a screen's error: .*the sample broke/.test(report + logs.join('\n')));
  await p.locator('#sample-locked [data-early-signin]').click();
  await p.waitForSelector('#account[open]');
  check('Sign in opens the account over the screen', await isOpen(p));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.getElementById('account').open);
  check('and closing that leaves the screen as it was', await p.locator('#sample-locked').isVisible());

  // ---- The look: Material's parts beside the page's own (Saved games' tabs, a dialog's title). ----
  const look = ['color', 'font-size', 'font-family', 'letter-spacing', 'height'];
  await p.locator('#sample-close').click();
  await closed(p);
  await p.locator('#saves-open').click();
  await p.waitForSelector('#saves[open]');
  const ours = [await styleOf(p, '#saves .tabs [aria-selected="true"]', [...look, 'font-weight']), await styleOf(p, '#saves .tabs [aria-selected="false"]', [...look, 'font-weight']), await styleOf(p, '#saves h2', ['color', 'font-size', 'font-weight', 'letter-spacing'])];
  await p.keyboard.press('Escape');
  await p.locator('#sample-open').click();
  await drawn(p);
  const text = '.mdc-tab__text-label';
  const theirs = async (q) => `${await styleOf(p, `${q} ${text}`, look.slice(0, 4))} | ${await styleOf(p, q, ['height'])} | ${await styleOf(p, `${q} ${text}`, ['font-weight'])}`;
  const tabBox = await p.locator('#sample-tab-list').boundingBox();
  check('the tabs stand side by side from the left, as there', tabBox.width < 120, Math.round(tabBox.width));
  check('a chosen tab looks as in Saved games', await theirs('#sample-tab-list') === ours[0], `${await theirs('#sample-tab-list')} against ${ours[0]}`);
  check('and another one', await theirs('#sample-tab-form') === ours[1], `${await theirs('#sample-tab-form')} against ${ours[1]}`);
  await p.locator('.sample-more').first().click();
  await p.locator('.sample-ask').click();
  await p.waitForSelector('#cm-ask-title');
  const title = await styleOf(p, '#cm-ask-title', ['color', 'font-size', 'font-weight', 'letter-spacing']);
  check('a question\'s title looks as a dialog\'s', title === ours[2], `${title} against ${ours[2]}`);
  check('the panels of a question and a dialog have one colour', await styleOf(p, '.mat-mdc-dialog-surface', ['background-color', 'border-top-color']) === await styleOf(p, '#sample', ['background-color', 'border-top-color']));
  await p.locator('#cm-ask-yes').click();
  await p.waitForFunction(() => document.querySelectorAll('#sample td[data-raw]').length === 23);
  check('Remove answers yes', true);
  await p.keyboard.press('Escape');
  await closed(p);

  // ---- Quickly, one over another, and many times. ----
  await p.evaluate(() => {
    const open = document.getElementById('sample-open'), d = document.getElementById('sample');
    open.click(); d.close(); open.click(); d.close(); open.click();
  });
  await drawn(p);
  await p.waitForTimeout(300);
  check('closed and opened again at once: one screen', await p.locator('#sample .cm-app').count() === 1 && await isOpen(p));
  await p.locator('.sample-more').first().click();
  await p.waitForSelector('.cm-app .sample-ask');
  await p.locator('.sample-ask').click();
  await p.waitForSelector('#cm-ask-title');
  await p.evaluate(() => document.getElementById('sample').close());
  await closed(p);
  check('closed under an open question: nothing of it stays', await p.locator('#cm-ask-title, .cdk-overlay-container').count() === 0);
  await p.evaluate(() => document.getElementById('sample-open').click());
  await drawn(p);
  const nodes = () => p.evaluate(() => document.querySelectorAll('*').length);
  const cycle = async () => {
    await p.keyboard.press('Escape');
    await closed(p);
    await p.locator('#sample-open').click();
    await drawn(p);
    await p.locator('.sample-more').first().click();
    await p.waitForSelector('.sample-ask');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('.sample-ask'));
  };
  await cycle();
  await p.keyboard.press('Escape'); await closed(p);
  const one = await nodes();
  await p.locator('#sample-open').click(); await drawn(p);
  for (let i = 0; i < 9; i++) await cycle();
  await p.keyboard.press('Escape'); await closed(p);
  check('ten openings leave no more elements than one (20 allowed)', await nodes() - one <= 20, `${one} -> ${await nodes()}`);
  check('all of it with one fetch of each file', new Set(asked.map(([f]) => f)).size === asked.length && asked.length === 3, asked.length);
  check('no error on the page', errors.length === 0, errors.join(' | '));
  await ctx.close();

}

// ---- A phone: rows a finger can hit, and no dialog wider than the screen. ----
async function onAPhone() {
  const { BASE } = await front();
  const { defaultBrowserType, ...phone } = devices['Pixel 7'];
  const c = await browser.newContext(phone);
  c.setDefaultTimeout(8000);
  await c.addInitScript(seen);
  const q = await c.newPage();
  await q.goto(BASE);
  await toGame(q);
  await q.evaluate(() => document.querySelector('[data-app-open="sample"]').click());
  await drawn(q);
  const h = (s) => q.locator(s).first().boundingBox().then((b) => Math.round(b.height));
  check('a phone: a tab is 44 px high', await h('#sample-tab-list') >= 44, await h('#sample-tab-list'));
  await shot(q, 'phone');
  await q.locator('.sample-more').first().tap();
  await q.waitForSelector('.sample-ask');
  check('and so is a row of a menu', await h('.sample-ask') >= 44, await h('.sample-ask'));
  await q.locator('.sample-ask').tap();
  await q.waitForSelector('#cm-ask-title');
  const box = await q.locator('.mat-mdc-dialog-surface').boundingBox();
  check('a question fits the phone', box.x >= 0 && box.x + box.width <= phone.viewport.width, JSON.stringify(box));
  await shot(q, 'phone-question');
  await c.close();
}

const visit = async (at, { init, ctx } = {}) => {
  if (!ctx) {
    ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    ctx.setDefaultTimeout(8000);
    await ctx.addInitScript(seen);
    if (init) await ctx.addInitScript(init);
  }
  const p = await ctx.newPage();
  await p.goto(at.BASE);
  return { ctx, p };
};
const openSample = (p) => p.evaluate(() => document.getElementById('sample-open').click());
const lineOf = (p) => p.locator('#sample-body [role="alert"]').textContent().catch(() => 'no line');
const logOf = (p) => p.locator('#log').textContent();
const LOST = /^This screen did not load\. Check the connection/, NEWER = /^The site has a newer version, and this screen needs it/;

// ---- A screen that does not come, and the next opening. ----
async function failures() {
  const at = await front();
  // A visit each: a file that came once is in the browser's own cache.
  await Promise.all([['the entry', /^\/app\/main-/], ['the screen\'s own file', /^\/app\/sample-/]].map(async ([what, gone]) => {
    const mine = await front(), { ctx, p } = await visit(mine);
    await toGame(p);
    mine.gone = gone;
    await openSample(p);
    check(`${what} gives 404: the line says so in the screen's place`, LOST.test(await lineOf(p)), await lineOf(p));
    if (what === 'the entry') await shot(p, 'failed');
    check(`and the log (${what})`, /page: an Angular screen did not load: /.test(await logOf(p)));
    await p.keyboard.press('Escape');
    await closed(p);
    mine.gone = null;
    await openSample(p);
    check(`and the next opening brings it (${what})`, await drawn(p).then(() => true, () => false) && await p.locator('#sample-body [role="alert"]').count() === 0);
    await ctx.close();
  }));
  // An old tab: the server has gone to another release. At the start box, before the engine: New version works there too.
  const old = await visit(at);
  await old.p.waitForSelector('#go', { state: 'visible', timeout: 30000 });
  at.gone = /^\/app\//; at.release = 'another';
  await openSample(old.p);
  check('after a deploy: the line names New version', NEWER.test(await lineOf(old.p)), await lineOf(old.p));
  await old.p.keyboard.press('Escape');
  check('and its button is there', await old.p.locator('#update').isVisible());
  await old.p.evaluate(() => { window.__old = true; });
  await old.p.locator('#update').click();
  check('which loads the page again, before the engine runs too', await old.p.waitForFunction(() => !window.__old && document.readyState === 'complete').then(() => true, () => false));
  await old.ctx.close();
}

// ---- The files in the background, for a start without a connection and for an old tab. ----
async function kept() {
  const at = await front();
  const { ctx, p } = await visit(at);
  await p.waitForSelector('#go', { state: 'visible', timeout: 30000 });
  await toGame(p);
  // A store as slow as a large folder's on a phone, longer than the 15 s after which the copy is made.
  await p.evaluate(async () => {
    const log = window.__syncLog, started = () => log.filter((l) => l === 'store').length, n = started();
    window.__slowStore = 20000;
    // Another window in front of the tab for a moment: the page stores what it has.
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
    while (started() === n) await new Promise((r) => setTimeout(r, 20));
    delete window.__slowStore;                         // this one store only
    const at = log.length, timer = setInterval(() => { if (log.length > at) { window.__slowDoneAt = Date.now(); clearInterval(timer); } }, 20);
  });
  const started = Date.now();
  await p.waitForFunction(() => /the Angular screens are kept/.test(document.getElementById('log').textContent), null, { timeout: 60000 }).catch(() => {});
  const stored = await p.evaluate(() => window.__slowDoneAt ?? Infinity), n = appIn(appDir).files.length;
  check('a while after the start all their files are kept, once each', at.asked.length === n && new Set(at.asked.map(([f]) => f)).size === n, namesOf(at.asked));
  check('not in the first 15 s, nor while a save was being stored', at.asked.every(([, t]) => t - started >= 14000 && t >= stored - 50), `${at.asked[0]?.[1] - started} ms, the save done at ${stored - started} ms`);
  check('and they were not run', await p.evaluate(() => performance.getEntriesByType('resource').filter((e) => e.name.includes('/app/')).every((e) => e.initiatorType === 'fetch')) && await p.locator('.cm-app, cm-theme').count() === 0);
  // The server goes to another release, and the tab was never told: its screen comes from the copy.
  at.gone = /^\/app\//; at.release = 'another';
  await openSample(p);
  check('an old tab whose files the server no longer has opens its screen', await drawn(p).then(() => true, () => false), (await p.locator('#sample-body').innerText()).slice(0, 60).replace(/\s+/g, ' '));
  await p.close();
  at.gone = null; at.release = null; at.down = true;
  const off = await visit(at, { ctx });
  await toGame(off.p);
  await openSample(off.p);
  check('without a connection, a screen never opened before opens', await drawn(off.p).then(() => true, () => false), (await off.p.locator('#sample-body').innerText()).slice(0, 60).replace(/\s+/g, ' '));
  await ctx.close();
}

async function dataSaving() {
  const at = await front();
  const { ctx, p } = await visit(at, { init: () => { Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: true }) }); } });
  await toGame(p);
  await p.waitForFunction(() => /data saving is on/.test(document.getElementById('log').textContent), null, { timeout: 60000 }).catch(() => {});
  check('with data saving on nothing is fetched in the background', at.asked.length === 0 && /data saving is on/.test(await logOf(p)), at.asked.length);
  await openSample(p);
  check('and a screen still opens', await drawn(p).then(() => true, () => false));
  await ctx.close();
}

try {
  // The parts side by side, each on an address and in a browser context of its own.
  await Promise.all([theScreen, onAPhone, failures, kept, dataSaving].filter((part) => !only || part.name === only).map((part) => part().catch((e) => check(`${part.name} ran to its end`, false, e.stack))));
} finally {
  await browser.close();
  for (const f of fronts) f.close();
  await site.close();
}
console.log(ok ? 'app check: all ok' : 'app check: FAILED');
process.exit(ok ? 0 : 1);
