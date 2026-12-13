// The same game with the old sleep and the one-timer sleep (docs/research/idle-memory-growth.md, section 6): the real
// engine in the browser plays the same-save check's run (tests/smoke/smoke_run.py: -seed 1, RECOMP_FIXED_CLOCK=1, a new
// game, Go on Holiday, RECOMP_SAVE_AFTER_DAYS) and the save the runtime writes is kept for each run.
//
//   NODE_PATH=$(npm root -g) [DAYS=14] node samegame_probe.mjs <build-web folder> <game folder> <out folder> <name>[=<query>] ...
//   e.g. old=ticksleep=0 again=ticksleep=0 tick=     then compare the .sav files with compare_saves.py
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
const REPO = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { createApp } = await import(`${REPO}/web/server.mjs`);
const { createStats } = await import(`${REPO}/web/stats.mjs`);
const { chromium } = createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright');
const build = resolve(process.argv[2]), game = resolve(process.argv[3]), out = resolve(process.argv[4]), runs = process.argv.slice(5).map((r) => r.split(/=(.*)/s));
const DAYS = process.env.DAYS ?? '14';
mkdirSync(out, { recursive: true });
const server = createApp({ gameDir: game, buildDir: build, manifestPath: join(REPO, 'tools/clean_files/manifest.tsv'), stats: createStats({ log: () => {} }), statsMode: 'optout' });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const W = (x) => Math.floor(x * 1280 / 800), H = (y) => Math.floor(y * 800 / 600), c = (ms, x, y) => `${ms} click ${W(x)} ${H(y)}`;
const SCRIPT = ['wait screen:0x823950 600000', c(8200, 522, 272), c(8500, 662, 524), 'wait setup', c(2500, 277, 177), 'wait leagues',
  c(2500, 705, 572), 'wait typing', '1000 type Test', c(3000, 560, 310), '4000 type Smoke', c(7000, 705, 572), 'wait screen:0x821900',
  c(1000, 705, 572), 'wait screen:0x822260', c(1000, 155, 163), 'wait screen:0x454900', c(1000, 722, 14), 'wait screen:0x822aa0',
  c(1000, 705, 572), 'wait screen:0x81ff10', c(1000, 705, 572), 'wait first-news 1500000', `5000 click ${W(45)} ${H(165)}`, 'wait popup',
  '1000 click 199 474', 'wait screen:0x6b2d80', c(1000, 705, 572)].join('; ');
async function play([name, query = '']) {
  const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyExperimentalJSPI'] });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.addInitScript(({ s, days }) => {
      window.__sleepTimers = 0; window.__ticks = 0;
      const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if ((ms ?? 0) <= 4) window.__sleepTimers++; return st(f, ms, ...a); };
      const si = window.setInterval; window.setInterval = (f, ms, ...a) => si(ms === 4 ? () => { window.__ticks++; f(); } : f, ms, ...a);
      let mod;
      Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
        mod = m;
        if (m && Array.isArray(m.preRun)) m.preRun.push(() => {
          Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1', RECOMP_SAVE_AFTER_DAYS: days, RECOMP_IDLE_COUNT: '1' });
          m.arguments.push('-seed', '1');
        });
      } });
      localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off');
    }, { s: SCRIPT, days: DAYS });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/?vault=0${query ? `&${query}` : ''}`);      // vault=0: the save stays in memory, where this probe reads it
    await p.waitForSelector('#go, #canvas[data-engine="1"], #whatsnew[open]', { timeout: 600000 });
    if (await p.locator('#whatsnew[open]').isVisible().catch(() => false)) await p.click('#whatsnew-ok');
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    const t0 = Date.now();
    const size = () => p.evaluate(() => { try { return window.Module.FS.stat('/user/samesave.sav').size; } catch { return 0; } });
    let last = -1;
    for (;;) {                                           // the save is there and no longer grows
      await new Promise((r) => setTimeout(r, 5000));
      const n = await size();
      if (n > 0 && n === last) break;
      last = n;
      if (Date.now() - t0 > 3600000) throw new Error(`${name}: no save after an hour`);
    }
    const b64 = await p.evaluate(() => { const u = window.Module.FS.readFile('/user/samesave.sav'); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); });
    writeFileSync(join(out, `${name}.sav`), Buffer.from(b64, 'base64'));
    const info = await p.evaluate(() => ({ sleepTimers: window.__sleepTimers, ticks: window.__ticks, main: (document.getElementById('log')?.textContent ?? '').split('\n').find((l) => /page: main\(/.test(l)) }));
    writeFileSync(join(out, `${name}.log`), await p.evaluate(() => document.getElementById('log')?.textContent ?? ''));
    console.log(JSON.stringify({ name, query, bytes: last, seconds: Math.round((Date.now() - t0) / 1000), ...info }));
  } finally { await browser.close().catch(() => {}); }
}
await Promise.all(runs.map(play));
server.close();
