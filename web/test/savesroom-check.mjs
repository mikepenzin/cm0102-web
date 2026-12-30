// The room of the list in Saved games on a phone (web/README.md, "Saved games on a small screen"): with three saves and every
// message that can stand over the list, its head and a whole row are in view without scrolling, sideways and upright, in every
// language; the messages take two lines at most until they are opened.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/savesroom-check.mjs [screenshot folder]
// --measure: only the numbers, on any version of the page (a copy of this file in its web/test).
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), MEASURE = args.includes('--measure'), SHOTS = args.find((a) => !a.startsWith('--')) ?? null;
if (SHOTS) mkdirSync(resolve(SHOTS), { recursive: true });
const HERE = dirname(fileURLToPath(import.meta.url));
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${(typeof more === 'string' ? more : JSON.stringify(more)).replace(/\s+/g, ' ').slice(0, 900)}`}`); };

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-room-')), game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const files = { 'cm0102.exe': Buffer.from('MZ the game'), 'Data/staff.dat': Buffer.alloc(5000, 3) };
for (const [n, b] of Object.entries(files)) writeFileSync(join(game, n), b);
writeFileSync(join(tmp, 'manifest.tsv'), Object.entries(files).map(([n, b]) => `${createHash('sha256').update(b).digest('hex')}\t${b.length}\t${n}\n`).join(''));
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const PLAYER = { sub: '4000005', email: 'player@example.com', email_verified: true, name: 'Alex Player' };
const store = await fakeS3(), google = await fakeGoogle();
google.user = PLAYER;
const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'z'.repeat(40), cloudUsers: [PLAYER.email], google: google.google, log: () => {}, price: '$5 a month', storeTtl: 0 });
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), cloud, log: () => {} });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();
const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'], SIZES = { 'small phone sideways': [667, 375], 'phone sideways': [844, 390], 'small phone upright': [375, 667] };

async function open({ signIn = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: SHOTS ? 2 : 1,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' });
  ctx.setDefaultTimeout(20000);
  await ctx.addInitScript(() => { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v);
    if (navigator.storage) navigator.storage.persist = async () => false; });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(signIn ? `${BASE}/auth/google/start?mode=page` : BASE);
  await p.waitForFunction(() => {                                              // the start box, whenever it comes, under whatever is open
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    if (!window.__fake && document.getElementById('go')?.offsetParent) document.getElementById('go').click();
    return window.__fake;
  }, null, { polling: 300 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { for (const n of window.Module.FS.readdir('/user')) if (/\.sav$/.test(n)) window.Module.FS.unlink(`/user/${n}`); });
  return p;
}
const write = (p, names) => p.evaluate(([l, bytes]) => { for (const n of l) window.Module.FS.writeFile(`/user/${n}`, new Uint8Array(bytes)); }, [names, [...fakeSaveBytes(12)]]);
const SAVES = ['Leeds 2001-07-14.sav', 'Everton 2003-02-08.sav', 'Harbour City 2004-05-19.sav'];
const again = async (p) => { await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); }); await p.waitForTimeout(150); };
// What is in view, nothing scrolled: the head of the table (a phone upright has cards, no head), the rows that are whole, and
// the lines and height of what stands between the tabs and the list.
const room = (p) => p.evaluate(() => {
  const dialog = document.getElementById('saves'), list = document.getElementById('saves-list'), body = dialog.querySelector('.dlg-body');
  body.scrollTop = 0; list.scrollTop = 0; dialog.scrollTop = 0;
  const clip = [list, body, dialog].map((e) => e.getBoundingClientRect()), top = Math.max(0, ...clip.map((r) => r.top)), bottom = Math.min(innerHeight, ...clip.map((r) => r.bottom));
  const head = list.querySelector('tr:has(> th)'), rows = [...list.querySelectorAll('tr:has(> td)')], h = head?.getBoundingClientRect();
  const under = Math.max(top, h?.height ? h.bottom : 0), whole = (r) => r.height > 0 && r.top >= top - 1 && r.bottom <= bottom + 1;
  const messages = ['saves-reload', 'saves-behind', 'saves-elsewhere', 'saves-notices'].map((id) => document.getElementById(id)).filter((e) => e?.offsetParent && !e.parentElement.closest('#saves-notices'));
  const tabs = new Set([...dialog.querySelectorAll('.tabs [role="tab"]')].filter((t) => t.offsetParent).map((t) => Math.round(t.getBoundingClientRect().top))).size;
  const strip = dialog.querySelector('.tabs'), cut = strip.scrollWidth > strip.clientWidth + 1;
  return { tabs, cut, head: !h?.height || whole(h), rows: rows.filter((r) => whole(r.getBoundingClientRect()) && r.getBoundingClientRect().top >= under - 1).length,
    list: Math.round(list.getBoundingClientRect().top), messages: Math.round(messages.reduce((n, e) => n + e.getBoundingClientRect().height, 0)), wide: body.scrollWidth > body.clientWidth + 1 };
});
const speak = (p, l) => p.evaluate((code) => import('/i18n.js').then((m) => m.setLanguage(code)), l);
const slug = (s) => s.replace(/\W+/g, '-');
// Each state in this machine's font and in a wide one (a phone or a player's setting may have it; CI's machine does).
async function measure(p, state) {
  await measureIn(p, state);
  await p.evaluate(() => { const s = document.createElement('style'); s.id = 'wide'; s.textContent = 'body, body * { font-family: "DejaVu Sans", Verdana, sans-serif !important; }'; document.head.append(s); });
  await measureIn(p, `${state}, wide font`);
  await p.evaluate(() => document.getElementById('wide').remove());
}
async function measureIn(p, state) {
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    await p.setViewportSize({ width, height });
    const got = {};
    for (const l of LANGS) {
      await speak(p, l);
      await again(p);
      got[l] = await room(p);
      if (SHOTS && ['en', 'de', 'fr'].includes(l)) await p.screenshot({ path: join(resolve(SHOTS), `${slug(state)}-${slug(size)}-${l}.png`) });
    }
    const all = Object.entries(got), bad = all.filter(([, r]) => !r.head || r.rows < 1 || r.wide), least = Math.min(...all.map(([, r]) => r.rows));
    const span = (k) => `${Math.min(...all.map(([, r]) => r[k]))} to ${Math.max(...all.map(([, r]) => r[k]))}`;
    console.log(`     ${state}, ${size} (${width} x ${height}): whole rows ${least} at least; the list begins at ${span('list')} px; the messages ${span('messages')} px high`);
    if (!MEASURE) {
      check(`${state}, ${size}: the head of the list and a whole row are in view, in ten languages`, !bad.length, Object.fromEntries(bad));
      check(`${state}, ${size}: the messages are two lines at most`, all.every(([, r]) => r.messages <= 105), got);
      check(`${state}, ${size}: the seven tabs are ${width > 480 ? 'one line' : 'two lines'} at most`, all.every(([, r]) => r.tabs <= (width > 480 ? 1 : 2) && !r.cut), got);
    } else if (bad.length) console.log(`     no whole row, or no head: ${bad.map(([l]) => l).join(' ')}`);
  }
  await speak(p, 'en');
}
try {
  {
    const p = await open({ signIn: false });
    await write(p, SAVES.slice(0, 1));
    await measure(p, 'signed out, one save');
    await write(p, SAVES);
    await measure(p, 'signed out');
    await p.context().close();
  }
  const p = await open();
  await write(p, SAVES);
  await p.waitForFunction((n) => { document.getElementById('saves-open').click(); return document.querySelectorAll('#saves-list td.cloud').length >= n && !/Not yet|On its way/.test(document.getElementById('saves-list').innerText); }, SAVES.length, { timeout: 30000, polling: 1000 });
  await measure(p, 'all in the cloud');
  const notes = ['Newcastle United 2002-11-30.sav', 'Sheffield Wednesday 2005-01-02.sav', 'Oud-Heverlee Leuven 2006-10-21.sav'];
  await p.evaluate(async (l) => { for (const [i, n] of l.entries()) await fetch(`/api/saves/${encodeURIComponent(n)}?unsent`, { method: 'POST', headers: { 'x-cm': '1', 'content-type': 'application/json' },
    body: JSON.stringify({ device: `otherphone-000000${i}`, deviceName: i ? 'Android (Samsung Internet)' : 'iPhone (Safari)', saved: Date.now() }) }); }, notes);
  await write(p, SAVES.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#cloud-status[data-state="elsewhere"]:not([hidden])'), null, { timeout: 30000 });
  await p.waitForFunction(() => document.getElementById('saves-behind').hidden, null, { timeout: 30000 });
  await measure(p, 'three notes');
  // This device's own save cannot go up, and the cloud has two of the preview.
  await p.route(/\/api\/saves\/[^?]+(\?direct|$)/, (r) => (r.request().method() === 'GET' ? r.continue() : r.fulfill({ status: 503, contentType: 'application/json', body: '{}' })));
  await p.route(/\/api\/saves$/, async (r) => { const res = await r.fetch(), j = await res.json();
    await r.fulfill({ response: res, json: { ...j, saves: [...j.saves, { name: 'Preview one.sav', etag: '"P1"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.9', newer: true }, { name: 'Preview two.sav', etag: '"P2"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.8', newer: true, withdrawn: true }] } }); });
  await write(p, SAVES.slice(0, 2));
  await p.waitForFunction(() => !document.getElementById('saves-behind').hidden && document.querySelector('[data-newer], [data-fold="newer"]'), null, { timeout: 30000 });
  await measure(p, 'notes, two unsent here, two of the preview');
  if (!MEASURE) {
    await again(p);
    const shown = () => p.evaluate(() => Object.fromEntries(['reload', 'behind', 'more', 'elsewhere', 'newer'].map((k) => [k, Boolean(document.getElementById(`saves-${k}`).offsetParent)])));
    const small = async (fold) => p.evaluate((f) => { const r = document.querySelector(`[data-fold="${f}"]`)?.getBoundingClientRect(); return r ? Math.round(r.height) : 0; }, fold);
    check('three kinds of messages: this device\'s own first, whole, and one line for the others', JSON.stringify(await shown()) === JSON.stringify({ reload: false, behind: true, more: true, elsewhere: false, newer: false })
      && /^2 saves are not in the cloud yet: keep this page open/.test(await p.locator('#saves-behind .msg > span').first().textContent()) && (await p.textContent('#saves-more')).trim() === '2 more messages' && await small('more') >= 44, await shown());
    await p.tap('[data-fold="more"]');
    const all = await p.textContent('#saves-notices');
    check('opened, it has each save with its device, that other saves still upload, and the preview\'s with their Download', notes.every((n) => all.includes(n)) && all.includes('This does not stop your other saves from uploading.')
      && await p.locator('#saves-newer [data-newer-download]').count() === 2 && await p.locator('#saves-elsewhere .unfolded [data-note-hide]').count() === 3 && !(await room(p)).wide, all);
    if (SHOTS) for (const [n, [width, height]] of Object.entries(SIZES)) { await p.setViewportSize({ width, height }); await p.screenshot({ path: join(resolve(SHOTS), `opened-${slug(n)}.png`) }); }
    await again(p);
    check('and it is folded at the next opening of the window', !(await shown()).elsewhere && await p.getAttribute('[data-fold="more"]', 'aria-expanded') === 'false');
    check('what stood over the list is under it: the text, Install the game', await p.evaluate(() => { const y = (id) => document.getElementById(id).getBoundingClientRect().top; return y('saves-intro') > y('saves-list') && (document.getElementById('saves-install').hidden || y('saves-install') > y('saves-list')); }));
  }
  await p.unroute(/\/api\/saves$/);
  await p.route(/\/api\/saves$/, (r) => r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'reload', game: '9.9.9' }) }));
  await write(p, SAVES.slice(0, 1));
  await p.waitForFunction(() => !document.getElementById('saves-reload').hidden, null, { timeout: 90000 });
  await measure(p, 'all of them and Reload to sync');
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
server.close(); store.close(); google.close();
console.log(failed ? `saves room check: ${failed} failed` : MEASURE ? 'saves room check: measured' : 'saves room check: all ok');
process.exit(failed ? 1 : 0);
