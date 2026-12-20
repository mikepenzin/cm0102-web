// The early-access lock of a game option with the real engine (settings.js applyLocks, options.c options_lock): a
// player who is not a Club Legend gets the option at the browser's default while it is early, whatever they kept. The
// Bosman Edition 0.8.0 made any_club_finances its own, on by default on the desktop; in the browser it is still a
// Patches option in early access ('any-club-finances'), so its default there stays off (the owner's ruling of
// 7 December 2026) and the lock gives off. Two starts: nothing kept (settings.txt without the line), and Off kept.
//
//   NODE_PATH=$(npm root -g) node web/test/locks-check.mjs <build-web folder> <game folder>
//
// Needs Playwright, a browser build of the engine (web/README.md, step 4) and the game files of
// tools/clean_files/manifest.tsv.
import { createRequire } from 'node:module';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? '');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const later = new Date(Date.now() + 30 * 86400e3).toISOString().slice(0, 10);
// A member who is not a Club Legend, the option still early (locked for them).
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'member@example.com', cloud: false, level: 'member' },
  early: { legend: false, features: { 'game-options': later, 'any-club-finances': later } },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };

const browser = await chromium.launch();
try {
  for (const [what, kept] of [['nothing kept', null], ['Off kept', { any_club_finances: 'off' }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const p = await ctx.newPage();
    p.on('dialog', (d) => d.accept());
    await p.goto(BASE);
    await p.evaluate((k) => {
      localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31');
      localStorage.setItem('cm0102-stats', 'no');
      if (k) localStorage.setItem('cm0102-game-options', JSON.stringify(k));
    }, kept);
    await p.reload();
    await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    const log = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
    await p.waitForFunction(() => /any_club_finances locked \(early access\)/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 })
      .catch(() => {});
    check(`${what}: the page locked any_club_finances`, /any_club_finances locked \(early access\)/.test(await log()));
    // The engine takes the lock when the game next waits for the player (web_options.c apply_locks).
    await p.waitForFunction(() => /recomp: settings: any_club_finances locked, at its default/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 })
      .catch(() => {});
    check(`${what}: the engine took the lock`, /recomp: settings: any_club_finances locked, at its default/.test(await log()));
    const value = await p.evaluate(() => {
      const line = String(window.Module.ccall('rt_web_options', 'string', [], [])).split('\n').find((l) => l.startsWith('any_club_finances='));
      return line ? line.slice(line.indexOf('=') + 1) : null;
    });
    check(`${what}: the locked any_club_finances is off`, value === 'off', `engine says ${value}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'locks check: all ok' : 'locks check: FAILED');
process.exit(ok ? 0 : 1);
