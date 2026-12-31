// Nothing of a feature that is not released shows, and all of it shows once it is (web/README.md, "Levels and early access"):
// for EVERY key of features.js, on the page as a Club Legend sees it. The list is features.js's own: a new key with no place
// in PLACES (feature-places.mjs) fails here, and a new option of the game (its key on its row in settings.js GROUPS) is covered by itself.
//
// 1. A page where nothing new is released: every place of every key is empty, no badge and no locked line shows, and the
//    engine has the lock of each such option (rt_web_option_lock).
// 2. For each key by itself, everything else open: its place is empty, no badge or locked line stands in for it, and no
//    heading, button or tab with its name is left; then it is released, with no reload, and its place shows it.
// 3. An admin sees a feature that is not released, with the badge "Not released".
// The stand-in site and engine; /api/me is played by a route. Needs the checks' build and Playwright:
//   node web/build-app.mjs --check, then NODE_PATH=$(npm root -g) node web/test/release-check.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { crashTab } from './crash-tab.mjs';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, RELEASED_BEFORE } from '../features.js';
import { createOnline as createRelay } from '../online.mjs';
import { signPass } from '../onlinepass.mjs';
import { INVITE_KEY } from '../yearcard.js';
import { appIn } from '../server.mjs';
import { startDemoSite } from './demo-site.mjs';
import { KEYS, OPTIONS, PLACES, SURFACES, giveFiles, lockOf, seen, shut, toGame, traces, wait } from './feature-places.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const appDir = join(HERE, '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const titleOf = (key) => FEATURES.find((f) => f.key === key).title ?? '';

check('every key of features.js has its place in this check', KEYS.every((k) => PLACES[k]), KEYS.filter((k) => !PLACES[k]).join(', '));
check('every place is a key of features.js', Object.keys(PLACES).every((k) => KEYS.includes(k)), Object.keys(PLACES).filter((k) => !KEYS.includes(k)).join(', '));

// ---- The site. ----
const SECRET = 'release-check-secret', origins = [];
const relay = createRelay({ secret: SECRET, origins, trustProxy: false, pc: { address: '203.0.113.7', arm: 'https://pc.example.com', armSeconds: 600 }, log: () => {} });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
const site = await startDemoSite({ appDir, yearInvite: true, polls: true, online: `http://127.0.0.1:${relay.server.address().port}` });
origins.push(site.BASE);
const DAY = '2026-12-24T12:00:00Z';                         // in the days of the year story
const me = (early = {}, user = {}) => ({ auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30,
  user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, admin: false, since: '2026-11-01T08:00:00.000Z', shown: { tour: true, news: '9999' }, ...user },
  preview: { url: 'https://preview.example.com', game: '9.9.9', since: '2026-12-08T10:00:00.000Z' }, early: { legend: true, features: {}, opened: {}, released: {}, hidden: [], ...early } });

const browser = await chromium.launch();
async function open(who, dev = { viewport: { width: 1280, height: 900 } }, { start = true, saved = false } = {}) {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', ...dev }), at = { me: who };
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(at.me) }));
  await ctx.route('**/api/saves**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [], used: 0 }) }));
  await ctx.route('**/api/careers**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"off":true}' }));
  await ctx.route('**/api/online/host-pass', (r) => r.fulfill({ json: { pass: signPass(SECRET, 'host'), expireSeconds: 3600 } }));
  await ctx.addInitScript((t) => { const now = Date.now, off = t - now(); Date.now = () => now() + off; }, Date.parse(DAY));
  await ctx.addInitScript(([s, INVITE_KEY]) => { for (const [k, v] of Object.entries({ 'cm0102-tour-seen': '1', 'cm0102-news-seen': '9999-12-31', 'cm0102-draw-seen': '1', 'cm0102-poll:2026-12-online-worlds': 'seen', ...(s ? {} : { [INVITE_KEY]: '1' }) })) localStorage.setItem(k, v); }, [saved, INVITE_KEY]);
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(site.BASE);
  if (start) await toGame(p);
  // The page draws again from a new answer of /api/me, as after a sign-in; done when the rule of the hidden keys is the new one.
  const as = async (next, hidden = next.early.hidden) => {
    at.me = next;
    const asked = p.waitForResponse('**/api/me');
    await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    await (await asked).finished();
    await p.waitForFunction((hidden) => { const rule = document.getElementById('feature-gates')?.textContent ?? '';
      return hidden.length ? hidden.every((k) => rule && !rule.includes(`~="${k}"`)) : rule === ''; }, hidden);
  };
  return { ctx, p, as, errors };
}
const shot = async (p, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: join(SHOTS, `release-${name}.png`) }); } };

const GAME = JSON.stringify({ gameId: 'save-web-0001', name: 'Sunday League', hostName: 'Matt', version: 'r100', database: '3.9.68', season: 2001, day: '2001-07-14',
  humanClubs: ['Arsenal'], awayClubs: [], freeSeats: 15, managersOnline: 1, pingMs: 0 });
async function hostOnline(p) {
  await p.waitForFunction(() => window.Module?.cmOnline);
  await p.evaluate((g) => window.Module.cmOnline.lobbyHost(g), GAME);
  await p.waitForFunction(() => window.Module.cmOnline.lobbyState().state === 2);
  await p.evaluate(() => { const o = window.Module.cmOnline, s = o.lobbyState(); o.relayHost(s.code, s.token); });
  await p.waitForSelector('#online[open]');
}
// Each key of these surfaces, by itself, on one page.
async function each(label, surfaces, dev, before = async () => {}) {
  const { ctx, p, as, errors } = await open(me(), dev);
  try {
    await giveFiles(p);
    await before(p);
    for (const surface of surfaces) {
      for (const key of KEYS.filter((k) => PLACES[k]?.[0] === surface)) {
        const [, sel, option, lock] = PLACES[key];
        try {
          await shut(p);
          await as(me({ hidden: [key] }));
          await SURFACES[surface](p);
          // Host a game and Pause on injury stay as names without these keys: the PC game's friends, the two levels everyone has.
          const none = await wait(async () => !await seen(p, sel)), left = await traces(p, ['online-play', 'pause-injury-levels'].includes(key) ? '' : titleOf(key));
          check(`${key}: not released, nothing of it shows (${surface})`, none && left.length === 0, none ? left.join(' | ') : `${sel} shows`);
          if (option) check(`${key}: not released, the engine keeps ${option} at its default and out of its own box`, await lockOf(p, option) === lock);
          await as(me());
          if (['menu', 'player', 'planner', 'host', 'patches'].includes(surface)) { await shut(p); await SURFACES[surface](p); }
          check(`${key}: released, it shows (${surface})`, await wait(() => seen(p, sel)), sel);
          if (option) check(`${key}: released, the engine has the player's ${option}`, await wait(async () => await lockOf(p, option) === 0));
        } catch (e) { check(`${key}: ran to its end (${surface})`, false, e.message.split('\n').slice(0, 4).join(' | ')); await as(me()).catch(() => {}); }
      }
    }
    check(`${label}: no error on the page`, errors.length === 0, errors.join(' | '));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
}

// Everything unreleased at once, from the start of the page: a new version on the main site before the owner lets anything out.
async function nothing(label, surfaces, dev) {
  const { ctx, p, errors } = await open(me({ hidden: KEYS }), dev, { saved: true });
  try {
    await giveFiles(p);
    for (const surface of surfaces) {
      await shut(p);
      await SURFACES[surface](p);
      await p.waitForTimeout(250);
      const shown = [];
      for (const key of KEYS) if (PLACES[key][0] === surface && await seen(p, PLACES[key][1])) shown.push(key);
      const left = await traces(p, '');
      check(`${label}, nothing released: ${surface} shows none of them`, !shown.length && !left.length, [...shown, ...left].join(' | '));
      await shot(p, `nothing-${label}-${surface}`);
    }
    const free = [];
    for (const [key, [, , option]] of Object.entries(PLACES)) if (option && await lockOf(p, option) !== 1) free.push(key);
    check(`${label}, nothing released: every new option locked in the engine`, !free.length, free.join(', '));
    check(`${label}, nothing released: no error on the page`, errors.length === 0, errors.join(' | '));
  } catch (e) { check(`${label}, nothing released: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
}

// The year story's invite stands before the game: a page of its own each time, with a save in the browser's storage.
async function invite() {
  for (const hidden of [['year-invite'], ['year-story'], []]) {
    const { ctx, p } = await open(me({ hidden }), undefined, { start: false, saved: true });
    try {
      await toGame(p);
      await p.evaluate(async (key) => {
        const db = await new Promise((done, bad) => { const r = indexedDB.open('cm0102-vault', 2); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files'); }; r.onsuccess = () => done(r.result); r.onerror = () => bad(r.error); });
        const tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put({ size: 4, mtime: Date.now(), blob: new Blob(['save']) }, '/user/Juventus 2002-05-30.sav');
        await new Promise((done) => { tx.oncomplete = done; });
        db.close();
        localStorage.removeItem(key);
      }, INVITE_KEY);
      await p.reload();
      if (hidden.length) { await toGame(p).catch(() => {}); check(`year-invite: ${hidden[0]} not released, the game starts with no invite`, !await seen(p, PLACES['year-invite'][1]) && await p.evaluate(() => Boolean(window.__fake))); }
      else check('year-invite: released, it shows (start)', await wait(() => seen(p, PLACES['year-invite'][1]), 15000));
    } catch (e) { check('year-invite: ran to its end', false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
  }
}

// The newest save after a stop: a page that starts after the tab died in the game.
async function stopped() {
  const { ctx, p } = await open(me());
  try {
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.game);
    await p.waitForTimeout(400);
    await crashTab(ctx, p);
    const q = await ctx.newPage(), sel = PLACES['stop-save'][1];
    let who = me({ hidden: ['stop-save'] });
    await ctx.unroute('**/api/me');
    await ctx.route('**/api/me', (r) => r.fulfill({ json: who }));
    await q.goto(site.BASE);
    await toGame(q);
    await q.waitForTimeout(2500);
    check('stop-save: not released, nothing of it shows (stopped)', !await seen(q, sel) && !(await traces(q, '')).length);
    who = me();
    await q.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    check('stop-save: released, it shows (stopped)', await wait(() => seen(q, sel), 8000), sel);
  } catch (e) { check('stop-save: ran to its end', false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
}

// An admin has them all, each marked.
async function admin() {
  const { ctx, p, as, errors } = await open(me({ unreleased: KEYS }, { admin: true }));
  try {
    await giveFiles(p);
    for (const [surface, least] of [['home', 1], ['scout', 2], ['options', 2], ['patches', 10], ['help', 1]]) {
      await shut(p);
      await SURFACES[surface](p);
      const marks = async () => p.locator('.early-badge.unreleased').evaluateAll((l) => l.filter((e) => e.getClientRects().length).length);
      check(`an admin sees what is not released, marked so (${surface})`, await wait(async () => await marks() >= least) && !await p.locator('.early-locked:visible').count(), `${await marks()} marks`);
      await shot(p, `admin-${surface}`);
    }
    // Add leagues has a window of its own: marked too, and it does not stay open once it is not this player's.
    await shut(p);
    await SURFACES.home(p);
    await p.click('#editor-leagues');
    check('an admin: the window of Add leagues is marked', await wait(() => seen(p, '#leagues-badge .early-badge.unreleased')));
    await as(me({ hidden: ['add-leagues'] }));
    check('Add leagues taken back while its window is open: the window closes, Squad Hub stays', await wait(async () => !await p.locator('#leagues[open]').count()) && await p.locator('#editor[open]').count() === 1 && !await seen(p, '#editor-leagues-part'));
    check('an admin: no error on the page', errors.length === 0, errors.join(' | '));
  } catch (e) { check('an admin: ran to its end', false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
}

// A way back to a build that knows no release, while this page is open: its answer has no hidden, and what waits stays off the page.
async function wayBack() {
  const waits = KEYS.filter((k) => !RELEASED_BEFORE.includes(k)), { ctx, p, as, errors } = await open(me({ hidden: waits }));
  try {
    const older = me();
    delete older.early.hidden; delete older.early.released;
    await as({ ...older, user: { ...older.user, name: 'Tim' } }, waits);
    await p.click('#saves-open');
    check('a way back while the page is open: Careers does not come out', await p.locator('#tab-saves').isVisible() && !await p.locator('#tab-careers').isVisible());
    check('a way back: no error on the page', errors.length === 0, errors.join(' | '));
  } catch (e) { check('a way back: ran to its end', false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await ctx.close(); }
}

const PHONE = { ...devices['iPhone 15'], ...(SHOTS ? {} : { deviceScaleFactor: 1 }) };
const ONE_PAGE = ['home', 'players', 'player', 'scout', 'planner', 'set', 'saves', 'review', 'menu', 'options', 'patches', 'account', 'help'];
try {
  check('the options of settings.js were read', Object.keys(OPTIONS).length > 20, String(Object.keys(OPTIONS).length));
  await Promise.all([
    each('Squad Hub', ONE_PAGE.slice(0, 6)),
    each('Saved games, Settings and Help', ONE_PAGE.slice(6)),
    each('Online', ['host'], undefined, hostOnline),
    each('a phone', ['phone', 'phone-options', 'phone-online'], PHONE),
  ]);
  // Season review itself is not there then, so neither is the way to its timeline.
  await Promise.all([nothing('a laptop', [...ONE_PAGE.filter((x) => x !== 'review'), 'host']), nothing('a phone', ['phone', 'phone-options', 'phone-online', 'saves', 'patches', 'help'], PHONE), invite(), stopped(), admin(), wayBack()]);
} finally {
  await browser.close();
  await site.close();
  relay.server.close();
}
console.log(ok ? 'release check: all ok' : 'release check: FAILED');
process.exit(ok ? 0 : 1);
