// The browser check of Your reports in Help (web/README.md, "Your reports"): a Club Legend's list with its states, the
// locked line for everyone else, the list of a browser once it is open to all, and an account's list gone at sign-out.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/myreports-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${String(more).slice(0, 300)}` : ''}`); };
const TOKEN = 'an-admin-token-of-16-chars-x';
const site = await startDemoSite({ adminToken: TOKEN, features: [{ key: 'my-reports', name: 'Your reports in Help' }] });
const { BASE, google } = site;
const auth = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-cm': '1' };
const admin = (path, method, body) => fetch(`${BASE}/api/admin/${path}`, { method, headers: auth, body: JSON.stringify(body) });
const browser = await chromium.launch();
try {
  // noToggle: a browser whose dialogs send no toggle event (Safari and iOS before 26, review C260).
  const visit = async (user, viewport = { width: 1200, height: 800 }, { noToggle = false } = {}) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await ctx.newPage();
    if (noToggle) await p.addInitScript(() => addEventListener('toggle', (e) => { if (e.target instanceof HTMLDialogElement) e.stopImmediatePropagation(); }, true));
    p.on('pageerror', (e) => check('no page error', false, e.message));
    if (user) google.user = user;
    await p.goto(user ? `${BASE}/auth/google/start?mode=page` : BASE);
    await p.waitForSelector('#go');
    return p;
  };
  const again = async (p) => { await p.reload(); await p.waitForSelector('#go'); };
  const openHelp = async (p) => { await p.click('#help-open'); await p.waitForSelector('#help[open]'); };
  const text = async (p) => (await p.textContent('#help-myreports')).replace(/\s+/g, ' ').trim();
  const send = (p, body) => p.evaluate((b) => fetch('/api/report/send', { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1' },
    body: JSON.stringify({ log: ['x'], ...(localStorage.getItem('cm0102-anon') ? { anon: localStorage.getItem('cm0102-anon') } : {}), ...b }) }).then((r) => r.json()), body);
  const player = { sub: '7300001', email: 'player@example.com', email_verified: true, name: 'Player' };

  // Signed out, before the day: the locked line with Sign in, and nothing asked.
  const guest = await visit(null);
  let asked = 0;
  guest.on('request', (r) => { if (r.url().includes('/api/report/mine')) asked++; });
  await guest.waitForFunction(() => localStorage.getItem('cm0102-anon'));
  await send(guest, { note: 'The guest wrote this' });
  await openHelp(guest);
  check('signed out: the locked line, with Sign in', /Your reports.*Club Legends have it now · everyone from/.test(await text(guest)) && await guest.locator('#help-myreports [data-early-signin]').count() === 1, await text(guest));
  check('signed out: no list, nothing asked', asked === 0 && await guest.locator('#help-myreports li').count() === 0);
  // Its Become a Club Legend: the membership page opens, and this page asks for the new level (every 5 s) from then on.
  await guest.context().route((u) => u.origin !== new URL(BASE).origin, (r) => r.fulfill({ contentType: 'text/html', body: 'the membership page' }));
  let levels = 0;
  guest.on('request', (r) => { if (r.url().endsWith('/api/me')) levels++; });
  const joinTab = guest.context().waitForEvent('page');
  await guest.click('#help-myreports .early-join');
  await (await joinTab).close();
  await guest.waitForTimeout(5500);
  check('signed out: after its Become a Club Legend the page asks for the new level', levels > 0, `${levels} times`);
  await guest.click('#help-myreports [data-early-signin]');
  check('its Sign in opens the account window', await guest.isVisible('#account'));

  // An account below Club Legend: locked, without Sign in; then a Club Legend: the list.
  const p = await visit(player);
  await openHelp(p);
  check('a free account: the locked line, no Sign in, no list', /Club Legends have it now/.test(await text(p)) && await p.locator('#help-myreports [data-early-signin], #help-myreports li').count() === 0, await text(p));
  check('the level given', (await admin('cloud', 'POST', { id: `g:${player.sub}`, level: 'legend' })).ok);
  await again(p);
  await openHelp(p);
  await p.waitForFunction(() => /Nothing sent lately/.test(document.getElementById('help-myreports').textContent));
  check('a Club Legend: the section with the Early access badge, and that nothing was sent', await p.locator('#help-myreports .early-badge').count() === 1);
  await p.click('#help-close');
  const keys = [];
  for (const note of ['Received one', 'A fixed one', 'An idea', 'Not to be fixed <img src=x onerror="window.__xss=1">']) keys.push((await send(p, { note })).key);
  await send(p, { message: 'The game stopped: RuntimeError: unreachable', log: ['page: at f_0051cb90@x.wasm:wasm-function[1]:0x1'] });
  for (const [i, state] of [[1, 'fixed'], [2, 'feature'], [3, 'nofix']]) await admin('errors', 'PUT', { key: keys[i], state });
  await admin('report-answer', 'PUT', { key: keys[3], text: 'The original does so too.' });
  const { causes } = await (await fetch(`${BASE}/api/admin/errors?causes=1`, { headers: auth })).json();
  check('the cause fixed in the next version', (await admin('errors', 'PUT', { cause: causes[0].id, state: 'fixed', fixedIn: 'next' })).ok);
  await openHelp(p);
  await p.waitForSelector('#help-myreports li');
  const rows = (await p.locator('#help-myreports li').allTextContents()).map((s) => s.replace(/\s+/g, ' '));
  check('each report with its state', rows.length === 5 && [/unreachable.*Fixed in the next update$/, /Not to be fixed <img.*Closed, with an answer above$/, /An idea.*Noted as an idea$/, /A fixed one.*Fixed$/, /Received one.*Received$/]
    .every((re, i) => re.test(rows[i])), rows.join(' | '));
  check('the player\'s words are text, never HTML', await p.locator('#help-myreports img').count() === 0 && !await p.evaluate(() => window.__xss));
  check('nobody else\'s words, no key and no cause in the answer', await p.evaluate(async () => { const r = await (await fetch('/api/report/mine', { headers: { 'x-cm': '1' } })).json(); return r.reports.length === 5 && r.reports.every((x) => Object.keys(x).every((k) => ['at', 'text', 'status', 'answered'].includes(k))); }));
  if (SHOTS) await p.locator('#help').screenshot({ path: join(SHOTS, 'myreports.png') });
  await p.click('#help-close');
  await again(p);
  await openHelp(p);
  check('the answers stay in a list of their own', /The original does so too\./.test(await p.textContent('#help-answers-list')));
  if (SHOTS) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.locator('#help-myreports').scrollIntoViewIfNeeded();
    await p.screenshot({ path: join(SHOTS, 'myreports-phone.png') });
    await p.setViewportSize({ width: 1200, height: 800 });
  }
  await p.click('#help-close');
  // The same account in a browser without the event: the list comes, and an answer read in Help is seen.
  await admin('report-answer', 'PUT', { key: keys[0], text: 'A newer answer.' });
  const old = await visit(player, undefined, { noToggle: true });
  await old.waitForFunction(() => document.getElementById('help-open').classList.contains('answer'), null, { timeout: 10000 }).catch(() => {});
  check('a dialog without the toggle event: the dot for the new answer', await old.evaluate(() => document.getElementById('help-open').classList.contains('answer')));
  await openHelp(old);
  check('a dialog without the toggle event: the list comes', await old.waitForSelector('#help-myreports li', { timeout: 5000 }).then(() => true, () => false), await text(old));
  check('a dialog without the toggle event: the answer is seen, the dot goes', await old.evaluate(() => !document.getElementById('help-open').classList.contains('answer')));
  await old.context().close();
  await p.click('#account-open');
  await p.click('#account-signout');
  await p.waitForFunction(() => document.querySelector('#account-open span').textContent === 'Sign in');
  await p.click('#account-close');
  await openHelp(p);
  check('signed out: the account\'s reports are gone', !/A fixed one/.test(await text(p)), await text(p));

  // Open to everyone: a browser's own, without a badge.
  const { legends, everyone } = (await (await admin('early', 'GET')).json()).features.find((f) => f.key === 'my-reports');
  check('opened to everyone', (await admin('early', 'PUT', { key: 'my-reports', day: null, was: { legends, everyone } })).ok);
  await again(guest);
  await openHelp(guest);
  await guest.waitForSelector('#help-myreports li');
  check('open: the browser\'s own report, no badge', /The guest wrote this.*Received/.test(await text(guest)) && !/A fixed one/.test(await text(guest)) && await guest.locator('#help-myreports .early-badge').count() === 0, await text(guest));
  const other = await visit(null);
  await openHelp(other);
  await other.waitForFunction(() => /Nothing sent lately/.test(document.getElementById('help-myreports').textContent));
  check('another browser sees none of it', await other.locator('#help-myreports li').count() === 0);
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close?.();
console.log(failed ? `my reports check: ${failed} failed` : 'my reports check: all ok');
process.exit(failed ? 1 : 0);
