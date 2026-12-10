// The browser check of levels and early access (web/README.md, "Levels and early access"). The admin page: an
// account's level in People (paid, a gift, both), Give Club Legend and Take back, the level chips, the Members tab's
// level and an unknown level, the Early access tab (a feature and an early database, Open now), the library form's day.
// The game page: an early database locked for a free player and open for a Club Legend, with the badge, unlocked
// without a reload when the player becomes one, and the account dialog's level.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/early-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';
import { coffeeEvent, signCoffee } from './fakes.mjs';
import { addDays, todayUTC } from '../early.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `early-${name}.png`), fullPage: true }); } };

const TOKEN = 'an-admin-token-of-16-chars-x';
const site = await startDemoSite({ adminToken: TOKEN, features: [{ key: 'demo-feature', name: 'Demo feature' }] });
const { BASE, google } = site;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const auth = { authorization: `Bearer ${TOKEN}` };
const hook = async (e) => { const raw = JSON.stringify(e); return (await fetch(`${BASE}/api/coffee/webhook`, { method: 'POST', body: raw, headers: { 'x-signature-sha256': signCoffee(raw, 'video') } })).status; };

// An account: signed in through the stand-in of Google, then a visit counted, so People lists it. The session cookie.
async function account(sub, email) {
  google.user = { sub, email, email_verified: true, name: email.split('@')[0] };
  const start = await fetch(`${BASE}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  const anon = `${sub.padStart(8, '0').slice(-8)}-2222-4333-8444-555555555555`;
  await fetch(`${BASE}/api/stats/beat`, { method: 'POST', body: JSON.stringify({ anon, session: 's', seconds: 60 }), headers: { 'content-type': 'application/json', 'x-cm': '1', cookie } });
  return cookie;
}

const t = Math.floor(Date.now() / 1000);
await hook(coffeeEvent('membership.started', { email: 'squad@example.com', id: 801, created: t }));
await hook(coffeeEvent('membership.started', { email: 'gold@example.com', id: 802, level: 'Gold', levelId: 9, created: t }));
const squadCookie = await account('7100001', 'squad@example.com');
const freeCookie = await account('7100002', 'free@example.com');
// An account that said No to the statistics: signed in, no visit counted. People still lists it, from its account
// record (a player, 26 November 2026: the admin could not find him to give him a level).
async function quietAccount(sub, email) {
  google.user = { sub, email, email_verified: true, name: email.split('@')[0] };
  const start = await fetch(`${BASE}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
}
await quietAccount('7100009', 'quiet@example.com');
// A database early for three days (the demo library's newest), as the admin page would set it.
const lib = await (await fetch(`${BASE}/api/admin/library`, { headers: auth })).json();
const early = lib.entries[0], DAY = addDays(todayUTC(), 3);
await fetch(`${BASE}/api/admin/library/${early.id}`, { method: 'PATCH', body: JSON.stringify({ early: DAY }), headers: { ...auth, 'content-type': 'application/json' } });

const browser = await chromium.launch();
try {
  // ---- The admin page left open: no work while its tab is hidden (Chrome flagged it as a tab slowing the browser) ----
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
    const p = await c.newPage();
    await p.clock.install();
    let asked = 0;
    p.on('request', (r) => { if (r.url().includes('/api/admin/stats')) asked++; });
    await p.goto(`${BASE}/admin#people`);
    await p.waitForSelector('#people tr.person');
    const first = asked;
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.clock.runFor(5 * 60e3);
    const whileHidden = asked - first;
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    check('the admin page asks the server nothing while its tab is hidden, and refreshes when it shows again', whileHidden === 0 && asked - first === 1,
      `hidden ${whileHidden}, after ${asked - first}`);
    await c.close();
  }
  // ---- The admin page ----
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
  const a = await ctx.newPage();
  a.on('pageerror', (e) => check('no page error on the admin page', false, e.message));
  a.on('dialog', (d) => d.accept());
  await a.goto(`${BASE}/admin#people`);
  await a.waitForSelector('#people tr.person');
  const rowOf = (email) => a.locator('#people tr.person', { hasText: email });
  const planText = async (email) => (await rowOf(email).locator('.plan').textContent()).replace(/\s+/g, ' ').trim();
  check('People: a paid Squad Player', /Squad Player · paid/.test(await planText('squad@example.com')), await planText('squad@example.com'));
  check('People: a free account', /^Free/.test(await planText('free@example.com')), await planText('free@example.com'));
  await rowOf('squad@example.com').locator('[data-give-level="legend"]').click();
  await a.waitForFunction(() => /Club Legend · gift/.test(document.getElementById('people').textContent));
  const both = await planText('squad@example.com');
  check('Give Club Legend: the gift and the paid level both show', /Club Legend · gift/.test(both) && /Squad Player · paid/.test(both), both);
  const chip = (await a.locator('#kinds [data-kind="legend"]').textContent()).replace(/\s+/g, ' ');
  check('the Club Legend chip counts it', /Club Legend\s*1/.test(chip), chip);
  await shot(a, 'people');
  await rowOf('squad@example.com').locator('[data-take-back]').click();
  await a.waitForFunction(() => !/Club Legend · gift/.test(document.getElementById('people').textContent));
  check('Take back: the paid level stays', /^Squad Player · paid/.test(await planText('squad@example.com')), await planText('squad@example.com'));
  // Members: each membership's level, an unknown one flagged.
  await a.goto(`${BASE}/admin#members`);
  await a.waitForSelector('#view-members table');
  const members = (await a.textContent('#view-members')).replace(/\s+/g, ' ');
  check('Members: the level a membership counts as', /squad@example\.com.*Squad Player/.test(members), members.slice(0, 300));
  check('Members: an unknown level is flagged', /not in CM_LEVELS/.test(members));
  // Members: the account of a membership's own email, and a link to an account of another email (a supporter who pays
  // Buy Me a Coffee with another address than their Google sign-in), which gives that account the level; Unlink.
  check('Members: the account whose email is the membership\'s', /squad@example\.com.*g:7100001/.test(members), members.slice(0, 400));
  await hook(coffeeEvent('membership.started', { email: 'other-address@example.com', id: 803, level: 'Club Legend', levelId: 803, created: t }));
  await a.reload();
  await a.waitForSelector('#view-members table');
  const linkRow = a.locator('#view-members tr', { hasText: 'other-address@example.com' });
  await linkRow.locator('[data-link-id]').fill('g:7100002');
  await linkRow.locator('[data-link]').click();
  await a.waitForFunction(() => /g:7100002\s*Unlink/.test(document.getElementById('view-members').textContent));
  const levelOf = async () => (await (await fetch(`${BASE}/api/me`, { headers: { cookie: freeCookie } })).json()).user.level;
  check('Link: the account of another email has the membership\'s level', await levelOf() === 'legend', await levelOf());
  await shot(a, 'members-linked');
  await linkRow.locator('[data-unlink]').click();
  await a.waitForFunction(() => !/g:7100002\s*Unlink/.test(document.getElementById('view-members').textContent));
  check('Unlink: the level goes', await levelOf() === 'free', await levelOf());
  // Early access: the feature and the early database; Open now.
  await a.goto(`${BASE}/admin#early`);
  await a.waitForSelector('#view-early [data-early-row]');
  const early1 = `${(await a.textContent('#view-early')).replace(/\s+/g, ' ')} ${(await a.locator('#view-early input').evaluateAll((xs) => xs.map((x) => x.value))).join(' ')}`;
  check('Early access: the feature with its 14 days', early1.includes('Demo feature') && early1.includes(addDays(todayUTC(), 14)), early1.slice(0, 300));
  check('Early access: the early database with its day', early1.includes(early.name) && early1.includes(DAY));
  await shot(a, 'tab');
  await a.locator(`[data-early-row="db:${early.id}"] [data-open-now]`).click();
  await a.waitForFunction((id) => document.querySelector(`[data-early-row="db:${id}"]`)?.closest('[data-open-list]'), early.id);
  check('Open now: the database moves to the open list', true);
  await fetch(`${BASE}/api/admin/library/${early.id}`, { method: 'PATCH', body: JSON.stringify({ early: DAY }), headers: { ...auth, 'content-type': 'application/json' } });
  // The library form: a new database is early for 14 days unless the field is cleared.
  await a.goto(`${BASE}/admin#library`);
  await a.waitForSelector('#lib-early');
  check('the library form: 14 days by default', await a.inputValue('#lib-early') === addDays(todayUTC(), 14), await a.inputValue('#lib-early'));
  // Overview: the members card split by level.
  await a.goto(`${BASE}/admin#overview`);
  await a.waitForSelector('#view-overview .cards');
  const cards = (await a.textContent('#view-overview .cards')).replace(/\s+/g, ' ');
  check('Overview: the members card by level', /1 Squad Player/.test(cards), cards.slice(0, 400));
  // Error reports: the developer's answer to a report (web/README.md, "Answers to reports"). A report with no id can't
  // be answered.
  {
    const ANON = '11111111-2222-4333-8444-0000000000aa';
    const send = (body) => fetch(`${BASE}/api/report/send`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify(body) });
    const sent = await send({ anon: ANON, note: 'The game stopped at the start', log: ['x'] });
    check('Errors: a report sent', sent.ok, `${sent.status} ${await sent.text()}`);
    await send({ note: 'No id here', log: ['y'] });
    await a.goto(`${BASE}/admin#errors`);
    await a.reload();                                     // the same page: its data again, with the two reports
    await a.waitForSelector('#reports tr.rep');
    const row = (text) => a.locator('#reports tr.rep', { hasText: text });
    check('Errors: a report with no player id can\'t be answered', await row('No id here').locator('[data-answer]').isDisabled());
    await row('The game stopped at the start').locator('[data-answer]').click();
    const box = a.locator('#reports tr.answer-box');
    const boxText = (await box.textContent()).replace(/\s+/g, ' ');
    check('Errors: the answer box says no personal data, and who sees it', /No personal data/.test(boxText) && /in Help on their next visit/.test(boxText), boxText);
    await box.locator('textarea').fill('Fixed: <b>start</b> a new game.');
    await a.click('#refresh');                            // the page's own refresh (each minute) draws the list again
    await a.waitForTimeout(800);
    check('Errors: a refresh of the list keeps what the admin is typing', await a.locator('#reports tr.answer-box textarea').inputValue() === 'Fixed: <b>start</b> a new game.',
      await a.locator('#reports tr.answer-box textarea').inputValue().catch((e) => e.message));
    await box.locator('[data-answer-save]').click();
    await a.waitForSelector('#reports [data-answered]');
    const answered = (await row('The game stopped at the start').locator('[data-answered]').textContent()).replace(/\s+/g, ' ');
    check('Errors: the answer under the report, not seen yet, as text', /not seen yet/.test(answered) && answered.includes('Fixed: <b>start</b> a new game.'), answered);
    const mine = await (await fetch(`${BASE}/api/report/answers?anon=${ANON}`, { headers: { 'x-cm': '1' } })).json();
    check('Errors: the answer reaches that browser', mine.answers?.[0]?.text === 'Fixed: <b>start</b> a new game.', JSON.stringify(mine));
    await shot(a, 'errors-answer');
    await a.reload();
    await a.waitForSelector('#reports [data-answered]');
    await row('The game stopped at the start').locator('[data-answer]').click();
    await a.locator('#reports tr.answer-box [data-answer-remove]').click();
    await a.waitForFunction(() => !document.querySelector('#reports [data-answered]'));
    const gone = await (await fetch(`${BASE}/api/report/answers?anon=${ANON}`, { headers: { 'x-cm': '1' } })).json();
    check('Errors: Remove the answer: gone for the player too', gone.answers?.length === 0, JSON.stringify(gone));
  }
  await ctx.close();

  // ---- The game page: an early database (the demo library's newest, early for three days). ----
  google.user = { sub: '7100002', email: 'free@example.com', email_verified: true, name: 'Free' };
  const pctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const p = await pctx.newPage();
  p.on('pageerror', (e) => check('no page error on the game page', false, e.message));
  await p.goto(`${BASE}/auth/google/start?mode=page`);
  await p.waitForSelector('#go');
  await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  const openSets = async () => {
    await p.click('#saves-open');
    await p.click('#saves .tabs [data-tab="sets"]');
    await p.waitForSelector('#sets-lib tr + tr', { timeout: 20000 });
  };
  await openSets();
  const lockedRow = p.locator('#sets-lib tr', { hasText: early.name });
  const locked = (await lockedRow.textContent()).replace(/\s+/g, ' ');
  check('a free player: the early database shows, with its day, and no Get', /Club Legends have it now · everyone from/.test(locked)
    && /Become a Club Legend/.test(locked) && await lockedRow.locator('button[data-lib-get]').count() === 0, locked);
  check('the other databases are as before', await p.locator('#sets-lib button[data-lib-get]').count() === 2);
  await shot(p, 'locked');
  const giveLevel = (id, level) => fetch(`${BASE}/api/admin/cloud`, { method: 'POST', body: JSON.stringify({ id, level }), headers: { ...auth, 'content-type': 'application/json', 'x-cm': '1' } });
  // A Squad Player first (Membership: the row stays locked), then a Club Legend while the dialog is open: the row
  // unlocks without a reload, though Membership was on already.
  await giveLevel('g:7100002', 'squad');
  await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await p.waitForTimeout(2500);
  check('a Squad Player: the early database stays locked', await lockedRow.locator('button[data-lib-get]').count() === 0);
  await giveLevel('g:7100002', 'legend');
  await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await p.waitForSelector(`#sets-lib tr:has-text("${early.name}") button[data-lib-get]`, { timeout: 20000 });
  const open = (await lockedRow.textContent()).replace(/\s+/g, ' ');
  check('a Club Legend: Get, and the Early access badge', /Early access/.test(open) && !/everyone from/.test(open), open);
  await shot(p, 'legend');
  await lockedRow.locator('button[data-lib-get]').click();
  await p.waitForFunction((name) => new RegExp(`${name} is here`).test(document.getElementById('sets-note').textContent), early.name, { timeout: 30000 });
  check('a Club Legend gets the early database', true);
  await p.click('#saves-close').catch(() => p.keyboard.press('Escape'));
  await p.click('#account-open');
  const dialog = (await p.innerText('#account-body')).replace(/\s+/g, ' ');
  check('the account dialog names the level', /Club Legend: early access/.test(dialog), dialog.slice(0, 200));
  await pctx.close();

  // Joining from the locked row: Become a Club Legend opens the membership page, and the page asks again by itself
  // until the player is one (here an admin's gift stands for Buy Me a Coffee's notification).
  await account('7100003', 'joiner@example.com');
  google.user = { sub: '7100003', email: 'joiner@example.com', email_verified: true, name: 'Joiner' };
  const jctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const j = await jctx.newPage();
  await j.goto(`${BASE}/auth/google/start?mode=page`);
  await j.waitForSelector('#go');
  await j.click('#go');
  await j.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await j.click('#saves-open');
  await j.click('#saves .tabs [data-tab="sets"]');
  await j.waitForSelector('#sets-lib .early-join', { timeout: 20000 });
  const [popup] = await Promise.all([jctx.waitForEvent('page').catch(() => null), j.click('#sets-lib .early-join')]);
  await popup?.close().catch(() => {});
  await giveLevel('g:7100003', 'legend');
  const unlocked = await j.waitForSelector(`#sets-lib tr:has-text("${early.name}") button[data-lib-get]`, { timeout: 30000 }).then(() => true, () => false);
  check('joined from Become a Club Legend: the row unlocks without a reload', unlocked);
  await jctx.close();
  // ---- An account that sends no statistics: listed in People, found with the search, given a level there ----
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
    const a = await c.newPage();
    a.on('dialog', (d) => d.accept());
    await a.goto(`${BASE}/admin#people`);
    await a.waitForSelector('#people tr.person');
    check('no separate find-by-email form: People lists every account', await a.locator('#find-form, #find-email').count() === 0);
    // A filter that leaves the match out (a Free account, Club Legend chosen): the search offers All in one click.
    await a.click('#kinds [data-kind="legend"]');
    await a.fill('#filter', 'QUIET@example.com');
    const quietRow = a.locator('#people tr.person', { hasText: 'quiet@example.com' });
    await a.waitForSelector('#people [data-show-all]', { timeout: 10000 }).catch(() => {});
    check('a filter that hides the match: the search says so and offers All', await quietRow.count() === 0
      && /1 more match .*QUIET@example\.com.* in All/.test(await a.textContent('#people')), (await a.textContent('#people')).slice(0, 200));
    await a.click('#people [data-show-all]');
    await quietRow.waitFor({ timeout: 10000 }).catch(() => {});
    check('one click: All, and the match is there, marked as having no play recorded', await quietRow.count() === 1 && /no play recorded/.test(await quietRow.textContent())
      && await a.getAttribute('#kinds [data-kind="all"]', 'aria-pressed') === 'true', await quietRow.count() ? await quietRow.textContent() : 'not listed');
    await quietRow.click();
    const quietDetail = await a.locator('#people tr.detail').textContent().catch(() => '');
    check('its detail: sign-up and last sign-in, "No play statistics recorded"', /Signed up/.test(quietDetail) && /Last sign-in/.test(quietDetail)
      && /No play statistics recorded/.test(quietDetail) && !/said No/.test(quietDetail) && !/visits/.test(quietDetail), quietDetail.slice(0, 200));
    await quietRow.locator('[data-give-level="legend"]').click();
    await a.waitForFunction(() => /quiet@example\.com[\s\S]*Club Legend · gift/.test(document.getElementById('people').textContent), null, { timeout: 10000 }).catch(() => {});
    check('Give Club Legend on its row: the account has the gift', /Club Legend · gift/.test(await quietRow.textContent()), (await quietRow.textContent()).slice(0, 160));
    await c.close();
  }
  // ---- The preview (preview.js, features.js 'preview', the Club Legends' for good): Settings, Account offers it while one
  // runs; the preview site's box for a player who is no Club Legend. /api/me and files.json are played by routes. ----
  {
    const preview = { url: 'https://preview.cm0102.app', game: '9.9.9', since: '2026-12-08T10:00:00.000Z' };
    const offer = { price: '$5 a month', free: false, url: 'https://example.com/membership' };
    const user = (level) => ({ email: `${level}@example.com`, name: level, level, cloud: false, admin: false });
    const mes = {
      legend: { auth: true, offer, maxSaves: 3, early: { legend: true, features: {} }, preview, user: user('legend') },
      squad: { auth: true, offer, maxSaves: 3, early: { legend: false, features: {} }, preview, user: user('squad') },
      out: { auth: true, user: null, offer, maxSaves: 3, early: { legend: false, features: {} }, preview },
      none: { auth: true, offer, maxSaves: 3, early: { legend: true, features: {} }, user: user('legend') },
    };
    const accountTab = async (me, files = null) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      if (files) await c.route('**/files.json', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify(files) }));
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (preview)', false, e.message));
      await pg.goto(BASE);
      return { c, pg };
    };
    for (const [who, me] of Object.entries(mes)) {
      const { c, pg } = await accountTab(me);
      await pg.waitForSelector('#account-open:not([hidden])');
      await pg.click('#account-open');
      await pg.waitForTimeout(300);
      const box = pg.locator('#account-preview');
      const text = (await box.textContent()).replace(/\s+/g, ' ').trim(), hidden = await box.isHidden();
      if (who === 'legend') {
        check('the preview, a Club Legend: Open the preview with its address, the release and the Early access badge',
          !hidden && await box.locator('a#preview-open[href="https://preview.cm0102.app"]').count() === 1 && /9\.9\.9/.test(text) && /Early access/.test(text), text);
        await shot(pg, 'preview-legend');
      } else if (who === 'squad') {
        check('the preview, a Squad Player: the locked line with Become a Club Legend, no link to the preview',
          !hidden && /Club Legends play the next update \(9\.9\.9\) first/.test(text) && /Become a Club Legend/.test(text)
          && await box.locator('#preview-open').count() === 0 && await box.locator('[data-early-signin]').count() === 0, text);
      } else if (who === 'out') {
        check('the preview, signed out: the locked line with Sign in', !hidden && await box.locator('[data-early-signin]').count() === 1
          && await box.locator('#preview-open').count() === 0, text);
      } else {
        check('no preview runs: nothing in its place', hidden && text === '', text);
      }
      await c.close();
    }
    // A cloud save made on the preview (a newer release): Saved games says it stays in the cloud; it is not brought here.
    {
      const me = { ...mes.legend, user: { ...user('legend'), cloud: true, cloudFrom: 'given' } };
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      let fetched = 0;
      await c.route('**/api/saves**', (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === '/api/saves') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [{ name: 'Career.sav', etag: '"P1"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.9', newer: true },
          { name: 'Gone.sav', etag: '"P2"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.8', newer: true, withdrawn: true }], unsent: [], maxSaves: 30, store: 's1' }) });
        if (u.searchParams.get('file') === '1') return r.fulfill({ contentType: 'application/gzip', body: gzipSync(Buffer.from('a save of the preview')) });
        if (u.pathname.startsWith('/api/saves/')) fetched++;
        return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      });
      await c.route('**/api/tactics**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ tactics: [], etag: null }) }));
      const pg = await c.newPage();
      await pg.goto(BASE);
      await pg.waitForSelector('#go');
      await pg.click('#go');
      await pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
      await pg.click('#saves-open');
      await pg.waitForTimeout(500);
      const line = (await pg.locator('#saves-elsewhere [data-newer]').first().textContent().catch(() => '')) ?? '';
      check('Saved games: a cloud save made on the preview stays in the cloud, said so, and never comes here',
        /Career\.sav was made on the preview \(9\.9\.9\)/.test(line) && fetched === 0, `${line} (fetched ${fetched})`);
      const gone = (await pg.locator('#saves-elsewhere [data-newer]').nth(1).textContent().catch(() => '')) ?? '';
      check('Saved games: a save of a withdrawn preview says the preview has ended and to download it (review C29)',
        /Gone\.sav was made on the preview \(9\.9\.8\), which has ended/.test(gone), gone);
      const [download] = await Promise.all([pg.waitForEvent('download', { timeout: 10000 }).catch(() => null),
        pg.locator('#saves-elsewhere [data-newer-download="1"]').click()]);
      check('Saved games: its Download gives the .sav file, unpacked', download?.suggestedFilename() === 'Gone.sav'
        && readFileSync(await download.path(), 'utf8') === 'a save of the preview', download?.suggestedFilename() ?? 'no download');
      await shot(pg, 'preview-held');
      await c.close();
    }
    // The owner's beta (a preview of the main site's release, admins only): a Club Legend gets its own box, no game.
    {
      const { c, pg } = await accountTab(mes.legend, { error: 'the preview is for admins now', preview: true, for: 'admins', signedIn: true, main: 'https://cm0102.app' });
      await pg.waitForSelector('[data-preview="gate"]', { timeout: 20000 });
      const gate = (await pg.textContent('#overlay')).replace(/\s+/g, ' ');
      check('the preview for admins only (the owner\'s beta): a Club Legend is told so, with the way back, and no game',
        /a test version of the site, for admins only/.test(gate) && !/for Club Legends/.test(gate)
        && await pg.locator('a#preview-main').count() === 1 && !await pg.evaluate(() => Boolean(window.__fake)), gate.slice(0, 200));
      await c.close();
    }
    for (const signedIn of [false, true]) {
      const { c, pg } = await accountTab(mes.out, { error: 'the preview is for Club Legends', preview: true, signedIn, main: 'https://cm0102.app' });
      await pg.waitForSelector('[data-preview="gate"]', { timeout: 20000 });
      const gate = (await pg.textContent('#overlay')).replace(/\s+/g, ' ');
      check(`the preview site, ${signedIn ? 'signed in, no Club Legend' : 'signed out'}: its box, the way back${signedIn ? '' : ' and Sign in'}`,
        /for Club Legends/.test(gate) && await pg.locator('a#preview-main[href="https://cm0102.app"]').count() === 1
        && await pg.locator('#preview-signin').count() === (signedIn ? 0 : 1) && !await pg.evaluate(() => Boolean(window.__fake)), gate.slice(0, 200));
      if (!signedIn) {
        await pg.click('#preview-signin');
        check('the preview site: Sign in opens the account', await pg.locator('#account').evaluate((d) => d.open));
        await shot(pg, 'preview-gate');
      }
      await c.close();
    }
  }

  // ---- Which release the site runs: Help names it from files.json `game` (the release this tab loaded), and the
  // preview site says Beta in the bar. Information, not a feature: no key in features.js. ----
  {
    const page = async (change, { status = 200 } = {}) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/files.json', async (r) => {
        const j = await (await r.fetch()).json();
        return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(change(j)) });
      });
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (release in Help)', false, e.message));
      await pg.goto(BASE);
      await pg.waitForFunction(() => document.getElementById('go') || document.querySelector('[data-preview="gate"]'), null, { timeout: 20000 });
      const help = async () => {
        await pg.evaluate(() => document.getElementById('help').showModal());
        const el = pg.locator('#help-version');
        const text = (await el.isVisible()) ? (await el.textContent()).replace(/\s+/g, ' ').trim() : '';
        await pg.evaluate(() => document.getElementById('help').close());
        return text;
      };
      return { c, pg, help, beta: () => pg.locator('#bar #beta').isVisible() };
    };
    let v = await page((j) => j);
    const mainText = await v.help();
    check('Help names the release the site runs, from files.json: Bosman Edition 0.8.1, no build id',
      /^Bosman Edition 0\.8\.1$/.test(mainText.replace(/^.*?(Bosman Edition)/, '$1')) && /Bosman Edition 0\.8\.1/.test(mainText), mainText);
    check('the main site: no Beta in the bar', !(await v.beta()) && await v.pg.locator('#beta').count() <= 1);
    await shot(v.pg, 'release-help');
    await v.c.close();
    v = await page((j) => ({ ...j, game: '0.9.0' }));
    check('Help follows files.json: another release, its number', /Bosman Edition 0\.9\.0/.test(await v.help()));
    await v.c.close();
    v = await page((j) => ({ ...j, game: null }));
    check('no release known: Help says nothing of it', (await v.help()) === '' && await v.pg.locator('#help-version').isHidden());
    await v.c.close();
    v = await page((j) => ({ ...j, channel: 'preview', game: '0.9.0' }));
    check('the preview site: Beta in the bar', await v.beta(), await v.pg.textContent('#bar'));
    check('the preview site: Help names its release', /Bosman Edition 0\.9\.0/.test(await v.help()));
    await shot(v.pg, 'release-beta');
    await v.c.close();
    v = await page(() => ({ error: 'the preview is for Club Legends', preview: true, for: 'legends', signedIn: false, main: 'https://cm0102.app' }), { status: 403 });
    check('the preview site\'s box for a player it is not for: Beta in the bar too', await v.beta());
    await v.c.close();
  }

  // ---- Replay the start (the owner's beta): on the preview, for an admin only, Help replays the first start as a
  // returning player (What's new with the latest release, before the start box) or as a new player (no panel, the tour
  // once the game runs). The server's shown never changes, nor the saves or settings. ----
  {
    const LATEST = (await import('../news.js')).NEWS[0].id;
    const replayPage = async ({ admin, preview }) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      const me = { auth: true, offer: { price: '$5 a month', free: false, url: 'https://example.com/m' }, maxSaves: 30,
        early: { legend: true, features: {}, opened: {} },
        user: { email: 'owner@example.com', name: 'owner', level: 'legend', cloud: false, admin, stats: false, shown: { news: LATEST, tour: true } } };
      const posted = [];
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      await c.route('**/api/draw', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ on: false }) }));
      await c.route('**/api/account/shown', (r) => { posted.push(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ shown: me.user.shown }) }); });
      await c.route('**/files.json', async (r) => {
        const j = await (await r.fetch()).json();
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify(preview ? { ...j, channel: 'preview' } : j) });
      });
      await c.addInitScript(() => { if (!localStorage.getItem('cm0102-pinch-zoom')) localStorage.setItem('cm0102-pinch-zoom', 'kept'); localStorage.setItem('cm0102-stats', 'off'); });
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (replay the start)', false, e.message));
      pg.on('dialog', (d) => d.accept().catch(() => {}));                // leaving a game in play: the page asks
      await pg.goto(BASE);
      await pg.waitForFunction(() => document.getElementById('go') || document.getElementById('whatsnew')?.open, null, { timeout: 20000 });
      await pg.waitForTimeout(500);
      const control = async () => {
        await pg.evaluate(() => document.getElementById('help').showModal());
        const shown = await pg.locator('#help-replay').isVisible();
        if (!shown) await pg.evaluate(() => document.getElementById('help').close());
        return shown;
      };
      return { c, pg, posted, control };
    };
    for (const [what, opts] of [['the main site, an admin', { admin: true, preview: false }], ['the preview, not an admin', { admin: false, preview: true }]]) {
      const r = await replayPage(opts);
      check(`replay the start: none on ${what}`, !(await r.control()) && await r.pg.locator('#replay-returning').isHidden());
      await r.c.close();
    }
    const r = await replayPage({ admin: true, preview: true });
    check('replay the start: the preview, an admin: in Help, with both ways', await r.control()
      && await r.pg.locator('#replay-returning').isVisible() && await r.pg.locator('#replay-new').isVisible());
    await shot(r.pg, 'replay-control');
    await Promise.all([r.pg.waitForNavigation(), r.pg.click('#replay-returning')]);
    const panel = await r.pg.waitForFunction(() => document.getElementById('whatsnew')?.open, null, { timeout: 15000 }).then(() => true, () => false);
    check('replay as a returning player: What\'s new with the latest release, before the start box',
      panel && !(await r.pg.locator('#go').isVisible()) && /Updated/.test(await r.pg.textContent('#whatsnew-body')));
    await r.pg.click('#whatsnew-ok');
    await r.pg.waitForSelector('#go', { timeout: 15000 });
    await r.pg.waitForTimeout(800);
    check('replay as a returning player: the start box after Got it, and nothing sent to the server', r.posted.length === 0, JSON.stringify(r.posted));
    // As a returning player who reloads: the game, and no tour (they saw it, here or on the account) (review C50).
    await r.pg.click('#go');
    await r.pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    const returningTour = await r.pg.waitForSelector('#tour', { timeout: 6000 }).then(() => true, () => false);
    check('replay as a returning player: no tour once the game runs, as a returning player who reloads', !returningTour);
    await r.control();
    await Promise.all([r.pg.waitForNavigation(), r.pg.click('#replay-new')]);
    // The game files are in this browser now: the start box may be skipped, as it is for any player then.
    await r.pg.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    await r.pg.waitForTimeout(1000);
    check('replay as a new player: no What\'s new', !(await r.pg.evaluate(() => document.getElementById('whatsnew').open)));
    if (await r.pg.locator('#go').isVisible().catch(() => false)) await r.pg.click('#go');
    await r.pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    const tourOn = await r.pg.waitForSelector('#tour', { timeout: 15000 }).then(() => true, () => false);
    check('replay as a new player: the tour once the game runs', tourOn);
    await r.pg.locator('#tour').evaluate((el) => el.querySelector('button[id^="tour-skip"], #tour-skip, #tour-close')?.click()).catch(() => {});
    await r.pg.waitForTimeout(800);
    check('replay the start: the server\'s shown never sent (it stays the latest), settings kept',
      r.posted.length === 0 && (await r.pg.evaluate(() => localStorage.getItem('cm0102-pinch-zoom'))) === 'kept', JSON.stringify(r.posted));
    await r.pg.reload();
    await r.pg.waitForFunction(() => document.getElementById('go') || window.__fake || document.getElementById('whatsnew')?.open, null, { timeout: 30000 });
    await r.pg.waitForTimeout(1500);
    check('replay the start: one visit only; the next is as usual (no panel: the account saw the latest)',
      !(await r.pg.evaluate(() => document.getElementById('whatsnew').open)));
    await r.c.close();
  }
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'early check: all ok' : 'early check: FAILED');
process.exit(ok ? 0 : 1);
