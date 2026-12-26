// The screen options attribute_display and hidden_attributes together, with the real engine in the page: Nwankwo Kanu's
// profile from start.sav. As stars, the stars of all four columns are 7 pixels high; as numbers there are none; off, the
// 4th column is not there and the other three are wider (stars of 8 pixels). The options are kept in the browser, as a returning player's (gameoptions.js).
//
//   FIXTURES_DIR=<folder with start.sav> NODE_PATH=$(npm root -g) node web/test/screen-options-check.mjs <build-web folder>
//        <game folder> [picture folder]
//
// Needs Playwright, a browser build of the engine (web/README.md, step 4), the game files of tools/clean_files/manifest.tsv
// and the test saves of tests/fixtures/fixtures.py. The native twin is tests/smoke/hidden_stars_run.py.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? ''), shots = process.argv[4] ? resolve(process.argv[4]) : null;
if (shots) mkdirSync(shots, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const save = readFileSync(join(process.env.FIXTURES_DIR ?? join(process.env.HOME, 'fixtures'), 'start.sav')).toString('base64');

const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };

// The runtime's test script (user32.c), widescreen positions: the first start's settings screen, Load Game with the one
// save, then Find, Player, Kanu; the last step writes the picture, which tells that the screen is there.
const LOAD = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '1000 click 443 322', '4000 click 712 342', '5000 click 1128 764', 'wait first-news 600000'];
const PROFILE = [...LOAD, '1000 click 72 400', '2500 click 180 444', '6000 type Kanu', '8000 press return', '11500 click 288 277', '15000 dump /user/shot.bmp'];
const CASES = [
  ['numbers', {}], ['numbers, 4th column', { hidden_attributes: 'on' }],
  ['stars', { attribute_display: 'stars' }], ['stars, 4th column', { attribute_display: 'stars', hidden_attributes: 'on' }],
];

// The heights of the stars of each column: the first seven rows (the native check's places, 1280 by 800).
const FOUR = [[389, 434], [629, 674], [872, 1012], [1190, 1246]], THREE = [[423, 500], [775, 860], [1135, 1220]];
function starHeights(bmp, columns) {
  const at = bmp.readUInt32LE(10), w = bmp.readInt32LE(18), hh = bmp.readInt32LE(22), h = Math.abs(hh), bpp = bmp.readUInt16LE(28) / 8, stride = Math.ceil((w * bpp) / 4) * 4;
  const star = (x, y) => { const i = at + (hh > 0 ? h - 1 - y : y) * stride + x * bpp; return Math.max(bmp[i + 1], bmp[i + 2]) > 150 && bmp[i] < 100; };
  return columns.map(([x0, x1]) => [...new Set(Array.from({ length: 7 }, (_, row) => {
    const y0 = Math.round(236 + 22.55 * row), ys = [];
    for (let y = y0; y <= y0 + 22; y++) for (let x = x0; x < x1; x++) if (star(x, y)) { ys.push(y); break; }
    return ys.length ? ys.at(-1) - ys[0] + 1 : 0;
  }))]);
}

const browser = await chromium.launch();
try {
  for (const [name, options] of CASES) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...me, user: { ...me.user, options } }) }));
    await ctx.addInitScript((s) => {
      localStorage.setItem('cm0102-tour-seen', '1');
      localStorage.setItem('cm0102-news-seen', '9999-12-31');
      localStorage.setItem('cm0102-stats', 'no');
      let mod;
      Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
        mod = m;
        if (m && Array.isArray(m.preRun)) m.preRun.push(() => { Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1' }); });
      } });
    }, PROFILE.join('; '));
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('dialog', (d) => d.accept());
    await p.goto(BASE);
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 });
    await p.evaluate((b64) => window.Module.FS.writeFile('/user/start.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), save);
    const there = await p.waitForFunction(() => window.Module.FS.analyzePath('/user/shot.bmp').exists, null, { timeout: 300000, polling: 500 }).then(() => true, () => false);
    const slug = name.replace(/[^a-z0-9]+/gi, '-');
    if (shots) { await p.locator('#canvas').screenshot({ path: join(shots, `${slug}.png`) }); writeFileSync(join(shots, `${slug}.log`), await p.evaluate(() => document.getElementById('log')?.textContent ?? '')); }
    check(`${name}: the screen came`, there);
    if (there) {
      await p.waitForTimeout(500);
      const bmp = Buffer.from(await p.evaluate(() => { const d = window.Module.FS.readFile('/user/shot.bmp'); let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(s); }), 'base64');
      const got = JSON.stringify(starHeights(bmp, options.hidden_attributes ? FOUR : THREE));
      if (options.attribute_display !== 'stars') check(`${name}: numbers, as high as each other`, new Set(JSON.parse(got).flat()).size === 1 && !/^\[\[[0-8]\]/.test(got), got);
      else if (options.hidden_attributes) check(`${name}: the stars of the four columns are one size`, got === '[[7],[7],[7],[7]]', got);
      else check(`${name}: the stars of the three columns are one size`, got === '[[8],[8],[8]]', got);
    }
    check(`${name}: no page errors`, errors.length === 0, errors.join('; '));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'screen options check: all ok' : 'screen options check: FAILED');
process.exit(ok ? 0 : 1);
