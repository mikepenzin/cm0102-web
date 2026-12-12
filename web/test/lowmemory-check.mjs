// The start box's warning for a device of 2 GB or less (loader.js, lowMemoryDevice): shown once, before the engine
// starts, with the button that goes on; not shown again; not shown to a device that tells 4 GB or nothing.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/lowmemory-check.mjs
import { createRequire } from 'node:module';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const WARN = /This device has little memory/;
const site = await startDemoSite({});
const browser = await chromium.launch();
try {
  const visit = async (memory, ctx) => {
    const p = await ctx.newPage();
    if (memory !== undefined) await p.addInitScript((gb) => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => gb, configurable: true }), memory);
    await p.goto(site.BASE);
    await p.waitForSelector('#go', { state: 'visible', timeout: 30000 }).catch(() => {});
    return p;
  };
  const low = await browser.newContext();
  let p = await visit(2, low);
  check('2 GB: the start box warns before the engine starts', WARN.test(await p.textContent('#overlay').catch(() => '')));
  await p.click('#go');
  await p.waitForFunction(() => !document.getElementById('go')?.offsetParent, null, { timeout: 15000 }).catch(() => {});
  check('the button goes on: the box closes, nothing is blocked', !(await p.locator('#go').isVisible().catch(() => false)));
  await p.close();
  p = await low.newPage();
  await p.addInitScript(() => Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => 2, configurable: true }));
  await p.goto(site.BASE);
  await p.waitForTimeout(3000);
  check('the next visit: told once, no warning', !WARN.test(await p.textContent('body')));
  for (const [name, gb] of [['4 GB', 4], ['no memory told', undefined]]) {
    const ctx = await browser.newContext();
    const q = await visit(gb, ctx);
    check(`${name}: no warning`, !WARN.test(await q.textContent('#overlay').catch(() => '')));
    await ctx.close();
  }
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'low memory check: all ok' : 'low memory check: FAILED');
process.exit(ok ? 0 : 1);
