// Joining from the PC game by address (features.js online-pc-address): the bridge (onlinepc.mjs) and its arming route
// in the relay (online.mjs). The game's packets are the vectors CM01/02.app Link's tests read too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import net from 'node:net';
import WebSocket from 'ws';
import { createOnline } from '../online.mjs';
import { signPass, signPcPass, createOnlinePass, verifyPcPass } from '../onlinepass.mjs';
import { ARM_FAILS_PER_ADDRESS, ARM_SECONDS, ARM_SECONDS_MAX, ARM_SECONDS_MIN, ARMS_PER_ADDRESS, armSecondsOf, CONNS_PER_ADDRESS, FrameReader, HELLO_MAX, MAX_ADDRESSES,
  createPcBridge, FIRST_SCREEN_MS, FirstScreen, firstScreenMsOf, ipv4Of, parseProxyV1 } from '../onlinepc.mjs';

const VECTORS = JSON.parse(readFileSync(new URL('../../tests/online/vectors/game-packets.json', import.meta.url), 'utf8'));
const hex = (s) => Buffer.from(s, 'hex');
const SECRET = 'a-test-secret-of-some-length';
const pkt = (body) => { const b = Buffer.from(body); const h = Buffer.alloc(4); h.writeUInt32LE(b.length); return Buffer.concat([h, b]); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what = 'the condition') => { for (let i = 0; i < 300 && !f(); i++) await sleep(10); assert.ok(f(), what); };

test('the game\'s framing: the shared vectors', () => {
  for (const v of VECTORS.framing) {
    const r = new FrameReader();
    let got = [], error = false;
    try { for (const c of v.chunks) got = got.concat(r.push(hex(c))); } catch { error = true; }
    assert.equal(error, Boolean(v.error), v.name);
    if (!v.error) assert.deepEqual(got.map((b) => b.toString('hex')), v.packets, v.name);
  }
});

test('addresses: IPv4 only, in plain dotted text', () => {
  assert.equal(ipv4Of('81.2.69.160'), '81.2.69.160');
  assert.equal(ipv4Of('::ffff:81.2.69.160'), '81.2.69.160');
  for (const a of ['2001:db8::1', '256.1.1.1', '01.2.3.4', '1.2.3', '1.2.3.4 ', '', null, 'localhost']) assert.equal(ipv4Of(a), null, String(a));
});

test('the PROXY line (Fly\'s proxy_proto handler): TCP4 only, whole and well formed', () => {
  const ok = parseProxyV1(Buffer.from('PROXY TCP4 81.2.69.160 10.0.0.1 51234 6667\r\nrest'));
  assert.deepEqual([ok.address, ok.rest.toString()], ['81.2.69.160', 'rest']);
  assert.deepEqual(parseProxyV1(Buffer.from('PROXY TCP4 81.2.6')), { wait: true });
  for (const bad of ['PROXY TCP6 2001:db8::1 2001:db8::2 1 2\r\n', 'PROXY UNKNOWN\r\n', 'PROXY TCP4 81.2.69.160 10.0.0.1 99999 6667\r\n',
    'PROXY TCP4 81.2.69.160 10.0.0.1 1 2 3\r\n', 'GET / HTTP/1.1\r\n', 'NICK x', `PROXY TCP4 ${'1'.repeat(120)}`]) {
    assert.ok(parseProxyV1(Buffer.from(bad)).error, bad);
  }
});

test('arming limits: tries and failures per address, one game at a time, single use', () => {
  let t = 0;
  const b = createPcBridge({ ticket: () => null, relayUrl: () => '', now: () => t });
  try {
    for (let i = 0; i < ARM_FAILS_PER_ADDRESS; i++) { assert.equal(b.mayArm('81.2.69.1'), true); b.armFailed('81.2.69.1'); }
    assert.equal(b.mayArm('81.2.69.1'), false, 'a code guess limit');
    assert.equal(b.mayArm('81.2.69.2'), true, 'another address is not touched');
    for (let i = 1; i < ARMS_PER_ADDRESS; i++) assert.equal(b.mayArm('81.2.69.2'), true);
    assert.equal(b.mayArm('81.2.69.2'), false, 'at most ARMS_PER_ADDRESS tries');
    t += 10 * 60 * 1000;
    assert.equal(b.mayArm('81.2.69.1'), true, 'the counts go with their window');
    assert.equal(b.arm('81.2.69.3', 'AAAAAAAA'), true);
    assert.equal(b.arm('81.2.69.3', 'AAAAAAAA'), true, 'the same game again: the window starts anew');
    assert.equal(b.arm('81.2.69.3', 'BBBBBBBB'), false, 'another game while armed (C128)');
    t += ARM_SECONDS * 1000;
    assert.equal(b.arm('81.2.69.3', 'BBBBBBBB'), true, 'after the window');
  } finally { b.close(); }
});

test('the arming lasts 10 minutes (the owner, 19 December 2026): 5 minutes on, it still holds the address', () => {
  assert.equal(ARM_SECONDS, 600);
  let t = 0;
  const b = createPcBridge({ ticket: () => null, relayUrl: () => '', now: () => t });
  try {
    assert.equal(b.arm('81.2.69.4', 'AAAAAAAA'), true);
    t += 5 * 60 * 1000;
    assert.equal(b.arm('81.2.69.4', 'BBBBBBBB'), false, '5 minutes on: still armed for its game');
    t += 5 * 60 * 1000;
    assert.equal(b.arm('81.2.69.4', 'BBBBBBBB'), true, '10 minutes on: over');
  } finally { b.close(); }
});

test('CM_ONLINE_PC_ARM_SECONDS: whole seconds from 120 to 1800; anything else is the default, 600', () => {
  assert.deepEqual([ARM_SECONDS, ARM_SECONDS_MIN, ARM_SECONDS_MAX], [600, 120, 1800]);
  for (const [v, want] of [[undefined, 600], ['', 600], ['300', 300], [' 180 ', 180], ['120', 120], ['1800', 1800], ['30', 120], ['0', 120],
    ['99999', 1800], ['10m', 600], ['-60', 600], ['3.5', 600], ['abc', 600], [null, 600], [240, 240]]) assert.equal(armSecondsOf(v), want, String(v));
  let t = 0;
  const b = createPcBridge({ ticket: () => null, relayUrl: () => '', now: () => t, armSeconds: 180 });
  try {
    assert.equal(b.armSeconds, 180);
    assert.equal(b.arm('81.2.69.5', 'AAAAAAAA'), true);
    t += 179 * 1000;
    assert.equal(b.arm('81.2.69.5', 'BBBBBBBB'), false, 'still armed at 179 s');
    t += 1000;
    assert.equal(b.arm('81.2.69.5', 'BBBBBBBB'), true, 'over at 180 s');
  } finally { b.close(); }
});

test('the relay\'s setting reaches /v1/pc and the arming\'s answer', async () => {
  const s = await start({ armSeconds: '180' });
  try {
    assert.equal((await s.call('GET', '/v1/pc')).body.armSeconds, 180);
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.deepEqual((await s.call('POST', `/v1/games/${g.code}/pc`, {})).body, { address: '203.0.113.7', armSeconds: 180 });
    h.ws.terminate();
  } finally { s.stop(); }
  const bad = await start({ armSeconds: 'ten' });
  try { assert.equal((await bad.call('GET', '/v1/pc')).body.armSeconds, 600, 'not a number: the default'); } finally { bad.stop(); }
});

test('memory: the counts are capped and pruned', () => {
  let t = 0;
  const b = createPcBridge({ ticket: () => null, relayUrl: () => '', now: () => t });
  try {
    for (let i = 0; i < MAX_ADDRESSES; i++) b.mayArm(`10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`);
    assert.equal(b.counts().addresses, MAX_ADDRESSES);
    assert.equal(b.mayArm('81.2.69.9'), false, 'full: a new address is refused, nothing grows');
    t += 10 * 60 * 1000;
    assert.equal(b.mayArm('81.2.69.9'), true, 'old counts went');
    assert.ok(b.counts().addresses < 10);
  } finally { b.close(); }
});

// --- The relay with the bridge ---
async function start(o = {}) {
  const online = createOnline({ secret: SECRET, origins: ['https://cm0102.app'], trustProxy: o.trustProxy ?? false, log: o.log ?? (() => {}),
    pc: { address: '203.0.113.7', arm: 'https://pc.online.example', proxyProto: o.proxyProto ?? false, limits: o.limits ?? {}, armSeconds: o.armSeconds } });
  await new Promise((r) => online.server.listen(0, '127.0.0.1', r));
  await new Promise((r) => online.pc.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${online.server.address().port}`;
  const call = async (method, path, body, headers = {}) => {
    const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  let n = 0;
  // A host that may offer it (online-pc-address) sends its PC pass with pcAddress (C193); pcPass: null sends none.
  const register = async (g = {}) => { n++; return (await call('POST', '/v1/games', { gameId: `pc-test-${n}-0000`, hostPass: signPass(SECRET, `a${n}`), name: 'Sunday League',
    hostName: 'Matt', version: '0.8.1', database: '3.9.68', season: 2001, day: '2001-07-14', humanClubs: ['Leeds'], freeSeats: 15, managersOnline: 1,
    ...(g.pcAddress && g.pcPass === undefined ? { pcPass: signPcPass(SECRET, `a${n}`) } : {}), ...g })).body; };
  const host = async (code, token) => {
    const ws = new WebSocket(`${base.replace('http', 'ws')}/v1/games/${code}/relay?role=host&token=${token}`);
    const h = { ws, texts: [], bytes: Buffer.alloc(0) };
    ws.on('message', (d, binary) => { if (binary) h.bytes = Buffer.concat([h.bytes, d]); else h.texts.push(JSON.parse(d.toString())); });
    await new Promise((r) => ws.once('open', r));
    return h;
  };
  const game = () => new Promise((resolve) => {
    const s = net.connect(online.pc.server.address().port, '127.0.0.1');
    const g = { s, got: Buffer.alloc(0), closed: false };
    s.on('data', (d) => { g.got = Buffer.concat([g.got, d]); });
    s.on('close', () => { g.closed = true; });
    s.on('error', () => {});
    s.once('connect', () => resolve(g));
  });
  return { online, call, register, host, game, stop: () => online.close() };
}

test('GET /v1/pc names the address; a game offers it only with plainPc and pcAddress', async () => {
  const s = await start();
  try {
    assert.deepEqual((await s.call('GET', '/v1/pc')).body, { address: '203.0.113.7', arm: 'https://pc.online.example', armSeconds: ARM_SECONDS });
    const a = await s.register({ plainPc: true });
    assert.equal((await s.call('GET', `/v1/games/${a.code}`)).body.game.pcAddress, undefined);
    const b = await s.register({ plainPc: true, pcAddress: true });
    assert.equal((await s.call('GET', `/v1/games/${b.code}`)).body.game.pcAddress, true);
    const view = (await s.call('GET', `/v1/games/${b.code}`)).body.game;
    assert.deepEqual(Object.keys(view).sort(), ['awayClubs', 'code', 'database', 'day', 'freeSeats', 'hostName', 'humanClubs', 'managersOnline', 'name',
      'password', 'pcAddress', 'pingMs', 'season', 'version'].sort(), 'no account, no address');
    const c = await s.register({ pcAddress: true });
    assert.equal((await s.call('GET', `/v1/games/${c.code}`)).body.game.pcAddress, undefined, 'not without plainPc');
  } finally { s.stop(); }
  const off = createOnline({ secret: SECRET, trustProxy: false, log: () => {} });
  await new Promise((r) => off.server.listen(0, '127.0.0.1', r));
  try {
    assert.equal((await fetch(`http://127.0.0.1:${off.server.address().port}/v1/pc`)).status, 404, 'not configured: nothing offered');
    assert.equal(off.pc, null);
  } finally { off.close(); }
});

test('arming: the password is checked, refusals count toward the guess limit, IPv6 is refused (C129)', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true, password: 'derby' });
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).body.error, 'host_not_connected');
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'no' })).body.error, 'wrong_password');
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'derby' }, { Origin: 'https://elsewhere.example' })).body.error, 'forbidden',
      'another site cannot arm its visitor');
    const ok = await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'derby' }, { Origin: 'https://cm0102.app' });
    assert.deepEqual([ok.status, ok.body], [200, { address: '203.0.113.7', armSeconds: ARM_SECONDS }]);
    const other = await s.register({ plainPc: true, pcAddress: true });
    const h2 = await s.host(other.code, other.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${other.code}/pc`, {})).body.error, 'pc_busy', 'one arming per address');
    // Guessing codes: each unknown code is a failure; past the limit even a right one is refused.
    for (let i = 0; i < ARM_FAILS_PER_ADDRESS - 1; i++) assert.equal((await s.call('POST', `/v1/games/2222222${i + 2}/pc`, {})).body.error, 'unknown_game');
    const lim = await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'derby' });
    assert.deepEqual([lim.status, lim.body.error], [429, 'pc_too_many']);
    h.ws.terminate(); h2.ws.terminate();
  } finally { s.stop(); }
  const v6 = await start({ trustProxy: true });
  try {
    const g = await v6.register({ plainPc: true, pcAddress: true });
    await v6.host(g.code, g.hostToken);
    assert.equal((await v6.call('POST', `/v1/games/${g.code}/pc`, {}, { 'Fly-Client-IP': '2001:db8::5' })).body.error, 'pc_ipv6');
    assert.equal((await v6.call('POST', `/v1/games/${g.code}/pc`, {}, { 'Fly-Client-IP': '81.2.69.160' })).status, 200);
    assert.equal((await v6.call('POST', `/v1/games/${(await v6.register({ plainPc: true })).code}/pc`, {}, { 'Fly-Client-IP': '81.2.69.161' })).body.error,
      'plain_not_allowed', 'a game whose host did not turn it on');
  } finally { v6.stop(); }
});

test('an arming 5 minutes old still lets the game\'s connection in; one 10 minutes old does not', async () => {
  let skew = 0;
  const s = await start({ limits: { now: () => Date.now() + skew } });   // the bridge's clock only: the game itself stays fresh
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    skew = 5 * 60 * 1000;
    const pc = await s.game();
    await until(() => h.texts.length === 1, 'the open line, 5 minutes on');
    assert.deepEqual(h.texts[0], { t: 'open', ch: 0, plain: true });
    pc.s.end();
    await until(() => h.texts.some((m) => m.t === 'close' && m.ch === 0), 'the host is told');
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    skew += ARM_SECONDS * 1000;
    const late = await s.game();
    await until(() => late.closed, 'the arming is over');
    h.ws.terminate();
  } finally { s.stop(); }
});

test('a connection with no arming is closed at once; an armed one joins once, as a plain channel', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    const stranger = await s.game();
    await until(() => stranger.closed, 'closed with no arming (C128)');
    assert.equal(h.texts.length, 0);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    const pc = await s.game();
    await until(() => h.texts.length === 1, 'the open line');
    assert.deepEqual(h.texts[0], { t: 'open', ch: 0, plain: true });
    // The game's five sends of one packet reach the host as the packet; the host's screen reaches the game.
    const p = pkt('CLICK 1');
    for (let i = 0; i < 4; i++) { pc.s.write(p.subarray(i, i + 1)); await sleep(2); }
    pc.s.write(p.subarray(4));
    await until(() => h.bytes.length === 1 + p.length, 'the click');
    assert.deepEqual(h.bytes, Buffer.concat([Buffer.from([0]), p]));
    h.ws.send(Buffer.concat([Buffer.from([0]), pkt('SCREEN')]));
    await until(() => pc.got.equals(pkt('SCREEN')), 'the screen');
    const again = await s.game();
    await until(() => again.closed, 'the arming was used up');
    pc.s.end();
    await until(() => h.texts.some((m) => m.t === 'close' && m.ch === 0), 'the host is told');
    h.ws.terminate();
  } finally { s.stop(); }
});

test('a malformed packet ends the connection; the host leaving ends the game\'s', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const bad = await s.game();
    await until(() => h.texts.length === 1);
    bad.s.write(Buffer.from('NICK guest\r\n'));
    await until(() => bad.closed, 'dropped');
    assert.equal(h.bytes.length, 0, 'nothing of it reached the host');
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const pc = await s.game();
    await until(() => h.texts.filter((m) => m.t === 'open').length === 2);
    h.ws.close(1000);
    await until(() => pc.closed, 'the host left');
  } finally { s.stop(); }
});

test('connection limits: per address at once and a minute, in all, the idle and PROXY timeouts', async () => {
  const s = await start({ limits: { idleMs: 300, maxConns: 6, connRate: CONNS_PER_ADDRESS + 2, helloWaitMs: 50 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    const held = [];
    for (let i = 0; i < CONNS_PER_ADDRESS + 1; i++) {
      await s.call('POST', `/v1/games/${g.code}/pc`, {});
      held.push(await s.game());
    }
    await until(() => held[CONNS_PER_ADDRESS].closed, 'past CONNS_PER_ADDRESS at once');
    assert.ok(held.slice(0, CONNS_PER_ADDRESS).every((c) => !c.closed));
    await until(() => held.every((c) => c.closed), 'idle connections end');
    // A minute's rate (armed connections; an unarmed one is not counted, C192): 4 so far, one more is let in, then none.
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const fifth = await s.game();
    await until(() => h.texts.filter((m) => m.t === 'open').length === CONNS_PER_ADDRESS + 1, 'within the rate');
    fifth.s.destroy();
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const late = await s.game();
    await sleep(100);
    assert.ok(late.closed, 'past the rate an armed connection is refused too');
    h.ws.terminate();
  } finally { s.stop(); }
  const t = await start({ limits: { maxConns: 2 } });
  try {
    const a = await t.game(), b = await t.game(), c = await t.game();
    await until(() => a.closed && b.closed && c.closed, 'all closed, none armed');
  } finally { t.stop(); }
  const p = await start({ proxyProto: true, limits: { proxyMs: 200 } });
  try {
    const g = await p.register({ plainPc: true, pcAddress: true });
    const h = await p.host(g.code, g.hostToken);
    const silent = await p.game();
    await until(() => silent.closed, 'no PROXY line in time');
    const junk = await p.game();
    junk.s.write('GET / HTTP/1.1\r\n\r\n');
    await until(() => junk.closed, 'not a PROXY line');
    await p.call('POST', `/v1/games/${g.code}/pc`, {});
    const other = await p.game();                     // the arming is for 127.0.0.1; the PROXY line says another address
    other.s.write('PROXY TCP4 81.2.69.160 203.0.113.7 50000 6667\r\n');
    await until(() => other.closed, 'another address');
    const pc = await p.game();
    pc.s.write(Buffer.concat([Buffer.from('PROXY TCP4 127.0.0.1 203.0.113.7 50001 6667\r\n'), pkt('KEEPALIVE')]));
    await until(() => h.bytes.length === 1 + pkt('KEEPALIVE').length, 'the armed address, with its first packet');
    pc.s.destroy();
    h.ws.terminate();
  } finally { p.stop(); }
});

test('C193: pcAddress needs the account\'s PC pass, on register and on the heartbeat', async () => {
  const s = await start();
  try {
    const offered = async (code) => (await s.call('GET', `/v1/games/${code}`)).body.game.pcAddress === true;
    const none = await s.register({ plainPc: true, pcAddress: true, pcPass: null });
    assert.equal(await offered(none.code), false, 'no pass: not offered');
    const h = await s.host(none.code, none.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${none.code}/pc`, {})).body.error, 'plain_not_allowed');
    const beat = (code, token, body) => s.call('POST', `/v1/games/${code}/heartbeat`, body, { Authorization: `Bearer ${token}` });
    await beat(none.code, none.hostToken, { pcAddress: true });
    assert.equal(await offered(none.code), false, 'a heartbeat with no pass');
    await beat(none.code, none.hostToken, { pcAddress: true, pcPass: signPcPass(SECRET, 'another account') });
    assert.equal(await offered(none.code), false, 'another account\'s pass');
    await beat(none.code, none.hostToken, { pcAddress: true, pcPass: signPass(SECRET, 'a1') });
    assert.equal(await offered(none.code), false, 'a host pass is not a PC pass');
    await beat(none.code, none.hostToken, { pcAddress: true, pcPass: signPcPass(SECRET, 'a1') });
    assert.equal(await offered(none.code), true, 'its own PC pass');
    await beat(none.code, none.hostToken, { pcAddress: false });
    assert.equal(await offered(none.code), false, 'off needs no pass');
    const forged = await s.register({ plainPc: true, pcAddress: true, pcPass: 'c1.xxxxxxxxxxxxxxxxxxxxxx.9999999999999.' + 'x'.repeat(43) });
    assert.equal(await offered(forged.code), false, 'a forged pass');
    h.ws.terminate();
  } finally { s.stop(); }
});

test('C193: the site gives the PC pass to a Club Legend while early, then to every host', async () => {
  let day = '2999-01-01';
  const levels = { g1: 'legend', g2: 'squad' };
  const mod = createOnlinePass({ secret: SECRET, userOf: (req) => req.user, levelOf: async (u) => levels[u.sub],
    early: { dates: async () => ({ 'online-play': '2000-01-01', 'online-pc-address': day }) } });
  const ask = async (sub) => {
    const res = { writeHead(st) { this.status = st; }, end(b) { this.body = JSON.parse(b); } };
    await mod.handle({ method: 'POST', resume() {}, user: { sub } }, res, new URL('http://x/api/online/host-pass'));
    return res.body;
  };
  assert.ok(verifyPcPass(SECRET, (await ask('g1')).pcPass), 'a Club Legend while early');
  assert.equal((await ask('g2')).pcPass, undefined, 'a member while early: none');
  day = '2000-01-02';
  assert.ok(verifyPcPass(SECRET, (await ask('g2')).pcPass), 'open: every host');
});

test('C192: connections with no arming leave no record, so they cannot crowd out an arming', async () => {
  const b = createPcBridge({ ticket: () => null, relayUrl: () => '', proxyProto: true });
  await new Promise((r) => b.server.listen(0, '127.0.0.1', r));
  try {
    const port = b.server.address().port;
    const conns = [];
    for (let i = 0; i < 300; i++) {
      conns.push(new Promise((resolve) => {
        const c = net.connect(port, '127.0.0.1', () => c.write(`PROXY TCP4 10.0.${i >> 8}.${i & 255} 203.0.113.7 5000 6667\r\n`));
        c.on('close', resolve); c.on('error', () => {});
      }));
    }
    await Promise.all(conns);
    assert.equal(b.counts().addresses, 0, 'no record for an address with no arming');
    assert.equal(b.mayArm('203.0.113.9'), true);
  } finally { b.close(); }
});

// The player report of 19 December 2026: a friend on the PC Bosman Edition (0.7.0 and later) who joins by the address sends
// its join block first ("BOSMAN HELLO 1", net_core.c hello) and waits for "BOSMAN OK"; the bridge read the block as a
// malformed length and closed it. The bridge answers the block (the password was checked at the arming; a browser
// host's version is never a computer's) and carries the game as a plain one, as the standard game.
test('a PC Bosman Edition by address: its join block is answered here, and it joins as a plain channel', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    const pc = await s.game();
    const block = Buffer.from('BOSMAN HELLO 1\nversion=0.8.1\npassword=derby\n\n');
    pc.s.write(block.subarray(0, 9));
    await sleep(20);
    pc.s.write(block.subarray(9));
    await until(() => pc.got.toString('latin1') === 'BOSMAN OK\n', 'the answer to the join block');
    await until(() => h.texts.length === 1, 'the open line');
    assert.deepEqual(h.texts[0], { t: 'open', ch: 0, plain: true });
    h.ws.send(Buffer.concat([Buffer.from([0]), pkt('SCREEN')]));
    await until(() => pc.got.equals(Buffer.concat([Buffer.from('BOSMAN OK\n'), pkt('SCREEN')])), 'the screen after the answer');
    const p = pkt('CLICK 1');
    pc.s.write(p);
    await until(() => h.bytes.length === 1 + p.length, 'the click');
    assert.deepEqual(h.bytes, Buffer.concat([Buffer.from([0]), p]), 'the join block never reaches the host');
    assert.equal(pc.closed, false);
    pc.s.end();
    h.ws.terminate();
  } finally { s.stop(); }
});

// Since 19 December 2026 a joiner's block names its display mode ("display=classic" or "display=wide", net_core.c hello).
// The longest such block (a version of 31 characters, a password of 71, net_core.c's limits) still fits HELLO_MAX, and
// the bridge takes it out as before: the channel goes on as a plain one, which the host lays out as Classic.
test('a PC Bosman Edition by address: the longest join block with its display line is answered too', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    const pc = await s.game();
    const block = `BOSMAN HELLO 1\nversion=${'9'.repeat(31)}\npassword=${'p'.repeat(71)}\ndisplay=classic\n\n`;
    assert.ok(block.length < 192 && block.length <= HELLO_MAX, 'within net_core.c\'s block and the bridge\'s limit');
    pc.s.write(Buffer.from(block, 'latin1'));
    await until(() => pc.got.toString('latin1') === 'BOSMAN OK\n', 'the answer to the join block');
    await until(() => h.texts.length === 1, 'the open line');
    assert.deepEqual(h.texts[0], { t: 'open', ch: 0, plain: true });
    const p = pkt('CLICK 1');
    pc.s.write(p);
    await until(() => h.bytes.length === 1 + p.length, 'the click');
    assert.deepEqual(h.bytes, Buffer.concat([Buffer.from([0]), p]), 'the join block never reaches the host');
    pc.s.end();
    h.ws.terminate();
  } finally { s.stop(); }
});

test('a PC Bosman Edition by address: a join block that never ends, or too long, ends the connection', async () => {
  const s = await start();
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    const pc = await s.game();
    pc.s.write(Buffer.concat([Buffer.from('BOSMAN HELLO 1\nversion='), Buffer.alloc(400, 0x41)]));
    await until(() => pc.closed, 'too long: closed');
    assert.equal(h.texts.length, 0, 'nothing reached the host');
    h.ws.terminate();
  } finally { s.stop(); }
});

// The external review of 20 December 2026 (docs/research/external/2026-12-20-pc-join/, finding 1): since b77fe209a the
// bridge opens the manager's WebSocket only after the 500 ms first-byte wait. A host page whose relay socket drops in that
// window (it reconnects after 1 s, online.js) had the upgrade refused (host_not_connected): the arming was used up and
// the PC game's connection closed. The bridge now waits a short while for the host to be back.
test('a host that drops during the first-byte wait and is back within 2 s still gets the PC game', async () => {
  const s = await start({ limits: { helloWaitMs: 150 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${g.code}/pc`, {})).status, 200);
    const pc = await s.game();
    await until(() => s.online.pc.counts().arms === 0, 'the arming is taken');
    h.ws.terminate();
    await sleep(300);                                  // the first-byte wait is over with no host
    assert.equal(pc.closed, false, 'the PC game waits for its host');
    const p = pkt('CLICK 1');
    pc.s.write(p);                                     // bytes meanwhile are kept, not lost
    const back = await s.host(g.code, g.hostToken);
    await until(() => back.texts.length === 1 && back.bytes.length === 1 + p.length, 'one channel, its bytes');
    assert.deepEqual(back.texts[0], { t: 'open', ch: 0, plain: true });
    assert.deepEqual(back.bytes, Buffer.concat([Buffer.from([0]), p]));
    back.ws.send(Buffer.concat([Buffer.from([0]), pkt('SCREEN')]));
    await until(() => pc.got.equals(pkt('SCREEN')), 'the screen');
    pc.s.end();
    back.ws.terminate();
  } finally { s.stop(); }
});

test('the wait for the host is short: a host that stays away, or turns PC friends off, ends the PC game\'s connection', async () => {
  for (const off of [false, true]) {
    const s = await start({ limits: { helloWaitMs: 150 } });
    try {
      const g = await s.register({ plainPc: true, pcAddress: true });
      const h = await s.host(g.code, g.hostToken);
      await s.call('POST', `/v1/games/${g.code}/pc`, {});
      const pc = await s.game();
      await until(() => s.online.pc.counts().arms === 0, 'the arming is taken');
      h.ws.terminate();
      const t0 = Date.now();
      if (off) {
        await sleep(250);
        assert.equal((await s.call('POST', `/v1/games/${g.code}/heartbeat`, { pcAddress: false }, { Authorization: `Bearer ${g.hostToken}` })).status, 200);
        const back = await s.host(g.code, g.hostToken);
        await until(() => pc.closed, 'turned off: closed');
        assert.equal(back.texts.length, 0, 'no channel opened');
        back.ws.terminate();
      } else {
        await until(() => pc.closed, 'closed after the wait');
        assert.ok(Date.now() - t0 < 3000, 'within about 2 s');
      }
    } finally { s.stop(); }
  }
});

// Finding 2: an unused arming for a game that closed held the address for that game for the whole arming (10 minutes
// since 7af7ef0d0): arming a new game from the same address gave pc_busy. A closed game's armings go with it.
test('a closed game\'s unused arming does not hold the address for another game', async () => {
  let skew = 0;
  const s = await start({ limits: { now: () => Date.now() + skew } });
  try {
    const a = await s.register({ plainPc: true, pcAddress: true });
    const b = await s.register({ plainPc: true, pcAddress: true });
    const ha = await s.host(a.code, a.hostToken);
    const hb = await s.host(b.code, b.hostToken);
    assert.equal((await s.call('POST', `/v1/games/${a.code}/pc`, {})).status, 200);
    assert.equal((await s.call('POST', `/v1/games/${b.code}/pc`, {})).body.error, 'pc_busy', 'a live game keeps its arming');
    ha.ws.close(1000);                                 // game A stops hosting
    await sleep(50);
    skew = 3 * 60 * 1000;
    assert.equal((await s.call('POST', `/v1/games/${b.code}/pc`, {})).status, 200, 'B may be armed now');
    const pc = await s.game();
    await until(() => hb.texts.some((m) => m.t === 'open' && m.plain), 'the PC game joins B');
    pc.s.end();
    hb.ws.terminate();
  } finally { s.stop(); }
});

// The stage log (the orchestrator, 20 December 2026: a player's "Unable to connect" could not be placed). One line per
// arming and per armed connection, stages and outcomes only; connections with no arming or a bad PROXY line (scans of
// port 6667) are counted and written as one line a minute. Never an address, code, ticket or password.
const pcLines = (lines) => lines.filter((l) => l.startsWith('online pc:'));
const clean = (lines, g) => { for (const l of lines) for (const bad of ['127.0.0.1', '81.2.69', '203.0.113', g.code, g.hostToken, 'derby']) assert.ok(!l.includes(bad), `no ${bad} in: ${l}`); };

test('stage log: each arming\'s outcome', async () => {
  const lines = [];
  const s = await start({ log: (t) => lines.push(t) });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true, password: 'derby' });
    const plain = await s.register({ plainPc: true });
    const other = await s.register({ plainPc: true, pcAddress: true });
    await s.host(g.code, g.hostToken); await s.host(other.code, other.hostToken);
    await s.call('POST', '/v1/games/ZZZZZZZZ/pc', {});
    await s.call('POST', `/v1/games/${plain.code}/pc`, {});
    await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'wrong' });
    await s.call('POST', `/v1/games/${g.code}/pc`, { password: 'derby' });
    await s.call('POST', `/v1/games/${other.code}/pc`, {});
    assert.deepEqual(pcLines(lines), ['online pc: arming unknown_game', 'online pc: arming plain_not_allowed',
      'online pc: arming wrong_password', 'online pc: arming ok', 'online pc: arming pc_busy']);
    clean(lines, g);
  } finally { s.stop(); }
});

test('stage log: an armed connection\'s stages, silent or with a join block, and a host that is not there', async () => {
  const lines = [];
  const s = await start({ proxyProto: true, log: (t) => lines.push(t), limits: { helloWaitMs: 50 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    const go = async (first) => {
      await s.call('POST', `/v1/games/${g.code}/pc`, {});
      const pc = await s.game();
      pc.s.write(Buffer.concat([Buffer.from('PROXY TCP4 127.0.0.1 203.0.113.7 50001 6667\r\n'), first]));
      return pc;
    };
    const a = await go(Buffer.alloc(0));
    await until(() => h.texts.length === 1, 'silent: joined');
    a.s.destroy();
    await until(() => pcLines(lines).some((l) => l.includes('closed')), 'its line');
    const b = await go(Buffer.from('BOSMAN HELLO 1\nversion=0.8.1\npassword=\n\n'));
    await until(() => h.texts.filter((m) => m.t === 'open').length === 2, 'hello: joined');
    b.s.destroy();
    await until(() => pcLines(lines).filter((l) => l.includes('closed')).length === 2, 'its line');
    const c = await go(Buffer.alloc(0));
    h.ws.terminate();                                  // the host drops in the first-byte wait (armed while it was there)
    await until(() => c.closed, 'no host');
    await until(() => pcLines(lines).filter((l) => l.includes('closed')).length === 3, 'its line');
    const conn = pcLines(lines).filter((l) => l.includes('closed'));
    assert.match(conn[0], /^online pc: connection proxy ok, arming ok, first silent, upgrade ok, screen none, stage relay, closed by the game after \d+ ms$/);
    assert.match(conn[1], /^online pc: connection proxy ok, arming ok, first hello, upgrade ok, screen none, stage relay, closed by the game after \d+ ms$/);
    // Since the host wait (finding 1): its host stayed away for the whole wait.
    assert.match(conn[2], /^online pc: connection proxy ok, arming ok, first silent, upgrade host_away, screen none, stage reserved, closed after \d+ ms$/);
    clean(lines, g);
  } finally { s.stop(); }
});

test('stage log: connections with no arming, a bad PROXY line or past the rate are counted, one line a minute', async () => {
  const lines = [];
  let t = Date.now();
  const s = await start({ proxyProto: true, log: (x) => lines.push(x), limits: { now: () => t } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    for (let i = 0; i < 3; i++) { const c = await s.game(); c.s.write('PROXY TCP4 81.2.69.160 203.0.113.7 50000 6667\r\n'); await until(() => c.closed); }
    const bad = await s.game(); bad.s.write('GET / HTTP/1.1\r\n\r\n'); await until(() => bad.closed);
    assert.deepEqual(pcLines(lines), [], 'not one line each');
    t += 61000;
    s.online.pc.flushStageCounts();
    assert.deepEqual(pcLines(lines), ['online pc: in the last minute: 3 with no arming, 1 with a bad PROXY line']);
    clean(lines, g);
  } finally { s.stop(); }
});

// The host wait's own exits say why in the stage log (the reviewer's merge note): host_away (the wait ran out) and
// host_gone (the game closed, its password changed, or it stopped taking PC friends), never "upgrade none".
test('stage log: a connection the host wait ends says host_gone', async () => {
  const lines = [];
  const s = await start({ log: (t) => lines.push(t), limits: { helloWaitMs: 150 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const pc = await s.game();
    await until(() => s.online.pc.counts().arms === 0, 'the arming is taken');
    h.ws.terminate();
    await sleep(250);
    await s.call('POST', `/v1/games/${g.code}/heartbeat`, { pcAddress: false }, { Authorization: `Bearer ${g.hostToken}` });
    await until(() => pc.closed, 'turned off: closed');
    await until(() => pcLines(lines).some((l) => l.includes('closed')), 'its line');
    assert.match(pcLines(lines).find((l) => l.includes('closed')), /upgrade host_gone, screen none, stage reserved, closed after \d+ ms$/);
  } finally { s.stop(); }
});

// --- The first screen (P0 · B of the owner's external plan of 20 December 2026, observation mode only) ---
// A first screen is a complete reset packet (opcode 0, Display::process_command_packet) followed by a complete draw
// packet (opcode 3), as tests/online/pc_live.mjs on codex/pc-join-coverage reads it. The bridge watches the host's
// stream to the game with a few bytes of state, never changes it, and never closes a connection for it.
const RESET = pkt(Buffer.from([0, 1, 2, 3])), DRAW = pkt(Buffer.concat([Buffer.from([3]), Buffer.alloc(40, 7)])), OTHER = pkt(Buffer.from([5, 9]));

test('first screen: a reset then a draw, combined in one chunk or split byte by byte', () => {
  const w = new FirstScreen();
  assert.equal(w.push(Buffer.concat([OTHER, RESET, OTHER, DRAW])), true, 'combined');
  assert.equal(w.done, true);
  assert.equal(w.push(DRAW), false, 'once only');
  const s = new FirstScreen(), all = Buffer.concat([RESET, DRAW]);
  for (let i = 0; i < all.length; i++) assert.equal(s.push(all.subarray(i, i + 1)), i === all.length - 1, `byte ${i}`);
});

test('first screen: a draw with no reset before it is not one; a partial draw is not one', () => {
  const w = new FirstScreen();
  assert.equal(w.push(DRAW), false, 'draw without reset');
  assert.equal(w.push(RESET), false);
  assert.equal(w.push(DRAW.subarray(0, DRAW.length - 1)), false, 'the draw\'s last byte is missing');
  assert.equal(w.stage, 'reset');
  assert.equal(w.push(DRAW.subarray(DRAW.length - 1)), true, 'now whole');
  const p = new FirstScreen();
  assert.equal(p.push(RESET.subarray(0, 3)), false, 'a partial length');
  assert.equal(p.push(Buffer.concat([RESET.subarray(3), DRAW])), true);
});

test('first screen: bounded memory, and a malformed length only stops the watch', () => {
  const w = new FirstScreen();
  const big = pkt(Buffer.concat([Buffer.from([0]), Buffer.alloc(49000)]));
  for (let i = 0; i < big.length; i += 1000) { w.push(big.subarray(i, i + 1000)); assert.ok(w.held <= 4, 'holds at most a length'); }
  assert.equal(w.stage, 'reset');
  const bad = new FirstScreen();
  assert.equal(bad.push(Buffer.from([0, 0, 0, 0, 3])), false);
  assert.equal(bad.unreadable, true);
  assert.equal(bad.push(Buffer.concat([RESET, DRAW])), false, 'no longer read');
});

test('first screen: a healthy join logs the time to it and its stage; the game gets every byte unchanged', async () => {
  const lines = [];
  const s = await start({ log: (t) => lines.push(t), limits: { helloWaitMs: 20, firstScreenMs: 300 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const pc = await s.game();
    await until(() => h.texts.length === 1, 'joined');
    const screen = Buffer.concat([RESET, OTHER, DRAW]);
    // Split across relay messages, the cuts inside the lengths and the bodies.
    for (const [a, b] of [[0, 2], [2, 7], [7, 20], [20, screen.length]]) { h.ws.send(Buffer.concat([Buffer.from([0]), screen.subarray(a, b)])); await sleep(5); }
    await until(() => pc.got.length === screen.length, 'the screen');
    assert.deepEqual(pc.got, screen, 'not one byte changed');
    await sleep(400);
    assert.equal(pc.closed, false);
    assert.deepEqual(pcLines(lines).filter((l) => /not sent within/.test(l)), [], 'no deadline line');
    pc.s.destroy();
    await until(() => pcLines(lines).some((l) => l.includes('closed')), 'its line');
    assert.match(pcLines(lines).find((l) => l.includes('closed')),
      /^online pc: connection proxy off, arming ok, first silent, upgrade ok, screen sent after \d+ ms, stage first_screen_sent, closed by the game after \d+ ms$/);
    clean(lines, g);
  } finally { s.stop(); }
});

test('first screen: past the deadline it is logged, the connection stays, and a late screen is still counted', async () => {
  const lines = [];
  const s = await start({ log: (t) => lines.push(t), limits: { helloWaitMs: 20, firstScreenMs: 150 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const pc = await s.game();
    await until(() => h.texts.length === 1, 'joined');
    h.ws.send(Buffer.concat([Buffer.from([0]), DRAW]));         // a draw with no reset: not a first screen
    await until(() => pcLines(lines).some((l) => /not sent within/.test(l)), 'the deadline line');
    assert.deepEqual(pcLines(lines).filter((l) => /not sent within/.test(l)), ['online pc: first screen not sent within 150 ms, stage relay (observed only)']);
    assert.equal(pc.closed, false, 'observation only: never closed for it');
    h.ws.send(Buffer.concat([Buffer.from([0]), RESET, DRAW]));  // a late frame
    await until(() => pc.got.length === DRAW.length * 2 + RESET.length, 'it still reaches the game');
    pc.s.write(pkt('CLICK 1'));
    await until(() => h.bytes.length > 0, 'and the game still reaches the host');
    pc.s.destroy();
    await until(() => pcLines(lines).some((l) => l.includes('closed')), 'its line');
    assert.match(pcLines(lines).find((l) => l.includes('closed')), /upgrade ok, screen sent after (\d+) ms, stage first_screen_sent, closed by the game/);
    assert.ok(Number(/screen sent after (\d+) ms/.exec(pcLines(lines).find((l) => l.includes('closed')))[1]) >= 150, 'the late time');
    assert.equal(pcLines(lines).filter((l) => /not sent within/.test(l)).length, 1, 'one deadline line');
    clean(lines, g);
  } finally { s.stop(); }
});

test('first screen: the timer is cancelled by a close or a refusal, and frames after the close change nothing', async () => {
  const lines = [];
  const s = await start({ log: (t) => lines.push(t), limits: { helloWaitMs: 20, firstScreenMs: 200 } });
  try {
    const g = await s.register({ plainPc: true, pcAddress: true });
    const h = await s.host(g.code, g.hostToken);
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    const a = await s.game();
    await until(() => h.texts.length === 1, 'joined');
    a.s.destroy();                                               // the game quits before any screen
    await until(() => pcLines(lines).some((l) => l.includes('closed')), 'its line');
    h.ws.send(Buffer.concat([Buffer.from([0]), RESET, DRAW]));  // late frames for a channel that is gone
    await s.call('POST', `/v1/games/${g.code}/pc`, {});
    h.ws.terminate();                                            // the next one is refused at once: PC friends turned off
    await sleep(50);
    await s.call('POST', `/v1/games/${g.code}/heartbeat`, { pcAddress: false }, { Authorization: `Bearer ${g.hostToken}` });
    const b = await s.game();
    await until(() => b.closed, 'refused');
    await sleep(350);
    const conn = pcLines(lines).filter((l) => l.includes('closed'));
    assert.equal(conn.length, 2);
    assert.match(conn[0], /upgrade ok, screen none, stage relay, closed by the game after \d+ ms$/);
    assert.match(conn[1], /upgrade host_gone, screen none, stage reserved, closed after \d+ ms$/);
    assert.deepEqual(pcLines(lines).filter((l) => /not sent within/.test(l)), [], 'cancelled: no deadline line');
  } finally { s.stop(); }
});

test('first screen: CM_ONLINE_PC_FIRST_SCREEN_SECONDS, whole seconds from 5 to 120, 15 by default', () => {
  assert.equal(FIRST_SCREEN_MS, 15000);
  for (const [v, want] of [[undefined, 15000], ['', 15000], ['30', 30000], ['1', 5000], ['999', 120000], ['15s', 15000], [20, 20000]]) {
    assert.equal(firstScreenMsOf(v), want, String(v));
  }
});
