// The browser check of levels and early access (web/README.md, "Levels and early access"). The admin page: an
// account's level in People (paid, a gift, both), Give Club Legend and Take back, the level chips, the Members tab's
// level and an unknown level, the Early access tab (a feature and an early database, Open now), the library form's day.
// The game page: an early database locked for a free player and open for a Club Legend, with the badge, unlocked
// without a reload when the player becomes one, and the account dialog's level.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/early-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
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
await account('7100002', 'free@example.com');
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

  // ---- The iPhone line after two sudden stops in a row while a new game is made (features.js iphone-newgame-hint):
  // a Club Legend sees it with the badge, a player below and a signed-out one see nothing (a hint, not a feature to
  // offer), and with the key open it shows without a badge. The last visit's mark and one stop before are seeded.
  {
    const day = addDays(todayUTC(), 3);
    const offer = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
    const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
    const hintFor = async (me) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: iphone, hasTouch: true, isMobile: true });
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      await c.addInitScript(() => {
        if (sessionStorage.getItem('seeded')) return;
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('cm0102-visit', JSON.stringify({ step: 'Loading game data', at: Date.now() - 300000, newGame: true, id: 'an-earlier-visit' }));
        localStorage.setItem('cm0102-newgame-stops', '1');
      });
      const pg = await c.newPage();
      await pg.goto(BASE);
      await pg.waitForSelector('#go', { timeout: 30000 });
      const r = { line: await pg.locator('#iphone-newgame-hint').count(), badge: await pg.locator('#iphone-newgame-hint .early-badge').count(),
        box: (await pg.textContent('#overlay')).replace(/\s+/g, ' ') };
      await c.close();
      return r;
    };
    const signedIn = (legend, features) => ({ auth: true, user: { email: 'phone@example.com', cloud: true }, offer, maxSaves: 30, early: { legend, features } });
    let r = await hintFor(signedIn(true, { 'iphone-newgame-hint': day }));
    check('the iPhone line, a Club Legend: the line with the Early access badge', r.line === 1 && r.badge === 1
      && /An iPhone may not have the memory to make a new game\. An iPad or a computer can\./.test(r.box), r.box.slice(0, 240));
    r = await hintFor(signedIn(false, { 'iphone-newgame-hint': day }));
    check('the iPhone line, signed in below Club Legend: nothing (no line, no locked line)', r.line === 0 && !/An iPhone may not/.test(r.box), r.box.slice(0, 240));
    r = await hintFor({ auth: true, user: null, offer, maxSaves: 30, early: { legend: false, features: { 'iphone-newgame-hint': day } } });
    check('the iPhone line, signed out: nothing', r.line === 0 && !/An iPhone may not/.test(r.box), r.box.slice(0, 240));
    r = await hintFor(signedIn(false, {}));
    check('the iPhone line, open to all: the line, no badge', r.line === 1 && r.badge === 0, r.box.slice(0, 240));
  }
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
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'early check: all ok' : 'early check: FAILED');
process.exit(ok ? 0 : 1);
