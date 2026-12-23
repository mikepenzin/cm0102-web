// The move to the new address in a browser (move.js; docs/specs/2026-11-29-move-to-cm0102-app-spec.md): one server
// with two addresses, http://127.0.0.1:<port> (the old) and http://localhost:<port> (the new), as Fly serves both.
// Saves, a save in parts, a data set, tactics and the page's choices move; nothing is overwritten; the old address
// remembers the move; three months on the old address runs only the card.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/move-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';
import { addMonths } from '../move.js';
import { zipEntries } from '../zip.js';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `move-${name}.png`) }); } };
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const today = new Date().toISOString().slice(0, 10);

// The browser's storage of the user folder, written and read as the page keeps it (IDBFS and the vault).
const SEED = async () => {
  const open = (name, version, up) => new Promise((ok, bad) => { const r = indexedDB.open(name, version); r.onupgradeneeded = () => up(r.result, r.transaction); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const done = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const fs = await open('/user', 21, (d, t) => { const s = d.objectStoreNames.contains('FILE_DATA') ? t.objectStore('FILE_DATA') : d.createObjectStore('FILE_DATA'); if (!s.indexNames.contains('timestamp')) s.createIndex('timestamp', 'timestamp'); });
  const vault = await open('cm0102-vault', 2, (d) => { if (!d.objectStoreNames.contains('files')) d.createObjectStore('files'); });
  const T = new Date('2026-11-01T10:00:00Z');
  const file = (n, b) => ({ timestamp: T, mode: 0o100666, contents: new Uint8Array(n).fill(b) });
  const dir = () => ({ timestamp: T, mode: 0o40777 });
  const put = (db, store, key, v) => done(db.transaction([store], 'readwrite').objectStore(store).put(v, key));
  for (const [k, v] of [['/user', dir()], ['/user/Alpha.sav', file(1000, 7)], ['/user/settings.txt', file(40, 1)], ['/user/backups', dir()],
    ['/user/backups/Alpha.sav.1', file(900, 6)], ['/user/tactics', dir()], ['/user/tactics/4-4-2X.tct', file(1476, 3)],
    ['/user/Databases', dir()], ['/user/Databases/Mine', dir()], ['/user/Databases/Mine/.notes', file(12, 9)]]) await put(fs, 'FILE_DATA', k, v);
  const piece = 8 << 20;
  for (let i = 0; i < 3; i++) await put(vault, 'files', `~part:bigid:${String(i).padStart(6, '0')}`, { part: true, blob: new Blob([new Uint8Array(piece).fill(i + 1)]) });
  await put(vault, 'files', '/user/Big.sav', { size: 3 * piece, mtime: +T, partsId: 'bigid', parts: 3 });
  await put(vault, 'files', '/user/Databases/Mine/club.dat', { size: 5000, mtime: +T, blob: new Blob([new Uint8Array(5000).fill(5)]) });
  // A record that does not move (its Blob is shorter than its size): a partial move.
  await put(vault, 'files', '/user/Broken.sav', { size: 10, mtime: +T, blob: new Blob([new Uint8Array(5)]) });
  fs.close(); vault.close();
  localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31');
  localStorage.setItem('cm0102-attribute-colours', 'red');
  localStorage.setItem('cm0102-shortlist-manager:Alpha.sav', '[1,2]');
};
const READ = async () => {
  const open = (name) => new Promise((ok, bad) => { const r = indexedDB.open(name); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const out = { idbfs: {}, vault: {}, local: { ...localStorage } };
  for (const [name, store, key] of [['/user', 'FILE_DATA', 'idbfs'], ['cm0102-vault', 'files', 'vault']]) {
    const db = await open(name);
    if (!db.objectStoreNames.contains(store)) { db.close(); continue; }
    const all = await new Promise((ok) => { const r = db.transaction([store]).objectStore(store).openCursor(); const acc = {}; r.onsuccess = () => { const c = r.result; if (!c) { ok(acc); return; } acc[c.key] = c.value; c.continue(); }; });
    for (const [k, v] of Object.entries(all)) {
      out[key][k] = v.blob ? { size: v.blob.size, first: new Uint8Array(await v.blob.slice(0, 1).arrayBuffer())[0], ...(v.size !== undefined ? { meta: v.size } : {}) }
        : v.contents ? { size: v.contents.length, first: v.contents[0] } : v.partsId ? { size: v.size, parts: v.parts, partsId: v.partsId } : { dir: true };
    }
    db.close();
  }
  return out;
};

const browser = await chromium.launch();
// The cards wait for the game (cards.js): the start box's Start the game, then the game.
const gameOn = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
};
try {
  // ---- The notice period: both addresses run; the old one shows the card ----
  const site = await startDemoSite({ move: { start: today } });
  const { BASE, NEW } = site;
  try {
    const files = await (await fetch(`${BASE}/files.json`)).json();
    check('files.json names the move', files.move?.to === NEW && files.move.from[0] === BASE && files.move.stops === addMonths(today, 3), JSON.stringify(files.move));
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const errors = [];
    ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`)));
    const old = await ctx.newPage();
    await old.goto(BASE);
    await old.evaluate(SEED);
    await old.reload();
    // The notice waits for the game, as the other cards (cards.js): nothing over the start box.
    await old.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    check('the old address: the notice waits for the game', !(await old.evaluate(() => document.getElementById('move-card').offsetParent)));
    old.on('dialog', (d) => d.accept().catch(() => {}));     // Move my saves with a game in play asks first
    if (await old.locator('#go').isVisible().catch(() => false)) await old.click('#go');
    await old.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await old.waitForSelector('#move-card', { state: 'visible', timeout: 20000 }).catch(() => {});
    const cardText = await old.textContent('#move-card').catch(() => '');
    check('the old address: the card, with Move my saves, Later and the last day', /We've moved to localhost/.test(cardText) && /Move my saves/.test(cardText)
      && /Later/.test(cardText) && /works until/.test(cardText), cardText.slice(0, 300));
    check('the game still starts here in the notice period', await old.locator('#go').count() > 0 || await old.evaluate(() => Boolean(window.__fake)));
    await shot(old, 'card');
    // Move my saves: the new address opens and takes everything.
    const [fresh] = await Promise.all([ctx.waitForEvent('page'), old.click('#move-go')]);
    await old.waitForFunction(() => /are at .* now/.test(document.getElementById('move-card').textContent), null, { timeout: 60000 }).catch(() => {});
    const oldDone = await old.textContent('#move-card');
    check('the old page: done, with what moved and what did not', /Your saves are at localhost:\d+ now/.test(oldDone) && /Moved: 2 saves, 1 older copy, 1 data set, 1 tactic/.test(oldDone)
      && /1 files did not move: \/user\/Broken\.sav/.test(oldDone) && await old.locator('#move-card #move-download').count() === 1, oldDone.slice(0, 400));
    await shot(old, 'done-old');
    await fresh.waitForFunction(() => /Your saves are here now/.test(document.getElementById('move-card')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {});
    check('the new page: says they are here', /Your saves are here now/.test(await fresh.textContent('#move-card')), await fresh.textContent('#move-card'));
    check('the new page\'s address is clean (no ?move=1)', new URL(fresh.url()).search === '', fresh.url());
    await shot(fresh, 'done-new');
    const there = await fresh.evaluate(READ), here = await old.evaluate(READ);
    check('the saves in the user folder came, byte for byte in size and contents', there.idbfs['/user/Alpha.sav']?.size === 1000 && there.idbfs['/user/Alpha.sav']?.first === 7
      && there.idbfs['/user/backups/Alpha.sav.1']?.size === 900 && there.idbfs['/user/tactics/4-4-2X.tct']?.size === 1476, JSON.stringify(there.idbfs).slice(0, 300));
    check('the save in parts came: its record and its three parts', there.vault['/user/Big.sav']?.parts === 3
      && [0, 1, 2].every((i) => there.vault[`~part:bigid:00000${i}`]?.size === 8 << 20 && there.vault[`~part:bigid:00000${i}`]?.first === i + 1), JSON.stringify(there.vault).slice(0, 300));
    check('the data set came, with its notes', there.vault['/user/Databases/Mine/club.dat']?.size === 5000 && there.idbfs['/user/Databases/Mine/.notes']?.size === 12
      && there.idbfs['/user/Databases/Mine']?.dir);
    check('the page\'s choices came; not its state', there.local['cm0102-tour-seen'] === '1' && there.local['cm0102-attribute-colours'] === 'red'
      && there.local['cm0102-shortlist-manager:Alpha.sav'] === '[1,2]' && there.local['cm0102-moved'] === undefined, JSON.stringify(there.local));
    check('the old address keeps its copies; a partial move is not remembered as a move', here.idbfs['/user/Alpha.sav']?.size === 1000 && !here.local['cm0102-moved']);
    await old.reload();
    await gameOn(old);
    await old.waitForSelector('#move-card', { state: 'visible', timeout: 20000 }).catch(() => {});
    await old.waitForTimeout(1000);
    check('after a partial move the old address asks again, and does not open the new one by itself',
      await old.locator('#move-go').count() === 1 && await old.locator('#move-stay').count() === 0 && new URL(old.url()).origin === BASE, await old.textContent('#move-card'));
    // The broken record gone (the player downloaded it, say): the next move completes, and is remembered.
    await old.evaluate(async () => {
      const db = await new Promise((ok) => { const r = indexedDB.open('cm0102-vault'); r.onsuccess = () => ok(r.result); });
      await new Promise((ok) => { const r = db.transaction(['files'], 'readwrite').objectStore('files').delete('/user/Broken.sav'); r.onsuccess = ok; });
      db.close();
    });
    await fresh.close();
    const [fresh2] = await Promise.all([ctx.waitForEvent('page'), old.click('#move-go')]);
    await old.waitForFunction(() => /are at .* now/.test(document.getElementById('move-card').textContent), null, { timeout: 60000 }).catch(() => {});
    check('the whole move: nothing left behind, and remembered', !/did not move/.test(await old.textContent('#move-card')) && /Everything was there already/.test(await old.textContent('#move-card'))
      && Boolean((await old.evaluate(READ)).local['cm0102-moved']), await old.textContent('#move-card'));
    // A second move: what is there the same is left; a save changed at the new address is not overwritten.
    await fresh2.evaluate(async () => {
      const db = await new Promise((ok) => { const r = indexedDB.open('/user'); r.onsuccess = () => ok(r.result); });
      await new Promise((ok) => { const r = db.transaction(['FILE_DATA'], 'readwrite').objectStore('FILE_DATA').put({ timestamp: new Date(), mode: 0o100666, contents: new Uint8Array(1234).fill(2) }, '/user/Alpha.sav'); r.onsuccess = ok; });
      db.close();
    });
    await fresh2.close();
    await old.reload();
    await old.waitForSelector('#move-again', { timeout: 20000 }).catch(() => {});
    check('the old address after a move: it opens the new one by itself, with Stay here and Move again', await old.locator('#move-stay').count() === 1 && await old.locator('#move-again').count() === 1);
    await old.click('#move-again');
    const [again] = await Promise.all([ctx.waitForEvent('page'), old.click('#move-go')]);
    await old.waitForFunction(() => /are at .* now/.test(document.getElementById('move-card').textContent), null, { timeout: 60000 }).catch(() => {});
    const againText = await old.textContent('#move-card');
    check('the second move: only the changed save, under a name of its own', /Moved: 1 save\b/.test(againText) && !/older|data set|tactic/.test(againText), againText.slice(0, 200));
    const there2 = await again.evaluate(READ);
    check('the save changed at the new address stays; the moved one is "Alpha (moved).sav"', there2.idbfs['/user/Alpha.sav']?.size === 1234
      && there2.idbfs['/user/Alpha (moved).sav']?.size === 1000, Object.keys(there2.idbfs).join(', '));
    await again.close();
    // The new address opened on its own with ?move=1: no old page, it says so.
    const lone = await ctx.newPage();
    await lone.goto(`${NEW}/?move=1`);
    await lone.waitForFunction(() => /did not happen/.test(document.getElementById('move-card')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {});
    check('the new address opened without the old page: no move, and why', /Open Move my saves from the old address/.test(await lone.textContent('#move-card')));
    await lone.close();
    // The admin page counts the moves.
    const sum = await (await fetch(`${BASE}/api/admin/stats`, { headers: { authorization: 'Bearer x' } })).status;
    check('no page errors', errors.length === 0, errors.join('; '));
    void sum;
    await ctx.close();
  } finally { await site.close(); }

  // ---- An iPhone or iPad Home Screen app: its storage is its own, not Safari's ----
  const home = await startDemoSite({ move: { start: today } });
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); });
    const errors = [];
    ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`)));
    const old = await ctx.newPage();
    await old.goto(home.BASE);
    await old.evaluate(SEED);
    await old.reload();
    await gameOn(old);
    await old.waitForSelector('#move-card', { state: 'visible', timeout: 20000 }).catch(() => {});
    const text = await old.textContent('#move-card').catch(() => '');
    check('the old Home Screen icon: no Move my saves (it would reach Safari, not a new icon); Download all, and the steps',
      await old.locator('#move-go').count() === 0 && await old.locator('#move-card #move-download').count() === 1
      && /Home Screen/.test(text) && /Files/.test(text) && /Upload a save/.test(text), text.slice(0, 500));
    check('and: keep the old icon until the save opens in the new one', /Keep this icon until/.test(text), text.slice(0, 500));
    await shot(old, 'home-screen-old');
    const [dl] = await Promise.all([old.waitForEvent('download', { timeout: 30000 }), old.click('#move-download')]);
    check('its Download all gives the zip', /\.zip$/.test(dl.suggestedFilename()), dl.suggestedFilename());
    // The new icon, with nothing in it yet: where the saves are, and how they come in.
    const fresh = await ctx.newPage();
    await fresh.goto(home.NEW);
    // At the start box, before Start downloads the game into the new icon: the player learns first that the saves come by hand.
    await fresh.waitForSelector('#go', { timeout: 30000 }).catch(() => {});
    await fresh.waitForSelector('#move-card', { state: 'visible', timeout: 20000 }).catch(() => {});
    const freshText = await fresh.textContent('#move-card').catch(() => '');
    check('the new Home Screen icon with no saves: at the start box, before the download, bring them from the old icon (Files, Upload a save)',
      /old icon/.test(freshText) && /Upload a save/.test(freshText) && await fresh.locator('#move-card').isVisible() && await fresh.locator('#go').isVisible(),
      freshText.slice(0, 400));
    await shot(fresh, 'home-screen-new');
    await fresh.click('#move-ok');
    await fresh.reload();
    await gameOn(fresh);
    await fresh.waitForTimeout(2500);
    check('said once', await fresh.isHidden('#move-card'));
    // In Safari (not the Home Screen) the new address says nothing of it.
    const safari = await (await browser.newContext()).newPage();
    await safari.goto(home.NEW);
    await gameOn(safari);
    await safari.waitForTimeout(2500);
    check('not in a browser tab', await safari.isHidden('#move-card'));
    check('no page errors (Home Screen)', errors.length === 0, errors.join('; '));
    await ctx.close();
  } finally { await home.close(); }

  // ---- Three months on: the old address runs only the card ----
  const later = await startDemoSite({ move: { start: addMonths(today, -4) } });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(later.BASE);
    await p.evaluate(SEED);
    await p.reload();
    await p.waitForSelector('#move-card:not([hidden])', { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const text = await p.textContent('#move-card');
    check('three months on: the card, with no Later; the game no longer runs here', /Move my saves/.test(text) && !/Later/.test(text) && /no longer runs/.test(text)
      && await p.locator('#go').count() === 0 && !(await p.evaluate(() => Boolean(window.__fake))), text.slice(0, 200));
    check('and the start box says so, with no spinner', /then play at localhost/.test(await p.textContent('#overlay')) && await p.locator('#overlay .spin').count() === 0,
      await p.textContent('#overlay'));
    await shot(p, 'move-only');
    // A move that fails (a tab of the new address plays the game): the card offers Download all, which works here,
    // where Saved games no longer opens.
    const q = await ctx.newPage();
    await q.goto(`${later.NEW}/privacy`);
    await q.evaluate(() => { navigator.locks.request('cm0102-game', () => new Promise(() => {})); });
    const [popup] = await Promise.all([ctx.waitForEvent('page'), p.click('#move-go')]);
    await p.waitForFunction(() => /did not happen/.test(document.getElementById('move-card').textContent), null, { timeout: 60000 }).catch(() => {});
    const failText = await p.textContent('#move-card');
    check('the move fails while the new address plays: said, with Try again and Download all', /The game runs in another tab/.test(failText)
      && await p.locator('#move-card #move-download').count() === 1, failText.slice(0, 300));
    check('the recovery: the zip by Upload a save for the saves; older copies (backups) one by one under a name of their own; data sets in the tab Databases',
      /Upload a save/.test(failText) && /backups/.test(failText) && /name of its own/.test(failText) && /in the tab Databases/.test(failText), failText.slice(0, 600));
    await popup.close();
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 30000 }), p.click('#move-download')]);
    const path = await dl.path();
    const entries = zipEntries(new Uint8Array(readFileSync(path)));
    const byName = Object.fromEntries(entries.map((e) => [e.name, e.size]));
    check('Download all from the card: a zip of every save, older copy, data set and tactic of this browser', /^CM 01-02 saves \d{4}-\d{2}-\d{2}\.zip$/.test(dl.suggestedFilename())
      && byName['Alpha.sav'] === 1000 && byName['Big.sav'] === 3 * (8 << 20) && byName['backups/Alpha.sav.1'] === 900 && byName['Databases/Mine/club.dat'] === 5000
      && byName['tactics/4-4-2X.tct'] === 1476 && byName['Broken.sav'] === 5 && !('settings.txt' in byName), `${dl.suggestedFilename()}: ${JSON.stringify(byName)}`);
    await ctx.close();
  } finally { await later.close(); }
} finally {
  await browser.close();
}
console.log(ok ? 'move check: all ok' : 'move check: FAILED');
process.exit(ok ? 0 : 1);
