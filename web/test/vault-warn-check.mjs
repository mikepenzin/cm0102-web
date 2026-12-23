// The page's words when the vault could not store a save (loader.js vaultRound; review C292): once for each such save, and
// whether the version before it is still in this browser. The stand-in engine has no reads to hook, so the page's own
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
  const said = () => p.evaluate(() => window.__toasts.filter((x) => /did not reach/.test(x)));
  const save = (name, n) => p.evaluate(([nm, b]) => window.Module.FS.writeFile(`/user/${nm}`, new Uint8Array(70000).fill(b)), [name, n]);
  await save('First.sav', 1); await p.waitForTimeout(7000);
  const one = await said();
  check('a first save that found no room: told once, nothing of a version before', one.length === 1 && /is full\. It stays in this tab/.test(one[0]) && !/version before/.test(one[0]), one.join(' | '));
  await p.evaluate(() => { window.__older = true; });
  await save('Known.sav', 2);
  await p.waitForFunction(() => window.__toasts.filter((x) => /did not reach/.test(x)).length > 1, null, { timeout: 25000 }).catch(() => {});   // one toast at a time, 15 s each
  await p.waitForTimeout(1500);
  const two = await said();
  check('a newer save over one that is stored: told again, with the version before', two.length === 2 && /The version before it is still in this browser\.$/.test(two[1]), two[1]);
  if (process.argv[2]) await p.screenshot({ path: join(process.argv[2], 'vault-warn-phone.png') });
} finally { await browser.close(); await site.close?.(); }
console.log(failed ? 'vault warn check: FAILED' : 'vault warn check: all ok');
process.exit(failed ? 1 : 0);
