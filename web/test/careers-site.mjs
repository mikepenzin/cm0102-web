// The page with a made-up Career diary (diarybook-fake.mjs), for careers-check.mjs and the pictures of its screens: the
// stand-in site, a browser whose IndexedDB already holds the careers, and the saves they came from in the user folder.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { appIn } from '../server.mjs';
import { startDemoSite } from './demo-site.mjs';
import { entryOf, lookedOf } from './diarybook-fake.mjs';

const require = createRequire(import.meta.url);
export const { chromium, webkit, devices } = require('playwright');
export const LATER = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }

const OFFER = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
// /api/me of four players: a Club Legend and a Free one before the day, nobody, and a Free one after it.
const user = { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } };
const me = (u, legend, day, key = 'career-diary', hidden = []) => ({ auth: true, offer: OFFER, user: u, early: { legend, features: day ? { [key]: day } : {}, hidden } });
export const ME = {
  legend: me(user, true, LATER),
  free: me({ ...user, level: 'free', cloud: false }, false, LATER),
  out: me(null, false, LATER),
  open: me({ ...user, level: 'free', cloud: false }, false, null),
  openOut: me(null, false, null),
  // The career's timeline (features.js career-timeline), the diary open to all: before its day, and not released.
  story: me(user, true, LATER, 'career-timeline'),
  storyFree: me({ ...user, level: 'free', cloud: false }, false, LATER, 'career-timeline'),
  storyHidden: me(user, true, null, 'career-timeline', ['career-timeline']),
};

export const startSite = () => startDemoSite({ appDir, features: FEATURES.filter((f) => f.key === 'career-diary') });

// The account's side of the diary, switched on: cloud of openPage. kept: what it has, Map id -> { etag, career }.
export function cloudOf({ kept = new Map(), account = 'acc-1', since = user.since } = {}) {
  let n = 0;
  const answer = (r, status, body) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  const cloud = (r) => {
    const req = r.request(), id = new URL(req.url()).pathname.split('/')[3];
    if (req.method() === 'PUT') { kept.set(id, { etag: `"${++n}"`, career: JSON.parse(req.postData()) }); return answer(r, 200, { etag: `"${n}"` }); }
    if (id) return kept.has(id) ? answer(r, 200, { account, ...kept.get(id) }) : answer(r, 404, {});
    return answer(r, 200, { account, since, careers: [...kept].map(([k, v]) => ({ id: k, etag: v.etag, size: 1 })) });
  };
  return Object.assign(cloud, { kept });
}

// A page of a context with the diary in it. who: a key of ME; made: madeUp(), or null for an empty diary; cloud(route):
// answers /api/careers (without it 404 { off: true }, the server's switch off); lang: the page's language.
export async function openPage(site, ctx, { who = 'legend', made = null, drafts = {}, looked = {}, lang = 'en', cloud = null, saves = {}, asked = [], stored = false } = {}) {
  ctx.setDefaultTimeout(15000);
  const player = ME[who], key = player.user?.id ?? 'guest';
  await ctx.unroute('**/api/me').catch(() => {});
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(player) }));
  await ctx.route('**/api/careers**', (r) => { asked.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`); return cloud ? cloud(r) : r.fulfill({ status: 404, contentType: 'application/json', body: '{"off":true}' }); });
  // stored: the saves count as written to the browser's disk (vault.js), which the stand-in engine has not: a phone reads
  // no other.
  if (stored) await ctx.route((u) => u.pathname === '/saves.js', async (r) => {
    const res = await r.fetch(), was = await res.text(), now = was.replace(/(export async function storedBlob\(FS, path\) \{)/, '$1 return new Blob([FS.readFile(path)]);');
    if (now === was) throw new Error('storedBlob is not in saves.js as this check knows it');
    await r.fulfill({ response: res, body: now });
  });
  await ctx.addInitScript((l) => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1'], ['cm0102-lang', l]]) localStorage.setItem(k, v); } catch { /* none */ } }, lang);
  if (made) {
    const seed = await ctx.newPage();
    await seed.goto(`${site.BASE}/robots.txt`);
    await seed.evaluate(({ careers, looks, notes, whose }) => new Promise((done, fail) => {
      const r = indexedDB.open('cm0102-diary', 1);
      r.onupgradeneeded = () => { for (const s of ['careers', 'looked', 'drafts']) r.result.createObjectStore(s); };
      r.onerror = () => fail(r.error);
      r.onsuccess = () => {
        const t = r.result.transaction(['careers', 'looked', 'drafts'], 'readwrite');
        for (const e of careers) t.objectStore('careers').put(e, `${whose}/${e.rec.id}`);
        t.objectStore('looked').put(looks, whose);
        for (const [k, d] of Object.entries(notes)) t.objectStore('drafts').put(d, `${whose}/${k}`);
        t.oncomplete = () => { r.result.close(); done(); };
        t.onabort = () => fail(t.error);
      };
    }), { careers: made.careers.map(entryOf), looks: lookedOf(made.files, { ...(player.user ? { since: player.user.since } : {}), ...looked }), notes: drafts, whose: key });
    await seed.close();
  }
  const p = await ctx.newPage(), errors = [], logs = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => logs.push(m.text()));
  await p.goto(site.BASE);
  await toGame(p).catch((e) => { throw new Error(`${e.message}\n${[...errors, ...logs].slice(-15).join('\n')}`); });
  await writeSaves(p, made, saves);
  return { p, errors, logs, asked };
}
// The saves in the user folder: the files the made-up careers came from, and real ones, { name: bytes }.
export async function writeSaves(p, made, saves = {}) {
  await p.evaluate(({ files, more }) => {
    const { FS } = window.Module;
    FS.unlink('/user/Harbour City 2001-07-14.sav');              // the stand-in's own save is no real one
    for (const f of files) { FS.writeFile(`/user/${f.name}`, new Uint8Array(f.size)); FS.utime(`/user/${f.name}`, f.at, f.at); }
    for (const [name, bytes] of Object.entries(more)) FS.writeFile(`/user/${name}`, new Uint8Array(bytes));
  }, { files: made?.files.map(({ name, size, at }) => ({ name, size, at })) ?? [], more: Object.fromEntries(Object.entries(saves).map(([k, b]) => [k, [...b]])) });
}
export async function toGame(p) {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 15000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && document.getElementById('careers')?.hidden === false && !document.querySelector('.box')?.offsetParent, null, { timeout: 15000 });
}
export async function openTab(p) {
  // A phone is tapped: a mouse click leaves the pointer where the window opens, and over its ⓘ that opens the bubble (info.js).
  const press = await p.evaluate(() => navigator.maxTouchPoints > 0) ? 'tap' : 'click';
  await p[press]('#saves-open');
  await p[press]('#tab-careers');
  await p.waitForSelector('#careers .cm-app cd-careers > *');
}
export const openCareer = async (p, id) => { await p.click(`#cd-open-${id}`); await p.waitForSelector('#careers cd-career .big'); };
