// The browser check of the Angular screens (web/README.md, "Angular screens"), with the sample screen of the checks'
// build (web/app/src/sample) and the stand-in engine: nothing of Angular before the engine runs, nor after it until a
// screen is opened; the focus, the keys and the menus of a screen beside a running game; the language, the account and
// the early access in it; the look of its tabs, menu and question beside the page's own; opening and closing quickly,
// and what ten openings leave; a file that does not come, another release on the server, and the files in the background
// for a start without a connection.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/app-check.mjs [screenshot folder] [--only=<a part: theScreen, onAPhone, failures, kept, notYet, smallNewGame, newRelease, fewerFiles, noCache, squadHub, ahead>]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { appDir, closeSite, front, seen, toGame } from './app-site.mjs';
import { openingsOf } from '../appfiles.mjs';
import { fakeSaveGame } from './fakes.mjs';
import { appIn } from '../server.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const args = process.argv.slice(2), only = args.find((a) => a.startsWith('--only='))?.slice(7), folder = args.find((a) => !a.startsWith('--'));
const SHOTS = folder ? resolve(folder) : null;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail !== '' ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `app-${name}.png`) }); } };

const browser = await chromium.launch();
const namesOf = (asked) => asked.map(([f]) => f).join(' ');
// Which files an opening fetches is the build's choice: they are read from it, never counted here.
const built = appIn(appDir), opening = openingsOf(Object.fromEntries(built.files.map((f) => [f, readFileSync(join(appDir, f), 'utf8')])), built.main, ['sample', 'sample2']);
const filesFor = (...names) => new Set([...opening.start, ...opening.screens.filter((s) => names.includes(s.name)).flatMap((s) => [...s.files])].map((f) => `/app/${f}`));
const eachOnce = (asked, files) => asked.length === files.size && asked.every(([f]) => files.has(f)) && new Set(asked.map(([f]) => f)).size === files.size;
const keysOf = (p) => p.evaluate(() => window.__sdlKeys);
const focused = (p) => p.evaluate(() => { const e = document.activeElement; return e?.id ? `#${e.id}` : e?.className || e?.tagName; });
const isOpen = (p, id = 'sample') => p.locator(`#${id}[open]`).count().then((n) => n === 1);
const rowsIn = (p, id = 'sample') => p.locator(`#${id} td[data-raw]`).count();
const closed = (p, id = 'sample') => p.waitForFunction((d) => !document.getElementById(d).open && !document.querySelector(`#${d} .cm-app`), id, { timeout: 5000 });
const drawn = (p, id = 'sample') => p.waitForSelector(`#${id} .cm-app td[data-raw]`, { timeout: 10000 });
const styleOf = (p, q, props) => p.evaluate(([s, names]) => { const c = getComputedStyle(document.querySelector(s)); return names.map((n) => c.getPropertyValue(n)).join(' | '); }, [q, props]);

// ---- A screen beside a running game, and its look. ----
async function theScreen() {
  const at = await front(), { BASE } = at;
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  ctx.setDefaultTimeout(8000);
  ctx.setDefaultNavigationTimeout(60000);            // eleven parts open their pages at once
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
  check('the screen comes: the entry, the shared code and the screen\'s own file', eachOnce(asked, filesFor('sample')), namesOf(asked));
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
  await p.waitForFunction(() => document.activeElement.closest('[role="menu"]'));   // Material gives it the focus some ms after it is drawn: sooner than a player's next key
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
  await p.evaluate(() => document.getElementById('sample2-open').click());
  await drawn(p, 'sample2');
  await p.locator('#sample2-more').click();
  await p.locator('.cm-app #sample2-ask').click();
  check('another screen over it: it has its menus and questions, and the first one is still there under it',
    await p.waitForSelector('#sample2 .cm-app #cm-ask-title').then(() => true, () => false) && await isOpen(p) && await rowsIn(p) > 0);
  await p.locator('#cm-ask-no').click();
  await p.keyboard.press('Escape');
  await closed(p, 'sample2');
  await p.locator('.sample-more').first().click();
  await p.waitForSelector('#sample .cm-app .sample-ask');
  check('closed, the one under it goes on, with its menus', await isOpen(p));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('.sample-ask'));
  // The lower one drawn again under the upper one (a tab of it, once its file is read): the menus stay in the one on top.
  await p.evaluate(() => { document.getElementById('sample2-open').click(); document.getElementById('sample-open').click(); });
  await drawn(p, 'sample2');
  await drawn(p);
  await p.locator('#sample2-more').click();
  check('the lower one drawn last: the menus are still in the one on top', await p.waitForSelector('#sample2 .cm-app #sample2-ask', { timeout: 3000 }).then(() => true, () => false));
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#sample2-ask'));
  await p.keyboard.press('Escape');
  await closed(p, 'sample2');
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
  // The question's box is a file of its own (ask.ts), fetched at the first question: the opening above had none of it.
  const box = built.files.filter((f) => /^ask-box-/.test(f)).map((f) => `/app/${f}`);
  check('all of it with one fetch of each file, the question\'s box too', box.length === 1 && eachOnce(asked, new Set([...filesFor('sample', 'sample2'), ...box])), namesOf(asked));
  check('no error on the page', errors.length === 0, errors.join(' | '));
  await ctx.close();

}

// ---- A phone: rows a finger can hit, and no dialog wider than the screen. ----
async function onAPhone() {
  const { BASE } = await front();
  const { defaultBrowserType, ...phone } = devices['Pixel 7'];
  const c = await browser.newContext(phone);
  c.setDefaultTimeout(8000);
  c.setDefaultNavigationTimeout(60000);            // eleven parts open their pages at once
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
    ctx.setDefaultNavigationTimeout(60000);            // eleven parts open their pages at once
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
const LOST = /^This page could not be loaded\./, NEWER = /^The site has a newer version, and this screen needs it/;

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
    if (what === 'the entry') check('Try again is as wide as its text', await p.evaluate(() => document.querySelector('.app-again').offsetWidth < document.getElementById('sample-body').offsetWidth / 2));
    check(`and the log (${what})`, /page: an Angular screen did not load: /.test(await logOf(p)));
    await p.locator('#sample-body .app-again').press('Enter');
    check(`Try again while it is still gone: the line again, and the button keeps the focus (${what})`, await p.waitForFunction(() => document.activeElement?.className === 'app-again').then(() => true, () => false), await focused(p));
    mine.gone = null;
    if (what === 'the entry') await p.locator('#sample-body .app-again').press('Enter');
    else { await p.keyboard.press('Escape'); await closed(p); await openSample(p); }
    check(`${what === 'the entry' ? 'and once it is back, Try again' : 'and the next opening'} brings it (${what})`, await drawn(p).then(() => true, () => false) && await p.locator('#sample-body [role="alert"]').count() === 0);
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
// The game's own progress lines (loader.js log).
const step = (p, text) => p.evaluate((t) => window.Module.printErr(`recomp: progress: ${t}`), text);
const loadGame = async (p) => { await step(p, 'Loading game data'); await step(p, 'Loading game data took 1.0 s'); };
const keptLog = (p, ms = 30000) => p.waitForFunction(() => /the Angular screens are kept/.test(document.getElementById('log').textContent), null, { timeout: ms }).then(() => true, () => false);
// What the browser holds for a start without a connection: the release the copy points to, and the screens' files of each.
const copies = (p) => p.evaluate(async () => {
  const out = { copy: await (await (await caches.open('cm0102-shell')).match('/__copy/current'))?.text() ?? null };
  for (const name of await caches.keys()) {
    const release = /^cm0102-shell-r-(.*)$/.exec(name)?.[1];
    if (release) out[release] = (await (await caches.open(name)).keys()).filter((r) => new URL(r.url).pathname.startsWith('/app/')).length;
  }
  return out;
});
const opens = async (p) => { await openSample(p); return drawn(p).then(() => true, () => false); };
// Its own cache is the browser's to empty at any time: what must be there is in the copy.
const emptyBrowserCache = async (ctx, p) => { const c = await ctx.newCDPSession(p); await c.send('Network.clearBrowserCache'); await c.detach(); };
const offline = async (at, ctx, p) => {
  await emptyBrowserCache(ctx, p);
  await p.close();
  at.down = true;
  const { p: q } = await visit(at, { ctx });
  await toGame(q);
  const there = await opens(q), what = (await q.locator('#sample-body').innerText()).slice(0, 60).replace(/\s+/g, ' ');
  await q.close();
  at.down = false;
  return [there, what];
};

// Never before a game is there, while one is made or loaded, nor after an error box (review C241, C306).
async function notYet() {
  const quiet = async (what, before, after) => {
    const at = await front(), { ctx, p } = await visit(at);
    await toGame(p);
    await before(p);
    await p.waitForTimeout(18000);
    check(`nothing is fetched in the background ${what}`, at.asked.length === 0, namesOf(at.asked));
    if (after) {
      await after(p);
      check(`and once that is done they come (${what})`, await keptLog(p), (await logOf(p)).slice(-200));
    }
    await ctx.close();
  };
  await Promise.all([
    quiet('in the game\'s first menu', async () => {}),
    quiet('while a new game is made', (p) => step(p, 'Player Initialisation'), async (p) => { await step(p, 'Creating Shortlists'); await step(p, 'Creating Shortlists took 3.0 s'); }),
    quiet('while another save is loaded', async (p) => { await loadGame(p); await p.waitForTimeout(5000); await step(p, 'Loading game data'); }, (p) => step(p, 'Loading game data took 9.0 s')),
    quiet('after an error box', async (p) => { await loadGame(p); await p.evaluate(() => window.__fakeEnd(['an error of the check'], 1)); }),
  ]);
}

// A small new game: the engine writes a step only from 2 s on, so "Creating Shortlists" never comes. The engine itself says that the game is made
// (visitend.js madeHere) and that no long step runs: only then is the visit's mark no longer one of a new game (lastvisit.js), two minutes later.
async function smallNewGame() {
  const at = await front(), { ctx, p } = await visit(at, { init: () => { const real = Date.now; window.__ahead = 0; Date.now = () => real() + window.__ahead; } });
  await toGame(p);
  const marked = () => p.evaluate(() => JSON.parse(localStorage.getItem('cm0102-visit') ?? '{}').newGame === true);
  const later = async () => { await p.waitForTimeout(6000); await p.evaluate(() => { window.__ahead += 130000; }); await p.waitForTimeout(6000); };
  await step(p, 'Initialising Leagues');
  await step(p, 'Initialising Leagues took 2.1 s');
  await later();
  check('a new game: marked as one while it is made', await marked());
  await p.evaluate(() => { window.__inGame = true; window.__progress = 40; });
  await later();
  check('the engine has the game, its last step still runs: marked', await marked());
  await p.evaluate(() => { window.__progress = -1; });
  await later();
  check('a small new game is made, with no last line: no longer marked, so a later stop is none of a new game', !await marked() && /the new game is made/.test(await logOf(p)), (await logOf(p)).slice(-200));
  check('and the screens are kept for a start without a connection', await keptLog(p));
  await ctx.close();
}

// The release that no longer lists the files the game never opens (gamefiles.js): for who has them, for the copy of the release before,
// and for a tab of that release.
async function fewerFiles() {
  const unused = ['cm0102_GDI.exe', 'Data/Cpuinf32.dll', 'Editor/faq.txt'];
  const here = (p) => p.evaluate(async (names) => { const l = (await (await caches.open('cm0102-game-files')).keys()).map((r) => decodeURIComponent(new URL(r.url).pathname.slice(6))); return [names.filter((n) => l.includes(n)).length, l.length]; }, unused);
  const pointsTo = (p, r) => p.waitForFunction((w) => document.getElementById('log').textContent.includes(w), `without a connection: release ${r}`, { timeout: 60000 }).then(() => true, () => false);
  const pruned = async (p, n) => { for (let i = 0; i < 40; i++) { if ((await here(p))[0] === n) return true; await p.waitForTimeout(250); } return false; };
  const has = async () => {
    const at = await front();
    Object.assign(at, { release: 'r1', unused });
    let { ctx, p } = await visit(at);
    await toGame(p);
    await loadGame(p);
    await keptLog(p, 90000);
    const [n, all] = await here(p);
    check('fewer files: the release before kept them all, and is the copy', n === 3 && (await copies(p)).copy === 'r1', JSON.stringify([n, all]));
    await p.close();
    // The next release, with other screens: the copy waits at the one before.
    Object.assign(at, { release: 'r2', changed: true, unused: null }); at.games.length = 0;
    ({ p } = await visit(at, { ctx }));
    await toGame(p);
    await p.waitForFunction(() => /copy .* stays at/.test(document.getElementById('log').textContent), null, { timeout: 30000 }).catch(() => {});
    check('fewer files: who has the game files fetches none again, and sees no start box', at.games.length === 0 && /0 MB downloaded/.test(await logOf(p)), at.games.join(' '));
    check('fewer files: the copy is still the release before, and has its files', (await copies(p)).copy === 'r1' && (await here(p))[0] === 3, JSON.stringify(await here(p)));
    await emptyBrowserCache(ctx, p);
    await p.close();
    at.down = true;
    const t0 = Date.now();
    ({ p } = await visit(at, { ctx }));
    await toGame(p).catch(() => {});
    const took = Date.now() - t0, log = await logOf(p);
    check('fewer files: so it starts without a connection as before, asking for nothing', await p.evaluate(() => Boolean(window.__fake)) && !/asked for again|did not come/.test(log) && took < 15000, `${took} ms`);
    await p.close();
    at.down = false;
    ({ p } = await visit(at, { ctx }));
    await toGame(p);
    await loadGame(p);
    check('fewer files: the copy moves to the new release', await pointsTo(p, 'r2'));
    await p.close();
    ({ p } = await visit(at, { ctx }));
    await toGame(p);
    check('fewer files: then they go, and only they', await pruned(p, 0) && (await here(p))[1] === all - 3, JSON.stringify(await here(p)));
    await ctx.close();
  };
  const oldTab = async () => {
    const at = await front();
    Object.assign(at, { release: 'r1', unused });
    const { ctx, p } = await visit(at);
    await p.waitForSelector('#go', { state: 'visible', timeout: 30000 });
    Object.assign(at, { release: 'r2', unused: null });
    const t0 = Date.now();
    await toGame(p).catch(() => {});
    const log = await logOf(p);
    check('fewer files: a tab of the release before, started after the deploy, plays without them', await p.evaluate(() => Boolean(window.__fake)) && unused.every((f) => log.includes(`page: ${f} did not come`)) && !/asked for again/.test(log) && Date.now() - t0 < 15000, `${Date.now() - t0} ms`);
    await ctx.close();
  };
  await Promise.all([has(), oldTab()]);
}

// After a new release the copy still has the screens (review C244, C307).
async function newRelease() {
  const n = appIn(appDir).files.length;
  const firstRelease = async (init) => {
    const at = await front(), { ctx, p } = await visit(at, { init });
    await toGame(p);
    await loadGame(p);
    return { at, ctx, p };
  };
  // The first release is the copy, with its screens' files. A visit closed before that (a slow machine) leaves none, and the next release
  // is then rightly the copy at once: the cases below would say something else than they mean.
  const isCopy = async (p, what) => {
    const kept = await keptLog(p, 90000), c = await copies(p);
    check(`${what}: the first release is the copy before the new one comes`, kept && Boolean(c.copy) && c[c.copy] > 0, JSON.stringify(c));
  };
  // A visit of the new release that ends in the game's first menu, after the copy was made there.
  const onlyMenu = async (at, ctx) => {
    const { p } = await visit(at, { ctx });
    await toGame(p);
    await p.waitForFunction(() => /without a connection: release r2|copy stays at/.test(document.getElementById('log').textContent), null, { timeout: 30000 }).catch(() => {});
    return p;
  };
  const same = async () => {
    const { at, ctx, p } = await firstRelease();
    await isCopy(p, 'the same screens');
    await p.close();
    at.release = 'r2'; at.asked.length = 0;
    const q = await onlyMenu(at, ctx), c = await copies(q);
    check('a new release with the same screens takes their files over from the older copy', c.copy === 'r2' && c.r2 === n && at.asked.length === 0, JSON.stringify([c, at.asked.length]));
    const [there, what] = await offline(at, ctx, q);
    check('so its screens open without a connection', there, what);
    await ctx.close();
  };
  const changed = async () => {
    const { at, ctx, p } = await firstRelease();
    await isCopy(p, 'other screens');
    const one = (await copies(p)).copy;
    await p.close();
    at.release = 'r2'; at.changed = true; at.asked.length = 0;
    let q = await onlyMenu(at, ctx), c = await copies(q);
    check('with other screens the copy stays at the older release until the new files are there', c.copy === one && c[one] === n && at.asked.length === 0, JSON.stringify(c));
    const [there, what] = await offline(at, ctx, q);
    check('whose screens open without a connection', there, what);
    ({ p: q } = await visit(at, { ctx }));
    await toGame(q);
    c = await copies(q);
    check('the new release\'s files were kept meanwhile, not to be fetched again', 'r2' in c, JSON.stringify(c));
    await loadGame(q);
    await q.waitForFunction(() => /without a connection: release r2/.test(document.getElementById('log').textContent), null, { timeout: 30000 }).catch(() => {});
    await q.waitForTimeout(300);                       // the worker tidies up
    c = await copies(q);
    check('a while into the game the new files are there, and the copy moves', c.copy === 'r2' && c.r2 === n && !(one in c), JSON.stringify(c));
    const [now, why] = await offline(at, ctx, q);
    check('and the new screens open without a connection', now, why);
    await ctx.close();
  };
  // Data saving on. sample stands for a window the page had before (app-site.mjs movedScreens), sample2 for a new screen: the
  // first one's files come in the background all the same, as a plain window is in the copy from the first start.
  const saving = async () => {
    const { at, ctx, p } = await firstRelease(() => { Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: true }) }); });
    const its = filesFor('sample'), logged = (q, what) => q.waitForFunction((w) => /data saving is on/.test(document.getElementById('log').textContent) && document.getElementById('log').textContent.includes(w), what, { timeout: 90000 }).then(() => true, () => false);
    await logged(p, 'kept for a start without a connection: release');
    check('with data saving on only the files of a window the page had before are fetched in the background', await keptLog(p, 90000) && eachOnce(at.asked, its), namesOf(at.asked));
    const [there, what] = await offline(at, ctx, p);
    check('so that window, never opened, opens without a connection', there, what);
    const second = async (q) => { await q.evaluate(() => document.getElementById('sample2-open').click()); return drawn(q, 'sample2').then(() => true, () => false); };
    const secondOffline = async (q) => {
      await emptyBrowserCache(ctx, q);
      await q.close();
      at.down = true;
      const { p: r } = await visit(at, { ctx });
      await toGame(r);
      const came = await second(r);
      await r.close();
      at.down = false;
      return came;
    };
    let { p: q } = await visit(at, { ctx });
    await toGame(q);
    check('a new screen does not, before it was opened once', !(await secondOffline(q)));
    ({ p: q } = await visit(at, { ctx }));
    await toGame(q);
    check('and does afterwards', await second(q) && await secondOffline(q));
    // An update that changed the screens. sample2 was opened, so the older copy has all of its files: it waits as without data saving.
    const one = await (async () => { const { p: r } = await visit(at, { ctx }); await toGame(r); const { copy } = await copies(r); await r.close(); return copy; })();
    at.release = 'r2'; at.changed = true; at.asked.length = 0;
    q = await onlyMenu(at, ctx);
    let c = await copies(q);
    check('after an update the copy stays at the older release until that window\'s files are there', c.copy === one && at.asked.length === 0, JSON.stringify([c, at.asked.length]));
    const [older, why] = await offline(at, ctx, q);
    check('whose window opens without a connection', older, why);
    ({ p: q } = await visit(at, { ctx }));
    await toGame(q);
    await loadGame(q);
    await q.waitForFunction(() => /without a connection: release r2/.test(document.getElementById('log').textContent), null, { timeout: 30000 }).catch(() => {});
    c = await copies(q);
    check('a while into the game they are fetched, no others, and the copy moves', c.copy === 'r2' && c.r2 === its.size && at.asked.length === its.size, JSON.stringify([c, at.asked.length]));
    const [now, because] = await offline(at, ctx, q);
    check('and the window opens without a connection', now, because);
    await ctx.close();
  };
  // The same without the new screen ever opened: the older copy has only the window's files, and still waits for the new ones.
  const savingNeverOpened = async () => {
    const { at, ctx, p } = await firstRelease(() => { Object.defineProperty(navigator, 'connection', { value: Object.assign(new EventTarget(), { saveData: true }) }); });
    await isCopy(p, 'data saving');
    const one = (await copies(p)).copy;
    await p.close();
    at.release = 'r2'; at.changed = true; at.asked.length = 0;
    const q = await onlyMenu(at, ctx), c = await copies(q);
    check('data saving, the new screen never opened: the copy waits for the window\'s files too', c.copy === one && at.asked.length === 0, JSON.stringify([c, one]));
    const [there, what] = await offline(at, ctx, q);
    check('and the window opens without a connection meanwhile', there, what);
    await ctx.close();
  };
  // Another game file: the start fetches it and removes the older release's, whose copy then no longer starts the game
  // (review C317). The game goes before the screens: the copy moves at once, and the screens' files come once a game runs.
  const gameToo = async () => {
    const { at, ctx, p } = await firstRelease();
    await isCopy(p, 'another game file');
    await p.close();
    at.release = 'r2'; at.changed = true; at.gameFile = true; at.asked.length = 0;
    // The start removed the older game file already: the copy waits for none of the screens' files (review C604).
    let come;
    at.held = new Promise((r) => { come = r; });
    let q = await onlyMenu(at, ctx), c = await copies(q);
    check('with another game file the copy moves at once, before any file of a screen is there', c.copy === 'r2' && c.r2 === 0, JSON.stringify(c));
    come();
    // Then the files of the windows the page had before (sample), as when they were page files; the new screens' files come later.
    const its = filesFor('sample');
    for (let i = 0; i < 50 && c.r2 < its.size; i++) { await q.waitForTimeout(100); c = await copies(q); }
    await q.waitForTimeout(500);
    c = await copies(q);
    check('then the files of the windows the page had before come, and no others', c.copy === 'r2' && c.r2 === its.size && at.asked.length === its.size, JSON.stringify([c, at.asked.length]));
    const withoutConnection = async () => {
      await emptyBrowserCache(ctx, q);
      await q.close();
      at.down = true;
      ({ p: q } = await visit(at, { ctx }));
      const runs = await toGame(q).then(() => true, () => false), why = runs ? '' : (await q.locator('.box').innerText().catch(() => '')).slice(0, 120).replace(/\s+/g, ' ');
      return [runs, why];
    };
    check('so the game starts without a connection', ...await withoutConnection());
    check('and such a window opens, though no game was there since the update', await opens(q));
    await q.close();
    at.down = false;
    ({ p: q } = await visit(at, { ctx }));
    await toGame(q);
    await loadGame(q);
    check('a while into the game the new screens are kept', await keptLog(q));
    check('and the game starts without a connection', ...await withoutConnection());
    check('and its screens open', await opens(q));
    await ctx.close();
  };
  // The same, and the windows' files do not come: the copy moves without them, for the game goes before a screen.
  const gameWithout = async () => {
    const { at, ctx, p } = await firstRelease();
    await isCopy(p, 'another game file, no windows\' files');
    await p.close();
    at.release = 'r2'; at.changed = true; at.gameFile = true; at.gone = /^\/app\//;
    const q = await onlyMenu(at, ctx), c = await copies(q);
    check('another game file, the windows\' files give 404: the copy moves all the same', c.copy === 'r2' && c.r2 === 0, JSON.stringify(c));
    await emptyBrowserCache(ctx, q);
    await q.close();
    at.down = true;
    const { p: r } = await visit(at, { ctx });
    check('and the game starts without a connection', await toGame(r).then(() => true, () => false));
    await ctx.close();
  };
  await Promise.all([same(), changed(), saving(), savingNeverOpened(), gameToo(), gameWithout()]);
}

// A browser that refuses its cache (review C308).
async function noCache() {
  const at = await front(), { ctx, p } = await visit(at);
  await toGame(p);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const worker = ctx.serviceWorkers()[0];
  await worker.evaluate(() => { caches.match = () => Promise.reject(new Error('no room')); });
  check('a browser whose cache refuses still gets its screen from the server', await opens(p), await lineOf(p).catch(() => ''));
  await ctx.close();
}

async function kept() {
  const at = await front();
  const { ctx, p } = await visit(at);
  await p.waitForSelector('#go', { state: 'visible', timeout: 30000 });
  await toGame(p);
  await loadGame(p);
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

// ---- A tab of Squad Hub that is an Angular screen (hub.js, web/app/src/hub/), with the sample tab. ----
async function squadHub() {
  const at = await front(), { p, ctx } = await visit(at), errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await toGame(p);
  const text = (s) => p.locator(s).innerText(), tab = (name) => p.locator(`#editor-tabs [data-pane="${name}"]`).click();
  const says = (re) => p.waitForFunction((r) => new RegExp(r).test(document.getElementById('hub-sample-of')?.textContent), re, { timeout: 8000 }).then(() => true, () => false);
  const gone = () => p.waitForFunction(() => !document.querySelector('#editor #editor-sample .cm-app'), null, { timeout: 5000 }).then(() => true, () => false);
  await p.waitForSelector('#editor-open:not([hidden])', { timeout: 30000 });
  const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }] });
  await p.evaluate((b) => window.Module.FS.writeFile('/user/Career.sav', new Uint8Array(b)), Array.from(bytes));
  await p.evaluate(() => document.getElementById('editor-open').click());
  await p.waitForSelector('#editor-home [data-open-save="Career.sav"]');
  await p.evaluate(() => { document.querySelector('#editor-home [data-open-save="Career.sav"]').click(); document.querySelector('#editor-tabs [data-pane="sample"]').click(); });
  check('Squad Hub: a tab chosen while the save is read comes when it is there, with the save', await says('^Career\\.sav: 2 players, 0 changed, manager 3$'), await text('#editor-sample'));
  check('Squad Hub: the tab has the whole width, and no form beside it', !(await p.isVisible('#editor-form')) && !(await p.isVisible('#editor-search'))
    && await p.evaluate(() => document.getElementById('editor-sample').clientWidth > document.querySelector('#editor .ed-body').clientWidth * 0.95));
  await p.click('#hub-sample-change');
  check('Squad Hub: a change of the tab counts, in the tab and on the Save button, and its line shows', await says(' 1 changed') && /\(1\b/.test(await text('#editor-save')) && await text('#editor-note') === 'Sample changed');
  await p.click('#hub-sample-other');
  check('Squad Hub: another save read beside the open one', await p.waitForFunction(() => /\.sav: \d+$/.test(document.getElementById('hub-sample-read').textContent), null, { timeout: 8000 }).then(() => true, () => false), await text('#hub-sample-read'));
  await p.click('#hub-sample-player');
  check('Squad Hub: showPlayer goes to Players with his form, and the tab\'s screen is gone', await p.waitForSelector('#editor-form [data-cf="ca"]').then(() => true, () => false)
    && await gone() && await p.isVisible('#editor-results') && await p.getAttribute('#editor-tab-players', 'aria-selected') === 'true');
  await p.click('#editor-form .ed-back');
  check('Squad Hub: Back in his form, on a wide window too, leads to the tab he was opened from: made again, the change still counted',
    await says(' 1 changed') && await p.getAttribute('#editor-tab-sample', 'aria-selected') === 'true' && !(await p.isVisible('#editor-form')));
  await tab('players');
  await p.locator('#editor-results [data-row="1"]').click();
  check('Squad Hub: chosen from the list himself, no way back to it', await p.waitForSelector('#editor-form [data-cf="ca"]').then(() => true, () => false) && !(await p.isVisible('#editor-form .ed-back')));
  await tab('sample');
  await says(' 1 changed');
  await p.keyboard.press('ArrowRight');
  check('Squad Hub: the arrows go on from it, past the tabs of a data set', await gone() && await p.getAttribute('#editor-tab-players', 'aria-selected') === 'true');
  await tab('sample');
  await says('changed');
  p.once('dialog', (d) => d.accept());
  await p.click('#editor-home-button');
  check('Squad Hub: back at its start the screen is gone', await gone() && await p.isVisible('#editor-home'));
  await p.click('#editor-home [data-open-save="Career.sav"]');
  await tab('sample');
  check('Squad Hub: opened again, nothing changed', await says(' 0 changed'));
  await p.click('#editor-close');
  check('Squad Hub: closed, the screen is gone', await gone() && !(await isOpen(p, 'editor')));
  check('Squad Hub: no error on the page', errors.length === 0, errors.join(' | '));
  // A phone, and more tabs than its width holds: the row scrolls, the page does not, and the chosen tab is in view.
  await p.setViewportSize({ width: 390, height: 780 });
  await p.evaluate(() => document.getElementById('editor-open').click());
  await p.waitForSelector('#editor-home [data-open-save="Career.sav"]');
  await p.evaluate(() => { document.querySelector('#editor-home [data-open-save="Career.sav"]').click(); document.getElementById('editor-tab-sample').textContent = 'A tab with quite a long name'; });
  await tab('sample');
  await says('changed');
  const seen = await p.evaluate(() => { const row = document.getElementById('editor-tabs'), r = row.getBoundingClientRect(), b = document.getElementById('editor-tab-sample').getBoundingClientRect();
    return { scrolls: row.scrollWidth > row.clientWidth, seen: b.left >= r.left - 1 && b.right <= r.right + 1, page: document.getElementById('editor').scrollWidth <= document.getElementById('editor').clientWidth }; });
  check('Squad Hub: on a phone the row of tabs scrolls to the chosen one', seen.scrolls && seen.seen && seen.page, JSON.stringify(seen));
  await p.click('#hub-sample-player');
  check('Squad Hub: on a phone the form is alone, with the way back to the tab', await p.waitForSelector('#editor-form [data-cf="ca"]').then(() => true, () => false) && !(await p.isVisible('#editor-tabs')) && await p.innerText('#editor-form .ed-back') === '← A tab with quite a long name');
  await ctx.close();
}

// ---- Squad Hub's screens before they are asked for (appscreens.js ahead), its start first: what is fetched when, each file once;
// what the window shows while the files are on their way; a save chosen meanwhile; no connection; data saving. ----
async function ahead() {
  const all = ['hub-home', 'hub-players', 'hub-player', 'hub-scout', 'hub-staff', 'hub-clubs', 'hub-planner-tab'], bytes = Array.from(await fakeSaveGame());
  const hub = async (init) => {
    const at = await front(), { p, ctx } = await visit(at, { init }), errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    ctx.setDefaultTimeout(20000);                      // some pages get no frame for seconds while many are at work
    await toGame(p);
    await p.waitForSelector('#editor-open:not([hidden])', { timeout: 30000 });
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Career.sav', new Uint8Array(b)), bytes);
    const there = (q, timeout = 20000) => p.waitForSelector(q, { timeout }).then(() => true, () => false);
    return { at, p, ctx, errors, asked: at.asked, open: () => p.evaluate(() => document.getElementById('editor-open').click()), choose: () => p.click('#editor-home [data-open-save="Career.sav"]'),
      // By the mouse itself: Playwright's hover waits for a button that stands still, which with seven pages at work can take long.
      over: async () => { const b = await p.locator('#editor-open').boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); },
      start: () => there('#editor-home [data-open-save="Career.sav"]'), rows: () => there('#editor-results .ed-row'),
      // The screens' files wait until the call it gives back.
      hold: () => { let go; at.held = new Promise((r) => { go = r; }); return go; },
      // What the window shows of its start: seen at all, the sign, a failure's line, the start.
      looks: () => p.evaluate(() => { const h = document.getElementById('editor-home'), ring = getComputedStyle(h, '::before');
        return { window: Number(getComputedStyle(document.getElementById('editor')).opacity), sign: h.matches('[data-coming]:empty') && ring.borderTopStyle === 'solid' ? Number(Number(ring.opacity) > 0.5) : 0, line: Boolean(h.querySelector('[role="alert"]')), start: Boolean(h.querySelector('.cm-app')) }; }),
      // Until as many files came as that, and none more in a while.
      came: async (files) => { for (let i = 0; i < 80 && at.asked.length < files.size; i++) await p.waitForTimeout(100); await p.waitForTimeout(700); return eachOnce(at.asked, files); } };
  };
  const is = (got, want) => JSON.stringify(got) === JSON.stringify({ window: 1, sign: 0, line: false, start: false, ...want });
  const visits = [
    async () => {
      const { p, ctx, asked, errors, open, choose, start, rows, came, looks, over } = await hub();
      await p.waitForTimeout(7000);                    // longer than for who has used it (below)
      check('ahead: the page and the game are there, and nothing of a screen was fetched', asked.length === 0, namesOf(asked));
      await over();
      check('ahead: the mouse on its button: the start and what every screen needs, nothing more', await came(filesFor('hub-home')), namesOf(asked));
      check('ahead: and nothing opens', !(await isOpen(p, 'editor')));
      await open();
      check('ahead: Squad Hub opened: its start, and the list of players on its way', await start() && await came(filesFor('hub-home', 'hub-players')) && is(await looks(), { start: true }), namesOf(asked));
      await choose();
      check('ahead: the save opens', await rows());
      check('ahead: then the other tabs, each file once', await came(filesFor(...all)), namesOf(asked));
      const n = asked.length;
      for (const [tab, there] of [['scout', '#scout-filters'], ['managers', '#editor-managers .cm-app'], ['clubs', '#editor-clubs .cm-app'], ['planner', '#editor-planner .cm-app']]) { await p.click(`#editor-tab-${tab}`); await p.waitForSelector(there); }
      await p.click('#editor-home-button');
      await choose();
      await rows();
      check('ahead: each tab opened, and the save again: nothing is fetched a second time', asked.length === n, namesOf(asked.slice(n)));
      check('ahead: no error on the page', errors.length === 0, errors.join(' | '));
      await ctx.close();
    },
    async () => {
      const { p, ctx, asked, came, open, start } = await hub(() => {
        localStorage.setItem('cm0102-hub-used', '1');
        const look = setInterval(() => { if (window.__fake) { window.__from = Date.now(); clearInterval(look); } }, 20);
      });
      check('ahead: opened in this browser before: its start is fetched by itself', await came(filesFor('hub-home')), namesOf(asked));
      const after = asked[0]?.[1] - await p.evaluate(() => window.__from);
      check('ahead: not before the game has been quiet for a while', after > 3500, `${after} ms after its start`);
      await open();
      check('ahead: and is there', await start());
      await ctx.close();
    },
    async () => {
      const { p, ctx, errors, open, start, hold, looks } = await hub(), go = hold();
      await open();
      let waits = await looks();                       // the ring comes after 300 ms, on a busy machine with a later frame
      for (let i = 0; i < 100 && !waits.sign; i++) { await p.waitForTimeout(100); waits = await looks(); }
      check('ahead: its files on their way: the window with one sign, no line', is(waits, { sign: 1 }), JSON.stringify(waits));
      go();
      check('ahead: they come: the start, and the sign is gone', await start() && is(await looks(), { start: true }), JSON.stringify(await looks()));
      check('ahead: opened, it is known for the next visit', await p.evaluate(() => localStorage.getItem('cm0102-hub-used')) === '1');
      check('ahead: with no error', errors.length === 0, errors.join(' | '));
      await ctx.close();
    },
    async () => {
      const { p, ctx, errors, rows, came, asked, hold, open } = await hub(), go = hold();
      await open();
      await p.evaluate(() => { document.getElementById('editor-close').click(); document.getElementById('saves-open').click(); });
      await p.click('#saves-list button[data-more]');
      await p.click('#saves-list button[data-edit]');
      await p.waitForTimeout(700);
      check('ahead: a save chosen elsewhere while the start is still on its way: one line says so, with one ring',
        await p.evaluate(() => { const h = document.getElementById('editor-players'); return h.textContent.trim() === 'Opening the saved game…' && h.querySelectorAll('.spin').length === 1 && h.children.length === 1; }));
      go();
      check('ahead: its players come', await rows());
      check('ahead: the start does not, and the line is gone', await p.locator('#editor-home .cm-app').count() === 0 && await p.locator('#editor .cm-app').count() === 1 && await p.locator('#editor .cm-wait').count() === 0);
      check('ahead: and each file was fetched once', await came(filesFor(...all)), namesOf(asked));
      check('ahead: with no error', errors.length === 0, errors.join(' | '));
      await ctx.close();
    },
    async () => {
      const { at, p, ctx, errors, open, choose, start, rows, looks, over } = await hub();
      at.gone = /^\/app\//;
      await over();
      await p.waitForTimeout(700);
      check('ahead: the files do not come before the press: nothing is told', !/did not load/.test(await logOf(p)));
      await open();
      await p.waitForSelector('#editor-home [role="alert"]');
      check('ahead: Squad Hub opened without them: its start says so, with Try again', LOST.test(await p.locator('#editor-home [role="alert"]').textContent()) && is(await looks(), { line: true }) && await p.isVisible('#editor-home .app-again'));
      at.gone = /^\/app\/hub-players/;
      await p.click('#editor-home .app-again');
      check('ahead: they are there again: Try again brings the start', await start() && is(await looks(), { start: true }));
      await choose();
      await p.waitForSelector('#editor-players [role="alert"]');
      check('ahead: the save opened without the list: the line in its place', LOST.test(await p.locator('#editor-players [role="alert"]').textContent()) && await p.locator('#editor .cm-wait').count() === 0);
      at.gone = null;
      await p.click('#editor-players .app-again');
      check('ahead: Try again brings the players', await rows());
      check('ahead: no error of the page\'s own', errors.length === 0, errors.join(' | '));
      await ctx.close();
    },
    async () => {
      const { at, p, ctx, open, choose, start, rows } = await hub();
      at.down = true;
      await open();
      check('ahead: no connection when Squad Hub opened: the line', LOST.test(await p.locator('#editor-home [role="alert"]').textContent()));
      at.down = false;
      await p.click('#editor-home .app-again');
      check('ahead: it is back: Try again, a save chosen, its players', await start() && await choose().then(() => rows()));
      await ctx.close();
    },
    async () => {
      const { p, ctx, asked, open, choose, start, rows, came, over } = await hub(() => { localStorage.setItem('cm0102-hub-used', '1'); Object.defineProperty(Navigator.prototype, 'connection', { configurable: true, get: () => ({ saveData: true }) }); });
      await over();
      await p.waitForTimeout(7000);
      check('ahead: with data saving on nothing is fetched before the press', asked.length === 0, namesOf(asked));
      await open();
      check('ahead: then the start alone', await start() && await came(filesFor('hub-home')), namesOf(asked));
      await choose();
      check('ahead: and with a save the list of players', await rows() && await came(filesFor('hub-home', 'hub-players')), namesOf(asked));
      await ctx.close();
    },
  ];
  for (let i = 0; i < visits.length; i += 3) await Promise.all(visits.slice(i, i + 3).map((v) => v()));
}

try {
  // The parts side by side, each on an address and in a browser context of its own.
  await Promise.all([theScreen, onAPhone, failures, kept, notYet, smallNewGame, newRelease, fewerFiles, noCache, squadHub, ahead].filter((part) => !only || part.name === only).map((part) => part().catch((e) => check(`${part.name} ran to its end`, false, e.stack))));
} finally {
  await browser.close();
  await closeSite();
}
console.log(ok ? 'app check: all ok' : 'app check: FAILED');
process.exit(ok ? 0 : 1);
