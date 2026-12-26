// The tester's role on screen (web/README.md, "Testers"), with the real server as the main site, nothing new released: an admin gives it on
// the person's card in Admin, People, and takes it back; the list, the card and the filter say who is one and since when; the player's page has what is
// not released, marked so, the account dialog says it and offers nothing to buy; Admin stays shut to them.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/tester-check.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { FEATURES } from '../features.js';
import { startDemoSite } from './demo-site.mjs';
import { coffeeEvent, signCoffee } from './fakes.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `tester-${name}.png`) }); };
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const BOSS = 'boss@example.com', FREE = 'free@example.com', PAID = 'squad@example.com';
const site = await startDemoSite({ admins: [BOSS], features: FEATURES, hold: true, polls: true });
const hook = async (e) => { const raw = JSON.stringify(e); return fetch(`${site.BASE}/api/coffee/webhook`, { method: 'POST', body: raw, headers: { 'x-signature-sha256': signCoffee(raw, 'video') } }); };
await hook(coffeeEvent('membership.started', { email: PAID, id: 801, created: Math.floor(Date.now() / 1000) }));

const browser = await chromium.launch();
async function signedIn(sub, email, dev = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce', ...dev });
  ctx.setDefaultTimeout(15000);
  await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ 'cm0102-tour-seen': '1', 'cm0102-news-seen': '9999-12-31', 'cm0102-draw-seen': '1', 'cm0102-poll:2026-12-online-worlds': 'seen' })) localStorage.setItem(k, v); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check(`no page error (${email})`, false, e.message));
  site.google.user = { sub, email, email_verified: true, name: email.split('@')[0] };
  await p.goto(`${site.BASE}/auth/google/start?mode=page`);
  await p.waitForLoadState();
  return { ctx, p };
}
const shows = (p, sel) => p.locator(sel).evaluateAll((list) => list.some((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'));
const text = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
const shut = (p) => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
// What the player's page has, at a new load.
async function look(p) {
  await p.goto(site.BASE);
  const ready = () => p.waitForFunction(() => document.querySelector('#whatsnew[open]') || document.getElementById('go')?.offsetParent || window.__fake);
  await ready();
  if (await p.locator('#whatsnew[open]').count()) { await p.click('#whatsnew-ok'); await ready(); }
  if (await p.locator('#go').isVisible()) await p.click('#go');
  await p.waitForFunction(() => window.__fake && window.Module?.FS);
  await p.click('#help-open');
  const poll = await shows(p, '#help-poll-row');
  await shut(p);
  await p.click('#settings-open');
  if (await p.locator('#settings-tab-patches').isVisible()) await p.click('#settings-tab-patches');
  const option = await shows(p, '#settings-patches [data-option="any_squad_status"]'), badge = await shows(p, '#settings-patches .early-badge.unreleased');
  await shut(p);
  await p.click('#account-open');
  await p.waitForSelector('#account-signout');
  return { poll, option, badge, account: await text(p.locator('#account-body')), admin: await p.locator('#account-admin').count(), buy: await p.locator('#account-buy').count(), member: await p.locator('#account-member').count() };
}

try {
  const free = await signedIn('7100002', FREE), paid = await signedIn('7100001', PAID), boss = await signedIn('7100020', BOSS);
  const before = await look(free.p);
  check('before: nothing of what is not released, an offer to join', !before.poll && !before.option && !before.badge && before.buy === 1, before);

  const a = boss.p, asked = [];
  a.on('dialog', (d) => { asked.push(d.message()); d.accept(); });
  await a.goto(`${site.BASE}/admin#people`);
  await a.waitForSelector('#people tr.person');
  const row = (email) => a.locator('#people tr.person', { hasText: email }), card = (email) => a.locator(`#people tr.person:has-text("${email}") + tr.detail`);
  const chip = async (k) => Number((await a.locator(`#kinds [data-kind="${k}"] .n`).textContent()));
  const press = async (email, on) => {
    if (!await card(email).count()) await row(email).locator('.who').click();
    await card(email).locator('[data-tester]').click();
    await a.waitForFunction(([email, on]) => [...document.querySelectorAll('#people tr.person')].some((r) => r.textContent.includes(email) && /Tester · since/.test(r.textContent) === on), [email, on]);
  };
  await row(BOSS).locator('.who').click();
  check('the card of an admin has no Make tester', await card(BOSS).locator('[data-tester]').count() === 0);
  const was = { free: await chip('free'), legend: await chip('legend') };
  await press(FREE, true);
  check('Make tester asks first, and says what it gives', /everything a Club Legend has/.test(asked[0]) && /They do not get Admin/.test(asked[0]), asked);
  check('the list says who is a tester and since when, and the own level', /Tester · since .*\d{4}/.test(await text(row(FREE).locator('.plan'))) && /Free/.test(await text(row(FREE).locator('.plan'))), await text(row(FREE).locator('.plan')));
  check('a tester\'s line still has Give Club Legend, the step before a way back to a version without testers', await row(FREE).locator('[data-give-level="legend"]').count() === 1);
  check('the card says it too', /Tester · since .*\d{4} Without the role: Free/.test(await text(card(FREE).locator('[data-tester-fact]'))), await text(card(FREE).locator('[data-tester-fact]')));
  await press(PAID, true);
  check('a tester who pays: the card says that the membership goes on', /Also has a paid membership \(Squad Player\)/.test(await text(card(PAID).locator('[data-tester-fact]'))) && /Squad Player · paid/.test(await text(row(PAID).locator('.plan'))));
  check('the filter Testers counts them; the levels count them by their own', await chip('tester') === 2 && await chip('free') === was.free && await chip('legend') === was.legend, [await chip('tester'), await chip('free'), await chip('legend'), was]);
  await shot(a, 'people');
  await a.setViewportSize({ width: 390, height: 844 });
  check('on a phone: the card and its button fit', await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await card(FREE).locator('[data-tester]').isVisible());
  await card(FREE).scrollIntoViewIfNeeded();
  await shot(a, 'people-phone');
  await a.setViewportSize({ width: 1280, height: 900 });

  const now = await look(free.p);
  check('a tester has what is not released, marked so', now.poll && now.option && now.badge, now);
  check('the account dialog says it, with no offer and no Admin panel', /You are a tester: you have everything a Club Legend has/.test(now.account) && !now.buy && !now.admin && !/Given to this account|Become a/.test(now.account), now);
  await shot(free.p, 'account');
  const pays = await look(paid.p);
  check('a tester who pays: the membership is there to manage', /You are a tester/.test(pays.account) && /paid until/.test(pays.account) && pays.member === 1, pays);
  await free.p.goto(`${site.BASE}/admin#people`);
  await free.p.waitForSelector('.msg');
  check('Admin is shut to a tester', /This account is not an admin/.test(await free.p.innerText('body')) && !(await free.p.innerText('body')).includes(PAID));

  await press(FREE, false);
  check('taking it back asks first, and says what happens to the cloud saves', /two more weeks/.test(asked.at(-1)) && /\(Free\)/.test(asked.at(-1)), asked.at(-1));
  await press(PAID, false);
  const after = await look(free.p), paidAfter = await look(paid.p);
  check('taken back: gone at the next load, the offer again', !after.poll && !after.option && !after.badge && after.buy === 1 && !/tester/i.test(after.account), after);
  check('taken back: who pays has the membership', !paidAfter.poll && /Squad Player: Cloud Saves/.test(paidAfter.account) && paidAfter.member === 1, paidAfter);
} catch (e) { check('the check ran to its end', false, e.stack); } finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'tester check: all ok' : 'tester check: FAILED');
process.exit(ok ? 0 : 1);
