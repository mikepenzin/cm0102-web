// The card of a save that the vault could not store (loader.js drawNotKept, notkept.js; review C292): what it says, its
// buttons, whether the version before is still in this browser, and the browser's question before the tab is left. The stand-in engine has no reads to hook, so the page's own
// vault is marked active and its rounds are made to fail (what the storage then holds: vault-keep-check.cjs).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/vault-warn-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${more}`); };
const site = await startDemoSite(), browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
  await ctx.route(/\/vault\.js(\?|$)/, async (r) => {
    const res = await r.fetch(), body = await res.text();
    await r.fulfill({ response: res, body: `${body.replace('export function createVault(', 'function createVaultReal(')}
export function createVault(...a) { const v = createVaultReal(...a); window.__vault = v; return v; }` });
  });
  await p.addInitScript(() => { window.__toasts = []; addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.getElementById('toasts'), { childList: true })); });
  await p.goto(site.BASE);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const v = window.__vault; v.active = true; window.__older = false;
    v.hasOlder = (path) => window.__older && path === '/user/Known.sav';
    v.persist = async () => { throw new DOMException('no room', 'QuotaExceededError'); };
  });
  const CARD = '#notkept-card', card = () => p.locator(CARD).innerText();
  const save = (name, n) => p.evaluate(([nm, b]) => window.Module.FS.writeFile(`/user/${nm}`, new Uint8Array(70000).fill(b)), [name, n]);
  const ONLY = 'it is only in this tab, and is lost when the tab closes or loads again', BEFORE = 'The version before it is still in this browser.';
  await save('First.sav', 1);
  await p.waitForSelector(`${CARD}:not([hidden])`, { timeout: 15000 }).catch(() => {});
  const one = await card();
  check('a first save that found no room: the card names it, with a Download, and says that it is only in this tab', one.includes('First.sav') && one.includes(ONLY) && one.includes('is full') && !one.includes(BEFORE), one.replace(/\s+/g, ' '));
  check('its Download gives the file', await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click('[data-notkept-download="First.sav"]')]).then(([d]) => d.suggestedFilename() === 'First.sav', () => false));
  await p.click(`${CARD} [data-notkept-close]`);
  await p.waitForTimeout(5000);
  check('Close hides the card, and the next rounds leave it closed', await p.locator(CARD).isHidden());
  check('nothing says "Saved in this browser" of a save that is not (C297)', !(await p.evaluate(() => window.__toasts.includes('Saved in this browser'))));
  await p.evaluate(() => { window.__older = true; });
  await save('Known.sav', 2);
  await p.waitForSelector(`${CARD}:not([hidden])`, { timeout: 15000 }).catch(() => {});
  const lines = await p.locator(`${CARD} li`).allInnerTexts();
  check('a newer save over one that is stored: the card is back, and says that the version before is still here',
    lines.some((l) => l.includes('Known.sav') && l.includes(BEFORE)) && lines.some((l) => l.includes('First.sav') && !l.includes(BEFORE)), lines.join(' | ').replace(/\s+/g, ' '));
  if (process.argv[2]) await p.screenshot({ path: join(process.argv[2], 'vault-warn-phone.png') });
  const asked = await Promise.race([new Promise((ok) => p.once('dialog', (d) => { ok(d.type()); d.dismiss(); })), p.evaluate(() => { window.__fake = null; location.reload(); }).then(() => new Promise((ok) => setTimeout(() => ok('none'), 4000)))]);
  check('the browser asks before the tab is left while a save waits', asked === 'beforeunload', asked);
  await p.click(`${CARD} [data-notkept-room]`);
  check('Make room opens Saved games', await p.locator('#saves[open]').count() === 1);
  await p.evaluate(() => { const v = window.__vault; v.stores = () => true; v.persist = async () => ({ stored: 2, removed: 0 }); window.__toasts.length = 0; });
  const said = await p.waitForFunction(() => window.__toasts.includes("Your saves are in this browser's storage again"), null, { timeout: 40000 }).then(() => true, () => false);
  check('room again: the card goes, and the page says that the saves are stored', said && await p.locator(CARD).isHidden());
  await p.evaluate(() => { window.__toasts.length = 0; document.querySelector('#saves')?.close(); });
  await save('Later.sav', 3);
  check('a save that is stored: "Saved in this browser"', await p.waitForFunction(() => window.__toasts.includes('Saved in this browser'), null, { timeout: 40000 }).then(() => true, () => false));
  // The card is not in the page (one player's browser, 24 December 2026: each round of the saves ended in "Cannot read properties of
  // null (reading 'dataset')"): a round that stored still says so, and a save that is not stored is told.
  await p.evaluate(() => { document.getElementById('notkept-card').remove(); window.__toasts.length = 0; });
  await save('Fourth.sav', 4);
  check('the card is not in the page, a save that is stored: "Saved in this browser"', await p.waitForFunction(() => window.__toasts.includes('Saved in this browser'), null, { timeout: 15000 }).then(() => true, () => false));
  await p.evaluate(() => { document.getElementById('notkept-card')?.remove(); const v = window.__vault; v.stores = (path) => path !== '/user/Fifth.sav'; v.persist = async () => { throw new DOMException('no room', 'QuotaExceededError'); }; });
  await save('Fifth.sav', 5);
  await p.waitForSelector(`${CARD}:not([hidden])`, { timeout: 15000 }).catch(() => {});
  const made = await p.locator(CARD).count() ? await card() : 'no card';
  check('the card is not in the page, a save that is not stored: the card is made, and names it', made.includes('Fifth.sav') && made.includes('NOT saved'), made.replace(/\s+/g, ' '));
} finally { await browser.close(); await site.close?.(); }
console.log(failed ? 'vault warn check: FAILED' : 'vault warn check: all ok');
process.exit(failed ? 1 : 0);
