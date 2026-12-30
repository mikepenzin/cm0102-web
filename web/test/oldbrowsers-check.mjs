// Every Angular screen of the site in the oldest browsers we hold to (docs/features/angular/moving-the-screens.md, section 5):
// Chrome 109, the last for Windows 7 and 8, and Firefox 115, the last for older Windows and macOS. Angular promises neither, so
// this check does: the page starts, each screen of screens.ts opens, is used, and leaves no error. A screen without a case
// here fails the check.
// Needs the checks' build, node web/build-app.mjs --check, and the two browsers, each with the Playwright of its time, in a
// folder of their own (about 400 MB):
//   node web/test/oldbrowsers-check.mjs --install <folder>
//   NODE_PATH=$(npm root -g) node web/test/oldbrowsers-check.mjs <folder> [screenshot folder]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { screensIn } from './app-size.mjs';
import { startDemoSite } from './demo-site.mjs';
import { clubData, clubExe } from './ownclub-fake.mjs';

const OLD = [{ name: 'Chrome 109', pack: 'playwright-1.29.2', kind: 'chromium', version: /^109\./ }, { name: 'Firefox 115', pack: 'playwright-1.36.2', kind: 'firefox', version: /^115\./ }];
const args = process.argv.slice(2), install = args[0] === '--install', dir = resolve(args[install ? 1 : 0] ?? process.env.CM_OLD_BROWSERS ?? 'old-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH = join(dir, 'browsers');
const packed = createRequire(join(dir, 'package.json'));
if (install) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'package.json'), '{"private":true}');
  execFileSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', ...OLD.map(({ pack }) => `${pack}@npm:${pack.replace(/-(?=\d)/, '@')}`)], { cwd: dir, stdio: 'inherit' });
  for (const { pack, kind } of OLD) execFileSync(process.execPath, [join(dirname(packed.resolve(`${pack}/package.json`)), 'cli.js'), 'install', kind], { cwd: dir, stdio: 'inherit' });
  process.exit(0);
}
const SHOTS = args[1] ? resolve(args[1]) : null;

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const { career } = await import('./addleagues-career.mjs');
const careers = await import('./careers-site.mjs'), installs = await import('./install-site.mjs'), { madeUp } = await import('./diarybook-fake.mjs'), { squadSave } = await import('./planner-fake.mjs'), { careerSave } = await import('./career-fake.mjs'), { fakeSaveGame, withPlayerManager } = await import('./fakes.mjs'), progress = await import('./progress-fake.mjs');
const sites = { careers: await careers.startSite(), install: await installs.startSite(), poll: await startDemoSite({ appDir: join(dirname(fileURLToPath(import.meta.url)), '../app/dist-check'), polls: true, features: FEATURES.filter((f) => f.key === 'poll-online-worlds') }) };
const LAPTOP = { viewport: { width: 1280, height: 800 } };
const context = (b, says = {}) => b.newContext({ ...LAPTOP, ...says });

// Per screen of screens.ts: opens it on a page of its own and uses it. → { p, errors, seen: what must be true }.
// The game's data with clubs to replace, and its program, in the game's folder; then a data set made from it.
const clubGame = (p) => p.evaluate((files) => { const { FS } = window.Module; try { FS.mkdir('/game/Data'); } catch { /* it is there */ } for (const [f, b] of files) FS.writeFile(`/game/${f}`, new Uint8Array(b)); },
  [['cm0102.exe', [...new Uint8Array(clubExe())]], ...Object.entries(clubData()).map(([f, b]) => [`Data/${f}`, [...b]])]);
const newSet = async (p) => { await p.fill('#editor-new-name', 'Mine'); await p.click('#editor-new'); await p.waitForSelector('#editor-results .ed-row'); };

const CASES = {
  async careers(b) {
    const made = madeUp(), ctx = await context(b), o = await careers.openPage(sites.careers, ctx, { made });
    await careers.openTab(o.p);
    const listed = await o.p.locator('#careers .who').count();
    await careers.openCareer(o.p, made.tom.rec.id);
    return { ...o, seen: listed === 3 && await o.p.locator('#careers .sea').count() > 0 };
  },
  // A club found, beside its list, and amounts typed into it.
  async 'hub-clubs'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await fakeSaveGame(undefined, { finance: { balance: 59516431, wageBill: 1, topWage: 1 } }) } });
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Leeds.sav"]');
    await o.p.click('#editor-tab-clubs');
    await o.p.fill('#clubs-search', 'juv');
    await o.p.click('#clubs-results [data-club]');
    // By keys, one after another: each replaces what is there (review C341).
    await o.p.click('#editor-form [data-cf="balance"]');
    for (const typed of ['7000000', '8000000']) { await o.p.keyboard.type(typed); await o.p.keyboard.press('Enter'); }
    await o.p.click('#editor-form [data-cf="wageLimit"]');
    await o.p.keyboard.type('80000');
    await o.p.keyboard.press('Tab');
    await o.p.waitForSelector('#editor-save:not([hidden])');
    await o.p.waitForTimeout(300);
    return { ...o, seen: await o.p.inputValue('#editor-form [data-cf="balance"]') === '8,000,000' && await o.p.inputValue('#editor-form [data-cf="wageLimit"]') === '80,000' && await o.p.locator('#editor-form [data-fin]').count() === 21 };
  },
  // The players of a league, one of them beside the list.
  async 'hub-players'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await fakeSaveGame() } });
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Leeds.sav"]');
    await o.p.waitForSelector('#editor-results .ed-row');
    await o.p.selectOption('#editor-nation', { index: 1 });
    await o.p.fill('#editor-search', 'buff');
    await o.p.waitForFunction(() => document.querySelectorAll('#editor-results .ed-row').length === 1);
    await o.p.click('#editor-results .ed-row');
    await o.p.waitForSelector('#editor-results .ed-row.on');
    return { ...o, seen: await o.p.waitForFunction(() => document.getElementById('editor-player')?.textContent === 'Gianluigi Buffon', null, { timeout: 10000 }).then(() => true, () => false) };
  },
  // A player's form: his ability, his club from the names offered, a money box and Undo changes.
  async 'hub-player'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await fakeSaveGame(undefined, { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }] }) } });
    const f = '#editor-form ', tab = async (k) => { await o.p.click(`${f}[data-form-tab="${k}"]`); await o.p.waitForSelector(`${f}[data-form-tab="${k}"][aria-selected="true"]`); };
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Leeds.sav"]');
    await o.p.click('#editor-results .ed-row');
    await tab('contract');
    await o.p.click(`${f}[data-cf="wage"]`);
    await o.p.keyboard.type('75000');
    await o.p.keyboard.press('Tab');
    await tab('personality');
    await o.p.fill(`${f}[data-pick="favClubs:1"]`, 'Italy (Italy)');
    await o.p.press(`${f}[data-pick="favClubs:1"]`, 'Tab');
    await tab('details');
    const born = o.p.locator(`${f}[data-cf="born"]`);
    await born.click({ position: { x: 14, y: 12 } });
    for (const part of ['03', '01', '1982']) await o.p.keyboard.type(part, { delay: 60 });
    await o.p.fill(`${f}[data-cf="ca"]`, '999');
    await o.p.press(`${f}[data-cf="ca"]`, 'Tab');
    await o.p.waitForTimeout(300);
    const has = [await o.p.inputValue(`${f}[data-cf="ca"]`), await born.inputValue()];
    await tab('contract');
    has.push(await o.p.inputValue(`${f}[data-cf="wage"]`), await o.p.textContent('#editor-save'));
    await o.p.click('#editor-reset');
    await o.p.waitForSelector('#editor-reset', { state: 'detached' });
    has.push(await o.p.isVisible('#editor-save'));
    if (has.join('|') !== '200|1982-03-01|75,000|Save the game file (1 changed)|false') console.log(`     hub-player: ${has.join('|')}`);
    return { ...o, seen: has.join('|') === '200|1982-03-01|75,000|Save the game file (1 changed)|false' };
  },
  // The home: a new data set by its name, and that name taken when it is asked for again.
  async 'hub-home'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await fakeSaveGame() } });
    await clubGame(o.p);
    await o.p.click('#editor-open');
    await o.p.waitForSelector('#editor-home [data-open-save="Leeds.sav"]');
    await newSet(o.p);
    await o.p.click('#editor-home-button');
    await o.p.waitForSelector('#editor-home [data-open-set="Mine"]');
    await o.p.fill('#editor-new-name', 'Mine');
    await o.p.click('#editor-new');
    return { ...o, seen: await o.p.waitForFunction(() => /A data set of that name exists/.test(document.getElementById('editor-note').textContent), null, { timeout: 5000 }).then(() => true, () => false) && await o.p.isVisible('#editor-databases') };
  },
  // A club made: its league, its style, the details typed, the squad, one player made again.
  async 'hub-ownclub'(b) {
    const o = await careers.openPage(sites.careers, await context(b), {});
    await clubGame(o.p);
    await o.p.click('#editor-open');
    await newSet(o.p);
    await o.p.click('#editor-tab-ownclub');
    await o.p.selectOption('#oc-nation', { label: 'Italy' });
    await o.p.selectOption('#oc-league', { label: 'Italian Serie B' });
    await o.p.click('#editor-ownclub [data-oc-club]:has-text("AC Milan")');
    await o.p.click('#oc-next');
    await o.p.check('[name="oc-style"][value="semi"]');
    await o.p.fill('[data-cf="size"]', '16');
    await o.p.click('#oc-next');
    await o.p.fill('[data-cf="name"]', 'Harbour Rovers');
    await o.p.fill('[data-cf="stadium"]', 'The Quay');
    await o.p.fill('[data-cf="reputation"]', '100');
    const limit = await o.p.textContent('#oc-limit');
    await o.p.click('[data-cf="cash"]');
    await o.p.keyboard.type('14000');
    await o.p.click('#oc-make');
    await o.p.waitForSelector('.oc-squad-row');
    const squad = await o.p.locator('.oc-squad-row').count();
    await o.p.click('[data-oc-again="3"]');
    await o.p.click('#editor-form [data-oc-step="details"]');
    const cash = await o.p.inputValue('[data-cf="cash"]');
    if (squad !== 16 || cash !== '14,000' || !/14,999/.test(limit)) console.log(`     hub-ownclub: ${squad} ${cash} ${limit}`);
    return { ...o, seen: squad === 16 && cash === '14,000' && /14,999/.test(limit) };
  },
  // A player made, who is in the list then.
  async 'hub-ownplayer'(b) {
    const o = await careers.openPage(sites.careers, await context(b), {});
    await clubGame(o.p);
    await o.p.click('#editor-open');
    await newSet(o.p);
    await o.p.click('#editor-tab-ownplayer');
    await o.p.fill('#editor-form [data-cf="first"]', 'Lee');
    await o.p.fill('#editor-form [data-cf="second"]', 'Hand');
    await o.p.click('#editor-apply');
    return { ...o, seen: await o.p.waitForSelector('#editor-ownplayer .ed-row:has-text("Lee Hand")', { timeout: 5000 }).then(() => true, () => false) };
  },
  // A player/manager found by his job, a value and a contract's end typed in, date part by part.
  async 'hub-staff'(b) {
    const save = await withPlayerManager(await fakeSaveGame(undefined, { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }] }), 1);
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': save } });
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Leeds.sav"]');
    await o.p.click('#editor-tab-managers');
    await o.p.selectOption('#managers-job', '12');
    await o.p.click('#managers-results [data-mgr="1"]');
    await o.p.fill('#editor-form [data-cf="Motivating"]', '7');
    await o.p.press('#editor-form [data-cf="Motivating"]', 'Tab');
    await o.p.click('#editor-form [data-form-tab="contract"]');
    const end = o.p.locator('#editor-form [data-cf="end"]');
    await end.click({ position: { x: 14, y: 12 } });             // its first part, the month
    for (const part of ['06', '30', '2007']) await o.p.keyboard.type(part, { delay: 60 });
    await o.p.keyboard.press('Tab');
    await o.p.waitForSelector('#editor-save:not([hidden])');
    const day = await end.inputValue();
    await o.p.click('#editor-form [data-form-tab="attributes"]');
    const seven = await o.p.inputValue('#editor-form [data-cf="Motivating"]');
    if (day !== '2007-06-30' || seven !== '7') console.log(`     hub-staff: ${day} ${seven}`);
    return { ...o, seen: day === '2007-06-30' && seven === '7' };
  },
  // The players found by an attribute, a star, and one of them beside the list.
  async 'hub-scout'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }] }) } });
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Leeds.sav"]');
    await o.p.click('#editor-tab-scout');
    await o.p.waitForSelector('#scout-results [data-row="1"]');
    await o.p.selectOption('#scout-filters [data-k="position"]', '0');
    await o.p.waitForFunction(() => document.querySelectorAll('#scout-results .ed-row').length === 1);
    await o.p.click('#scout-results .sl-star');
    await o.p.waitForSelector('#scout-results .sl-star[aria-pressed="true"]');
    await o.p.click('#scout-results .ed-row');
    await o.p.waitForSelector('#scout-results .ed-row.on');
    return { ...o, seen: (await o.p.textContent('#editor-player')) === 'Gianluigi Buffon' && await o.p.isVisible('#editor-save') };
  },
  // The squad, and a gap pressed.
  async 'hub-planner-tab'(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Turin.sav': await squadSave() } });
    await o.p.click('#editor-open');
    await o.p.click('#editor-home [data-open-save="Turin.sav"]');
    await o.p.click('#editor-tab-planner');
    await o.p.waitForSelector('#editor-planner .player');
    await o.p.click('#editor-planner [data-gap="lm"]');
    return { ...o, seen: await o.p.locator('#editor-planner .player').count() > 5 && await o.p.evaluate(() => document.activeElement?.id) === 'planner-lm' };
  },
  // Two saves compared, each read in a worker, and a player opened.
  async 'hub-progress'(b) {
    const { files, NOW, THEN } = progress, o = await careers.openPage(sites.careers, await context(b), { saves: { [THEN]: files[THEN], [NOW]: files[NOW] } });
    await o.p.click('#editor-open');
    await o.p.click(`#editor-home [data-open-save="${NOW}"]`);
    await o.p.click('#editor-tab-progress');
    await o.p.click('#editor-progress pg-row .line');
    return { ...o, seen: await o.p.locator('#editor-progress pg-row').count() > 5 && await o.p.locator('#editor-progress .details li').count() > 0 };
  },
  // A small invented career read and a country ticked; the worker of the merge, a module, answers (here that it was given nothing).
  // Chrome without a window calls itself HeadlessChrome, which the page does not offer this to.
  async leagues(b) {
    const { bytes, database } = career({ season: [2001, 1] }), chrome = b.browserType().name() === 'chromium';
    const o = await careers.openPage(sites.careers, await context(b, chrome ? { userAgent: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${b.version()} Safari/537.36` } : {}), { saves: { 'Leeds.sav': bytes } });
    await o.p.evaluate((files) => { for (const [n, d] of Object.entries(files)) window.Module.FS.writeFile(`/game/Data/${n}`, new Uint8Array(d)); }, Object.fromEntries(Object.entries(database).map(([n, d]) => [n, [...d]])));
    await o.p.click('#editor-open');
    await o.p.click('#editor-leagues');
    await o.p.check('#leagues-open input[value="Holland"]');
    const answers = await o.p.evaluate(() => new Promise((done) => { const w = new Worker('/leaguesmaker.js', { type: 'module' }); w.onmessage = (e) => done(typeof e.data.error); w.onerror = (e) => done(e.message); w.postMessage({ merge: {} }); }));
    return { ...o, seen: await o.p.isEnabled('#leagues-go') && answers === 'string' };
  },
  // Firefox on a computer has no steps to show, so it says that it is a Mac's Safari; what draws them is the browser's own.
  async install(b) {
    const o = await installs.openPage(b, sites.install, { saves: ['Leeds 2004.sav'], ctx: await context(b, { userAgent: installs.BROWSERS.mac.userAgent }) });
    await installs.toGame(o.p);
    await installs.openSteps(o.p);
    return { ...o, seen: await o.p.locator('#install li').count() > 0 };
  },
  // One answer, and the later questions gone after "No, I prefer to play alone"; sent.
  async poll(b) {
    const ctx = await context(b), errors = [];
    await ctx.addInitScript(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(sites.poll.BASE);
    await p.click('#go');
    await p.waitForFunction(() => window.__fake);
    await p.click('#help-open');
    await p.click('#help-poll');
    await p.check('#poll input[value="weekly"]');
    await p.check('#poll input[value="alone"]');
    const left = await p.waitForFunction(() => document.querySelectorAll('#poll legend').length === 1).then(() => true, () => false);
    await p.click('#poll-send');
    return { p, errors, seen: left && await p.waitForSelector('#poll-done').then(() => true, () => false) };
  },
  // The timeline of a career, and its PDF and picture made.
  async timeline(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await careerSave() } });
    await o.p.click('#saves-open');
    await o.p.click('#saves-list tr:has-text("Leeds.sav") button[data-review]');
    await o.p.waitForSelector('#review .stop .review');
    await o.p.click('#review [data-story-share]');
    const names = [];
    for (const what of ['save-pdf', 'save-picture']) {
      await o.p.waitForSelector(`#review [data-story="${what}"]:not([aria-disabled])`);
      const [d] = await Promise.all([o.p.waitForEvent('download'), o.p.click(`#review [data-story="${what}"]`)]);
      names.push(d.suggestedFilename());
    }
    return { ...o, seen: names[0].endsWith('.pdf') && names[1].endsWith('.png') };
  },
  // A season with its table and facts, and the picture drawn.
  async review(b) {
    const o = await careers.openPage(sites.careers, await context(b), { saves: { 'Leeds.sav': await careerSave() } });
    await o.p.click('#saves-open');
    await o.p.click('#saves-list tr:has-text("Leeds.sav") button[data-review]');
    await o.p.click('#review [data-review-year="2001"]');
    await o.p.waitForSelector('#review .rv-facts');
    const said = await o.p.locator('#review .rv-table tr.me').count() === 1 && await o.p.locator('#review .rv-fact').count() > 5;
    await o.p.click('#review [data-review-picture]');
    await o.p.waitForSelector('#review-text');
    return { ...o, seen: said && await o.p.evaluate(() => { const c = document.querySelector('#review canvas'); return c.width === 1200 && c.getContext('2d').getImageData(600, 300, 1, 1).data[3] === 255; }) };
  },
};

try {
  const names = screensIn(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../app/src/screens.ts'), 'utf8'));
  check('each screen of screens.ts has a case here', names.every((n) => n in CASES), names.filter((n) => !(n in CASES)));
  for (const { name, pack, kind, version } of OLD) {
    // Firefox's own walls around a page need what CI's Ubuntu no longer gives a program without its profile (user namespaces),
    // and one of 2023 then ends each page as it opens. Not what is checked here.
    const b = await packed(pack)[kind].launch({ env: { ...process.env, MOZ_DISABLE_CONTENT_SANDBOX: '1' } });
    check(`${name} is the one`, version.test(b.version()), b.version());
    for (const [screen, open] of Object.entries(CASES)) {
      try {
        const { p, errors, seen } = await open(b);
        const wrong = [...errors, ...(await p.evaluate(() => document.getElementById('log')?.textContent ?? '')).split('\n').filter((l) => /a screen's error|did not load/.test(l))];
        check(`${name}: ${screen} opens and can be used`, seen);
        check(`${name}: ${screen}: no error on the page`, !wrong.length, wrong.join('\n'));
        if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `${screen}-${kind}.png`) }); }
        await p.context().close();
      } catch (e) { check(`${name}: ${screen} ran to its end`, false, e.message.split('\n').slice(0, 8).join(' | ')); }
    }
    await b.close();
  }
} finally { for (const s of Object.values(sites)) await s.close(); }
console.log(ok ? 'old browsers check: all ok' : 'old browsers check: FAILED');
process.exit(ok ? 0 : 1);
