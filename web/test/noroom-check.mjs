// A save of the cloud that finds no room in this browser, on the page itself: fetched once however often the player looks at another tab, one line in Saved games
// with Try again, and once there is room it comes (account.js noRoom; loader.js roomText).
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/noroom-check.mjs [screenshot folder]
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ?? null, HERE = dirname(fileURLToPath(import.meta.url));
if (SHOTS) mkdirSync(resolve(SHOTS), { recursive: true });
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${(typeof more === 'string' ? more : JSON.stringify(more)).slice(0, 1500)}`}`); };
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-noroom-')), game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const files = { 'cm0102.exe': Buffer.from('MZ the game'), 'Data/staff.dat': Buffer.alloc(5000, 3) };
for (const [n, b] of Object.entries(files)) writeFileSync(join(game, n), b);
writeFileSync(join(tmp, 'manifest.tsv'), Object.entries(files).map(([n, b]) => `${createHash('sha256').update(b).digest('hex')}\t${b.length}\t${n}\n`).join(''));
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const PLAYER = { sub: '4000006', email: 'player@example.com', email_verified: true, name: 'Alex Player' }, NAME = 'From iPad.sav';
const store = await fakeS3(), google = await fakeGoogle();
google.user = PLAYER;
const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'z'.repeat(40), cloudUsers: [PLAYER.email], google: google.google, log: () => {} });
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), cloud, log: () => {} });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), bytes = fakeSaveBytes(11);
const key = `saves/${PLAYER.sub}/${Buffer.from(NAME).toString('base64url')}.gz`;
await s3.put(key, gzipSync(bytes), { type: 'application/gzip', metadata: { 'raw-size': bytes.length, saved: Date.now() - 86400e3 } });
const fetched = () => store.requests.filter((r) => r.startsWith('GET ') && r.includes(key.split('/')[2])).length;
const waitFor = async (what, fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 150)); } console.log(`  (waited ${ms} ms for ${what})`); return false; };
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block' });
  await ctx.addInitScript(() => {
    for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v);
    window.__toasts = [];
    new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.classList?.contains('toast')) window.__toasts.push(n.textContent); }).observe(document, { childList: true, subtree: true });
    window.__full = true;
  });
  // The browser's storage takes no save of the cloud while the disk is "full": the bytes come, and it says no, as Chromium does (QuotaExceededError with no words). A real
  // full disk: smalldisk-check.cjs.
  await ctx.route(/\/saves\.js(\?|$)/, async (r) => {
    const res = await r.fetch(), js = await res.text(), its = js.replace('export async function storeSaveStream(', 'async function storeReally(');
    if (its === js) check('saves.js has the function that this check stands in for', false);
    await r.fulfill({ response: res, body: `${its}\nexport async function storeSaveStream(FS, name, stream, more) { if (window.__hang === name) { await new Response(stream).arrayBuffer(); await new Promise(() => {}); } if (!window.__full) return storeReally(FS, name, stream, more); await new Response(stream).arrayBuffer(); throw new DOMException('', 'QuotaExceededError'); }\n` });
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(`${BASE}/auth/google/start?mode=page`);
  const started = (q) => q.waitForFunction(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); if (!window.__fake && document.getElementById('go')?.offsetParent) document.getElementById('go').click(); return window.__fake; }, null, { polling: 300, timeout: 60000 });
  await started(p);
  const SAID = /From iPad\.sav did not fit in this browser\. It is safe in the cloud\. Free some space on the disk, then press Try again in Saved games\./;
  const LAST = /From iPad\.sav did not fit in this browser last time\. It is safe in the cloud, and is tried again while you play\./;
  const said = () => p.evaluate(() => window.__toasts), log = () => p.textContent('#log');
  await waitFor('the message', async () => (await said()).some((x) => SAID.test(x)));
  check('no room for the cloud\'s save: a plain message says so, where it is, and what to do', (await said()).filter((x) => SAID.test(x)).length === 1, [await said(), (await log()).slice(-900)]);
  check('it was fetched once', fetched() === 1, fetched());
  const see = (hidden) => p.evaluate((h) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => h }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  for (let i = 0; i < 6; i++) { await see(i % 2 === 0); await p.waitForTimeout(700); }
  await p.evaluate((b) => window.Module.FS.writeFile('/user/Mine 2001-07-20.sav', new Uint8Array(b)), [...fakeSaveBytes(12)]);
  await p.waitForTimeout(6000);
  check('three looks at another tab and a save of the game later: still once, and the message came once', fetched() === 1 && (await said()).filter((x) => SAID.test(x)).length === 1, [fetched(), (await log()).slice(-1500)]);
  await p.click('#saves-open');
  check('Saved games has one line for it, with Try again', /^1 save from the cloud did not fit in this browser/.test(await p.textContent('#saves-room .msg > span')) && await p.isVisible('#saves-room [data-room-again]'), await p.textContent('#saves-notices'));
  check('and no word of 10 GB more, which is wrong here', /^2 saves, /.test(await p.textContent('#saves-space')) && !/allows/.test(await p.textContent('#saves-space')), await p.textContent('#saves-space'));
  if (SHOTS) await p.screenshot({ path: join(resolve(SHOTS), 'noroom.png') });
  // On a phone, in ten languages, also in a wide font: the line, its (i) and the button are two lines at most, and nothing is off the window.
  const narrow = {};
  for (const wide of [false, true]) {
    if (wide) await p.evaluate(() => { const s = document.createElement('style'); s.id = 'wide'; s.textContent = 'body, body * { font-family: "DejaVu Sans", Verdana, sans-serif !important; }'; document.head.append(s); });
    for (const [width, height] of [[375, 667], [667, 375]]) for (const l of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
      await p.setViewportSize({ width, height });
      await p.evaluate((code) => import('/i18n.js').then((m) => m.setLanguage(code)), l);
      const r = await p.evaluate(() => { const box = document.getElementById('saves-room').getBoundingClientRect(), b = document.querySelector('[data-room-again]'), at = b.getBoundingClientRect(), body = document.querySelector('#saves .dlg-body');
        return { high: Math.round(box.height), cut: at.right > box.right + 1 || b.scrollWidth > b.clientWidth + 1 || body.scrollWidth > body.clientWidth + 1 }; });
      if (r.high > 60 || r.cut) narrow[`${l} ${width}${wide ? ' wide' : ''}`] = r;
      if (SHOTS && l === 'de' && !wide) await p.screenshot({ path: join(resolve(SHOTS), `noroom-de-${width}.png`) });
    }
  }
  check('on a phone, in ten languages: two lines at most, and the button is whole', !Object.keys(narrow).length, narrow);
  await p.evaluate(() => { document.getElementById('wide').remove(); return import('/i18n.js').then((m) => m.setLanguage('en')); });
  await p.setViewportSize({ width: 1200, height: 800 });
  await p.click('#saves-room [data-room-again]');
  await waitFor('the second try', () => fetched() === 2);
  await waitFor('the button again', () => p.isEnabled('#saves-room [data-room-again]').catch(() => false));
  check('Try again with no room: one more try, and it says so again', fetched() === 2 && await waitFor('the message', async () => (await said()).filter((x) => SAID.test(x)).length === 2), await said());
  // The next visit: the start does not wait for it, says so, and it is tried once while the game runs.
  const before = fetched();
  // The stand-in's folder does not outlive the page: its files come back as a browser's storage gives them.
  const files2 = await p.evaluate(() => ['.cloud-sync.json', ...window.Module.FS.readdir('/user').filter((n) => n.endsWith('.sav'))].map((n) => { const b = window.Module.FS.readFile(`/user/${n}`); return [n, Array.from(typeof b === 'string' ? new TextEncoder().encode(b) : b)]; }));
  await ctx.route(/\/seed\/\d+$/, (r) => r.fulfill({ body: Buffer.from(files2[Number(r.request().url().split('/').pop())][1]) }));
  await ctx.addInitScript((l) => { window.__userSeedUrls = Object.fromEntries(l.map((n, i) => [`/user/${n}`, `/seed/${i}`])); }, files2.map(([n]) => n));
  await p.reload();
  await started(p);
  await waitFor('the word of it', async () => (await said()).some((x) => LAST.test(x)));
  check('the next visit: the game starts without fetching it, and says so', fetched() === before && (await said()).some((x) => LAST.test(x)), [fetched(), await said()]);
  await waitFor('the try while the game runs', () => fetched() === before + 1, 80000);
  await waitFor('the message', async () => (await said()).some((x) => SAID.test(x)));
  await see(true); await see(false);
  await p.waitForTimeout(2000);
  check('it is tried once while the game runs, and told as before', fetched() === before + 1 && (await said()).filter((x) => SAID.test(x)).length === 1, [fetched(), await said()]);
  await p.click('#saves-open');
  await p.evaluate(() => { window.__full = false; });
  await p.click('#saves-room [data-room-again]');
  await waitFor('the save', () => p.evaluate((n) => window.Module.FS.readdir('/user').includes(n), NAME));
  check('with room it comes, the line goes, and the list has it', await waitFor('the line to go', async () => !(await p.isVisible('#saves-room'))) && (await p.textContent('#saves-list')).includes('From iPad') && fetched() === before + 2, [fetched(), (await log()).slice(-900)]);
  check('and the cloud has it as it was', store.objects.has(key));
  // The same save played on here and on another device, the other's the later, and no room for it: the one here is in this browser only, and nothing calls it safe (review C635).
  await p.evaluate(() => { document.getElementById('saves-close').click(); window.__full = true; window.__toasts.length = 0; });
  await s3.put(`saves/${PLAYER.sub}/${Buffer.from('Both.sav').toString('base64url')}.gz`, gzipSync(fakeSaveBytes(21)), { type: 'application/gzip', metadata: { 'raw-size': fakeSaveBytes(21).length, saved: Date.now() + 3600e3 } });
  await p.evaluate((b) => window.Module.FS.writeFile('/user/Both.sav', new Uint8Array(b)), [...fakeSaveBytes(22)]);
  const ONLY = /The Both\.sav of your other device did not fit in this browser\. The one here is not in the cloud: do not delete it, and download it to be safe\./;
  await waitFor('the message', async () => (await said()).some((x) => ONLY.test(x)), 40000);
  check('no room for another device\'s version of a save that is here: the message says that the one here is not in the cloud, and not to delete it', (await said()).some((x) => ONLY.test(x)) && !(await said()).some((x) => /safe in the cloud/.test(x)), [await said(), (await log()).slice(-900)]);
  await p.click('#saves-open');
  check('Saved games has one line for it, not two, and none that says to keep the page open', /^1 save is not in the cloud$/.test((await p.textContent('#saves-room .msg > span')).trim()) && !(await p.isVisible('#saves-behind')) && !/keep this page open/.test(await p.getAttribute('#cloud-status', 'title') ?? ''), await p.textContent('#saves-notices'));
  check('nor does the row say that it goes to the cloud by itself', !/goes there by itself/.test(await p.evaluate(() => document.getElementById('saves-list').outerHTML)) && /do not delete it/.test(await p.evaluate(() => document.getElementById('saves-list').outerHTML)));
  if (SHOTS) await p.screenshot({ path: join(resolve(SHOTS), 'noroom-here.png') });
  // The try while the game runs closes the tab (an iPhone's memory): the next visit leaves the save in the cloud on this device, or each visit would end so (review C639).
  await p.close();
  const q = await ctx.newPage();
  await q.addInitScript((n) => { window.__hang = n; }, NAME);
  await q.goto(`${BASE}/`);
  await started(q);
  const mark = () => q.evaluate(() => JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null'));
  await waitFor('the try while the game runs', async () => (await mark())?.cloudTry === NAME, 80000);
  const last = await mark(), crashed = q.waitForEvent('crash', { timeout: 15000 }).then(() => true, () => false);
  (await ctx.newCDPSession(q)).send('Page.crash').catch(() => {});
  const did = await crashed, tries = fetched();
  await q.close().catch(() => {});
  const r = await ctx.newPage();
  await r.goto(`${BASE}/`);
  await r.waitForSelector('#go', { timeout: 30000 });
  const box = (await r.textContent('#overlay')).replace(/\s+/g, ' ');
  check('the tab closed while it was tried in play: the next visit says that it stays in the cloud here', did && last?.cloudTry === NAME && last.game === true && box.includes(`${NAME} stays in the cloud on this device for now`), [last, box.slice(0, 400)]);
  await started(r);
  await r.waitForTimeout(65000);
  check('and does not try it again, nor say that it will', fetched() === tries && !(await r.evaluate(() => window.__toasts)).some((x) => /is tried again while you play/.test(x)) && /stays in the cloud on this device/.test(await r.textContent('#log')), [fetched(), tries, await r.evaluate(() => window.__toasts)]);
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
server.close(); store.close(); google.close();
console.log(failed ? `no room check: ${failed} failed` : 'no room check: all ok');
process.exit(failed ? 1 : 0);
