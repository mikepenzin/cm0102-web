// The browser check of the limit of sent reports (web/README.md, "Send to the developer"): the 21st of a day is refused
// with a clear message, what the player wrote is there after a reload, and goes the next day.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/reportlimit-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${String(more).slice(0, 300)}` : ''}`); };
const site = await startDemoSite();
const browser = await chromium.launch();
try {
  const p = await (await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  await p.goto(site.BASE);
  await p.waitForSelector('#go');
  await p.waitForFunction(() => localStorage.getItem('cm0102-anon'));
  const codes = await p.evaluate(async () => {
    const out = [];
    for (let i = 0; i < 20; i++) out.push((await fetch('/api/report/send', { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1' },
      body: JSON.stringify({ note: `n ${i}`, log: ['x'], anon: localStorage.getItem('cm0102-anon') }) })).status);
    return out;
  });
  check('20 reports of a day are taken', codes.every((c) => c === 201), codes.join(' '));
  const openBox = async () => { await p.click('#help-open'); await p.click('#help-report-open'); await p.waitForSelector('#report[open]'); };
  const said = async () => { await p.waitForFunction(() => document.getElementById('report-state').classList.contains('bad') || /^Sent/.test(document.getElementById('report-state').textContent)); return p.textContent('#report-state'); };
  await openBox();
  await p.fill('#report-note', 'My long story');
  await p.click('#report-send');
  const words = await said();
  check('the 21st: a clear message', words === 'You sent 20 reports today, the most for one day, so this one was not sent. What you wrote is kept in this browser: open this box tomorrow and send it.', words);
  check('what was written stays in the box', await p.inputValue('#report-note') === 'My long story');
  if (SHOTS) await p.screenshot({ path: join(SHOTS, 'report-limit.png') });
  await p.type('#report-note', ', and more');
  await p.reload();
  await p.waitForSelector('#go');
  await openBox();
  check('after a reload it is in the box, with what was added', await p.inputValue('#report-note') === 'My long story, and more');
  // The next day, as the server answers then.
  let body = null;
  await p.route('**/api/report/send', (r) => { body = r.request().postDataJSON(); return r.fulfill({ status: 201, json: { key: 'k', token: null, saves: false } }); });
  await p.click('#report-send');
  check('the next day it goes', /^Sent/.test(await said()) && body.note === 'My long story, and more');
  await p.unroute('**/api/report/send');
  await p.reload();
  await p.waitForSelector('#go');
  await openBox();
  check('and the box is empty again', await p.inputValue('#report-note') === '');
  // A browser that keeps nothing says so.
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('full'); }; });
  await p.fill('#report-note', 'Another');
  await p.click('#report-send');
  check('storage blocked: the message says to copy it', /Copy what you wrote to keep it/.test(await said()), await p.textContent('#report-state'));
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close();
console.log(failed ? `report limit check: ${failed} failed` : 'report limit check: all ok');
process.exit(failed ? 1 : 0);
