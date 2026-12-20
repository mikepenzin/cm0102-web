// Exercise the live smoke client on loopback only. No public relay or account required.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { WebSocketServer } from 'ws';
import { checkJoin } from '../../tests/online/pc_live.mjs';
import { createPcBridge, HELLO_TAG, HELLO_OK } from '../onlinepc.mjs';
import { createOnline } from '../online.mjs';
import { signPass, signPcPass } from '../onlinepass.mjs';

const loop = '127.0.0.1';
const url = 'https://pc.online.cm0102.app';
const proxy = 'PROXY TCP4 127.0.0.1 127.0.0.1 12345 6667\r\n';
const frame = (op) => Buffer.of(1, 0, 0, 0, op);
async function listen(server) {
  server.listen(0, loop);
  await once(server, 'listening');
  return server.address().port;
}

test('PC smoke client uses the actual invite, proxy, relay and plain channel for both clients', async (t) => {
  const secret = 'local-pc-check';
  const relay = createOnline({ secret, trustProxy: false, log: () => {},
    pc: { address: loop, arm: url, proxyProto: true } });
  t.after(() => { relay.close(); relay.server.closeAllConnections(); });
  const base = 'http://' + loop + ':' + await listen(relay.server);
  const port = await listen(relay.pc.server);
  const reg = await fetch(base + '/v1/games', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gameId: 'smoke-game-0001', hostPass: signPass(secret, 'local'), pcPass: signPcPass(secret, 'local'),
      name: 'Test game', hostName: 'Host', version: '0.8.1', database: 'Original', season: 2001, day: '2001-07-14',
      humanClubs: ['Leeds'], freeSeats: 3, managersOnline: 1, password: 'test', plainPc: true, pcAddress: true }) });
  assert.equal(reg.status, 201);
  const { code, hostToken } = await reg.json();
  const host = new WebSocket(base.replace('http:', 'ws:') + '/v1/games/' + code + '/relay?role=host&token=' + hostToken);
  t.after(() => host.close());
  await once(host, 'open');
  let opens = 0, dials = 0;
  host.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.t !== 'open') return;
    assert.equal(m.plain, true);
    opens++;
    for (const op of [0, 2, 1, 3]) host.send(Buffer.concat([Buffer.of(m.ch), frame(op)]));
  };
  const request = (target, opts) => {
    const u = new URL(target);
    assert.equal(u.origin, opts.method === 'POST' ? url : 'https://online.cm0102.app');
    return fetch(base + u.pathname, opts);
  };
  const dial = (address) => {
    assert.equal(address, loop);
    dials++;
    const socket = net.connect(port, loop);
    socket.write(proxy);
    return socket;
  };
  await assert.rejects(checkJoin({ code, password: 'bad', request, dial }), /wrong_password/);
  assert.equal(dials, 0);
  for (const mode of ['standard', 'bosman']) {
    const result = await checkJoin({ code, password: 'test', request, dial, mode, timeout: 4000 });
    assert.equal(result.frames, 4);
    assert.equal(relay.pc.counts().arms, 0);
  }
  assert.equal(dials, 2);
  assert.equal(opens, 2);
  const armed = await checkJoin({ code, password: 'test', request, dial, armOnly: true });
  assert.deepEqual(armed, { address: loop });
  assert.equal(relay.pc.counts().arms, 1);
  assert.equal(dials, 2, 'reserve the one-use connection for the real game');
});

async function fixture(t, respond, mode = 'standard', timeout = 2000) {
  const server = net.createServer((s) => { s.on('error', () => {}); respond(s); });
  t.after(() => server.close());
  const port = await listen(server);
  const request = async (target) => Response.json(target.endsWith('/v1/pc') ? { arm: url, address: loop }
    : target.endsWith('/pc') ? { address: loop } : { game: { pcAddress: true } }, { headers: { 'X-Bosman-Api': '1' } });
  return checkJoin({ code: 'ABCDEFGH', request, dial: () => net.connect(port, loop), mode, timeout });
}

test('Bosman OK may be split and share its final chunk with the screen', async (t) => {
  const r = await fixture(t, s => s.once('data', () => {
    s.write(HELLO_OK.slice(0, 3));
    setTimeout(() => s.end(Buffer.concat([Buffer.from(HELLO_OK.slice(3)), frame(0), frame(3)])), 20);
  }), 'bosman');
  assert.equal(r.frames, 2);
});
test('a screen before Bosman OK fails', async (t) => {
  await assert.rejects(fixture(t, s => s.end(frame(0)), 'bosman'), /Bosman reply failed/);
});
test('a draw without reset, a partial screen and a disconnect are not successes', async (t) => {
  for (const bytes of [frame(3), frame(0), Buffer.concat([frame(0), frame(4), frame(3)])])
    await assert.rejects(fixture(t, s => s.end(bytes)), /first screen failed/);
});
test('an open TCP socket without a screen times out', async (t) => {
  await assert.rejects(fixture(t, () => {}, 'standard', 250), /first screen timed out/);
});

// Characterize the existing limit. Wait for a real upgrade before sending the late HELLO.
// If the bridge gains late-client support, change this expectation to require BOSMAN OK.
test('late Bosman HELLO after silent fallback closes without an OK', async (t) => {
  const server = new WebSocketServer({ host: loop, port: 0 });
  await once(server, 'listening');
  const bridge = createPcBridge({ ticket: () => 'test',
    relayUrl: () => 'ws://' + loop + ':' + server.address().port, helloWaitMs: 40, idleMs: 5000 });
  t.after(() => { bridge.close(); for (const ws of server.clients) ws.terminate(); server.close(); });
  assert.equal(bridge.arm(loop, 'ABCDEFGH'), true);
  const signal = AbortSignal.timeout(2500);
  const port = await listen(bridge.server);
  const opened = once(server, 'connection', { signal });
  const s = net.connect(port, loop);
  t.after(() => s.destroy());
  const data = [];
  s.on('data', d => data.push(d));
  await opened;
  const closed = once(s, 'close', { signal });
  s.write(HELLO_TAG + 'version=0.8.1\npassword=\n\n');
  await closed;
  assert.equal(Buffer.concat(data).length, 0);
  assert.equal(bridge.counts().arms, 0);
});

test('a matching first byte before fallback preserves a delayed HELLO suffix', async (t) => {
  const server = new WebSocketServer({ host: loop, port: 0 });
  await once(server, 'listening');
  const bridge = createPcBridge({ ticket: () => 'test',
    relayUrl: () => 'ws://' + loop + ':' + server.address().port, helloWaitMs: 100 });
  t.after(() => { bridge.close(); for (const ws of server.clients) ws.terminate(); server.close(); });
  assert.equal(bridge.arm(loop, 'ABCDEFGH'), true);
  const s = net.connect(await listen(bridge.server), loop);
  t.after(() => s.destroy());
  const signal = AbortSignal.timeout(2500);
  const opened = once(server, 'connection', { signal });
  const reply = once(s, 'data', { signal });
  s.write(HELLO_TAG[0]);
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.equal(bridge.counts().arms, 0);
  assert.equal(server.clients.size, 0);
  s.write(HELLO_TAG.slice(1) + 'version=0.8.1\npassword=\n\n');
  const [[answer]] = await Promise.all([reply, opened]);
  assert.equal(answer.toString(), HELLO_OK);
});

test('invalid codes, untrusted arming endpoints and disabled offers never reach TCP or submit a password', async () => {
  for (const scenario of ['code', 'endpoint', 'disabled']) {
    const calls = [];
    let dials = 0;
    const request = async (target, opts) => {
      calls.push(opts.method);
      return Response.json(target.endsWith('/v1/pc')
        ? { arm: scenario === 'endpoint' ? 'https://example.invalid' : url, address: loop }
        : { game: { pcAddress: false } }, { headers: { 'X-Bosman-Api': '1' } });
    };
    await assert.rejects(checkJoin({ code: scenario === 'code' ? 'bad' : 'ABCDEFGH', password: 'dummy',
      request, dial: () => { dials++; } }), /invalid test game|invalid PC relay|PC joins off/);
    assert.deepEqual(calls, scenario === 'code' ? [] : scenario === 'endpoint' ? ['GET'] : ['GET', 'GET']);
    assert.equal(dials, 0);
  }
});

test('a refused reservation explains the failure without spending another attempt or dialing TCP', async () => {
  for (const [status, error, expected] of [
    [409, 'host_not_connected', 'host_not_connected'],
    [409, 'pc_busy', 'pc_busy'],
    [409, 'pc_ipv6', 'pc_ipv6'],
    [429, 'pc_too_many', 'pc_too_many'],
    [403, 'plain_not_allowed', 'plain_not_allowed'],
    [500, 'unexpected server error for ABCDEFGH at 127.0.0.1', 'refused'],
  ]) {
    let reservations = 0, dials = 0;
    const request = async (target, opts) => {
      if (opts.method === 'POST') {
        reservations++;
        return Response.json({ error }, { status });
      }
      return Response.json(target.endsWith('/v1/pc') ? { arm: url, address: loop } : { game: { pcAddress: true } },
        { headers: { 'X-Bosman-Api': '1' } });
    };
    await assert.rejects(checkJoin({ code: 'ABCDEFGH', request, dial: () => { dials++; } }),
      { message: 'arming failed: ' + expected });
    assert.equal(reservations, 1);
    assert.equal(dials, 0);
  }
});
