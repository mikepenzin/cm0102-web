// The 2D match online (web/matchview.js, src/recomp_rt/win/match_record.c): the host and a friend play each other, each in their own page, through a local
// relay. The host opens the Charity Shield save (tests/fixtures/cup_eves.py, shield: Man Utd against Liverpool) as a network game, the friend joins and takes
// Liverpool, and both go on to the match. The host has the 2D match on. Every tick of the match is noted, whichever of the two stepped it (review C647), every
// goal told is played on the pitch and never before its line, no man jumps, and the friend's own screen has the match as before.
//
//   NODE_PATH=$(npm root -g) node tests/online/browser_match_2d.mjs <game folder> <build-web> <eve-shield.sav> [--off] [--shots <folder>] [--asyncify]
//
// --off: the same with the option off, for the time the match takes the friend. By hand (needs the game files).
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../../web/server.mjs';
import { createOnline as createRelay } from '../../web/online.mjs';
import { signPass } from '../../web/onlinepass.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');     // NODE_PATH, as the web checks
const args = process.argv.slice(2);
const [gameDir, buildDir, save] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--shots'));
const shots = resolve(args.includes('--shots') ? args[args.indexOf('--shots') + 1] : 'online-match-2d');
const asyncify = args.includes('--asyncify'), off = args.includes('--off');
if (!save) { console.error('usage: browser_match_2d.mjs <game folder> <build-web> <eve-shield.sav> [--off] [--shots <folder>] [--asyncify]'); process.exit(2); }
mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

const SECRET = 'browser-match-2d-test-secret';
const fails = [];
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

// The site first (its port names the relay's allowed origin), then the relay.
let relayBase = '';
// <build-web>: the JSPI build; with --asyncify the folder next to it, build-web-asyncify, is the second engine.
const site = createApp({ gameDir: resolve(gameDir), buildDir: resolve(buildDir), asyncifyDir: asyncify ? `${resolve(buildDir)}-asyncify` : null,
  log: () => {}, onlineUrl: null });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${site.address().port}`;
const relay = createRelay({ secret: SECRET, origins: [BASE], trustProxy: false, log: (t) => console.log(t) });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
relayBase = `http://127.0.0.1:${relay.server.address().port}`;

const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyJSPromiseIntegration'] });
async function openPage(name, path, level = 'legend') {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const lines = [];
  // The engine's log lines (Module.print) to this script.
  await ctx.addInitScript(() => {
    let m;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
      for (const k of ['print', 'printErr']) { const f = v[k]; v[k] = (t) => { console.log(`[engine] ${t}`); f?.(t); }; }
      m = v;
    } });
  });
  // A Club Legend (the early-access rule of this slice), and the relay's address in files.json.
  await ctx.route('**/api/me', async (r) => {
    const res = await r.fetch();
    const me = await res.json();
    // The host: a Club Legend (hosting is theirs while it is early, then every member's). A friend: a free player, for
    // whom joining is free and hosting is not.
    await r.fulfill({ response: res, json: { ...me, user: { email: `${name}@example.com`, level, cloud: level !== 'free',
      shown: { news: '9999-12-31', tour: true }, options: { match_view: off ? 'off' : 'on' } },
      early: { ...(me.early ?? {}), legend: level === 'legend' } } });
  });
  await ctx.route('**/api/online/host-pass', (r) => r.fulfill({ json: { pass: signPass(SECRET, name), expireSeconds: 3600 } }));
  await ctx.route('**/files.json', async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    await r.fulfill({ response: res, json: { ...body, online: relayBase } });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (t.startsWith('[engine] ')) { lines.push(t.slice(9)); if (/lobby|net:|invite|relay/.test(t)) console.log(`${name}: ${t.slice(9)}`); } });
  page.on('pageerror', (e) => console.log(`${name}: page error: ${e.stack ?? e.message}`));
  // --asyncify: the Asyncify engine in this Chromium too (web/README.md, "Other browsers": ?engine=asyncify).
  await page.goto(`${BASE}${path}${asyncify ? `${path.includes('?') ? '&' : '?'}engine=asyncify` : ''}`);
  const go = page.locator('#go');
  await go.waitFor({ timeout: 120000 }).then(() => go.click()).catch(() => {});
  // The first visit's tour (tour.js) sits over the game: skip it.
  page.getByText('Skip the tour').click({ timeout: 240000 }).catch(() => {});
  return { page, lines, name };
}
const until = async (f, ms, what) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await f()) return true; await new Promise((r) => setTimeout(r, 250)); }
  check(false, `${what} (waited ${Math.round(ms / 1000)} s)`);
  return false;
};
// A click at the game's own position (the original's 800x600 screen, as tests/smoke/network_run.py gives them).
async function click(p, x, y) {
  const box = await p.page.locator('#canvas').boundingBox();
  const size = await p.page.evaluate(() => { const c = document.getElementById('canvas'); return { w: c.width, h: c.height }; });
  // The runtime scales the 800x600 screen to the mode's size (tests/smoke/smoke_run.py scaled_steps); the canvas's own
  // size is the mode's, and the page shows it at the box's size.
  await p.page.mouse.click(box.x + (x / 800) * box.width, box.y + (y / 600) * box.height);
}
const shot = (p, n) => p.page.screenshot({ path: `${shots}/${p.name}-${n}.png` });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The first start of a user folder: the intro, then Game Settings (smoke_run.py START): Background Changes Off, Ok.
async function firstStart(p) {
  await wait(5000);
  await click(p, 400, 300); await wait(6000);
  await click(p, 522, 272); await wait(800);
  await click(p, 662, 524); await wait(4000);
}
const running = (p) => p.lines.some((l) => /^recomp: /.test(l));

// The host's page, frame by frame: the ticks noted, the goals told and the goals played on the pitch, the men's places.
const watchHost = () => {
  const W = window.__watch = { goals: 0, early: 0, jumps: 0, shown: 0, frames: 0, noBall: 0, steps: {}, lines: [], noEvent: [], refused: 0, drawn: 0, score: null, men: 99, held: 0, moves: 0, ahead: [], delays: [] };
  let t = 0, l = 0, cuts = 0, was = 0, clock = -1, end = 0, match = 0, glided = false, of = null, moved = null, first = 0; const places = new Map(), once = new Set();
  (function look(now) {
    requestAnimationFrame(look);
    const V = window.__matchView, N = V?.notes, P = V?.picture, dt = Math.min(0.1, (now - was) / 1000); was = now;
    if (!N || !P) return;
    if (N.match !== match) { match = N.match; t = l = 0; clock = -1; }
    for (; t < N.ticks; t++) { const k = N.tick(t); if (clock >= 0 && k.end === end) W.steps[k.clock - clock] = (W.steps[k.clock - clock] ?? 0) + 1; clock = k.clock; end = k.end; W.score = k.goals; }
    for (; l < N.lines; l++) { const q = N.line(l); W.lines.push([q.text.replace(/\s+/g, ' ').trim(), Date.now()]); if (!q.event) W.noEvent.push(q.text.trim()); else { const id = N.event(q.event - 1).id; if (id === 8191 && !(l > 0 && N.line(l - 1).event === q.event)) W.goals++; if (id === 8429 && !W.was429) W.refused++; W.was429 = id === 8429; } }
    const v = new DataView(wasmMemory.buffer), top = v.getUint32(0xb74c32, true), m = v.getUint32(top, true) === 0x718e90 && v.getUint32(top + 0x14, true), r = m && v.getUint32(m + 0x5f, true);
    if (r && v.getInt32(r + 0x53, true) === 0) W.frames++;    // on the match screen, and no penalty shoot-out, which is on the usual screen
    { const q = m && v.getUint32(m + 0x5b, true); if (q && v.getUint8(q) === 8 && v.getUint32(q + 0x109, true) === 15000) W.held++; }          // the next line waits for the pitch (HOLD_MOST in match_record.c): never online
    W.ticks = t; W.drawn = P.goals; if (P.goals > W.goals) W.early++;
    if (!V.shown) { places.clear(); return; }
    W.shown++; if (!P.ball && !P.out && N.ticks) W.noBall++;          // before the first moment of the match there is none
    if (P.out || P.come) { places.clear(); glided = false; return; }          // half time: they run off, and come from the tunnel
    if (P.dim > 0.1 || P.cuts !== cuts) { cuts = P.cuts; places.clear(); }
    const men = P.places(); W.men = Math.min(W.men, men.length);
    // While the picture glides to the next moment (P.left) a man may cross the pitch in a second (matchcup-check.mjs).
    const glides = P.left > 0; for (const { id, x, y } of men) { const o = places.get(id); if (o && Math.hypot(x - o[0], y - o[1]) > 0.5 + (glides || glided ? 200 : 26) * Math.max(dt, glides || glided ? 0.017 : 0.1)) W.jumps++; places.set(id, [x, y]); }
    glided = glides; W.delays = P.delays;
    // A move on the pitch before the first line that tells it, as matchcup-check.mjs counts it.
    if (!P.brief) {
      if (of !== P) { of = P; moved = new Map(); first = N.lines; const real = P.play.event.bind(P.play); P.play.event = (e) => { const o = real(e); if (o) o.ofEvent = true; return o; }; }
      for (const o of P.play.touches) if (o.ofEvent && o.event !== undefined && o.t <= P.play.now && !moved.has(o.event)) moved.set(o.event, now);
      for (first = Math.max(first, N.lines - 30); first < N.lines; first++) { const q = N.line(first), at = moved.get(q.event - 1); if (!q.event || once.has(q.event)) continue; once.add(q.event); W.moves++; if (at !== undefined && at < now - 50) W.ahead.push([Math.round(now - at), q.text]); }
    }
  })(0);
};
// Either page's own screen: each text of the commentary bar and each minute, and when it came. The same count for the host and the friend, the option on or off.
const watchScreen = () => {
  const W = window.__screen = { lines: [], minutes: [] }; let said = '', minute = '';
  (function look() {
    requestAnimationFrame(look);
    const v = new DataView(wasmMemory.buffer), d = v.getUint32(0xb74c4c, true), n = d ? Math.min(1200, v.getInt16(d + 0x12e9a0, true)) : 0;
    for (let i = 0; i < n; i++) {
      const w = d + 0xba95e + i * 0x18c; if (!(v.getUint32(w + 0x0c, true) & 1)) continue;
      const x = (v.getInt32(w + 0x10, true) + v.getInt32(w + 0x18, true)) >> 1, y = (v.getInt32(w + 0x14, true) + v.getInt32(w + 0x1c, true)) >> 1, bar = Math.abs(x - 712) < 5 && Math.abs(y - 380) < 9;
      if (!bar && !(Math.abs(x - 72) < 4 && Math.abs(y - 44) < 8)) continue;
      let s = ''; for (let e = w + 0x80; e < w + 0x18c && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e)); s = s.replace(/\s+/g, ' ').trim();
      if (bar && s && s !== said) W.lines.push([said = s, Date.now()]); else if (!bar && /^\d/.test(s) && s !== minute) W.minutes.push([minute = s, Date.now()]);
    }
  })();
};

// What is on the pitch: a disc for each man of the picture and no other (one sent off or taken off leaves none behind), each with his number, and the grass drawn once.
const discs = () => {
  const V = window.__matchView, q = document.getElementById('matchview-pitch'), men = [...q.querySelectorAll('g[transform]')];
  return { men: men.length, places: V.picture.places().length, numbers: men.filter((m) => /^\d+$/.test(m.querySelector('text').textContent)).length, stripes: q.firstChild.querySelectorAll(':scope > rect').length };
};

// What can be pressed on a page's screen, with its words (the friend's too: its screen comes from the host's packets), and a press at the game's 1280x800.
const words = (p) => p.page.evaluate(() => {
  const v = new DataView(wasmMemory.buffer), d = v.getUint32(0xb74c4c, true), n = d ? Math.min(1200, v.getInt16(d + 0x12e9a0, true)) : 0, on = [];
  for (let i = 0; i < n; i++) {
    const w = d + 0xba95e + i * 0x18c, x = (v.getInt32(w + 0x10, true) + v.getInt32(w + 0x18, true)) >> 1, y = (v.getInt32(w + 0x14, true) + v.getInt32(w + 0x1c, true)) >> 1;
    let s = ''; if (!x || !(v.getUint32(w + 0x0c, true) & 2)) continue;
    for (let e = w + 0x80; e < w + 0xc0 && v.getUint8(e); e++) s += String.fromCharCode(v.getUint8(e));
    on.push([s.replace(/\s+/g, ' ').trim(), x, y]);
  }
  return on;
});
const at = async (p, x, y) => { const b = await p.page.locator('#canvas').boundingBox(); await p.page.mouse.move(b.x + x / 1280 * b.width, b.y + y / 800 * b.height); await p.page.mouse.down(); await wait(70); await p.page.mouse.up(); };
const say = async (p, ...wanted) => { const on = await words(p); for (const re of wanted) { const w = on.find(([t]) => re.test(t)); if (w) { await at(p, w[1], w[2]); return w[0]; } } return null; };
const sayFor = async (p, re) => { for (let i = 0; i < 20; i++) { if (await say(p, re)) { await wait(2500); return; } await wait(500); } await shot(p, 'no-button'); throw new Error(`${p.name}: no button ${re}`); };

const sav = readFileSync(save);
try {
  // ---- the host opens the save as a network game (browser_restore_host.mjs) ----
  const host = await openPage('host', '/');
  await until(() => running(host), 240000, 'the host\'s engine runs');
  await firstStart(host);
  await host.page.evaluate((b64) => Module.FS.writeFile('/user/Mine.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), sav.toString('base64'));
  await click(host, 277, 346); await wait(3500);
  await click(host, 277, 242); await wait(4000);
  await host.page.keyboard.type('Sunday', { delay: 150 }); await wait(1000);
  await click(host, 705, 572); await wait(1500);
  await click(host, 705, 572); await wait(6000);
  await click(host, 402, 255); await wait(1500);
  await click(host, 705, 572);
  if (!await until(() => relay.counts().games === 1, 240000, 'the restored game is open in the lobby')) throw new Error('no game');
  const friend = await openPage('friend', `/?join=${JSON.parse(relay.dump())[0].code}`, 'free');
  await until(() => running(friend), 240000, 'the friend\'s engine runs');
  await friend.page.locator('#online-invite-close').click({ timeout: 5000 }).catch(() => {});
  await firstStart(friend);
  await until(() => JSON.parse(relay.dump())[0]?.managers?.length === 1, 90000, 'the friend is connected through the relay');
  // ---- the host takes its club back, then the friend takes Liverpool ----
  await host.page.locator('#online button:has-text("Close")').last().click({ timeout: 5000 }).catch(() => {});
  await wait(1000); await click(host, 120, 189); await wait(2500);
  await sayFor(host, /^Yes$/);
  await sayFor(friend, /^Add Manager$/); await wait(1500);
  await click(friend, 560, 246); await wait(500); await friend.page.keyboard.type('Join', { delay: 80 }); await wait(700);
  await click(friend, 560, 310); await wait(500); await friend.page.keyboard.type('Two', { delay: 80 }); await wait(700);
  await click(friend, 560, 246); await wait(1500);
  await click(friend, 705, 572); await wait(3000);      // Next; Select Nationality: Next; Select Team, one page down
  await click(friend, 705, 572); await wait(3000);
  await click(friend, 768, 400); await wait(1500);
  for (const re of [/^Liverpool$/, /^Take Control/, /^Yes$/]) await sayFor(friend, re);
  await sayFor(friend, /^Finish$/); await sayFor(host, /^Finish$/); await wait(3000);
  // ---- to the match: both let the assistant pick the team, give the squad numbers and go on ----
  const ready = {}, picked = {}, both = [friend, host];
  for (let i = 0; i < 90 && !(ready.host && ready.friend); i++) {
    for (const p of both) {
      const on = await words(p), has = (re) => on.some(([t]) => re.test(t));
      if ((ready[p.name] = has(/^Kick Off/))) continue;
      if (has(/^Assistant$/) && !picked[p.name]) { picked[p.name] = true; await at(p, 947, 180); await wait(900); await at(p, 928, 205); await wait(1200); }
      if (has(/^Submit$/) && !picked[`${p.name} numbers`]) { picked[`${p.name} numbers`] = true; await say(p, /^Auto$/); await wait(900); }
      await say(p, /^(Submit|Yes|Ok)$/, /^Continue Game/);
    }
    await wait(1500);
  }
  check(ready.host && ready.friend, 'both are at the match');
  await shot(host, '1-kick-off');
  await host.page.evaluate(watchHost); await host.page.evaluate(watchScreen); await friend.page.evaluate(watchScreen);
  await wait(500);
  // ---- the match ----
  const start = Date.now(); let over = false, quiet = 0;
  for (let i = 0; !over && Date.now() - start < 900000; i++) {
    for (const p of both) await say(p, /^(Kick Off|Re-start|Resume)/, /^(Yes|Ok)$/);
    const on = await words(host);
    quiet = on.some(([t]) => /^(Pause|Kick Off|Re-start|Resume|Yes|Ok)/.test(t)) ? 0 : quiet + 1;
    over = quiet > 6 && on.some(([t]) => /^Match Overview/.test(t));          // no button to stop or start it: the last whistle
    if (i % 60 === 59) console.log(`... ${Math.round((Date.now() - start) / 1000)} s, minute ${await friend.page.evaluate(() => window.__screen.minutes.at(-1)?.[0])}, the host can press: ${on.map(([t]) => t).filter(Boolean).slice(2, 8).join(', ')}`);
    if (i === 40) { await shot(host, '2-match'); await shot(friend, '2-match'); }
    await wait(400);
  }
  await wait(6000);
  await shot(host, '3-end'); await shot(friend, '3-end');
  const W = await host.page.evaluate(() => window.__watch), F = await friend.page.evaluate(() => window.__screen), H = await host.page.evaluate(() => window.__screen);
  check(over, 'the match came to its end');
  if (!off) { const e = await host.page.evaluate(discs); check(e.men === e.places && e.numbers === e.men && e.stripes === 12, `a disc with its number for each man on the pitch, and no other (${JSON.stringify(e)})`); }
  const gaps = F.minutes.slice(1).map(([, t], i) => t - F.minutes[i][1]).sort((a, b) => a - b), q = (a, k) => a[Math.floor((a.length - 1) * k)];
  console.log(`= ${JSON.stringify({ off, secondsPerLine: ((F.minutes.at(-1)[1] - F.minutes[0][1]) / 1000 / Math.max(1, F.lines.length)).toFixed(2), seconds: Math.round((F.minutes.at(-1)[1] - F.minutes[0][1]) / 1000), friendLines: F.lines.length, minuteMs: [q(gaps, 0.5), q(gaps, 0.9)], ...W, delays: [0.5, 0.9, 1].map((k) => q([...W.delays].sort((a, b) => a - b), k)), ahead: W.ahead.length, lines: W.lines.length })}`);
  // How many of `of`'s lines the friend's screen had too (the last n letters the same, within five seconds), and how much later each came.
  const shared = (of, n) => { const late = [], left = [...F.lines]; for (const [text, when] of of) { const k = left.findIndex(([t, w]) => t.slice(-n) === text.slice(-n) && Math.abs(w - when) < 5000); if (k >= 0) late.push(left.splice(k, 1)[0][1] - when); } return late.sort((a, b) => a - b); };
  const share = (of, n) => `${shared(of, n).length} of ${of.length}`;
  console.log(`= the friend's lines: of the host's screen ${share(H.lines, 12)} (12 letters), ${share(H.lines, 6)} (6)${off ? '' : `; of the host's notes ${share(W.lines, 12)}, ${share(W.lines, 6)}`}`);
  // Which lines of the host's the friend's screen did not show, and what it showed meanwhile.
  { const left = [...F.lines], lost = H.lines.map(([text, when], i) => { const k = left.findIndex(([x, w]) => x.slice(-6) === text.slice(-6) && Math.abs(w - when) < 5000); if (k >= 0) { left.splice(k, 1); return null; } return `${i + 1} of ${H.lines.length} "${text}"`; }).filter(Boolean);
    if (lost.length) console.log(`= not at the friend: ${lost.slice(0, 6).join(', ')}; only at the friend: ${left.slice(0, 6).map(([x]) => `"${x}"`).join(', ') || 'none'}`); }
  if (off) check(W.ticks === undefined && W.shown === 0, 'the option is off: nothing noted, no pitch');
  else {
    // Most of a match's ticks are one step of the clock apart (the others are after a goal, a goal kick, a foul): with every second one missing none would be.
    const one = W.steps[1] ?? 0, all = Object.values(W.steps).reduce((a, b) => a + b, 0);
    check(one > 0.85 * all, `every tick of the match is noted, the friend's turns too (${one} of ${all} one step after the last)`);
    check(W.score[0] + W.score[1] === W.goals - W.refused, `every goal has its moment: ${W.score.join(':')}, ${W.goals} told, ${W.refused} of them did not stand`);
    check(W.noEvent.length < 0.05 * W.lines.length && !W.noEvent.some((t) => /goal for/i.test(t)), `the lines have their moment (${W.lines.length}, without: ${W.noEvent.join(' / ')})`);
    check(W.drawn === W.goals && W.early === 0, `each is played on the pitch (${W.drawn}), none before its line`);
    check(W.held === 0, `no line waits for the pitch in online play (${W.held} pictures)`);
    check(W.ahead.length === 0, `no move on the pitch before the line that tells it (${W.ahead.length} of ${W.moves}${W.ahead.length ? `: ${JSON.stringify(W.ahead.slice(0, 3))}` : ''})`);
    check(W.jumps === 0 && W.noBall < 5 && W.shown > 0.9 * W.frames, `no man jumps, the ball is there, the pitch is shown (${W.jumps}, ${W.noBall}, ${W.shown} of ${W.frames} frames before the kicks)`);
  }
  // Screen against screen, the option on or off: by a line's last letters, for the two screens shorten a name each in its own way ("Juan Sebastián Verón", "Verón").
  // Measured on 1 January 2027: 320 of 321 with the option on, 464 of 468 with it off; both screens had the same number of lines in each.
  const late = shared(H.lines, 6);
  check(late.length > 0.95 * H.lines.length && q(late, 0.9) < 400, `the friend's screen has the lines of the host's (${late.length} of ${H.lines.length}, half within ${q(late, 0.5)} ms, nine in ten within ${q(late, 0.9)} ms)`);
} finally {
  await browser.close();
  relay.close();
  site.close();
}
console.log(fails.length ? `match 2d: FAILED (${fails.join('; ')})` : `match 2d: all ok (look at the shots in ${shots})`);
process.exit(fails.length ? 1 : 0);
