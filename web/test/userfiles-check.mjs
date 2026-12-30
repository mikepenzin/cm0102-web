// The browser check of the tabs Training, Searches and Printouts of Saved games (userfiles.js; features.js 'user-files',
// Club Legends first): the page with the stand-in engine and files in the user folder's training, search and print
// folders. A Club Legend: the seven tabs in order, Saves first; each tab's list, the badge, Upload (refusals with their
// reason, a password noted), Download, Delete; Printouts without Upload; Download all with the three folders; Upload a
// save's zip bringing training/ and search/ back. A player below Club Legend: the locked line, no list, nothing stored. Signed out:
// the locked line with Sign in. The key's day passed: the tabs, no badge. A phone: every tab in view.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/userfiles-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { fakeDataSet, fakeSaveBytes } from './fakes.mjs';
import { writeZip, zipEntries } from '../zip.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-userfiles-check-'));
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
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const browser = await chromium.launch();
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `userfiles-${name}.png`) }); } };
const OFFER = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const LATER = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const LEGEND = { auth: true, user: { email: 'legend@example.com', cloud: false, level: 'legend' }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: true, features: { 'user-files': LATER } } };
const FREE = { auth: true, user: { email: 'free@example.com', cloud: false }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: false, features: { 'user-files': LATER } } };
const OUT = { auth: true, user: null, offer: OFFER, early: { hidden: [], legend: false, features: { 'user-files': LATER } } };
const OPEN = { auth: true, user: { email: 'free@example.com', cloud: false }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: false, features: {} } };

// The game's files (userfiles.js): a training schedule (0x200CB, 1; 143 bytes), a search (0x24A9E, 1, its kind; a
// password at +0x134), a printout.
const schedule = () => { const b = Buffer.alloc(143); b.writeUInt32LE(0x200cb, 0); b[4] = 1; return b; };
const search = (password = '') => { const b = Buffer.alloc(0x16b + 0x51a8); b.writeUInt32LE(0x24a9e, 0); b[4] = 1; b[5] = 1; b.write(password, 0x134); return b; };
const printout = Buffer.from('Premier Division table\r\n1. Arsenal 87\r\n');

async function pageWith(ctx, me) {
  await ctx.unroute('**/api/me').catch(() => {});
  await ctx.route('**/api/me', (r) => (me ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }) : r.abort()));
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 }).catch((e) => { throw new Error(`${e.message} ${errors.join(' | ')}`); });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.evaluate(([tsh, pls, txt]) => {
    const FS = window.Module.FS;
    for (const d of ['/user/training', '/user/search', '/user/print']) FS.mkdirTree(d);
    FS.writeFile('/user/training/Pre-season.tsh', new Uint8Array(tsh));
    FS.writeFile('/user/search/Wonderkids.pls', new Uint8Array(pls));
    FS.writeFile('/user/print/League table.txt', new Uint8Array(txt));
  }, [Array.from(schedule()), Array.from(search()), Array.from(printout)]);
  await p.click('#saves-open');
  await p.waitForSelector('#saves[open]');
  return { p, errors };
}
const tabsOf = (p) => p.evaluate(() => [...document.querySelectorAll('#saves .tabs [data-tab]')].filter((b) => b.offsetParent !== null).map((b) => b.dataset.tab));
const tab = async (p, name) => { await p.click(`#saves .tabs [data-tab="${name}"]`); };

try {
  // An open ⋯ menu when the list draws again (an upload, the cloud, a change of account or of language): it stays, at the same save, whose row
  // may have moved.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } }), { p, errors } = await pageWith(ctx, OPEN);
    const save = (name) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(fakeSaveBytes()) }), menu = (list) => p.evaluate((q) => {
      const m = [...document.querySelectorAll(`${q} .menu`)].filter((x) => x.getClientRects().length), b = m[0]?.previousElementSibling, r = b?.getBoundingClientRect(), at = m[0]?.getBoundingClientRect();
      return { open: m.length, row: b?.closest('tr').cells[0].textContent, says: b?.getAttribute('aria-expanded'), focus: m[0]?.contains(document.activeElement) ? document.activeElement.textContent : null,
        near: Boolean(at) && (Math.abs(at.top - r.bottom) < 12 || Math.abs(r.top - at.bottom) < 12), of: m[0]?.querySelector('[data-i]')?.dataset.i ?? m[0]?.querySelector('[data-set-delete]')?.dataset.setDelete, index: b && [...document.querySelectorAll(`${q} [data-more]`)].indexOf(b) }; }, list);
    const again = async (list, how) => { await p.evaluate((q) => { window.wasRow = document.querySelector(`${q} tr`); }, list); await how(); await p.waitForFunction(() => !window.wasRow.isConnected); };
    await p.setInputFiles('#saves-file', [save('Leeds.sav')]);
    await p.waitForSelector('#saves-list tr:has-text("Leeds.sav") [data-more]'); await p.waitForTimeout(1500);
    await p.click('#saves-list tr:has-text("Leeds.sav") [data-more]'); await p.keyboard.press('Tab');
    const first = await menu('#saves-list');
    await again('#saves-list', async () => { await p.setInputFiles('#saves-file', [save('Newer.sav')]); await p.waitForSelector('#saves-list tr:has-text("Newer.sav")'); });
    const kept = await menu('#saves-list');
    check('Saved games: an open menu stays open when a new save moves the rows', first.open === 1 && first.row === 'Leeds.sav' && first.index === 0 && kept.open === 1 && kept.row === 'Leeds.sav' && kept.index === 1 && kept.says === 'true' && kept.near, JSON.stringify([first, kept]));
    check('Saved games: its items are of the same save, with the keyboard at the same one', kept.of === '1' && kept.focus !== null && kept.focus === first.focus, JSON.stringify([first, kept]));
    await p.keyboard.press('Escape');
    check('Saved games: Escape still closes it, not the window', (await menu('#saves-list')).open === 0 && await p.isVisible('#saves[open]'));
    await p.click('#saves-list tr:has-text("Leeds.sav") [data-more]');
    await p.evaluate(() => window.Module.FS.unlink('/user/Leeds.sav'));
    await again('#saves-list', () => p.setInputFiles('#saves-file', [save('Third.sav')]));
    await p.waitForSelector('#saves-list tr:has-text("Third.sav")');
    check('Saved games: the menu of a save that is gone closes, and no other opens', (await menu('#saves-list')).open === 0);
    // An older copy and a save of one name (an older copy downloaded and uploaded again): the menu stays the older copy's, else Delete took the save (C523).
    await p.evaluate(() => { const { FS } = window.Module; FS.mkdirTree('/user/backups'); FS.writeFile('/user/backups/Twin.sav', new Uint8Array(9000)); });
    await p.setInputFiles('#saves-file', [save('Twin.sav')]); await p.waitForSelector('#saves-list details'); await p.click('#saves-list summary');
    await p.click('#saves-list details tr:has-text("Twin.sav") [data-more]');
    await again('#saves-list', () => p.setInputFiles('#saves-file', [save('Fourth.sav')])); await p.waitForSelector('#saves-list tr:has-text("Fourth.sav")');
    const twin = await p.evaluate(() => { const m = [...document.querySelectorAll('#saves-list .menu:not([hidden])')]; return { open: m.length, older: Boolean(m[0]?.closest('details')?.open), deletes: m[0]?.querySelector('[data-delete]').dataset.delete }; });
    check('Saved games: an older copy with the name of a save keeps its own menu', twin.open === 1 && twin.older && twin.deletes === 'backup', JSON.stringify(twin));
    await p.click('#saves-list .menu:not([hidden]) [data-delete]'); await p.waitForFunction(() => !document.querySelector('#saves-list details'));
    check('Saved games: its Delete deletes the older copy, the save is there', await p.evaluate(() => { const { FS } = window.Module; return FS.readdir('/user').includes('Twin.sav') && !FS.readdir('/user/backups').includes('Twin.sav'); }));
    await p.click('#saves-list tr:has-text("Newer.sav") [data-more]'); await p.click('#saves-list .menu:not([hidden]) [data-delete]');
    await p.waitForFunction(() => !/Newer\.sav/.test(document.getElementById('saves-list').textContent));
    check('Saved games: Delete in the menu deletes that save only, and the menu is closed', /Third\.sav/.test(await p.textContent('#saves-list')) && (await menu('#saves-list')).open === 0);
    await tab(p, 'sets');
    await p.setInputFiles('#sets-file', { name: 'Mine.zip', mimeType: 'application/zip', buffer: Buffer.from(await writeZip(Object.entries(fakeDataSet()).map(([name, data]) => ({ name: `Mine/${name}`, data })))) });
    await p.click('#sets-list tr:has-text("Mine") [data-more]');
    await again('#sets-list', () => p.evaluate(() => import('/i18n.js').then((m) => m.setLanguage('de', { keep: false }))));
    const sets = await menu('#sets-list');
    check('Databases: the same, through a change of language', sets.open === 1 && sets.row === 'Mine' && sets.near, JSON.stringify(sets));
    check('the menus: no error on the page', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // A Club Legend before the day: the tabs, with the badge.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 }, acceptDownloads: true });
    const { p, errors } = await pageWith(ctx, LEGEND);
    check('Club Legend: seven tabs in order, Saves first and open', JSON.stringify(await tabsOf(p)) === JSON.stringify(['saves', 'careers', 'tactics', 'training', 'searches', 'printouts', 'sets'])
      && await p.getAttribute('#saves', 'data-tab') === 'saves' && await p.isVisible('#saves-list'), JSON.stringify(await tabsOf(p)));
    await tab(p, 'training');
    check('Training: the list of the folder training, with the Early access badge (it is there)', /Pre-season/.test(await p.textContent('#uf-training .uf-list'))
      && await p.locator('#uf-training .early-badge').count() === 1 && !(await p.isVisible('#saves-list')));
    await shot(p, 'training-legend');
    await p.setInputFiles('#uf-training .uf-file', [{ name: 'Light.tsh', mimeType: 'application/octet-stream', buffer: schedule() },
      { name: 'Heavy.tsh.txt', mimeType: 'text/plain', buffer: schedule() },
      { name: 'Narrow.tct', mimeType: 'application/octet-stream', buffer: Buffer.alloc(1476) }]);
    await p.waitForFunction(() => /Uploaded/.test(document.querySelector('#uf-training .uf-note').textContent));
    const note = await p.textContent('#uf-training .uf-note');
    const stored = await p.evaluate(() => window.Module.FS.readdir('/user/training').filter((n) => n.endsWith('.tsh')).sort());
    check('Training upload: schedules stored as .tsh by what they hold; a tactic refused with its reason', JSON.stringify(stored) === JSON.stringify(['Heavy.tsh', 'Light.tsh', 'Pre-season.tsh'])
      && /Uploaded Light, Heavy/.test(note) && /Narrow\.tct: it is not a training schedule/.test(note), `${stored} | ${note}`);
    // Privacy: the log (it goes into automatic error reports) says the action and the kind, never a file's name.
    const logText = () => p.evaluate(() => document.getElementById('log').textContent);
    const log1 = await logText();
    check('Training upload: the log says "uploaded 1 training schedule" and holds no file name', /userfiles: uploaded 1 training schedule/.test(log1)
      && !/Light|Heavy|Narrow|Pre-season|\.tsh/.test(log1), log1.split('\n').filter((l) => /upload/.test(l)).join(' | '));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#uf-training tr:has-text("Light") button[data-uf]')]);
    check('Training: Download gives the file as the game wrote it', dl.suggestedFilename() === 'Light.tsh' && readFileSync(await dl.path()).equals(schedule()), dl.suggestedFilename());
    await p.click('#uf-training tr:has-text("Heavy") button[data-uf-delete]');
    await p.waitForFunction(() => /is deleted/.test(document.querySelector('#uf-training .uf-note').textContent));
    check('Training: Delete removes it from the folder and the list', !(await p.evaluate(() => window.Module.FS.readdir('/user/training').includes('Heavy.tsh')))
      && !/Heavy/.test(await p.textContent('#uf-training .uf-list')));
    await tab(p, 'searches');
    check('Searches: the list of the folder search, with the badge', /Wonderkids/.test(await p.textContent('#uf-searches .uf-list')) && await p.locator('#uf-searches .early-badge').count() === 1);
    await p.setInputFiles('#uf-searches .uf-file', [{ name: 'Locked.pls', mimeType: 'application/octet-stream', buffer: search('secret') }]);
    await p.waitForFunction(() => /Uploaded/.test(document.querySelector('#uf-searches .uf-note').textContent));
    check('Searches upload: stored, and a manager\'s password said', /Locked is locked with a manager's password/.test(await p.textContent('#uf-searches .uf-note'))
      && await p.evaluate(() => window.Module.FS.readdir('/user/search').includes('Locked.pls')));
    await tab(p, 'printouts');
    check('Printouts: the list of the folder print, Download, no Upload', /League table/.test(await p.textContent('#uf-printouts .uf-list'))
      && await p.locator('#uf-printouts .uf-upload').count() === 0 && await p.locator('#uf-printouts button[data-uf]').count() === 1);
    await shot(p, 'printouts-legend');
    await tab(p, 'saves');
    const [all] = await Promise.all([p.waitForEvent('download'), p.click('#saves-all')]);
    const names = zipEntries(new Uint8Array(readFileSync(await all.path()))).map((e) => e.name);
    check('Download all holds training/, search/ and print/', ['training/Light.tsh', 'training/Pre-season.tsh', 'search/Wonderkids.pls', 'search/Locked.pls', 'print/League table.txt'].every((n) => names.includes(n)), names.join(', '));
    // Upload a save with a zip of Download all: its training schedules come back under Training.
    await p.evaluate(() => { window.Module.FS.unlink('/user/training/Light.tsh'); });
    await p.evaluate(() => { window.Module.FS.unlink('/user/search/Wonderkids.pls'); });
    const zip = Buffer.from(await writeZip([{ name: 'training/Light.tsh', data: schedule() }, { name: 'search/Wonderkids.pls', data: search() }, { name: 'tactics/Wide.tac', data: (() => { const t = Buffer.alloc(1476); t.writeUInt32LE(0x98ec5e, 0); return t; })() }]));
    await p.setInputFiles('#saves-file', [{ name: 'CM 01-02 saves.zip', mimeType: 'application/zip', buffer: zip }]);
    await p.waitForFunction(() => /under Training now/.test(document.getElementById('saves-note').textContent), null, { timeout: 10000 }).catch(() => {});
    check('Upload a save: a zip\'s training/ goes to Training, its search/ to Searches, and its tactic to Tactics', /Light is a training schedule: it is under Training now/.test(await p.textContent('#saves-note'))
      && /Wonderkids is a search: it is under Searches now/.test(await p.textContent('#saves-note'))
      && await p.evaluate(() => window.Module.FS.readdir('/user/training').includes('Light.tsh') && window.Module.FS.readdir('/user/search').includes('Wonderkids.pls')
        && window.Module.FS.readdir('/user/tactics').includes('Wide.tct')), await p.textContent('#saves-note'));
    const log2 = await p.evaluate(() => document.getElementById('log').textContent);
    check('Upload a save with a zip: the log says what came back and holds no file or zip name, the screen names the files',
      /zip import: .*training schedule.*search.* restored/.test(log2) && !/Light|Wonderkids|Wide|CM 01-02 saves|\.zip|\.tsh|\.pls|\.tct/.test(log2)
      && /Light is a training schedule/.test(await p.textContent('#saves-note')), log2.split('\n').filter((l) => /zip|upload/.test(l)).join(' | '));
    check('Club Legend: no page errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // Signed in below Club Legend: the locked line in each new tab; no list, no upload, and a zip's training/ is left out.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p, errors } = await pageWith(ctx, FREE);
    check('below Club Legend: Saves, Careers, Tactics and Databases, Saves open', (await tabsOf(p)).join() === 'saves,careers,tactics,training,searches,printouts,sets'
      && await p.getAttribute('#saves', 'data-tab') === 'saves' && await p.isVisible('#saves-upload'));
    for (const t of ['training', 'searches', 'printouts']) {
      await tab(p, t);
      check(`below Club Legend, ${t}: the locked line, no list, no Upload`, /everyone from/.test(await p.textContent(`#uf-${t} .uf-lock`)) && await p.isVisible(`#uf-${t} .uf-lock`)
        && !(await p.isVisible(`#uf-${t} .uf-body`)) && !/Pre-season|Wonderkids|League table/.test(await p.textContent(`#uf-${t}`)));
    }
    await shot(p, 'locked');
    await tab(p, 'saves');
    await p.evaluate(() => { window.Module.FS.unlink('/user/training/Pre-season.tsh'); });
    const zip = Buffer.from(await writeZip([{ name: 'Matt.sav', data: Buffer.alloc(10) }, { name: 'training/Light.tsh', data: schedule() }]));
    await p.setInputFiles('#saves-file', [{ name: 'all.zip', mimeType: 'application/zip', buffer: zip }]);
    await p.waitForFunction(() => document.getElementById('saves-note').textContent.length > 0, null, { timeout: 10000 }).catch(() => {});
    check('below Club Legend: a zip\'s training/ is not stored (the feature does nothing)', !(await p.evaluate(() => window.Module.FS.readdir('/user/training').some((n) => n.endsWith('.tsh'))))
      && !/under Training now/.test(await p.textContent('#saves-note')), await p.textContent('#saves-note'));
    // Review C198: a zip of nothing but training schedules and searches is said, not silently dropped.
    const only = Buffer.from(await writeZip([{ name: 'training/Light.tsh', data: schedule() }, { name: 'search/Kids.pls', data: search() }]));
    await p.evaluate(() => { document.getElementById('saves-note').textContent = ''; });
    await p.setInputFiles('#saves-file', [{ name: 'training.zip', mimeType: 'application/zip', buffer: only }]);
    await p.waitForFunction(() => document.getElementById('saves-note').textContent.length > 0, null, { timeout: 10000 }).catch(() => {});
    check('below Club Legend: a zip of only training schedules and searches gets a note that says why nothing was stored',
      /training\.zip holds training schedules or searches: their tabs in Saved games are for Club Legends for now/.test(await p.textContent('#saves-note'))
        && !(await p.evaluate(() => window.Module.FS.readdir('/user/training').some((n) => n.endsWith('.tsh')))), await p.textContent('#saves-note'));
    check('below Club Legend: no page errors', errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // Signed out: the locked line with Sign in.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p } = await pageWith(ctx, OUT);
    await tab(p, 'training');
    check('signed out: the locked line with Sign in', await p.locator('#uf-training .uf-lock [data-early-signin]').count() === 1 && !(await p.isVisible('#uf-training .uf-body')));
    await ctx.close();
  }
  // The day passed (no key in early.features): the tabs for everyone, no badge.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p } = await pageWith(ctx, OPEN);
    await tab(p, 'searches');
    check('open: the tab and its list, no badge, no locked line', /Wonderkids/.test(await p.textContent('#uf-searches .uf-list'))
      && await p.locator('#uf-searches .early-badge').count() === 0 && !(await p.isVisible('#uf-searches .uf-lock')));
    await ctx.close();
  }
  // A phone upright, in French (the longest tab names): every tab in view inside the dialog, none cut.
  for (const code of ['en', 'fr']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: code });
    await ctx.addInitScript((c) => { try { localStorage.setItem('cm0102-lang', c); } catch { /* none */ } }, code);
    const { p } = await pageWith(ctx, LEGEND);
    const fit = await p.evaluate(() => {
      const d = document.getElementById('saves').getBoundingClientRect();
      return [...document.querySelectorAll('#saves .tabs [data-tab]')].filter((b) => b.offsetParent !== null)
        .every((b) => { const r = b.getBoundingClientRect(); return r.left >= d.left - 1 && r.right <= d.right + 1 && b.scrollWidth <= b.clientWidth + 1; });
    });
    check(`phone (${code}): the seven tabs in view, none cut`, fit && (await tabsOf(p)).length === 7);
    await shot(p, `phone-${code}`);
    await ctx.close();
  }
  // In two rows whichever is selected (its text is bold, so wider): the rows don't jump at a tap. In every language, in
  // this machine's font and in a wide one (DejaVu Sans, as on many Linux machines), each with letters a tenth wider too:
  // two rows, and no name cut, out of the window or over its neighbour.
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const { p } = await pageWith(ctx, LEGEND);
    for (const code of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
      const got = await p.evaluate(async (code) => {
        await (await import('/i18n.js')).setLanguage(code, { keep: false });
        const bs = [...document.querySelectorAll('#saves .tabs button')], was = bs.map((b) => b.getAttribute('aria-selected')), r = document.createRange();
        const d = document.getElementById('saves').getBoundingClientRect(), bad = [], rows = [];
        for (const font of ['', '"DejaVu Sans"']) {
          for (const b of bs) { b.style.fontFamily = font; b.style.letterSpacing = ''; }
          for (const wide of [0, 0.1]) {
            for (const b of bs) { r.selectNodeContents(b); b.style.whiteSpace = 'nowrap'; b.style.letterSpacing = `${wide * r.getBoundingClientRect().width / b.textContent.length}px`; b.style.whiteSpace = ''; }
            for (const on of bs) {
              for (const b of bs) b.setAttribute('aria-selected', b === on);
              const at = bs.map((b) => b.getBoundingClientRect());
              rows.push(new Set(at.map((a) => Math.round(a.top))).size);
              bs.forEach((b, i) => {
                r.selectNodeContents(b);
                const t = r.getBoundingClientRect(), a = at[i], next = at[i + 1];
                if (a.left < d.left || a.right > d.right || t.left < a.left || t.right > a.right || t.top < a.top || t.bottom > a.bottom || a.width < 43.9 || a.height < 43.9
                  || (next && next.top === a.top && next.left < a.right - 0.1)) bad.push(`${b.textContent} (${font || 'own'}, ${wide})`);
              });
            }
          }
        }
        bs.forEach((b, i) => { b.style.letterSpacing = b.style.fontFamily = ''; b.setAttribute('aria-selected', was[i]); });
        return { lang: document.documentElement.lang, first: bs[0].textContent, tabs: bs.length, rows: [...new Set(rows)], bad: [...new Set(bad)] };
      }, code);
      check(`phone (${code}): the tabs in two rows whichever is selected, none cut, with wider letters too`, got.lang === code && got.tabs === 7 && got.rows.join() === '2' && !got.bad.length, JSON.stringify(got));
    }
    await ctx.close();
  }
} catch (e) {
  check('the check ran', false, e.stack);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(ok ? 'userfiles check: all ok' : 'userfiles check: FAILED');
process.exit(ok ? 0 : 1);
