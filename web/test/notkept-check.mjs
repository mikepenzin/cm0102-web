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
    if (up) { await start(p); check('blocked, the old address: the card names the new address', /We've moved to/.test(await p.textContent('#move-card'))); }
    await ctx.close();
    await moved.close?.();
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
    await ctx.close();
  }
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
await site.close?.();
for (const d of folders) rmSync(d, { recursive: true, force: true });
console.log(failed ? `not kept check: ${failed} failed` : 'not kept check: all ok');
process.exit(failed ? 1 : 0);
