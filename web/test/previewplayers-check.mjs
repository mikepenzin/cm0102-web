// The browser check of the preview for every signed-in player (web/deploy/README.md, "Preview"; cloud-deploy.sh
// --preview --players): the box of the signed out and signing in at it, the note once before the game and in Help, nothing
// of an admin's for a player, the admin with no note, shut again (--admins); the note in the ten languages on a phone.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/previewplayers-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';
import { zipEntries, zipRead } from '../zip.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `players-${name}.png`) }); } };
const ADMIN = 'admin@example.com', PLAYER = 'player@example.com';
const SUBS = { [ADMIN]: '7300001', [PLAYER]: '7300002' };
let audience = 'players';
const site = await startDemoSite({ preview: { admin: ADMIN, audience: () => audience } });
const { BASE, google } = site;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const browser = await chromium.launch();
// A browser of its own; email: signed in before the page opens (null: signed out).
async function visitor(email, { viewport = { width: 1280, height: 860 }, lang = 'en' } = {}) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: SHOTS ? 2 : 1 });
  await c.addInitScript((l) => { if (!localStorage.getItem('cm0102-lang')) localStorage.setItem('cm0102-lang', l); }, lang);
  const p = await c.newPage();
  p.on('pageerror', (e) => check(`no page error (${email ?? 'signed out'})`, false, e.message));
  if (email) await signIn(p, email); else await p.goto(BASE);
  return { c, p };
}
async function signIn(p, email) {
  google.user = { sub: SUBS[email], email, email_verified: true, name: email.split('@')[0] };
  await p.goto(`${BASE}/auth/google/start?mode=page`);
}
const STATE = () => (document.querySelector('[data-preview="testsite"]') ? 'note' : document.querySelector('[data-preview="gate"]') ? 'gate' : document.getElementById('go') || window.__fake ? 'game' : null);
const state = async (p) => (await p.waitForFunction(STATE, null, { timeout: 20000 })).jsonValue();
const overlay = async (p) => (await p.textContent('#overlay')).replace(/\s+/g, ' ').trim();
const NOTE = /some may not work yet\. ?Play a test career here, not your real one\. ?With Cloud Saves.*same ones as on the main site.*goes there too.*Without Cloud Saves, what you save here stays only in this browser, at this address: before the test ends, download the saves you want to keep, in Saved games\..*open Help and press Send to the developer/;

try {
  // ---- Signed out: the box, no game file. ----
  const out = await visitor(null), files = [];
  out.p.on('response', (r) => { if (/\/(game|engine)\//.test(new URL(r.url()).pathname) && r.ok()) files.push(r.url()); });
  await out.p.reload();
  check('signed out: the box, with Sign in and Back to the main site', await state(out.p) === 'gate' && await out.p.locator('#preview-signin').count() === 1 && await out.p.locator('#preview-main').count() === 1);
  check('its words: a test version, Sign in with a Google account to play', /This is a test version of the site Sign in with your Google account to play here\. You see changes here before everyone/.test(await overlay(out.p)), await overlay(out.p));
  check('signed out: no game file came', files.length === 0, files[0]);
  check('no search engine lists it', (await out.p.request.get(BASE)).headers()['x-robots-tag'] === 'noindex, nofollow');
  await shot(out.p, 'gate-out');
  // C329: a friend's invite, opened signed out: the sign-in leaves the page and comes back to the bare address.
  const friend = await visitor(null);
  await friend.p.goto(`${BASE}/?join=ABCD2345&via=open`);
  await state(friend.p);
  await signIn(friend.p, PLAYER);
  await state(friend.p);
  const lines = await friend.p.evaluate(() => JSON.parse(sessionStorage.getItem('cm0102-invite') ?? 'null'));
  check('C329: an invite opened signed out is still there after the sign-in', lines?.code === 'ABCD2345' && lines?.open === true && !/join=/.test(friend.p.url()), JSON.stringify(lines));
  await friend.c.close();

  // C327: the server's 503 (the store did not answer): the box says the server does not answer.
  const down = await visitor(null);
  await down.p.route('**/files.json', (r) => r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"the server could not tell your level: try again"}' }));
  await down.p.reload();
  await down.p.waitForFunction(() => /not answer|not built/.test(document.getElementById('overlay').textContent), null, { timeout: 20000 });
  check('C327: the store not answering: The server does not answer', /The server does not answer/.test(await overlay(down.p)) && !/engine/.test(await overlay(down.p)), await overlay(down.p));
  await down.c.close();

  // Signed in at the box (another tab, as the sign-in window does): the page starts again, with the note.
  const q = await out.c.newPage();
  await signIn(q, PLAYER);
  await q.goto(`${BASE}/privacy`);
  await q.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await out.p.waitForFunction(() => document.querySelector('[data-preview="testsite"]'), null, { timeout: 20000 });
  check('signed in at the box: the page starts again, with the note', true);

  // ---- An admin: the game, no note. ----
  const admin = await visitor(ADMIN);
  check('an admin: the game, with no note', await state(admin.p) === 'game' && await admin.p.locator('#help-testsite').evaluate((e) => e.hidden));

  // ---- A player: the note once, before the game; Help; nothing of an admin's. ----
  const { p } = await visitor(PLAYER);
  check('a player: the note before the game', await state(p) === 'note' && NOTE.test(await overlay(p)) && !await p.evaluate(() => Boolean(window.__fake)), await overlay(p));
  await shot(p, 'note');
  await p.reload();
  check('not read yet: it comes again', await state(p) === 'note');
  await p.click('#testsite-ok');
  await p.waitForFunction(() => document.getElementById('go') || window.__fake, null, { timeout: 20000 });
  check('Got it: the start goes on', await state(p) === 'game');
  await p.reload();
  check('the next visit: no note', await state(p) === 'game');
  await p.evaluate(() => document.getElementById('help').showModal());
  const help = p.locator('#help-testsite');
  check('Help keeps it, to read again', await help.isVisible() && NOTE.test((await help.textContent()).replace(/\s+/g, ' ')) && await p.locator('#help-report-open').isVisible());
  check('Help: no Replay the start and no Pretend the date', await p.locator('#help-replay').isHidden() && await p.locator('#help-pretend').isHidden());
  await shot(p, 'help');
  await p.evaluate(() => { document.getElementById('help').close(); document.getElementById('account-open').click(); });
  const dialog = await p.textContent('#account');
  check('Account: no Admin panel', await p.locator('#account').evaluate((d) => d.open) && /player@example/.test(dialog) && !/Admin panel/.test(dialog));
  await p.goto(`${BASE}/admin`);
  await p.waitForFunction(() => /not an admin/.test(document.body.textContent), null, { timeout: 10000 });
  check('the admin page is shut to the player', await p.locator('#people tr.person').count() === 0);

  // ---- The note in the ten languages, on a phone: whole in the window, its button in reach. ----
  for (const lang of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
    const v = await visitor(PLAYER, { viewport: { width: 375, height: 667 }, lang });
    await state(v.p);
    const said = await overlay(v.p);
    await v.p.locator('#testsite-ok').scrollIntoViewIfNeeded();
    const box = await v.p.locator('#testsite-ok').boundingBox(), wide = await v.p.evaluate(() => { const o = document.getElementById('overlay'); return o.scrollWidth - o.clientWidth; });
    check(`the note on a phone, ${lang}: its own words, no wider than the window, its button in it`, /same ones as/.test(said) === (lang === 'en') && wide <= 0
      && box && box.y >= 0 && box.y + box.height <= 667 && box.x + box.width <= 375, `${wide} ${JSON.stringify(box)}`);
    await shot(v.p, `phone-${lang}`);
    await v.c.close();
  }

  // ---- For admins only again: the player is out at the next load, the admin in. ----
  // C326: the saves of this browser, by the box itself; none to give, no button.
  audience = 'admins';
  await p.goto(`${BASE}/privacy`);                      // a page of the site with no game open: the user folder's storage, as the game leaves it
  await p.evaluate(() => new Promise((ok, bad) => {
    const r = indexedDB.open('/user', 21);
    r.onupgradeneeded = () => { const s = r.result.createObjectStore('FILE_DATA'); s.createIndex('timestamp', 'timestamp', { unique: false }); };
    r.onerror = () => bad(r.error);
    r.onsuccess = () => {
      const x = r.result.transaction(['FILE_DATA'], 'readwrite');
      x.objectStore('FILE_DATA').put({ timestamp: new Date(), mode: 0o100666, contents: new Uint8Array(1000).fill(7) }, '/user/Test career.sav');
      x.oncomplete = () => { r.result.close(); ok(); };
    };
  }));
  await p.goto(BASE);
  check('--admins again: the player\'s box at the next load', await state(p) === 'gate' && /for admins only/.test(await overlay(p)) && await p.locator('#preview-signin').count() === 0, await overlay(p));
  await p.locator('#preview-saves').waitFor({ timeout: 10000 }).catch(() => {});
  check('C326: the box of a player shut out offers the saves of this browser', await p.locator('#preview-saves').count() === 1 && /Saves made here are still in this browser\./.test(await overlay(p)), await overlay(p));
  await shot(p, 'gate-saves');
  const [got] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click('#preview-saves')]);
  const zip = new Uint8Array(readFileSync(await got.path())), saved = zipEntries(zip).find((e) => e.name === 'Test career.sav'), bytes = saved && await zipRead(zip, saved);
  check('C326: the zip holds the save, whole', bytes?.length === 1000 && bytes.every((b) => b === 7), zipEntries(zip).map((e) => e.name).join(', '));
  const none = await visitor(null);
  await state(none.p);
  await none.p.waitForTimeout(1500);
  check('C326: a browser with no saves: no button', await none.p.locator('#preview-saves').count() === 0);
  await admin.p.reload();
  check('--admins again: the admin plays on', await state(admin.p) === 'game');
} catch (err) {
  check('the check ran to its end', false, err.stack);
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'preview players check: all ok' : 'preview players check: FAILED');
process.exit(ok ? 0 : 1);
