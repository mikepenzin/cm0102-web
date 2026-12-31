// A guest's presses of one button, the second while the host's answer to the first is on its way (a guest's report of
// 28 December 2026: "double clicking at certain points"; docs/research/2026-12-28-guest-second-press.md), with the real
// engine: a host page and a guest page through a local relay, both in a career, the guest's link slowed to a round trip
// of --link ms.
// - The + of a contract's weekly wage pressed six times, one each --every ms: the host must get six clicks (opcode 6).
//   The answer comes a little (10 to 50 ms on a machine with nothing else to do) after the link's round trip, and the
//   game takes one press for each answer, so presses faster than that are not all clicks, with the fix too.
// - One long press of the + is one click.
// - The - of the same row, and Find's arrows to the next and the previous page: six presses, six clicks each.
// - The - pressed fast while each answer of the host comes in two parts: no press is read between them.
// - Letters typed while the host presses Continue Game on and off: none is lost (review C630).
// - A double click on Continue Game is one click: a second one would take it back (Waiting For Players is the same button).
//   Also when the host presses its own Continue Game at that moment: it then sends the guest an answer (opcode 9) that
//   no click of the guest asked for (review C628). The same with that answer held and let go between the guest's two presses,
//   where it counted twice (F219, docs/research/2026-12-31-guest-continue-twice.md).
// - Two presses of it on purpose, the second 0.2 to 2.1 s after the first one's answer: on, then off.
//
//   NODE_PATH=$(npm root -g) node tests/online/browser_guest_presses.mjs <game folder> <build-web> [--link <ms>] [--every <ms>[,<ms>]] [--asyncify] [--shots <folder>]
//
// <game folder>, <build-web>: as browser_two_pages.mjs, whose start this is. About two minutes; by hand (needs the game files).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../../web/server.mjs';
import { createOnline as createRelay } from '../../web/online.mjs';
import { signPass } from '../../web/onlinepass.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');     // NODE_PATH, as the web checks
const args = process.argv.slice(2);
const opt = (name, other) => (args.includes(name) ? args[args.indexOf(name) + 1] : other);
const [gameDir, buildDir] = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] ?? '').startsWith('--'));
const shots = resolve(opt('--shots', 'online-guest-presses')), link = Number(opt('--link', 200));
const asyncify = args.includes('--asyncify');          // <build-web>-asyncify, the engine of Safari and most iPhones
const every = opt('--every', '250').split(',').map(Number);        // ms from one press of the row to the next
if (!gameDir || !buildDir) { console.error('usage: browser_guest_presses.mjs <game folder> <build-web> [--link <ms>] [--every <ms>[,<ms>]] [--asyncify] [--shots <folder>]'); process.exit(2); }
mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

const SECRET = 'browser-guest-presses-test-secret';
const fails = [];
let heldTo = 0, letGo = () => {};                       // the host's packets to the guest, kept back
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) fails.push(what); };

// The site first (its port names the relay's allowed origin), then the relay.
let relayBase = '';
const site = createApp({ gameDir: resolve(gameDir), buildDir: resolve(buildDir), asyncifyDir: asyncify ? `${resolve(buildDir)}-asyncify` : null, log: () => {}, onlineUrl: null });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${site.address().port}`;
const relay = createRelay({ secret: SECRET, origins: [BASE], trustProxy: false, log: (t) => console.log(t) });
await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
relayBase = `http://127.0.0.1:${relay.server.address().port}`;

// The guest's bytes: packets of a 4-byte length and a body, whose first byte is the opcode (6: a click,
// Display::send_widget_click 0x568560). The first frame is the join check's text.
let unasked = 0, hostWaits = false, guestIsWaiting = false;
let clicks = 0, last = '', pressed = [], bytes = Buffer.alloc(0);
function countClicks(d) {
  if (d.toString('latin1').startsWith('BOSMAN HELLO')) return;
  bytes = Buffer.concat([bytes, d]);
  while (bytes.length >= 4 && bytes.length >= 4 + bytes.readInt32LE(0)) {
    if (bytes[4] === 6) { clicks++; last = bytes.subarray(4, 4 + bytes.readInt32LE(0)).toString('latin1'); pressed.push(last);      // its text is in it
      if (/Waiting\sFor/.test(last)) guestIsWaiting = false; else if (/Continue\sGame/.test(last)) guestIsWaiting = true; }
    bytes = bytes.subarray(4 + bytes.readInt32LE(0));
  }
}

// The host's packets to the guest: its opcode 9s, and whether the host waits. When the host presses Continue Game or takes
// it back, the guest's label Player Waiting comes or goes: 8 8 8 9, the text in an 8. (A new screen brings only the
// widgets that changed, so a label that it does not name says nothing.)
let hostBytes = Buffer.alloc(0), label = false, saves = 0;          // saves: packets of the progress box (opcode 7)
function readHost(d) {
  hostBytes = Buffer.concat([hostBytes, d]);
  while (hostBytes.length >= 4) {
    const n = hostBytes.readInt32LE(0);
    if (n <= 0 || n >= 50000) { hostBytes = Buffer.alloc(0); return; }                      // the join check's text
    if (hostBytes.length < 4 + n) return;
    const body = hostBytes.subarray(4, 4 + n);
    hostBytes = hostBytes.subarray(4 + n);
    if (body[0] === 8 && /Players?\sWaiting/.test(body.toString('latin1'))) label = true;
    if (/Withdraw/.test(body.toString('latin1'))) withdraw = true;
    if (body[0] === 7) saves++;
    if (body[0] === 9) { unasked++; hostWaits = label; label = false; }
  }
}

// The host's answer to a press of the wage's + or -, cut in two on request, the second part 120 ms later: after the packet
// that gives the - (widget 0x22) the action 2, Cancel, for a moment; a later one gives it 5 again.
const HALF_MINUS = Buffer.from('080000000822000902000000', 'hex');
let cutting = false, cuts = 0, withdraw = false;
// Or cut before the opcode 9 that ends it, after an 8 (the label Player Waiting, below).
const END = Buffer.from('0100000009', 'hex');
let holdEnds = false, ends = 0;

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
    await r.fulfill({ response: res, json: { ...me, user: { email: `${name}@example.com`, level, cloud: level !== 'free' },
      early: { ...(me.early ?? {}), legend: level === 'legend' } } });
  });
  await ctx.route('**/api/online/host-pass', (r) => r.fulfill({ json: { pass: signPass(SECRET, name), expireSeconds: 3600 } }));
  await ctx.route('**/files.json', async (r) => {
    const res = await r.fetch();
    const body = await res.json();
    await r.fulfill({ response: res, json: { ...body, online: relayBase } });
  });
  if (name === 'joiner') await ctx.routeWebSocket(/\/relay/, (ws) => {     // the guest's link, slower; its clicks counted
    const up = ws.connectToServer(), late = (f) => (m) => setTimeout(() => f(m), link / 2);
    const send = late((m) => up.send(m));
    // In order, each at its time; heldTo keeps back what comes until letGo gives it a time.
    const queue = [];
    setInterval(() => { while (queue.length && queue[0].at <= Date.now()) ws.send(queue.shift().m); }, 2);
    const give = (m, more = 0) => queue.push({ m, at: Math.max(queue.at(-1)?.at ?? 0, heldTo, Date.now() + link / 2 + more) });
    letGo = (at) => { heldTo = 0; for (const q of queue) q.at = Math.min(q.at, at); };
    ws.onMessage((m) => { if (typeof m !== 'string') countClicks(Buffer.from(m)); send(m); });
    up.onMessage((m) => { if (typeof m !== 'string') readHost(Buffer.from(m));
      if (holdEnds && typeof m !== 'string' && Buffer.from(m).subarray(-5).equals(END) && m.length > 5) {
        ends++;
        give(Buffer.from(m).subarray(0, -5)); give(Buffer.from(m).subarray(-5), 120);
        return;
      }
      const at = cutting && typeof m !== 'string' ? Buffer.from(m).indexOf(HALF_MINUS) : -1;
      if (at < 0) return give(m);
      cuts++;
      give(Buffer.from(m).subarray(0, at + HALF_MINUS.length)); give(Buffer.from(m).subarray(at + HALF_MINUS.length), 120);
    });
  });
  const page = await ctx.newPage();
  page.on('console', (m) => { const t = m.text(); if (t.startsWith('[engine] ')) { lines.push(t.slice(9)); if (/lobby|net:|invite|relay/.test(t)) console.log(`${name}: ${t.slice(9)}`); } });
  page.on('pageerror', (e) => console.log(`${name}: page error: ${e.stack ?? e.message}`));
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

try {
  // ---- the host ----
  const host = await openPage('host', '/');
  await until(() => running(host), 240000, 'the host\'s engine runs');
  await firstStart(host);
  await shot(host, '0-start');
  // The original's screens (tests/smoke/network_run.py, START and host_steps): Network Play, Start Network Game,
  // the game's name, Next, Next, Select League(s): Next.
  await click(host, 277, 346); await wait(3500);
  await shot(host, '1-network-play');
  await click(host, 277, 177); await wait(6000);
  await host.page.keyboard.type('Sunday'); await wait(1000);
  await click(host, 705, 572); await wait(1500);
  await click(host, 705, 572); await wait(4000);
  await shot(host, '2-leagues');
  await click(host, 705, 572);
  const open = await until(() => relay.counts().games === 1, 240000, 'the host\'s game is open in the lobby');
  await shot(host, '3-host-name');
  const code = open ? JSON.parse(relay.dump())[0].code : '';
  check(/^[2-9A-Z]{8}$/.test(code), `the game's code ${code}`);

  check(await host.page.evaluate(() => Boolean(window.Module?.Asyncify)) === asyncify, `the ${asyncify ? 'Asyncify' : 'JSPI'} engine`);

  // ---- the joiner, from the invite ----
  const joiner = await openPage('joiner', `/?join=${code}`, 'free');
  await until(() => running(joiner), 240000, 'the joiner\'s engine runs');
  await joiner.page.locator('#online-invite-close').click({ timeout: 5000 }).catch(() => {});   // the invite card
  await firstStart(joiner);
  await shot(joiner, '0-start');
  await until(() => joiner.lines.some((l) => /invite/.test(l)), 60000, 'the joiner\'s game takes the invite');
  await until(() => JSON.parse(relay.dump())[0]?.managers?.length === 1, 90000, 'the joiner is connected through the relay');
  await wait(6000);
  await shot(joiner, '1-enter-name');
  await shot(host, '4-host-after-join');
  // The joiner's screen is the host's Enter Name: drawn from the host's packets.
  // The joiner types its names and presses Next: the host gets the clicks and sends Select Nationality.
  await click(joiner, 560, 246); await wait(500);
  await joiner.page.keyboard.type('Join'); await wait(1500);
  await click(joiner, 560, 310); await wait(500);
  await joiner.page.keyboard.type('Two'); await wait(1500);
  await click(joiner, 560, 246); await wait(2500);
  await shot(joiner, '2-typed');
  await click(joiner, 705, 572); await wait(5000);
  await shot(joiner, '3-after-next');

  // ---- both into the career: the guest takes its club first ----
  const press = async (p, x, y, ms = 70) => {
    const box = await p.page.locator('#canvas').boundingBox();
    await p.page.mouse.move(box.x + (x / 800) * box.width, box.y + (y / 600) * box.height);
    await p.page.mouse.down(); await wait(ms); await p.page.mouse.up();
  };
  const club = async (p, row) => {                     // Select Nationality: Next; the club's row; Take Control; Yes
    await press(p, 705, 572); await wait(2000);
    await press(p, 130, row); await wait(2000);
    await press(p, 722, 13); await wait(2000);
    await press(p, 705, 572); await wait(2000);
  };
  await club(joiner, 277);
  await host.page.locator('#online button:has-text("Close")').first().click({ timeout: 3000 }).catch(() => {});
  await press(host, 560, 246); await host.page.keyboard.type('Ann', { delay: 80 }); await wait(500);
  await press(host, 560, 310); await wait(500); await host.page.keyboard.type('Two', { delay: 80 }); await wait(500);
  await press(host, 560, 246); await wait(800);
  await press(host, 705, 572); await wait(2000);
  await club(host, 190);
  await press(host, 705, 572); await press(joiner, 705, 572); await wait(2500);      // Manager Status: Finish
  // News counts down from 5 and then goes on by itself, day after day: leave it at once, both, and it is still the first
  // day, with no transfer bid that would hold Continue Game back.
  const squad = async (p) => { await press(p, 45, 162); await wait(700); await press(p, 100, 155); await wait(700); };
  // Never both at once: the day would go on.
  const guestStops = async () => { if (guestIsWaiting) { await press(joiner, 45, 120); await wait(1500); } check(!guestIsWaiting, 'the guest does not wait'); };
  const hostWait = async (on) => {
    for (let i = 0; i < 6 && hostWaits !== on; i++) { await press(host, 45, 120); await wait(1500); }
    if (hostWaits !== on) await shot(host, '5-host-stuck');
    check(hostWaits === on, `the host ${on ? 'waits' : 'does not wait'}`);
  };
  await squad(joiner); await squad(host);
  // All news read, in short visits (Next Unread, grey when there is none): the label You Have News would stand in the
  // place of the host's Player Waiting (below).
  const read = async (p) => {                          // gives whether the guest's Next Unread sent a click
    await press(p, 45, 162); await wait(700); await press(p, 110, 242); await wait(900);
    pressed = [];
    for (let i = 0; i < 2; i++) { await press(p, 719, 231); await wait(700); }
    const more = pressed.some((t) => /Next Unread/.test(t));
    await squad(p); await wait(300);
    return more;
  };
  let more = true;
  for (let i = 0; i < 8 && more; i++) more = await read(joiner);
  check(!more, 'the guest has read its news');
  await read(host); await read(host);
  await guestStops(); await hostWait(true); await hostWait(false);      // seen, both ways
  await shot(joiner, '4-squad'); await shot(host, '4-squad');

  // ---- Continue Game: a double click is one click ----
  // While there is news not read, Continue Game opens it. Then a press gives Waiting For Players, and one more takes it back.
  for (let i = 0; i < 10 && !/Waiting/.test(last); i++) { await press(joiner, 45, 120); await wait(1700); }
  check(/Waiting/.test(last), 'Continue Game, then a press of Waiting For Players takes it back');
  pressed = [];                                        // the second press comes before the host's answer (the link is 200 ms)
  await press(joiner, 45, 120); await wait(40); await press(joiner, 45, 120); await wait(2000);
  const twice = [...pressed];
  await shot(joiner, '5-double-click');
  await press(joiner, 45, 120); await wait(1500);
  check(twice.length === 1 && /Waiting/.test(last), `a double click on Continue Game is one click (${twice.length}), and the guest waits`);
  // The same while the host takes its own Continue Game back: the guest gets the host's label and an opcode 9 unasked.
  const rounds = [];
  // The host's press comes after the guest's first one, so its opcode 9 arrives after the second one. (Between the two
  // presses it lets both through, as it always did: a poll with the button up clears the last widget, 0x7fe1e8.)
  for (const ms of [0, 30, 60, 0, 30, 60]) {
    await guestStops(); await squad(joiner); await hostWait(true); await wait(700);
    pressed = [], unasked = 0;
    const theirs = wait(ms).then(() => press(host, 45, 120, 50));
    await press(joiner, 45, 120, 50); await wait(30); await press(joiner, 45, 120, 50);
    await theirs; await wait(2000);
    rounds.push(`${pressed.length}${unasked ? '' : ' (no opcode 9 of the host)'}`);
    await shot(joiner, `5-host-too-${rounds.length}`);
  }
  check(rounds.length === 6 && rounds.every((n) => n === '1'), `a double click on Continue Game while the host presses its own is one click, six times (${rounds.join(', ')})`);
  // The host's answer let go between the two presses: the first is up after 50 ms, the second comes about 40 ms later (F219).
  const between = [];
  for (const ms of [55, 60, 65, 70, 75, 80]) {
    await guestStops(); await squad(joiner); await hostWait(true); await wait(700);
    pressed = [], unasked = 0, heldTo = Date.now() + 5000;
    await press(host, 45, 120, 50); await wait(250);
    const came = unasked, box = await joiner.page.locator('#canvas').boundingBox(), m = joiner.page.mouse;
    await m.move(box.x + (45 / 800) * box.width, box.y + (120 / 600) * box.height);
    letGo(Date.now() + ms);
    await m.down(); await wait(50); await m.up(); await wait(30); await m.down(); await wait(50); await m.up();
    await wait(2000);
    between.push(`${pressed.length}${came ? '' : ' (no opcode 9 of the host)'}`);
  }
  check(between.length === 6 && between.every((n) => n === '1'), `the same, the host's answer between the two presses: one click, six times (${between.join(', ')})`);
  // On, then off on purpose: soon after the answer is there (the link's round trip), and later. Before it the guest still sees
  // Continue Game, and a press then is part of a double click.
  await guestStops(); await hostWait(false);
  const off = [];
  for (const ms of [200, 500, 1000, 2100].map((n) => link + n)) {
    await squad(joiner); await wait(500);
    pressed = [];
    await press(joiner, 45, 120, 50); await wait(ms); await press(joiner, 45, 120, 50); await wait(1500);
    off.push(`${pressed.length}${guestIsWaiting ? ' (still waits)' : ''}`);
    await guestStops();
  }
  check(off.every((n) => n === '2'), `Continue Game, then Waiting For Players on purpose 0.2, 0.5, 1 and 2.1 s after the answer: two clicks, and the guest does not wait (${off.join(', ')})`);
  await squad(joiner); await wait(500);
  pressed = [];                                        // the same with the game's key for it
  await joiner.page.keyboard.press('Space'); await wait(link + 700); await joiner.page.keyboard.press('Space'); await wait(1500);
  check(pressed.length === 2 && !guestIsWaiting, `the same with the Space key: two clicks (${pressed.length}${guestIsWaiting ? ', still waits' : ''})`);
  await guestStops();
  await squad(joiner); await wait(1500);

  // ---- Offer Contract: the + of Weekly Wage ----
  await press(joiner, 230, 227); await wait(2000);
  await press(joiner, 722, 13); await wait(800);
  await press(joiner, 735, 66); await wait(2000);
  const plus = [691, 282.5], minus = [400, 282.5];
  // Clicks of a row of presses, one each ms. The host saves the game by itself every few minutes, and the game takes no
  // click meanwhile (0x56704d; on main too), so a row with a save in it is made ready and pressed again.
  const row = async (at, n, ms, hold, ready) => {
    for (let t = 0; ; t++) {
      await ready();
      const before = saves, start = Date.now();
      clicks = 0;
      for (let i = 0; i < n; i++) { await wait(Math.max(0, start + i * ms - Date.now())); await press(joiner, ...at, hold); }
      await wait(1500);
      if (saves === before || t === 3) return clicks;
      console.log(`a save during the presses (${clicks} clicks): once more`);
      await wait(4000);
    }
  };
  const asked = async () => { await press(joiner, 727, 282.5); await wait(1500); };      // the = beside it: the wage as it was
  clicks = 0;
  await press(joiner, ...plus); await wait(1500);
  check(clicks === 1 && /\+/.test(last), `one press of + is one click (${clicks})`);
  for (const ms of every) {
    const rounds = [];
    for (let r = 0; r < 3; r++) rounds.push(await row(plus, 6, ms, 70, asked));
    check(rounds.every((n) => n === 6), `+ six times, one each ${ms} ms, is six clicks through a link of ${link} ms, three times (${rounds.join(', ')})`);
  }
  // The - of the same row: the wage up first, so that each - has something to take.
  const down = await row(minus, 6, every[0], 70, async () => {
    await asked();
    for (let i = 0; i < 7; i++) { await press(joiner, ...plus); await wait(500); }
  });
  check(down === 6 && /-/.test(last), `- six times, one each ${every[0]} ms, is six clicks (${down})`);
  // The same - with the host's answers cut in the middle: no press is read there (it would be Cancel).
  cutting = true;
  const half = await row(minus, 18, 130, 50, async () => {
    await asked();
    for (let i = 0; i < 7; i++) { await press(joiner, ...plus); await wait(700); }
    cuts = 0;
  });
  cutting = false;
  check(cuts > 3 && half > 3 && !withdraw, `- pressed fast with the answers cut in the middle never is Cancel (${half} clicks, ${cuts} answers cut)`);
  if (withdraw) { await press(joiner, 300, 572); await wait(1500); }      // No
  const held = await row(plus, 1, 0, 1200, asked);
  check(held === 1, `+ held for 1.2 s is one click (${held})`);
  await shot(joiner, '6-contract');

  // ---- Find, all players: the arrows to the next page (+) and to the previous one (*, review C629) ----
  await press(joiner, 300, 572); await wait(1500);     // Cancel
  await press(joiner, 45, 294); await wait(1500);
  await press(joiner, 114, 331); await wait(2500);
  const firstPage = async () => { await press(joiner, 621, 135); await wait(1500); };
  const next = await row([748, 135], 6, every[0], 70, firstPage);
  check(next === 6 && /\+/.test(last), `the arrow to the next page six times, one each ${every[0]} ms, is six clicks (${next})`);
  const back = await row([674, 135], 6, every[0], 70, async () => {
    await firstPage();
    for (let i = 0; i < 7; i++) { await press(joiner, 748, 135); await wait(600); }
  });
  check(back === 6 && /\*/.test(last), `the arrow to the previous page six times, one each ${every[0]} ms, is six clicks (${back})`);
  await shot(joiner, '7-find');

  // ---- Letters typed while the host presses Continue Game on and off (its label comes to the guest each time) ----
  const letters = 'abcdefghijklmnopqrstuvwx';
  await press(joiner, 299, 134); await wait(1000);     // Search For
  holdEnds = true;
  let typing = true;
  const theirs = (async () => { let n = 0; while (typing || n % 2) { await press(host, 45, 120, 50); n++; await wait(280); } })();
  for (const c of letters) { await joiner.page.keyboard.press(c); await wait(110); }
  typing = false;
  await theirs; await wait(1000);
  holdEnds = false;
  await shot(joiner, '8-typed');
  await joiner.page.keyboard.press('Enter'); await wait(1500);
  const typed = last.match(/[a-z]{3,}/i)?.[0] ?? '';
  check(ends > 4 && typed === letters, `24 letters typed while the host presses all count (${typed}; ${ends} updates of the host)`);
} finally {
  await browser.close();
  relay.close();
  site.close();
}
console.log(fails.length ? `guest presses: ${fails.length} failed (shots in ${shots})` : 'guest presses: all ok');
process.exit(fails.length ? 1 : 0);
