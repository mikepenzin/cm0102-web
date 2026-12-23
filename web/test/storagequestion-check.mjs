// Firefox's question whether the site may keep its storage (saves.js keepAsk), in Chromium that says it is Firefox.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/storagequestion-check.mjs
import { createRequire } from 'node:module';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${String(more).replace(/\s+/g, ' ').slice(0, 400)}` : ''}`); };
const site = await startDemoSite({});
const { BASE } = site, browser = await chromium.launch();
const open = async (ctx, url = BASE) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  await p.addInitScript(() => {
    window.__toasts = [];
    addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.textContent) { window.__toasts.push(n.textContent); if (n.textContent === 'Saved in this browser') window.__saidAfter ??= window.__storeDoneAt ?? 'before any write ended'; } })
      .observe(document.getElementById('toasts'), { childList: true }));
  });
  await p.goto(url);
  return p;
};
const start = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.waitForTimeout(2500);                                              // the save watcher has begun
};
const save = (p, name, n = 7) => p.evaluate(([nm, b]) => window.Module.FS.writeFile(`/user/${nm}`, new Uint8Array(70000).fill(b)), [name, n]);
const SAID = 'Saved in this browser';
const toasts = (p) => p.evaluate(() => window.__toasts);
const bodyText = (p) => p.evaluate(() => document.body.innerText);
try {
  // Firefox asks the player whether the site may keep its storage. Nobody answers: the game starts all the same, and the
  // question comes with the first save. The answer is in the texts about the saves.
  {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' });
    await ctx.addInitScript(() => {
      window.__asked = 0;
      navigator.storage.persisted = async () => false;
      navigator.storage.persist = () => { window.__asked++; return new Promise((r) => { window.__answer = r; }); };
    });
    const p = await open(ctx);
    const came = await start(p).then(() => true, () => false), asked = () => p.evaluate(() => window.__asked);
    check('Firefox: the game starts with the question about the storage not answered', came, (await bodyText(p)).slice(0, 200));
    if (came) {
      const before = await p.evaluate(() => (window.__toasts.includes('Saved in this browser') ? 'a save already' : window.__asked));
      check('Firefox: nothing is asked before a save', before === 0 || before === 'a save already', String(before));
      await save(p, 'First.sav');
      await p.waitForFunction(() => window.__asked > 0, null, { timeout: 20000 }).catch(() => {});
      check('Firefox: the first save asks, once the save is stored', await asked() === 1 && (await toasts(p)).includes(SAID), `${await asked()}`);
      const risk = async () => { await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); }); return p.textContent('#saves-risk'); };
      const was = await risk();
      await p.evaluate(() => window.__answer(true));
      await p.waitForFunction(() => /agreed to keep/.test(document.getElementById('saves-risk').textContent), null, { timeout: 5000 }).catch(() => {});
      check('Firefox: the answer is in Saved games at once, and in Help', /^The browser can delete/.test(was) && /agreed to keep/.test(await p.textContent('#saves-risk')) && /agreed to keep/.test(await p.textContent('#help-storage')), was);
      await save(p, 'Second.sav', 8);
      await p.waitForTimeout(6000);
      check('Firefox: a later save does not ask again', await asked() === 1, `${await asked()}`);
    }
    await ctx.close();
  }
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close?.();
console.log(failed ? `storage question check: ${failed} failed` : 'storage question check: all ok');
process.exit(failed ? 1 : 0);
