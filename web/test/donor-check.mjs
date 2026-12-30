// The second game of Add leagues against an ordinary new game on the real page: the same divisions, with the same clubs
// (docs/research/2026-12-23-add-leagues-stage2.md). With the real engine; makes two saves of a season and compares them.
//
//   NODE_PATH=$(npm root -g) node web/test/donor-check.mjs <build-web folder> <game folder> <start season> <out folder> <nation id>...
//
// 1. The page as a player opens it: a new game with every league and Arsenal, clicked by the engine's test script, saved on its first news.
// 2. The run of leaguesrun.js in a page of the same server: the donor with these nations.
// 3. tools/research/merge_leagues/check_divisions.py; and the log of the ordinary game holds no line that enginelog.js would refuse.
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { wrongLines } from '../enginelog.js';
import { createApp } from '../server.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), TOOLS = join(ROOT, 'tools', 'research', 'merge_leagues');
const [build, game, season, out, ...nations] = process.argv.slice(2);
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const app = createApp({ yearInvite: false, gameDir: resolve(game), buildDir: resolve(build), manifestPath: join(ROOT, 'tools', 'clean_files', 'manifest.tsv') });
const server = createServer((q, r) => {                                         // the page's modules that no page links yet
  const p = q.url.split('?')[0];
  if (p === '/bare') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!doctype html><title>bare</title>'); return; }
  if (['/leaguesrun.js', '/leaguesworker.js', '/enginelog.js'].includes(p)) { r.writeHead(200, { 'Content-Type': 'text/javascript' }); r.end(readFileSync(join(HERE, '..', p))); return; }
  app.emit('request', q, r);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`, env = { ...process.env, START: '217 285' };
const steps = execFileSync('python3', [join(TOOLS, 'make_game.py'), 'x', 'x', '--print', '--click', '592 155'], { env }).toString().trim().split('\n').pop();
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.exposeFunction('keepFile', (name, b64) => writeFileSync(join(out, name), Buffer.from(b64, 'base64')));
  const keep = `window.keep = async (n, b) => window.keepFile(n, (await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(new Blob([b])); })).split(',')[1]);`;
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log(`page error: ${e.message}`));
  await p.addInitScript(({ s, y }) => {
    localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-stats', 'no');
    localStorage.setItem('cm0102-news-seen', '9999-12-31');
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1', RECOMP_START_SEASON: y, RECOMP_SAVE_AFTER_DAYS: '0' }); });
    } });
  }, { s: steps, y: season });
  await p.goto(BASE); await p.evaluate(keep);
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 60000 }).catch(async (e) => { await p.screenshot({ path: join(out, 'start.png') }); throw e; });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  const text = () => p.evaluate(() => document.getElementById('log')?.textContent ?? '').catch(() => '');
  const saved = await p.waitForFunction(() => /recomp: saved .*samesave\.sav/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 1500000, polling: 2000 }).then(() => true, () => false);
  const log = await text(); writeFileSync(join(out, 'ordinary.log'), log);
  check('an ordinary new game on the page is saved', saved, saved ? '' : log.split('\n').slice(-3).join(' / '));
  if (saved) await p.evaluate(async () => { const s = (await (await import('/vault.js')).savesInStorage()).find((x) => x.name === 'samesave.sav'); await window.keep('ordinary.sav', await s.blob()); });
  await p.screenshot({ path: join(out, 'ordinary.png') });
  await p.close();
  const bad = wrongLines(log); check('and its log has no line that a second game would be refused for', !bad.length, bad.slice(0, 4).join(' / '));

  const q = await ctx.newPage(); await q.goto(`${BASE}/bare`); await q.evaluate(keep);
  const why = await q.evaluate(async ({ nations, season }) => {
    const { donorRun } = await import('/leaguesrun.js'), { pickEngine } = await import('/engine.js'), info = await (await fetch('/files.json')).json();
    try { await window.keep('donor.sav', (await donorRun(info, pickEngine(info), { nations, season, rules: true })).donor); return ''; } catch (e) { return e.message; }
  }, { nations: nations.map(Number), season: +season });
  check('the second game is made', !why, why);
  if (saved && !why) {
    const r = spawnSync('python3', [join(TOOLS, 'check_divisions.py'), join(out, 'donor.sav'), join(out, 'ordinary.sav'), ...nations], { encoding: 'utf8' });
    console.log(r.stdout.trim() + r.stderr); check('the same divisions with the same clubs', r.status === 0);
  }
} finally { await browser.close(); server.close(); }
console.log(ok ? 'donor check: all ok' : 'donor check: FAILED');
process.exit(ok ? 0 : 1);
