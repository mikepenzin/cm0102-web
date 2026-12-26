// Backgrounds in a browser (backgrounds.js; docs/superpowers/specs/2026-12-03-own-backgrounds-design.md): a player
// chooses a set of the admin's in Settings, Options, and the next start writes its pictures as RGN files and a pics.cfg
// whose pool names them; a player who is no Club Legend sees that own pictures are a Club Legend's; a Club Legend adds a
// picture of their own (it goes to their cloud) and deletes it; while the feature is early, the locked line.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/backgrounds-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `backgrounds-${name}.png`) }); } };
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const SET = '00000000000000b0';
const site = await startDemoSite({ backgroundSet: true });
const browser = await chromium.launch();
const errors = [];
const open = async (ctx) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(site.BASE);
  await p.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); localStorage.setItem('cm0102-stats', 'off'); });
  await p.reload();
  await p.waitForSelector('#settings-open');
  return p;
};
const start = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.waitForTimeout(500);
};
const settings = async (p) => {
  await p.click('#settings-open');
  await p.click('#settings-tab-backgrounds');
  await p.waitForSelector('#bg-pick, #settings-backgrounds .early-locked', { timeout: 10000 });
};
try {
  // A free player: the sets, and own pictures for Club Legends only.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const p = await open(ctx);
    await settings(p);
    const opts = await p.$$eval('#bg-pick option', (o) => o.map((x) => x.textContent));
    check('Pictures: the game\'s, then the admin\'s published sets', opts.join() === "The game's pictures,Example grounds", opts.join());
    check('own pictures: the Club Legends line for a free player, no Add', /for Club Legends/.test(await p.textContent('#settings-backgrounds'))
      && await p.locator('#bg-file').count() === 0);
    const kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('cm0102-backgrounds') ?? '{}').pick ?? null);
    check('Apply beside Pictures, off while nothing is changed', await p.locator('#bg-apply').isDisabled());
    await p.selectOption('#bg-pick', `set:${SET}`);
    await p.waitForSelector('#settings-backgrounds .bg-strip img');
    check('the chosen set shows its pictures', await p.locator('#settings-backgrounds .bg-strip img').count() === 2);
    check('a choice not applied yet: nothing kept, Apply on', await kept() === null && await p.locator('#bg-apply').isEnabled(), String(await kept()));
    await p.click('#bg-apply');
    await p.waitForSelector('#bg-applied');
    check('Apply keeps it, says from the next start, and is off again', await kept() === 'set' && await p.locator('#bg-apply').isDisabled()
      && /next start/.test(await p.textContent('#bg-applied')), String(await kept()));
    await shot(p, 'set');
    await p.click('#account-close');
    await p.reload();
    await start(p);
    const fs = await p.evaluate(() => {
      const F = window.Module.FS, read = (f) => { try { return F.readFile(f); } catch { return null; } };
      const a = read('/game/Pictures/bg01.rgn'), b = read('/game/Pictures/bg02.rgn'), c = read('/game/Pictures/pics.cfg');
      const head = a ? new DataView(a.buffer, a.byteOffset, 12) : null;
      return { a: a?.length ?? 0, b: b?.length ?? 0, w: head?.getUint32(0, true), h: head?.getUint32(4, true),
        cfg: c ? (typeof c === 'string' ? c : new TextDecoder().decode(c)) : '' };
    });
    check('at the start: the set\'s two pictures as RGN of the screen (widescreen 1280x800)', fs.a === 48 + 1280 * 800 * 2 && fs.b === fs.a
      && fs.w === 1280 && fs.h === 800, JSON.stringify({ a: fs.a, w: fs.w, h: fs.h }));
    check('and the pool of pics.cfg names them', /\[NATIONS\]\nPool1: bg01\.rgn, bg02\.rgn\n/.test(fs.cfg), fs.cfg.slice(0, 200));
    check('the log says so', /backgrounds: 2 pictures \(set, background set Example grounds\)/.test(await p.textContent('#log')));
    // Apply with the game running: the page asks to restart it. No: kept for the next start; yes: the game restarts.
    await settings(p);
    await p.selectOption('#bg-pick', 'game');
    let asked = '';
    p.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await p.click('#bg-apply');
    await p.waitForSelector('#bg-applied');
    check('Apply with the game running asks to restart it; No keeps the choice and the game', /^Restart the game now/.test(asked)
      && await kept() === 'game' && await p.evaluate(() => Boolean(window.__fake) && document.getElementById('account').open), asked);
    await p.selectOption('#bg-pick', `set:${SET}`);
    p.once('dialog', (d) => { asked = d.message(); d.accept(); });
    await Promise.all([p.waitForEvent('load', { timeout: 90000 }), p.click('#bg-apply')]);
    await start(p);
    check('Yes: the game restarts with the new pictures', await kept() === 'set'
      && /backgrounds: 2 pictures \(set, background set Example grounds\)/.test(await p.textContent('#log')), (await p.textContent('#log')).split('\n').filter((l) => /backgrounds/.test(l)).join(' | '));
    await ctx.close();
  }
  // A phone (touch): the set's pictures as 800x600 files, which the runtime scales to the screen (half the memory).
  {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
    const p = await open(ctx);
    check('a phone matches (pointer: coarse)', await p.evaluate(() => matchMedia('(pointer: coarse)').matches));
    await p.evaluate((set) => localStorage.setItem('cm0102-backgrounds', JSON.stringify({ pick: 'set', set })), SET);
    await p.reload();
    await start(p);
    const f = await p.evaluate(() => { try { const a = window.Module.FS.readFile('/game/Pictures/bg01.rgn'); const v = new DataView(a.buffer, a.byteOffset, 12); return { n: a.length, w: v.getUint32(0, true), h: v.getUint32(4, true) }; } catch { return null; } });
    check('on a phone: the set\'s pictures as 800x600 files (0.96 MB, not 2 MB)', f?.n === 48 + 800 * 600 * 2 && f.w === 800 && f.h === 600
      && /backgrounds: 2 pictures \(set, background set Example grounds\) for the game, 800x600/.test(await p.textContent('#log')), JSON.stringify(f));
    await ctx.close();
  }
  // The game's pictures (the default): the start asks nothing of the network for backgrounds.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const asked = [];
    ctx.on('request', (r) => { if (/\/api\/backgrounds/.test(r.url())) asked.push(r.url()); });
    const p = await open(ctx);
    await start(p);
    check('the game\'s pictures: no request for backgrounds at the start, no picture written', asked.length === 0
      && await p.evaluate(() => { try { window.Module.FS.stat('/game/Pictures/bg01.rgn'); return false; } catch { return true; } }), asked.join(', '));
    await ctx.close();
  }
  // A set whose pictures do not come: the start goes on after the deadline, with the game's pictures.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    await ctx.route(/\/api\/backgrounds\/sets\//, () => { /* never answers */ });
    const p = await open(ctx);
    await p.evaluate((set) => localStorage.setItem('cm0102-backgrounds', JSON.stringify({ pick: 'set', set })), SET);
    await p.reload();
    const t0 = Date.now();
    await start(p);
    const took = Date.now() - t0;
    const none = await p.evaluate(() => { try { window.Module.FS.stat('/game/Pictures/bg01.rgn'); return false; } catch { return true; } });
    check('a set not reached: the game starts within the deadline, with the game\'s pictures', none && took < 15000
      && /0 of 2 pictures of the set in time/.test(await p.textContent('#log')), `${took} ms`);
    await ctx.close();
  }
  // Club Legends: a picture of their own goes to their cloud and is deleted from it; two accounts in one browser keep
  // their own; a picture deleted on another device goes from this one, and is not sent up again.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const clouds = { 'a@example.com': new Map(), 'b@example.com': new Map() }, deleted = { 'a@example.com': new Set(), 'b@example.com': new Set() };
    const calls = [];
    const meOf = (email) => ({ auth: true, offer: { free: false, url: 'https://example.com/join' }, maxSaves: 30, early: { hidden: [], legend: true, features: {} },
      user: { shown: { news: '9999-12-31', tour: true }, email, level: 'legend', cloud: true, stats: 'on', options: {} } });
    let who = 'a@example.com', cookieOf = null;          // cookieOf: another tab signed in to another account (the cookie's)
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(meOf(who)) }));
    await ctx.route('**/api/backgrounds/mine**', async (r) => {
      const req = r.request(), id = new URL(req.url()).pathname.split('/').pop(), server = cookieOf ?? who, cloud = clouds[server], gone = deleted[server];
      // As backgrounds.mjs: a request named for another account than the cookie's is refused.
      const named = req.headers()['x-cm-account'];
      calls.push(`${server[0]} ${req.method()} ${id}${named ? '' : ' (no account named)'}`);
      if (named && decodeURIComponent(named) !== server) return r.fulfill({ status: 409, contentType: 'application/json', body: '{"error":"another account is signed in now"}' });
      if (req.method() === 'GET' && id === 'mine') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ pictures: [...cloud.keys()].map((k) => ({ id: k, size: 1, added: new Date().toISOString() })), deleted: [...gone] }) });
      if (req.method() === 'GET') return cloud.has(id) ? r.fulfill({ contentType: 'image/jpeg', body: cloud.get(id) }) : r.fulfill({ status: 404, body: '{}' });
      if (req.method() === 'PUT') {
        if (gone.has(id)) return r.fulfill({ status: 410, contentType: 'application/json', body: '{"error":"deleted"}' });
        cloud.set(id, req.postDataBuffer()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id, size: 1 }) });
      }
      if (req.method() === 'DELETE') { cloud.delete(id); gone.add(id); return r.fulfill({ contentType: 'application/json', body: '{"deleted":true}' }); }
      return r.fulfill({ status: 404, body: '{}' });
    });
    const p = await open(ctx);
    await settings(p);
    const opts = await p.$$eval('#bg-pick option', (o) => o.map((x) => x.textContent));
    check('a Club Legend: My pictures among the choices', opts.join() === "The game's pictures,Example grounds,My pictures", opts.join());
    const tick = () => p.evaluate(() => { const c = document.getElementById('bg-mine'); return c ? `${c.checked ? 'on' : 'off'}${c.disabled ? ' fixed' : ''}` : 'none'; });
    const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('cm0102-backgrounds') ?? '{}').pick);
    check('Use my own pictures: a choice beside the game\'s pictures, not ticked', await tick() === 'off', await tick());
    await p.selectOption('#bg-pick', 'mine');
    await p.waitForTimeout(400);                          // the tab draws again
    await p.click('#bg-apply'); await p.waitForSelector('#bg-applied');
    check('with My pictures: ticked, and cannot be unticked', await tick() === 'on fixed' && await stored() === 'mine', `${await tick()} ${await stored()}`);
    await p.selectOption('#bg-pick', `set:${SET}`);
    await p.waitForTimeout(400);                          // the tab draws again
    await p.click('#bg-apply'); await p.waitForSelector('#bg-applied');
    check('a set after My pictures: the set alone, Use my own pictures unticked to choose', await tick() === 'off' && await stored() === 'set', `${await tick()} ${await stored()}`);
    await p.check('#bg-mine');
    await p.waitForTimeout(400);                          // the tab draws again
    await p.click('#bg-apply'); await p.waitForSelector('#bg-applied');
    check('ticked with a set: mine and the set', await tick() === 'on' && await stored() === 'mine+set', `${await tick()} ${await stored()}`);
    await p.selectOption('#bg-pick', 'game');
    await p.waitForTimeout(400);                          // the tab draws again
    await p.click('#bg-apply'); await p.waitForSelector('#bg-applied');
    check('the game\'s pictures, still ticked: mine and the game\'s', await tick() === 'on' && await stored() === 'mine+game', `${await tick()} ${await stored()}`);
    await p.uncheck('#bg-mine');
    await p.waitForTimeout(400);                          // the tab draws again
    await p.click('#bg-apply'); await p.waitForSelector('#bg-applied');
    check('unticked: the game\'s pictures alone', await stored() === 'game');
    // Two draws of the tab out of order: the first waits on a slow IndexedDB, the second (a newer choice) does not.
    // The tab shows the newer choice, not the older one when its draw ends last.
    await p.evaluate(() => {
      const open = indexedDB.open.bind(indexedDB);
      let slow = true;
      indexedDB.open = (...a) => {
        const r = open(...a);
        if (slow) {
          slow = false;
          Object.defineProperty(r, 'onsuccess', { set(fn) { r.addEventListener('success', (e) => setTimeout(() => fn.call(r, e), 600)); } });
        }
        return r;
      };
    });
    await p.selectOption('#bg-pick', 'mine');
    await p.selectOption('#bg-pick', `set:${SET}`);
    await p.waitForTimeout(1000);
    check('two draws out of order: the tab shows the newer choice', await p.inputValue('#bg-pick') === `set:${SET}` && await p.locator('#bg-apply').isEnabled(),
      await p.inputValue('#bg-pick'));
    await p.selectOption('#bg-pick', 'game');
    await p.waitForTimeout(400);
    await shot(p, 'choice');
    const jpeg = await p.evaluate(async (u) => Array.from(new Uint8Array(await (await fetch(u)).arrayBuffer())), `/api/backgrounds/sets/${SET}/00000000000000c0.jpg`);
    const add = async () => {
      await p.setInputFiles('#bg-file', { name: 'mine.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) });
      await p.waitForSelector('#bg-ok', { timeout: 10000 });
    };
    const owned = () => p.locator('#bg-own img[data-own]').count();
    await add();
    check('the picture shown cropped to the screen, with OK and Cancel', await p.isVisible('#bg-preview') && await p.isVisible('#bg-cancel'));
    await shot(p, 'add');
    await p.click('#bg-ok');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 1, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    const A = clouds['a@example.com'];
    check('it is in the list, and went to the cloud', await owned() === 1 && A.size === 1, calls.join(', '));
    await shot(p, 'own');
    check('each request names the account of its round', calls.length > 0 && !calls.some((c) => c.includes('no account named')), calls.join(', '));
    // Another tab signs in to another account (the cookie is the browser's): this tab, not told yet, adds a picture.
    // Its round is refused; nothing goes to the other account's cloud, nothing of it comes here.
    cookieOf = 'b@example.com';
    clouds['b@example.com'].set('00000000000000bb', Buffer.from('x'));
    await add();
    await p.click('#bg-ok');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 2, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    check('another tab signed in to another account: none of this one\'s pictures go to its cloud, none of its come here',
      clouds['b@example.com'].size === 1 && await owned() === 2 && A.size === 1
        && /another account is signed in in this browser now/.test(await p.textContent('#log')), calls.join(', '));
    cookieOf = null;
    clouds['b@example.com'].clear();
    await p.click('#bg-own .bg-own:last-child [data-del]');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 1, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    // Another account signs in on this browser: A's picture is not B's, and does not go to B's cloud.
    who = 'b@example.com';
    await p.reload();
    await settings(p);
    await p.waitForTimeout(800);
    check('another account on this browser: none of the first one\'s pictures, none sent to its cloud',
      await owned() === 0 && clouds['b@example.com'].size === 0 && !calls.some((c) => c.startsWith('b PUT')), calls.join(', '));
    who = 'a@example.com';
    await p.reload();
    await settings(p);
    await p.waitForTimeout(800);
    check('back to the first account: its picture again', await owned() === 1);
    // Deleted on another device: the cloud says so, and this browser's copy goes (not sent up again).
    const [first] = A.keys();
    A.delete(first); deleted['a@example.com'].add(first);
    calls.length = 0;
    await p.click('#account-close');
    await settings(p);
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 0, null, { timeout: 10000 }).catch(() => {});
    check('deleted on another device: gone from here too, and not sent up again', await owned() === 0 && A.size === 0
      && !calls.some((c) => c.includes('PUT')), calls.join(', '));
    // Deleted here: from the list and the cloud.
    await add();
    await p.click('#bg-ok');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 1, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    await p.click('#bg-own [data-del]');
    await p.waitForTimeout(800);
    check('deleted: gone from the list and from the cloud', await owned() === 0 && A.size === 0, calls.join(', '));
    // A Club Legend with pictures of their own who chooses a set: the set's pictures at the start, none of theirs.
    await add();
    await p.click('#bg-ok');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 1, null, { timeout: 10000 }).catch(() => {});
    await p.selectOption('#bg-pick', `set:${SET}`);
    await p.click('#bg-apply');
    await p.click('#account-close');
    await p.reload();
    await start(p);
    check('own pictures kept, a set chosen: the set\'s pictures at the start', /backgrounds: 2 pictures \(set, background set Example grounds\)/.test(await p.textContent('#log')),
      (await p.textContent('#log')).split('\n').filter((l) => /backgrounds/.test(l)).join(' | '));
    // My pictures and a set: all 12 of mine and all of the set's.
    await p.evaluate(async (set) => {
      const blob = await (await fetch(`/api/backgrounds/sets/${set}/00000000000000c0.jpg`)).blob();
      const d = await new Promise((r) => { const q = indexedDB.open('cm0102-backgrounds', 1); q.onsuccess = () => r(q.result); });
      await new Promise((r) => { const tx = d.transaction('pics', 'readwrite'); for (let i = 0; i < 12; i++) tx.objectStore('pics').put({ id: `00000000000001${String(i).padStart(2, '0')}`, blob, added: i, owner: 'a@example.com' }); tx.oncomplete = r; });
      d.close();
      localStorage.setItem('cm0102-backgrounds', JSON.stringify({ pick: 'mine+set', set }));
    }, SET);
    await p.reload();
    await start(p);
    const cfg = await p.evaluate(() => window.Module.FS.readFile('/game/Pictures/pics.cfg', { encoding: 'utf8' }));
    check('my 12 pictures and a set of 2: all 14 at the start, in lines of 12 names',
      /backgrounds: 14 pictures \(mine\+set, background set Example grounds\)/.test(await p.textContent('#log'))
      && await p.evaluate(() => { try { window.Module.FS.stat('/game/Pictures/bg14.rgn'); return true; } catch { return false; } })
      && /\nPool1: bg01\.rgn(, bg\d\d\.rgn){11}\nPool2: bg13\.rgn, bg14\.rgn\n/.test(cfg), cfg.slice(0, 300));
    await ctx.close();
  }
  // Early: a player who is no Club Legend sees the locked line in place of the section.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const me = { auth: true, offer: { free: false }, maxSaves: 30, early: { hidden: [], legend: false, features: { backgrounds: day } },
      user: { shown: { news: '9999-12-31', tour: true }, email: 'm@example.com', level: 'squad', cloud: true, stats: 'on', options: {} } };
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const p = await open(ctx);
    await settings(p);
    check('early, no Club Legend: the locked line, no choice', await p.locator('#settings-backgrounds .early-locked').count() === 1
      && await p.locator('#bg-pick').count() === 0);
    await ctx.close();
  }
  check('no page errors', errors.length === 0, errors.join('; '));
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'backgrounds check: all ok' : 'backgrounds check: FAILED');
process.exit(ok ? 0 : 1);
