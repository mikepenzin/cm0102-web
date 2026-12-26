// Nothing of a feature that is not released shows, and all of it shows once it is (web/README.md, "Levels and early access"):
// for EVERY key of features.js, on the page as a Club Legend sees it. The list is features.js's own: a new key with no place
// in PLACES fails here, and a new option of the game (its key on its row in settings.js GROUPS) is covered by itself.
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
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, RELEASED_BEFORE } from '../features.js';
import { createOnline as createRelay } from '../online.mjs';
import { signPass } from '../onlinepass.mjs';
import { INVITE_KEY } from '../yearcard.js';
import { appIn } from '../server.mjs';
import { careerSave } from './career-fake.mjs';
import { startDemoSite } from './demo-site.mjs';
import { fakeDataSet, fakeSaveGame } from './fakes.mjs';
import { DATA_SET_FILES } from '../dataset.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const appDir = join(HERE, '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const KEYS = FEATURES.map((f) => f.key), titleOf = (key) => FEATURES.find((f) => f.key === key).title ?? '';

// ---- Where each key shows: the surface to open and what is there. ----
// The options of the game come from settings.js: every row of GROUPS with a feature key.
const OPTIONS = {};
{
  const src = readFileSync(join(HERE, '..', 'settings.js'), 'utf8'), groups = src.slice(src.indexOf('const GROUPS'), src.indexOf('export function mountSettings'));
  for (const row of groups.split(/\n(?=    \[')/).slice(1)) {
    const id = /^\s*\['(\w+)'/.exec(row)[1], key = [...row.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]).find((k) => KEYS.includes(k));
    if (key) OPTIONS[key] = id;
  }
}
const PLACES = {
  'add-leagues': ['home', '#editor-leagues-part'], nationality: ['players', '#editor-nation'], 'league-club': ['players', '#editor-league'], 'season-review': ['players', '#editor-review'],
  'attribute-colours': ['player', '#ed-colours'], 'player-details': ['player', '#editor-form [data-form-tab="details"]'],
  shortlist: ['scout', '#scout-results .sl-star'], 'scout-request': ['scout', '#scout-results .sr-eye'], 'value-for-money': ['scout', '#scout-filters [data-k="order"]'],
  'scout-export': ['scout', '#scout-export'], 'manager-attributes': ['players', '#editor-tab-managers'], 'club-finances': ['players', '#editor-tab-clubs'],
  'squad-progress': ['players', '#editor-tab-progress'], 'squad-planner': ['planner', '#planner-view-squad'], 'injuries-bans': ['planner', '#planner-view-unavailable'],
  'own-club': ['set', '#editor-tab-ownclub, #editor-tab-ownplayer'],
  'career-diary': ['saves', '#tab-careers'], 'career-timeline': ['review', '#review .stop'], 'user-files': ['saves', '#tab-training'], 'plain-pc-download': ['menu', '#saves-list [data-pc]'],
  'game-colours': ['options', '#help-colours'], 'game-options': ['options', '#settings-game [data-option="display"]'], 'rules-this-game': ['options', '#rules-this-game'],
  backgrounds: ['options', '#settings-tab-backgrounds'], preview: ['account', '#account-preview .preview-offer'],
  'my-reports': ['help', '#help-myreports'], 'install-app': ['help', '#help-install'], 'year-story': ['help', '#help-yearcard-row'], 'poll-online-worlds': ['help', '#help-poll-row'],
  'online-open-games': ['host', '#online-tab-games'], 'online-my-games': ['host', '#online-tab-mine'], 'online-plain-pc': ['host', '#online-plain'],
  'online-pc-address': ['host', '#online-pc-line'], 'online-reload-pause': ['host', '#online-reload-line'], 'online-play': ['host', '#online-host-steps'],
  'pinch-zoom': ['phone-options', '#pinch-option'], 'browser-tip': ['phone', '#browser-tip'], 'online-phone-host': ['phone-online', '#settings-online-body .online-experimental'],
  'year-invite': ['start', '#overlay .year-invite'], 'stop-save': ['stopped', '#stop-save'],
};
// The row of the option; of the pause on injury the first two levels are everyone's, so its two new ones.
for (const [key, id] of Object.entries(OPTIONS)) PLACES[key] = ['patches', `#settings-patches [data-option="${id}"]${key === 'pause-injury-levels' ? ' option:nth-child(3)' : ''}`, id];
check('every key of features.js has its place in this check', KEYS.every((k) => PLACES[k]), KEYS.filter((k) => !PLACES[k]).join(', '));
check('every place is a key of features.js', Object.keys(PLACES).every((k) => KEYS.includes(k)), Object.keys(PLACES).filter((k) => !KEYS.includes(k)).join(', '));

// ---- The site. ----
const SECRET = 'release-check-secret', origins = [];
const relay = createRelay({ secret: SECRET, origins, trustProxy: false, pc: { address: '203.0.113.7', arm: 'https://pc.example.com', armSeconds: 600 }, log: () => {} });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
const site = await startDemoSite({ appDir, yearInvite: true, polls: true, online: `http://127.0.0.1:${relay.server.address().port}` });
origins.push(site.BASE);
const FILES = {
  'Scouting 2001-07-29.sav': await fakeSaveGame(['Aurelio', 'Benedikt', 'Cassiano', 'Dorotheus'].map((first, i) =>
    ({ first, second: 'Scoutson', ca: 120 + i, pa: 190 - i, gk: 1, born: [1981, 1, 1], club: 0, fill: 6 + i })), { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }],
    finance: { balance: 59516431, wageBill: 889495, topWage: 65497 } }),
  'Career 2002-05-30.sav': await careerSave(),
};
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
async function toGame(p) {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || document.getElementById('yi-start')?.offsetParent || window.__fake);
  for (const b of ['#yi-start', '#go']) if (await p.locator(b).isVisible().catch(() => false)) await p.click(b);
  await p.waitForFunction(() => window.__fake && window.Module?.FS);
}
const giveFiles = (p) => p.evaluate(({ saves, set }) => {
  const { FS } = window.Module;
  window.__options.pause_minor_injury = 'every_knock';
  for (const [n, b] of saves) FS.writeFile(`/user/${n}`, new Uint8Array(b));
  for (const d of ['/user/Databases', '/user/Databases/10']) try { FS.mkdir(d); } catch { /* it is there */ }
  for (const [n, b] of set) FS.writeFile(`/user/Databases/10/${n}`, new Uint8Array(b));
}, { saves: Object.entries(FILES).map(([n, b]) => [n, [...b]]), set: Object.entries(fakeDataSet()).filter(([f]) => DATA_SET_FILES.includes(f)).map(([f, b]) => [f, [...b]]) });

// ---- The surfaces: how a player comes to each, from a page with no window open. ----
const shut = (p) => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
const hub = async (p, home, tab) => {
  await p.click('#editor-open');
  await p.waitForSelector('#editor[open]');
  if (await p.locator('#editor-home-button').isVisible()) await p.click('#editor-home-button');
  await p.click(home);
  await p.waitForSelector('#editor-results .ed-row');
  if (tab && await p.locator(tab).isVisible()) await p.click(tab);
};
const SAVE = '#editor-home [data-open-save="Scouting 2001-07-29.sav"]';
const SURFACES = {
  home: async (p) => { await p.click('#editor-open'); await p.waitForSelector('#editor[open]'); if (await p.locator('#editor-home-button').isVisible()) await p.click('#editor-home-button'); await p.waitForSelector('#editor-new'); },
  players: (p) => hub(p, SAVE),
  player: async (p) => { await hub(p, SAVE); await p.locator('#editor-results .ed-row').first().click(); await p.waitForSelector('#editor-form [data-cf="ca"], #editor-form [data-form-tab]');
    if (await p.locator('#editor-form [data-form-tab="attributes"]').count()) await p.click('#editor-form [data-form-tab="attributes"]'); },
  scout: async (p) => { await hub(p, SAVE, '#editor-tab-scout'); await p.waitForSelector('#scout-results .ed-row'); },
  planner: async (p) => { await hub(p, SAVE, '#editor-tab-planner'); await p.waitForTimeout(500); },
  set: (p) => hub(p, '#editor-home [data-open-set="10"]'),
  saves: (p) => p.click('#saves-open'),
  review: async (p) => { await p.click('#saves-open'); await p.locator('#saves-list tr:has-text("Career 2002-05-30.sav") button[data-review]').click(); await p.waitForSelector('#review rv-seasons li'); },
  // The list is drawn again for up to a second after the window opens, and each time closes the menu: opened until it has stayed open.
  menu: async (p) => { await p.click('#saves-open'); let open = 0;
    const stays = await wait(async () => { if (await seen(p, '#saves-list .more .menu')) return Date.now() - open > 700; await p.locator('#saves-list button[data-more]').first().click(); open = Date.now(); return false; }, 15000);
    if (!stays) throw new Error('the menu of a save does not stay open'); },
  options: async (p) => { await p.click('#settings-open'); await p.waitForTimeout(200); },
  patches: async (p) => { await p.click('#settings-open'); if (await p.locator('#settings-tab-patches').isVisible()) await p.click('#settings-tab-patches'); },
  account: (p) => p.click('#account-open'),
  help: (p) => p.click('#help-open'),
  host: async (p) => { await p.click('#online-open'); if (await p.locator('#online-tab-play').isVisible()) await p.click('#online-tab-play'); if (await p.locator('#online-plain').isVisible() && !await p.isChecked('#online-plain')) await p.check('#online-plain'); },
};
SURFACES.phone = async () => {}; SURFACES['phone-options'] = SURFACES.options; SURFACES['phone-online'] = SURFACES.host;
const seen = (p, sel) => p.locator(sel).evaluateAll((list) => list.some((e) => { const r = e.getClientRects(); return (r.length > 0 && getComputedStyle(e).visibility !== 'hidden') || (e.matches('option') && !e.hidden); }));
const wait = async (f, ms = 4000) => { for (const end = Date.now() + ms; ;) { if (await f()) return true; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 40)); } };
// What a feature that is not released may not leave behind: a badge, a locked line, or a heading, tab, button or row of its name.
const traces = (p, title) => p.evaluate((name) => {
  const shows = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', said = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  return [...[...document.querySelectorAll('.early-badge, .early-locked')].filter(shows).map((e) => `${e.className}: ${said(e).slice(0, 80)}`),
    ...(name ? [...document.querySelectorAll('h2,h3,h4,button,label,summary,span,b')].filter((e) => said(e) === name && shows(e)).map((e) => `${e.localName}#${e.id}: ${name}`) : [])];
}, title);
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
const lockOf = (p, id) => p.evaluate((n) => window.__optionLocks.filter(([k]) => k === n).at(-1)?.[1], id);

// Each key of these surfaces, by itself, on one page.
async function each(label, surfaces, dev, before = async () => {}) {
  const { ctx, p, as, errors } = await open(me(), dev);
  try {
    await giveFiles(p);
    await before(p);
    for (const surface of surfaces) {
      for (const key of KEYS.filter((k) => PLACES[k]?.[0] === surface)) {
        const [, sel, option] = PLACES[key];
        try {
          await shut(p);
          await as(me({ hidden: [key] }));
          await SURFACES[surface](p);
          // Host a game and Pause on injury stay as names without these keys: the PC game's friends, the two levels everyone has.
          const none = await wait(async () => !await seen(p, sel)), left = await traces(p, ['online-play', 'pause-injury-levels'].includes(key) ? '' : titleOf(key));
          check(`${key}: not released, nothing of it shows (${surface})`, none && left.length === 0, none ? left.join(' | ') : `${sel} shows`);
          if (option) check(`${key}: not released, the engine keeps ${option} at its default and out of its own box`, await lockOf(p, option) === 1);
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
