// The browser check of the save editor (editor.js, savedit.js): the page with the stand-in engine, a small saved
// game in the game's format (fakes.mjs) in the user folder, Saved games, Edit, a search, a change, Save.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/editor-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { DATA_SET_FILES } from '../dataset.js';
import { SaveGame } from '../savedit.js';
import { fakeDataSet, fakeSaveGame } from './fakes.mjs';
import { holdersOf } from './heap-holders.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-editor-check-'));
const game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const exe = Buffer.from('MZ the game');
writeFileSync(join(game, 'cm0102.exe'), exe);
// The game's own database: a small data set in its format, which a new data set copies.
const sha = (b) => createHash('sha256').update(b).digest('hex');
let manifest = `${sha(exe)}\t${exe.length}\tcm0102.exe\n`;
for (const [name, bytes] of Object.entries(fakeDataSet())) {
  writeFileSync(join(game, 'Data', name), bytes);
  manifest += `${sha(bytes)}\t${bytes.length}\tData/${name}\n`;
}
writeFileSync(join(tmp, 'manifest.tsv'), manifest);
const fakeStaffLength = fakeDataSet()['staff.dat'].length;
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir: join(HERE, '../app/dist-check') });     // the Angular tabs: node web/build-app.mjs --check
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let ok = true;
// The phase of the visit mark's memory breadcrumb (breadcrumb.js): what a sudden-stop report would name.
const crumbPhase = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('cm0102-visit'))?.crumb?.phase ?? null; } catch { return null; } });
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const browser = await chromium.launch();
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `editor-${name}.png`) }); } };
const save = await fakeSaveGame();
const fileOf = (page, path) => page.evaluate((p) => { try { return Array.from(window.Module.FS.readFile(p)); } catch { return null; } }, path);

// The data set editor: the Editor button, a new data set from the game's data, an edit, a new player, Save, Delete.
async function dataSets(p, label) {
  await p.click('#editor-open');
  await p.waitForSelector('#editor[open] #editor-new');
  check(`${label}: the Editor lists the saved games and offers a new data set`, (await p.$$('[data-open-save]')).length === 2);
  check(`${label}: on the Editor's start, no way back to it`, !(await p.isVisible('#editor-home-button')));
  check(`${label}: its name is Squad Hub, in the bar and as the title`, (await p.textContent('#editor-title')) === 'Squad Hub'
    && (await p.textContent('#editor-open')).trim() === 'Squad Hub');
  await p.fill('#editor-new-name', 'May 2026');
  await p.click('#editor-new');
  check(`${label}: a name with a month and year is refused`, /season/.test(await p.textContent('#editor-note')));
  {                                                   // a file opened while the new data set is copied stays open: its changes went unasked
    await p.fill('#editor-new-name', 'Late set');
    const save = await p.evaluate(() => { const b = document.querySelector('[data-open-save]'); document.getElementById('editor-new').click(); b.click(); return b.dataset.openSave; });
    await p.waitForFunction(() => /Late set is ready/.test(document.getElementById('editor-note').textContent), null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(500);
    check(`${label}: a save opened while a new data set is made stays open, and the set is there`, (await p.textContent('#editor-title')) === save
      && await p.evaluate(() => window.Module.FS.readdir('/user/Databases').includes('Late set')) && /Late set is ready: open it from the start of Squad Hub/.test(await p.textContent('#editor-note')), `${await p.textContent('#editor-title')}: ${await p.textContent('#editor-note')}`);
    await p.click('#editor-home-button');
    await p.evaluate(() => { const { FS } = window.Module, at = '/user/Databases/Late set'; for (const f of FS.readdir(at)) if (!/^\.+$/.test(f)) FS.unlink(`${at}/${f}`); FS.rmdir(at); });
  }
  await p.fill('#editor-new-name', 'Test set');
  await p.click('#editor-new');
  await p.waitForSelector('#editor .ed-row', { timeout: 30000 });
  const listed = (await p.$$eval('#editor .ed-row', (b) => b.map((x) => `${x.parentElement.id}: ${x.querySelector('b').textContent}`))).join();
  check(`${label}: New data set copies the game's data and opens it`, listed === ['Gianluigi Buffon', 'Alessandro Del Piero', 'Mario Rossi'].map((n) => `editor-results: ${n}`).join()
    && await p.isVisible('#editor-add'), listed);
  {                                                   // the keys: the tabs a data set shows, and none of a save's hidden ones
    await p.focus('#editor-tabs [data-pane="players"]');
    const went = [];
    for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight']) { await p.keyboard.press(key); went.push(await p.evaluate(() => document.querySelector('#editor-tabs [aria-selected="true"]')?.dataset.pane)); }
    check(`${label}: a data set's tabs by the keys: Create club, Create player, and round to Players`, went.join() === 'ownclub,ownplayer,players', went.join());
    if (went.at(-1) !== 'players') await p.click('#editor-tabs [data-pane="players"]');
  }
  await p.fill('#editor-search', 'del piero');
  await p.waitForFunction(() => document.querySelectorAll('.ed-row').length === 1);
  await p.click('.ed-row');
  await p.waitForSelector('#editor-form [data-cf="first"]');
  // The spec's point 3 (Create your own club): the editor says how a data set's player gets his level.
  check(`${label}: a data set player's form says CA sets his level, the attributes his shape`,
    /sets the level of his attributes from his current ability \(CA\)/.test(await p.textContent('#editor-form')));
  check(`${label}: a data set player has his names, nation, club and contract too`, (await p.inputValue('[data-cf="first"]')) === 'Alessandro'
    && (await p.inputValue('[data-cf="club"]')) === 'Juventus (Italy)' && (await p.inputValue('[data-cf="Pace"]')) === '12');
  check(`${label}: the Club field suggests the data set's clubs`, await p.$eval('[data-cf="club"]', (i) => [...(i.list?.options ?? [])].some((o) => o.value === 'AC Milan (Italy)')));
  await p.fill('[data-cf="Finishing"]', '20');
  await p.fill('[data-cf="club"]', 'AC Milan (Italy)');
  await p.fill('[data-cf="common"]', 'Pinturicchio');
  await p.press('[data-cf="common"]', 'Tab');
  await p.waitForSelector('#editor-save', { state: 'visible' });
  check(`${label}: a change counts when the field is left, with no Apply`, /^Applied/.test(await p.textContent('#editor-note')) && !(await p.$('#editor-apply')),
    await p.textContent('#editor-note'));
  check(`${label}: the Save button shows once there is a change`, await p.isVisible('#editor-save'));
  await p.click('#editor-add');
  await p.waitForSelector('#editor-form #editor-apply');
  await p.fill('[data-cf="first"]', 'Marco');
  await p.fill('[data-cf="second"]', 'Testa');
  await p.fill('[data-cf="club"]', 'Juventus (Italy)');
  await p.fill('[data-cf="Pace"]', '19');
  await p.fill('[data-cf="ca"]', '150');
  await shot(p, 'new-player');
  await p.click('#editor-apply');
  check(`${label}: Add this player`, /^Added/.test(await p.textContent('#editor-note')), await p.textContent('#editor-note'));
  check(`${label}: two players changed`, (await p.textContent('#editor-save')) === 'Save the data set (2 changed)');
  await p.waitForSelector('#editor-form:not(:has(#editor-apply)) [data-cf="club"]');      // his own form, in place of the new player's
  await p.fill('[data-cf="club"]', 'Atletico Nowhere');
  await p.press('[data-cf="club"]', 'Tab');
  check(`${label}: a club that does not exist is refused`, /no club called/.test(await p.textContent('#editor-note')), await p.textContent('#editor-note'));
  await p.click('#editor-save');
  await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent), null, { timeout: 30000 });
  const back = await p.evaluate(async () => {
    const { DataSet, DATA_SET_FILES } = await import('/dataset.js');
    const FS = window.Module.FS, dir = '/user/Databases/Test set';
    const ds = new DataSet(Object.fromEntries(DATA_SET_FILES.map((f) => [f, FS.readFile(`${dir}/${f}`)])));
    return ds.players().map((x) => `${x.name}|${x.club}|${x.ca}`).sort();
  });
  check(`${label}: the data set's files hold the edit and the new player`,
    back.join() === 'Gianluigi Buffon|Juventus|187,Marco Testa|Juventus|150,Mario Rossi||60,Pinturicchio|AC Milan|183', back.join());
  const own = await p.evaluate(() => window.Module.FS.readFile('/game/Data/staff.dat').length);
  check(`${label}: the game's own data stays as it was`, own === fakeStaffLength, `${own}`);
  await shot(p, 'data-set');
  await p.click('#editor-home-button');
  await p.waitForSelector('[data-open-set="Test set"]');
  // The owner, 16 December 2026: data sets are managed in one place, Saved games, Databases. Squad Hub's home has no Delete,
  // and leads there with Open Databases.
  check(`${label}: Squad Hub's home has no Delete for a data set, and Open Databases`, !(await p.locator('[data-delete-set]').count()) && await p.isVisible('#editor-databases'));
  await p.click('#editor-databases');
  await p.waitForSelector('#saves[open] #sets-list');
  check(`${label}: Open Databases opens Saved games on the Databases tab`, await p.isVisible('#sets') && !(await p.locator('#editor[open]').count()));
  await p.click('#sets-list tr:has-text("Test set") button[data-more]');
  await p.click('#sets-list tr:has-text("Test set") [data-set-delete]');
  await p.waitForFunction(() => !/Test set/.test(document.getElementById('sets-list').textContent));
  check(`${label}: Delete (in Databases) takes the data set away`, !(await p.evaluate(() => { try { window.Module.FS.readdir('/user/Databases/Test set'); return true; } catch { return false; } })));
  await p.click('#saves-close');
}

// The data sets in Saved games: New, Use (with and without the runtime call), Download, Upload of a zip and of the
// 20 files, Delete.
async function setsPanel(p, label) {
  const { zipEntries } = await import('../zip.js');
  await p.click('#saves-open');
  await p.click('#saves .tabs [data-tab="sets"]');
  check(`${label}: Saved games has a Data sets section`, await p.isVisible('#sets') && /No data sets yet/.test(await p.textContent('#sets-list')));
  await p.click('#sets-new');
  await p.waitForSelector('#editor[open] #editor-new');
  await p.fill('#editor-new-name', 'Panel set');
  await p.click('#editor-new');
  await p.waitForSelector('#editor .ed-row', { timeout: 30000 });
  await p.click('#editor-close');
  await p.click('#saves-open');
  await p.click('#saves .tabs [data-tab="sets"]');
  await p.waitForSelector('#sets-list [data-set-use]');
  await p.click('#sets-list [data-set-use]');
  check(`${label}: Use asks the season; a copy of the game's data starts at 2001/02`, (await p.inputValue('#sets-season')) === '2001');
  await p.click('#sets-list [data-set-go]');
  const settings = await p.evaluate(() => { const t = window.Module.FS.readFile('/user/settings.txt'); return typeof t === 'string' ? t : new TextDecoder().decode(t); });
  check(`${label}: with an engine before the runtime call: the settings file, for the next start`,
    /database = folder:Panel set\n/.test(settings) && /season = 2001\/02\n/.test(settings) && /next start of this page/.test(await p.textContent('#sets-note')),
    JSON.stringify({ settings, note: await p.textContent('#sets-note') }));
  await p.evaluate(() => {
    const M = window.Module, old = M.ccall;
    M._rt_web_choose_data_set = () => 1;
    M.ccall = (n, r, t, a) => (n === 'rt_web_choose_data_set' ? ((window.__chosen = a), 1) : old(n, r, t, a));
  });
  await p.click('#sets-list [data-set-use]');
  await p.selectOption('#sets-season', '2025');
  await p.click('#sets-list [data-set-go]');
  check(`${label}: with the runtime call: chosen at once, in the season asked`, JSON.stringify(await p.evaluate(() => window.__chosen)) === '["Panel set",2025]'
    && /The next new game starts Panel set in 2025\/26/.test(await p.textContent('#sets-note')));
  const [download] = await Promise.all([p.waitForEvent('download'), p.click('#sets-list [data-set-download]')]);
  const zipPath = await download.path();
  const zip = new Uint8Array((await import('node:fs')).readFileSync(zipPath));
  const names = zipEntries(zip).map((e) => e.name);
  check(`${label}: Download gives a zip of the folder with its 20 files`, download.suggestedFilename() === 'Panel set.zip' && names.length === 20 && names.every((n) => n.startsWith('Panel set/')));
  await p.setInputFiles('#sets-file', { name: 'Panel set.zip', mimeType: 'application/zip', buffer: Buffer.from(zip) });
  await p.waitForFunction(() => /^Uploaded/.test(document.getElementById('sets-note').textContent), null, { timeout: 30000 });
  await p.evaluate(() => { window.prompt = () => 'Loose files'; });      // the name asked for the 20 files
  await p.setInputFiles('#sets-file', Object.entries(fakeDataSet()).map(([name, b]) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(b) })));
  await p.waitForFunction(() => /Uploaded Loose files/.test(document.getElementById('sets-note').textContent), null, { timeout: 30000 });
  const listed = await p.$$eval('#sets-list tr td:first-child', (t) => t.map((x) => x.textContent).filter((x) => x && !/Season/.test(x)));
  check(`${label}: Upload: a zip (a free name) and the 20 files (named)`, listed.join() === 'Loose files,Panel set,Panel set (2)', listed.join());
  // Use on an uploaded data set opens with the game's last season; one stored with a season keeps that season.
  const useSeason = async (name) => { await p.click(`#sets-list tr:has(td:first-child:text-is("${name}")) [data-set-use]`); return p.inputValue('#sets-season'); };
  const uploadedIn = await useSeason('Loose files');
  await p.evaluate(() => window.Module.FS.writeFile('/user/Databases/Panel set (2)/.web.json', JSON.stringify({ season: 2025 })));
  await p.click('#saves-close');
  await p.click('#saves-open');
  await p.click('#saves .tabs [data-tab="sets"]');
  const keptIn = await useSeason('Panel set (2)');
  check(`${label}: Use opens an uploaded data set with 2026/27, and one stored with 2025/26 with that`, uploadedIn === '2026' && keptIn === '2025', `${uploadedIn} ${keptIn}`);
  await p.setInputFiles('#sets-file', { name: 'staff.dat', mimeType: 'application/octet-stream', buffer: Buffer.from(fakeDataSet()['staff.dat']) });
  check(`${label}: one database file alone is refused`, /go together/.test(await p.textContent('#sets-note')));
  await shot(p, 'sets');
  await p.click('#sets-list tr:has([data-set-delete="0"]) button[data-more]');   // Delete is in the row's ⋯ menu
  await p.click('#sets-list [data-set-delete="0"]');                   // the page's confirm: accepted by the check's handler
  await p.waitForFunction(() => !/Loose files/.test(document.getElementById('sets-list').textContent));
  check(`${label}: Delete`, !(await p.textContent('#sets-list')).includes('Loose files'));
  await p.click('#saves-close');
}

// A large data set on an iPhone while the game runs (bigset.js; the triage of 10 December 2026, 3d; the owner's C92): the
// page asks in its own box, with three ways: open it on its own (recommended: stores the user folder and loads the page
// again with the editor alone, the game's main not called), open it here anyway (beside the game, as before), or Cancel.
// Back to the game, or any later load, starts the game. A save being written finishes before the reload. Under the line
// (the 139,769-player set of the reports, a small one) or on another device: in place, nothing asked.
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
const IPHONE = { userAgent: IPHONE_UA, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// Squad Hub's start with 30 saves and 6 databases (the owner's iPhone, 23 December 2026: the saves ran out of the window
// and nothing scrolled, so the databases were out of reach): the databases' heading is seen at once, and a finger on the
// saves reaches the last one, a finger on the databases the last of them and Open Databases. By touch, not by wheel.
async function hubStart() {
  for (const [label, viewport] of [['upright', { width: 390, height: 664 }], ['a small phone', { width: 320, height: 500 }], ['sideways', { width: 750, height: 340 }]]) {
    const ctx = await browser.newContext({ ...IPHONE, viewport });
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(BASE);
    await p.click('#go');
    await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await p.evaluate((files) => {
      const { FS } = window.Module;
      for (let i = 1; i <= 30; i++) FS.writeFile(`/user/Career ${String(i).padStart(2, '0')}.sav`, new Uint8Array(100));
      try { FS.mkdir('/user/Databases'); } catch { /* there */ }
      for (let i = 1; i <= 6; i++) { FS.mkdir(`/user/Databases/My set ${i}`); for (const f of files) FS.writeFile(`/user/Databases/My set ${i}/${f}`, new Uint8Array(10)); }
    }, DATA_SET_FILES);
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.waitForSelector('#editor[open] #editor-new', { state: 'attached' });
    await p.waitForTimeout(300);
    // Seen whole: inside the window's padding, and nothing over it.
    const seen = (sel) => p.evaluate((q) => {
      const el = [...document.querySelectorAll(q)].at(-1), d = document.getElementById('editor');
      if (!el) return false;
      const r = el.getBoundingClientRect(), b = d.getBoundingClientRect(), pad = parseFloat(getComputedStyle(d).paddingBottom);
      return r.height > 0 && r.top >= b.top && r.bottom <= b.bottom - pad + 1 && [...el.getClientRects()].every((c) => el.contains(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)));   // a link may take two lines
    }, sel);
    // A finger drags what is seen of an element (the first of the list that is) towards the target, until it is seen (at most 15 times).
    const cdp = await ctx.newCDPSession(p);
    const swipeTo = async (from, target) => {
      for (let i = 0; i < 15 && !(await seen(target)); i++) {
        const at = await p.evaluate(([q, want]) => {
          const d = document.getElementById('editor-home').getBoundingClientRect();   // the head over it does not scroll
          const r = q.split(', ').flatMap((one) => [...document.querySelectorAll(one)]).map((e) => e.getBoundingClientRect()).find((x) => x.height && x.bottom > d.top + 12 && x.top < d.bottom - 12);
          if (!r) return null;
          const top = Math.max(r.top, d.top + 2), bottom = Math.min(r.bottom, d.bottom - 2);
          // Up unless it is above what its scrolling box, or the box around that, shows.
          const el = [...document.querySelectorAll(want)].at(-1), goal = el.getBoundingClientRect();
          let up = true;
          for (let box = el.parentElement; box && box.id !== 'editor'; box = box.parentElement) if (/auto/.test(getComputedStyle(box).overflowY) && goal.top < box.getBoundingClientRect().top) up = false;
          return { x: Math.round(r.left + 40), y: Math.round(top + (bottom - top) * (up ? 0.7 : 0.3)), up };
        }, [from, target]);
        if (!at) return false;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] });
        for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: at.y + (at.up ? -14 : 14) * k }] }); await p.waitForTimeout(12); }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await p.waitForTimeout(250);
      }
      return seen(target);
    };
    await shot(p, `start-${label.replace(/ /g, '-')}`);
    check(`start, ${label}: 30 saves and 6 databases listed`, (await p.$$('[data-open-save^="Career"]')).length === 30 && (await p.$$('[data-open-set]')).length === 6);
    check(`start, ${label}: the databases' heading is seen at once`, await seen('#editor-home section:last-of-type h4'));
    check(`start, ${label}: a finger on the saves reaches the last one`, await swipeTo('#editor-home section:first-of-type .ed-files', '[data-open-save="Career 30.sav"]'));
    check(`start, ${label}: a finger on the databases reaches the last one`, await swipeTo('#editor-home section:last-of-type .ed-files, #editor-home section:last-of-type h4', '[data-open-set="My set 6"]'));
    const rest = '#editor-home section:last-of-type .small, #editor-home section:last-of-type .row, #editor-home section:last-of-type .ed-files';
    for (const [what, sel] of [['New data set', '#editor-new'], ['Open Databases', '#editor-databases']]) {
      check(`start, ${label}: and ${what}`, await swipeTo(rest, sel), await p.evaluate((q) => JSON.stringify([...document.querySelector(q).getClientRects()].map((c) => [c.left, c.top, c.right, c.bottom].map(Math.round))), sel));
    }
    check(`start, ${label}: Close is still in the window`, await seen('#editor-close'));
    await shot(p, `start-${label.replace(/ /g, '-')}-end`);
    check(`start, ${label}: no page errors`, errors.length === 0, errors.join('; '));
    await ctx.close();
  }
}
async function bigSets() {
  const BIG = 'Big 2025', MID = 'Mid 2024';
  const sets = { big: fakeDataSet({ extra: 152479 - 3 }), mid: fakeDataSet({ extra: 139769 - 3 }), small: fakeDataSet() };
  const seed = {};
  for (const f of Object.keys(sets.big)) {
    seed[`/user/Databases/${BIG}/${f}`] = `/__bigset/big/${f}`;
    seed[`/user/Databases/${MID}/${f}`] = `/__bigset/mid/${f}`;
    seed[`/user/Databases/Small/${f}`] = `/__bigset/small/${f}`;
  }
  const open = async (opts, { saving = false } = {}) => {
    const ctx = await browser.newContext(opts);
    await ctx.route('**/__bigset/**', (route) => {
      const [, which, f] = /\/__bigset\/(\w+)\/(.+)$/.exec(new URL(route.request().url()).pathname);
      route.fulfill({ status: 200, contentType: 'application/octet-stream', body: Buffer.from(sets[which][decodeURIComponent(f)]) });
    });
    await ctx.addInitScript(([s, flag]) => { window.__userSeedUrls = s; window.__inGame = true; if (flag) window.__savingFlag = true; }, [seed, saving]);
    const p = await ctx.newPage();
    const errors = [], natives = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => { natives.push(d.message()); return d.accept(); });
    await p.goto(BASE);
    return { ctx, p, errors, natives };
  };
  // The start box shows while game files are to be fetched; a later load starts at once.
  const started = async (p, done) => {
    await p.waitForFunction(`document.getElementById('go') || (${done})`, null, { timeout: 60000 });
    if (await p.$('#go')) await p.click('#go');
    await p.waitForFunction(done, null, { timeout: 90000 });
  };
  const GAME = 'Boolean(window.__fake)', ALONE = "Boolean(document.querySelector('#editor[open] .ed-row'))";
  const flag = (p) => p.evaluate(() => sessionStorage.getItem('cm0102-editor-alone'));
  const loadedAt = (p) => p.evaluate(() => performance.timeOrigin);
  const reloaded = (p, t) => p.waitForFunction((x) => performance.timeOrigin !== x, t, { timeout: 30000 }).catch(() => {});
  const askOpen = (p) => p.isVisible('#bigset-ask');
  // The data set from Squad Hub's start; asked: the box is waited for (or, for a set that opens, its rows).
  const openSet = async (p, name, { asked = false } = {}) => {
    if (!(await p.isVisible('#editor'))) await p.click('#editor-open');
    else if (await p.isVisible('#editor-home-button')) await p.click('#editor-home-button');
    await p.click(`[data-open-set="${name}"]`);
    if (asked) await p.waitForSelector('#bigset-ask[open]', { timeout: 30000 });
    else await p.waitForFunction((n) => document.getElementById('editor-title').textContent === n && document.querySelector('#editor[open] .ed-row'), name, { timeout: 60000 });
  };

  // An iPhone: the box and its three ways; Cancel; under the line in place; here anyway; on its own; back to the game.
  let { ctx, p, errors, natives } = await open(IPHONE);
  await started(p, GAME);
  const first = await loadedAt(p);
  await openSet(p, BIG, { asked: true });
  const box = (await p.textContent('#bigset-ask')).replace(/\s+/g, ' ');
  const ways = await p.$$eval('#bigset-ask button', (b) => b.filter((x) => !x.hidden).map((x) => [x.id, x.textContent.trim(), x.classList.contains('primary')]));
  check('iPhone, big data set: the page\'s own box asks, in plain words, with the save first', natives.length === 0
    && box.includes(`${BIG} is a large data set (152,479 players)`) && /Save your game first/.test(box) && /Open it here anyway/.test(box), box);
  check('iPhone, big data set: three ways, on its own the recommended one', JSON.stringify(ways.map((w) => w[0]).sort()) === '["bigset-alone","bigset-cancel","bigset-here"]'
    && ways.find((w) => w[0] === 'bigset-alone')?.[2] === true && ways.find((w) => w[0] === 'bigset-here')?.[1] === 'Open it here anyway', JSON.stringify(ways));
  await shot(p, 'bigset-ask');
  await p.click('#bigset-cancel');
  await p.waitForTimeout(1000);
  check('iPhone, big data set, Cancel: no reload, no note, the data set not opened', !(await askOpen(p))
    && (await loadedAt(p)) === first && (await flag(p)) === null && (await p.textContent('#editor-title')) !== BIG);
  await openSet(p, MID);
  check('iPhone, a data set of 139,769 players (under the line): opens in place, nothing asked', !(await askOpen(p)) && (await p.textContent('#editor-title')) === MID);
  await openSet(p, 'Small');
  check('iPhone, small data set: opens in place, nothing asked', !(await askOpen(p)) && (await p.textContent('#editor-title')) === 'Small');
  await openSet(p, BIG, { asked: true });
  await p.click('#bigset-here');
  await p.waitForFunction((n) => document.getElementById('editor-title').textContent === n && document.querySelector('#editor[open] .ed-row'), BIG, { timeout: 60000 });
  check('iPhone, big data set, Open it here anyway: opens beside the game, as before (no reload, no note)', (await loadedAt(p)) === first
    && (await flag(p)) === null && (await p.$$('.ed-row')).length > 0 && Boolean(await p.evaluate(() => window.__fake)));
  await p.evaluate(() => { window.__slowStore = 1500; window.__mark = window.__syncLog.length; });
  await openSet(p, BIG, { asked: true });
  // No initial focus (the owner, 12 December 2026): the box itself has it, no button of it; Enter still means "on its own".
  check('iPhone, big data set: the box opens with no button focused (the box has the focus)', await p.evaluate(() => document.activeElement?.id === 'bigset-ask'));
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => /Opening the editor on its own/.test(document.getElementById('overlay').textContent), null, { timeout: 5000 });
  const storing = await p.waitForFunction(() => window.__syncLog.slice(window.__mark).includes('store'), null, { timeout: 5000 }).then(() => true, () => false);
  check('iPhone, big data set, on its own: the user folder is being stored before the page loads again', storing && (await loadedAt(p)) === first);
  await reloaded(p, first);
  await started(p, ALONE);
  const alone = await p.evaluate(() => ({ main: window.__fakeAt ?? null, loads: window.__syncs.load, step: JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.step,
    log: document.getElementById('log').textContent }));
  check('the editor on its own: the data set open, the game\'s main not called', (await p.textContent('#editor-title')) === BIG && alone.main === null
    && (await p.$$('.ed-row')).length > 0, JSON.stringify({ main: alone.main }));
  check('the editor on its own: the user folder read as on any start, the note gone, Back to the game shown',
    alone.loads === 1 && (await flag(p)) === null && await p.isVisible('#editor-back-game'));
  check('the editor on its own: its step is named, and the reload is no sudden stop', alone.step === 'in the editor on its own'
    && !/stopped without the page closing/.test(alone.log) && /the editor on its own, for the data set Big 2025/.test(alone.log), alone.step);
  await shot(p, 'alone');
  // The owner, 16 December 2026: where Squad Hub is the only window, a data set keeps its Delete there.
  await p.click('#editor-home-button');
  await p.waitForSelector('[data-delete-set]').catch(() => {});
  check('the editor on its own: the data set list has Delete (no Databases here)', await p.locator('[data-delete-set]').count() > 0 && !(await p.locator('#editor-databases').count()));
  await p.click('#editor-close');
  check('the editor on its own, closed: a box with Back to the game and Squad Hub', await p.isVisible('#alone-back') && await p.isVisible('#alone-editor'));
  await shot(p, 'alone-closed');
  const aloneAt = await loadedAt(p);
  await p.click('#alone-back');
  await reloaded(p, aloneAt);
  await started(p, GAME);
  check('Back to the game: the game starts, the editor\'s button for it gone', Boolean(await p.evaluate(() => window.__fake)) && !(await p.isVisible('#editor-back-game')));
  check('iPhone: no page errors, no browser box', errors.length === 0 && natives.length === 0, `${errors.join('; ')} ${natives.join('; ')}`);
  await ctx.close();

  // A save being written when the player says on its own: the reload waits for it; a later load starts the game.
  ({ ctx, p, errors } = await open(IPHONE, { saving: true }));
  await started(p, GAME);
  const before = await loadedAt(p);
  await p.evaluate(() => { window.__saving = true; });
  await openSet(p, BIG, { asked: true });
  await p.click('#bigset-alone');
  await p.waitForTimeout(2500);
  check('a save being written: the page waits, it does not load again yet', (await loadedAt(p)) === before
    && /Opening the editor on its own/.test(await p.textContent('#overlay')));
  await p.evaluate(() => { window.__saving = false; });
  await reloaded(p, before);
  await started(p, ALONE);
  check('the save written, then the editor on its own', (await p.textContent('#editor-title')) === BIG);
  await p.reload();
  await started(p, GAME);
  check('a reload of the editor on its own starts the game (the note does not stay)', Boolean(await p.evaluate(() => window.__fake)) && (await flag(p)) === null);
  check('save waited: no page errors', errors.length === 0, errors.join('; '));
  await ctx.close();

  // A computer: the big data set opens in place, as before.
  ({ ctx, p, errors } = await open({ viewport: { width: 1280, height: 820 } }));
  await started(p, GAME);
  await openSet(p, BIG);
  check('a computer: the big data set opens in place, nothing asked', !(await askOpen(p)) && (await p.textContent('#editor-title')) === BIG);
  check('computer: no page errors', errors.length === 0, errors.join('; '));
  await ctx.close();
}

// Squad Hub closed while a save is being written (a big one takes seconds on a phone; here the write is held): Edit, Play and
// Delete of that save in Saved games wait for it, and say so.
async function whileWritten(p, label) {
  const NAME = 'Held write.sav';
  const caOf = async () => { const bytes = await fileOf(p, `/user/${NAME}`); if (!bytes) return null; const g = new SaveGame(new Uint8Array(bytes)); return g.read(g.search('del piero')[0].row).ca; };
  const press = async (what) => {
    if (what !== 'play') await p.click(`#saves-list tr:has-text("${NAME}") button[data-more]`);
    await p.click(`#saves-list tr:has-text("${NAME}") button[data-${what}]`);
  };
  // CA is changed to ca and saved, and Squad Hub closed with the write held; then Saved games is open.
  const heldAt = async (ca) => {
    await p.fill('#editor-search', 'del pie');
    await p.waitForFunction(() => document.querySelectorAll('.ed-row').length === 1);
    await p.click('.ed-row');
    await p.click('#editor-form [data-form-tab="details"]');
    await p.fill('[data-cf="ca"]', String(ca));
    await p.press('[data-cf="ca"]', 'Tab');
    await p.evaluate(() => {
      const { arrayBuffer } = Blob.prototype;
      window.__held = new Promise((begun) => {
        Blob.prototype.arrayBuffer = function () {           // the first whole save that is read: the one to write
          if (this.size < 200000) return arrayBuffer.call(this);
          Blob.prototype.arrayBuffer = arrayBuffer;
          return new Promise((ok) => { window.__letWrite = () => ok(arrayBuffer.call(this)); begun(); });
        };
      });
    });
    await p.click('#editor-save');
    await p.evaluate(() => window.__held);
    await p.click('#editor-close');
    await p.click('#saves-open');
  };
  const waits = (at) => p.waitForFunction((x) => document.getElementById(x).textContent === 'Writing the game file…', at, { timeout: 3000 }).then(() => true, () => false);
  const played = () => p.evaluate(() => (window.__played ?? []).length);
  await p.evaluate(([b, n]) => window.Module.FS.writeFile(`/user/${n}`, new Uint8Array(b)), [Array.from(save), NAME]);
  await p.click('#saves-open');
  await press('edit');
  await p.waitForSelector('#editor[open] .ed-row');

  await heldAt(150);
  await press('edit');
  const said = await waits('editor-note'), early = await p.locator('#editor .ed-row').count();
  await p.evaluate(() => window.__letWrite());
  await p.waitForSelector('#editor[open] .ed-row');
  check(`${label}: a save opened again while it is written waits for it, and says so`, said && early === 0, `${said} ${early}`);
  await p.fill('#editor-search', 'del pie');
  await p.waitForFunction(() => document.querySelectorAll('.ed-row').length === 1);
  await p.click('.ed-row');
  await p.click('#editor-form [data-form-tab="details"]');
  check(`${label}: and it has the change`, await p.inputValue('[data-cf="ca"]') === '150', await p.inputValue('[data-cf="ca"]'));

  await heldAt(151);
  const before = await played();
  await press('play');
  const playWaits = await waits('saves-note') && await played() === before;
  await p.evaluate(() => window.__letWrite());
  await p.waitForFunction((n) => (window.__played ?? []).length > n, before, { timeout: 5000 }).catch(() => {});
  check(`${label}: Play of a save that is being written waits for it, then plays it with the change`, playWaits && await played() === before + 1 && await caOf() === 151, `${playWaits} ${await played() - before} ${await caOf()}`);

  // Pressed, and Saved games closed and opened again before the write ends (review C357): that press is over, a new one counts.
  for (const again of [false, true]) {
    await p.click('#saves-open');
    await press('edit');
    await p.waitForSelector('#editor[open] .ed-row');
    await heldAt(again ? 154 : 153);
    const from = await played();
    await press('play');
    await waits('saves-note');
    await p.click('#saves-close');
    await p.click('#saves-open');
    if (again) { await press('play'); await waits('saves-note'); }
    await p.evaluate(() => window.__letWrite());
    if (again) await p.waitForFunction((n) => (window.__played ?? []).length > n, from, { timeout: 5000 }).catch(() => {});
    await p.waitForTimeout(500);
    const n = await played() - from, open = await p.evaluate(() => document.getElementById('saves').open);
    check(`${label}: Play during a write, Saved games closed and opened again${again ? ', Play pressed there: played once' : ': not played, and the window stays'}`, again ? n === 1 && !open : n === 0 && open, `played ${n}, open ${open}`);
    if (open) await p.click('#saves-close');
  }

  await p.click('#saves-open');
  await press('edit');
  await p.waitForSelector('#editor[open] .ed-row');
  await heldAt(152);
  await press('delete');
  const deleteWaits = await waits('saves-note') && await caOf() === 154;
  await p.evaluate(() => window.__letWrite());
  await p.waitForFunction((n) => !document.getElementById('saves-list').textContent.includes(n), NAME, { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(300);
  check(`${label}: Delete of a save that is being written waits for it, and the save does not come back`, deleteWaits && await caOf() === null, `${deleteWaits} ${await caOf()}`);
  await p.click('#saves-close');
}

try {
  for (const [label, viewport, touch] of [['computer', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    // The page's words for Chrome's crash report (crashword.js), as a stand-in keeps them.
    await ctx.addInitScript(() => { window.__words = []; Object.defineProperty(window, 'crashReport', { configurable: true, value: { initialize: async () => {}, set: (k, v) => window.__words.push(`${k}:${v}`) } }); });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());
    await p.goto(BASE);
    await p.click('#go');
    await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Juventus 2001-07-29.sav', new Uint8Array(b)), Array.from(save));
    await p.click('#saves-open');
    const edits = await p.$$eval('#saves-list button[data-edit]', (bs) => bs.length);
    check(`${label}: Saved games has an Edit button for each save`, edits === 2, `${edits}`);
    await p.click('#saves-list tr:has-text("Juventus 2001-07-29.sav") button[data-more]');   // Edit is in the row's ⋯ menu
    await p.click('#saves-list tr:has-text("Juventus 2001-07-29.sav") button[data-edit]');
    await p.waitForSelector('#editor[open] .ed-row');
    check(`${label}: the breadcrumb's phase is "editor open" while a save is open`, (await crumbPhase(p)) === 'editor open', await crumbPhase(p));
    {
      const words = await p.evaluate(() => window.__words), at = (w) => words.indexOf(w);
      check(`${label}: the words for Chrome's crash report follow the page, and only they go`, at('load:first') >= 0 && at('doing:open') >= 0 && at('doing:open') < at('doing:engine') && at('doing:engine') < at('doing:game')
        && words.at(-1) !== 'doing:game' && words.includes('doing:hub') && words.every((w) => /^(?:doing:[a-z]+|load:first)$/.test(w)), words.join(' '));
    }
    check(`${label}: an open save's title is its name`, (await p.textContent('#editor-title')) === 'Juventus 2001-07-29.sav'
      && (await p.textContent('#editor-home-button')).trim() === '← Squad Hub');
    check(`${label}: Edit opens the save, its players best first`, (await p.$$eval('.ed-row b', (b) => b.map((x) => x.textContent))).join() === 'Gianluigi Buffon,Alessandro Del Piero');
    if (!touch) {
      // No initial focus (the owner, 12 December 2026): the dialog itself has it, and its keys still work from there.
      const act = () => p.evaluate(() => ({ id: document.activeElement?.id, pane: document.querySelector('#editor [data-pane][aria-selected="true"]')?.dataset.pane }));
      check(`${label}: Squad Hub opens with no tab or field focused (the dialog has the focus)`, (await act()).id === 'editor', JSON.stringify(await act()));
      await p.keyboard.press('ArrowRight');
      let a = await act();
      check(`${label}: Right switches the tab with the dialog focused, and no tab takes the focus`, a.pane !== 'players' && a.id === 'editor', JSON.stringify(a));
      await p.keyboard.press('ArrowLeft');
      a = await act();
      check(`${label}: Left goes back to Players`, a.pane === 'players' && a.id === 'editor', JSON.stringify(a));
      await p.waitForSelector('#editor-search');
      await p.keyboard.type('del');
      check(`${label}: a letter typed with the dialog focused goes into the search`, (await p.inputValue('#editor-search')) === 'del', await p.inputValue('#editor-search'));
    }
    await p.fill('#editor-search', 'del pie');
    await p.waitForFunction(() => document.querySelectorAll('.ed-row').length === 1);
    await p.click('.ed-row');
    await p.waitForSelector('#editor-form [data-cf="ca"]');
    check(`${label}: a saved game's player in GK's tabs: Details, Attributes, Personality`, (await p.$$eval('#editor-form [data-form-tab]', (b) => b.map((x) => x.dataset.formTab))).join() === 'details,attributes,personality'
      && await p.isVisible('[data-cf="ca"]') && !(await p.isVisible('[data-cf="Pace"]')));
    const onTab = async (k) => { const b = `#editor-form [data-form-tab="${k}"]`; await p.click(b); await p.waitForSelector(`${b}[aria-selected="true"]`); };
    const his = [await p.inputValue('[data-cf="ca"]'), await p.inputValue('[data-cf="born"]')], parts = [(await p.$$('#editor-form section')).length];
    await onTab('attributes');
    his.push(await p.inputValue('[data-cf="Pace"]'), await p.inputValue('[data-cf="Determination"]'));
    parts.push((await p.$$('#editor-form section')).length);
    await onTab('personality');
    parts.push((await p.$$('#editor-form section')).length);
    await onTab('details');
    check(`${label}: the player's fields: ability, positions, the attributes in groups, the hidden ones, details, reputation, personality`,
      his.join() === '181,1974-11-09,15,16' && parts.join() === '2,7,1', `${his}; ${parts}`);
    if (touch) check('phone: the list gives way to the player, with a way back', !(await p.isVisible('#editor-search')) && await p.isVisible('.ed-back'));
    check(`${label}: no Save button before a change`, !(await p.isVisible('#editor-save')));
    await p.fill('[data-cf="ca"]', '195');
    await p.fill('[data-cf="born"]', '1982-03-01');
    await onTab('attributes');
    await p.fill('[data-cf="Pace"]', '20');
    await p.fill('[data-cf="Heading"]', '1');
    await p.press('[data-cf="Heading"]', 'Tab');
    check(`${label}: a changed field is marked, and the focus moves on as in any form`, await p.$eval('[data-cf="Pace"]', (i) => i.classList.contains('changed'))
      && await p.evaluate(() => document.activeElement?.closest?.('#editor-form') !== null && document.activeElement?.dataset?.cf !== 'Heading'));
    check(`${label}: a value is coloured by its rating (Pace 20: high)`, await p.$eval('[data-cf="Pace"]', (i) => i.dataset.band === 'high'));
    await shot(p, `${label}-form`);
    if (!touch) {      // a wheel or a trackpad over a number field scrolls the form; it never runs the value to 1 or 20
      await p.focus('[data-cf="Pace"]');
      const at = await p.locator('[data-cf="Pace"]').boundingBox();
      await p.mouse.move(at.x + at.width - 8, at.y + at.height / 2);
      for (let i = 0; i < 30; i++) await p.mouse.wheel(0, 40);
      await p.waitForTimeout(200);
      check(`${label}: the wheel over a number field leaves its value`, await p.inputValue('[data-cf="Pace"]') === '20', await p.inputValue('[data-cf="Pace"]'));
    }
    const note = await p.textContent('#editor-note');
    check(`${label}: a change tells what the game cannot show as asked`, /Heading shows \d+: with this ability the game cannot show it as asked/.test(note), note);
    // A phone's head has the short label, the full one as its title (the owner, 7 December 2026).
    check(`${label}: the Save button counts the changed players`, (await p.textContent('#editor-save')) === (touch ? 'Save (1)' : 'Save the game file (1 changed)')
      && (await p.getAttribute('#editor-save', 'title')) === 'Save the game file (1 changed)', await p.textContent('#editor-save'));
    // Grey from the press until the file is there (review C332): looked at as soon as the page has said that it writes.
    const pressed = await p.evaluate(() => new Promise((done) => {
      const b = document.getElementById('editor-save'), note = document.getElementById('editor-note');
      new MutationObserver((_, o) => { o.disconnect(); setTimeout(() => done({ said: note.textContent, off: b.disabled })); }).observe(note, { childList: true, characterData: true, subtree: true });
      b.click();
    }));
    check(`${label}: the Save button is off while the file is written`, pressed.off && /^Writing/.test(pressed.said), JSON.stringify(pressed));
    await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent));
    const written = await fileOf(p, '/user/Juventus 2001-07-29.sav');
    const g = new SaveGame(new Uint8Array(written));
    const f = g.read(g.search('del piero')[0].row);
    check(`${label}: the file in the user folder holds the change`, f.ca === 195 && f.attrs.Pace === 20 && f.born.year === 1982 && f.attrs.Heading > 1,
      `CA ${f.ca}, Pace ${f.attrs.Pace}, born ${f.born.year}, Heading ${f.attrs.Heading}`);
    const old = await fileOf(p, '/user/backups/Juventus 2001-07-29 (before edit).sav');
    check(`${label}: the save as it was is kept in backups`, old && Buffer.from(old).equals(Buffer.from(save)));
    check(`${label}: a save written leaves the breadcrumb's phase at "editor open"`, (await crumbPhase(p)) === 'editor open', await crumbPhase(p));
    await shot(p, `${label}-saved`);
    // Undo after the save (review C331): the file has the change, so the value that goes back is a change to save.
    await p.click('#editor-reset');
    const undone = await p.textContent('#editor-note');
    check(`${label}: Undo changes after a save says that the file is still to be saved, and there is a Save button`,
      /is as he was\. Save the game file to keep the changes\.$/.test(undone) && await p.isVisible('#editor-save'), undone);
    await p.click('#editor-save');
    await p.waitForFunction(() => /^Saved:/.test(document.getElementById('editor-note').textContent));
    const back = new SaveGame(new Uint8Array(await fileOf(p, '/user/Juventus 2001-07-29.sav')));
    check(`${label}: and the file has the value of before again`, back.read(back.search('del piero')[0].row).ca === 181, `${back.read(back.search('del piero')[0].row).ca}`);
    if (!touch) {      // the keyboard's outline of a tab, inside it: its row cuts off what stands out (review C335)
      await p.focus('#editor-tabs [data-pane="players"]');
      await p.keyboard.press('ArrowRight');
      const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return { tab: document.activeElement.dataset.pane, style: s.outlineStyle, offset: s.outlineOffset, width: s.outlineWidth }; });
      check(`${label}: the keyboard's outline of a tab is whole`, ring.tab && ring.style !== 'none' && parseFloat(ring.offset) + parseFloat(ring.width) <= 0.5, JSON.stringify(ring));
      await p.keyboard.press('ArrowLeft');
    }
    // Closed, the save is let go (review C333): nothing of the page holds it beside the game.
    const cdp = await ctx.newCDPSession(p);
    const openSaves = () => holdersOf(cdp, 'SaveGame');
    // From each tab, after a change made there: the forms, the lists and the line under the head all come from the save.
    if (!touch) {
      await p.click('#editor-close');
      const bytes = await fakeSaveGame(undefined, { managers: [{ first: 'Klaus', second: 'Kastelmann' }], contracts: true, finance: { balance: 1000000, wageBill: 1, topWage: 1 } });
      await p.evaluate((b) => window.Module.FS.writeFile('/user/Held.sav', new Uint8Array(b)), Array.from(bytes));
      const typed = async (field, value) => { await p.fill(field, value); await p.press(field, 'Tab'); };
      for (const [pane, act] of [
        ['players', async () => { await p.click('#editor-results .ed-row'); await p.click('#editor-form [data-form-tab="attributes"]'); await typed('[data-cf="Pace"]', '3'); await p.click('#editor-reset'); }],
        ['clubs', async () => { await p.fill('#clubs-search', 'juv'); await p.click('#clubs-results [data-club]'); await typed('[data-cf="reputation"]', '4321'); }],
        ['managers', async () => { await p.click('#editor-managers [data-mgr]'); await typed('[data-cf="ca"]', '77'); }],
        ['managers', async () => { await p.waitForSelector('#editor-managers [data-mgr]'); }],
        ['scout', async () => { await p.waitForSelector('#editor-scout .ed-row'); }],
      ]) {
        await p.click('#saves-open');
        await p.click('#saves-list tr:has-text("Held.sav") button[data-more]');
        await p.click('#saves-list tr:has-text("Held.sav") button[data-edit]');
        await p.waitForSelector('#editor[open] .ed-row');
        await p.click(`#editor-tabs [data-pane="${pane}"]`);
        await act();
        const said = await p.textContent('#editor-note'), held = await openSaves();
        await p.click('#editor-close');
        await p.waitForSelector('#editor:not([open])', { state: 'attached' });
        let left = await openSaves();
        for (let i = 0; i < 10 && left.length; i++) { await p.waitForTimeout(300); left = await openSaves(); }     // the close event follows
        check(`${label}: after Close from ${pane} nothing holds the save`, held.length >= 1 && !left.length, `${held.length} while open, after: ${left.join(' | ') || 'none'}; the line: ${said}`);
      }
      await p.evaluate(() => window.Module.FS.unlink('/user/Held.sav'));
    }
    if (!touch) {
      await p.click('#saves-open');
      await p.click('#saves-list tr:has-text("Juventus 2001-07-29.sav") button[data-more]');
      await p.click('#saves-list tr:has-text("Juventus 2001-07-29.sav") button[data-edit]');
      await p.waitForSelector('#editor[open] .ed-row');
    }
    await cdp.detach();
    await p.keyboard.press('Escape');                 // the dialog's own close, not the Close button
    await p.waitForSelector('#editor:not([open])', { state: 'attached' });
    await p.waitForFunction(() => !/^editor/.test(JSON.parse(localStorage.getItem('cm0102-visit'))?.crumb?.phase ?? ''), null, { timeout: 3000 }).catch(() => {});   // the close event follows
    check(`${label}: Escape closes the editor and the breadcrumb no longer names it`, !/^editor/.test((await crumbPhase(p)) ?? ''), await crumbPhase(p));
    // The stand-in game's own save is not a real one: the editor says so.
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Harbour City") button[data-more]');   // Edit is in the row's ⋯ menu
    await p.click('#saves-list tr:has-text("Harbour City") button[data-edit]');
    await p.waitForFunction(() => /cannot be edited/.test(document.getElementById('editor-note').textContent));
    check(`${label}: a file that is not a full saved game is refused`, /cannot be edited/.test(await p.textContent('#editor-note')));
    await p.click('#editor-close');
    await p.waitForFunction(() => window.__words.at(-1) === 'doing:game', null, { timeout: 9000 }).catch(() => {});       // a stored save read a moment ago has its word for 3 s
    check(`${label}: with the editor closed the word is the game's again`, await p.evaluate(() => window.__words.at(-1)) === 'doing:game', await p.evaluate(() => window.__words.slice(-6).join(' ')));
    check(`${label}: the Close button too leaves no editor phase`, !/^editor/.test((await crumbPhase(p)) ?? ''), await crumbPhase(p));
    if (!touch) { await whileWritten(p, label); await dataSets(p, label); await setsPanel(p, label); }
    check(`${label}: no page errors`, errors.length === 0, errors.join('; '));
    await ctx.close();
  }
  await hubStart();
  await bigSets();
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(ok ? 'editor check: all ok' : 'editor check: FAILED');
process.exit(ok ? 0 : 1);
