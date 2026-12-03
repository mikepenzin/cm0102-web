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
  await p.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-stats', 'off'); });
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
const settings = async (p) => { await p.click('#settings-open'); await p.waitForSelector('#settings-backgrounds h3', { timeout: 10000 }); };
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
    await p.selectOption('#bg-pick', `set:${SET}`);
    await p.waitForSelector('#settings-backgrounds .bg-strip img');
    check('the chosen set shows its pictures', await p.locator('#settings-backgrounds .bg-strip img').count() === 2);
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
    check('and the pool of pics.cfg names them', /\[NATIONS\]\nEngland: bg01\.rgn, bg02\.rgn\n/.test(fs.cfg), fs.cfg.slice(0, 200));
    check('the log says so', /backgrounds: 2 pictures \(set Example grounds\)/.test(await p.textContent('#log')));
    await ctx.close();
  }
  // A Club Legend: add a picture of their own, it goes to the cloud; delete it, it goes from the cloud.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const cloud = new Map(), calls = [];
    const me = { auth: true, offer: { free: false, url: 'https://example.com/join' }, maxSaves: 30, early: { legend: true, features: {} },
      user: { email: 'legend@example.com', level: 'legend', cloud: true, stats: 'on', options: {} } };
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    await ctx.route('**/api/backgrounds/mine**', async (r) => {
      const req = r.request(), id = new URL(req.url()).pathname.split('/').pop();
      calls.push(`${req.method()} ${id}`);
      if (req.method() === 'GET' && id === 'mine') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ pictures: [...cloud.keys()].map((k) => ({ id: k, size: 1, added: new Date().toISOString() })) }) });
      if (req.method() === 'PUT') { cloud.set(id, req.postDataBuffer()); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ id, size: 1 }) }); }
      if (req.method() === 'DELETE') { cloud.delete(id); return r.fulfill({ contentType: 'application/json', body: '{"deleted":true}' }); }
      return r.fulfill({ status: 404, body: '{}' });
    });
    const p = await open(ctx);
    await settings(p);
    const opts = await p.$$eval('#bg-pick option', (o) => o.map((x) => x.textContent));
    check('a Club Legend: My pictures among the choices', opts.includes('My pictures') && opts.includes("My pictures and the game's") && opts.includes('My pictures and Example grounds'), opts.join());
    const jpeg = await p.evaluate(async (u) => Array.from(new Uint8Array(await (await fetch(u)).arrayBuffer())), `/api/backgrounds/sets/${SET}/00000000000000c0.jpg`);
    await p.setInputFiles('#bg-file', { name: 'mine.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpeg) });
    await p.waitForSelector('#bg-ok', { timeout: 10000 });
    check('the picture shown cropped to the screen, with OK and Cancel', await p.isVisible('#bg-preview') && await p.isVisible('#bg-cancel'));
    await shot(p, 'add');
    await p.click('#bg-ok');
    await p.waitForFunction(() => document.querySelectorAll('#bg-own img[data-own]').length === 1, null, { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(800);
    check('it is in the list, and went to the cloud', await p.locator('#bg-own img[data-own]').count() === 1 && cloud.size === 1, calls.join(', '));
    await shot(p, 'own');
    await p.click('#bg-own [data-del]');
    await p.waitForTimeout(800);
    check('deleted: gone from the list and from the cloud', await p.locator('#bg-own img[data-own]').count() === 0 && cloud.size === 0, calls.join(', '));
    await ctx.close();
  }
  // Early: a player who is no Club Legend sees the locked line in place of the section.
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const day = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
    const me = { auth: true, offer: { free: false }, maxSaves: 30, early: { legend: false, features: { backgrounds: day } },
      user: { email: 'm@example.com', level: 'squad', cloud: true, stats: 'on', options: {} } };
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
