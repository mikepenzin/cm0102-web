// The page for the checks and the pictures of Install the game (web/install.js): the stand-in site with the Angular
// screens, a player of /api/me, and a browser that is told what it is (its user agent, the touch screen, the saves).
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { appIn } from '../server.mjs';
import { startDemoSite } from './demo-site.mjs';
import { pagePlurals, pageStrings } from './i18n-strings.mjs';

const require = createRequire(import.meta.url);
export const { chromium, devices } = require('playwright');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
export const LATER = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);

const offer = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const user = { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, shown: { tour: true, news: '9999' } };
const me = (u, legend, day) => ({ auth: true, offer, user: u, early: { hidden: [], legend, features: day ? { 'install-app': day } : {} } });
export const ME = {
  legend: me(user, true, LATER),
  free: me({ ...user, level: 'free', cloud: false }, false, LATER),
  out: me(null, false, LATER),
  openOut: me(null, false, null),
};

const safari = (v, rest) => `Mozilla/5.0 (${rest}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Safari/605.1.15`;
const MAC = 'Macintosh; Intel Mac OS X 10_15_7', LAPTOP = { viewport: { width: 1280, height: 800 } };
export const IPHONE = { ...devices['iPhone 15'], userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1' };
export const BROWSERS = {
  iphone: IPHONE,
  iphoneSideways: { ...IPHONE, viewport: { width: 734, height: 343 } },
  iphone18: { ...devices['iPhone 15'], userAgent: IPHONE.userAgent.replace('Version/26.1', 'Version/18.5') },
  iphoneChrome: { ...devices['iPhone 15'], userAgent: IPHONE.userAgent.replace('Version/26.1', 'CriOS/143.0') },
  iphoneInApp: { ...devices['iPhone 15'], userAgent: IPHONE.userAgent.replace(/ Version.*$/, ' Mobile/15E148') },
  android: devices['Pixel 7'],
  mac: { ...LAPTOP, userAgent: safari('26.1', MAC) },
  chrome: LAPTOP,
  firefox: { ...LAPTOP, userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0' },
};

// online: the address of a lobby that does not answer, so the page has its Online button and the browser tip.
export const startSite = () => startDemoSite({ appDir, features: FEATURES.filter((f) => f.key === 'install-app'), online: 'http://127.0.0.1:9' });

// The player's files where the browser keeps them (IndexedDB, as move.js reads it): the stand-in engine has its own folder.
const storeInBrowser = async ({ saves, sets, gone }) => {
  const done = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const open = indexedDB.open('/user', 21);
  open.onupgradeneeded = () => open.result.createObjectStore('FILE_DATA').createIndex('timestamp', 'timestamp');
  const db = await done(open), store = db.transaction(['FILE_DATA'], 'readwrite').objectStore('FILE_DATA');
  const file = () => ({ timestamp: new Date(), mode: 0o100666, contents: new Uint8Array(1000).fill(7) });
  // gone: the record is there, its contents are not (the browser's storage lost them).
  await Promise.all([...gone.map((n) => done(store.put({ timestamp: new Date(), mode: 0o100666 }, `/user/${n}`))), ...saves.map((n) => done(store.put(file(), `/user/${n}`))), ...sets.map((n) => done(store.put(file(), `/user/Databases/${n}/club.dat`)))]);
  db.close();
};

const marked = () => {
  const plurals = pagePlurals(), as = (s) => `DE:${s}:ED`;
  return `export default ${JSON.stringify(Object.fromEntries([...pageStrings().keys()].map((s) => [s, plurals.has(s) ? { one: as(s), other: as(plurals.get(s)) } : as(s)])))};`;
};

// A page of a new context. browser: a key of BROWSERS; who: of ME; saves: names to put into the browser's storage (sets: data sets);
// inApp: the installed app; table: this language's table is the English between DE: and :ED; noStorage: the browser refuses IndexedDB, or the one database of this name; prompt: the browser can ask (window.__asked counts, window.__answer is its answer).
export async function openPage(b, site, { browser = 'iphone', who = 'legend', saves = [], sets = [], gone = [], noStorage = false, path = '/', inApp = false, prompt = false, launch = null, lang = 'en', table = null, scale, ctx = null } = {}) {
  const made = ctx ?? await b.newContext({ ...BROWSERS[browser], ...(scale ? { deviceScaleFactor: scale } : {}) });
  made.setDefaultTimeout(10000);
  await made.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME[who]) }));
  if (table) await made.route(`**/i18n-${table}.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: marked() }));
  // Saves opened with the installed app: the browser's launchQueue, which gives them to the page's consumer at every load.
  // A name alone is a small saved game; [name, text] a file of that text; [name] one that cannot be read.
  if (launch) await made.addInitScript((list) => {
    const save = () => { const b = new Uint8Array(0x416ec + 32), d = new DataView(b.buffer); d.setInt32(0, 4, true); d.setInt32(8, 1, true); return b; };
    const handle = (x) => ({ kind: 'file', name: [x].flat()[0], getFile: async () => {
      if (Array.isArray(x) && x.length === 1) throw new DOMException('gone', 'NotFoundError');
      return new File([Array.isArray(x) ? x[1] : save()], [x].flat()[0], { lastModified: 1700000000000 });
    } });
    window.__launch = (names) => window.__consumer({ files: names.map(handle), targetURL: location.href });
    Object.defineProperty(window, 'launchQueue', { configurable: true, value: { setConsumer(fn) { window.__consumer = fn; window.__launch(list); } } });
  }, launch);
  await made.addInitScript(({ l, app, ask, refuse }) => {
    if (refuse) {
      const { open } = IDBFactory.prototype;
      IDBFactory.prototype.open = function (name, ...a) { if (refuse === true || refuse === name) throw new DOMException('refused', 'UnknownError'); return open.call(this, name, ...a); };
    }
    try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-draw-seen', '1'], ['cm0102-lang', l]]) localStorage.setItem(k, v); } catch { /* none */ }
    if (app) Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true });
    window.__asked = 0;
    window.__offer = () => {
      const e = new Event('beforeinstallprompt', { cancelable: true });
      e.prompt = () => { window.__asked++; const a = Promise.resolve({ outcome: window.__answer ?? 'dismissed' }); e.userChoice = a; return a; };
      dispatchEvent(e);
      return e.defaultPrevented;
    };
    // As the browser does, before the page's modules: when the document is there and nothing of them has run.
    if (ask) document.addEventListener('readystatechange', () => { if (document.readyState === 'interactive') window.__early = window.__offer(); }, { once: true });
  }, { l: lang, app: inApp, ask: prompt, refuse: noStorage });
  const p = await made.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(site.BASE + path);
  if (saves.length || sets.length || gone.length) await p.evaluate(storeInBrowser, { saves, sets, gone });
  return { ctx: made, p, errors };
}
export const toGame = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent, null, { timeout: 30000 });
};
export const openHelp = async (p) => { await p.locator('#help-open').click(); await p.locator('#help-install').scrollIntoViewIfNeeded().catch(() => {}); };
export const openSteps = async (p) => { await openHelp(p); await p.locator('#help-install .install-go').click(); await p.waitForSelector('#install .cm-app cm-install'); };
