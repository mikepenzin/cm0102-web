// The game ends after refusing a save (endtext.js): the page says the save cannot be loaded and what to do, not
// "an error of its own, send to the developer". Another error box before the end keeps that message.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/end-check.mjs
import { createRequire } from 'node:module';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite();
const browser = await chromium.launch();
const REFUSED = ['recomp: the save /user/_outside/temp_save_file.sav has no season part and lacks 24 key competition names',
  'cm0102_recomp: the save C:\\\\temp_save_file.sav has renamed competitions but no season part, so the game does not load it.',
  'recomp: season box: Load Game: This save is incomplete. Load an earlier save.',
  'recomp: message box from 0x81c668: Error: v3.9.68 Setup..cpp 1044'];
try {
  for (const [name, lines, want, not] of [
    ['a refused save', REFUSED, /The save did not load.*temp_save_file\.sav cannot be loaded\. This save is incomplete: the game stopped while it was being written\..*Press Start again/s, /error of its own/],
    ['another error', ['recomp: message box from 0x5a1234: Error: v3.9.68 Match.cpp 99'], /error of its own: "v3\.9\.68 Match\.cpp 99"/, /did not load/],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const p = await ctx.newPage();
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fakeEnd, null, { timeout: 30000 });
    await p.evaluate((l) => window.__fakeEnd(l, -1), lines);
    await p.waitForSelector('#fail-again', { timeout: 10000 }).catch(() => {});
    const text = (await p.textContent('#overlay')).replace(/\s+/g, ' ');
    check(`${name}: the page says so`, want.test(text) && !not.test(text), text.slice(0, 300));
    await ctx.close();
  }
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'end check: all ok' : 'end check: FAILED');
process.exit(ok ? 0 : 1);
