// The browser check of the Season review (web/app/src/review, review.js, career.js, the Saved games row of saves.js): the page with the
// stand-in engine, two saves in the user folder (one with a career of two seasons, one with none), Saved games, the
// dimmed button and its line, the ⋯ menu, a season's review, its picture, Squad Hub's button, and the locked line for a
// player who has it not yet (early access). On a computer and a phone.
// Needs the checks' build, node web/build-app.mjs --check, and Playwright: NODE_PATH=$(npm root -g) node web/test/review-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { appIn, createApp } from '../server.mjs';
import { fakeDataSet } from './fakes.mjs';
import { builtSave, CUP, FINISHES, brazil, halves, LEEDS, OTHER, YORK, careerSave } from './career-fake.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-review-check-'));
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
const appDir = join(HERE, '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const server = createApp({ appDir, yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const browser = await chromium.launch();
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `review-${name}.png`) }); } };
const withCareer = await careerSave(), without = await careerSave({ withCareer: false });
const OFFER = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const LATER = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);

async function pageWith(ctx, me) {
  await ctx.unroute('**/api/me').catch(() => {});
  await ctx.route('**/api/me', (r) => (me ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }) : r.abort()));
  const p = await ctx.newPage(), errors = [];
  // As Firefox 115, whose scripts know no :has() (C325).
  await p.addInitScript(() => {
    for (const of of [Element.prototype, Document.prototype]) for (const name of ['querySelector', 'querySelectorAll']) {
      const was = of[name];
      of[name] = function (q) { if (String(q).includes(':has(')) throw new DOMException(`'${q}' is not a valid selector`, 'SyntaxError'); return was.call(this, q); };
    }
  });
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  // The start box shows while game files are to be fetched; a later visit of the same browser starts at once.
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 })
    .catch(async (e) => { await shot(p, 'start-stuck'); throw new Error(`${e.message} ${errors.join(' | ')}`); });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.evaluate(([a, b]) => {
    window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a));
    window.Module.FS.writeFile('/user/New game 2001-07-14.sav', new Uint8Array(b));
  }, [Array.from(withCareer), Array.from(without)]);
  return { p, errors };
}

const JUVE_ROW = '#saves-list tr:has-text("Juventus 2002-05-30.sav")', NEW_ROW = '#saves-list tr:has-text("New game 2001-07-14.sav")';

try {
  for (const [label, viewport, touch] of [['computer', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: SHOTS ? 2 : 1, acceptDownloads: true,
      permissions: ['clipboard-read', 'clipboard-write'] });
    const { p, errors } = await pageWith(ctx, null);
    // Eight more saves with no career (ten with New game and Harbour City), newest, so the first look at Saved games
    // reads them while a ⋯ menu is open:
    // each one learnt dims its own button only, and the open menu and the focus in it stay.
    await p.evaluate((b) => { for (let k = 0; k < 8; k++) window.Module.FS.writeFile(`/user/Copy ${k}.sav`, new Uint8Array(b)); }, Array.from(without));
    // Each file read 150 ms slower meanwhile: the reads are still going when the menu opens.
    await p.evaluate(() => {
      const read = Blob.prototype.arrayBuffer;
      window.__read = read;
      Blob.prototype.arrayBuffer = function slow() { return new Promise((r) => setTimeout(r, 150)).then(() => read.call(this)); };
    });
    await p.click('#saves-open');
    await p.click(`${JUVE_ROW} button[data-more]`);
    const dimAtOpen = await p.$$eval('#saves-list button[data-review].dim', (bs) => bs.length);
    await p.waitForFunction(() => document.querySelectorAll('#saves-list button[data-review].dim').length >= 10, null, { timeout: 60000 });
    await p.evaluate(() => { Blob.prototype.arrayBuffer = window.__read; });
    const kept = await p.evaluate(() => {
      const row = [...document.querySelectorAll('#saves-list tr')].find((tr) => tr.cells[0]?.textContent === 'Juventus 2002-05-30.sav');
      return { open: Boolean(row?.querySelector('.menu:not([hidden])')), focus: Boolean(row?.querySelector('.menu')?.contains(document.activeElement)) };
    });
    check(`${label}: saves read while a ⋯ menu is open leave it open, the focus in it`, kept.open && kept.focus && dimAtOpen < 10,
      `${JSON.stringify(kept)}, dimmed when it opened: ${dimAtOpen} of 10`);
    await p.keyboard.press('Escape');
    await p.waitForSelector(`${NEW_ROW} button[data-review].dim`, { timeout: 15000 });
    const row = await p.$$eval(`${JUVE_ROW} td.acts .btns > button, ${JUVE_ROW} td.acts .btns > .more > button`, (bs) => bs.map((b) => (b.matches('[data-more]') ? b.textContent.trim() : b.getAttribute('aria-label') ?? b.textContent.trim())));
    check(`${label}: a save's row is Play, Season review, Download and ⋯`, row.join('|') === 'Play|Season review|Download|⋯', row.join('|'));
    const heights = await p.$$eval(`${JUVE_ROW} td.acts .btns button:not(.menu button)`, (bs) => bs.map((b) => Math.round(b.getBoundingClientRect().height)));
    const tops = await p.$$eval(`${JUVE_ROW} td.acts .btns button:not(.menu button)`, (bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
    check(`${label}: the row's buttons are one height on one line`, new Set(heights).size === 1 && new Set(tops).size === 1, `${heights} ${tops}`);
    check(`${label}: a save with a finished season: Season review is not dimmed`, !(await p.$(`${JUVE_ROW} button[data-review].dim`)));
    await p.click(`${NEW_ROW} button[data-review]`, { force: true });   // aria-disabled: Playwright waits for it otherwise
    check(`${label}: a save with none: dimmed, and a press says why`, /No finished season yet/.test(await p.textContent('#saves-note'))
      && !(await p.isVisible('#review[open]')));
    // The ⋯ menu: Edit in Squad Hub, then Delete in red; Escape closes it.
    await p.click(`${JUVE_ROW} button[data-more]`);
    const items = await p.$$eval(`${JUVE_ROW} .menu:not([hidden]) button`, (bs) => bs.map((b) => `${b.textContent}${b.classList.contains('danger') ? '!' : ''}`));
    check(`${label}: ⋯ opens Edit in Squad Hub, Download for the PC game and Delete, last and in red`,
      items.join('|') === 'Edit in Squad Hub|Download for the PC game (without the Bosman Edition)|Delete!', items.join('|'));
    await shot(p, `${label}-saves`);
    await p.keyboard.press('Escape');
    check(`${label}: Escape closes the menu, not the dialog`, (await p.$$(`${JUVE_ROW} .menu:not([hidden])`)).length === 0 && await p.isVisible('#saves[open]'));
    // The review: the seasons, newest first, then one.
    await p.click(`${JUVE_ROW} button[data-review]`);
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    const seasons = await p.$$eval('#review .rv-seasons li .rv-year', (s) => s.map((x) => x.textContent));
    check(`${label}: the seasons, newest first`, seasons.join() === '2002/03,2001/02', seasons.join());
    await shot(p, `${label}-seasons`);
    await p.click('#review [data-review-year="2001"]');
    await p.waitForSelector('#review .rv-facts');
    const text = await p.textContent('#review-body');
    check(`${label}: the review: club, trophy, table, top scorer, player of the season, signing, win and defeat`,
      ['Juventus 2001/02', 'Serie A', 'Alessandro Del Piero, 20 goals', 'Gianluigi Buffon, 8.50', 'Biggest signing', 'Biggest win4–0Serie A', 'Worst defeat1–2Serie A',
        '3 games: 1 won, 1 drawn, 1 lost', '1st, 78 points'].every((w) => text.includes(w)), text.replace(/\s+/g, ' ').slice(0, 600));
    check(`${label}: the club's row is marked in the table`, (await p.textContent('#review .rv-table tr.me')).includes('Juventus'));
    await shot(p, `${label}-review`);
    if (!touch) {
      const cup = p.locator('#review .rv-cup'), said = () => p.locator('#review .cd-tip').allInnerTexts().then((l) => l.join('|'));
      await cup.waitFor({ timeout: 5000 }).catch(() => {});
      await cup.hover();
      check('computer: the mouse over a trophy shows its name', (await said()) === 'Champions: Serie A', await said());
      await p.mouse.move(5, 5);
      check('computer: and away from it nothing', (await said()) === '', await said());
      await p.focus('#review [data-review-back]');
      await p.keyboard.press('Tab');
      check('computer: the keyboard on a trophy shows its name', (await said()) === 'Champions: Serie A', await said());
      await p.keyboard.press('Escape');
      check('computer: Escape closes the name, not the review', (await said()) === '' && await p.isVisible('#review[open]'));
    }
    await p.click('#review [data-review-picture]');
    await p.waitForSelector('#review .rv-picture canvas');
    const size = await p.$eval('#review .rv-picture canvas', (c) => [c.width, c.height]);
    check(`${label}: the picture is 1200 x 675`, size.join('x') === '1200x675', size.join('x'));
    const said = await p.textContent('#review-text');
    check(`${label}: the text with the picture: the story, the top scorer, a challenge and the site's address`,
      ['🏆 Champions! Juventus won the Serie A 2001/02 with 78 points.', '⚽ Alessandro Del Piero scored 20 goals.', 'Can you do better?', 'https://cm0102.app']
        .every((w) => said.includes(w)), said);
    // Share, as a song from Spotify: the text with the season's link (shares.mjs; played here), whose preview is the
    // picture. First without a link (the server has no accounts here): a computer saves the picture and copies the text.
    if (!touch) {
      const download = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
      await p.click('#review [data-review-share]');
      const file = await download;
      await p.waitForFunction(() => /Picture saved and text copied/.test(document.body.textContent), null, { timeout: 5000 }).catch(() => {});
      const copied = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
      check(`${label}: without a link, Share saves the picture and copies the text`, file?.suggestedFilename() === 'Juventus 2001-02.png'
        && copied.includes('https://cm0102.app') && /Picture saved and text copied/.test(await p.textContent('body')), `${file?.suggestedFilename()} ${copied.slice(0, 40)}`);
    }
    // With a link: the page sends the picture (a JPEG) with its title and text, and shares the text with the link.
    const posted = [];
    await ctx.route('**/api/shares?*', async (r) => {
      const q = new URL(r.request().url()).searchParams, body = r.request().postDataBuffer();
      posted.push({ title: q.get('title'), text: q.get('text'), lang: q.get('lang'), jpeg: body?.[0] === 0xff && body?.[1] === 0xd8, size: body?.length ?? 0 });
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'a1b2c3d4e5f60718', url: 'https://cm0102.app/s/a1b2c3d4e5f60718' }) });
    });
    const LINK = 'https://cm0102.app/s/a1b2c3d4e5f60718';
    if (touch) await p.evaluate(() => { window.__shared = []; navigator.share = async (d) => { window.__shared.push(d); }; });
    await p.click('#review [data-review-share]');
    await p.waitForFunction((l) => document.getElementById('review-text')?.textContent.includes(l), LINK, { timeout: 8000 }).catch(() => {});
    check(`${label}: Share sends the picture as a JPEG with the title and the text`, posted.length === 1 && posted[0].jpeg && posted[0].size > 20000
      && posted[0].title === 'Champions! Juventus 2001/02' && posted[0].text.startsWith('🏆 Champions! Juventus') && posted[0].lang === 'en',
      JSON.stringify(posted.map((x) => ({ ...x, text: x.text?.slice(0, 30) }))));
    if (touch) {
      const shared = await p.evaluate(() => window.__shared);
      check(`${label}: the share sheet gets the text with the link, no file`, shared.length === 1 && shared[0].text.endsWith(LINK) && !shared[0].files
        && shared[0].text.includes('⚽ Alessandro Del Piero scored 20 goals.'), JSON.stringify(shared).slice(0, 200));
    } else {
      // One message at a time, each its own time (ui.js): this one follows "Picture saved and text copied" (6 s).
      await p.waitForFunction(() => /Text and link copied/.test(document.body.textContent), null, { timeout: 12000 }).catch(() => {});
      const clip = await p.evaluate(async () => {
        const items = await navigator.clipboard.read();
        return { types: items.flatMap((i) => i.types), text: await (await items[0].getType('text/plain')).text() };
      });
      check(`${label}: Share copies the text with the link (no picture: the link brings it), and says so`, clip.types.join() === 'text/plain'
        && clip.text.endsWith(LINK) && clip.text.startsWith('🏆 Champions!') && /Text and link copied/.test(await p.textContent('body')), JSON.stringify(clip).slice(0, 200));
    }
    check(`${label}: the text on the page has the link, and Copy text copies it`, (await p.textContent('#review-text')).endsWith(LINK));
    await p.click('#review [data-review-share]');                  // again: the same link, not a second upload
    await p.waitForTimeout(300);
    check(`${label}: a second Share uses the same link`, posted.length === 1, `${posted.length} uploads`);
    // The save replaced under the same name (a newer save of the game): its season gets a link of its own.
    const reopen = async () => {
      await p.click('#review-close');
      await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
      if (!(await p.isVisible('#saves[open]'))) await p.click('#saves-open');
      await p.waitForSelector(`${JUVE_ROW} button[data-review]:not(.dim)`, { timeout: 15000 });
      await p.click(`${JUVE_ROW} button[data-review]`);
      await p.waitForSelector('#review[open] [data-review-year="2001"]', { timeout: 15000 });
      await p.click('#review [data-review-year="2001"]');
      await p.click('#review [data-review-picture]');
      await p.waitForSelector('#review .rv-picture canvas');
    };
    if (touch) await p.evaluate(() => { window.__shared = []; });
    await reopen();
    await p.click('#review [data-review-share]');
    await p.waitForFunction(() => /\/s\//.test(document.getElementById('review-text')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
    check(`${label}: a save replaced under the same name: a new link, not the old one`, posted.length === 2, `${posted.length} uploads`);
    // A slow link, and the player goes back before it comes: nothing is shared or said for a review left.
    await reopen();
    if (touch) await p.evaluate(() => { window.__shared = []; });
    await p.evaluate(() => document.querySelectorAll('.toast, #toast').forEach((e) => e.remove()));
    await ctx.unroute('**/api/shares?*');
    await ctx.route('**/api/shares?*', async (r) => {
      posted.push({});
      await new Promise((ok) => setTimeout(ok, 1500));
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: 'ffffffffffff0001', url: 'https://cm0102.app/s/ffffffffffff0001' }) });
    });
    const toastsBefore = await p.evaluate(() => (document.body.innerText.match(/Text and link copied/g) ?? []).length);
    if (!touch) await p.evaluate(() => navigator.clipboard.writeText('before the share'));
    await p.click('#review [data-review-share]');
    await p.click('#review [data-review-back="review"]');
    await p.waitForTimeout(2500);
    const after = await p.evaluate(async () => ({ copied: (document.body.innerText.match(/Text and link copied/g) ?? []).length, shared: window.__shared?.length ?? 0,
      view: Boolean(document.querySelector('#review .rv-facts')), clip: await navigator.clipboard.readText().catch(() => '') }));
    // R3 of the review of 5 December: on a computer the clipboard is written at the press, its text as the link comes;
    // a link that comes after the player left leaves the clipboard as it was.
    check(`${label}: a link that comes after the player left is not used`, posted.length === 3 && after.view && after.shared === 0 && after.copied <= toastsBefore
      && (touch || after.clip === 'before the share'), JSON.stringify({ ...after, toastsBefore, posted: posted.length }));
    await ctx.unroute('**/api/shares?*');
    const overflow = await p.evaluate(() => document.getElementById('review').scrollWidth - document.getElementById('review').clientWidth);
    check(`${label}: the review fits the window's width`, overflow <= 1, `${overflow}`);
    await shot(p, `${label}-picture`);
    // A picture that takes long to make (toBlob held): the window closed, or another account signed in, meanwhile, it is
    // not downloaded. The same button works for what shows then.
    const downloads = [];
    p.on('download', (d) => downloads.push(d.suggestedFilename()));
    await p.evaluate(() => {
      const make = HTMLCanvasElement.prototype.toBlob;
      window.__held = [];
      HTMLCanvasElement.prototype.toBlob = function held(done, ...how) { window.__held.push(() => make.call(this, done, ...how)); };
    });
    const make = async () => { await p.evaluate(() => { for (const f of window.__held.splice(0)) f(); }); await p.waitForTimeout(700); };
    const press = async () => { await p.click('#review [data-review-save]'); await p.waitForFunction(() => window.__held.length === 1); };
    const openPicture = async () => {
      await p.click(`${JUVE_ROW} button[data-review]`);
      await p.click('#review [data-review-year="2001"]');
      await p.click('#review [data-review-picture]');
      await p.waitForSelector('#review .rv-picture canvas');
    };
    await p.click('#review [data-review-picture]');             // the player is on the review's page now
    await press();
    await p.click('#review-close');
    await make();
    check(`${label}: the window closed while the picture was made: no download`, downloads.length === 0, downloads.join());
    if (!(await p.isVisible('#saves[open]'))) await p.click('#saves-open');
    await openPicture();
    await press();
    await ctx.unroute('**/api/me');
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ auth: true, user: { id: 'other', email: 'other@example.com' }, early: { hidden: [], legend: false, features: { 'career-timeline': LATER } } }) }));
    const asked = p.waitForResponse('**/api/me');
    await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    await asked; await p.waitForTimeout(300);
    await make();
    check(`${label}: another account signed in while the picture was made: no download`, downloads.length === 0, downloads.join());
    await press();
    await make();
    check(`${label}: and Save picture then saves it`, downloads.join() === 'Juventus 2001-02.png', downloads.join());
    await ctx.unroute('**/api/me');
    await ctx.route('**/api/me', (r) => r.abort());
    await p.click('#review-close');
    // Closed while the save is still being read (its first read made 1.5 s slower here): the read is dropped
    // when it ends, and nothing is drawn into the closed dialog.
    await p.click('#saves-open');
    await p.evaluate(() => {
      const read = Blob.prototype.arrayBuffer;
      window.__slowRead = read;
      let first = true;                                // the first read waits 1.5 s, the rest go as usual
      Blob.prototype.arrayBuffer = function slow() {
        const wait = first ? 1500 : 0; first = false;
        return new Promise((r) => setTimeout(r, wait)).then(() => read.call(this));
      };
    });
    await p.click(`${JUVE_ROW} button[data-review]`);
    await p.click('#review-close');
    await p.waitForTimeout(4000);
    await p.evaluate(() => { Blob.prototype.arrayBuffer = window.__slowRead; });
    check(`${label}: a review closed while it read stays closed, and the late read draws nothing`, !(await p.isVisible('#review[open]'))
      && (await p.textContent('#review-body')) === '');
    // Squad Hub: the button in its head opens the same review.
    await p.click('#saves-open');
    await p.click(`${JUVE_ROW} button[data-more]`);
    await p.click(`${JUVE_ROW} button[data-edit]`);
    await p.waitForSelector('#editor[open] .ed-row');
    check(`${label}: Squad Hub's head has Season review while a save is open`, await p.isVisible('#editor-review'));
    await p.click('#editor-review');
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    check(`${label}: from Squad Hub, the same seasons`, (await p.$$('#review .rv-seasons li')).length === 2);
    await p.click('#review-close');
    await p.click('#editor-close');
    check(`${label}: no page errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // The way back at the top of the review, to where the player came from: Saved games (at the same row and scroll place),
  // a career in Careers, Squad Hub (the same save and tab). On a computer, a narrow phone and a phone on its side.
  for (const [label, viewport, touch] of [['back, computer', { width: 1280, height: 620 }, false], ['back, narrow phone', { width: 320, height: 640 }, true], ['back, phone on its side', { width: 740, height: 360 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch });
    const { p, errors } = await pageWith(ctx, { auth: true, user: { id: 'u1', email: 'legend@example.com', cloud: false, level: 'legend' }, offer: OFFER, maxSaves: 40,
      early: { hidden: [], legend: true, features: { 'season-review': LATER, 'career-diary': LATER } } });
    // Saves newer than the one with a career, so its row is down the list.
    await p.evaluate((b) => { for (let k = 0; k < 8; k++) window.Module.FS.writeFile(`/user/Copy ${k}.sav`, new Uint8Array(b)); }, Array.from(without));
    const button = `${JUVE_ROW} button[data-review]`;
    const places = () => p.evaluate(() => [document.querySelector('#saves'), document.querySelector('#saves .dlg-body'), document.querySelector('#saves-list')].map((e) => Math.round(e.scrollTop)));
    const link = () => p.$$eval('#review [data-review-back]', (bs) => bs.map((b) => b.textContent.trim()).join('|'));
    // In sight, inside the window, and 44 px high for a finger; also after scrolling to the review's foot.
    const inSight = () => p.evaluate(() => {
      const b = document.querySelector('#review [data-review-back]'), r = b.getBoundingClientRect(), d = document.querySelector('#review').getBoundingClientRect();
      const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { seen: at === b && r.top >= d.top && r.bottom <= d.bottom, high: Math.round(r.height), left: Math.round(r.left - d.left) };
    });
    const openFromSaves = async () => {
      if (!(await p.isVisible('#saves[open]'))) await p.click('#saves-open');
      await p.waitForSelector(`${button}:not(.dim)`, { timeout: 30000 });
      await p.locator(button).scrollIntoViewIfNeeded();
      await p.waitForTimeout(300);
      const was = await places();
      await p.click(button);
      await p.waitForSelector('#review[open] .rv-seasons li, #review[open] cm-timeline li', { timeout: 15000 });
      return was;
    };
    let was = await openFromSaves();
    check(`${label}: from the saves, one way back: Saved games`, (await link()) === '← Saved games', await link());
    let at = await inSight();
    check(`${label}: it is at the top left, in sight${touch ? ', 44 px high' : ''}`, at.seen && at.left < 40 && (!touch || at.high >= 44), JSON.stringify(at));
    await shot(p, `${label}-list`);
    await p.click('#review [data-review-back]');
    await p.waitForTimeout(400);
    const now = await places(), focused = () => p.evaluate(() => `${document.activeElement?.closest('tr')?.cells[0]?.textContent ?? document.activeElement?.tagName}`);
    check(`${label}: it leads to the Saves tab at the same place, the focus on the row's button`, !(await p.isVisible('#review[open]')) && await p.isVisible('#saves[open] #saves-panel')
      && now.every((n, i) => Math.abs(n - was[i]) <= 2) && was.some((n) => n > 0) && (await focused()) === 'Juventus 2002-05-30.sav', `${was} then ${now}, ${await focused()}`);
    // Inside the review: a step at a time, one link; scrolled to the foot it stays in sight.
    await openFromSaves();
    await p.click('#review [data-review-year="2001"]');
    await p.waitForSelector('#review .rv-facts');
    check(`${label}: on a season, one way back: the seasons`, (await link()) === '← Seasons', await link());
    await p.evaluate(() => { const b = document.querySelector('#review .dlg-body'); b.scrollTop = b.scrollHeight; });
    await p.waitForTimeout(200);
    at = await inSight();
    check(`${label}: at the review's foot the way back is still in sight`, at.seen, JSON.stringify(at));
    await shot(p, `${label}-season-foot`);
    await p.click('#review [data-review-picture]');
    await p.waitForSelector('#review .rv-picture canvas');
    check(`${label}: on the picture, one way back: the review`, (await link()) === '← Review', await link());
    // Close and Escape as before: from the saves they lead to the game.
    await p.click('#review-close');
    await p.waitForTimeout(300);
    check(`${label}: Close from the saves closes to the game, as before`, !(await p.$('dialog[open]')));
    await openFromSaves();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    check(`${label}: Escape from the saves closes to the game, as before`, !(await p.$('dialog[open]')));
    // The save deleted while its review was open: still Saved games, on the Saves tab.
    await openFromSaves();
    await p.evaluate(() => window.Module.FS.rename('/user/Juventus 2002-05-30.sav', '/user/gone.bin'));
    await p.click('#review [data-review-back]');
    await p.waitForTimeout(400);
    check(`${label}: the save gone meanwhile: Saved games on its Saves tab`, await p.isVisible('#saves[open] #saves-panel') && !(await p.$(JUVE_ROW)));
    await p.evaluate(() => window.Module.FS.rename('/user/gone.bin', '/user/Juventus 2002-05-30.sav'));
    await p.click('#saves-close');
    // Squad Hub: the same save and tab.
    await p.click('#saves-open');
    await p.click(`${JUVE_ROW} button[data-more]`);
    await p.click(`${JUVE_ROW} button[data-edit]`);
    await p.waitForSelector('#editor[open] .ed-row');
    await p.click('#editor-tab-progress');
    await p.click('#editor-review');
    await p.waitForSelector('#review[open] .rv-seasons li, #review[open] cm-timeline li', { timeout: 15000 });
    check(`${label}: from Squad Hub, one way back: Squad Hub`, (await link()) === '← Squad Hub', await link());
    await p.click('#review [data-review-back]');
    await p.waitForTimeout(300);
    const hub = await p.evaluate(() => ({ review: document.querySelector('#review').open, hub: document.querySelector('#editor').open,
      tab: document.querySelector('#editor-tabs [aria-selected="true"]')?.id, focus: document.activeElement?.id }));
    check(`${label}: it leads to Squad Hub, the same tab, the focus on its button`, !hub.review && hub.hub && hub.tab === 'editor-tab-progress' && hub.focus === 'editor-review', JSON.stringify(hub));
    await p.click('#editor-close');
    // Careers: that career still open.
    await p.click('#saves-open');
    await p.click('#tab-careers');
    await p.locator('#careers .car .act button').first().click({ timeout: 60000 });
    const season = p.locator('#careers cd-career').getByRole('button', { name: /^(Season review|Review)$/ }).first();
    await season.click({ timeout: 30000 });
    await p.waitForSelector('#review[open] .rv-facts', { timeout: 15000 });
    await p.click('#review [data-review-back="seasons"]');
    await p.waitForSelector('#review [data-review-back="careers"]', { timeout: 5000 }).catch(() => {});
    check(`${label}: from a career, after the list of seasons one way back: Careers`, (await link()) === '← Careers', await link());
    await p.click('#review [data-review-back]');
    await p.waitForTimeout(300);
    const career = await p.evaluate(() => ({ review: document.querySelector('#review').open, saves: document.querySelector('#saves').open,
      open: Boolean(document.querySelector('#careers cd-career')), focus: document.activeElement?.textContent?.trim() }));
    check(`${label}: it leads back to that career, the focus on the button that opened the review`, !career.review && career.saves && career.open && /^(Season review|Review)$/.test(career.focus), JSON.stringify(career));
    check(`${label}: no page errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // The list of seasons is not pushed sideways on a phone: by the Manager field, or by a long manager or club name.
  for (const [width, legend] of [320, 375, 390].flatMap((w) => [[w, false], [w, true]])) {
    const what = `${width} px, ${legend ? 'the timeline' : 'the plain list'}`;
    const ctx = await browser.newContext({ viewport: { width, height: 700 }, hasTouch: true, isMobile: true });
    const { p, errors } = await pageWith(ctx, legend ? { auth: true, user: { id: 'u1', email: 'legend@example.com', cloud: false, level: 'legend' }, offer: OFFER, maxSaves: 30,
      early: { hidden: [], legend: true, features: { 'season-review': LATER, 'career-timeline': LATER } } } : null);
    await p.click('#saves-open');
    await p.click(`${JUVE_ROW} button[data-review]`);
    await p.waitForSelector(legend ? '#review[open] cm-timeline li' : '#review[open] .rv-seasons li', { timeout: 15000 });
    await p.waitForTimeout(600);
    // How far the list goes sideways, and how far anything in it reaches past its right edge.
    const over = () => p.evaluate(() => {
      const body = document.querySelector('#review .dlg-body'), edge = body.getBoundingClientRect().right;
      const past = [...body.querySelectorAll('select, .rv-manager, h3, .sum p, .sum button, .rv-seasons li, .rv-seasons button')].map((e) => Math.round(e.getBoundingClientRect().right - edge));
      return { sideways: body.scrollWidth - body.clientWidth, past: Math.max(0, ...past), field: Math.round(body.querySelector('select')?.getBoundingClientRect().width ?? 0) };
    });
    const fits = (o) => o.sideways <= 0 && o.past === 0 && o.field >= 120;
    let got = await over();
    check(`${what}: the list of seasons with the Manager field is not pushed sideways`, fits(got), JSON.stringify(got));
    await p.evaluate(() => {
      const long = 'Bartholomew Featherstonehaugh-Cholmondeley, Borussia Mönchengladbach und Umgebung';
      for (const o of document.querySelectorAll('#review select option')) o.textContent = long;
      for (const h of document.querySelectorAll('#review cm-timeline h3')) h.textContent = 'Wolverhamptonwanderersandalbionathleticunited';
      for (const who of document.querySelectorAll('#review cm-timeline .who')) who.textContent = 'Maximiliankonstantinfeatherstonehaughwinterbottom';
      for (const club of document.querySelectorAll('#review .rv-what [data-raw]:first-child')) club.textContent = 'Wolverhamptonwanderersandalbionathleticunited';
    });
    await p.waitForTimeout(200);
    got = await over();
    check(`${what}: nor by a long manager and club name`, fits(got), JSON.stringify(got));
    await shot(p, `narrow-${width}-${legend ? 'timeline' : 'list'}`);
    check(`${what}: no page errors`, errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  // Two leagues finished in one season at two clubs (one in November, one in May): both listed, each with its review.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p, errors } = await pageWith(c, null);
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Two clubs 2003-06-30.sav', new Uint8Array(b)),
      Array.from(await careerSave({ finishes: [[310, 2001, 4, OTHER, CUP], ...FINISHES] })));
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Two clubs 2003-06-30.sav") button[data-review]');
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    const list = await p.$$eval('#review .rv-seasons li', (ls) => ls.map((l) => l.textContent.replace(/\s+/g, ' ').trim()));
    const heads = [];
    for (const k of [1, 2]) {
      await p.click(`#review .rv-seasons li:nth-child(${k + 1}) button`);
      heads.push(await p.textContent('#review .rv-big'));
      await p.click('[data-review-back="seasons"]');
    }
    check('two leagues finished in one season: both listed, each opens its own review', list[1].startsWith('2001/02') && list[2].startsWith('2001 ')      // the one that ended in November is of one calendar year
      && /^Juventus 2001\/02$/.test(heads[0]) && !heads[1].startsWith('Juventus') && / 2001$/.test(heads[1]), `${list.join(' | ')} -> ${heads.join(', ')}`);
    await shot(p, 'two-leagues');
    // Each of the two has a share link of its own.
    await c.grantPermissions(['clipboard-read', 'clipboard-write']);
    const sent = [], own = [];
    await c.route('**/api/shares?*', async (r) => {
      sent.push(new URL(r.request().url()).searchParams.get('title'));
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id: `a1b2c3d4e5f6071${sent.length}`, url: `https://cm0102.app/s/a1b2c3d4e5f6071${sent.length}` }) });
    });
    for (const k of [1, 2]) {
      await p.click(`#review .rv-seasons li:nth-child(${k + 1}) button`);
      await p.click('#review [data-review-picture]');
      await p.click('#review [data-review-share]');
      await p.waitForFunction(() => /\/s\/a1b2/.test(document.getElementById('review-text')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
      own.push((await p.textContent('#review-text')).match(/\/s\/\w+/)?.[0]);
      await p.click('[data-review-back="review"]');
      await p.click('[data-review-back="seasons"]');
    }
    check('two leagues finished in one season: a share link for each club', sent.length === 2 && own[0] && own[1] && own[0] !== own[1], `${sent.join(' | ')} ${own.join(' ')}`);
    // Retired players are gone from the save: the made-up save has 20 of Juventus's 70 league goals of 2001/02.
    const last = async (sel) => { const e = await p.$(sel); return e ? (await e.textContent()).replace(/\s+/g, ' ').trim() : null; };
    await p.click('#review .rv-seasons li:nth-child(2) button');
    await p.waitForSelector('#review .rv-facts');
    const line = await last('#review [data-unsure]'), note = await last('#review [data-unsure-players]');
    check('an old season with players gone: the top scorer stays, marked not certain with the goals found, and the facts about players too',
      /Del Piero, 20 goals/.test(await p.textContent('#review-body')) && /Not certain: .* 20 league goals, the club scored 70\./.test(line) && /are not certain\.$/.test(note), `${line} | ${note}`);
    await shot(p, 'unsure');
    await p.click('#review-close');
    await p.evaluate((b) => window.Module.FS.writeFile('/user/All there 2002-06-30.sav', new Uint8Array(b)), Array.from(await careerSave({ gf: 21 })));
    await p.click('#saves-open').catch(() => {});
    await p.click('#saves-list tr:has-text("All there 2002-06-30.sav") button[data-review]');
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    await p.click('#review .rv-seasons li:nth-child(2) button');
    await p.waitForSelector('#review .rv-facts');
    check('a season whose goals are all there: nothing about certain', /Del Piero, 20 goals/.test(await p.textContent('#review-body'))
      && await last('#review [data-unsure]') === null && await last('#review [data-unsure-players]') === null);
    check('two leagues: no page errors', errors.length === 0, errors.join(' | '));
    await c.close();
  }
  // A league with two tables a season (Argentina): December and May are two seasons, each its own table and title.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p, errors } = await pageWith(c, null);
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Halves 2002-07-20.sav', new Uint8Array(b)), Array.from(await builtSave(halves({ pos: [3, 1], titles: [[2002, YORK, LEEDS], [2002, LEEDS, YORK]],
      players: [{ first: 'Al', second: 'Good', common: '', records: [[2001, LEEDS, 2, 8, 11, 60, 2]] }] }))));
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Halves 2002-07-20.sav") button[data-review]');
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    const text = async (sel) => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
    const list = await p.$$eval('#review .rv-seasons li:has(button)', (ls) => ls.map((l) => l.querySelector('.rv-what').textContent.replace(/\s+/g, ' ').trim()));
    check('two tables a season: both halves listed with their month, the title at its own', list.join(' | ')
      === 'Leeds · May 2002 · 1st in the Argentine First Division · Argentine First Division | Leeds · December 2001 · 3rd in the Argentine First Division', list.join(' | '));
    await shot(p, 'halves');
    const seen = [];
    for (const h of [1, 2]) {
      await p.click(`#review [data-review-half="${h}"]`);
      await p.waitForSelector('#review .rv-facts');
      seen.push([await text('#review .rv-big'), await text('#review .rv-table tr.me'), /4 games: 4 won/.test(await text('#review .rv-facts')), await text('#review [data-halves]')]);
      if (h === 2) { await shot(p, 'halves-review'); await p.click('[data-review-picture]'); seen.push(await text('#review-text')); await shot(p, 'halves-picture'); await p.click('[data-review-back="review"]'); }
      await p.click('[data-review-back="seasons"]');
    }
    check('two tables a season: each half has its own table, matches and text, and says whose the players\' facts are', seen[0][0] === 'Leeds 2001/02 (December 2001)' && seen[1][0] === 'Leeds 2001/02 (May 2002)'
      && seen[0][1].startsWith('3') && seen[1][1].startsWith('1') && seen[0][2] && seen[1][2] && /both halves\.$/.test(seen[0][3]) && seen[2].startsWith('🏆 Champions! Leeds won the Argentine First Division 2001/02 (May 2002)') && seen[2].includes('Al Good scored 11 goals. (2001/02)'), JSON.stringify(seen));
    check('two tables a season: no page errors', errors.length === 0, errors.join(' | '));
    await c.close();
  }

  // Two leagues a year (Brazil): the state championship and the national league, each its own season with the year's players.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const { p, errors } = await pageWith(c, null);
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Brazil 2001-12-07.sav', new Uint8Array(b)), Array.from(await builtSave(brazil([[1, 2]], {
      players: [{ first: 'Al', second: 'Good', common: '', records: [[2001, LEEDS, 2, 8, 4, 60, 2]] }] }))));
    await p.click('#saves-open');
    await p.click('#saves-list tr:has-text("Brazil 2001-12-07.sav") button[data-review]');
    await p.waitForSelector('#review[open] .rv-seasons li', { timeout: 15000 });
    const text = async (sel) => ((await p.$(sel)) ? (await p.textContent(sel)).replace(/\s+/g, ' ').trim() : ''), seen = [];
    for (const n of [1, 2]) {
      await p.click(`#review [data-review-n="${n}"]`);
      await p.waitForSelector('#review .rv-facts');
      seen.push([/Campeonato (Paulista|Brasileiro)/.exec(await text('#review'))?.[1], await text('#review [data-leagues]'), await text('#review [data-halves]')]);
      if (n === 2) await shot(p, 'leagues-review');
      await p.click('[data-review-back="seasons"]');
    }
    const line = 'This club played in two leagues that year. The facts about players, signings and sales are for the whole year, both leagues.';
    check('two leagues a year: each has its own review, and says whose the players\' facts are', JSON.stringify(seen) === JSON.stringify([['Paulista', line, ''], ['Brasileiro', line, '']]), JSON.stringify(seen));
    check('two leagues a year: no page errors', errors.length === 0, errors.join(' | '));
    await c.close();
  }
  // Early access: a player who has it not yet sees the locked line; a Club Legend the badge.
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const { p } = await pageWith(ctx, { auth: true, user: { email: 'free@example.com', cloud: false }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: false, features: { 'season-review': LATER } } });
  await p.click('#saves-open');
  await p.click(`${JUVE_ROW} button[data-review]`);
  await p.waitForSelector('#review[open] .early-locked');
  check('a player who has it not yet: the locked line, no review', /everyone from/.test(await p.textContent('#review-body')) && !(await p.$('#review .rv-seasons')));
  await shot(p, 'locked');
  await ctx.close();
  // Signed out: the locked line offers Sign in.
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const { p: p3 } = await pageWith(ctx3, { auth: true, user: null, offer: OFFER, early: { hidden: [], legend: false, features: { 'season-review': LATER } } });
  await p3.click('#saves-open');
  await p3.click(`${JUVE_ROW} button[data-review]`);
  await p3.waitForSelector('#review[open] .early-locked');
  check('signed out: the locked line with Sign in, no review', Boolean(await p3.$('#review [data-early-signin]')) && !(await p3.$('#review .rv-seasons')));
  await ctx3.close();
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 820 } });
  const { p: p2 } = await pageWith(ctx2, { auth: true, user: { email: 'legend@example.com', cloud: false, level: 'legend' }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: true, features: { 'season-review': LATER } } });
  await p2.click('#saves-open');
  await p2.click(`${JUVE_ROW} button[data-review]`);
  await p2.waitForSelector('#review[open] rv-seasons li', { timeout: 15000 });
  check('a Club Legend: the review, with the Early access badge', Boolean(await p2.$('#review-title .early-badge')));
  await ctx2.close();
  // Download for the PC game (pcsave.js, features.js 'plain-pc-download'): from a save's ⋯ menu, a copy whose merged
  // fixtures part is split into one part a year (the plain game's), beside a Download that stays byte for byte the save.
  const members = (bytes) => {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = [];
    for (let k = 0; k < dv.getInt32(8, true); k++) {
      const o = 12 + k * 0x10c;
      out.push(Buffer.from(bytes.subarray(o + 8, o + 0x10c)).toString('latin1').split('\0')[0]);
    }
    return out;
  };
  const pcPage = async (me) => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 }, acceptDownloads: true });
    const { p: pp, errors } = await pageWith(c, me);
    await pp.click('#saves-open');
    await pp.click(`${JUVE_ROW} button[data-more]`);
    return { c, pp, errors };
  };
  const fileOf = async (dl) => readFileSync(await dl.path());
  {
    const { c, pp, errors } = await pcPage(null);
    const item = await pp.$(`${JUVE_ROW} .menu:not([hidden]) button[data-pc]`);
    check('open: a save\'s ⋯ has Download for the PC game, no badge', Boolean(item) && !(await item.$('.early-badge')));
    const dl = pp.waitForEvent('download', { timeout: 15000 });
    await item.click();
    const got = await dl, bytes = await fileOf(got), names = members(bytes);
    check('open: the copy is named "<save> PC.sav"', got.suggestedFilename() === 'Juventus 2002-05-30 PC.sav', got.suggestedFilename());
    check('open: the copy has a fixtures part a year and no merged part', ['fixtures_2001.tmp', 'fixtures_2002.tmp', 'fixtures_2003.tmp'].every((n) => names.includes(n))
      && !names.some((n) => n.endsWith('.parts')), names.join(', '));
    await pp.waitForFunction(() => /for the PC game without the Bosman Edition/.test(document.getElementById('saves-note').textContent), null, { timeout: 5000 }).catch(() => {});
    check('open: Saved games says what the copy is for', /for the PC game without the Bosman Edition/.test(await pp.textContent('#saves-note')));
    await shot(pp, 'pc-open');
    const dl2 = pp.waitForEvent('download', { timeout: 15000 });
    await pp.click(`${JUVE_ROW} button[data-kind="save"]`);
    const plain = await fileOf(await dl2);
    check('open: Download still gives the save byte for byte (its merged part with it)', plain.equals(Buffer.from(withCareer)) && members(plain).includes('fixtures_#.tmp.parts'));
    check('open: no page errors', errors.length === 0, errors.join(' | '));
    await c.close();
  }
  {
    const { c, pp } = await pcPage({ auth: true, user: { email: 'legend@example.com', cloud: false, level: 'legend' }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: true, features: { 'plain-pc-download': LATER } } });
    check('a Club Legend: Download for the PC game with the Early access badge', Boolean(await pp.$(`${JUVE_ROW} .menu:not([hidden]) button[data-pc] .early-badge`)));
    await shot(pp, 'pc-legend');
    await c.close();
  }
  {
    const { c, pp } = await pcPage({ auth: true, user: { email: 'free@example.com', cloud: false }, offer: OFFER, maxSaves: 30, early: { hidden: [], legend: false, features: { 'plain-pc-download': LATER } } });
    const downloads = [];
    pp.on('download', (d) => downloads.push(d));
    const locked = await pp.$(`${JUVE_ROW} .menu:not([hidden]) .pc-locked`);
    check('a player who has it not yet: the locked line in the ⋯ menu, no button', Boolean(locked) && /everyone from/.test(await locked.textContent())
      && !(await pp.$(`${JUVE_ROW} button[data-pc]`)));
    await shot(pp, 'pc-locked');
    await locked.click();
    await pp.waitForTimeout(500);
    check('a player who has it not yet: a press makes nothing', downloads.length === 0, `${downloads.length} downloads`);
    await c.close();
  }
  {
    const { c, pp } = await pcPage({ auth: true, user: null, offer: OFFER, early: { hidden: [], legend: false, features: { 'plain-pc-download': LATER } } });
    check('signed out: the locked line with Sign in', Boolean(await pp.$(`${JUVE_ROW} .menu:not([hidden]) .pc-locked [data-early-signin]`)) && !(await pp.$(`${JUVE_ROW} button[data-pc]`)));
    // Its Become a Club Legend: the membership page opens, and this page asks for the new level (every 5 s) from then on.
    await c.route(`${new URL(OFFER.url).origin}/**`, (r) => r.fulfill({ contentType: 'text/html', body: 'the membership page' }));
    let levels = 0;
    pp.on('request', (r) => { if (r.url().endsWith('/api/me')) levels++; });
    const joinTab = c.waitForEvent('page');
    await pp.click(`${JUVE_ROW} .menu:not([hidden]) .pc-locked .early-join`);
    await (await joinTab).close();
    await pp.waitForTimeout(5500);
    check('signed out: after its Become a Club Legend the page asks for the new level', levels > 0, `${levels} times`);
    await c.close();
  }
  // The league table on phones, with long names and goals and points of three digits: every column whole (the points too),
  // in all ten languages and with large letters; the club's name gives way. The cups are pictures, each with its name.
  const LONG = ["Queen's Park Rangers", 'Wolverhampton Wanderers', 'Inverness Caledonian Thistle', 'Borussia Mönchengladbach', 'Deportivo de La Coruña', 'West Bromwich Albion', 'Oberösterreichische Fußballgemeinschaft Vöcklabruck', 'Sheffield Wednesday'];
  const longSave = await builtSave({ date: [2003, 200], clubs: LONG, comps: [[7, 'English Premier Division'], [351, 'English FA Cup'], [8000, 'Copa Testa'], [352, 'English League Cup']],
    managers: [{ first: 'Alex', second: 'Morgan', club: 0, finishes: [[2002, 130, 0, 7, 1], [2003, 130, 0, 7, 2]] }],
    tables: [2001, 2002].flatMap((y) => LONG.map((_, k) => [y, 7, k, y === 2001 ? k + 1 : [2, 1, 3, 4, 5, 6, 7, 8][k], 46, 33 - k, 6, 7 + k, 134 - k, 100 + k, 105 - 3 * k])),
    matches: [8000, 352, 351].map((comp, k) => [comp, 0, 2 + k, 2, 1, 2002, 100 + 5 * k]),
    trophies: [[7, 2002, 0, 1], [8000, 2002, 0, 2], [352, 2002, 0, 1], [351, 2002, 0, 3], [351, 2003, 2, 0]] });
  {
    // A computer has the room: the columns of numbers stand apart, as they did before the window was an Angular screen.
    const c = await browser.newContext({ viewport: { width: 1280, height: 800 } }), { p: wide } = await pageWith(c, null);
    await wide.evaluate((b) => window.Module.FS.writeFile('/user/Long.sav', new Uint8Array(b)), Array.from(longSave));
    await wide.click('#saves-open');
    await wide.click('#saves-list tr:has-text("Long.sav") button[data-review]');
    await wide.click('#review [data-review-year="2001"]');
    await wide.waitForSelector('#review .rv-table tr.me');
    const cols = await wide.$$eval('#review .rv-table tr.me td', (all) => all.slice(2).map((x) => Math.round(x.getBoundingClientRect().width)));
    check('a computer: each column of numbers in the league table is 36 px wide or more', cols.length === 7 && Math.min(...cols) >= 36, cols.join());
    await shot(wide, 'table-computer');
    await c.close();
  }
  for (const width of [320, 375, 430]) {
    const c = await browser.newContext({ viewport: { width, height: 740 }, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1 });
    const { p: tp, errors } = await pageWith(c, null);
    await tp.evaluate((b) => window.Module.FS.writeFile('/user/Long.sav', new Uint8Array(b)), Array.from(longSave));
    await tp.click('#saves-open');
    await tp.click('#saves-list tr:has-text("Long.sav") button[data-review]');
    await tp.waitForSelector('#review [data-review-year="2001"]', { timeout: 15000 });
    await tp.click('#review [data-review-year="2001"]');
    await tp.waitForSelector('#review .rv-facts');
    const cut = () => tp.evaluate(() => {
      const box = document.querySelector('#review .rv-table').getBoundingClientRect(), out = [];
      for (const tr of document.querySelectorAll('#review .rv-table tr:not(.gap)')) {
        for (const [i, cell] of [...tr.cells].entries()) {
          const r = cell.getBoundingClientRect(), text = document.createRange();
          text.selectNodeContents(cell);
          const x = text.getBoundingClientRect();
          const whole = i === 1 ? r.width >= 44 : x.right <= Math.min(box.right, r.right) + 0.5 && x.left >= Math.max(box.left, r.left) - 0.5;
          if (!whole) out.push(`${cell.textContent} (${Math.round(x.left)}-${Math.round(x.right)} of ${Math.round(r.left)}-${Math.round(r.right)}, panel ${Math.round(box.right)})`);
        }
      }
      return out.slice(0, 6).join('; ');
    });
    const bad = [], speak = (code) => tp.evaluate((l) => import('/i18n.js').then((m) => m.setLanguage(l, { keep: false })), code);
    for (const code of ['de', 'nl', 'da', 'no', 'sv', 'es', 'pt', 'it', 'fr', 'en']) {
      await speak(code);
      const now = await cut();
      if (now) bad.push(`${code}: ${now}`);
      if (code === 'nl') await shot(tp, `table-${width}-nl`);
    }
    check(`${width} px: the league table has every number whole, the points too, in ten languages`, !bad.length && (await tp.$$('#review .rv-table tr.me td')).length === 9, bad.join(' | ').slice(0, 700));
    await tp.waitForSelector('#review .rv-cup', { timeout: 5000 }).catch(() => {});
    await shot(tp, `table-${width}`);
    const style = await tp.addStyleTag({ content: '#review .rv-table { font-size: 17px !important; }' });
    const large = await cut();
    check(`${width} px: and with letters a third larger`, !large, large);
    await shot(tp, `table-${width}-large`);
    await style.evaluate((s) => s.remove());
    const row = await tp.$$eval('#review .rv-trophies .rv-cup', (bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return { name: b.getAttribute('aria-label'), x: r.left, y: r.top, w: r.width, h: r.height, drawn: b.querySelector('img')?.naturalWidth > 0 }; }));
    check(`${width} px: the trophies won are pictures, the league first, with their names`, row.map((x) => x.name).join('|') === 'Champions: English Premier Division|English FA Cup|Copa Testa|English League Cup'
      && row.every((x) => x.drawn && x.w >= 44 && x.h >= 44) && !(await tp.$('#review .rv-trophy')), JSON.stringify(row));
    const said = [];
    for (const x of row) { await tp.touchscreen.tap(x.x + x.w / 2, x.y + x.h / 2); said.push(await tp.locator('#review .cd-tip').innerText({ timeout: 1000 }).catch(() => '')); }
    check(`${width} px: a tap on each shows its name`, said.length === 4 && said.join('|') === row.map((x) => x.name).join('|'), said.join('|'));
    // A club's name that is cut shows in full at a tap; a whole one shows nothing.
    const names = await tp.$$eval('#review .rv-table td span', (ss) => ss.map((s) => { s.scrollIntoView({ block: 'center' }); return { name: s.textContent, cut: s.scrollHeight > s.clientHeight + 1 }; }));
    const tapName = async (i) => { const at = tp.locator('#review .rv-table td span').nth(i); await at.tap(); const l = await tp.locator('#review .cd-tip').allInnerTexts(); await tp.locator('#review-title').tap(); return l.join('|'); };
    const cutAt = names.findIndex((x) => x.cut), wholeAt = names.findIndex((x) => !x.cut), told = [cutAt >= 0 ? await tapName(cutAt) : '', await tapName(wholeAt)];
    check(`${width} px: a tap on a club's name that is cut shows all of it, on a whole one nothing`, (cutAt < 0 ? width === 320 : told[0] === names[cutAt].name) && told[1] === '', JSON.stringify([names, told]));
    check(`${width} px: no page errors`, errors.length === 0, errors.join(' | '));
    await c.close();
  }
  // The pictures come after the review was closed: no error, and they are there when it is opened again.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    let release;
    const held = new Promise((r) => { release = r; });
    await c.route('**/trophyart.js', async (r) => { await held; await r.continue(); });
    const { p: lp, errors } = await pageWith(c, null);
    const season = async () => {
      if (!(await lp.isVisible(`${JUVE_ROW} button[data-review]`))) await lp.click('#saves-open');
      await lp.click(`${JUVE_ROW} button[data-review]`);
      await lp.click('#review [data-review-year="2001"]', { timeout: 15000 });
      await lp.waitForSelector('#review .rv-facts');
    };
    await season();
    // Its place, with its name, and no words (loading-check.mjs has every frame of it).
    const waits = await lp.locator('#review .rv-trophies').evaluate((e) => `${e.getAttribute('aria-busy')} ${e.querySelector('.rv-cup')?.getAttribute('aria-label')} ${e.innerText.trim()}`.trim());
    await lp.click('#review-close');
    await lp.waitForSelector('#review', { state: 'hidden' });
    const came = lp.waitForResponse('**/trophyart.js');
    release();
    await came;
    await lp.waitForTimeout(500);
    check('the pictures come after the review was closed: no page errors', waits === 'true Champions: Serie A' && errors.length === 0, `${waits} | ${errors.join(' | ')}`);
    await season();
    check('and they are there when it is opened again', (await lp.locator('#review .rv-cup').count()) === 1 && errors.length === 0, errors.join(' | '));
    await c.close();
  }
  // The file of the pictures can't be had: the names in words, as before.
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    await c.route('**/trophyart.js*', (r) => r.abort());
    const { p: np } = await pageWith(c, null);
    await np.click('#saves-open');
    await np.click(`${JUVE_ROW} button[data-review]`);
    await np.waitForSelector('#review [data-review-year="2001"]', { timeout: 15000 });
    await np.click('#review [data-review-year="2001"]');
    await np.waitForSelector('#review .rv-facts');
    check('without the pictures: the trophy in words', (await np.locator('#review .rv-trophies').innerText()) === 'Serie A' && !(await np.$('#review .rv-cup')));
    await c.close();
  }
  // German, Dutch, French and Spanish (the longest labels) on a small phone (360 px; CI's fonts are wider than a
  // desktop's): the row's buttons one height on one line, ⋯ with them, the review and its picture inside the width.
  for (const code of ['de', 'nl', 'fr', 'es']) {
    const c = await browser.newContext({ viewport: { width: 360, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1 });
    await c.addInitScript((l) => { try { localStorage.setItem('cm0102-lang', l); } catch { /* none */ } }, code);
    const { p: lp, errors } = await pageWith(c, null);
    await lp.click('#saves-open');
    await lp.waitForSelector(`${JUVE_ROW} button[data-review]`);
    const hs = await lp.$$eval(`${JUVE_ROW} td.acts .btns button:not(.menu button)`, (bs) => bs.map((b) => Math.round(b.getBoundingClientRect().height)));
    const ts = await lp.$$eval(`${JUVE_ROW} td.acts .btns button:not(.menu button)`, (bs) => bs.map((b) => Math.round(b.getBoundingClientRect().top)));
    const inside = await lp.$eval(`${JUVE_ROW} td.acts`, (td) => [...td.querySelectorAll('.btns button:not(.menu button)')]
      .every((b) => b.getBoundingClientRect().right <= td.getBoundingClientRect().right + 0.5));
    check(`${code}: the row's buttons are one height on one line, inside the row`, new Set(hs).size === 1 && new Set(ts).size === 1 && hs.length === 4 && inside, `${hs} ${ts} inside: ${inside}`);
    await shot(lp, `${code}-saves`);
    await lp.click(`${JUVE_ROW} button[data-review]`);
    await lp.waitForSelector('#review [data-review-year="2001"]', { timeout: 15000 });
    await lp.click('#review [data-review-year="2001"]');
    await lp.waitForSelector('#review .rv-facts');
    const wide = await lp.evaluate(() => { const d = document.getElementById('review'); return d.scrollWidth - d.clientWidth; });
    check(`${code}: the review fits the phone's width`, wide <= 1, `${wide}`);
    await shot(lp, `${code}-review`);
    await lp.click('#review [data-review-picture]');
    await lp.waitForSelector('#review .rv-picture canvas');
    await shot(lp, `${code}-picture`);
    check(`${code}: no page errors`, errors.length === 0, errors.join(' | '));
    await c.close();
  }
} catch (e) {
  check('the check ran', false, e.stack);
} finally {
  await browser.close();
  server.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(ok ? 'review check: all ok' : 'review check: FAILED');
process.exit(ok ? 0 : 1);
