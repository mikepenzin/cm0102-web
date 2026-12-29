// A friend on the standard PC game 3.9.68 (a plain link: CM01/02.app Link, or the server's PC address) clicks a browser
// host's screens through the relay (online.js, "A plain link's clicks"). Report of 18 December 2026: "double clicking
// an awful lot, like it was too fast to handle" (docs/research/2026-12-18-pc-profile-nationality.md, section 10).
//
// The joiner here is the standard game's client loop run_network_client 0x7fdc00, as the research notes read it:
// - it applies the host's packets: opcode 0 resets the Display (a new screen), opcode 3 (draw, 0x565ea6) and opcode 9
//   (the host's answer, 0x567470) set the Display's ready flag +0x12f551;
// - it polls the mouse only while that flag is set (0x7fdef1); with the button down the poll gives the widget under
//   the pointer, with it up -1, which clears the last widget sent (0x7fe1e8);
// - it sends a click (opcode 6, Display::send_widget_click 0x568560) when the widget differs from the last one sent
//   (0x7fdf2c), and the send clears the ready flag (0x56948f).
// It has none of the Bosman runtime's click rule (user32.c, the poll's return 0x7fdf1c): a press still down when the
// next screen arrives clicks that screen too. The link between it and the relay is slow (Link, the internet).
//
// The host's game is emulated too: it answers each click with opcode 9 alone, the 5 bytes the host's game sends
// within ms of a click (research note 2026-10-27, section 11), then after a few ms of work the next screen (opcodes 0,
// 1, 2, 3), each length byte in its own send as Network::send_packet 0x77ac30 sends them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOnline as createRelay } from '../online.mjs';
import { signPass } from '../onlinepass.mjs';
import { createOnline, createPlainClicks, PLAIN_HOLD_MS, STATE } from '../online.js';

const SECRET = 'a-test-secret-of-some-length';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// f may take its answer once (relayTake): it is called until it gives one, never again after.
const until = async (f, ms = 3000) => { const end = Date.now() + ms; let v; while (!(v = f()) && Date.now() < end) await sleep(5); assert.ok(v); };
const game = () => JSON.stringify({ gameId: 'save-web-0001', name: 'Sunday League', hostName: 'PC-1234abcd', version: 'r100',
  database: '3.9.68', season: 2001, day: '2001-07-14', humanClubs: ['Arsenal'], awayClubs: [], freeSeats: 15, managersOnline: 1, pingMs: 0 });

const LINK_MS = 40;            // one way, between the PC game and the relay
const WORK_MS = 10;            // the host's game builds the next screen
const packet = (...body) => [body.length & 255, body.length >> 8 & 255, 0, 0, ...body];

// Packets of a byte stream with the original's framing (a 4-byte little-endian length, then the body).
function framer(onPacket) {
  let buf = [];
  return (bytes) => {
    buf.push(...bytes);
    while (buf.length >= 4) {
      const n = buf[0] | buf[1] << 8 | buf[2] << 16 | buf[3] << 24;
      if (buf.length < 4 + n) break;
      onPacket(buf.slice(4, 4 + n));
      buf = buf.slice(4 + n);
    }
  };
}

// The host's game on the browser page: reads its link as the engine does (net_web.c), answers clicks.
function hostGame(h, link, { answerOnly = () => false } = {}) {
  const g = { clicks: [], screen: 0, sentAt: [] };
  const send = (body) => { const p = packet(...body); for (let i = 0; i < 4; i++) h.linkSend(link, new Uint8Array([p[i]])); h.linkSend(link, new Uint8Array(p.slice(4))); };
  const screen = () => { g.screen++; g.sentAt.push(Date.now()); send([0, g.screen]); send([1, ...new Array(40).fill(7)]); send([2, 1, 2, 3]); send([3]); };
  const feed = framer((body) => {
    if (body[0] !== 6) return;
    g.clicks.push({ at: Date.now(), widget: body[1] });
    send([9]);
    if (!answerOnly(body[1])) setTimeout(screen, WORK_MS);
  });
  screen();
  g.timer = setInterval(() => { const b = h.linkRecv(link, 1 << 20, false); if (b) feed([...b]); }, 3);
  g.stop = () => clearInterval(g.timer);
  return g;
}

// The standard game's client loop 0x7fdc00 behind a slow link. presses: [[from, to] ms after start], the button held
// between. widgetAt(screen, ms): the widget under the pointer.
function pcJoiner(ws, { widgetAt = (s) => 100 + s, click = (w) => packet(6, w, ...new Array(58).fill(0)) } = {}) {
  const j = { screen: 0, ready: false, last: -1, presses: [], sent: [], shownAt: [], t0: Date.now() };
  const feed = framer((body) => {
    if (body[0] === 0) { j.screen = body[1]; j.shownAt.push(Date.now()); }
    if (body[0] === 3 || (body[0] === 9 && body.length === 1)) j.ready = true;
  });
  ws.on('message', (d) => { const b = [...d]; setTimeout(() => feed(b), LINK_MS); });
  const down = () => { const t = Date.now() - j.t0; return j.presses.some(([a, b]) => t >= a && t < b); };
  j.timer = setInterval(() => {
    if (!j.ready) return;                                    // 0x7fdef1: no poll while the host's answer is awaited
    if (!down()) { j.last = -1; return; }
    const w = widgetAt(j.screen, Date.now() - j.t0);
    if (w === j.last) return;                                // 0x7fdf2c
    j.last = w, j.ready = false;                             // 0x56948f
    j.sent.push({ at: Date.now(), widget: w });
    const p = new Uint8Array(click(w));
    setTimeout(() => ws.send(p), LINK_MS);
  }, 5);
  j.press = (from, ms) => { j.presses.push([from, from + ms]); };
  j.stop = () => { clearInterval(j.timer); ws.close(); };
  return j;
}

async function setup({ plain = true } = {}) {
  const relay = createRelay({ secret: SECRET, origins: [], trustProxy: false, log: () => {} });
  await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${relay.server.address().port}`;
  const h = createOnline({ base, version: 'r100', hostPass: async () => signPass(SECRET, 'g1') });
  h.configure({ enabled: true, plainPc: true });
  h.lobbyHost(game());
  await until(() => h.lobbyState().state === STATE.OPEN);
  const { code, token } = h.lobbyState();
  h.relayHost(code, token);
  await sleep(100);
  const { default: WebSocket } = await import('ws');
  let ws;
  if (plain) {                                               // CM01/02.app Link's join: "client": "plain"
    const r = await fetch(`${base}/v1/games/${code}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client: 'plain', name: 'Sam' }) }).then((x) => x.json());
    ws = new WebSocket(`${base.replace('http', 'ws')}/v1/games/${code}/relay?role=manager&ticket=${r.ticket}`);
  } else {                                                   // a browser or Bosman joiner's ticket
    const r = await fetch(`${base}/v1/games/${code}/join`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: 'r100', name: 'Sam', password: '' }) }).then((x) => x.json());
    ws = new WebSocket(`${base.replace('http', 'ws')}/v1/games/${code}/relay?role=manager&ticket=${r.ticket}`);
  }
  await new Promise((res, rej) => { ws.once('open', res); ws.once('error', rej); });
  let t;
  await until(() => (t = h.relayTake()));
  assert.equal(h.linkPlain(t.link), plain ? 1 : 0);
  return { h, ws, link: t.link, stop: () => { h.stop(); relay.close(); } };
}

test('a PC joiner\'s one press acts on one screen, and the joiner is answered so it goes on', async () => {
  const s = await setup();
  const j = pcJoiner(s.ws);
  const g = hostGame(s.h, s.link);
  try {
    await until(() => j.ready);
    j.press(Date.now() - j.t0, 250);                         // a press held past the round trip (about 2 x 40 ms)
    await sleep(900);
    assert.equal(j.sent.length, 2, 'the standard game\'s loop sends the held press again on the next screen');
    assert.equal(g.clicks.length, 1, 'one press, one click at the host');
    assert.equal(g.screen, 2, 'one press moved one screen on');
    assert.ok(j.ready, 'the joiner got an answer to the click that was not taken, and polls again');
    // A second press, a person's: it acts.
    j.press(Date.now() - j.t0, 120);
    await sleep(700);
    assert.equal(g.clicks.length, 2);
    assert.equal(g.screen, 3);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('a PC joiner\'s quick presses on new screens, each a press of its own, all act', async () => {
  const s = await setup();
  const j = pcJoiner(s.ws);
  const g = hostGame(s.h, s.link);
  try {
    await until(() => j.ready);
    const at = Date.now() - j.t0;
    for (let i = 0; i < 4; i++) j.press(at + i * 330, 80);  // Continue, Continue, ...: about 3 a second
    await sleep(1800);
    assert.equal(j.sent.length, 4);
    assert.equal(g.clicks.length, 4);
    assert.equal(g.screen, 5);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('two clicks of one press with no new screen between (a text entry, then Next) both reach the host', async () => {
  const s = await setup();
  // The press ends the entry of the field (widget 11), and the next poll of the same press gives Next (widget 21).
  const j = pcJoiner(s.ws, { widgetAt: (screen, t) => (screen === 1 && t < j.fieldUntil ? 11 : 20 + screen) });
  const g = hostGame(s.h, s.link, { answerOnly: (w) => w === 11 });
  try {
    await until(() => j.ready);
    const at = Date.now() - j.t0;
    j.fieldUntil = at + 40;
    j.press(at, 200);
    await sleep(900);
    assert.deepEqual(g.clicks.map((c) => c.widget), [11, 21]);
    assert.equal(g.screen, 2);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('a browser or Bosman joiner\'s clicks are never held back by this (its runtime has its own rule)', async () => {
  const s = await setup({ plain: false });
  const j = pcJoiner(s.ws);
  const g = hostGame(s.h, s.link);
  try {
    await until(() => j.ready);
    j.press(Date.now() - j.t0, 250);
    await sleep(900);
    assert.equal(g.clicks.length, j.sent.length);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('round trip: the screen after a PC joiner\'s click leaves the host page within ms, not after a 50 ms batch', async () => {
  const s = await setup();
  const j = pcJoiner(s.ws);
  const g = hostGame(s.h, s.link);
  try {
    await until(() => j.ready);
    const waits = [];
    for (let i = 0; i < 5; i++) {
      const before = j.shownAt.length;
      const t = Date.now();
      j.press(t - j.t0, 60);
      await until(() => j.shownAt.length > before);
      waits.push(j.shownAt.at(-1) - t);
      await sleep(250);
    }
    waits.sort((a, b) => a - b);
    const median = waits[2];
    // Press to the next screen on the joiner: the two link legs (2 x 40 ms, 2 x 40 more for the packets' own delay
    // here), the host's work (10 ms) and the page's wait. Before: the answer (opcode 9) went after 2 ms and the
    // screen waited for the 50 ms batch.
    console.log(`press to next screen on the PC joiner: ${waits.join(', ')} ms (median ${median})`);
    assert.ok(median < 2 * LINK_MS + WORK_MS + 35, `median ${median} ms`);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('the filter reads the original\'s framing across any split, and waits for the host\'s packet to end before it answers', () => {
  let t = 1000;
  const c = createPlainClicks(() => t);
  const click = packet(6, 5, ...new Array(58).fill(0));
  assert.deepEqual([...c.got(new Uint8Array(click))], click);           // a first click always passes
  c.sent(new Uint8Array(packet(9)));
  const screen = packet(0, 2, 3);
  c.sent(new Uint8Array(screen.slice(0, 5)));                             // the new screen, cut inside its body
  t += 100;
  const again = packet(6, 6, ...new Array(58).fill(0));
  const out = [];
  for (const b of again) out.push(...c.got(new Uint8Array([b])));        // a byte at a time
  out.push(...c.got(new Uint8Array(packet(14, 1))));                     // a packet of another kind still passes
  assert.deepEqual(out, packet(14, 1));
  assert.equal(c.answers(), null, 'no answer inside the host\'s packet');
  c.sent(new Uint8Array(screen.slice(5)));
  assert.deepEqual([...c.answers()], [1, 0, 0, 0, 9]);
  assert.equal(c.answers(), null, 'answered once');
  t += PLAIN_HOLD_MS + 1;                                                 // a person's click, later
  assert.equal(c.got(new Uint8Array(click)).length, click.length);
});

// Clicks as the unchanged 3.9.68 sent them (28 December 2026; docs/research/2026-12-28-guest-second-press.md).
const hex = (h) => { const b = [...Buffer.from(h, 'hex')]; return packet(...b); };
const ARROW = hex('06850002000000e2027d00f602910000000030000000100010000c000000001ce702002b0000000400000000000000ffff00000000ffff');
const LAST_PAGE = hex('06840002000000f8027d000c03910000000030000000100010000c000000001ce702002f0000000500000000000000ffff00000000ffff');
const CONTINUE = hex('062600020000000500640055008f0000020021100000000000000c000000011ce70e00436f6e74696e75650a47616d65000000e8030000000000000b0000000000ffff');
const WAITING = hex('060500020000000500640055008f0000020061100000000000000c000000011ce7140057616974696e670a466f7220506c6179657273000000e803000000000000010000000000ffff');
const BACK_ARROW = hex('061e0002000000050037002c00620000010021100000000000000c00000000e0ff020028000000feffffff000000000c0000000000ffff');   // the side bar's, id -2
const NEXT = hex('061500020000006b022b0216034e0201000030000000108410840c000000031ce705004e657874000000fdffffff00000000070000000000ffff');

test('quick clicks on one page arrow all pass, however their bytes are cut; any button with words is held back as before', () => {
  const whole = (c, p) => [...c.got(new Uint8Array(p))];
  const bytewise = (c, p) => p.flatMap((b) => [...c.got(new Uint8Array([b]))]);
  for (const give of [whole, bytewise]) {
    // The second click comes 100 ms after the first, with a new screen between.
    const twice = (a, b) => {
      let t = 1000;
      const c = createPlainClicks(() => t);
      assert.deepEqual(give(c, a), a, 'a first click passes');
      c.sent(new Uint8Array(packet(0, 2, 3)));
      t += 100;
      const got = give(c, b);
      assert.deepEqual([...(c.answers() ?? [])], got.length ? [] : [1, 0, 0, 0, 9], 'a click held back is answered');
      return got;
    };
    assert.deepEqual(twice(ARROW, ARROW), ARROW);
    assert.deepEqual(twice(LAST_PAGE, LAST_PAGE), LAST_PAGE);
    assert.deepEqual(twice(ARROW, LAST_PAGE), [], 'another arrow: it can be one held press');
    assert.deepEqual(twice(CONTINUE, WAITING), [], 'the second click would take Continue Game back');
    assert.deepEqual(twice(WAITING, CONTINUE), []);
    assert.deepEqual(twice(CONTINUE, CONTINUE), [], 'the next day or news item, not seen yet');
    assert.deepEqual(twice(BACK_ARROW, BACK_ARROW), [], 'the side bar\'s Back: one screen, not two');
    assert.deepEqual(twice(NEXT, NEXT), [], 'the next screen, not seen yet');
  }
});

test('a PC joiner turns four pages with four quick clicks on the arrow', async () => {
  const s = await setup();
  const j = pcJoiner(s.ws, { widgetAt: () => 0x85, click: () => ARROW });
  const g = hostGame(s.h, s.link);
  try {
    await until(() => j.ready);
    const at = Date.now() - j.t0;
    for (let i = 0; i < 4; i++) j.press(at + i * 170, 60);     // faster than PLAIN_HOLD_MS, slower than the round trip
    await sleep(1300);
    assert.equal(j.sent.length, 4);
    assert.equal(g.clicks.length, 4);
    assert.equal(g.screen, 5);
  } finally { g.stop(); j.stop(); s.stop(); }
});

test('a stream that is not the game\'s framing is left alone', () => {
  const c = createPlainClicks(() => 0);
  const odd = new Uint8Array([0, 0, 0, 0, 6, 6, 6]);
  assert.deepEqual([...c.got(odd)], [...odd]);
  assert.deepEqual([...c.got(new Uint8Array([6, 1, 2]))], [6, 1, 2]);
});
