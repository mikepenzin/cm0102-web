// How a visit ended, as the next visit tells it (lastvisit.js, createLastNote; docs/research/2026-12-23-android-stops.md):
// a real Chromium with an Android phone's emulation, the stand-in engine, and the visit ended in each way that a phone
// ends it. A crash or a kill on screen is a sudden stop; a page that was closed, or was in the background, is not, also
// when the whole browser is killed at once after it (a player swipes Chrome away: localStorage reaches the disk
// seconds later, so the mark there still says "on screen").
//
//   node web/test/lastclose-check.mjs [a part of a case's name]
//
// Its own Chromium for each case, over CDP: Playwright keeps every page visible, and a browser that is killed and
// started again on the same profile is not its thing. Ends only the processes it started. About a minute.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { startDemoSite } from './demo-site.mjs';

// The browser: the ready one of the cloud sessions, else Playwright's full Chromium (its headless shell has no tabs to hide).
const CHROME = existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium'
  : createRequire(`${process.env.NODE_PATH ?? ''}/`)('playwright').chromium.executablePath();
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const site = await startDemoSite({ statsMode: 'optout', withLibrary: false });
let failed = 0;
const check = (ok, what, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); };

async function launch(dir) {
  rmSync(join(dir, 'DevToolsActivePort'), { force: true });
  const p = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--no-proxy-server', '--remote-debugging-port=0', `--user-data-dir=${dir}`, 'about:blank'], { stdio: 'ignore', detached: true });
  const kill = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* gone */ } };
  try {
    let at = [];
    for (let i = 0; i < 150 && !at[1]; i++) { await sleep(100); try { at = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* not yet */ } }
    const ws = new WebSocket(`ws://127.0.0.1:${at[0]}${at[1]}`);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('no browser')); });
    let n = 0;
    const waiting = new Map(), heard = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data), w = waiting.get(m.id);
      if (!m.id) { for (const f of heard) f(m); return; }
      waiting.delete(m.id);
      if (m.error) w.j(new Error(m.error.message)); else w.r(m.result);
    };
    const send = (method, params = {}, sessionId = undefined) => new Promise((r, j) => { waiting.set(++n, { r, j }); ws.send(JSON.stringify({ id: n, method, params, sessionId })); });
    const tab = async (url = null) => {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (m, a) => send(m, a, sessionId);
      await s('Page.enable');
      // What a visit finds in the storage, read before the page's own code: for the message of a check that fails. Of the mark not its log lines.
      await s('Page.addScriptToEvaluateOnNewDocument', { source: `try { const { tail, ...mark } = JSON.parse(localStorage.getItem('cm0102-visit') ?? '{}'), was = window.__was = { facts: localStorage.getItem('cm0102-visit-facts'), mark, note: 'not read' }, idb = indexedDB, open = IDBFactory.prototype.open;
        idb.databases().then((l) => { if (!l.some((d) => d.name === 'cm0102-lastnote')) { was.note = 'none'; return; }
          const r = open.call(idb, 'cm0102-lastnote'); r.onsuccess = () => { const d = r.result; try { const g = d.transaction('s').objectStore('s').get('last'); g.onsuccess = () => { was.note = g.result ?? 'none'; }; } catch (e) { was.note = e.name; } d.close(); }; }).catch(() => {}); } catch { /* no storage */ }` });
      // The page's connection to the note's database, for the case where the browser closes it.
      await s('Page.addScriptToEvaluateOnNewDocument', { source: `{ const open = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function (...a) { const r = open.apply(this, a); if (a[0] === 'cm0102-lastnote') r.addEventListener('success', () => { window.__noteDb = r.result; }); return r; }; }
        { const real = window.fetch; window.__ends = []; window.fetch = function (u, o) { if (String(u).includes('/api/stats/end')) window.__ends.push(o.body); if (String(u).includes('/api/report')) window.__report = o.body; return real.apply(this, arguments); }; }` });
      await s('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Linux armv81', userAgentMetadata: { platform: 'Android', platformVersion: '15', architecture: '', model: 'Phone', mobile: true } });
      await s('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1, mobile: true });
      heard.push((m) => { if (m.sessionId === sessionId && m.method === 'Page.javascriptDialogOpening') s('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}); });
      if (url) await s('Page.navigate', { url });
      const ev = async (expression) => (await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })).result?.value;
      return { targetId, s, ev, front: () => send('Target.activateTarget', { targetId }) };
    };
    const killTabs = async () => { for (const x of (await send('SystemInfo.getProcessInfo')).processInfo) if (x.type === 'renderer') { try { process.kill(x.id, 'SIGKILL'); } catch { /* gone */ } } };
    return { send, tab, kill, killTabs, dir };
  } catch (e) { kill(); throw e; }
}
const until = async (t, expression, ms = 30000) => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { const v = await t.ev(expression).catch(() => null); if (v) return v; }
  return null;
};
const play = async (t) => {
  const on = await until(t, `(() => { if (document.querySelector('#whatsnew[open]')) document.getElementById('whatsnew-ok')?.click();
    const go = document.getElementById('go'); if (go && !window.__went) { window.__went = true; go.click(); }
    return Boolean(window.__fake) && JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.step === 'in the game'; })()`);
  if (!on) throw new Error('the game did not start');
  for (const type of ['mousePressed', 'mouseReleased']) await t.s('Input.dispatchMouseEvent', { type, x: 200, y: 600, button: 'left', clickCount: 1 });
};
// What the next visit's log says of the last one: 'stop', 'away', 'closed' (with a cloud save coming), or 'nothing'.
const told = async (t) => {
  const log = await until(t, `(() => { const l = document.getElementById('log')?.textContent ?? ''; return /already in this browser/.test(l) ? l : null; })()`);
  if (!log) return 'the next visit did not start';
  return /the last visit stopped without the page closing/.test(log) ? 'stop' : /the last visit was closed in the background/.test(log) ? 'away' : /the last visit was closed, while/.test(log) ? 'closed' : 'nothing';
};
// How the last visit ended, as this one sends it to be counted (visitend.js; web/README.md, "How visits end"): [how, the body], or null when nothing is sent.
const sentEnd = async (t, ms) => {
  const all = JSON.parse(await until(t, 'window.__ends?.length ? JSON.stringify(window.__ends) : null', ms) ?? '[]');
  if (all.length > 1) return ['sent more than once', all.join()];
  return all.length ? [JSON.parse(all[0]).how, all[0]] : null;
};
const KEPT_NONE = "['cm0102-visit-facts', 'cm0102-save-sets'].every((k) => localStorage.getItem(k) === null)";
const HOW = { stop: 'screen', away: 'background', nothing: 'closed' };
// The page goes to the background or comes back. The looks are made and counted in the page, 50 of them, every 100 ms: a check whose own
// process stands still on a busy machine could give up after 5 s with one look or none (as in stopsave-check.mjs, comes).
const turned = async (t, hidden) => {
  if (!await t.ev(`new Promise((done) => { let n = 50; const look = () => { if (document.hidden === ${hidden}) done(true); else if (n-- <= 0) done(false); else setTimeout(look, 100); }; look(); })`)) throw new Error(`the page is ${hidden ? 'not' : 'still'} hidden`);
};
// "Not hidden" came in about one CI run of thirty, with the page answering, and never here in thousands of tries (30 December 2026): the
// message says what the page and the browser saw, for the cause.
const hide = async (b, t) => {
  await t.ev("window.__seen = [[document.visibilityState, Math.round(performance.now())]], document.addEventListener('visibilitychange', () => window.__seen.push([document.visibilityState, Math.round(performance.now())]))");
  const from = Date.now(), u = await b.tab(), made = Date.now();
  await u.front();
  const front = Date.now();
  try { await turned(t, true); } catch (e) {
    const of = async (x) => `${(await b.send('Browser.getWindowForTarget', { targetId: x.targetId }).catch((err) => ({ windowId: err.message }))).windowId} ${await x.ev('JSON.stringify([document.visibilityState, document.hasFocus(), Math.round(performance.now()), window.__seen])').catch((err) => err.message)}`;
    throw new Error(`${e.message} (the other tab made in ${made - from} ms, in front in ${front - made} ms; window and state of the page: ${await of(t)}; of the other tab: ${await of(u)})`);
  }
};
const show = async (t) => { await t.front(); await turned(t, false); };
// A visit of 7 s, and what it has in localStorage is on the disk. Chrome writes it 5 s after a change, but after that write the next one waits up
// to a minute: on a busy machine the visit before had used the first, and 7 s alone found nothing of this one there (30 December 2026). A
// word of the check's own beside the page's: one write takes all that changed. Read in a copy, for the browser has the file open.
let words = 0;
const onDisk = (dir, word) => {
  const copy = mkdtempSync(join(tmpdir(), 'cm0102-lastclose-ls-'));
  try {
    for (const f of ['LocalStorage', 'LocalStorage-wal']) if (existsSync(join(dir, 'Default', f))) copyFileSync(join(dir, 'Default', f), join(copy, f));
    const db = new DatabaseSync(join(copy, 'LocalStorage'));
    try { return db.prepare('SELECT value FROM map_entries').all().some((r) => Buffer.from(r.value).includes(word)); } finally { db.close(); }
  } catch { return false; } finally { rmSync(copy, { recursive: true, force: true }); }   // copied in the middle of a write: the next look
};
const kept = async (b, t) => {
  const word = `on-disk-${++words}-`;
  await t.ev(`localStorage.setItem('cm0102-check', '${word}')`);
  await sleep(7000);
  for (const end = Date.now() + 90000; !onDisk(b.dir, word); await sleep(250)) if (Date.now() > end) throw new Error('the visit did not come to the disk');
};

// The mark and the note as a visit with a cloud save coming leaves them; a tab on another page of the site.
async function seeded(b, played, how) {
  await b.send('Target.closeTarget', { targetId: played.targetId });
  const t = await b.tab(`${site.BASE}/privacy.html`);
  if (!await until(t, "location.pathname === '/privacy.html' && document.readyState === 'complete'")) throw new Error('no page of the site to make the marks on');
  if (!await t.ev(`new Promise((ok) => { const at = Date.now() - 5000, r = indexedDB.open('cm0102-lastnote', 1);
    localStorage.setItem('cm0102-visit', JSON.stringify({ step: 'getting X.sav from the cloud', cloudFile: 'X.sav', at: at - 1, id: 'old' }));
    r.onsuccess = () => { const x = r.result.transaction('s', 'readwrite'); x.objectStore('s').put({ id: 'old', how: '${how}', at }, 'last'); x.oncomplete = () => { r.result.close(); ok(true); }; };
    r.onerror = () => ok(false); })`)) throw new Error('the marks were not made');
  return t;
}

// [what, how the visit ends (true: the browser goes too), what the next visit says of it]
const CASES = [
  ['a reload', async (b, t) => { await t.s('Page.reload'); await sleep(1000); return t; }, 'nothing'],
  ['a game in play, the tab closed', async (b, t) => { await t.ev('window.__inGame = true'); await sleep(200); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500); }, 'nothing'],
  ['a game in play that was loaded, the tab closed', async (b, t) => { await t.ev('window.__saveLoaded = 9e6, window.__inGame = true'); await sleep(200); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500); }, 'nothing'],
  ['the tab closed', async (b, t) => { await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500); }, 'nothing'],
  ['the statistics are off, the tab closed', async (b, t) => { await t.ev("localStorage.setItem('cm0102-stats', 'off')"); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500); }, 'nothing'],
  ['the statistics are off: a No in another tab while the game runs, then the tab closed', async (b, t) => {
    if (!await until(t, "localStorage.getItem('cm0102-visit-facts')", 5000)) throw new Error('no note of the visit');
    const u = await b.tab(`${site.BASE}/privacy.html`); if (!await until(u, "location.pathname === '/privacy.html' && document.readyState === 'complete'")) throw new Error('no second tab');
    await u.ev("localStorage.setItem('cm0102-save-sets', '{\"A.sav\":\"own\"}'), localStorage.setItem('cm0102-stats', 'off')");
    if (!await until(u, KEPT_NONE, 5000)) throw new Error('the first tab kept its note');
    await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500);
    if (!await u.ev(KEPT_NONE)) throw new Error('the first tab wrote its note again');
  }, 'nothing'],
  ['the statistics are off: a No in Settings with no game running', async (b, t) => {
    await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500);
    const u = await b.tab(site.BASE); if (!await until(u, "window.__ends?.length && document.getElementById('help-stats-on')?.checked")) throw new Error('no box in Settings');
    await u.ev("localStorage.setItem('cm0102-save-sets', '{\"A.sav\":\"own\"}'), localStorage.setItem('cm0102-visit-facts', '{\"how\":\"closed\"}'), document.getElementById('help-stats-on').click()");
    if (!await u.ev(KEPT_NONE)) throw new Error('something was kept');
    await b.send('Target.closeTarget', { targetId: u.targetId }); await sleep(500);
  }, 'nothing'],
  // A start that failed is no visit that stopped (review C586): the game's files refused, the box, the tab closed.
  ['a start that failed on a game file, then the tab closed: no end', async (b, t) => {
    await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500);
    const u = await b.tab(); await u.s('Page.addScriptToEvaluateOnNewDocument', { source: "{ const real = window.fetch; window.fetch = function (x, o) { return /\\/game\\//.test(String(x?.url ?? x)) ? Promise.reject(new TypeError('Failed to fetch')) : real.apply(this, arguments); }; }" });
    await u.s('Page.navigate', { url: site.BASE }); await until(u, 'window.__ends?.length');
    await u.ev("new Promise((r) => { const q = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); q.then((l) => Promise.all(l.map((d) => new Promise((x) => { const k = indexedDB.deleteDatabase(d.name); k.onsuccess = k.onerror = k.onblocked = x; })))).then(r); })");
    await u.ev('caches.keys().then((l) => Promise.all(l.map((k) => caches.delete(k))))');
    await u.s('Page.reload'); await sleep(1000);
    if (!await until(u, `(() => { if (document.querySelector('#whatsnew[open]')) document.getElementById('whatsnew-ok')?.click(); const go = document.getElementById('go'); if (go?.offsetParent && !window.__went) { window.__went = true; go.click(); } return /did not load/i.test(document.getElementById('overlay')?.textContent ?? ''); })()`, 40000)) throw new Error(`no error box: ${await u.ev("document.getElementById('overlay')?.textContent")}`);
    await b.send('Target.closeTarget', { targetId: u.targetId }); await sleep(500);
  }, 'nothing'],
  ['an error box, then the tab closed', async (b, t) => { await t.ev('void window.Module.onAbort?.("made up")').catch(() => {}); if (!await until(t, "/stopped/i.test(document.getElementById('overlay')?.textContent ?? '')", 8000)) throw new Error('no error box'); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500); }, 'nothing'],
  // Chrome hides the page before it closes it, and on a busy machine the page's last word does not always reach the disk: "closed in the background" is a
  // known answer too (8 of 25 with every core busy, 26 December 2026; web/README.md, "How visits end"). A sudden stop is not.
  ['the browser closed as usual, the game on screen', async (b, t) => { await kept(b, t); b.send('Browser.close').catch(() => {}); await sleep(2000); return true; }, ['nothing', 'away']],
  // The browser closed between the page's last writes: the mark is off, and neither the visit's note nor the last note has "closed" (3 of 345 closes
  // on a busy machine, 31 December 2026: nothing was counted, or "in the background").
  ['the browser closed as usual, only the mark\'s removal kept', async (b, played) => {
    const t = await seeded(b, played, 'here');
    await t.ev("localStorage.removeItem('cm0102-visit'), localStorage.setItem('cm0102-visit-facts', '{\"app\":false}')");
    await t.s('Page.navigate', { url: site.BASE }); return t;
  }, 'nothing'],
  ['the tab killed on screen', async (b) => { await b.killTabs(); await sleep(500); }, 'stop'],
  // The note's database refused: the report says that the note was not read, and why.
  ['the tab killed on screen, and the next visit cannot open the note\'s database', async (b) => {
    await b.killTabs(); await sleep(500);
    const u = await b.tab();
    await u.s('Page.addScriptToEvaluateOnNewDocument', { source: `{ const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { if (a[0] === 'cm0102-lastnote') throw new DOMException('made up', 'UnknownError'); return open.apply(this, a); }; }` });
    await u.s('Page.navigate', { url: site.BASE });
    const body = await until(u, 'window.__report', 20000);
    if (!/the last note was not read: failed \(UnknownError\)/.test(body ?? '')) throw new Error(`the report does not say it: ${String(body).slice(-200)}`);
    return u;
  }, 'stop'],
  // The first visit is long enough to use the quick write of localStorage (kept).
  // The note there is the first visit's: the second could not write its own, so its swiped-away browser is told as a stop, with the reason (review C393).
  ['closed, then a visit whose note is refused, and the whole browser killed 0.3 s after it went to the background', async (b, t) => {
    await kept(b, t); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500);
    const u = await b.tab();
    await u.s('Page.addScriptToEvaluateOnNewDocument', { source: `{ const open = IDBFactory.prototype.open; IDBFactory.prototype.open = function (...a) { if (a[0] === 'cm0102-lastnote') throw new DOMException('made up', 'UnknownError'); return open.apply(this, a); }; }` });
    await u.s('Page.navigate', { url: site.BASE }); await u.front(); await play(u);
    await kept(b, u); await hide(b, u); await sleep(300); b.kill(); return true;
  }, 'stop', /the last note was not read: of an earlier visit"\]/],
  ['the tab killed in the background', async (b, t) => { await hide(b, t); await sleep(300); await b.killTabs(); await sleep(500); }, 'away'],
  ['the tab killed while frozen in the background', async (b, t) => { await hide(b, t); await t.s('Page.setWebLifecycleState', { state: 'frozen' }); await sleep(300); await b.killTabs(); await sleep(500); }, 'away'],
  ['the tab killed after it came back from the background', async (b, t) => { await hide(b, t); await sleep(300); await show(t); await sleep(300); await b.killTabs(); await sleep(500); }, 'stop'],
  // Browsers close a page's database by themselves in the background (WebKit; Chrome on Android for memory): a note that
  // was not kept after that must not hide a stop on screen (review C324).
  ['the tab killed on screen, the note\'s database closed while it was in the background', async (b, t) => {
    await hide(b, t); await sleep(300);
    if (!await t.ev(`window.__noteDb ? (window.__noteDb.close(), window.__noteDb.dispatchEvent(new Event('close')), true) : false`)) throw new Error('no database of the note');
    await show(t); await sleep(7000); await b.killTabs(); await sleep(500);
  }, 'stop'],
  ['the whole browser killed on screen', async (b, t) => { await kept(b, t); b.kill(); return true; }, 'stop'],
  ['the whole browser killed 0.3 s after it went to the background', async (b, t) => { await kept(b, t); await hide(b, t); await sleep(300); b.kill(); return true; }, 'away'],
  // Chrome writes a site's localStorage at most 60 times an hour, and the mark changes every 5 s: after the first write
  // the next one waits up to a minute.
  ['the whole browser killed 15 s after it went to the background', async (b, t) => { await kept(b, t); await hide(b, t); await sleep(15000); b.kill(); return true; }, 'away'],
  // A cloud save was coming (cloudFile): the marks as such a visit leaves them, for the stand-in site has no cloud saves here.
  // The start box says that the save stays in the cloud in each of these; only a stop on screen is one.
  ...[['closed', 'closed'], ['away', 'away'], ['here', 'stop']].map(([how, want]) => [`a cloud save was coming, the last note says ${how}`, async (b, played) => {
    const t = await seeded(b, played, how);
    await t.s('Page.navigate', { url: site.BASE });
    if (!await until(t, "document.querySelector('#whatsnew[open]') && document.getElementById('whatsnew-ok')?.click(), /X\\.sav stays in the cloud on this device for now/.test(document.getElementById('overlay')?.textContent ?? '')", 20000)) throw new Error('the start box does not say that the save stays in the cloud');
    return t;
  }, want]),
  // A second visit soon after the first: the disk can still have the first one's mark, for the site's writes wait.
  ['played, reloaded and played again, then the whole browser killed 0.3 s after it went to the background', async (b, t) => {
    await kept(b, t); await t.s('Page.reload'); await sleep(500); await play(t); await sleep(1500); await hide(b, t); await sleep(300); b.kill(); return true;
  }, ['nothing', 'away']],
  ['played, reloaded and played again, then the whole browser killed 0.3 s after the tab closed', async (b, t) => {
    await kept(b, t); await t.s('Page.reload'); await sleep(500); await play(t); await sleep(1500); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(300); b.kill(); return true;
  }, 'nothing'],
  ['played, reloaded and played again, then the whole browser killed on screen', async (b, t) => {
    await kept(b, t); await t.s('Page.reload'); await sleep(500); await play(t); await sleep(1500); b.kill(); return true;
  }, 'stop'],
  // A cloud save was coming, so the next visit waits at its start box: the mark that it took off is still on the disk.
  ['a stop on screen, told by the next visit, then the whole browser killed at its start box: not told again', async (b, played) => {
    const t = await seeded(b, played, 'here'); await kept(b, t);
    await t.s('Page.navigate', { url: site.BASE }); if (await told(t) !== 'stop') throw new Error('the stop was not told the first time');
    await sleep(1000); b.kill(); return true;
  }, 'closed'],
  ['the tab frozen and thrown away by the browser (discard)', async (b, t) => {
    await hide(b, t); await t.s('Page.setWebLifecycleState', { state: 'frozen' }); await sleep(300); await b.killTabs(); await sleep(500);
  }, 'away'],
  ['another page of the site and back with the back button, then closed', async (b, t) => {
    await t.ev("location.href = '/privacy'"); await sleep(1500); await t.ev('history.back()'); await sleep(2500); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(500);
  }, 'nothing'],
  ['another page of the site, and the whole browser killed there', async (b, t) => {
    await kept(b, t); await t.ev("location.href = '/privacy'"); await sleep(1000); b.kill(); return true;
  }, 'nothing'],
  ['Restart Game, the site\'s own reload, played on, then the whole browser killed 0.3 s after the tab closed', async (b, t) => {
    await kept(b, t); if (!await t.ev("window.__before = true, typeof window.Module?.rtRestart === 'function'")) throw new Error('no Restart Game');
    t.ev('void window.Module.rtRestart()').catch(() => {});
    if (!await until(t, '!window.__before', 15000)) throw new Error('the page did not load again');
    await play(t); await sleep(1500);
    await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(300); b.kill(); return true;
  }, 'nothing'],
  ['a second tab takes the game, then both are closed', async (b, t) => {
    const u = await b.tab(site.BASE); await u.front();
    if (!await until(u, `(() => { document.getElementById('whatsnew-ok')?.offsetParent && document.getElementById('whatsnew-ok').click(); const g = document.getElementById('go'); if (g?.offsetParent && !window.__g) { window.__g = 1; g.click(); }
      const h = [...document.querySelectorAll('#overlay button')].find((x) => /Play here/.test(x.textContent)); if (h && !window.__h) { window.__h = 1; h.click(); } return Boolean(window.__fake); })()`, 60000)) throw new Error(`the second tab did not get the game: ${await u.ev("document.getElementById('overlay')?.textContent.slice(0, 200)")}`);
    await sleep(1500); for (const x of [u, t]) await b.send('Target.closeTarget', { targetId: x.targetId }); await sleep(500);
  }, 'nothing'],
  ['the note\'s database closed while on screen, then the whole browser killed 0.3 s after it went to the background', async (b, t) => {
    await kept(b, t); if (!await t.ev(`window.__noteDb ? (window.__noteDb.close(), window.__noteDb.dispatchEvent(new Event('close')), true) : false`)) throw new Error('no database of the note');
    await sleep(1500); await hide(b, t); await sleep(300); b.kill(); return true;
  }, 'away'],
  ['the note\'s database closed while on screen, then the whole browser killed 0.3 s after the tab closed', async (b, t) => {
    await kept(b, t); if (!await t.ev(`window.__noteDb ? (window.__noteDb.close(), window.__noteDb.dispatchEvent(new Event('close')), true) : false`)) throw new Error('no database of the note');
    await sleep(1500); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(300); b.kill(); return true;
  }, 'nothing'],
  ['the whole browser killed 0.3 s after the tab closed', async (b, t) => { await kept(b, t); await b.send('Target.closeTarget', { targetId: t.targetId }); await sleep(300); b.kill(); return true; }, 'nothing'],
].filter(([what]) => what.includes(process.argv[2] ?? ''));

async function one([what, end, want, report = null]) {
  const dir = mkdtempSync(join(tmpdir(), 'cm0102-lastclose-'));
  let b = null;
  try {
    b = await launch(dir);
    const t = await b.tab(site.BASE);
    await play(t);
    const r = await end(b, t);
    if (r === true) { await sleep(300); b = await launch(dir); }
    const next = r?.ev ? r : await b.tab(site.BASE);
    const got = await told(next);
    const wants = [want].flat(); want = wants[0];
    check(wants.includes(got), `${what}: the next visit says ${want === 'stop' ? 'a sudden stop' : want === 'away' ? 'closed in the background' : want === 'closed' ? 'closed' : 'nothing'}`, wants.includes(got) ? '' : got);
    if (report) { const body = await until(next, 'window.__report', 6000); check(report.test(body ?? ''), `${what}: the report's last line says why`, String(body).slice(-160)); }
    // The cases with a made note of the last visit leave no real one here.
    if (!/a cloud save was coming|told by the next visit/.test(what)) {
      const how = /^the statistics are off|: no end$/.test(what) ? null : what.startsWith('an error box') ? 'screen' : what === 'the browser closed as usual, the game on screen' ? HOW[got] : HOW[wants.at(-1)];
      // One that is to come has time on a busy machine; for none, 6 s are waited out.
      const sent = await sentEnd(next, how === null ? 6000 : 20000), said = `${JSON.stringify(sent)}${sent?.[0] === (how ?? undefined) ? '' : `; the visit found ${await next.ev('JSON.stringify(window.__was)')}`}`;
      if (how === null) check(sent === null && await next.ev("localStorage.getItem('cm0102-visit-facts') === null"), `${what}: nothing is sent and nothing is kept`, said);
      else if (what.startsWith('a game in play')) check(sent?.[0] === how && /"leagues":2,"season":2003/.test(sent[1]) && /"set":"3\.9\.60"/.test(sent[1]) === !what.includes('loaded'), `${what}: counted with its leagues and season, its data set only when it was made here`, said);
      else check(sent?.[0] === how && /"app":false/.test(sent[1]) && !/sav|name/i.test(sent[1]), `${what}: it is counted as "${how}", with no name`, said);
    }
  } catch (e) { check(false, what, e.message); } finally {
    b?.kill();
    await sleep(200);
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}
await Promise.all([1, 2, 3].map(async () => { while (CASES.length) await one(CASES.shift()); }));
await site.close();
console.log(failed ? `last close check: ${failed} failed` : 'last close check: all ok');
process.exit(failed ? 1 : 0);
