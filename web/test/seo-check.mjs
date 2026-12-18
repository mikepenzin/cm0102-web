// The start screen with About under it (web/index.html #about; C194): on a laptop the start box is centred in the
// overlay as before and About starts below the overlay's visible height; on a phone the box is not pushed off.
// NODE_PATH=$(npm root -g) node web/test/seo-check.mjs
import { createRequire } from 'node:module';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const site = await startDemoSite({});
const browser = await chromium.launch();
let bad = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? `: ${extra}` : ''}`); if (!ok) bad++; };
const measure = (p) => p.evaluate(() => {
  const o = document.getElementById('overlay').getBoundingClientRect(), b = document.querySelector('#overlay > .box').getBoundingClientRect();
  const a = document.getElementById('about').getBoundingClientRect();
  return { oTop: o.top, oBottom: o.bottom, bTop: b.top, bBottom: b.bottom, aTop: a.top };
});
try {
  for (const [name, opts] of [['laptop', { viewport: { width: 1280, height: 800 } }], ['phone', { ...devices['iPhone 13'] }]]) {
    const ctx = await browser.newContext(opts);
    const p = await ctx.newPage();
    // 18 Dec 2026: while loading, checking the files or starting the engine (no #go yet) About must not be seen on its own.
    await p.addInitScript(() => {
      window.__aboutSeen = 0;
      const tick = () => {
        const a = document.getElementById('about');
        if (a && !document.getElementById('go') && getComputedStyle(a).visibility !== 'hidden') window.__aboutSeen++, window.__aboutWhy = document.getElementById('overlay').innerHTML.slice(0, 160);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await p.goto(site.BASE);
    await p.waitForSelector('#go');
    const early = await p.evaluate(() => ({ n: window.__aboutSeen, why: window.__aboutWhy }));
    check(`${name}: About is never seen before the start box is up`, early.n === 0, early.why ?? '');
    const m = await measure(p);
    const info = JSON.stringify(m);
    if (name === 'laptop') {
      check('laptop: the start box is centred in the overlay', Math.abs((m.bTop - m.oTop) - (m.oBottom - m.bBottom)) <= 2, info);
      check('laptop: About starts below the overlay\'s visible height', m.aTop >= m.oBottom - 1, info);
    } else {
      check('phone: the start box starts at the top of the overlay (not pushed down)', m.bTop - m.oTop < 40, info);
      check('phone: About is below the box', m.aTop >= m.bBottom, info);
    }
    check(`${name}: About is in the page and readable (one h1 of its own)`, await p.evaluate(() => document.querySelectorAll('#about h1').length === 1));
    // C204: About stays under the boxes a player reads, and goes only under the loading ones (the page's own drawing of a box).
    const seen = (html) => p.evaluate((h) => { const o = document.getElementById('overlay'), ab = document.getElementById('about'); o.style.display = ''; o.innerHTML = `<div class="box">${h}</div>`; o.append(ab); return getComputedStyle(ab).visibility; }, html);
    check(`${name}: About under "cannot run" stays`, await seen('<h1>This browser cannot run the game</h1><ul><li>x</li></ul>') === 'visible');
    check(`${name}: About under the moved-address box stays`, await seen('<p>Move your saves</p>') === 'visible');
    check(`${name}: About under "open in another tab" (spinner and text) stays`, await seen('<h1>Open</h1><p>text</p><div class="row"><i class="spin"></i>Waiting</div>') === 'visible');
    check(`${name}: About is hidden under "Checking the files…"`, await seen('<div class="row"><i class="spin"></i>Checking the files…</div>') === 'hidden');
    check(`${name}: About is hidden under the loading bar`, await seen('<h1>Loading</h1><div class="bar"><i id="bar-fill"></i></div><div class="small"></div>') === 'hidden');
    check(`${name}: About is hidden with no box yet`, await p.evaluate(() => { const o = document.getElementById('overlay'), ab = document.getElementById('about'); o.innerHTML = ''; o.append(ab); return getComputedStyle(ab).visibility; }) === 'hidden');
    await ctx.close();
  }
  // The served HTML read without the page's script (no html.js): About is visible.
  const nj = await browser.newContext({ javaScriptEnabled: false });
  const np = await nj.newPage();
  await np.goto(site.BASE);
  check('no script: About is visible in the served HTML', await np.evaluate(() => getComputedStyle(document.getElementById('about')).visibility).catch(() => 'visible') === 'visible');
  check('no script: the served HTML holds About text', (await np.textContent('#about')).includes('Questions'));
  await nj.close();
} finally { await browser.close(); await site.close?.(); }
console.log(bad ? `seo check: ${bad} failed` : 'seo check: all ok');
process.exit(bad ? 1 : 0);
