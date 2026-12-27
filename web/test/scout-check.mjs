// The browser check of the Scout (scout.js, editor.js; web/README.md, "The Scout"): a saved game of ten players in
// the Editor, its Scout tab (web/app/src/hub/hub-scout.ts) for a free player (3 rows, the rest held back and not in the page, the invitation), a
// filter, a result opened (and Back on a phone), a member (every row, offline too), signed out (Sign in), and no
// Scout tab on a data set. /api/me is played by Playwright routes.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/scout-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { readFileSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { zipEntries, zipRead } from '../zip.js';
import { SaveGame } from '../savedit.js';
import { fakeDataSet, fakeSaveGame } from './fakes.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `scout-${name}.png`) }); } };

// The site, as the editor check makes it: the game's database as a small data set, the stand-in engine.
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-scout-check-'));
const game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const exe = Buffer.from('MZ the game');
writeFileSync(join(game, 'cm0102.exe'), exe);
const sha = (b) => createHash('sha256').update(b).digest('hex');
let manifest = `${sha(exe)}\t${exe.length}\tcm0102.exe\n`;
for (const [name, bytes] of Object.entries(fakeDataSet())) {
  writeFileSync(join(game, 'Data', name), bytes);
  manifest += `${sha(bytes)}\t${bytes.length}\tData/${name}\n`;
}
writeFileSync(join(tmp, 'manifest.tsv'), manifest);
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir: join(HERE, '../app/dist-check') });     // the Angular tabs: node web/build-app.mjs --check
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

// Ten players with names found nowhere else, PA 190 down to 181 (the order the Scout shows), Finishing apart.
const FIRST = ['Aurelio', 'Benedikt', 'Cassiano', 'Dorotheus', 'Eustachio', 'Florentin', 'Gaspard', 'Hilarion', 'Isidoro', 'Jovanni'];
const players = FIRST.map((first, i) => ({ first, second: 'Scoutson', ca: 120 + i, pa: 190 - i, gk: 1, born: [i < 2 ? 1983 : 1981, 1, 1], club: i === 2 ? -1 : 0, fill: 6 + i, nation: i === 3 || i === 7 ? 1 : 0 }));   // the first two are 18: Wonderkids; Dorotheus and Hilarion are French
// Two human managers, Klaus and Mike, with empty Short Lists (shortlist.js).
const saveBytes = await fakeSaveGame(players, { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Mike', second: 'Penzin' }],
  finance: { balance: 59516431, wageBill: 889495, topWage: 65497, thisYear: { 0x08: 19491130, 0x20: 33094379, 0x48: 5985625 }, lastYear: { 0x20: 51520409 } } });
const g = new SaveGame(saveBytes);
const finishing = g.players().map((p) => g.read(p.row).attrs.Finishing);
const MIN = [...finishing].sort((a, b) => b - a)[4];                       // five players reach it
const fifteenPlus = finishing.filter((v) => v >= MIN).length;
const NAMES = FIRST.map((f) => `${f} Scoutson`);

const ME = {
  free: { auth: true, user: { email: 'free@example.com', cloud: false }, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 },
  member: { auth: true, user: { email: 'member@example.com', cloud: true }, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 },
  out: { auth: true, user: null, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 },
};
const browser = await chromium.launch();
const errors = [];

// A page with /api/me answered as `me` (null: the request fails), the save in the user folder, the Editor on it.
async function editorOn(ctx, me, bytes = saveBytes) {
  await ctx.unroute('**/api/me').catch(() => {});
  await ctx.route('**/api/me', (r) => (me ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }) : r.abort()));
  // A member's cloud: nothing there (the sync finds no saves).
  await ctx.route('**/api/saves**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [], used: 0 }) }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  // The start box shows while game files are to be fetched; a later visit of the same browser starts at once.
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.evaluate((b) => window.Module.FS.writeFile('/user/Scouting 2001-07-29.sav', new Uint8Array(b)), Array.from(bytes));
  await p.click('#saves-open');
  await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-more]');   // Edit is in the row's ⋯ menu
  await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-edit]');
  await p.waitForSelector('#editor[open] .ed-row');
  return p;
}
// Scout chosen at once, while the save is still opening.
async function scoutWhileOpening(ctx, me) {
  const p = await editorOn(ctx, me);
  await p.click('#editor-close');
  await p.click('#saves-open');
  await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-more]');   // Edit is in the row's ⋯ menu
  await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-edit]');
  await p.click('#editor-tabs [data-pane="scout"]');
  return p;
}
const scoutTab = async (p) => { await p.click('#editor-tabs [data-pane="scout"]'); await p.waitForSelector('#scout-results .ed-row'); };
// Pressed, and drawn so: an Angular tab draws a moment after the press.
const press = async (b, on) => { await b.click(); await b.and(b.page().locator(`[aria-pressed="${on}"]`)).waitFor({ timeout: 5000 }).catch(() => {}); };
const rowNames = (p) => p.$$eval('#scout-results .ed-row b', (b) => b.map((x) => x.textContent));
const pageHtml = (p) => p.evaluate(() => document.documentElement.outerHTML);

try {
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.free);
    check('a saved game in the Editor: tabs Players, Scout, Planner, Managers, Clubs and Progress', (await p.$$eval('#editor-tabs [data-pane]:not([hidden])', (b) => b.map((x) => x.dataset.pane))).join() === 'players,scout,planner,managers,clubs,progress');
    await scoutTab(p);
    const shown = await rowNames(p), html = await pageHtml(p);
    check('free: the first 3 by potential, in full', shown.join() === NAMES.slice(0, 3).join(), shown.join());
    check('free: the rest held back, counted, with the invitation', /7 more players match/.test(await p.textContent('#scout-results'))
      && (await p.$$('#scout-results .scout-ghost')).length > 0 && (await p.textContent('#scout-invite')).trim() === 'Become a member', await p.textContent('#scout-results'));
    check('free: no held-back player is anywhere in the page', NAMES.slice(3).every((n) => !html.includes(n.split(' ')[0])), NAMES.slice(3).filter((n) => html.includes(n.split(' ')[0])).join());
    check('the Players list is empty while the Scout shows', (await p.$$('#editor-results .ed-row')).length === 0);
    check('a player with no club: his row says No club', /Cassiano Scoutson[\s\S]*No club/.test(await p.textContent('#scout-results')));
    // The tabs by the keys: arrows move between them, as tabs do.
    await p.focus('#editor-tabs [data-pane="scout"]');
    await p.keyboard.press('ArrowLeft');
    const left = await p.evaluate(() => ({ sel: document.querySelector('#editor-tabs [aria-selected="true"]')?.dataset.pane, focus: document.activeElement?.dataset?.pane }));
    await p.keyboard.press('ArrowRight');
    const right = await p.evaluate(() => ({ sel: document.querySelector('#editor-tabs [aria-selected="true"]')?.dataset.pane, focus: document.activeElement?.dataset?.pane,
      panel: document.getElementById(document.activeElement?.getAttribute('aria-controls') ?? '')?.getAttribute('role') }));
    check('the tabs: arrow keys choose and focus them; a tab names its panel', left.sel === 'players' && left.focus === 'players' && right.sel === 'scout' && right.focus === 'scout' && right.panel === 'tabpanel',
      JSON.stringify({ left, right }));
    await p.waitForSelector('#scout-results .ed-row');
    // A filter typed key by key searches once, after the pause.
    await p.evaluate(() => { window.__redraws = 0; new MutationObserver(() => { window.__redraws++; }).observe(document.getElementById('scout-results'), { childList: true }); });
    await p.selectOption('#scout-filters [data-attr="1"]', 'Pace');
    await p.waitForTimeout(500);
    await p.evaluate(() => { window.__redraws = 0; });
    await p.type('#scout-filters [data-min="1"]', '12', { delay: 60 });
    await p.waitForTimeout(500);
    const redraws = await p.evaluate(() => window.__redraws);
    check('a filter typed key by key searches once, after a pause', redraws === 1, `${redraws} redraws`);
    await p.fill('#scout-filters [data-min="1"]', '');
    await p.selectOption('#scout-filters [data-attr="1"]', '');
    await p.waitForTimeout(500);
    await p.selectOption('#scout-filters [data-attr="0"]', 'Finishing');
    await p.fill('#scout-filters [data-min="0"]', String(MIN));
    await p.waitForFunction((n) => new RegExp(`${n} more player`).test(document.getElementById('scout-results').textContent), fifteenPlus - 3, { timeout: 5000 }).catch(() => {});
    await shot(p, 'free-laptop');
    {
      const shownNow = await rowNames(p), htmlNow = await pageHtml(p);
      const out = NAMES.filter((n) => !shownNow.includes(n));
      check('after a filter: no player but the shown ones is anywhere in the page', out.every((n) => !htmlNow.includes(n.split(' ')[0])), out.filter((n) => htmlNow.includes(n.split(' ')[0])).join());
    }
    check(`a filter (Finishing ${MIN} or more) narrows the matches to ${fifteenPlus}`, new RegExp(`${fifteenPlus - 3} more player`).test(await p.textContent('#scout-results')), await p.textContent('#scout-results'));
    await p.click('#scout-results .ed-row');
    await p.waitForSelector('#editor-form [data-cf="Pace"]');
    check('a result opens the player\'s form', (await p.textContent('#editor-form h3')).includes('Scoutson'));
    // Apply in the Scout: the player read again in place, not the whole save (no "Reading the players").
    await p.evaluate(() => { window.__reread = false; new MutationObserver(() => { if (/Reading the players/.test(document.getElementById('scout-results').textContent)) window.__reread = true; })
      .observe(document.getElementById('scout-results'), { childList: true, subtree: true }); });
    await p.fill('[data-cf="pa"]', '199');
    await p.press('[data-cf="pa"]', 'Tab');
    await p.waitForTimeout(400);
    const after = await rowNames(p);
    check('Apply in the Scout: the matches follow at once, the save not read again', !(await p.evaluate(() => window.__reread)) && after.length > 0,
      `${after.join()} reread=${await p.evaluate(() => window.__reread)}`);
    // A language chosen with a player open: the Scout's filters in it too.
    const ageLabel = () => p.evaluate(() => document.querySelector('#scout-filters [data-k="ageMin"]').closest('.pair').previousElementSibling.textContent);
    const ageBefore = await ageLabel();   // the label of the age fields, wherever the rows above it are
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('de', { keep: false }); });
    await p.waitForTimeout(300);
    const ageAfter = [await ageLabel(), await p.evaluate(async () => (await import('/i18n.js')).t('Age'))];
    check('a language chosen with a player open: the Scout\'s filters change too', ageBefore === 'Age' && ageAfter[0] === ageAfter[1] && ageAfter[0] !== 'Age', JSON.stringify(ageAfter));
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('en', { keep: false }); });
    await p.click('#scout-invite');
    check('the invitation opens the Account dialog', await p.isVisible('#account[open]'));
    // The player joins while the Scout is open: the account changes (the sign-in window's message), the Scout shows all.
    await ctx.unroute('**/api/me');
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME.member) }));
    await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    await p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length > 3, null, { timeout: 8000 }).catch(() => {});
    check('the account becomes a member while the Scout is open: it shows every match at once, no invitation',
      (await rowNames(p)).length === fifteenPlus && !(await p.$('#scout-invite')), (await rowNames(p)).join());
    // The Wonderkids preset: 19 or younger, potential 180 or more, the other filters cleared, and it searches at once.
    if (await p.isVisible('#account[open]')) await p.click('#account-close');          // the invitation's dialog, from above
    await p.click('#scout-filters [data-preset="wonderkids"]');
    await p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length === 2, null, { timeout: 5000 }).catch(() => {});
    const preset = await p.evaluate(() => ({ age: document.querySelector('#scout-filters [data-k="ageMax"]').value,
      pa: document.querySelector('#scout-filters [data-k="paMin"]').value, attr: document.querySelector('#scout-filters [data-attr="0"]').value }));
    check('Wonderkids: 19 or younger with potential 180+, the other filters cleared, its two players',
      preset.age === '19' && preset.pa === '180' && preset.attr === '' && (await rowNames(p)).join() === NAMES.slice(0, 2).join(), JSON.stringify({ preset, rows: await rowNames(p) }));
    await shot(p, 'wonderkids');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await scoutWhileOpening(ctx, ME.free);
    await p.waitForSelector('#scout-results .ed-row', { timeout: 10000 }).catch(() => {});
    const html = await pageHtml(p);
    check('Scout chosen while the save opens: its matches show, and the hidden Players list stays empty',
      (await rowNames(p)).length === 3 && (await p.$$('#editor-results .ed-row')).length === 0 && NAMES.slice(3).every((n) => !html.includes(n.split(' ')[0])),
      `${(await rowNames(p)).length} matches, ${(await p.$$('#editor-results .ed-row')).length} in the Players list`);
    // A search typed in Players, then Scout before its pause ends: the Players list stays empty.
    await p.click('#editor-tabs [data-pane="players"]');
    await p.fill('#editor-search', 'scoutson');
    await p.click('#editor-tabs [data-pane="scout"]');
    await p.waitForTimeout(400);
    check('a search typed just before choosing Scout does not fill the hidden Players list', (await p.$$('#editor-results .ed-row')).length === 0);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const p = await editorOn(ctx, ME.free);
    await scoutTab(p);
    await p.selectOption('#scout-filters [data-attr="0"]', 'Finishing');
    await p.fill('#scout-filters [data-min="0"]', String(MIN));
    await p.waitForTimeout(600);
    await shot(p, 'free-phone');
    await p.click('#scout-results .ed-row');
    await p.waitForSelector('#editor-form [data-cf="Pace"]');
    await p.click('.ed-back');
    await p.waitForSelector('#scout-results .ed-row');
    check('phone: Back returns to the results, the filter kept', (await p.inputValue('#scout-filters [data-attr="0"]')) === 'Finishing'
      && (await p.inputValue('#scout-filters [data-min="0"]')) === String(MIN) && await p.isVisible('#scout-results'));
    await ctx.close();
  }
  // The same far down a league of 600 players, scrolled as a player does: the row in the middle of the list is the same one after
  // his form (a phone's way back) and after another tab (code review C351: the rows out of sight were squeezed).
  const league = await fakeSaveGame(Array.from({ length: 600 }, (_, i) => ({ first: `Player${String(i).padStart(3, '0')}`, second: 'Scoutson', ca: 1 + (i % 200), pa: 150, gk: 1, born: [1975, 1, 1], club: 0, fill: 10 })),
    { managers: [{ first: 'Klaus', second: 'Kastelmann' }] });
  // gap: with the gap between two rows at the top of the list, where no row is found at once.
  const small = { ...devices['iPhone 13'], viewport: { width: 320, height: 568 } };
  for (const [where, what, gap] of [['a computer', { viewport: { width: 1280, height: 720 } }], ['a computer, a gap at the top', { viewport: { width: 1280, height: 720 } }, true], ['a phone', devices['iPhone 13']], ['a narrow phone', small], ['a narrow phone, a gap at the top', small, true]]) {
    const ctx = await browser.newContext(what), p = await editorOn(ctx, ME.member, league), phone = !where.startsWith('a computer');
    await p.selectOption('#editor-league', { index: 1 });
    await p.waitForFunction(() => document.querySelectorAll('#editor-results .ed-row').length === 600);
    const middle = () => p.evaluate(() => { const rows = [...document.querySelectorAll('#editor-results .ed-row')], r = document.getElementById('editor-results').getBoundingClientRect(), y = (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2;
      return rows.findIndex((x) => x.getBoundingClientRect().bottom >= y); });
    const scroll = async () => { for (let i = 0; i < 30; i++) { await p.evaluate(() => { document.getElementById('editor-results').scrollTop += 600; }); await p.waitForTimeout(30); } };
    await scroll();
    if (gap) {
      const y = await p.evaluate(async () => {
        const el = document.getElementById('editor-results'), top = () => el.getBoundingClientRect().top, row = [...el.querySelectorAll('.ed-row')].find((r) => r.getBoundingClientRect().top > top());
        const hits = () => document.elementsFromPoint(el.getBoundingClientRect().left + 20, top() + 1), found = () => hits().some((x) => x !== el && el.contains(x));
        // Each try stops at another place of the gap: at some, CI's browser names a row all the same (code review C355).
        const stops = [3, 2.5, 3.5, 2, 2.75, 3.25, 2.25, 1.5];
        for (let n = 0; n < 3 * stops.length; n++) {
          if (n && !found()) { await new Promise((r) => { setTimeout(r, 100); }); if (!found()) return ''; }
          el.scrollTop += row.getBoundingClientRect().top - top() - stops[n % stops.length];
          await new Promise((r) => { setTimeout(r, 100); });
        }
        return `${hits().slice(0, 3).map((x) => `${x.tagName}#${x.id}.${x.className}`).join(' ')}; ${row.previousElementSibling.getBoundingClientRect().bottom - top()} to ${row.getBoundingClientRect().top - top()}`;
      });
      // A row named everywhere: then there is no gap for the page either (place.ts), and what follows is the check.
      console.log(`     Players on ${where}: ${y ? `a row is named at every stop: ${y}` : 'the gap is there'}`);
    }
    const was = await middle();
    if (phone) {
      await p.locator('#editor-results .ed-row').nth(was).tap();
      await p.waitForSelector('#editor-form [data-cf="ca"]');
      await p.tap('#editor-form .ed-back');
      await p.waitForTimeout(200);
      check(`Players on ${where}, far down a league: back from his form, the same row is in the middle`, was > 200 && await middle() === was, `${was}, ${await middle()}`);
    }
    await p.click('#editor-tab-scout');
    await p.waitForSelector('#scout-results .ed-row');
    await p.click('#editor-tab-players');
    await p.waitForFunction(() => document.querySelectorAll('#editor-results .ed-row').length === 600);
    await p.waitForTimeout(200);
    const now = await middle(), sizes = await p.$$eval('#editor-results .ed-row', (rows) => [...new Set(rows.map((r) => r.getBoundingClientRect().height))]);
    check(`Players on ${where}, far down a league: back from the Scout, the same row is in the middle`, was > 200 && now === was, `${was}, ${now}; heights ${sizes.join(', ')}`);
    await ctx.close();
  }
  // A list keeps its place after another tab (code review C345): the list itself scrolls on a computer, the Scout's whole tab on a phone.
  const twelve = await fakeSaveGame(undefined, { managers: Array.from({ length: 12 }, (_, i) => ({ first: `Klaus${i}`, second: 'Kastelmann' })) });
  for (const [where, what, tab, sel, row, bytes] of [['Scout, another tab and back, on a computer', { viewport: { width: 1280, height: 420 } }, 'scout', '#scout-results', '#scout-results .ed-row', saveBytes],
    ['Scout, another tab and back, on a phone', devices['iPhone 13'], 'scout', '#editor-scout', '#scout-results .ed-row', saveBytes],
    ['Players, another tab and back', { viewport: { width: 1280, height: 420 } }, 'players', '#editor-results', '#editor-results .ed-row', saveBytes],
    ['Staff, another tab and back', { viewport: { width: 1280, height: 420 } }, 'managers', '#editor-managers', '#managers-results .ed-row', twelve]]) {
    const ctx = await browser.newContext(what);
    const p = await editorOn(ctx, ME.member, bytes);
    const down = () => p.$eval(sel, (el) => Math.round(el.scrollTop));
    await p.click(`#editor-tab-${tab}`);
    await p.waitForSelector(row);
    await p.$eval(sel, (el) => { el.scrollTop = 60; });
    const was = await down();
    await p.waitForTimeout(100);
    await p.click('#editor-tab-planner');
    await p.waitForSelector('#editor-planner .cm-app');
    await p.click(`#editor-tab-${tab}`);
    await p.waitForSelector(row);
    await p.waitForTimeout(100);
    check(`${where}: the list is where it was`, was > 20 && await down() === was, `${was}, ${await down()}`);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    let p = await editorOn(ctx, ME.member);
    await scoutTab(p);
    await shot(p, 'member-laptop');
    check('a member: every match, no invitation', (await rowNames(p)).length === 10 && !(await p.$('#scout-invite')));
    await p.close();
    p = await editorOn(ctx, null);
    await scoutTab(p);
    check('a member offline (/api/me fails): every match still (the kept answer)', (await rowNames(p)).length === 10);
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.out);
    await scoutTab(p);
    check('signed out: the invitation\'s button is Sign in', (await p.textContent('#scout-invite')).trim() === 'Sign in');
    await p.click('#editor-home-button');
    await p.fill('#editor-new-name', 'Scout set');
    await p.click('#editor-new');
    await p.waitForSelector('#editor .ed-row', { timeout: 30000 });
    check('a data set: no Scout tab (its tabs: Players, Create club and Create player)', !(await p.isVisible('#editor-tab-scout'))
      && (await p.$$eval('#editor-tabs [data-pane]:not([hidden])', (b) => b.map((x) => x.dataset.pane))).join() === 'players,ownclub,ownplayer');
    await ctx.close();
  }
  {
    // A first visit offline: the account not known, nothing kept. 3 matches, the count, and no button (the Account
    // dialog would be empty).
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, null);
    await scoutTab(p);
    check('the account not known, nothing kept: 3 matches, the count, no button', (await rowNames(p)).length === 3
      && /7 more players match/.test(await p.textContent('#scout-results')) && !(await p.$('#scout-invite')));
    await ctx.close();
  }
  // ---- Scout to shortlist (shortlist.js): a member puts a found player on a manager's Short List. ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await scoutTab(p);
    await p.waitForSelector('#scout-filters [data-sl-manager]', { timeout: 10000 }).catch(() => {});
    const options = await p.$$eval('#scout-filters [data-sl-manager] option', (o) => o.map((x) => x.textContent));
    check('two managers: "Shortlist for" names them both', options.join() === 'Klaus Kastelmann,Mike Penzin', options.join());
    const star = (i) => p.locator('#scout-results .scout-item').nth(i).locator('.sl-star');
    await press(star(0), true);
    check('a star puts the player on Klaus\'s shortlist, a change to save', await star(0).getAttribute('aria-pressed') === 'true'
      && /\(1 changed\)/.test(await p.textContent('#editor-save')), `${await star(0).getAttribute('aria-pressed')} ${await p.textContent('#editor-save')}`);
    await p.selectOption('#scout-filters [data-sl-manager]', { label: 'Mike Penzin' });
    await p.waitForTimeout(300);
    check('Mike\'s shortlist is his own: the star is off', await star(0).getAttribute('aria-pressed') === 'false');
    await press(star(1), true);
    await press(star(1), false);
    check('a second click takes him off again: no change left for Mike', await star(1).getAttribute('aria-pressed') === 'false'
      && /\(1 changed\)/.test(await p.textContent('#editor-save')), await p.textContent('#editor-save'));
    // The player's panel says it too.
    await p.locator('#scout-results .scout-item').nth(0).locator('.ed-row').click();
    await p.waitForSelector('#editor-shortlist:not([hidden])');
    check('the panel, for Mike: + Shortlist', (await p.textContent('#editor-shortlist')).trim() === '+ Shortlist', await p.textContent('#editor-shortlist'));
    // Saved, then read from the file: it holds Klaus's list.
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 });
    const bytes = await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')));
    const { scoutManager } = await import('../shortlist.js');
    const lists = scoutManager(new SaveGame(new Uint8Array(bytes)));
    const first = g.players().find((x) => x.name === NAMES[0]);
    check('saved: the file has him on Klaus\'s Short List, none on Mike\'s', [...lists.ids(lists.managers[0].id)].join() === String(first.row)
      && lists.ids(lists.managers[1].id).size === 0, JSON.stringify([[...lists.ids(lists.managers[0].id)], [...lists.ids(lists.managers[1].id)]]));
    await shot(p, 'shortlist');
    await ctx.close();
  }
  // ---- A player as the GK editor shows him (savedit.js readMore/writeMore): details, personality, contract ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.click('#editor-tabs [data-pane="players"]');
    const him = g.players()[1];
    await p.fill('#editor-search', him.name);
    // The list follows the search: the row clicked is his once it is the only one.
    await p.waitForFunction((n) => [...document.querySelectorAll('#editor-results .ed-row b')].map((b) => b.textContent).join() === n, him.name, { timeout: 10000 });
    await p.locator('#editor-results .ed-row').first().click();
    await p.waitForSelector('#editor-form [data-form-tab="contract"]', { timeout: 10000 }).catch(() => {});
    check('a player: the row clicked opens his form', (await p.textContent('#editor-player')).trim() === him.name, await p.textContent('#editor-player'));
    const tab = async (k) => { const b = `#editor-form [data-form-tab="${k}"]`; await p.click(b); await p.waitForSelector(`${b}[aria-selected="true"]`); };
    // Whose shortlist and scouts the two buttons are: a line under them; with two human managers, a choice of them.
    await p.waitForSelector('#editor-for-manager', { timeout: 10000 }).catch(() => {});
    check('a player: under his buttons, the manager they are for, a choice of the two', (await p.$$eval('#editor-for-manager option', (o) => o.map((x) => x.textContent))).join() === 'Klaus Kastelmann,Mike Penzin'
      && await p.inputValue('#editor-for-manager') === String(g.players().length + 1), await p.$eval('#editor-for', (e) => e.outerHTML).catch(() => 'none'));
    await p.selectOption('#editor-for-manager', { label: 'Mike Penzin' });
    check('a player: Mike chosen there, both buttons are for Mike, and the Scout tab follows', await p.getAttribute('#editor-shortlist', 'title') === 'The shortlist of Mike Penzin'
      && await p.getAttribute('#editor-scoutreq', 'title') === 'The scouts of Mike Penzin'
      && await p.evaluate(() => localStorage.getItem('cm0102-shortlist-manager:Scouting 2001-07-29.sav')) === String(g.players().length + 2));
    await p.selectOption('#editor-for-manager', { label: 'Klaus Kastelmann' });
    check('a player: his form in GK\'s tabs, Details first, one tab shown', (await p.$$eval('#editor-form [data-form-tab]', (b) => b.map((x) => x.dataset.formTab))).join() === 'details,attributes,personality,contract,unhappiness,loan'
      && await p.isVisible('#editor-form [data-cf="nation"]') && !(await p.isVisible('#editor-form [data-cf="wage"]')));
    const caps = await p.inputValue('#editor-form [data-cf="caps"]');
    await tab('contract');
    const wage = await p.inputValue('#editor-form [data-cf="wage"]');
    await tab('personality');
    check('a player: his contract, personality and details in the form', wage === g.read(him.row).more.contract.wage.toLocaleString('en')
      && await p.inputValue('#editor-form [data-cf="Ambition"]') === String(g.read(him.row).more.personality.Ambition) && caps === '5', `${wage}, ${caps}`);
    await tab('attributes');
    const highColour = () => p.$eval('#editor-form .ed-attrs input[data-band="high"]', (i) => getComputedStyle(i).color);
    const green = await highColour();
    await p.selectOption('#ed-colours', 'red');
    check('a player: Red for the best paints the high values red, and stays chosen', await highColour() === 'rgb(255, 90, 79)' && green !== 'rgb(255, 90, 79)'
      && await p.evaluate(() => localStorage.getItem('cm0102-attribute-colours')) === 'red', `${green} -> ${await highColour()}`);
    await p.selectOption('#ed-colours', 'green');
    await tab('details');
    await p.selectOption('#editor-form [data-cf="nation"]', '1');
    await p.fill('#editor-form [data-cf="k:percent"]', '100');
    await p.locator('#editor-form [data-cf="k:percent"]').dispatchEvent('change');
    await p.selectOption('#editor-form [data-cf="k:state"]', { label: 'Exhausted' });
    await tab('personality');
    await p.fill('#editor-form [data-cf="Ambition"]', '20');
    await p.locator('#editor-form [data-cf="Ambition"]').dispatchEvent('change');
    await p.fill('#editor-form [data-pick="favClubs:1"]', 'ital');
    await p.waitForSelector('#club-picks option', { state: 'attached' });
    check('a player: a preference box offers the clubs that match', (await p.$$eval('#club-picks option', (o) => o.map((x) => x.value))).join() === 'Italy (Italy)');
    await p.fill('#editor-form [data-pick="favClubs:1"]', 'Italy (Italy)');
    await p.locator('#editor-form [data-pick="favClubs:1"]').dispatchEvent('change');
    await tab('unhappiness');
    await p.check('#editor-form [data-cf="g:256"]');
    await tab('contract');
    await p.fill('#editor-form [data-cf="wage"]', '75000');
    await p.locator('#editor-form [data-cf="wage"]').dispatchEvent('change');
    // Money as a person types it: a click selects the plain digits, the typing replaces them, Tab shows 5,000,000.
    await p.click('#editor-form [data-cf="fee"]');
    await p.keyboard.type('5000000');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    check('a player: money typed in a box replaces it, and shows with separators', await p.inputValue('#editor-form [data-cf="fee"]') === '5,000,000',
      await p.inputValue('#editor-form [data-cf="fee"]'));
    await p.check('#editor-form [data-cf="listed"]');
    await p.fill('#editor-form [data-cf="goalBonus"]', '3000');
    await p.locator('#editor-form [data-cf="goalBonus"]').dispatchEvent('change');
    check('a player: the changes count as one changed player', /\(1 changed\)/.test(await p.textContent('#editor-save')), await p.textContent('#editor-save'));
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 });
    const saved = new SaveGame(new Uint8Array(await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')))));
    const m = saved.read(him.row).more;
    check('a player: saved, the file has his new nation, ambition, wage and listing', m.nation === 1 && m.personality.Ambition === 20
      && m.contract.wage === 75000 && m.contract.listed === true && m.contract.goalBonus === 3000 && m.contract.fee === 5000000 && m.prefs.favClubs.join() === '0,1,-1'
      && (m.contract.grievances & 0x100) !== 0 && m.condition.percent === 100 && m.condition.state === 'exhausted', JSON.stringify([m.nation, m.personality.Ambition, m.contract]));
    // Another one chosen while a box has the focus (Safari and a screen reader can leave it there): the number typed is never his (C346).
    {
      await p.fill('#editor-search', '');
      await p.waitForFunction(() => document.querySelectorAll('#editor-results .ed-row').length > 1);
      const box = '#editor-form [data-cf="caps"]', [one, two] = await p.$$eval('#editor-results .ed-row', (b) => b.map((x) => x.dataset.row));
      const choose = async (row) => { await p.$eval(`#editor-results [data-row="${row}"]`, (b) => b.click()); await p.waitForTimeout(200); };
      await choose(two);
      await tab('details');
      const his = await p.inputValue(box);
      await choose(one);
      await p.click(box);
      await p.keyboard.press('ControlOrMeta+a');
      await p.keyboard.type('91');
      await choose(two);
      const shows = await p.inputValue(box);
      await p.keyboard.press('Tab');
      await p.waitForTimeout(200);
      check('a player: another one chosen with the focus still in a box: his own number, not the one typed', his !== '91' && shows === his && await p.inputValue(box) === his, `${his}: ${shows}, ${await p.inputValue(box)}`);
    }
    // Another tab of Squad Hub empties the right-hand panel: his form does not stay under Clubs, nor come back.
    await p.click('#editor-tabs [data-pane="clubs"]');
    const emptyClubs = (await p.textContent('#editor-form')).trim() === '';
    await p.click('#editor-tabs [data-pane="players"]');
    check('another tab empties the right-hand panel', emptyClubs && (await p.textContent('#editor-form')).trim() === '');
    await ctx.close();
  }

  // ---- Clubs (web/app/src/hub/hub-clubs.ts, savedit.js clubFinances): a club's finances, a member's ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.click('#editor-tabs [data-pane="clubs"]');
    await p.fill('#clubs-search', 'juv');
    await p.waitForSelector('#clubs-results [data-club]', { timeout: 10000 }).catch(() => {});
    check('Clubs: a search finds the club', (await p.$$eval('#clubs-results [data-club]', (b) => b.map((x) => x.textContent.trim()))).join() === 'Juventus');
    await p.click('#clubs-results [data-club]');
    await p.waitForSelector('#editor-form [data-fin]', { timeout: 10000 }).catch(() => {});
    check('Clubs: the finances open in the right-hand panel, the club list stays', /Juventus/.test(await p.textContent('#editor-form h3'))
      && await p.locator('#clubs-results [data-club]').count() === 1);
    const fin = await p.$$eval('#editor-form [data-fin]', (v) => Object.fromEntries(v.map((x) => [x.dataset.fin, x.textContent.replace(/[^0-9-]/g, '')])));
    check('Clubs: the balance, the wage bill, the top wage, and this and last year\'s lines', fin.balance === '59516431' && fin.wageBill === '889495'
      && fin.topWage === '65497' && fin['thisYear.sold'] === '19491130' && fin['thisYear.wages'] === '33094379' && fin['lastYear.wages'] === '51520409', JSON.stringify(fin));
    // The club's record, and a change of the balance and the reputation saved with the game file.
    // The field system: money right-aligned as every number; a Kits label clear of its colour box, in English and German.
    check('Clubs: money right-aligned', await p.$eval('#editor-form [data-cf="balance"]', (i) => getComputedStyle(i).textAlign) === 'right');
    const kitsClear = () => p.$$eval('#editor-form .kits label', (ls) => ls.every((l) => { const s = l.querySelector('span').getBoundingClientRect(), b = l.querySelector('select').getBoundingClientRect();
      return s.right <= b.left + 0.5 && l.querySelector('span').scrollWidth <= l.querySelector('span').clientWidth + 1; }));
    const kitsEn = await kitsClear();
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('de', { keep: false }); });
    check('a language chosen with a club open: the club in it, not a new player\'s form', await p.waitForFunction(() => /Ausweich/.test(document.getElementById('editor-form').textContent)
      && document.querySelector('#editor-form h3')?.textContent === 'Juventus', null, { timeout: 5000 }).then(() => true, () => false), (await p.textContent('#editor-form')).slice(0, 60));
    await p.locator('#clubs-results [data-club]').first().click();
    await p.waitForFunction(() => /Ausweich/.test(document.getElementById('editor-form').textContent));
    check('Clubs: every Kits label clear of its colour box, in English and German', kitsEn && await kitsClear(),
      JSON.stringify(await p.$$eval('#editor-form .kits label span', (s) => s.map((x) => [x.textContent, x.scrollWidth, x.clientWidth]))));
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('en', { keep: false }); });
    await p.locator('#clubs-results [data-club]').first().click();
    await p.waitForFunction(() => /Third shirt/.test(document.getElementById('editor-form').textContent));
    check('Clubs: the record: reputation and training facilities as the file has them', await p.inputValue('#editor-form [data-cf="reputation"]') === '9200'
      && await p.inputValue('#editor-form [data-cf="training"]') === '18' && await p.inputValue('#editor-form [data-cf="balance"]') === '59,516,431', await p.inputValue('#editor-form [data-cf="balance"]'));
    for (const [k, v] of [['balance', '90000000'], ['reputation', '9900']]) {
      await p.fill(`#editor-form [data-cf="${k}"]`, v);
      await p.locator(`#editor-form [data-cf="${k}"]`).dispatchEvent('change');
    }
    await p.selectOption('#editor-form [data-cf="matchDay"]', '3');
    await p.selectOption('#editor-form [data-kit="awayBack"]', '0');
    await p.fill('#editor-form [data-cf="capacity"]', '70000');
    await p.locator('#editor-form [data-cf="capacity"]').dispatchEvent('change');
    await p.fill('#editor-form [data-pick="rivals:0"]', 'ital');
    await p.waitForSelector('#club-picks option', { state: 'attached', timeout: 10000 }).catch(() => {});
    check('Clubs: a rival\'s box offers the clubs that match', (await p.$$eval('#club-picks option', (o) => o.map((x) => x.value))).join() === 'Italy (Italy)',
      await p.$$eval('#club-picks option', (o) => o.map((x) => x.value).join()));
    await p.fill('#editor-form [data-pick="rivals:0"]', 'Italy (Italy)');
    await p.locator('#editor-form [data-pick="rivals:0"]').dispatchEvent('change');
    check('Clubs: the favourite shown by name, the stadium and its city', await p.inputValue('#editor-form [data-pick="favourites:0"]') === `${g.players().find((x) => x.row === 1).name} (Juventus)`
      && /Stadio delle Alpi/.test(await p.textContent('#editor-form')) && /Turin/.test(await p.textContent('#editor-form')), await p.inputValue('#editor-form [data-pick="favourites:0"]'));
    check('Clubs: the new balance in the finances, one change of the save', (await p.textContent('#editor-form [data-fin="balance"]')).replace(/[^0-9-]/g, '') === '90000000'
      && /\(1 changed\)/.test(await p.textContent('#editor-save')), await p.textContent('#editor-save'));
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 });
    const saved = new SaveGame(new Uint8Array(await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')))));
    const { clubInfo, clubFinances } = await import('../savedit.js');
    const j = clubInfo(saved, 0);
    check('Clubs: saved, the file has the new balance, reputation, match day, kit, rival and capacity', clubFinances(saved, 0)?.balance === 90000000
      && j?.reputation === 9900 && j.matchDay === 3 && j.kit.awayBack === 0 && j.rivals[0] === 1 && j.stadium.capacity === 70000,
      JSON.stringify([clubFinances(saved, 0)?.balance, j?.reputation, j?.matchDay, j?.kit, j?.rivals, j?.stadium?.capacity]));
    // Typed by keys, one box after another: what is typed replaces what a box had, also in a box that got the focus before the
    // change of the one before it was drawn (review C341: it was added to the old amount).
    const cf = (k) => `#editor-form [data-cf="${k}"]`, reads = (k) => p.inputValue(cf(k));
    await p.waitForTimeout(300);
    for (const pause of [0, 300]) {
      await p.click(cf('balance'));
      await p.keyboard.type('5000000');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(pause);
      await p.keyboard.type('80000');
      await p.click(cf('balance'));
      await p.waitForTimeout(pause);
      await p.keyboard.type('7000000');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(pause);
      await p.keyboard.type('8000000');
      await p.click(cf('wageLimit'));
      await p.waitForTimeout(pause);
      await p.keyboard.type('90000');
      await p.click(cf('reputation'), { clickCount: 3 });
      await p.keyboard.type('4321');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(pause);
      await p.keyboard.type('5000');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(300);
      check(`Clubs: typed by keys, box after box, ${pause} ms between: each has what was typed`, [await reads('balance'), await reads('wageLimit'), await reads('reputation')].join() === '8,000,000,90,000,5000'
        && (await p.textContent('#editor-form [data-fin="balance"]')).trim() === '8,000,000', [await reads('balance'), await reads('wageLimit'), await reads('reputation')].join(' | '));
    }
    // An amount, Enter and a click into the same box: what is typed then replaces it too (C341, by mouse).
    await p.click(cf('balance'));
    await p.keyboard.type('7000000');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(300);
    await p.click(cf('balance'));
    await p.keyboard.type('8100000');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(300);
    check('Clubs: an amount, Enter, a click into the box, another amount: that one', await reads('balance') === '8,100,000', await reads('balance'));
    // Another club chosen while a box has the focus (Safari and a screen reader can leave it there): the number typed is never the
    // next one's (C346).
    const found = await p.inputValue('#clubs-search');
    await p.fill('#clubs-search', 't');
    await p.waitForFunction(() => document.querySelectorAll('#clubs-results [data-club]').length > 1);
    const [first, second] = await p.$$eval('#clubs-results [data-club]', (b) => b.map((x) => x.dataset.club));
    const openClub = async (id) => { await p.click(`#clubs-results [data-club="${id}"]`); await p.waitForTimeout(200); };
    await openClub(second);
    const itsOwn = await reads('reputation');
    await openClub(first);
    await p.click(cf('reputation'));
    await p.keyboard.type('1234');
    await p.$eval(`#clubs-results [data-club="${second}"]`, (b) => b.click());
    await p.waitForTimeout(200);
    const shows = await reads('reputation');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    check('Clubs: another club chosen with the focus still in a box: its own number, not the one typed', itsOwn !== '1234' && shows === itsOwn && await reads('reputation') === itsOwn, `${itsOwn}: ${shows}, ${await reads('reputation')}`);
    await p.fill('#clubs-search', found);
    await p.waitForTimeout(200);
    await openClub(second);
    // A negative balance in Swedish (written with U+2212, the minus sign): a click into the box and out again, with no
    // edit, keeps it negative; saved and the save opened again, the file and the box are -1,234,567.
    const minus = '\u22121\u00a0234\u00a0567';
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('sv', { keep: false }); });
    await p.click('#editor-form [data-cf="balance"]');
    await p.keyboard.type('-1234567');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    check('Clubs, Swedish: a negative balance shows with the minus sign', await p.inputValue('#editor-form [data-cf="balance"]') === minus,
      JSON.stringify(await p.inputValue('#editor-form [data-cf="balance"]')));
    await p.click('#editor-form [data-cf="balance"]');
    const focused = await p.inputValue('#editor-form [data-cf="balance"]');
    await p.keyboard.press('Tab');
    await p.waitForTimeout(200);
    check('Clubs, Swedish: focus and blur without an edit keep it negative', focused === '-1234567' && await p.inputValue('#editor-form [data-cf="balance"]') === minus,
      JSON.stringify([focused, await p.inputValue('#editor-form [data-cf="balance"]')]));
    await p.click('#editor-save');
    await p.waitForFunction(() => /Spar|Saved|sparad|lagrad/i.test(document.getElementById('editor-note').textContent) && !document.getElementById('editor-save').offsetParent, null, { timeout: 15000 }).catch(() => {});
    const again = new SaveGame(new Uint8Array(await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')))));
    await p.click('#editor-close');
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-more]');   // Edit is in the row's ⋯ menu
    await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-edit]');
    await p.waitForSelector('#editor[open] .ed-row');
    // The tab reads the save's finances first, then draws its search box. Until then the box of the save opened before is
    // there: what is typed into that one while it is replaced is lost, so the search waits for the new one.
    await p.evaluate(() => document.getElementById('clubs-search')?.setAttribute('data-before', ''));
    await p.click('#editor-tabs [data-pane="clubs"]');
    await p.waitForFunction(() => document.querySelector('#clubs-search:not([data-before])') && document.getElementById('clubs-results'));
    await p.fill('#clubs-search', 'juv');
    await p.waitForFunction(() => document.getElementById('clubs-search')?.value === 'juv' && document.querySelector('#clubs-results [data-club]'));
    await p.locator('#clubs-results [data-club]').first().click();
    await p.waitForSelector('#editor-form [data-cf="balance"]');
    check('Clubs, Swedish: saved and opened again, the file and the box hold -1,234,567', clubFinances(again, 0)?.balance === -1234567
      && await p.inputValue('#editor-form [data-cf="balance"]') === minus, JSON.stringify([clubFinances(again, 0)?.balance, await p.inputValue('#editor-form [data-cf="balance"]')]));
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('en', { keep: false }); });
    await ctx.close();
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const free = await editorOn(c2, ME.free);
    await free.click('#editor-tabs [data-pane="clubs"]');
    await free.waitForSelector('#clubs-invite', { timeout: 10000 }).catch(() => {});
    await free.waitForTimeout(400);                                   // what must not be there would have come by now
    check('Clubs, a free player: no figures, the Membership invitation', await free.locator('#clubs-invite').count() === 1 && await free.locator('#editor [data-cf]').count() === 0
      && await free.locator('#clubs-search').count() === 0);
    await c2.close();
  }
  // ---- Managers (savedit.js managerAttributes): each human manager's twelve attributes, a member's ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.click('#editor-tabs [data-pane="managers"]');
    await p.waitForSelector('#editor-managers [data-mgr]', { timeout: 10000 }).catch(() => {});
    const names = await p.$$eval('#editor-managers [data-mgr] b', (h) => h.map((x) => x.textContent.trim()));
    check('Managers: a row for each human manager on the left', names.join() === 'Klaus Kastelmann,Mike Penzin', names.join());
    await p.locator('#editor-managers [data-mgr]').first().click();
    await p.waitForSelector('#editor-form [data-cf="Motivating"]', { timeout: 10000 }).catch(() => {});
    check('Managers: his attributes open in the right-hand panel', /Klaus Kastelmann/.test(await p.textContent('#editor-form h3')));
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('de', { keep: false }); });
    check('a language chosen with a manager open: his panel in it', await p.waitForFunction(() => /Klaus Kastelmann/.test(document.querySelector('#editor-form h3')?.textContent)
      && /Taktik/.test(document.getElementById('editor-form').textContent), null, { timeout: 5000 }).then(() => true, () => false), (await p.textContent('#editor-form')).slice(0, 60));
    await p.evaluate(async () => { const m = await import('/i18n.js'); await m.setLanguage('en', { keep: false }); });
    await p.waitForFunction(() => document.querySelector('#editor-form [data-cf="Motivating"]') && /Tactical/.test(document.getElementById('editor-form').textContent));
    const klaus = await p.$$eval('#editor-form .ed-attrs:not(:last-child) [data-cf]', (v) => Object.fromEntries(v.map((x) => [x.dataset.cf, x.value])));
    check('Managers: the twelve attributes, Adaptability and Determination from the staff row, a relative one rated',
      Object.keys(klaus).length === 12 && klaus.Adaptability === '12' && klaus.Determination === '14' && klaus['Tactical Knowledge'] === '20', JSON.stringify(klaus));
    check('Managers: the search and the Players list are hidden', !(await p.isVisible('#editor-search')) && !(await p.isVisible('#editor-results')));
    // A search finds a manager; a change of an attribute is saved with the game file, as the game rates it.
    await p.selectOption('#managers-job', '5');
    await p.waitForTimeout(200);
    check('Staff: a job lists its staff best first, with club and job', (await p.$$eval('#managers-results [data-mgr] b', (b) => b.length)) === 2
      && /Manager$/.test((await p.textContent('#managers-results [data-mgr] span')).trim()), await p.textContent('#managers-results'));
    await p.selectOption('#managers-job', '');
    // Another one chosen while a box has the focus (Safari and a screen reader can leave it there): the number typed is never his (C346).
    {
      await p.selectOption('#managers-job', '');
      await p.waitForFunction(() => document.querySelectorAll('#managers-results [data-mgr]').length > 1);
      const box = '#editor-form [data-cf="Motivating"]', [one, two] = await p.$$eval('#managers-results [data-mgr]', (b) => b.map((x) => x.dataset.mgr));
      const choose = async (id, by = (b) => b.click()) => { await p.$eval(`#managers-results [data-mgr="${id}"]`, by); await p.waitForTimeout(200); };
      await choose(two);
      const his = await p.inputValue(box), typed = his === '11' ? '12' : '11';
      await choose(one);
      const was = await p.inputValue(box);
      await p.click(box);
      await p.keyboard.press('ControlOrMeta+a');
      await p.keyboard.type(typed);
      await choose(two);
      const shows = await p.inputValue(box);
      await p.keyboard.press('Tab');
      await p.waitForTimeout(200);
      check('Staff: another one chosen with the focus still in a box: his own number, not the one typed', shows === his && await p.inputValue(box) === his, `${his}: ${shows}, ${await p.inputValue(box)}`);
      await choose(one);
      check('Staff: the number typed is his for whom it was typed', await p.inputValue(box) === typed, await p.inputValue(box));
      if (await p.inputValue(box) !== was) { await p.fill(box, was); await p.press(box, 'Tab'); await p.waitForTimeout(200); }
    }
    await p.fill('#managers-search', 'penzin');
    await p.waitForTimeout(300);
    check('Managers: a search finds any manager', (await p.$$eval('#managers-results [data-mgr] b', (b) => b.map((x) => x.textContent))).join() === 'Mike Penzin');
    await p.click('#managers-results [data-mgr]');
    await p.waitForSelector('#editor-form [data-cf="Motivating"]');
    const his = async (tab) => { const b = `#editor-form [data-form-tab="${tab}"]`; await p.click(b); await p.waitForSelector(`${b}[aria-selected="true"]`); };
    await his('details');
    const noPlayer = await p.locator('#editor-form [data-cf="nation"]').count() === 1 && await p.locator('#editor-form [data-cf="value"], #editor-form .ticks').count() === 0;
    await his('personality');
    check('Managers: his details and personality in tabs of their own, no player fields', noPlayer && await p.locator('#editor-form [data-cf="Ambition"]').count() === 1
      && await p.locator('#editor-form [data-cf="Adaptability"]').count() === 0);
    await his('attributes');
    await p.fill('#editor-form [data-cf="Motivating"]', '7');
    await p.locator('#editor-form [data-cf="Motivating"]').dispatchEvent('change');
    await p.fill('#editor-form [data-cf="Attacking"]', '18');
    await p.locator('#editor-form [data-cf="Attacking"]').dispatchEvent('change');
    await p.selectOption('#editor-form [data-cf="formation"]', '6');
    // A human manager's name (savedit.js writeManagerName): his own name rows; a blank one is refused.
    const mn = (k) => p.inputValue(`#editor-form [data-cf="${k}"]`);
    check('Managers: a human manager\'s name, first name and surname', (await mn('first')) === 'Mike' && (await mn('second')) === 'Penzin', `${await mn('first')} ${await mn('second')}`);
    await p.fill('#editor-form [data-cf="second"]', '  ');
    await p.locator('#editor-form [data-cf="second"]').dispatchEvent('change');
    check('Managers: a blank surname is refused, the name as it was', (await mn('second')) === 'Penzin' && /first name and a surname/.test(await p.textContent('#editor-note')),
      await p.textContent('#editor-note'));
    await p.fill('#editor-form [data-cf="first"]', 'Jamie');
    await p.locator('#editor-form [data-cf="first"]').dispatchEvent('change');
    await p.fill('#editor-form [data-cf="second"]', 'Example');
    await p.locator('#editor-form [data-cf="second"]').dispatchEvent('change');
    check('Managers: renamed, the heading and his row say so', (await p.textContent('#editor-form h3')).trim() === 'Jamie Example'
      && (await p.$$eval('#managers-results [data-mgr] b', (b) => b.map((x) => x.textContent))).join() === 'Jamie Example', await p.textContent('#editor-form h3'));
    await p.click('#managers-results [data-mgr]');
    await p.waitForSelector('#editor-form [data-cf="first"]');
    check('Managers: opened again, the new name', (await mn('first')) === 'Jamie' && (await mn('second')) === 'Example');
    // The staff search follows the rename at once, the save not read again (owner's review, 8 December 2026).
    // The list is drawn in the frame after the typing.
    const staffFound = async (text) => { await p.fill('#managers-search', text); await p.evaluate(() => new Promise((r) => { requestAnimationFrame(() => setTimeout(r)); })); return p.$$eval('#managers-results [data-mgr] b', (b) => b.map((x) => x.textContent)); };
    const byNew = await staffFound('jamie'), byOld = await staffFound('penzin'), other = await staffFound('kastelmann');
    check('Managers: the staff search finds the new name, not the old one; the other manager as he was',
      byNew.join() === 'Jamie Example' && byOld.length === 0 && other.join() === 'Klaus Kastelmann', JSON.stringify({ byNew, byOld, other }));
    await p.fill('#managers-search', '');
    await p.locator('#managers-search').dispatchEvent('input');
    await p.selectOption('#managers-job', '');
    check('Managers: a change counts as a change of the save (his, and the one above)', /\(2 changed\)/.test(await p.textContent('#editor-save')), await p.textContent('#editor-save'));
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 });
    const bytes = await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')));
    const { managerAttributes } = await import('../savedit.js');
    const saved = new SaveGame(new Uint8Array(bytes));
    check('Managers: saved, the file has the new Motivating', managerAttributes(saved, players.length + 2)?.attrs.find((x) => x.name === 'Motivating')?.value === 7);
    const { managerName } = await import('../savedit.js');
    check('Managers: saved, the file has his new name', JSON.stringify(managerName(saved, players.length + 2)) === JSON.stringify({ first: 'Jamie', second: 'Example' }),
      JSON.stringify(managerName(saved, players.length + 2)));
    const summary = (() => { const g = saved.file.read('general.dat'), at = 4 + 0x7e4 + (saved.staff.count - 1 - (players.length + 2)) * 0x78;
      return String.fromCharCode(...g.subarray(at, at + 0x3c)).replace(/\0[\s\S]*$/, ''); })();
    check('Managers: saved, the save summary (Save Game Info) has his new name too', summary === 'Jamie Example', summary);
    check('Managers: and his hidden Attacking and preferred formation', managerAttributes(saved, players.length + 2)?.hidden.find((x) => x.name === 'Attacking')?.value === 18
      && managerAttributes(saved, players.length + 2)?.formation === 6);
    await ctx.close();
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const free = await editorOn(c2, ME.free);
    await free.click('#editor-tabs [data-pane="managers"]');
    await free.waitForSelector('#editor-managers', { state: 'visible' });
    await free.waitForSelector('#managers-invite', { timeout: 10000 }).catch(() => {});
    await free.waitForTimeout(400);                                   // what must not be there would have come by now
    check('Managers, a free player: no values, no name field, the Membership invitation', await free.locator('#editor [data-cf]').count() === 0
      && await free.locator('[data-cf="first"]').count() === 0
      && await free.locator('#managers-invite').count() === 1);
    await c2.close();
    const c3 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const early = await editorOn(c3, { ...ME.member, early: { hidden: [], legend: false, features: { 'manager-attributes': day } } });
    await early.click('#editor-tabs [data-pane="managers"]');
    await early.waitForSelector('#editor-managers .early-locked', { timeout: 10000 }).catch(() => {});
    await early.waitForTimeout(600);                                   // what must not be there would have come by now
    check('Managers, early for a member who is no Club Legend: the locked line, no values', await early.locator('#editor-managers .early-locked').count() === 1
      && await early.locator('#editor [data-cf]').count() === 0 && await early.locator('[data-cf="first"]').count() === 0);
    await c3.close();
  }
  // ---- Nationality (savedit.js nationNames, search; scout.js nation): in the Players list and in the Scout ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.waitForSelector('#editor-nation:not([hidden])', { timeout: 10000 }).catch(() => {});
    const options = await p.$$eval('#editor-nation option', (o) => o.map((x) => x.textContent));
    check('Players: a Nationality list of the save\'s nations, Any nationality first', options.join() === 'Any nationality,France,Italy', options.join());
    await p.selectOption('#editor-nation', 'France');
    await p.waitForTimeout(400);
    const french = await p.$$eval('#editor-results .ed-row b', (b) => b.map((x) => x.textContent));
    check('Players: France lists only the French players', french.join() === 'Hilarion Scoutson,Dorotheus Scoutson' || french.join() === 'Dorotheus Scoutson,Hilarion Scoutson', french.join());
    await p.fill('#editor-search', 'Hilarion');
    await p.waitForTimeout(400);
    check('Players: a name and a nation together', (await p.$$eval('#editor-results .ed-row b', (b) => b.map((x) => x.textContent))).join() === 'Hilarion Scoutson');
    await scoutTab(p);
    await p.waitForSelector('#scout-filters [data-k="nation"]', { timeout: 10000 }).catch(() => {});
    await p.selectOption('#scout-filters [data-k="nation"]', 'France');
    await p.waitForTimeout(600);
    const scouted = await rowNames(p);
    check('Scout: Nationality France finds only the French players, best first', scouted.join() === 'Dorotheus Scoutson,Hilarion Scoutson', scouted.join());
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const p2 = await editorOn(ctx2, { ...ME.member, early: { hidden: [], legend: false, features: { nationality: day } } });
    await p2.waitForTimeout(800);
    check('early access: no Nationality list for a member who is no Club Legend yet', !(await p2.isVisible('#editor-nation')));
    await scoutTab(p2);
    check('early access: no Nationality filter in the Scout either', await p2.locator('#scout-filters [data-k="nation"]').count() === 0);
    await ctx2.close();
  }
  // ---- League and Club (savedit.js leagueNames, clubsOf, search; features.js 'league-club'): the Players list by a club's
  // league (club +0x57 in club_comp.dat) or by one club, all its players ----
  {
    const names = (q) => q.$$eval('#editor-results .ed-row b', (b) => b.map((x) => x.textContent));
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.waitForSelector('#editor-league:not([hidden])', { timeout: 10000 }).catch(() => {});
    check('Players: a League list of the save\'s leagues, Any league first', (await p.$$eval('#editor-league option', (o) => o.map((x) => x.textContent))).join() === 'Any league,Italian Serie A');
    check('Players: a Club list, Any club first', (await p.$$eval('#editor-club option', (o) => o.map((x) => x.textContent))).join() === 'Any club,Juventus');
    check('open to everyone: no Early access badge', await p.locator('#editor-league-badge .early-badge').count() === 0 && await p.isHidden('#editor-league-locked'));
    await p.selectOption('#editor-league', 'Italian Serie A');
    await p.waitForTimeout(400);
    const serieA = await names(p);
    check('Players: Serie A lists its players, not the one with no club', serieA.length === 9 && !serieA.includes('Cassiano Scoutson'), serieA.join());
    await p.selectOption('#editor-club', '0');
    await p.waitForTimeout(400);
    check('Players: Juventus lists its players', (await names(p)).length === 9);
    await p.fill('#editor-search', 'Hilarion');
    await p.waitForTimeout(400);
    check('Players: a name and a club together', (await names(p)).join() === 'Hilarion Scoutson');
    await shot(p, 'league-club');
    await scoutTab(p);
    check('the filters go with the Players list (not on the Scout)', await p.isHidden('#editor-league') && await p.isHidden('#editor-club'));
    await ctx.close();
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const legend = await editorOn(c2, { ...ME.member, early: { hidden: [], legend: true, features: { 'league-club': day } } });
    await legend.waitForSelector('#editor-league:not([hidden])', { timeout: 10000 }).catch(() => {});
    check('early, a Club Legend: the lists with the Early access badge', await legend.isVisible('#editor-league') && await legend.locator('#editor-league-badge .early-badge').count() === 1);
    await c2.close();
    const c3 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const member = await editorOn(c3, { ...ME.member, early: { hidden: [], legend: false, features: { 'league-club': day } } });
    await member.waitForSelector('#editor-league-locked .early-locked', { timeout: 10000 }).catch(() => {});
    await member.waitForTimeout(800);                                   // what must not be there would have come by now
    check('early, a member who is no Club Legend: the locked line in their place, no lists', await member.isVisible('#editor-league-locked .early-locked')
      && !(await member.isVisible('#editor-league')) && !(await member.isVisible('#editor-club')));
    check('and every player still listed as before', (await names(member)).length === 10);
    await shot(member, 'league-club-locked');
    await c3.close();
    const c4 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const out = await editorOn(c4, { auth: true, user: null, offer: { price: '$5 a month', free: false }, maxSaves: 0, early: { hidden: [], legend: false, features: { 'league-club': day } } });
    await out.waitForSelector('#editor-league-locked [data-early-signin]', { timeout: 10000 }).catch(() => {});
    await out.waitForTimeout(800);                                   // what must not be there would have come by now
    check('early, signed out: the locked line with Sign in', await out.locator('#editor-league-locked [data-early-signin]').count() === 1);
    await c4.close();
  }
  // ---- Value for money ('value-for-money'): the order, its line, "Value up to"; its early access. ----
  {
    const priced = new SaveGame(saveBytes);
    await priced.loadMore();
    for (const [name, value] of [['Gaspard', 100000], ['Dorotheus', 2000000]]) {
      const { row } = priced.players().find((x) => x.name === `${name} Scoutson`);
      priced.writeMore(row, { ...priced.readMore(row), value });
    }
    // Jovanni has retired (general.dat, the state table: savedit.js staffState): C435.
    const gone = priced.players().find((x) => x.name === 'Jovanni Scoutson').row;
    priced.file.read('general.dat')[4007 + gone * 79 + 0x0b] = 2 << 4;
    // Cassiano has no club, and here no contract either (his main contract's row is -1): C437.
    const free = priced.players().find((x) => x.name === 'Cassiano Scoutson').row, table = priced.file.read('general.dat');
    new DataView(table.buffer, table.byteOffset).setInt32(4007 + free * 79, -1, true);
    priced.file.changed('general.dat');
    const bytes = priced.file.toBytes(), day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10), ORDER = '#scout-filters [data-k="order"]';
    const firstIs = (p, name) => p.waitForFunction((n) => document.querySelector('#scout-results .ed-row b')?.textContent === n, name, { timeout: 8000 }).then(() => true, () => false);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, { ...ME.member, early: { hidden: [], legend: true, features: { 'value-for-money': day } } }, bytes);
    await scoutTab(p);
    check('value for money, a Club Legend: the choice with the badge, potential first as before', await p.inputValue(ORDER) === '' && await p.locator('#scout-filters .pair:has([data-k="order"]) .early-badge').count() === 1
      && (await rowNames(p)).join() === NAMES.join() && await p.locator('#scout-worth-note').count() === 0);
    await p.focus(ORDER);                               // as a player who chooses in it
    await p.selectOption(ORDER, 'worth');
    check('value for money: the cheapest for their ability first', await firstIs(p, 'Gaspard Scoutson') && (await rowNames(p))[1] === 'Dorotheus Scoutson', (await rowNames(p)).join());
    check('value for money: a retired player is not among them', (await rowNames(p)).length === 9 && !(await rowNames(p)).includes('Jovanni Scoutson'), (await rowNames(p)).join());
    const first = (await p.locator('#scout-results .ed-row').first().innerText()).replace(/\s+/g, ' ');
    check('value for money: what he costs, and how far below the usual', /value £100k, £26k a week · £[\d.]+m below the usual/.test(first), first);
    check('value for money: a player without a club: his wage is not known, no £0 a week', /wage not known/.test(await p.locator('#scout-results .ed-row:has-text("Cassiano")').innerText()) && !/£0 a week/.test(await p.innerText('#scout-results')));
    check('value for money: one line says how it is reckoned', /His value and a year's wages, against what players of his ability usually cost/.test(await p.innerText('#scout-worth-note')));
    check('value for money: the focus stays on the choice', await p.evaluate(() => document.activeElement.dataset.k) === 'order');
    // C436: thousands as any of the ten languages writes them, and the box then shows the number as it was understood.
    for (const typed of ['2.000.000', '2,000,000', '2 000 000', '2000000']) {
      await p.fill('#scout-filters [data-k="valueMax"]', '');
      await p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length === 9, null, { timeout: 8000 }).catch(() => {});
      await p.fill('#scout-filters [data-k="valueMax"]', typed);
      const two = await p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length === 2, null, { timeout: 4000 }).then(() => true, () => false);
      await p.press('#scout-filters [data-k="valueMax"]', 'Enter');
      const reads = await p.inputValue('#scout-filters [data-k="valueMax"]');
      check(`value for money: "Value up to" ${typed} is two million, and the box says 2,000,000`, two && reads === '2,000,000', reads);
    }
    check('value for money: "Value up to" keeps the two who cost no more', await p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length === 2, null, { timeout: 8000 }).then(() => true, () => false), (await rowNames(p)).join());
    await shot(p, 'value-for-money');
    await p.selectOption(ORDER, '');
    check('value for money: back to potential, everybody and no prices', await firstIs(p, NAMES[0]) && (await rowNames(p)).length === 10 && !/below the usual/.test(await p.innerText('#scout-results')));
    await ctx.close();
    for (const [label, me, out] of [['a member who is no Club Legend', ME.member, false], ['signed out', ME.out, true]]) {
      const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
      const q = await editorOn(c, { ...me, early: { hidden: [], legend: false, features: { 'value-for-money': day } } }, bytes);
      await scoutTab(q);
      check(`value for money, early, ${label}: the locked line, no choice, the order as before`, await q.isVisible('#scout-worth-locked .early-locked') && await q.locator(ORDER).count() === 0 && (await rowNames(q))[0] === NAMES[0]);
      check(`value for money, early, ${label}: ${out ? '' : 'no '}Sign in on it`, await q.locator('#scout-worth-locked [data-early-signin]').count() === (out ? 1 : 0));
      if (out) { await q.click('#scout-worth-locked [data-early-signin]'); check('value for money, early: its Sign in opens the account', await q.isVisible('#account[open]')); }
      await c.close();
    }
    const c = await browser.newContext({ ...devices['iPhone 15'] });
    const q = await editorOn(c, ME.free, bytes);
    await scoutTab(q);
    await q.selectOption(ORDER, 'worth');
    check('value for money, open to everyone, a free player on a phone: the best three, no badge, nothing sticks out', await firstIs(q, 'Gaspard Scoutson') && (await rowNames(q)).length === 3
      && await q.locator('#scout-filters .pair:has([data-k="order"]) .early-badge').count() === 0 && await q.evaluate(() => document.getElementById('editor-scout').scrollWidth <= document.getElementById('editor-scout').clientWidth + 1));
    await shot(q, 'value-for-money-phone');
    await c.close();
  }
  // ---- Export to a spreadsheet ('scout-export'): the rows on the screen, no more; its early access. ----
  {
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10), GO = '#scout-export';
    const exported = async (p) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }), p.click(GO)]); 
      const zip = new Uint8Array(readFileSync(await d.path())), xml = new TextDecoder().decode(await zipRead(zip, zipEntries(zip).find((e) => e.name.endsWith('sheet1.xml'))));
      // The rows of the sheet, their cells joined by "|" for the looks below.
      return { name: d.suggestedFilename(), rows: [...xml.matchAll(/<row [^>]*>(.*?)<\/row>/g)].map((m) => [...m[1].matchAll(/<(?:t|v)[^>]*>(.*?)<\/(?:t|v)>/g)].map((c) => c[1]).join('|')) }; };
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, locale: 'en-GB' });
    const p = await editorOn(ctx, { ...ME.member, early: { hidden: [], legend: true, features: { 'scout-export': day } } });
    await scoutTab(p);
    check('export, a Club Legend: the button with the badge', await p.isVisible(GO) && await p.locator('.scout-export .early-badge').count() === 1);
    const all = await exported(p), lines = all.rows;
    check('export: an .xlsx file named after the save', all.name === 'Scouting 2001-07-29 Scout.xlsx', all.name);
    check('export: the heads and the ten rows in their order, as on the screen', lines[0] === 'Name|Age|Club|Position|Ability|Potential' && lines.length === 11
      && lines[1].startsWith('Aurelio Scoutson|18|') && lines[1].endsWith('|120|190'), lines.slice(0, 2).join(' / '));
    await p.selectOption('#scout-filters [data-attr="0"]', 'Finishing');
    await p.fill('#scout-filters [data-min="0"]', String(MIN));
    await p.waitForFunction((n) => document.querySelectorAll('#scout-results .ed-row').length === n, fifteenPlus, { timeout: 8000 }).catch(() => {});
    const some = (await exported(p)).rows;
    check('export: a filter leaves its rows out, and its attribute has a column', some.length === fifteenPlus + 1 && some[0].includes('|Finishing|'), some[0]);
    await p.selectOption('#scout-filters [data-k="order"]', 'worth');
    await p.waitForFunction(() => /the usual/.test(document.getElementById('scout-results').textContent), null, { timeout: 8000 }).catch(() => {});
    check('export: with Value for money its three columns', (await exported(p)).rows[0].includes('Value (£)|Wage a week (£)|Below the usual (£)'));
    await p.fill('#scout-filters [data-k="paMin"]', '200');
    check('export: nothing found, no button', await p.waitForSelector(GO, { state: 'detached', timeout: 8000 }).then(() => true, () => false));
    await ctx.close();
    for (const [label, me, out] of [['a member who is no Club Legend', ME.member, false], ['signed out', ME.out, true]]) {
      const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
      const q = await editorOn(c, { ...me, early: { hidden: [], legend: false, features: { 'scout-export': day } } });
      await scoutTab(q);
      check(`export, early, ${label}: the locked line, no button`, await q.isVisible('#scout-export-locked .early-locked') && await q.locator(GO).count() === 0);
      check(`export, early, ${label}: ${out ? '' : 'no '}Sign in on it`, await q.locator('#scout-export-locked [data-early-signin]').count() === (out ? 1 : 0));
      await c.close();
    }
    const c = await browser.newContext({ ...devices['iPhone 15'], locale: 'de-DE' });
    const q = await editorOn(c, ME.free);
    await scoutTab(q);
    await q.waitForSelector(GO, { timeout: 8000 }).catch(() => {});
    const three = (await exported(q)).rows;
    check('export, open to everyone, a free player on a German phone: the three rows shown, no more', three.length === 4 && three[1].startsWith('Aurelio Scoutson|18|')
      && await q.locator('.scout-export .early-badge').count() === 0, three.join(' / '));
    await shot(q, 'export-phone');
    await c.close();
  }
  // ---- The locked lines of Staff and Clubs: their Sign in opens the account, as the other tabs' do. ----
  {
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, { ...ME.out, early: { hidden: [], legend: false, features: { 'manager-attributes': day, 'club-finances': day } } });
    for (const [name, pane] of [['Staff', 'managers'], ['Clubs', 'clubs']]) {
      await p.click(`#editor-tabs [data-pane="${pane}"]`);
      await p.click(`#editor-${pane} [data-early-signin]`);
      check(`${name}, early, signed out: Sign in on the locked line opens the account`, await p.isVisible('#account[open]'));
      if (await p.isVisible('#account[open]')) await p.click('#account-close');
    }
    await ctx.close();
  }
  // ---- The keys go between the tabs a save shows, and never to a data set's hidden ones. ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    const at = async (key) => { await p.keyboard.press(key); return p.evaluate(() => document.querySelector('#editor-tabs [aria-selected="true"]')?.dataset.pane); };
    await p.focus('#editor-tabs [data-pane="players"]');
    const went = [await at('End'), await at('ArrowRight'), await at('ArrowLeft'), await at('Home')].join();
    check('the tabs of a save by the keys: End and Left from the first go to Progress, the last one shown', went === 'progress,players,progress,players', went);
    await ctx.close();
  }
  // ---- The game's attribute colours (gamecolours.js, Settings, Options: Colours): one choice with Squad Hub's, in early access. ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await p.click('#editor-close');
    check('colours: the game gets green at the start', (await p.evaluate(() => window.__schemes)).join() === 'green', (await p.evaluate(() => window.__schemes)).join());
    await p.click('#settings-open');
    await p.waitForSelector('#account[open]');
    check('colours: Settings shows the choice, green for the best', await p.isVisible('#help-colours-pick') && await p.inputValue('#help-colours-pick') === 'green'
      && !(await p.isVisible('#help-colours-locked')));
    await p.selectOption('#help-colours-pick', 'red');
    check('colours: red in Settings goes to the game', (await p.evaluate(() => window.__schemes)).at(-1) === 'red');
    await shot(p, 'settings-colours');
    await p.click('#account-close');
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-more]');   // Edit is in the row's ⋯ menu
    await p.click('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-edit]');
    await p.waitForSelector('#editor[open] .ed-row');
    await p.click('#editor-results .ed-row');                  // a player's form holds Squad Hub's choice
    await p.click('#editor-form [data-form-tab="attributes"]');
    await p.waitForSelector('#ed-colours');
    check('colours: Squad Hub has the same choice', await p.inputValue('#ed-colours') === 'red');
    await p.selectOption('#ed-colours', 'green');
    check('colours: green in Squad Hub goes to the game too', (await p.evaluate(() => window.__schemes)).at(-1) === 'green');
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    await ctx2.addInitScript(() => { try { localStorage.setItem('cm0102-attribute-colours', 'red'); } catch { /* none */ } });
    const p2 = await editorOn(ctx2, { ...ME.member, early: { hidden: [], legend: false, features: { 'game-colours': day } } });
    await p2.click('#editor-close');
    await p2.click('#settings-open');
    await p2.waitForSelector('#account[open]');
    check('colours early, no Club Legend: the locked line in place of the choice', await p2.isVisible('#help-colours-locked .early-locked')
      && !(await p2.isVisible('#help-colours-pick')));
    check('colours early, no Club Legend: the game keeps green', !(await p2.evaluate(() => window.__schemes)).includes('red'));
    await shot(p2, 'settings-colours-locked');
    await ctx2.close();
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p3 = await editorOn(ctx3, { ...ME.member, early: { hidden: [], legend: true, features: { 'game-colours': day } } });
    await p3.click('#editor-close');
    await p3.click('#settings-open');
    await p3.waitForSelector('#account[open]');
    check('colours early, a Club Legend: the choice with the Early access badge', await p3.isVisible('#help-colours-pick')
      && await p3.locator('#help-colours-badge .early-badge').count() === 1);
    await ctx3.close();
  }
  // ---- Scout a player (shortlist.js, scout requests): the manager's club asks its scouts to watch him. ----
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.member);
    await scoutTab(p);
    await p.waitForSelector('#scout-results .sr-eye', { timeout: 10000 }).catch(() => {});
    check('the manager\'s choice is labelled Manager', /Manager/.test(await p.textContent('#scout-filters')) && !/Shortlist for/.test(await p.textContent('#scout-filters')));
    const eye = (i) => p.locator('#scout-results .scout-item').nth(i).locator('.sr-eye');
    check('each row has a Scout button after the star', await p.locator('#scout-results .sr-eye').count() === await p.locator('#scout-results .sl-star').count()
      && await p.locator('#scout-results .sr-eye').count() > 0);
    await press(eye(0), true);
    check('Scout asks Klaus\'s club, a change to save', await eye(0).getAttribute('aria-pressed') === 'true'
      && /\(1 changed\)/.test(await p.textContent('#editor-save')) && /scouts? of|scouting/i.test(await p.textContent('#editor-note')), await p.textContent('#editor-note'));
    await p.selectOption('#scout-filters [data-sl-manager]', { label: 'Mike Penzin' });
    await p.waitForTimeout(300);
    check('Mike\'s club has not asked: the button is off', await eye(0).getAttribute('aria-pressed') === 'false');
    await press(eye(1), true);
    await press(eye(1), false);
    check('a second tap takes the request back: no change left for Mike', await eye(1).getAttribute('aria-pressed') === 'false'
      && /\(1 changed\)/.test(await p.textContent('#editor-save')), await p.textContent('#editor-save'));
    await p.locator('#scout-results .scout-item').nth(0).locator('.ed-row').click();
    await p.waitForSelector('#editor-scoutreq:not([hidden])');
    check('the panel, for Mike: + Scout', (await p.textContent('#editor-scoutreq')).trim() === '+ Scout', await p.textContent('#editor-scoutreq'));
    await p.click('#editor-scoutreq');
    await p.waitForSelector('#scout-results .scout-item:first-child .sr-eye[aria-pressed="true"]', { timeout: 5000 }).catch(() => {});
    check('the panel\'s button asks, and says so', (await p.textContent('#editor-scoutreq')).trim() === 'Scouting ✓' && await eye(0).getAttribute('aria-pressed') === 'true');
    await p.click('#editor-scoutreq');
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 15000 });
    const bytes = await p.evaluate(() => Array.from(window.Module.FS.readFile('/user/Scouting 2001-07-29.sav')));
    const { scoutManager } = await import('../shortlist.js');
    const lists = scoutManager(new SaveGame(new Uint8Array(bytes)));
    const first = g.players().find((x) => x.name === NAMES[0]);
    check('saved: Klaus\'s club asked for him, Mike\'s did not', lists.requested(lists.managers[0].id, first.row) && !lists.requested(lists.managers[1].id, first.row));
    await ctx.close();
  }
  {
    // A phone: each star sits in the middle of its button, the button as tall as its row.
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const p = await editorOn(ctx, ME.member);
    await scoutTab(p);
    await p.waitForSelector('#scout-results .sl-star');
    const off = await p.$$eval('#scout-results .scout-item', (items) => items.map((it) => {
      const r = it.querySelector('.ed-row').getBoundingClientRect();
      return Math.max(...[...it.querySelectorAll('.sl-star, .sr-eye')].map((b) => { const s = b.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(b);
      const g = range.getBoundingClientRect();
      return Math.max(Math.abs((g.left + g.right) / 2 - (s.left + s.right) / 2), Math.abs((g.top + g.bottom) / 2 - (s.top + s.bottom) / 2),
        Math.abs(s.top - r.top), Math.abs(s.bottom - r.bottom)); }));
    }));
    check('phone: every star and Scout button centred in its button, the button as tall as its row', off.length > 0 && off.every(Number.isFinite) && Math.max(...off) <= 1.5, JSON.stringify(off));
    const labels = await p.$$eval('#scout-filters > span:not(.pair):not(.small)', (spans) => spans.filter((x) => x.textContent.trim()).map((x) => {
      const ctl = x.nextElementSibling.firstElementChild ?? x.nextElementSibling, a = x.getBoundingClientRect(), b = ctl.getBoundingClientRect();
      return [x.textContent.trim(), Math.round(Math.abs((a.top + a.bottom) / 2 - (b.top + b.bottom) / 2))];
    }));
    check('phone: each filter label level with its first control', labels.length > 0 && labels.every(([, d]) => d <= 2), JSON.stringify(labels));
    await shot(p, 'shortlist-phone');
    await ctx.close();
  }
  {
    // A free player: the star invites to Membership. A member while the feature is early and he is no Club Legend:
    // the locked line, no stars.
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p = await editorOn(ctx, ME.free);
    await scoutTab(p);
    await p.locator('#scout-results .scout-item').nth(0).locator('.sl-star').click();
    check('free: the star opens the Account dialog (Membership), nothing changes', await p.isVisible('#account[open]')
      && !/changed/.test(await p.textContent('#editor-save')));
    await p.keyboard.press('Escape');
    await p.locator('#scout-results .scout-item').nth(0).locator('.sr-eye').click();
    check('free: Scout opens the Account dialog too, nothing changes', await p.isVisible('#account[open]')
      && !/changed/.test(await p.textContent('#editor-save')));
    await ctx.close();
    const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const p2 = await editorOn(ctx2, { ...ME.member, early: { hidden: [], legend: false, features: { shortlist: day, 'scout-request': day } } });
    await scoutTab(p2);
    await p2.waitForSelector('#scout-results .early-locked', { timeout: 10000 }).catch(() => {});
    check('early access: a member who is no Club Legend sees one locked line, no stars, no Scout buttons', await p2.locator('#scout-results .early-locked').count() === 1
      && await p2.locator('#scout-results .sl-star').count() === 0 && await p2.locator('#scout-results .sr-eye').count() === 0
      && await p2.locator('#scout-filters [data-sl-manager]').count() === 0);
    await ctx2.close();
    const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const p3 = await editorOn(ctx3, { ...ME.member, early: { hidden: [], legend: false, features: { 'scout-request': day } } });
    await scoutTab(p3);
    await p3.waitForSelector('#scout-results .early-locked', { timeout: 10000 }).catch(() => {});
    check('only Scout early: the stars and the manager stay, no Scout buttons', await p3.locator('#scout-results .sl-star').count() > 0
      && await p3.locator('#scout-results .sr-eye').count() === 0 && await p3.locator('#scout-filters [data-sl-manager]').count() === 1);
    await ctx3.close();
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(ok ? 'scout check: all ok' : 'scout check: FAILED');
process.exit(ok ? 0 : 1);
