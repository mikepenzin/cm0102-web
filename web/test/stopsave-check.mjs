// The newest save after a stop (web/README.md, "The newest save after a stop"; stopsave.js): a tab that really dies on the
// screen, and what the next start says: which save, from when, the button that opens it; when it says nothing; who has it (early
// access 'stop-save'); its fit on a phone held sideways in ten languages; the keyboard. The stand-in site and engine, which
// keeps no save between visits, so the check writes them once the game runs.
//   NODE_PATH=$(npm root -g) node web/test/stopsave-check.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { crashTab } from './crash-tab.mjs';
import { fakeSaveBytes } from './fakes.mjs';
import { startDemoSite } from './demo-site.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${typeof more === 'string' ? more : JSON.stringify(more)}`}`); };
const site = await startDemoSite({ withLibrary: false }), browser = await chromium.launch();
const CARD = '#stop-save', DAY = 86400e3, SAVE = [...fakeSaveBytes(1)], inDays = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const me = (early = {}, user = {}) => ({ auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30,
  user: user && { id: 'a', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: false, admin: false, since: '2026-11-01T08:00:00.000Z', shown: { tour: true, news: '9999' }, ...user },
  early: { legend: false, features: {}, hidden: [], ...early } });

// who: the answer of /api/me; cloud: that of /api/saves, or null (no connection). o: the context's options.
async function context(who = me(), { cloud = { saves: [] }, ...o } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1, reducedMotion: 'reduce', ...o });
  ctx.setDefaultTimeout(20000);
  await ctx.route('**/api/me', (r) => r.fulfill({ json: who }));
  await ctx.route('**/api/saves**', (r) => (cloud ? r.fulfill({ json: { used: 0, maxSaves: 30, store: 's1', ...cloud } }) : r.abort()));
  // The reads of a save by stopsave.js: it takes the first bytes of its Blob.
  await ctx.addInitScript(() => { window.__reads = 0; const slice = Blob.prototype.slice; Blob.prototype.slice = function (...a) { if (/stopsave\.js/.test(new Error().stack)) window.__reads++; return slice.apply(this, a); }; });
  // No save of the stand-in's own: the card could come for it before give() takes it away, and take its one focus then (review C584).
  await ctx.addInitScript(() => { window.__noOwnSave = true; });
  await ctx.addInitScript(() => { for (const [k, v] of Object.entries({ 'cm0102-tour-seen': '1', 'cm0102-news-seen': '9999-12-31', 'cm0102-draw-seen': '1', 'cm0102-stats-consent': 'no' })) localStorage.setItem(k, v); });
  return ctx;
}
async function start(ctx, path = '') {
  const p = await ctx.newPage(); p.lines = [];
  p.on('pageerror', (e) => check('no error on the page', false, e.message));
  p.on('console', (m) => p.lines.push(m.text()));
  p.on('dialog', (d) => d.accept());
  await p.goto(site.BASE + path);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
  p.box = await p.evaluate(() => document.getElementById('go')?.offsetParent ? document.getElementById('overlay').innerText : '');
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && window.Module?.FS && JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.game);
  return p;
}
async function crash(ctx, p, how = 'here') {
  // Its last note is in the browser's storage: without it the next start is not sure, and says nothing.
  await p.waitForFunction((how) => new Promise((done) => { const o = indexedDB.open('cm0102-lastnote'); o.onsuccess = () => { const r = o.result.transaction('s').objectStore('s').get('last'); r.onsuccess = () => { o.result.close(); done(r.result?.how === how && r.result.id === JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.id); }; }; }), how, { polling: 100 });
  await crashTab(ctx, p);
}
// The saves of the folder: [name, how long ago (ms), its bytes].
const give = (p, saves, autos = []) => p.evaluate(([saves, autos, good]) => {
  const { FS } = window.Module, now = Date.now(), at = {};
  for (const n of FS.readdir('/user')) if (/\.sav$/.test(n) && n !== 'temp_save_file.sav') FS.unlink(`/user/${n}`);
  for (const [n, ago, bytes] of saves) { FS.writeFile(`/user/${n}`, new Uint8Array(bytes ?? good)); at[n] = now - ago; FS.utime(`/user/${n}`, at[n], at[n]); }
  FS.writeFile('/user/auto_saves.txt', autos.map((n) => `${good.length} ${Math.floor(at[n] / 1000)} ${n}\n`).join(''));
}, [saves, autos, SAVE]);
// Does it come to be so? Looked at in the page, every 100 ms, ms / 100 times. Not with waitForFunction and a short limit: on a busy
// machine this process stood still for seconds, and gave up with the card there and its focus on it (review C584).
const comes = (p, f, arg, ms) => p.evaluate(([f, arg, n]) => new Promise((done) => {
  const is = (0, eval)(`(${f})`), look = () => { if (is(arg)) done(true); else if (n-- <= 0) done(false); else setTimeout(look, 100); };
  look();
}), [String(f), arg, ms / 100]);
const says = (p, re, ms = 6000) => comes(p, ([c, s]) => { const e = document.querySelector(c); return e.getClientRects().length > 0 && new RegExp(s).test(e.innerText); }, [CARD, re.source], ms);
const hasFocus = (p) => comes(p, () => document.activeElement?.id === 'stop-save', null, 4000);
const silent = async (p) => { await p.waitForTimeout(2600); return p.locator(CARD).isHidden(); };
const text = (p) => p.locator(CARD).innerText();
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const TWO = [['Old Career.sav', 3 * DAY], ['My Career.sav', 1000]];
const parts = [];
const part = (what, f) => parts.push(run(what, f));                          // side by side, each in contexts of its own
async function run(what, f) { try { await f(); } catch (e) { check(`${what}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } }
// A visit that ends as end() ends it, then the next one with these saves.
async function after(ctx, saves = TWO, { end = crash, autos = [], path = '' } = {}) { await end(ctx, await start(ctx)); const p = await start(ctx, path); await give(p, saves, autos); return p; }

part('a stop', async () => {
  const ctx = await context(me({ legend: true, features: { 'stop-save': inDays(9) } }));
  let p = await after(ctx);
  check('Club Legend: after a stop on screen the newest save and when, with the badge', await says(p, /The game stopped last time\. Your newest save is My Career\.sav, from (today|yesterday) .*Early access/), await text(p));
  check('it read a save for that (the count works)', await p.evaluate(() => window.__reads) > 0);
  check('the start box said nothing of it', !/stopped/.test(p.box), p.box);
  check('the card has the keyboard\'s focus, not a button of it', await hasFocus(p));
  await shot(p, 'card');
  await p.keyboard.press('Tab');
  const first = await p.evaluate(() => document.activeElement?.textContent);
  await p.keyboard.press('Tab');
  check('Tab goes to Open it, then Close', first === 'Open it' && await p.evaluate(() => document.activeElement?.textContent) === 'Close', first);
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Enter');
  check('Open it opens the save as Play does, and the card goes', (await p.evaluate(() => window.__played)).join() === 'My Career.sav' && await p.locator(CARD).isHidden(), await p.evaluate(() => window.__played));
  await crash(ctx, p);
  p = await start(ctx);
  await give(p, [['Old Career.sav', 40 * DAY], ['Career (auto).sav', DAY]], ['Career (auto).sav']);
  check('the newest is an Auto Save: it says so, and a day before says yesterday', await says(p, /Your newest save is the Auto Save Career \(auto\)\.sav, from yesterday /), await text(p));
  await give(p, [['Old Career.sav', 40 * DAY], ['Bad.sav', 0, [1, 2, 3]]]);
  check('one that does not read is passed over; an older one has its date', await says(p, new RegExp(`Your newest save is Old Career\\.sav, from (?!today|yesterday).*${new Date(Date.now() - 40 * DAY).getFullYear()}`)), await text(p));
  await p.locator(`${CARD} [data-close]`).click();
  check('Close closes it, for good', await silent(p) && await p.evaluate(() => document.activeElement?.id) === 'canvas');
  await p.close();
  p = await start(ctx);
  await give(p, TWO);
  check('told once: not at the start after a normal close', await silent(p));
  await crash(ctx, p);
  p = await start(ctx);
  await give(p, []);
  check('no save: no line', await silent(p));
  await give(p, TWO);
  await says(p, /My Career/);
  await p.evaluate(() => { window.__inGame = true; });
  check('a game in play: the line goes', await silent(p));
  await ctx.close();
});

part('no stop', async () => {
  for (const [what, end] of [
    ['a close', async (ctx, p) => { await p.close({ runBeforeUnload: true }); await ctx.waitForEvent('close', { timeout: 800 }).catch(() => {}); }],
    ['a reload', async (ctx, p) => { await p.reload(); await p.waitForTimeout(500); await p.close(); }],
    ['a stop in the background', async (ctx, p) => { await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true }); Object.defineProperty(document, 'visibilityState', { get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); }); await crash(ctx, p, 'away'); }],
    ['a stop with no last note', async (ctx, p) => { await crash(ctx, p); const q = await ctx.newPage(); await q.goto(`${site.BASE}/privacy`); await q.evaluate(() => new Promise((r) => { const o = indexedDB.open('cm0102-lastnote', 1); o.onsuccess = () => { const x = o.result.transaction('s', 'readwrite'); x.objectStore('s').clear(); x.oncomplete = () => { o.result.close(); r(); }; }; })); await q.close(); }],
  ]) {
    const ctx = await context(), p = await after(ctx, TWO, { end });
    check(`nothing after ${what}`, await silent(p), await text(p));
    await ctx.close();
  }
});

// The card and the count of how visits end (visitend.js) read the same last visit: each has it, and a No to the statistics takes only the count's.
part('the statistics', async () => {
  for (const [what, no] of [['with the statistics', false], ['a No to the statistics in the visit that stopped', true]]) {
    const ctx = await context(me({}, null)), sent = [];
    const p = await start(ctx);
    if (no) await p.evaluate(() => document.getElementById('help-stats-on').click());
    const kept = await p.evaluate(() => ['cm0102-visit', 'cm0102-visit-facts'].map((k) => localStorage.getItem(k) !== null).join());
    await crash(ctx, p);
    ctx.on('request', (r) => { if (r.url().endsWith('/api/stats/end')) sent.push(r.postDataJSON().how); });
    const q = await start(ctx);
    await give(q, TWO);
    check(`${what}: the card comes after the stop`, await says(q, /My Career/), kept);
    check(`${what}: ${no ? 'its end is not counted, and only the count\'s note is gone' : 'its end is counted once, as a stop on screen'}`, kept === (no ? 'true,false' : 'true,true') && sent.join() === (no ? '' : 'screen'), `${kept} ${sent.join()}`);
    await ctx.close();
  }
});

part('typing', async () => {
  // The card comes late, over a player who types a name in the game (review C583).
  const id = (p) => p.evaluate(() => document.activeElement?.id);
  for (const [what, begin, end] of [
    ['the phone\'s keyboard is open', () => document.getElementById('kbd').focus(), () => document.getElementById('kbd').blur()],
    ['an entry of the game takes keys', () => { document.getElementById('canvas').focus(); window.__typingRow = 200; }, () => { window.__typingRow = -1; }],
  ]) {
    const ctx = await context();
    await crash(ctx, await start(ctx));
    const p = await start(ctx);
    await p.evaluate(begin);
    await p.waitForTimeout(1500);
    const was = await id(p);
    check(`${what}: no card before the typing`, await p.locator(CARD).isHidden());
    await give(p, TWO);
    const came = await says(p, /My Career/);
    await p.waitForTimeout(1500);
    check(`${what}: the card comes and leaves the focus there`, came && ['kbd', 'canvas'].includes(was) && await id(p) === was, `${was}, then ${await id(p)}`);
    await p.evaluate(end);
    check(`${what}: after the typing the card has it, so Tab reaches its buttons`, await hasFocus(p), await id(p));
    await ctx.close();
  }
});

part('one message at a time', async () => {
  const ctx = await context();
  let p = await after(ctx);
  await says(p, /My Career/);
  await p.evaluate(() => { document.getElementById('notkept-card').hidden = false; });
  check('the card of a save that is not kept comes first', await silent(p));
  await crash(ctx, p);
  // As a visit leaves it that stopped with a cloud save coming: the start box has that line, so this one stays away.
  const q = await ctx.newPage();
  await q.goto(`${site.BASE}/privacy`);
  await q.evaluate(() => localStorage.setItem('cm0102-visit', JSON.stringify({ ...JSON.parse(localStorage.getItem('cm0102-visit')), cloudFile: 'X.sav' })));
  await q.close();
  p = await start(ctx);
  await give(p, TWO);
  check('a cloud save that was coming: its own line in the start box, and not this one', /X\.sav stays in the cloud/.test(p.box) && await silent(p), p.box);
  await crash(ctx, p);
  p = await start(ctx, '/?join=ABCDEFGH');
  await give(p, TWO);
  check('an invite to an online game: the start goes there, no line', await silent(p));
  await ctx.close();
});

part('the cloud', async () => {
  for (const [what, cloud, shows] of [
    ['a newer save in the cloud that stays there', { saves: [{ name: 'New.sav', etag: '"1"', rawSize: 9, saved: Date.now() + 5 * 60000, newer: true, game: '9.9.9' }] }, false],
    ['a newer save on another device, not in the cloud yet', { saves: [], unsent: [{ name: 'New.sav', device: 'phone', deviceName: 'iPhone', saved: Date.now() + 5 * 60000 }] }, false],
    ['a cloud that was not reached', null, false],
    ['a cloud with nothing newer', { saves: [{ name: 'Old.sav', etag: '"1"', rawSize: 9, saved: Date.now() - 9 * DAY, newer: true, game: '9.9.9' }] }, true],
  ]) {
    const ctx = await context(me({}, { cloud: true }), { cloud }), p = await after(ctx);
    check(`Cloud Saves, ${what}: ${shows ? 'the line' : 'no older save is called the newest'}`, shows ? await says(p, /Your newest save is My Career\.sav/) : await silent(p), await text(p));
    await ctx.close();
  }
});

part('who has it', async () => {
  for (const [what, who, re] of [
    ['open to everyone: no badge', me(), /^The game stopped last time\. Your newest save is My Career\.sav, from [^\n]*(?<!Early access)\n+Open it/],
  ]) {
    const ctx = await context(who), p = await after(ctx);
    check(what, await says(p, re), await text(p));
    await ctx.close();
  }
  // No locked line for this feature: no offer after a crash (stopsave.js).
  const early = { features: { 'stop-save': inDays(9) } };
  for (const [what, who] of [['below Club Legend, before the day', me(early)], ['signed out, before the day', me(early, null)], ['not released', me({ hidden: ['stop-save'] })]]) {
    const ctx = await context(who), p = await after(ctx);
    check(`${what}: nothing after a stop, no locked line`, await silent(p) && await p.locator('.early-locked:visible').count() === 0);
    check(`${what}: no save is read for it (review C582)`, await p.evaluate(() => window.__reads) === 0, String(await p.evaluate(() => window.__reads)));
    await ctx.close();
  }
});

for (const codes of [['en', 'de', 'es', 'pt', 'it'], ['fr', 'nl', 'da', 'no', 'sv']]) part('languages', async () => {
  const LONG = [['Wolverhampton Wanderers 01.sav', 40 * DAY]];
  const ctx = await context(me({ legend: true, features: { 'stop-save': inDays(9) } }), { viewport: { width: 667, height: 375 }, isMobile: true, hasTouch: true });
  for (const code of codes) {
    const p = await after(ctx, LONG, { path: `/?lang=${code}` });
    await says(p, /Wolverhampton/);
    const fits = async () => p.evaluate((c) => { const e = document.querySelector(c), r = e.getBoundingClientRect(), inside = (b, o) => b.left >= o.left - 1 && b.right <= o.right + 1 && b.top >= o.top - 1 && b.bottom <= o.bottom + 1;
      return r.height > 0 && inside(r, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }) && [...e.querySelectorAll('button')].every((b) => inside(b.getBoundingClientRect(), r) && b.scrollWidth <= b.clientWidth + 1); }, CARD);
    const wide = await fits(), said = await text(p);
    await shot(p, `phone-sideways-${code}`);
    await p.setViewportSize({ width: 375, height: 667 });
    await p.waitForTimeout(200);
    const tall = await fits();
    await shot(p, `phone-${code}`);
    check(`${code}: it fits a phone sideways and upright${code === 'en' ? '' : ', in its own words'}`, wide && tall && (code === 'en' || !/The game stopped|Open it/.test(said)), { wide, tall, said });
    await p.setViewportSize({ width: 667, height: 375 });
    await crash(ctx, p);
  }
  await ctx.close();
});

await Promise.all(parts);
await browser.close();
await site.close();
console.log(failed ? `stop save check: ${failed} failed` : 'stop save check: all ok');
process.exit(failed ? 1 : 0);
