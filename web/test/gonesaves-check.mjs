// The browser check of the saves that the browser deleted (web/README.md, "Saves the browser deleted"): the card at the next
// visit and in the open page, the full disk that keeps the storage shut, and the line in Saved games that says how to keep
// them. The stand-in engine stores no save, so its saves are gone at the next visit as after a deletion; what Chromium
// itself does on a low disk is lowdisk-check.cjs.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/gonesaves-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || !more ? '' : `: ${String(more).replace(/\s+/g, ' ').slice(0, 500)}`}`); };
const site = await startDemoSite({}), { BASE } = site;
const browser = await chromium.launch();
const CARD = '#notkept-card', LIST = 'cm0102-saves-here', GAME = 'Harbour City 2001-07-14.sav';
const context = async (init = () => {}, o = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1, ...o });
  await ctx.addInitScript(() => { window.__noteSaves = true; });
  await ctx.addInitScript(init);
  // The page's own vault, seen from here: the stand-in engine has no reads to hook, so the page never turns it on itself.
  await ctx.route(/\/vault\.js(\?|$)/, async (r) => {
    const res = await r.fetch(), body = await res.text();
    await r.fulfill({ response: res, body: `${body.replace('export function createVault(', 'function createVaultReal(')}
export function createVault(o) { const v = createVaultReal(o); window.__vault = v; window.__onLost = o.onLost; return v; }` });
  });
  return ctx;
};
const open = async (ctx) => {
  const p = await ctx.newPage(); p.lines = [];
  p.on('pageerror', (e) => check('no page error', false, e.message));
  p.on('console', (m) => p.lines.push(m.text()));
  await p.goto(BASE);
  return p;
};
const ready = (p) => p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
const start = async (p) => {
  await ready(p);
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
};
const noted = (p, want) => p.waitForFunction(([k, n]) => { const x = JSON.parse(localStorage.getItem(k) ?? '{}').saves; return x && x.map((s) => s.name).sort().join() === n; }, [LIST, want.sort().join()], { timeout: 20000 }).then(() => true, () => false);
const list = (p) => p.evaluate((k) => localStorage.getItem(k), LIST);
const card = (p, ms = 10000) => p.waitForSelector(`${CARD}:not([hidden])`, { timeout: ms }).then(() => p.innerText(CARD), () => null);
const shot = async (p, name) => { if (SHOTS) { await p.screenshot({ path: join(SHOTS, `${name}.png`) }); await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: join(SHOTS, `${name}-phone.png`) }); await p.setViewportSize({ width: 1200, height: 800 }); } };
const savesWindow = async (p) => { await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); }); return p.locator('#saves'); };
try {
  // 1. Two visits with the storage deleted in between, then the player closes the card.
  {
    const ctx = await context();
    let p = await open(ctx);
    await ready(p);
    check('a new player: no card', await p.locator(CARD).isHidden());
    await start(p);
    await p.waitForTimeout(2500);
    await p.evaluate(() => window.Module.FS.writeFile('/user/My Career.sav', new Uint8Array(70000).fill(7)));
    check('the saves here are noted outside the storage', await noted(p, [GAME, 'My Career.sav']), await list(p));
    await p.close();
    p = await open(ctx);
    await ready(p);
    const said = await card(p);
    check('the next visit, before the game: the card says what happened and names the saves', /Your browser deleted this site's saves/.test(said ?? '') && /Gone from this browser: .*My Career\.sav/.test(said), said);
    check('and how to keep the next ones', /Install this site as an app.*A bookmark makes it less likely/.test(said ?? ''), said);
    check('the names are not in the log', !p.lines.some((l) => /My Career/.test(l)), p.lines.filter((l) => /My Career/.test(l)).join(' | '));
    await shot(p, 'gone-start');
    await start(p);
    await p.waitForTimeout(3000);
    await noted(p, [GAME]);
    const told = await p.innerText(CARD);
    check('the game made its save again: the card names only the other (review C361)', !told.includes(GAME) && /Gone from this browser: My Career\.sav/.test(told), told);
    await p.evaluate(() => window.Module.FS.writeFile('/user/Second.sav', new Uint8Array(70000).fill(8)));
    await noted(p, [GAME, 'Second.sav']);
    check('the card stays until the player closes it', await p.locator(CARD).isVisible());
    await p.click(`${CARD} [data-gone-close]`);
    check('closed', await p.locator(CARD).isHidden());
    await p.close();
    p = await open(ctx);
    await ready(p);
    const next = await card(p, 3000);
    check('the visit after: only what is gone since', next !== null && !/My Career/.test(next) && /Second\.sav/.test(next), next);
    // The player deletes every save: nothing is gone at the next visit.
    await start(p);
    await p.click(`${CARD} [data-gone-close]`);
    await noted(p, [GAME]);
    const w = await savesWindow(p);
    p.on('dialog', (d) => d.accept());
    await w.locator('button[data-delete="save"]').first().evaluate((b) => b.click());
    check('the player deleted the last save: the list is empty', await noted(p, []), await list(p));
    await p.close();
    p = await open(ctx);
    await ready(p);
    check('so the next visit says nothing', await card(p, 3000) === null);
    await ctx.close();
  }
  // 2. Saves the cloud had; the same in the open page.
  {
    const ctx = await context();
    let p = await open(ctx);
    await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ saves: [{ name: 'Cloudy.sav', size: 1, mtime: 1, cloud: true }, { name: 'Only.sav', size: 1, mtime: 1, cloud: false }] })), LIST);
    await p.close();
    p = await open(ctx);
    await ready(p);
    const said = await card(p);
    check('a save the cloud had, signed out: it is in the cloud, the other is gone', /In your cloud, see Account: Cloudy\.sav/.test(said ?? '') && /Gone from this browser: Only\.sav/.test(said), said);
    await start(p);
    await p.click(`${CARD} [data-gone-close]`);
    await noted(p, [GAME]);
    await p.evaluate((g) => { window.Module._rt_web_in_game = () => 1; window.__vault.isLost = (x) => x === `/user/${g}`; window.__onLost([`/user/${g}`, '/user/backups/x.sav']); }, GAME);
    const now = await card(p);
    check('deleted while a game runs: the card at once, with what to do now', now?.includes(`Gone from this browser: ${GAME}`) && /save it now in the game, then download the save/.test(now), now);
    await shot(p, 'gone-ingame');
    await p.evaluate((g) => { window.__vault.isLost = () => false; window.Module.FS.writeFile(`/user/${g}`, new Uint8Array(80000).fill(9)); }, GAME);
    check('the player saves it again in the game: the card goes by itself (review C361)', await p.waitForSelector(CARD, { state: 'hidden', timeout: 20000 }).then(() => true, () => false), await p.innerText(CARD));
    check('and the list names it as here, not as gone', /Harbour/.test(await list(p)) && !/gone/.test(await list(p)), await list(p));
    // Deleted while it is still in memory, and the vault cannot store it again.
    await p.evaluate((g) => { window.__vault.persist = async () => { throw new DOMException('no room', 'QuotaExceededError'); }; window.__vault.stores = () => false; window.__vault.active = true; window.__onLost([], [`/user/${g}`]); }, GAME);
    const held = await card(p, 20000);
    check('one still in memory that cannot be stored again: the card offers its download (review C363)', /NOT saved in this browser/.test(held ?? '') && held.includes(GAME) && !/Gone from/.test(held), held);
    await ctx.close();
  }
  // 3. A disk so full that Chromium does not open the storage: not an empty list.
  {
    const ctx = await context(() => {
      const { open: real } = IDBFactory.prototype;
      IDBFactory.prototype.open = function (...a) {
        if (localStorage.getItem('test-room')) return real.apply(this, a);
        const r = new EventTarget(), end = (n) => { r.error = new DOMException('Encountered full disk while opening backing store for indexedDB.open.', 'QuotaExceededError'); const e = new Event('error'); r.dispatchEvent(e); r[n]?.(e); };
        setTimeout(() => end('onerror'), 1);
        return r;
      };
    });
    let p = await open(ctx);
    await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ saves: [{ name: 'Here.sav', size: 1, mtime: 1, cloud: false }] })), LIST);
    await p.close();
    p = await open(ctx);
    await ready(p);
    const said = await card(p);
    check('a full disk: the card says that the saves cannot be read now, not that they are gone', /The disk is full, so the browser cannot open its storage/.test(said ?? '') && !/deleted/.test(said), said);
    await shot(p, 'diskfull');
    await start(p);
    await p.waitForTimeout(3000);
    await p.evaluate(() => { for (const n of window.Module.FS.readdir('/user')) if (/\.sav$/.test(n)) window.Module.FS.unlink(`/user/${n}`); });
    const w = await savesWindow(p), text = await w.innerText();
    check('a full disk: Saved games says it too, not "No saved games yet"', /The disk is full/.test(await p.innerText('#saves-list')) && !/No saved games yet/.test(text), text);
    check('a full disk: the list of saves is left as it was', /Here\.sav/.test(await list(p)) && !/gone/.test(await list(p)), await list(p));
    await ctx.close();
  }
  // 4. Saved games: how to keep the saves, while the browser has not promised it.
  {
    const ctx = await context(() => { navigator.storage.persist = async () => Boolean(window.__promised); });
    const p = await open(ctx);
    await start(p);
    await noted(p, [GAME]);
    await savesWindow(p);
    await p.click('#saves-info .info-tag');
    const said = () => p.innerText('#info-bubble'), first = await said();
    check('not promised: the info button of Saved games says how to keep the saves', /Install this site as an app, and your browser won't delete its saves/.test(first), first);
    await shot(p, 'saves-tip');
    await p.evaluate(() => { window.__promised = true; });
    await p.waitForFunction(() => /agreed to keep/.test(document.getElementById('info-bubble').textContent), null, { timeout: 8000 }).catch(() => {});
    check('the page bookmarked or installed: seen by itself, in the open bubble too', /agreed to keep/.test(await said()) && !/Install this site/.test(await said())
      && /browsing data/.test(await p.innerText('#saves-risk')), await said());
    await ctx.close();
  }
  // Firefox asks the player, and Safari has rules of its own: the line is not true there.
  {
    const ctx = await context(() => { navigator.storage.persist = async () => false; }, { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Safari/605.1.15' });
    const p = await open(ctx);
    await start(p);
    await noted(p, [GAME]);
    await savesWindow(p);
    await p.click('#saves-info .info-tag');
    const said = await p.innerText('#info-bubble');
    check('Safari: its 7 days, and nothing of installing or a bookmark', /after 7 days without a visit/.test(said) && !/Install this site/.test(said), said);
    await ctx.close();
  }
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close?.();
console.log(failed ? `gone saves check: ${failed} failed` : 'gone saves check: all ok');
process.exit(failed ? 1 : 0);
