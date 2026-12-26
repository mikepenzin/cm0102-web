// Chrome's crash reports reach this server (stats.mjs crash, server.mjs Reporting-Endpoints): the real server behind a
// local https address (Chrome posts reports only to https), the game's page loaded in Playwright's full Chromium (its
// headless shell sends no reports), then the page's renderer crashed three ways: Page.crash (a crash, no reason), the
// renderer process killed (as a system kills it for memory: SIGKILL; Linux), and an out-of-memory crash of the
// JavaScript heap (reason oom). Each must arrive at POST /api/crash and be kept with its reason and visibility
// (research of 18 December 2026: no sudden stop had a crash report, docs/research/2026-12-18-sudden-stops.md).
//
//   NODE_PATH=$(npm root -g) node web/test/crashreport-check.mjs
//
// Needs Playwright's Chromium and openssl (a certificate of one day for localhost). About a minute. In no CI yet.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import https from 'node:https';
import http from 'node:http';
import { createApp } from '../server.mjs';
import { createStats } from '../stats.mjs';
import { CRASH_WORDS } from '../crashword.js';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');

let failed = 0;
const check = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); };

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-crashreport-'));
const gameDir = join(tmp, 'game'), buildDir = join(tmp, 'build');
mkdirSync(gameDir); mkdirSync(buildDir);
writeFileSync(join(gameDir, 'cm0102.exe'), 'MZ');
writeFileSync(join(tmp, 'm.tsv'), 'x\t2\tcm0102.exe\n');
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(tmp, 'k.pem'), '-out', join(tmp, 'c.pem'), '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });

const stats = createStats({});
const app = createApp({ yearInvite: false, gameDir, buildDir, manifestPath: join(tmp, 'm.tsv'), stats, adminToken: 'a-token-of-16-chars-or-more' });
await new Promise((r) => app.listen(0, '127.0.0.1', r));
const appPort = app.address().port;
// The https front: each request piped to the app as it came (its Host too, so the page names this address).
const front = https.createServer({ key: readFileSync(join(tmp, 'k.pem')), cert: readFileSync(join(tmp, 'c.pem')) }, (req, res) => {
  const up = http.request({ host: '127.0.0.1', port: appPort, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on('error', () => { res.writeHead(502); res.end(); });
  req.pipe(up);
});
await new Promise((r) => front.listen(0, 'localhost', r));
const site = `https://localhost:${front.address().port}`;

const browser = await chromium.launch({ channel: 'chromium', args: ['--ignore-certificate-errors', '--short-reporting-delay'] });
const crashes = () => (stats.data.crashes ?? []).filter((c) => c.type === 'crash');
async function crashOnce(name, how, want, again = false) {
  const before = crashes().length;
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const res = await page.goto(`${site}/?engine=jspi`, { waitUntil: 'domcontentloaded' });
  if (name === 'a crash') check(/api\/crash/.test(res.headers()['reporting-endpoints'] ?? ''), 'the game\'s page names the crash endpoint', res.headers()['reporting-endpoints']);
  // The page's own word (crashword.js): where Chromium takes it, the report has one of the list, and that this tab loaded it again.
  if (again) await page.reload({ waitUntil: 'domcontentloaded' });
  const takes = await page.evaluate(() => typeof window.crashReport?.initialize === 'function');
  await page.waitForTimeout(2500);
  await how(page, ctx);
  for (let i = 0; i < 60 && crashes().length === before; i++) await new Promise((r) => setTimeout(r, 1000));
  const c = crashes()[0];
  check(crashes().length > before && c.reason === want.reason && c.engine === 'jspi', `${name}: a crash report arrives, reason ${want.reason ?? 'none'}`,
    crashes().length > before ? JSON.stringify({ reason: c.reason, visibility: c.visibility, engine: c.engine, browser: c.browser }) : 'none in 60 s');
  if (c) check(takes ? Object.hasOwn(CRASH_WORDS, c.doing) && c.load === (again ? 'again' : 'first') : !c.doing, `${name}: what the page was doing${takes ? '' : ' (this browser takes no words)'}`, `${c.doing} ${c.load}`);
  await ctx.close().catch(() => {});
}
try {
  await crashOnce('a crash', async (page, ctx) => { (await ctx.newCDPSession(page)).send('Page.crash').catch(() => {}); }, { reason: null }, true);
  // Only this browser's renderers (its own list of processes, SystemInfo.getProcessInfo): never another check's.
  await crashOnce('the renderer killed', async () => {
    const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo');
    for (const p of processInfo.filter((x) => x.type === 'renderer')) { try { process.kill(p.id, 'SIGKILL'); } catch { /* gone */ } }
  }, { reason: null });
  await crashOnce('out of memory', async (page) => {
    page.evaluate(() => { const a = []; for (;;) a.push(new Array(1e7).fill(Math.random())); }).catch(() => {});
  }, { reason: 'oom' });
} finally {
  await browser.close();
  front.close(); app.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(failed ? `crash report check: ${failed} failed` : 'crash report check: all ok');
process.exit(failed ? 1 : 0);
