// The browser check of a preview tester (web/deploy/README.md, "Preview"): a server that is the preview, for admins only.
// An admin, a tester and a stranger, each signed in by the server's own sign-in: the box of whoever is not let in, the
// admin page's buttons, the tester's note once before the game and in Help, nothing of an admin's for the tester, taken
// back; the note in the ten languages on a phone.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/previewtester-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `tester-${name}.png`) }); } };
const ADMIN = 'admin@example.com', TESTER = 'tester@example.com', STRANGER = 'stranger@example.com';
const SUBS = { [ADMIN]: '7300001', [TESTER]: '7300002', [STRANGER]: '7300003' };
const site = await startDemoSite({ preview: ADMIN });
const { BASE, google } = site;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const browser = await chromium.launch();
// A browser of its own; email: signed in before the page opens (null: signed out).
async function visitor(email, { viewport = { width: 1280, height: 860 }, lang = 'en' } = {}) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await c.addInitScript((l) => { if (!localStorage.getItem('cm0102-lang')) localStorage.setItem('cm0102-lang', l); }, lang);
  const p = await c.newPage(), asked = [];
  p.on('pageerror', (e) => check(`no page error (${email ?? 'signed out'})`, false, e.message));
  p.on('dialog', (d) => { asked.push(d.message()); d.accept().catch(() => {}); });
  if (email) await signIn(p, email); else await p.goto(BASE);
  return { c, p, asked };
}
async function signIn(p, email) {
  google.user = { sub: SUBS[email], email, email_verified: true, name: email.split('@')[0] };
  await p.goto(`${BASE}/auth/google/start?mode=page`);
}
const STATE = () => (document.querySelector('[data-preview="tester"]') ? 'note' : document.querySelector('[data-preview="gate"]') ? 'gate' : document.getElementById('go') || window.__fake ? 'game' : null);
const state = async (p) => (await p.waitForFunction(STATE, null, { timeout: 20000 })).jsonValue();
const overlay = async (p) => (await p.textContent('#overlay')).replace(/\s+/g, ' ').trim();
const NOTE = /same ones as on the main site.*goes there too.*play a test career, not your real one.*Without Cloud Saves.*open Help and press Send to the developer/;

try {
  // ---- Signed out, and a stranger: the box, in words that are true for them. ----
  const out = await visitor(null);
  check('signed out: the box', await state(out.p) === 'gate', await overlay(out.p));
  check('signed out: only for the people who test it, with Sign in', /only for the people who test it/.test(await overlay(out.p)) && /Sign in with the Google account you test with/.test(await overlay(out.p))
    && await out.p.locator('#preview-signin').count() === 1);
  await shot(out.p, 'gate-out');
  const stranger = await visitor(STRANGER);
  check('a stranger: the box, not one of the testers, the way back, no Sign in, no game', await state(stranger.p) === 'gate' && /not one of the testers/.test(await overlay(stranger.p))
    && await stranger.p.locator('#preview-main').count() === 1 && await stranger.p.locator('#preview-signin').count() === 0, await overlay(stranger.p));
  await shot(stranger.p, 'gate-stranger');
  const tester = await visitor(TESTER);
  check('the tester, not let in yet: the same box', await state(tester.p) === 'gate' && /not one of the testers/.test(await overlay(tester.p)));

  // ---- The admin: the game with no note; the admin page's button. ----
  const admin = await visitor(ADMIN);
  check('an admin: the game, with no note', await state(admin.p) === 'game');
  check('an admin: no test version part in Help', await admin.p.locator('#help-tester').evaluate((e) => e.hidden));
  await admin.p.goto(`${BASE}/admin#people`);
  const row = (email) => admin.p.locator('#people tr.person', { hasText: email });
  await row(TESTER).waitFor();
  const button = row(TESTER).locator('[data-tester]');
  check('the admin page: Let in as a preview tester, at the player\'s account', await button.textContent() === 'Let in as a preview tester');
  check('the admin page: none at the admin\'s own account', await row(ADMIN).locator('[data-tester]').count() === 0);
  await shot(admin.p, 'admin-before');
  await button.click();
  await admin.p.waitForFunction(() => /Preview tester ·/.test(document.getElementById('people').textContent));
  check('the question names what it does', /Let tester@example\.com in as a preview tester\?.*no admin rights and no level.*cloud saves there are the ones of the main site/.test(admin.asked[0] ?? ''), admin.asked[0]);
  await admin.p.reload();
  await row(TESTER).waitFor();
  check('the admin page, loaded again: the account says Preview tester, with Take the preview access back', /Preview tester ·/.test(await row(TESTER).textContent())
    && await button.textContent() === 'Take the preview access back' && !/Preview tester ·/.test(await row(STRANGER).textContent()));
  await shot(admin.p, 'admin-after');

  // ---- The tester: the note once, before the game; Help; nothing of an admin's. ----
  const p = tester.p;
  await p.reload();
  check('the tester, let in: the note before the game', await state(p) === 'note' && NOTE.test(await overlay(p)) && !await p.evaluate(() => Boolean(window.__fake)), await overlay(p));
  await shot(p, 'note');
  await p.reload();
  check('not read yet: it comes again', await state(p) === 'note');
  await p.click('#tester-ok');
  await p.waitForFunction(() => document.getElementById('go') || window.__fake, null, { timeout: 20000 });
  check('Got it: the start goes on', await state(p) === 'game');
  await p.reload();
  check('the next visit: no note', await state(p) === 'game');
  await p.evaluate(() => document.getElementById('help').showModal());
  const help = p.locator('#help-tester');
  check('Help keeps it, to read again', await help.isVisible() && NOTE.test((await help.textContent()).replace(/\s+/g, ' ')) && await p.locator('#help-report-open').isVisible());
  check('Help: no Replay the start and no Pretend the date', await p.locator('#help-replay').isHidden() && await p.locator('#help-pretend').isHidden());
  await shot(p, 'help');
  await p.evaluate(() => { document.getElementById('help').close(); document.getElementById('account-open').click(); });
  check('Account: no Admin panel', await p.locator('#account').evaluate((d) => d.open) && /tester@example/.test(await p.textContent('#account')) && !/Admin panel/.test(await p.textContent('#account')));
  await p.goto(`${BASE}/admin`);
  await p.waitForFunction(() => /not an admin/.test(document.body.textContent), null, { timeout: 10000 });
  check('the admin page is shut to the tester', await p.locator('#people tr.person').count() === 0);
  await stranger.p.reload();
  check('the stranger stays out', await state(stranger.p) === 'gate');

  // ---- Signed in at the box: the server says who gets in, and the box's words follow the account. ----
  const join_ = async (email) => { const q = await out.c.newPage(); await signIn(q, email); await q.close(); };
  await join_(STRANGER);
  const tell = await out.c.newPage();
  await tell.goto(`${BASE}/privacy`);
  await tell.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await out.p.waitForFunction(() => /not one of the testers/.test(document.getElementById('overlay').textContent), null, { timeout: 10000 });
  check('signed in at the box as a stranger: the box says so, and stays', await state(out.p) === 'gate' && await out.p.locator('#preview-signin').count() === 0);
  await join_(TESTER);
  await tell.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await out.p.waitForFunction(() => document.querySelector('[data-preview="tester"]'), null, { timeout: 20000 });
  check('signed in at the box as the tester: the page starts again, with the note', true);

  // ---- The note in the ten languages, on a phone: whole in the window, its button in reach. ----
  for (const lang of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
    const v = await visitor(TESTER, { viewport: { width: 375, height: 667 }, lang });
    await state(v.p);
    const said = await overlay(v.p);
    await v.p.locator('#tester-ok').scrollIntoViewIfNeeded();
    const box = await v.p.locator('#tester-ok').boundingBox(), wide = await v.p.evaluate(() => { const o = document.getElementById('overlay'); return o.scrollWidth - o.clientWidth; });
    check(`the note on a phone, ${lang}: its own words, no wider than the window, its button in it`, /same ones as/.test(said) === (lang === 'en') && wide <= 0
      && box && box.y >= 0 && box.y + box.height <= 667 && box.x + box.width <= 375, `${wide} ${JSON.stringify(box)}`);
    await shot(v.p, `phone-${lang}`);
    await v.c.close();
  }

  // ---- Taken back: out at the next load. ----
  await button.click();
  await admin.p.waitForFunction(() => !/Preview tester ·/.test(document.getElementById('people').textContent));
  check('Take the preview access back asks first', /Take the preview access of tester@example\.com back\?.*account and saves stay/.test(admin.asked[1] ?? ''), admin.asked[1]);
  await p.goto(BASE);
  check('taken back: the box at the next load', await state(p) === 'gate' && /not one of the testers/.test(await overlay(p)));
} catch (err) {
  check('the check ran to its end', false, err.stack);
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'preview tester check: all ok' : 'preview tester check: FAILED');
process.exit(ok ? 0 : 1);
