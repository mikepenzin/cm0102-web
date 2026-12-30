// The browser check of a save the browser does not keep (web/README.md, "Saves the browser does not keep"; review C273):
// "Saved in this browser" only after the write went through, else the card that says it is NOT saved, with its download
// and whether Cloud Saves has it; the start box's warning; and no reload by the page that loses such a save unasked.
// The refusal is Chromium's own setting (site data blocked), not a stand-in for it.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/notkept-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? `: ${String(more).replace(/\s+/g, ' ').slice(0, 400)}` : ''}`); };
const TOKEN = 'an-admin-token-of-16-chars-x';
const site = await startDemoSite({ adminToken: TOKEN });
const { BASE, google } = site;
const browser = await chromium.launch(), folders = [];
// A context whose browser blocks all site data (Settings, Privacy: "Don't allow sites to save data on your device"). The
// headless shell ignores the setting: the channel is the whole Chromium, and refuses() says that the setting works.
async function blockedBrowser() {
  const dir = mkdtempSync(join(tmpdir(), 'cm-blocked-'));
  folders.push(dir);
  mkdirSync(join(dir, 'Default'));
  writeFileSync(join(dir, 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }));
  return chromium.launchPersistentContext(dir, { channel: 'chromium', viewport: { width: 1200, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1, acceptDownloads: true });
}
const refuses = (p) => p.evaluate(async () => {
  let local = false;
  try { void localStorage; } catch { local = true; }
  return local && await new Promise((ok) => { const r = indexedDB.open('cm0102-refused'); r.onerror = () => ok(true); r.onsuccess = () => ok(false); });
});
const open = async (ctx, url = BASE) => {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  await p.addInitScript(() => {
    window.__toasts = [];
    addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.textContent) { window.__toasts.push(n.textContent); if (n.textContent === 'Saved in this browser') window.__saidAfter ??= window.__storeDoneAt ?? 'before any write ended'; } })
      .observe(document.getElementById('toasts'), { childList: true }));
  });
  await p.goto(url);
  return p;
};
const start = async (p) => {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.waitForTimeout(2500);                                              // the save watcher has begun
};
const save = (p, name, n = 7) => p.evaluate(([nm, b]) => window.Module.FS.writeFile(`/user/${nm}`, new Uint8Array(70000).fill(b)), [name, n]);
const SAID = 'Saved in this browser', CARD = '#notkept-card';
const toasts = (p) => p.evaluate(() => window.__toasts);
const card = async (p, ms = 12000) => p.waitForSelector(`${CARD}:not([hidden]):not(.card-wait)`, { timeout: ms }).then(() => p.textContent(CARD), () => null);
const bodyText = (p) => p.evaluate(() => document.body.innerText);
// Fails each write of the user folder while window.__storeError is set (a full disk).
const breakStore = (p, name) => p.evaluate((n) => {
  const FS = window.Module.FS, real = FS.syncfs.bind(FS);
  window.__storeError ??= n;
  FS.syncfs = (populate, cb) => (window.__storeError && !populate ? setTimeout(() => cb(new DOMException('no room', window.__storeError)), 5) : real(populate, cb));
}, name);
try {
  // 1. A browser that keeps its data: said once the write went through, not before.
  {
    const ctx = await browser.newContext({ acceptDownloads: true }), p = await open(ctx);
    await start(p);
    await p.waitForTimeout(5000);                                            // the stand-in's own save of the start is told first
    await p.evaluate(() => { window.__slowStore = 4000; window.__toasts.length = 0; delete window.__storeDoneAt; delete window.__saidAfter; window.__savedAt = Date.now(); });
    await save(p, 'Kept.sav');
    await p.waitForFunction((s) => window.__toasts.includes(s), SAID, { timeout: 25000 }).catch(() => {});
    const late = await p.evaluate(() => ({ after: window.__saidAfter, wrote: window.__saidAfter - window.__savedAt }));
    check('kept: the message comes, and only after the write ended', typeof late.after === 'number' && late.wrote >= 4000, JSON.stringify(late));
    check('kept: no card', await p.locator(CARD).isHidden());
    // 2. The same browser, its room full: not saved, said so, with the download; then room again.
    await p.evaluate(() => { window.__slowStore = 5; window.__toasts.length = 0; });
    await breakStore(p, 'QuotaExceededError');
    await save(p, 'Full.sav', 9);
    const said = await card(p);
    check('full: the card says it is NOT saved, names the save and the reason', /NOT saved in this browser/.test(said ?? '') && /Full\.sav/.test(said) && /is full/.test(said) && !/Kept\.sav/.test(said), said);
    check('full: nothing covers its buttons (the tour of a first visit once did)', await p.evaluate(() => [...document.querySelectorAll('#notkept-card button')].every((b) => { const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; })));
    check('full: never "Saved in this browser"', !(await toasts(p)).includes(SAID), (await toasts(p)).join(' | '));
    if (SHOTS) await p.screenshot({ path: join(SHOTS, 'notkept-full.png') });
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click(`${CARD} [data-notkept-download]`, { timeout: 5000 }).catch(() => {})]);
    check('full: its button downloads the whole save at once', dl?.suggestedFilename() === 'Full.sav' && readFileSync(await dl.path()).equals(Buffer.alloc(70000, 9)), dl?.suggestedFilename());
    await p.click('#saves-open');
    check('full: Saved games says so too, and not that the saves stay', /NOT saved in this browser: Full\.sav/.test(await p.textContent('#saves-where')), await p.textContent('#saves-where'));
    await p.click('#saves-close');
    await p.evaluate(() => { window.__storeError = null; window.__toasts.length = 0; });
    await save(p, 'Full.sav', 10);
    await p.waitForFunction((s) => window.__toasts.includes(s), SAID, { timeout: 25000 }).catch(() => {});
    check('room again: saved, and the card goes', (await toasts(p)).includes(SAID) && await p.locator(CARD).isHidden());
    await ctx.close();
  }
  // The card is not in the page (one player's browser, 24 December 2026: each round of the saves ended in "Cannot read properties of
  // null (reading 'dataset')"): the player is still told, and the rounds go on.
  {
    const ctx = await browser.newContext({ acceptDownloads: true }), p = await open(ctx);
    await start(p);
    await p.waitForTimeout(5000);
    await p.evaluate(() => { document.getElementById('notkept-card').remove(); window.__toasts.length = 0; });
    await breakStore(p, 'QuotaExceededError');
    await save(p, 'Told.sav', 9);
    const said = await card(p);
    check('the card is not in the page: it is made again, and says that the save is NOT saved', /NOT saved in this browser/.test(said ?? '') && /Told\.sav/.test(said), said);
    await p.evaluate(() => { document.getElementById('notkept-card')?.remove(); window.__storeError = null; window.__toasts.length = 0; });
    await save(p, 'Told.sav', 10);
    await p.waitForFunction((s) => window.__toasts.includes(s), SAID, { timeout: 25000 }).catch(() => {});
    check('the card is not in the page, room again: "Saved in this browser"', (await toasts(p)).includes(SAID), (await toasts(p)).join(' | '));
    await ctx.close();
  }
  // 3. Chromium's own setting: site data blocked.
  {
    const ctx = await blockedBrowser(), p = await open(ctx);
    await p.waitForSelector('#go', { timeout: 30000 });
    check('blocked: the browser does refuse the data', await refuses(p));
    const box = await bodyText(p);
    check('blocked: the start box warns that saves are lost when the tab closes', /saves are lost when the tab closes/.test(box));
    check('blocked: and does not say that the saves stay', !/Your saved games stay in this browser too/.test(box));
    if (SHOTS) await p.screenshot({ path: join(SHOTS, 'notkept-start.png') });
    await start(p);
    await save(p, 'Lost career.sav', 3);
    const said = await card(p);
    check('blocked: the card says it is NOT saved, and that the browser refuses', /NOT saved in this browser/.test(said ?? '') && /Lost career\.sav/.test(said) && /refuses to keep/.test(said), said);
    check('blocked: never "Saved in this browser"', !(await toasts(p)).includes(SAID), (await toasts(p)).join(' | '));
    check('blocked: signed out, nothing about Cloud Saves', !/Cloud Saves/.test(said ?? ''));
    if (SHOTS) { await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: join(SHOTS, 'notkept-phone.png') }); await p.setViewportSize({ width: 1200, height: 800 }); }
    // The boxes that end a game (C408), each on a page of its own: the engine stops itself, and the game ends with an error.
    for (const [name, stop] of [['the engine stops', () => window.Module.onAbort('a test')], ['an error ends the game', () => window.__fakeEnd(['recomp: a test'], 3)]]) {
      const e = await ctx.newPage();
      await e.goto(BASE);
      await e.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake || document.getElementById('turn-here'), null, { timeout: 30000 });
      if (await e.locator('#turn-here').isVisible().catch(() => false)) await e.click('#turn-here');
      await start(e);
      await save(e, 'Ended.sav', 4);
      await card(e);
      await e.click(`${CARD} [data-notkept-close]`);
      await e.evaluate(stop);
      await e.waitForSelector('#fail-again', { timeout: 10000 }).catch(() => {});
      const said = await e.textContent('#overlay');
      check(`blocked, ${name}: the box says the save is NOT saved, once, and never that saves stay`, (said.match(/NOT saved in this browser/g) ?? []).length === 1 && !/saves stay in this browser/i.test(said), said);
      if (SHOTS) await e.screenshot({ path: join(SHOTS, `notkept-${name.split(' ')[1]}.png`) });
      await e.close();
    }
    // Reload of the paused sync, inside Saved games (C412): the question is in front of the window, not behind it.
    if (!await p.locator('#saves[open]').count()) await p.click('#saves-open');
    await p.evaluate(() => { document.getElementById('saves-reload').innerHTML = '<button data-reload>Reload</button>'; document.getElementById('saves-reload').hidden = false; });
    const yes = (d) => d.accept();
    p.on('dialog', yes);
    await p.click('#saves-reload [data-reload]');
    await p.waitForSelector('#loss-stay', { timeout: 20000 }).catch(() => {});
    p.off('dialog', yes);
    check('blocked: Reload in Saved games: no window is over the question', await p.locator('dialog[open]').count() === 0 && await p.locator('#loss-stay').count() === 1, await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].map((d) => d.id).join(' ')));
    await p.click('#loss-stay', { timeout: 5000 }).catch(() => {});
    await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    // Restart Game: the page does not load again over a save that only this tab has.
    await p.evaluate(() => { window.__sameTab = true; window.Module.rtRestart(); });
    await p.waitForSelector('#loss-go', { timeout: 10000 }).catch(() => {});
    await p.waitForTimeout(1500);
    check('blocked: Restart Game asks first, and the page is still there', await p.evaluate(() => window.__sameTab === true && Boolean(document.getElementById('loss-go'))), (await p.textContent('#overlay')));
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#overlay [data-notkept-download]', { timeout: 5000 }).catch(() => {})]);
    check('blocked: the box downloads the save', dl !== null && /\.sav$/.test(dl.suggestedFilename()), dl?.suggestedFilename());
    await Promise.all([p.waitForNavigation({ timeout: 15000 }).catch(() => {}), p.click('#loss-go', { timeout: 5000 }).catch(() => {})]);
    check('blocked: then the page loads again at the player\'s word', await p.evaluate(() => window.__sameTab !== true));
    await ctx.close();
  }
  // 4. The old address during a move (C272): it starts, and its card names the new address.
  {
    const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    const moved = await startDemoSite({ move: { start: day(-3) } });
    const ctx = await blockedBrowser(), p = await open(ctx, moved.BASE);
    check('blocked, the old address: the browser does refuse the data', await refuses(p));
    const up = await p.waitForSelector('#go', { timeout: 20000 }).then(() => true, () => false);
    check('blocked, the old address: the start box comes', up, up ? '' : await bodyText(p));
    if (up) { await start(p); check('blocked, the old address: the card names the new address', /We've moved to/.test(await p.textContent('#move-card')));
      // Go to the new address over a save that only this tab has (C409).
      await save(p, 'Left behind.sav', 6);
      await card(p);
      await p.click(`${CARD} [data-notkept-close]`);
      const go = async () => { await p.click('#move-there', { timeout: 5000 }).catch(() => {}); await p.waitForSelector('#loss-go', { timeout: 8000 }).catch(() => {}); };
      const here = () => new URL(p.url()).origin === moved.BASE;
      await go();
      check('blocked, the old address: "Go to" asks first, with the download', here() && await p.locator('#overlay [data-notkept-download="Left behind.sav"]').count() === 1, p.url());
      if (SHOTS) await p.screenshot({ path: join(SHOTS, 'notkept-move.png') });
      await p.click('#loss-stay', { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(1500);
      check('blocked, the old address: the player can stay, and the game goes on', here() && await p.locator('#loss-go').count() === 0 && await p.locator('#overlay').isHidden().catch(() => false));
      await go();
      await Promise.all([p.waitForURL((u) => u.origin !== moved.BASE, { timeout: 15000 }).catch(() => {}), p.click('#loss-go', { timeout: 5000 }).catch(() => {})]);
      check('blocked, the old address: or go on without it', !here(), p.url());
    }
    await ctx.close();
    await moved.close?.();
  }
  // No vault, the game in the middle of a save (midsave.js): the folder's write keeps the stored save until the new one is
  // whole, and writes everything else. The stand-in gets the parts of Emscripten's IDBFS, over a map (window.__disk).
  {
    const ctx = await browser.newContext({ acceptDownloads: true });
    await ctx.route(/cm0102_recomp\.js/, async (r) => {
      const res = await r.fetch(), body = await res.text(), at = "M.IDBFS = { name: 'IDBFS', dbs: {} };";
      if (!body.includes(at)) throw new Error('the stand-in engine has changed');
      await r.fulfill({ response: res, body: body.replace(at, `${at}
  const disk = window.__disk = new Map(), set = (type, names) => ({ type, entries: Object.fromEntries(names.map((n) => [n, {}])) });
  Object.assign(M.IDBFS, {
    getLocalSet: (_, cb) => cb(null, set('local', [...files.keys()].filter((f) => f.startsWith('/user/')))),
    // As IndexedDB: a list waits for the write before it. window.__slow: how long a write takes.
    getRemoteSet: (_, cb) => { const go = () => (disk.busy ? setTimeout(go, 20) : cb(null, set('remote', [...disk.keys()]))); setTimeout(go, 5); },
    reconcile: (src, dst, cb) => {
      if (src.type === 'local') { for (const n of Object.keys(src.entries)) disk.set(n, files.get(n).data); for (const n of Object.keys(dst.entries)) if (!(n in src.entries)) disk.delete(n); }
      disk.busy = (disk.busy ?? 0) + 1;
      setTimeout(() => { disk.busy--; cb(null); }, window.__slow ?? 5);
    },
  });
  M.FS.syncfs = (populate, cb) => M.IDBFS.syncfs({}, populate, cb);
  M.FS.open = (path) => ({ path });
  M._rt_web_saving = () => (window.__saving ? 1 : 0);`) });
    });
    const p = await open(ctx);
    await start(p);
    await save(p, 'Career.sav', 1);
    await p.waitForFunction(() => window.__disk.has('/user/Career.sav'), null, { timeout: 25000 }).catch(() => {});
    await p.waitForTimeout(6000);                                            // its message has shown
    // The game's own steps with Save Safely off: the old save goes, the new one is opened under its name and written.
    const begin = (size) => p.evaluate((n) => {
      const { FS } = window.Module;
      window.__toasts.length = 0; window.__saving = true;
      FS.unlink('/user/Career.sav'); FS.open('/user/Career.sav', 577); FS.writeFile('/user/Career.sav', new Uint8Array(n).fill(2));
      FS.writeFile('/user/settings.txt', `a = ${n}`);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });      // the player goes to another app
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
    }, size);
    const disk = () => p.evaluate(() => { const d = window.__disk, c = d.get('/user/Career.sav'); return { save: c ? `${c.length} of ${c[0]}` : 'none', settings: String(d.get('/user/settings.txt')) }; });
    await begin(30000);
    await p.waitForTimeout(5000);
    const mid = await disk();
    check('no vault, in the middle of a save: the storage keeps the old save whole, and the settings are written', mid.save === '70000 of 1' && mid.settings === 'a = 30000', JSON.stringify(mid));
    check('no vault, in the middle of a save: nothing says that it is saved', !(await toasts(p)).includes(SAID));
    await p.evaluate(() => { window.Module.FS.writeFile('/user/Career.sav', new Uint8Array(80000).fill(2)); window.__saving = false; });
    await p.waitForFunction((s) => window.__toasts.includes(s), SAID, { timeout: 25000 }).catch(() => {});
    check('no vault, the save has ended: the new one is stored, and the page says so', (await disk()).save === '80000 of 2' && (await toasts(p)).includes(SAID), JSON.stringify(await disk()));
    // The engine stops in the middle of a save: its flag stays up for good.
    const COPIES = ['/user/backups/Career.1.sav', '/user/backups/Career.2.sav'];
    await p.evaluate((all) => { window.Module.FS.mkdirTree('/user/backups'); for (const c of all) window.Module.FS.writeFile(c, new Uint8Array(70000)); }, COPIES);
    await p.waitForFunction((all) => all.every((c) => window.__disk.has(c)), COPIES, { timeout: 20000 }).catch(() => {});
    const copies = () => p.evaluate((all) => all.filter((c) => window.__disk.has(c)).length, COPIES), stored = await copies();
    await begin(20000);
    await p.evaluate(() => window.Module.onAbort('a test'));
    await p.waitForTimeout(5000);
    await p.evaluate(() => { window.Module.FS.writeFile('/user/settings.txt', 'a = after'); });
    await p.waitForFunction(() => String(window.__disk.get('/user/settings.txt')) === 'a = after', null, { timeout: 20000 }).catch(() => {});
    const stopped = await disk();
    check('no vault, the engine stopped in a save: the old save is still stored, and other files still go', stopped.save === '80000 of 2' && stopped.settings === 'a = after', JSON.stringify(stopped));
    p.once('dialog', (d) => d.accept());
    await p.evaluate(() => { document.getElementById('saves-open').click(); });
    await p.waitForSelector('#backups-remove', { state: 'attached', timeout: 5000 }).catch(() => {});
    await p.evaluate(() => { document.getElementById('backups-remove')?.click(); });
    await p.waitForTimeout(1500);
    check('no vault, the engine stopped in a save: Remove all older copies removes the stored ones too (C344)', stored === 2 && await copies() === 0, `${stored}, then ${await copies()}`);
    // Start again while a write of the folder is on its way (C343).
    await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); window.__slow = 3000; });
    await p.waitForFunction(() => window.__disk.busy, null, { timeout: 25000, polling: 20 }).catch(() => {});
    check('no vault: a write is on its way when the player starts again', await p.evaluate(() => window.__disk.busy > 0));
    await p.evaluate(() => document.getElementById('fail-again')?.click());
    await p.waitForSelector('#loss-go', { timeout: 20000 }).catch(() => {});
    const asked = await p.textContent('#overlay');
    check('no vault, the engine stopped in a save: Start again names the cut save, and says that the version before is here', /Career\.sav/.test(asked) && /The version before it is still in this browser/.test(asked), asked);
    await ctx.close();
  }
  // The vault on (C410): the folder then has no saves, so its write that fails is told of the settings, not of a save. The
  // stand-in engine has no reads to hook, so the page's own vault is only marked active, its rounds with nothing to do.
  {
    const ctx = await browser.newContext(), p = await ctx.newPage();
    await ctx.route(/\/vault\.js(\?|$)/, async (r) => {
      const res = await r.fetch(), body = await res.text();
      await r.fulfill({ response: res, body: `${body.replace('export function createVault(', 'function createVaultReal(')}
export function createVault(...a) { const v = createVaultReal(...a); window.__vault = v; return v; }` });
    });
    await p.addInitScript(() => { window.__toasts = []; addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) window.__toasts.push(n.textContent); }).observe(document.getElementById('toasts'), { childList: true })); });
    await p.goto(BASE);
    await start(p);
    const marked = await p.evaluate(() => { const v = window.__vault; if (!v) return false; v.persist = async () => ({ files: 0, bytes: 0 }); v.active = true; window.__toasts.length = 0; return true; });
    check('the vault on: the check could mark it', marked);
    await breakStore(p, 'QuotaExceededError');
    await p.evaluate(() => window.Module.FS.writeFile('/user/settings.txt', 'a = 1'));
    await p.waitForFunction(() => window.__toasts.some((x) => /did not reach/.test(x)), null, { timeout: 15000 }).catch(() => {});
    const said = (await toasts(p)).join(' | ');
    check('the vault on: a failed write of the folder names the settings, never a save', /Your settings and tactics did not reach/.test(said) && !/The save did not reach/.test(said), said);
    // A save the vault could not store over an older version (C292): the card says that the version before is still here,
    // and of a save it never had it does not.
    await p.evaluate(() => {
      const v = window.__vault;
      v.stores = () => false; v.hasOlder = (path) => path === '/user/Known.sav';
      v.persist = async () => { throw new DOMException('no room', 'QuotaExceededError'); };
    });
    await save(p, 'Known.sav', 3); await save(p, 'First.sav', 4);
    await card(p);
    await p.waitForFunction(() => /Known/.test(document.getElementById('notkept-card').textContent) && /First/.test(document.getElementById('notkept-card').textContent), null, { timeout: 10000 }).catch(() => {});
    const rows = await p.$$eval(`${CARD} .notkept-name`, (l) => Object.fromEntries(l.map((x) => [x.firstElementChild.textContent, /The version before it is still in this browser/.test(x.textContent)])));
    check('the vault on, no room: the card says which save still has the version before', rows['Known.sav'] === true && rows['First.sav'] === false, JSON.stringify(rows));
    if (SHOTS) { await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: join(SHOTS, 'notkept-older-phone.png') }); await p.setViewportSize({ width: 1280, height: 720 }); }
    await p.click(`${CARD} [data-notkept-room]`);
    check('the vault on, no room: Make room opens Saved games', await p.locator('#saves[open]').count() === 1);
    // There is room again: the save is stored after all, and the page says so.
    await p.evaluate(() => { const v = window.__vault; v.stores = () => true; v.persist = async () => ({ stored: 2, removed: 0 }); window.__toasts.length = 0; });
    await p.waitForFunction(() => window.__toasts.includes('Saved in this browser'), null, { timeout: 40000 }).catch(() => {});   // after the toasts that wait
    check('the vault on, room again: the card goes, and the page says that they are saved', await p.locator(CARD).isHidden() && (await toasts(p)).includes(SAID), (await toasts(p)).join(' | '));
    await ctx.close();
  }
  // 5. A member: whether Cloud Saves has it, and no question once it does.
  {
    const user = { sub: '7300031', email: 'member@example.com', email_verified: true, name: 'Member' };
    const auth = { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json', 'x-cm': '1' };
    const ctx = await browser.newContext(), p = await ctx.newPage();
    google.user = user;
    await p.goto(`${BASE}/auth/google/start?mode=page`);
    await p.waitForSelector('#go');
    check('the member\'s Cloud Saves', (await fetch(`${BASE}/api/admin/cloud`, { method: 'POST', headers: auth, body: JSON.stringify({ id: `g:${user.sub}`, level: 'legend' }) })).ok);
    await p.close();
    const q = await open(ctx);
    await start(q);
    await breakStore(q, 'UnknownError');
    let hold = true;
    await ctx.route('**/api/saves/**', async (r) => { while (hold) await new Promise((ok) => setTimeout(ok, 100)); await r.continue().catch(() => {}); });
    // A real save's header: the server takes nothing else.
    await q.evaluate(() => { const FS = window.Module.FS, b = FS.readFile('/user/Harbour City 2001-07-14.sav').slice(); b[b.length - 1] = 1; FS.writeFile('/user/Away.sav', b); });
    const first = await card(q);
    check('a member: the card says that Cloud Saves does not have it', /Away\.sav.*Not in Cloud Saves/.test(first ?? ''), first);
    hold = false;
    await q.waitForFunction(() => /Away\.sav.*In Cloud Saves/s.test(document.getElementById('notkept-card').textContent), null, { timeout: 20000 }).catch(() => {});
    const then = await q.textContent(CARD).catch(() => null);
    check('a member: and once it does, that it has it', /Away\.sav.*In Cloud Saves/s.test(then ?? '') && /comes back/.test(then), then);
    if (SHOTS) await q.screenshot({ path: join(SHOTS, 'notkept-cloud.png') });
    // Delete account: the cloud has the only stored copy, so the question does not say that the saves here stay.
    let asked = '';
    q.once('dialog', (d) => { asked = d.message(); d.dismiss(); });
    await q.click('#account-open');
    await q.click('#account-delete', { timeout: 8000 }).catch(() => {});
    await q.click('#delete-confirm', { timeout: 8000 }).catch(() => {});
    check('a member: Delete account says that the save is NOT in this browser', /Delete your account.*NOT saved in this browser: Away\.sav/.test(asked) && !/browser stay/.test(asked), asked);
    await ctx.close();
  }
  // The saves' own store (vault.js) does not open at the start: Saved games lacks them, and its Download all, a player's
  // backup, must say so. Not when an engine without the vault got them back into the folder.
  {
    const MISSING = /storage did not answer: saves that are only there may be missing from the zip/;
    const ctx = await browser.newContext({ acceptDownloads: true }), seed = await ctx.newPage();
    await seed.goto(`${BASE}/privacy`);
    await seed.evaluate(() => new Promise((ok, bad) => {
      const r = indexedDB.open('cm0102-vault', 2);
      r.onupgradeneeded = () => r.result.createObjectStore('files');
      r.onerror = () => bad(r.error);
      r.onsuccess = () => { const t = r.result.transaction('files', 'readwrite'); t.objectStore('files').put({ size: 64, mtime: 1000, blob: new Blob([new Uint8Array(64).fill(1)]) }, '/user/Vaulted.sav'); t.oncomplete = () => { r.result.close(); ok(); }; };
    }));
    await seed.close();
    const all = async (p) => {
      await start(p);
      await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); });
      const list = await p.textContent('#saves-list');
      const [zip] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.evaluate(() => document.getElementById('saves-all').click())]);
      await p.waitForFunction(() => /Downloaded/.test(document.getElementById('saves-note').textContent), null, { timeout: 10000 }).catch(() => {});
      return { list: /Vaulted\.sav/.test(list), zip: Boolean(zip), note: await p.textContent('#saves-note') };
    };
    const shut = await ctx.newPage();
    await shut.addInitScript(() => {
      const { open: real } = IDBFactory.prototype;
      IDBFactory.prototype.open = function (name, ...a) { if (name === 'cm0102-vault') throw new DOMException('refused', 'UnknownError'); return real.call(this, name, ...a); };
    });
    await shut.goto(BASE);
    const without = await all(shut);
    check('the saves\' store did not open: Download all gives the others and says that saves may be missing', without.zip && !without.list && MISSING.test(without.note), JSON.stringify(without));
    await shut.close({ runBeforeUnload: false });
    await ctx.addInitScript(() => { window.__fsNodes = true; });
    const back = await open(ctx, `${BASE}/?vault=0`), whole = await all(back);
    check('an engine without the vault got them back: Download all has them, and says nothing of the kind', whole.zip && whole.list && !MISSING.test(whole.note), JSON.stringify(whole));
    await ctx.close();
  }
  // Firefox asks the player whether the site may keep its storage. Nobody answers: the game starts all the same, and the
  // question comes with the first save. The answer is in the texts about the saves.
  {
    const ctx = await browser.newContext({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0' });
    await ctx.addInitScript(() => {
      window.__asked = 0;
      navigator.storage.persisted = async () => false;
      navigator.storage.persist = () => { window.__asked++; return new Promise((r) => { window.__answer = r; }); };
    });
    const p = await open(ctx);
    const came = await start(p).then(() => true, () => false), asked = () => p.evaluate(() => window.__asked);
    check('Firefox: the game starts with the question about the storage not answered', came, (await bodyText(p)).slice(0, 200));
    if (came) {
      const before = await p.evaluate(() => (window.__toasts.includes('Saved in this browser') ? 'a save already' : window.__asked));
      check('Firefox: nothing is asked before a save', before === 0 || before === 'a save already', String(before));
      await save(p, 'First.sav');
      await p.waitForFunction(() => window.__asked > 0, null, { timeout: 20000 }).catch(() => {});
      check('Firefox: the first save asks, once the save is stored', await asked() === 1 && (await toasts(p)).includes(SAID), `${await asked()}`);
      const risk = async () => { await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); }); return p.textContent('#saves-info .info-lines'); };
      const was = await risk();
      await p.evaluate(() => window.__answer(true));
      await p.waitForFunction(() => /agreed to keep/.test(document.querySelector('#saves-info .info-lines').textContent), null, { timeout: 5000 }).catch(() => {});
      check('Firefox: the answer is in Saved games at once, and in Help', /The browser can delete/.test(was) && /agreed to keep/.test(await p.textContent('#saves-info .info-lines')) && /agreed to keep/.test(await p.textContent('#help-storage')), was);
      await save(p, 'Second.sav', 8);
      await p.waitForTimeout(6000);
      check('Firefox: a later save does not ask again', await asked() === 1, `${await asked()}`);
    }
    await ctx.close();
  }
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close?.();
for (const d of folders) rmSync(d, { recursive: true, force: true });
console.log(failed ? `not kept check: ${failed} failed` : 'not kept check: all ok');
process.exit(failed ? 1 : 0);
