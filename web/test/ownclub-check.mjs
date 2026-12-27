// The browser check of Create club (ownclub.js; features.js 'own-club'): a data set in Squad Hub, the Create club tab,
// a club picked (a key club refused), a style, the details, the squad made, one player and the whole squad made again,
// a made player in the player editor, Save, and the data set read again; early access (a Club Legend, a member before
// the day, signed out, open). The game's data: the small data set of fakes.mjs with a league of 40 players and names of
// Italy; cm0102.exe: fakeExe, with Juventus a key club.
// The whole check runs three times (docs/research/2026-12-09-update-team-create.md): on data in the game's own layout
// (format 1), in the Update Team's (format 2: also its Add a player behind the gate), and in a layout the page does not
// know (format 2 with a short preferences table: one line in place of the clubs and the forms, nothing made). The first
// run starts the other two (OWNCLUB_FORMAT=2, OWNCLUB_FORMAT=unknown).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/ownclub-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { clubData, clubExe } from './ownclub-fake.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const FORMAT = process.env.OWNCLUB_FORMAT ?? '1', LAYOUT = /This data set's layout is not supported yet, so clubs and players cannot be made in it\./;
const fmt = FORMAT === '1' ? 1 : 2;

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-ownclub-check-'));
const game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const exe = Buffer.from(clubExe());
writeFileSync(join(game, 'cm0102.exe'), exe);
const sha = (b) => createHash('sha256').update(b).digest('hex');
let manifest = `${sha(exe)}\t${exe.length}\tcm0102.exe\n`;
for (const [name, bytes] of Object.entries(clubData(FORMAT))) {
  writeFileSync(join(game, 'Data', name), bytes);
  manifest += `${sha(bytes)}\t${bytes.length}\tData/${name}\n`;
}
writeFileSync(join(tmp, 'manifest.tsv'), manifest);
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir: join(HERE, '../app/dist-check') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const offer = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const ME = {
  legend: { auth: true, user: { email: 'legend@example.com', cloud: false }, offer, maxSaves: 30, early: { hidden: [], legend: true, features: { 'own-club': day } } },
  member: { auth: true, user: { email: 'member@example.com', cloud: false }, offer, maxSaves: 30, early: { hidden: [], legend: false, features: { 'own-club': day } } },
  out: { auth: true, user: null, offer, maxSaves: 30, early: { hidden: [], legend: false, features: { 'own-club': day } } },
  open: { auth: true, user: { email: 'member@example.com', cloud: false }, offer, maxSaves: 30, early: { hidden: [], legend: false, features: {} } },
};
const browser = await chromium.launch();
const errors = [];

// A page with /api/me answered as `me`, a new data set made from the game's data and open in Squad Hub.
async function dataSetOn(viewport, touch, me, scale = 1) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: scale });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.click('#editor-open');
  await p.waitForSelector('#editor[open] #editor-new');
  await p.fill('#editor-new-name', 'Club test');
  await p.click('#editor-new');
  await p.waitForSelector('#editor .ed-row', { timeout: 30000 });
  return { ctx, p };
}
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `${name}.png`) }); } };
const visible = (p, sel) => p.locator(sel).first().isVisible().catch(() => false);
// The boxes of selectors, for alignment: { top, bottom, height, x }.
const boxes = (p, sel) => p.$$eval(sel, (els) => els.filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height, left: r.left, right: r.right }; }));

try {
  if (FORMAT === 'unknown') {
    for (const [label, viewport, touch] of [['desktop', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
      const { ctx, p } = await dataSetOn(viewport, touch, ME.legend);
      await p.click('#editor-tab-ownclub');
      await p.waitForSelector('#oc-layout');
      check(`unknown layout, ${label}: Create club: the one line, no club to pick`, LAYOUT.test(await p.textContent('#editor-ownclub'))
        && !(await p.$('#editor-ownclub [data-oc-club]')) && (await p.$$('#editor-ownclub p')).length === 1);
      await p.click('#editor-tab-ownplayer');
      await p.waitForSelector('#op-layout');
      check(`unknown layout, ${label}: Create player: the one line, no form`, LAYOUT.test(await p.textContent('#editor-ownplayer')) && !(await p.$('#editor-form [data-cf="first"]')));
      await p.click('#editor-tab-players');
      await p.click('#editor-add');
      await p.waitForSelector('#editor-layout');
      check(`unknown layout, ${label}: Add a player: the one line, no form`, LAYOUT.test(await p.textContent('#editor-form')) && !(await p.$('#editor-form [data-cf="first"]')));
      if (touch) await p.click('#editor-form .ed-back');
      // Editing a player stays as it was.
      await p.click('#editor-results .ed-row');
      await p.waitForSelector('#editor-form [data-cf="ca"]');
      check(`unknown layout, ${label}: a player still opens to be edited`, await visible(p, '#editor-form [data-cf="ca"]'));
      check(`unknown layout, ${label}: no line saying "format of the game's own data only"`, !/own data only/.test(await p.textContent('#editor')));
      await shot(p, `own-club-unknown-${label}`);
      await ctx.close();
    }
  }
  for (const [label, viewport, touch] of FORMAT === 'unknown' ? [] :  [['desktop', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
    const { ctx, p } = await dataSetOn(viewport, touch, ME.legend, SHOTS ? 2 : 1);
    check(`${label}: a data set has the tabs Players and Create club, not the saved game's`, await visible(p, '#editor-tab-ownclub')
      && await visible(p, '#editor-tab-players') && !(await visible(p, '#editor-tab-scout')) && !(await visible(p, '#editor-tab-clubs')));
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub [data-oc-club]');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'Italian Serie A' });
    const keyRow = p.locator('#editor-ownclub [data-oc-club]:has-text("Juventus")');
    check(`${label}: a key club is greyed and cannot be picked`, await keyRow.isDisabled()
      && /looks for this club/.test(await keyRow.textContent()));
    // A division of clubs of many nations: the warning that a club made there plays no league fixtures.
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'A Lower Division' });
    await p.click('#editor-ownclub [data-oc-club]:has-text("Pro Test")');
    await p.waitForSelector('#editor-form h4:has-text("Pro Test")');
    check(`${label}: a division of many nations warns that a club made there plays no league fixtures`,
      /plays in no league/.test(await p.textContent('#editor-form')), await p.textContent('#editor-form'));
    // Roma Test, the other Italian club there, has no players in this data: Italy's clubs anywhere (Juventus).
    check(`${label}: … and says its squad fits Italy's clubs in the game (the other Italian club there has no players)`,
      /A Lower Division has no other club of Italy with players: its squad is made to fit the clubs of Italy in the game/.test(await p.textContent('#editor-form')), await p.textContent('#editor-form'));
    if (touch) await p.click('#editor-form .ed-back');
    // C63: Rio Test is Brazil's only club anywhere: the squad fits the whole division, and the panel says so.
    await p.selectOption('#oc-nation', { label: 'Brazil' });
    await p.click('#editor-ownclub [data-oc-club]:has-text("Rio Test")');
    await p.waitForSelector('#editor-form h4:has-text("Rio Test")');
    check(`${label}: a club alone for its nation there: its squad fits the whole division, and the panel says so (C63)`,
      /Brazil has no other club with players in the game: its squad is made to fit the whole of A Lower Division/.test(await p.textContent('#editor-form')) && !/clubs of Brazil in it/.test(await p.textContent('#editor-form')), await p.textContent('#editor-form'));
    if (touch) await p.click('#editor-form .ed-back');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'Italian Serie B' });
    await p.click('#editor-ownclub [data-oc-club]:has-text("AC Milan")');
    await p.waitForSelector('#editor-form h4:has-text("AC Milan")');
    check(`${label}: a league of one nation has no such warning`, !/plays in no league/.test(await p.textContent('#editor-form')));
    check(`${label}: a Club Legend: the Early access badge on the panel`, await visible(p, '#editor-form .early-badge'));
    await shot(p, `own-club-1-${label}`);
    const nextAt = await boxes(p, '#oc-next');
    await p.click('#oc-next');
    await p.waitForSelector('[name="oc-style"]');
    check(`${label}: the style step: four styles, Professional chosen`, (await p.$$('[name="oc-style"]')).length === 4 && await p.isChecked('[name="oc-style"][value="pro"]'));
    const nextAt2 = await boxes(p, '#oc-next');
    // The same place: the same top and the same right edge, on a computer and on a phone (the button has a column of its
    // own at the right end of the head: a title or badge that wraps does not move it; CI's fonts wrapped one step and not
    // the next).
    const same = (a, b) => a.length === 1 && b.length === 1 && Math.abs(a[0].top - b[0].top) < 2 && Math.abs(a[0].right - b[0].right) < 2;
    check(`${label}: Next sits in the same place on each step`, same(nextAt, nextAt2), JSON.stringify([nextAt, nextAt2]));
    // A title that wraps (a big font stands in for a narrower font or a longer language): the button keeps its right edge and
    // stays on the head's first line.
    await p.addStyleTag({ content: '#editor-form .oc-head h3 { font-size: 40px !important; }' });
    const wrapped = await boxes(p, '#oc-next'), titleBox = await boxes(p, '#editor-form .oc-head h3');
    check(`${label}: a title that wraps does not move Next from the right edge`, wrapped.length === 1 && Math.abs(wrapped[0].right - nextAt2[0].right) < 2
      && titleBox.length === 1 && wrapped[0].top < titleBox[0].top + 48, JSON.stringify([wrapped, titleBox]));
    await p.evaluate(() => { for (const st of [...document.querySelectorAll('style')]) if (/oc-head h3 \{ font-size: 40px/.test(st.textContent)) st.remove(); });
    await p.check('[name="oc-style"][value="semi"]');
    await p.fill('[data-cf="size"]', '16');
    await p.press('[data-cf="size"]', 'Tab');
    await shot(p, `own-club-2-style-${label}`);
    await p.click('#oc-next');
    await p.waitForSelector('[data-cf="name"]');
    const makeAt = await boxes(p, '#oc-make');
    check(`${label}: the details' button in the same place as Next`, same(makeAt, nextAt), JSON.stringify([makeAt, nextAt]));
    check(`${label}: the details start from the style: Semi-Professional`, (await p.inputValue('[data-cf="status"]')) === '2');
    await p.fill('[data-cf="name"]', 'Harbour Rovers');
    await p.fill('[data-cf="stadium"]', 'The Quay');
    await p.fill('[data-cf="reputation"]', '100');
    await p.fill('[data-cf="cash"]', '5000000');
    await p.press('[data-cf="cash"]', 'Tab');
    const cash = [await p.inputValue('[data-cf="cash"]')];
    await p.click('[data-cf="cash"]');
    cash.push(await p.inputValue('[data-cf="cash"]'));
    await p.keyboard.type('5000000');
    cash.push(await p.inputValue('[data-cf="cash"]'));
    await p.keyboard.press('Tab');
    check(`${label}: the cash is written with separators; a click makes it plain digits, all chosen, so that what is typed replaces it`,
      cash.join() === '5,000,000,5000000,5000000' && await p.inputValue('[data-cf="cash"]') === '5,000,000', JSON.stringify(cash));
    check(`${label}: the cash the game uses at the reputation is shown`, /at most 14,999/.test(await p.textContent('#oc-limit')), await p.textContent('#oc-limit'));
    await p.click('#oc-make');
    check(`${label}: too much cash for the reputation is refused, nothing made`, /at most 14,999/.test(await p.textContent('#editor-note')) && !(await visible(p, '.oc-squad-row')));
    await p.fill('[data-cf="reputation"]', '3000');
    await p.fill('[data-cf="cash"]', '5000000');
    await p.press('[data-cf="cash"]', 'Tab');
    await shot(p, `own-club-3-details-${label}`);
    await p.click('#oc-make');
    await p.waitForSelector('.oc-squad-row', { timeout: 8000 }).catch(async () => { console.log('NOTE', await p.textContent('#editor-note')); });
    const rows = await p.$$eval('.oc-squad-row .ed-row b', (b) => b.map((x) => x.textContent));
    check(`${label}: the squad: 16 made players, the Save button`, rows.length === 16 && await visible(p, '#editor-save'), `${rows.length}`);
    // The ↻ button: as tall as its row and on its middle; the squad's buttons one height.
    const r0 = await boxes(p, '.oc-squad-row .ed-row'), a0 = await boxes(p, '.oc-squad-row .oc-again');
    check(`${label}: each ↻ is as tall as its row and level with it`, r0.length === 16 && a0.length === 16
      && r0.every((r, k) => Math.abs(r.top - a0[k].top) < 1 && Math.abs(r.bottom - a0[k].bottom) < 1));
    const all = await boxes(p, '#oc-again-all');
    check(`${label}: Make the whole squad again has the height of Next and Make the squad`, all.length === 1 && Math.abs(all[0].height - nextAt[0].height) < 1
      && Math.abs(makeAt[0].height - nextAt[0].height) < 1, JSON.stringify([all, nextAt, makeAt]));
    // The head's buttons inside the dialog: a phone's Save reads the short "Save (17)", so Close stays in view.
    const dlg = await p.$eval('#editor', (e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right }; }), saveAt = (await boxes(p, '#editor-save'))[0], closeAt = (await boxes(p, '#editor-close'))[0];
    const inside = (b) => b && b.left >= dlg.left - 0.5 && b.right <= dlg.right + 0.5;
    check(`${label}: the head's Save and Close are fully inside the dialog`, inside(saveAt) && inside(closeAt), JSON.stringify({ dlg, saveAt, closeAt }));
    check(`${label}: the Save button reads ${touch ? 'the short "Save (17)"' : 'in full'}`,
      (await p.textContent('#editor-save')) === (touch ? 'Save (17)' : 'Save the data set (17 changed)'), await p.textContent('#editor-save'));
    await shot(p, `own-club-4-squad-${label}`);
    // One player again: a new name in the same place.
    await p.click('.oc-squad-row:nth-child(5) .oc-again');
    await p.waitForFunction((was) => document.querySelector('.oc-squad-row:nth-child(5) .ed-row b')?.textContent !== was, rows[4]);
    const after = await p.$$eval('.oc-squad-row .ed-row b', (b) => b.map((x) => x.textContent));
    check(`${label}: ↻ makes that player again, the others stay`, after[4] !== rows[4] && after.filter((n, k) => k !== 4 && n === rows[k]).length === 15);
    // C62: a player made with Create player after the squad (the spec's own example), then the whole squad again.
    await p.click('#editor-tab-ownplayer');
    await p.waitForSelector('#editor-form [data-cf="first"]');
    await p.fill('[data-cf="first"]', 'Lee');
    await p.fill('[data-cf="second"]', 'Hand');
    await p.fill('[data-cf="club"]', 'Harbour Rovers (Italy)');
    await p.click('#editor-apply');
    await p.waitForFunction(() => /Lee Hand/.test(document.getElementById('editor-ownplayer').textContent));
    check(`${label}: … and the page says how many the club has now`, /^Added to Harbour Rovers: 17 players in its squad now/.test(await p.textContent('#editor-note')), await p.textContent('#editor-note'));
    if (touch) await p.click('#editor-form .ed-back');
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#oc-again-all');
    // A player's report, 19 December 2026: he was in the club, and the squad here did not show him.
    check(`${label}: the squad shows the player made for the club too`, await visible(p, '#oc-others .ed-row') && /Lee Hand/.test(await p.textContent('#oc-others'))
      && /17 players/.test(await p.textContent('#editor-ownclub')), await p.textContent('#editor-ownclub').then((x) => x.slice(-300)));
    await p.locator('#oc-others').scrollIntoViewIfNeeded();
    await shot(p, `own-club-4b-others-${label}`);
    await p.click('#oc-again-all');
    await p.waitForFunction((was) => [...document.querySelectorAll('.oc-squad-row .ed-row b')].map((b) => b.textContent).join() !== was, after.join());
    const again = await p.$$eval('.oc-squad-row .ed-row b', (b) => b.map((x) => x.textContent));
    check(`${label}: Make the whole squad again: 16 players again`, again.length === 16 && again.join() !== after.join());
    check(`${label}: … also after a player was made with Create player (C62; that he stays is seen below, in the list of those made)`, /^A new squad/.test(await p.textContent('#editor-note')), await p.textContent('#editor-note'));
    // The details applied again with Lee Hand in the made club: he stays in it (its squad is not released again).
    // The way back to Details (C66): a computer clicks the step line's "3 Details", a phone its back link. Going there
    // changes nothing; Squad in the step line goes back with nothing changed.
    const savedBefore = await p.textContent('#editor-save');
    if (touch) await p.click('#editor-ownclub .oc-steps [data-oc-step="details"]');   // a phone: the squad list's step line
    else {
      check(`${label}: the step line's earlier steps are links once the squad is made (C66)`,
        await visible(p, '#editor-form .oc-steps [data-oc-step="club"]') && await visible(p, '#editor-form .oc-steps [data-oc-step="style"]') && await visible(p, '#editor-form .oc-steps [data-oc-step="details"]'));
      await p.click('#editor-form .oc-steps [data-oc-step="details"]');
    }
    await p.waitForSelector('[data-cf="cash"]');
    check(`${label}: Details shows the club as made, and going there changed nothing`, (await p.inputValue('[data-cf="name"]')) === 'Harbour Rovers'
      && (await p.textContent('#editor-save')) === savedBefore && (await p.textContent('#oc-make')) === 'Apply the details');
    if (!touch) {
      await p.click('#editor-form .oc-steps [data-oc-step="squad"]');
      await p.waitForSelector('.oc-squad-row');
      check(`${label}: Squad in the step line goes back to the squad, nothing changed`, (await p.textContent('#editor-save')) === savedBefore
        && (await p.$$('.oc-squad-row')).length === 16);
      await p.click('#editor-form .oc-steps [data-oc-step="details"]');
    }
    await p.waitForSelector('[data-cf="cash"]');
    await p.fill('[data-cf="cash"]', '4000000');
    await p.press('[data-cf="cash"]', 'Tab');
    await p.click('#oc-make');
    await p.waitForSelector('.oc-squad-row');
    await p.click('#editor-tab-ownplayer');                                     // the list drawn again, as the data set is now
    await p.waitForSelector('#editor-ownplayer .ed-row', { state: 'attached' });   // a phone shows the form over the list
    const lee = await p.evaluate(() => { const r = [...document.querySelectorAll('#editor-ownplayer .ed-row')].find((x) => /Lee Hand/.test(x.textContent)); return r?.textContent ?? ''; });
    if (touch) await p.click('#editor-form .ed-back');
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('.oc-squad-row');
    check(`${label}: the details applied again: Lee Hand stays at Harbour Rovers, the squad of 16 stays`, /Harbour Rovers/.test(lee)
      && (await p.$$('.oc-squad-row')).length === 16 && !/free agent|No club/.test(lee), lee);
    // Another style on the made club keeps the Details as typed (the owner, 8 December 2026): Style, Amateur, Details.
    const steps = touch ? '#editor-ownclub .oc-steps' : '#editor-form .oc-steps';
    await p.click(`${steps} [data-oc-step="style"]`);
    await p.waitForSelector('[name="oc-style"]');
    await p.check('[name="oc-style"][value="amateur"]');
    await p.click('#editor-form .oc-steps [data-oc-step="details"]');
    await p.waitForSelector('[data-cf="cash"]');
    check(`${label}: another style on a made club keeps the Details as typed`, (await p.inputValue('[data-cf="name"]')) === 'Harbour Rovers'
      && (await p.inputValue('[data-cf="stadium"]')) === 'The Quay' && /4,000,000/.test(await p.inputValue('[data-cf="cash"]'))
      && (await p.inputValue('[data-cf="status"]')) === '2', JSON.stringify([await p.inputValue('[data-cf="name"]'), await p.inputValue('[data-cf="cash"]'), await p.inputValue('[data-cf="status"]')]));
    await p.click('#editor-form .oc-steps [data-oc-step="squad"]');
    await p.waitForSelector('.oc-squad-row');
    // A made player in the player editor, with the line and Make him again.
    await p.click('.oc-squad-row:nth-child(2) .ed-row');
    await p.waitForSelector('#editor-form [data-cf="ca"]');
    check(`${label}: a made player opens in the player editor, with the line on CA and Make him again`, /A made player of your club/.test(await p.textContent('#editor-form'))
      && /sets the level of his attributes from his current ability \(CA\)/.test(await p.textContent('#editor-form'))
      && await visible(p, '#editor-again') && (await p.inputValue('[data-cf="club"]')).startsWith('Harbour Rovers'));
    await shot(p, `own-club-5-player-${label}`);
    if (touch) {                                       // the back link is a phone's (the list is beside the panel on a computer)
      await p.click('#editor-form .ed-back');
      check(`${label}: back to the squad`, await visible(p, '.oc-squad-row'));
    }
    await p.click('#editor-save');
    await p.waitForFunction(() => /Saved/.test(document.getElementById('editor-note').textContent), null, { timeout: 30000 });
    await p.fill('#editor-search', 'harbour');
    await p.waitForFunction(() => document.querySelectorAll('#editor-results .ed-row').length === 17, null, { timeout: 10000 }).catch(() => {});
    check(`${label}: saved and read again: the 16 made players and Lee Hand are Harbour Rovers'`, (await p.$$('#editor-results .ed-row')).length === 17
      && /Lee Hand/.test(await p.textContent('#editor-results')));
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub [data-oc-club]');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'Italian Serie B' });
    check(`${label}: the tab starts again; the made club is in its league under its name`, /Harbour Rovers/.test(await p.textContent('#editor-ownclub')));
    // Create player: the new-player form as Create player; a 16-year-old with potential 200 for the made club.
    await p.click('#editor-tab-ownplayer');
    await p.waitForSelector('#editor-form [data-cf="first"]');
    check(`${label}: Create player: the form, its title and the Early access badge`, (await p.textContent('#editor-form .ed-name h3')) === 'Create player'
      && await visible(p, '#editor-form .early-badge') && (await p.textContent('#editor-apply')) === 'Create the player');
    const applyAt = await boxes(p, '#editor-apply');
    check(`${label}: Create the player has the height of the other steps' buttons`, applyAt.length === 1 && Math.abs(applyAt[0].height - nextAt[0].height) < 1, JSON.stringify([applyAt, nextAt]));
    await p.fill('[data-cf="first"]', 'Sam');
    await p.fill('[data-cf="second"]', 'Taylor');
    await p.fill('[data-cf="born"]', '1985-03-14');
    await p.fill('[data-cf="ca"]', '60');
    await p.fill('[data-cf="pa"]', '200');
    await p.fill('[data-cf="club"]', 'Harbour Rovers (Italy)');
    await shot(p, `own-club-6-create-player-${label}`);
    await p.click('#editor-apply');
    await p.waitForFunction(() => /Sam Taylor/.test(document.getElementById('editor-ownplayer').textContent));
    const made = await p.textContent('#editor-ownplayer');
    check(`${label}: the player is made: listed in the tab with CA 60 and PA 200, at Harbour Rovers; Save shows`, /Sam Taylor/.test(made) && /60\/200/.test(made)
      && /Harbour Rovers/.test(made) && await visible(p, '#editor-save'), made.slice(0, 200));
    // The made club made new once more, after the Save: Lee Hand and Sam Taylor stay, the page's 16 leave.
    if (touch) await p.click('#editor-form .ed-back');
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub [data-oc-club]');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'Italian Serie B' });
    await p.click('#editor-ownclub [data-oc-club]:has-text("Harbour Rovers")');
    await p.waitForSelector('#oc-stay');
    check(`${label}: the club again: the page says that the players he created stay`, /Its 16 players become free agents/.test(await p.textContent('#editor-form'))
      && /The 2 players you created stay in your club\./.test(await p.textContent('#oc-stay')), await p.textContent('#editor-form'));
    await shot(p, `own-club-7-stay-${label}`);
    await p.click('#oc-next');
    await p.click('#oc-next');
    await p.fill('[data-cf="name"]', 'Quay Town');
    await p.fill('[data-cf="stadium"]', 'The Quay');
    await p.press('[data-cf="stadium"]', 'Tab');
    await p.click('#oc-make');
    await p.waitForSelector('#oc-others .ed-row');
    const stayed = await p.$$eval('#oc-others b', (b) => b.map((x) => x.textContent));
    check(`${label}: … and they are in the new squad`, stayed.join() === 'Lee Hand,Sam Taylor', stayed.join());
    await ctx.close();
  }

  // Early access: a member before the day, signed out, and the feature open to everyone.
  for (const [who, me] of FORMAT === 'unknown' ? [] : [['a member before the day', ME.member], ['signed out', ME.out]]) {
    const { ctx, p } = await dataSetOn({ width: 1280, height: 820 }, false, me);
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub .early-locked');
    check(`${who}: the locked line in the tab, no club list`, !(await p.$('#editor-ownclub [data-oc-club]')) && (who !== 'signed out' || await visible(p, '#editor-ownclub [data-early-signin]')));
    await p.click('#editor-tab-ownplayer');
    await p.waitForSelector('#editor-ownplayer .early-locked');
    check(`${who}: Create player: the locked line, no form`, !(await p.$('#editor-form [data-cf="first"]')));
    // The Players tab's Add a player: in format 2 it shares Create club's writer and its gate; in the game's own layout
    // it is open to everyone, as before.
    await p.click('#editor-tab-players');
    await p.click('#editor-add');
    if (fmt === 2) {
      await p.waitForSelector('#editor-form .early-locked');
      check(`${who}, format 2: Add a player: the locked line, no form`, !(await p.$('#editor-form [data-cf="first"]')));
    } else {
      await p.waitForSelector('#editor-form [data-cf="first"]');
      check(`${who}, format 1: Add a player: the form, as before`, await visible(p, '#editor-apply'));
    }
    await ctx.close();
  }
  if (FORMAT !== 'unknown') {
    const { ctx, p } = await dataSetOn({ width: 1280, height: 820 }, false, ME.open);
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub [data-oc-club]');
    await p.selectOption('#oc-nation', { label: 'Italy' });
    await p.selectOption('#oc-league', { label: 'Italian Serie B' });
    await p.click('#editor-ownclub [data-oc-club]:not([disabled])');
    await p.waitForSelector('#oc-next');
    check('open to everyone: the tab, no badge', !(await visible(p, '#editor-form .early-badge')));
    await ctx.close();
  }
  check('no page errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.close();
}
if (FORMAT === '1') {
  for (const f of ['2', 'unknown']) {
    console.log(`-- data in format ${f}`);
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, OWNCLUB_FORMAT: f } });
    ok &&= r.status === 0;
  }
}
const named = FORMAT === '1' ? '' : ` (format ${FORMAT})`;
console.log(ok ? `own club check${named}: all ok` : `own club check${named}: FAILED`);
process.exit(ok ? 0 : 1);
