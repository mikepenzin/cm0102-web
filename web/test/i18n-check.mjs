// The page's language (web/i18n.js, web/README.md "Languages") on the stand-in site (demo-site.mjs): ?lang= and the
// browser's language choose it, Settings' Language choice changes it at once with no reload (an open dialog too), and the
// choice is kept. A stand-in German table is served in place of i18n-de.js, so the check does not hang on the wording.
// Needs the checks' build (the sweep opens Angular screens) and Playwright:
//   node web/build-app.mjs --check, then NODE_PATH=$(npm root -g) node web/test/i18n-check.mjs
import { createRequire } from 'node:module';
import { careerSave } from './career-fake.mjs';
import { startDemoSite } from './demo-site.mjs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appIn } from '../server.mjs';
import { fakeDataSet, fakeSaveGame, withPlayerManager } from './fakes.mjs';
import { DATA_SET_FILES } from '../dataset.js';
import { clubData, clubExe } from './ownclub-fake.mjs';
import { unavailableSave } from './unavailable-fake.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const site = await startDemoSite({ appDir, polls: true });
// A database in early access (early.js): the sweep reads its locked line, its day and its links on the Databases tab.
{
  const ix = JSON.parse((await site.s3.getBuffer('library/index.json')).toString());
  ix.entries[0].early = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);
  await site.s3.put('library/index.json', Buffer.from(JSON.stringify(ix)), { type: 'application/json' });
}
const browser = await chromium.launch();
const errors = [];
const GERMAN = { 'How to play here': 'So spielst du hier', 'Saved games': 'Gespeicherte Spiele' };
const page = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...opts });
  await ctx.route('**/i18n-de.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(GERMAN)};` }));
  await ctx.addInitScript(() => { try { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); } catch { /* none */ } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  return { ctx, p };
};
const start = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
};
try {
  {
    const { ctx, p } = await page();
    await p.goto(`${site.BASE}/?lang=de`);
    await start(p);
    await p.locator('#help-open').click();
    const helpTitle = await p.textContent('#help-title');
    await p.locator('#help-close').click();
    await p.locator('#settings-open').click();
    const help = await p.evaluate((title) => ({ title, lang: document.documentElement.lang,
      options: [...document.querySelectorAll('#help-lang option')].map((o) => o.value), chosen: document.getElementById('help-lang')?.value }), helpTitle);
    check('?lang=de: Help\'s title in German, the page\'s lang de', help.title === 'So spielst du hier' && help.lang === 'de', JSON.stringify(help));
    check('Settings\' Language choice: English and the nine of the game, the page\'s one chosen',
      help.options.join(',') === 'en,es,pt,it,fr,de,nl,da,no,sv' && help.chosen === 'de', JSON.stringify(help));
    await p.locator('#account-close').click();
    await p.evaluate(() => { window.__same = true; });
    await p.locator('#saves-open').click();
    const before = await p.textContent('#saves-title');
    await p.evaluate(() => { const s = document.getElementById('help-lang'); s.value = 'en'; s.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForTimeout(300);
    const after = await p.evaluate(() => ({ title: document.getElementById('saves-title').textContent, same: window.__same === true, lang: document.documentElement.lang,
      kept: localStorage.getItem('cm0102-lang') }));
    check('English chosen while Saved games is open: its title turns English at once, no reload, the choice kept',
      before === 'Gespeicherte Spiele' && after.title === 'Saved games' && after.same && after.lang === 'en' && after.kept === 'en', JSON.stringify({ before, ...after }));
    await ctx.close();
  }
  {
    const { ctx, p } = await page({ locale: 'de-AT' });
    await p.goto(site.BASE);
    await p.waitForSelector('#go');
    check('a browser in German (de-AT): the page in German before the game starts', await p.evaluate(() => document.documentElement.lang) === 'de');
    await ctx.close();
  }
  {
    const { ctx, p } = await page({ locale: 'ja-JP' });
    await p.goto(site.BASE);
    await p.waitForSelector('#go');
    check('a browser in a language the game does not speak (Japanese): English', await p.evaluate(() => document.documentElement.lang) === 'en');
    await ctx.close();
  }
  {
    // The sweep: a German table that is the English between "DE:" and ":ED", so any text a player reads outside the
    // two is English the page did not put through t, tn or data-t. A sentence with a link or bold in it is one text:
    // its pieces after the link are inside its marks. Save names, sizes, dates, the legal pages' names (English, as
    // the pages are) and the brand are the allowed exceptions; the library's entries are the server's (data-raw).
    const { pageStrings, pagePlurals } = await import('./i18n-strings.mjs');
    const sweep = {}, plurals = pagePlurals();
    for (const s of pageStrings().keys()) sweep[s] = plurals.has(s) ? { one: `DE:${s}:ED`, other: `DE:${plurals.get(s)}:ED` } : `DE:${s}:ED`;
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.route('**/i18n-de.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(sweep)};` }));
    // Every toast as it shows (they go after a few seconds): the saved one, the cloud hint after it.
    await ctx.addInitScript(() => {
      window.__toasts = [];
      new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.classList?.contains('toast')) window.__toasts.push(n.textContent); })
        .observe(document, { childList: true, subtree: true });
    });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    const english = () => p.evaluate(() => {
      const ALLOW = /^([\d\s.,:/·%()+×–—≥-]+(MB|KB|GB|s|min|h)?$|CM 01\/02$|Pricing$|Terms$|Refunds$|Privacy$|.*\.(sav|tct|zip)$|Made with$|by .+$|×$|›$|English$|Español$|Português$|Italiano$|Français$|Deutsch$|Nederlands$|Dansk$|Norsk$|Svenska$)/;
      const out = [];
      const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      // The pieces of a text that are outside every text's marks. depth: how many texts are open where it starts.
      const outside = (s, depth = 0) => {
        const out = [];
        let piece = '';
        for (const part of s.split(/(DE:|:ED)/)) {
          if (part === 'DE:') { if (!depth) { out.push(piece); piece = ''; } depth++; } else if (part === ':ED') depth = Math.max(0, depth - 1);
          else if (!depth) piece += part;
        }
        out.push(piece);
        return out.map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean);
      };
      // How many texts are open where a text node starts, within its block (a paragraph, a cell, a button...).
      const depthAt = (n) => {
        const block = n.parentElement.closest('p,li,td,th,h1,h2,h3,h4,label,button,summary,legend,dt,dd,div') ?? document.body;
        let d = 0;
        const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        for (let m = w.nextNode(); m && m !== n; m = w.nextNode()) for (const k of m.textContent.match(/DE:|:ED/g) ?? []) d = k === 'DE:' ? d + 1 : Math.max(0, d - 1);
        return d;
      };
      const walk = (root) => {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!n.textContent.trim() || !visible(n.parentElement) || n.parentElement.closest('script,style,#log,.raw,[data-raw]')) continue;
          for (const s of outside(n.textContent, depthAt(n))) if (!ALLOW.test(s)) out.push(s.slice(0, 80));
        }
        for (const el of root.querySelectorAll('[title],[aria-label],[placeholder]')) {
          if (!visible(el) || el.matches('[data-raw]')) continue;      // named by the save's own names
          for (const a of ['title', 'aria-label', 'placeholder']) { const v = el.getAttribute(a); for (const x of outside(v ?? '')) if (!ALLOW.test(x)) out.push(`@${a}: ${x.slice(0, 60)}`); }
        }
      };
      walk(document.body);
      for (const s of window.__toasts ?? []) for (const x of outside(s)) if (!ALLOW.test(x)) out.push(`toast: ${x.slice(0, 80)}`);
      return [...new Set(out)];
    });
    await p.goto(`${site.BASE}/?lang=de`);
    await p.waitForSelector('#go');
    const startBox = await english();
    await start(p);
    await p.waitForSelector('#tour', { timeout: 15000 }).catch(() => {});
    const tour = await english();
    await p.locator('#tour-skip').click().catch(() => {});
    await p.locator('#saves-open').click();
    await p.setInputFiles('#saves-file', { name: 'junk.sav', mimeType: 'application/octet-stream', buffer: Buffer.from('hello') });
    // The refusal is in Saved games' note (the sweep of Saved games reads it), not a toast.
    await p.waitForFunction(() => /junk\.sav/.test(document.getElementById('saves-note').textContent) && window.__toasts.length >= 2, null, { timeout: 15000 }).catch(() => {});
    const toastsSeen = await p.evaluate(() => window.__toasts.length), refusal = await p.textContent('#saves-note');
    const saves = await english();
    for (const tab of ['tactics', 'sets']) { await p.locator(`#saves .tabs [data-tab="${tab}"]`).click(); await p.waitForTimeout(300); }
    const tabs = await english();
    const lockedSeen = await p.locator('#sets-lib .early-locked').count();
    await p.locator('#saves-close').click();
    await p.locator('#account-open').click();
    const account = await english();
    await p.locator('#account-close').click();
    await p.locator('#settings-open').click();
    await p.waitForSelector('#settings-game select', { timeout: 10000 }).catch(() => {});
    const settings = await english();
    const optionRows = await p.locator('#settings-game select').count();
    await p.locator('#account-close').click();
    await p.locator('#help-open').click();
    const help = await english();
    // What's new, from Help (whatsnew.js): its sections and buttons.
    await p.locator('#help-news').click();
    await p.waitForSelector('#whatsnew[open]', { timeout: 5000 }).catch(() => {});
    const whatsNew = await english();
    await p.locator('#whatsnew-ok').click();
    await p.locator('#help-open').click();
    // The open poll, from Help (poll.js): its questions with one answered, then the thank-you.
    await p.locator('#help-poll').click();
    await p.locator('#poll input').first().check();
    await p.waitForSelector('#poll [data-clear]');
    const pollAsks = await english();
    await p.locator('#poll-send').click();
    await p.waitForSelector('#poll-done');
    const poll = [...pollAsks, ...await english()];
    await p.locator('#poll-close').click();
    await p.locator('#help-open').click();
    // The Editor's Scout as a free player: its filters, 3 matches and the invitation.
    await p.locator('#help-close').click();
    const scoutSave = await fakeSaveGame(['Aurelio', 'Benedikt', 'Cassiano', 'Dorotheus', 'Eustachio', 'Florentin'].map((first, i) =>
      ({ first, second: 'Scoutson', ca: 120 + i, pa: 190 - i, gk: 1, born: [1981, 1, 1], club: 0, fill: 6 + i })), { contracts: true });
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Scouting 2001-07-29.sav', new Uint8Array(b)), Array.from(scoutSave));
    await p.locator('#saves-open').click();
    await p.locator('#saves .tabs [data-tab="saves"]').click();
    // Season review: the seasons, one of them, its picture, and a save that cannot be read.
    await p.evaluate((b) => { window.Module.FS.writeFile('/user/Career 2002-05-30.sav', new Uint8Array(b)); }, Array.from(await careerSave()));
    await p.locator('#saves-close').click();
    await p.locator('#saves-open').click();
    await p.locator('#saves-list tr:has-text("Career 2002-05-30.sav") button[data-review]').click();
    await p.waitForSelector('#review[open] .stop', { timeout: 15000 });
    await p.locator('#review [data-story-share]').click();
    const review = await english();
    await p.locator('#review [data-review-year="2001"]').click();
    await p.waitForSelector('#review .rv-facts');
    review.push(...await english());
    const facts = await p.locator('#review .rv-fact').count();
    await p.locator('#review [data-review-picture]').click();
    await p.waitForSelector('#review-text');
    review.push(...await english());
    await p.locator('#review-close').click();
    await p.locator('#saves-open').click();
    await p.locator('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-more]').click();   // Edit is in the row's ⋯ menu
    await p.locator('#saves-list tr:has-text("Scouting 2001-07-29.sav") button[data-edit]').click();
    await p.waitForSelector('#editor[open] .ed-row');
    await p.locator('#editor-tabs [data-pane="scout"]').click();
    await p.waitForSelector('#scout-invite', { timeout: 15000 }).catch(() => {});
    const scout = await english();
    const invited = await p.isVisible('#scout-invite');
    // Its order Value for money: the line of how it is reckoned, Value up to, and the prices on the rows.
    await p.locator('#scout-filters [data-k="order"]').selectOption('worth');
    const priced = await p.waitForFunction(() => /£/.test(document.getElementById('scout-results').textContent), null, { timeout: 15000 }).then(() => true, () => false);
    scout.push(...await english());
    check('the Scout by value for money: its prices show', priced);
    // Its tab Injuries and bans, an Angular screen.
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Hurt 2001-10-20.sav', new Uint8Array(b)), [...await unavailableSave()]);
    await p.locator('#editor-home-button').click();
    await p.locator('#editor-home [data-open-save="Hurt 2001-10-20.sav"]').click();
    await p.locator('#editor-tab-planner').click();
    await p.locator('#planner-view-unavailable').click();
    await p.waitForSelector('#editor-planner cm-hub-unavailable tbody tr', { timeout: 15000 }).catch(() => {});
    const hurt = await english(), hurtRows = await p.locator('#editor-planner cm-hub-unavailable tbody tr').count();
    // Its tab Clubs, an Angular screen: the invitation of Membership, then a Squad Player's: a club with its finances.
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Turin 2001-07-29.sav', new Uint8Array(b)),
      [...await withPlayerManager(await fakeSaveGame(undefined, { prefs: true, contracts: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }], finance: { balance: 59516431, wageBill: 889495, topWage: 65497 } }), 1)]);
    await p.locator('#editor-home-button').click();
    await p.locator('#editor-home [data-open-save="Turin 2001-07-29.sav"]').click();
    await p.locator('#editor-tab-clubs').click();
    await p.waitForSelector('#editor-clubs .cm-app button', { timeout: 15000 }).catch(() => {});
    const clubs = await english();
    await p.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ auth: true, early: { hidden: [], legend: false, features: {} },
      user: { id: 'acc-1', name: '10', email: 'player@example.com', level: 'squad', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } }) }));   // a name with no letters: not a text of the page
    await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    await p.waitForSelector('#clubs-search', { timeout: 15000 }).catch(() => {});
    await p.locator('#clubs-search').fill('juv');
    await p.locator('#clubs-results [data-club]').click();
    await p.waitForSelector('#editor-form [data-fin]');
    clubs.push(...await english());
    const clubBoxes = await p.locator('#editor-form [data-fin]').count();
    // Its tab Staff, an Angular screen: a player/manager with each tab of his form.
    await p.locator('#editor-tab-managers').click();
    await p.locator('#managers-job').selectOption('12');
    const staff = await english();
    await p.locator('#managers-results [data-mgr="1"]').click();
    await p.waitForSelector('#editor-form [data-form-tab]');
    const staffTabs = await p.locator('#editor-form [data-form-tab]').count();
    for (let i = 0; i < staffTabs; i++) {
      await p.locator('#editor-form [data-form-tab]').nth(i).click();
      await p.waitForSelector(`#editor-form [data-form-tab]:nth-of-type(${i + 1})[aria-selected="true"]`);
      staff.push(...await english());
    }
    // A player's form, each tab of it, then a data set's player and a new one.
    await p.locator('#editor-tab-players').click();
    await p.locator('#editor-results .ed-row').first().click();
    await p.waitForSelector('#editor-form [data-form-tab]');
    const player = [], playerTabs = await p.locator('#editor-form [data-form-tab]').count();
    for (let i = 0; i < playerTabs; i++) {
      await p.locator('#editor-form [data-form-tab]').nth(i).click();
      await p.waitForSelector(`#editor-form [data-form-tab]:nth-of-type(${i + 1})[aria-selected="true"]`);
      player.push(...await english());
    }
    await p.evaluate((files) => { const { FS } = window.Module; for (const d of ['/user/Databases', '/user/Databases/10']) try { FS.mkdir(d); } catch { /* it is there */ } for (const [f, b] of files) FS.writeFile(`/user/Databases/10/${f}`, new Uint8Array(b)); },
      Object.entries(fakeDataSet()).filter(([f]) => DATA_SET_FILES.includes(f)).map(([f, b]) => [f, [...b]]));
    await p.locator('#editor-home-button').click();
    await p.locator('#editor-home [data-open-set="10"]').click();
    await p.locator('#editor-results .ed-row').first().click();
    await p.waitForSelector('#editor-form [data-cf="first"]');
    player.push(...await english());
    await p.locator('#editor-add').click();
    await p.waitForSelector('#editor-apply');
    player.push(...await english());
    // The home, then each step of Create club, the made squad and a made player, and Create player, on data with clubs to replace.
    const own = [], steps = [];
    await p.evaluate((files) => { const { FS } = window.Module; for (const [f, b] of files) FS.writeFile(f, new Uint8Array(b)); },
      [['/game/cm0102.exe', [...new Uint8Array(clubExe())]], ...Object.entries(clubData()).filter(([f]) => DATA_SET_FILES.includes(f)).map(([f, b]) => [`/user/Databases/10/${f}`, [...b]])]);
    const look = async (sel) => { await p.waitForSelector(sel); steps.push(await p.textContent('#editor-form h3').catch(() => '')); own.push(...await english()); };
    await p.locator('#editor-home-button').click();
    await look('#editor-home [data-open-set="10"]');
    await p.locator('#editor-home [data-open-set="10"]').click();
    await p.locator('#editor-tab-ownclub').click();
    await p.waitForSelector('#oc-nation');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'A Lower Division' });
    await p.locator('#editor-ownclub [data-oc-club]:has-text("Pro Test")').click();
    await look('#editor-form p.bad');
    await p.locator('#oc-next').click();
    await look('[name="oc-style"]');
    await p.locator('#oc-next').click();
    await look('[data-cf="stadium"]');
    await p.fill('[data-cf="name"]', 'Harbour Rovers');
    await p.fill('[data-cf="stadium"]', 'The Quay');
    await p.locator('#oc-make').click();
    await look('.oc-squad-row');
    await p.locator('.oc-squad-row .ed-row').first().click();
    await look('#editor-form [data-cf="ca"]');
    await p.locator('#editor-tab-ownplayer').click();
    await look('#editor-form #editor-apply');
    const log = await p.evaluate(() => document.getElementById('log').textContent);
    const left = { startBox, tour, saves, tabs, account, settings, help, whatsNew, poll, review, scout, hurt, clubs, staff, player, own };
    const n = Object.values(left).reduce((a, x) => a + x.length, 0);
    check('the page in a language: no English left in the start box, the bar, the tour, Saved games, Account, Settings, Help, the toasts, a refused upload, Season review, the Scout, Injuries and bans, Clubs, Staff and a player\'s form', n === 0,
      Object.entries(left).filter(([, x]) => x.length).map(([k, x]) => `${k}: ${x.slice(0, 12).join(' | ')}`).join(' || '));
    check('the toasts and the refusal were seen: saved, the cloud hint, and junk.sav refused in Saved games', toastsSeen >= 2 && /junk\.sav/.test(refusal),
      `${await p.evaluate(() => window.__toasts.join(' | '))} || ${refusal}`);
    check('Settings was swept with the game\'s options showing', optionRows > 10, String(optionRows));
    check('Injuries and bans was swept with its players', hurtRows === 6, String(hurtRows));
    check('Staff was swept with each tab of a player/manager\'s form', staffTabs === 5, String(staffTabs));
    check('Players was swept with each tab of a player\'s form', playerTabs >= 5, String(playerTabs));
    check('Squad Hub\'s home, each step of Create club, a made player and Create player were swept', steps.length === 7 && new Set(steps.slice(1)).size === 6, steps.join(' | '));
    check('Clubs was swept with a club\'s finances', clubBoxes === 21, String(clubBoxes));
    check('the Scout was swept as a free player (its invitation showed)', invited);
    check('Season review was swept with its facts', facts >= 6, String(facts));
    check('an early database was swept locked (its day and links)', lockedSeen === 1, String(lockedSeen));
    check('the engine log stays English', !/DE:/.test(log));
    await ctx.close();
  }
  {
    // A server with no database library: the Databases tab's steps in the page's language too (its first step is
    // written by the library's list when there is one).
    const bare = await startDemoSite({ withLibrary: false });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => { try { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); } catch { /* none */ } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${bare.BASE}/?lang=de`);
    await start(p);
    await p.locator('#saves-open').click();
    await p.locator('#saves .tabs [data-tab="sets"]').click();
    const step = await p.textContent('#sets-step1');
    check('no library on the server: the Databases tab\'s first step in German', !/Upload a database|make one from the game/.test(step), step);
    await ctx.close();
    await bare.close();
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'i18n check: all ok' : 'i18n check: FAILED');
process.exit(ok ? 0 : 1);
