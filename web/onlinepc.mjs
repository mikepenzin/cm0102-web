// Joining from the standard PC game with no download (features.js online-pc-address; docs/specs/2026-12-17-online-pc-by-address.md).
// The server side of what CM01/02.app Link does on the friend's PC (desktop/README.md): a public TCP port 6667 that
// takes the standard 3.9.68 game's connection and carries it to the relay as a human manager with a plain ticket.
//
// What the original allows (docs/research/2026-10-27-network-code-reading.md, sections 2 and 3):
// - A typed address in Join Network Game is parsed with sscanf("%d.%d.%d.%d") (parse_ipv4_address 0x8ae0d0) and joined
//   by a TCP connect to port 6667 (Network::host_or_join_game 0x77ab15, TcpIp::connect_to_host 0x8ae640). Nothing else
//   is sent: no game name, no code, no password (there is no hello packet, section 3, "The join handshake").
// - The game list's CM3 LIST SERVER REQ goes only to each adapter's subnet broadcast (TcpIp::send_datagram 0x8aec90
//   with no target; sent at 0x81f906, 0x81fc2d, 0x81fddc), never to a typed address. So the list cannot show a game of
//   a server on the internet, and this bridge opens no UDP port at all (no list answer, no amplification).
// So a connection says only where it comes from. The friend arms it first, on the invite page, over IPv4 (review C128,
// C129): POST /v1/games/<code>/pc (online.mjs) checks the game password as any join does, and arms the friend's IPv4
// for armSeconds (ARM_SECONDS unless the relay's CM_ONLINE_PC_ARM_SECONDS says otherwise). The first connection from that address uses the arming up; a connection with none is closed at once.
//
// Limits, in memory only (no address is logged or stored; the maps go with their time window):
// - arming: ARMS_PER_ADDRESS calls and ARM_FAILS_PER_ADDRESS failures (an unknown code, a game that does not take PC
//   friends, a wrong password) per address in ARM_WINDOW_MS: a code guess limit. One arming per address at a time.
// - connections: CONNS_PER_ADDRESS open and CONN_RATE_PER_ADDRESS a minute per address, MAX_CONNS in all.
// - a connection: the PROXY header within PROXY_MS (Fly's proxy_proto handler gives the friend's address), at most
//   PENDING_BYTES before the relay takes it, IDLE_MS with no byte either way, and the original's framing (a 4-byte
//   little-endian length of 1 to 49,999, Network::send_packet 0x77ac30: 0 or less is an error box at 0x77ac43, 50,000
//   or more is dropped at 0x77acb4). A malformed length ends the connection.
import net from 'node:net';
import { createRequire } from 'node:module';

const WebSocket = createRequire(import.meta.url)('ws');

export const PC_PORT = 6667;                          // the original's port, UDP and TCP (section 2)
// How long an arming lasts: 10 minutes by default (the owner, 19 December 2026; it was 2). The relay's
// CM_ONLINE_PC_ARM_SECONDS changes it without a code deploy (armSecondsOf). At least 2 minutes, so the invite card's
// "{n} minutes" is always a plural; at most 30.
export const ARM_SECONDS = 600;
export const ARM_SECONDS_MIN = 120;
export const ARM_SECONDS_MAX = 1800;
// A setting's text to the arming's seconds: whole seconds, held to ARM_SECONDS_MIN..ARM_SECONDS_MAX; anything that is
// not a number (unset, empty, "10m") gives ARM_SECONDS.
export function armSecondsOf(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{1,9}$/.test(s)) return ARM_SECONDS;
  return Math.min(ARM_SECONDS_MAX, Math.max(ARM_SECONDS_MIN, Number(s)));
}
export const ARM_WINDOW_MS = 10 * 60 * 1000;
export const ARMS_PER_ADDRESS = 10;
export const ARM_FAILS_PER_ADDRESS = 5;
export const MAX_ADDRESSES = 20000;                   // addresses with a count or an arming; past it, new ones are refused
export const CONNS_PER_ADDRESS = 3;
export const CONN_RATE_PER_ADDRESS = 10;
export const MAX_CONNS = 300;
export const PROXY_MS = 5000;
export const PROXY_LINE_MAX = 107;                    // the PROXY protocol v1 line, CRLF included
export const PENDING_BYTES = 64 * 1024;
export const TO_GAME_QUEUE = 4 * 1024 * 1024;        // a game that does not read this much is ended (relay.c, 4 MiB)
export const IDLE_MS = 5 * 60 * 1000;                 // the game sends a keepalive after 30 s with no screen (0x7fe212)
export const MAX_PACKET = 50000;
// A PC Bosman Edition (0.7.0 and later) sends its join block first on a typed address (the runtime's net_core.c hello and
// nc_connect: "BOSMAN HELLO 1\nversion=..\npassword=..\ndisplay=classic|wide\n\n", at most 192 bytes; the display line
// since 19 December 2026) and waits up to 8 s for "BOSMAN OK\n"
// (the player report of 19 December 2026: the bridge read the block as a malformed length and closed it). The standard
// game sends nothing first (docs/research/2026-10-27-network-code-reading.md, section 3, "The join handshake"). So the
// bridge waits HELLO_WAIT_MS for a first byte. A join block is answered here, "BOSMAN OK", and taken out: the game
// password was checked at the arming, and a joiner only draws the host's screens, so its version is not the browser
// host's to check (that one is "0.8.1+<engines>", never a computer's). The connection then goes on as a plain one, as
// the standard game's: the host's engine sends a plain channel no control packets (net_core.c, hello 0), and the
// Bosman joiner's runtime sends one only to answer one (PONG to PING, control_arrived).
// The block's display line changes nothing here: a plain channel is laid out as Classic by the host (display.c
// display_plain_joiner), which is what a joiner in Classic mode asks for, and a Widescreen one widens it, as from a
// classic host (docs/research/2026-12-18-pc-profile-nationality.md, section 12).
export const HELLO_TAG = 'BOSMAN HELLO 1\n';
export const HELLO_OK = 'BOSMAN OK\n';
export const HELLO_MAX = 256;
export const HELLO_WAIT_MS = 500;
// The host page's relay socket can drop during that wait; the page connects again after 1 s (online.js). The relay then
// refuses a new manager (host_not_connected) and the arming is already used, so the PC game was closed (the external
// review of 20 December 2026, finding 1; before b77fe209a the manager's socket opened at once). The bridge waits up to
// HOST_WAIT_MS for the host, asking every HOST_POLL_MS, and holds the game's bytes meanwhile (the socket is paused).
export const HOST_WAIT_MS = 2000;
export const HOST_POLL_MS = 100;

// The first screen (P0 · B of the owner's external plan of 20 December 2026; docs/research/external/2026-12-20-pc-join on
// claude/pc-join-external-review): how long after the arming's use the host's first whole screen went to the game. A
// first screen is a complete reset packet (opcode 0) followed by a complete draw packet (opcode 3), the first body byte
// of a packet being its command (Display::process_command_packet; docs/research/2026-10-27-network-code-reading.md,
// section 3; tests/online/pc_live.mjs of codex/pc-join-coverage reads it the same way). Observation only: past
// FIRST_SCREEN_MS the bridge writes one line and the connection goes on; nothing is closed or changed for it. The relay
// only knows it sent the screen ("first screen sent"); whether the game drew it, only the game knows.
// CM_ONLINE_PC_FIRST_SCREEN_SECONDS (on cm0102-online) changes the deadline: whole seconds, 5 to 120, 15 by default.
export const FIRST_SCREEN_MS = 15000;
export function firstScreenMsOf(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{1,9}$/.test(s)) return FIRST_SCREEN_MS;
  return Math.min(120, Math.max(5, Number(s))) * 1000;
}
// Reads the host's stream to the game in the original's framing with a few bytes of state (a length being read, the
// bytes left of the packet, its command): never a packet's body. push() is true once, when the first screen is whole.
// stage: 'relay' (nothing yet), 'reset' (a whole reset went), 'first_screen_sent'. A malformed length stops the reading
// (unreadable); the bridge's own framing of the game's side is not this one's business.
export class FirstScreen {
  constructor() { this.len = Buffer.alloc(4); this.got = 0; this.left = 0; this.op = -1; this.stage = 'relay'; this.done = false; this.unreadable = false; }
  get held() { return this.got; }
  push(chunk) {
    if (this.done || this.unreadable) return false;
    let i = 0;
    while (i < chunk.length) {
      if (this.left === 0) {                          // a length
        const n = Math.min(4 - this.got, chunk.length - i);
        chunk.copy(this.len, this.got, i, i + n);
        this.got += n, i += n;
        if (this.got < 4) break;
        this.got = 0;
        const size = this.len.readInt32LE(0);
        if (size <= 0 || size >= MAX_PACKET) { this.unreadable = true; return false; }
        this.left = size, this.op = -1;
        continue;
      }
      if (this.op < 0) this.op = chunk[i];
      const n = Math.min(this.left, chunk.length - i);
      this.left -= n, i += n;
      if (this.left > 0) break;
      if (this.op === 0) this.stage = 'reset';
      else if (this.op === 3 && this.stage === 'reset') { this.stage = 'first_screen_sent'; this.done = true; return true; }
    }
    return false;
  }
}

// The address as the PC game connects from it: an IPv4 address in dotted text, or null (IPv6 cannot be the game's).
export function ipv4Of(address) {
  const a = String(address ?? '').replace(/^::ffff:/i, '');
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(a);
  if (!m || m.slice(1).some((p) => Number(p) > 255 || (p.length > 1 && p[0] === '0'))) return null;
  return a;
}

// The PROXY protocol v1 line (haproxy.org proxy-protocol.txt, 2.1): "PROXY TCP4 <src> <dst> <sport> <dport>\r\n".
// Returns { wait: true } until the line is whole, { error } for anything else, or { address, rest }.
export function parseProxyV1(buf) {
  const end = buf.indexOf('\r\n');
  if (end < 0) return buf.length >= PROXY_LINE_MAX || (buf.length >= 6 && buf.subarray(0, 6).toString('latin1') !== 'PROXY ') ? { error: 'proxy' } : { wait: true };
  if (end + 2 > PROXY_LINE_MAX) return { error: 'proxy' };
  const p = buf.subarray(0, end).toString('latin1').split(' ');
  const port = (s) => /^\d{1,5}$/.test(s) && Number(s) <= 65535 && !(s.length > 1 && s[0] === '0');
  if (p.length !== 6 || p[0] !== 'PROXY' || p[1] !== 'TCP4' || !ipv4Of(p[2]) || !ipv4Of(p[3]) || !port(p[4]) || !port(p[5])) return { error: 'proxy' };
  return { address: p[2], rest: buf.subarray(end + 2) };
}

// The original's TCP framing, one connection's stream from the game: push() gives the whole packets (length and body,
// as the relay passes them on), or throws on a malformed length.
export class FrameReader {
  constructor() { this.buf = Buffer.alloc(0); }
  push(chunk) {
    this.buf = this.buf.length ? Buffer.concat([this.buf, chunk]) : chunk;
    const out = [];
    while (this.buf.length >= 4) {
      const n = this.buf.readInt32LE(0);
      if (n <= 0 || n >= MAX_PACKET) throw new Error('malformed');
      if (this.buf.length < 4 + n) break;
      out.push(this.buf.subarray(0, 4 + n));
      this.buf = this.buf.subarray(4 + n);
    }
    return out;
  }
}

// ticket(code): a plain ticket for the game (online.mjs), or null when the game is gone or takes no PC friends now.
// relayUrl(): the relay's own WebSocket address (ws://127.0.0.1:<port>). proxyProto: read the PROXY line first (on Fly).
// idleMs, proxyMs, maxConns, connRate: the limits above (tests give smaller ones). armSeconds: an arming's length.
// hostOf(code): at the arming's use, a function that says whether that game's host may take the connection now:
// 'ready', 'away' (its relay socket is not there now) or 'gone' (the game closed, or no longer takes this connection).
export function createPcBridge({ ticket, relayUrl, hostOf = () => () => 'ready', now = () => Date.now(), proxyProto = false, log = () => {},
  idleMs = IDLE_MS, proxyMs = PROXY_MS, maxConns = MAX_CONNS, connRate = CONN_RATE_PER_ADDRESS, helloWaitMs = HELLO_WAIT_MS, armSeconds = ARM_SECONDS, firstScreenMs = FIRST_SCREEN_MS }) {
  // The stage log (20 December 2026: a player's "Unable to connect" could not be placed): one line for each armed
  // connection when it ends, its stages and outcome only; the others (no arming, a bad or missing PROXY line, past the
  // limits: mostly scans of port 6667) are counted and written as one line a minute. Never an address, code or ticket.
  const strangers = { noArming: 0, badProxy: 0, limits: 0 };
  function flushStageCounts() {
    const parts = [[strangers.noArming, 'with no arming'], [strangers.badProxy, 'with a bad PROXY line'], [strangers.limits, 'past the limits']]
      .filter(([n]) => n > 0).map(([n, what]) => `${n} ${what}`);
    if (parts.length) log(`online pc: in the last minute: ${parts.join(', ')}`);
    strangers.noArming = strangers.badProxy = strangers.limits = 0;
  }
  const arms = new Map();                             // address -> { code, until }
  const counts = new Map();                           // address -> { since, arms, fails, minute, conns, open }
  let open = 0;

  const countOf = (a, make = true) => {
    const t = now();
    let c = counts.get(a);
    if (c && t - c.since >= ARM_WINDOW_MS && !c.open) { counts.delete(a); c = undefined; }
    if (!c && make) {
      if (counts.size >= MAX_ADDRESSES) prune();
      if (counts.size >= MAX_ADDRESSES) return null;
      c = { since: t, arms: 0, fails: 0, minute: t, conns: 0, open: 0 };
      counts.set(a, c);
    }
    return c ?? null;
  };
  function prune() {
    const t = now();
    for (const [a, r] of arms) if (r.until <= t) arms.delete(a);
    for (const [a, c] of counts) if (t - c.since >= ARM_WINDOW_MS && !c.open) counts.delete(a);
  }

  // --- Arming (online.mjs calls these around its own checks) ---
  // Whether this address may try an arming now; counts the try.
  function mayArm(address) {
    const c = countOf(address);
    if (!c) return false;
    c.arms++;
    return c.arms <= ARMS_PER_ADDRESS && c.fails < ARM_FAILS_PER_ADDRESS;
  }
  function armFailed(address) { const c = countOf(address); if (c) c.fails++; }
  // Arms the address for the game: false when it is armed for another game now (one at a time, review C128).
  function arm(address, code) {
    const t = now(), r = arms.get(address);
    if (r && r.until > t && r.code !== code) return false;
    if (!r && arms.size >= MAX_ADDRESSES) { prune(); if (arms.size >= MAX_ADDRESSES) return false; }
    arms.set(address, { code, until: t + armSeconds * 1000 });
    return true;
  }
  // A game that closed: its unused armings go with it, so the address may arm another game at once (finding 2 of the
  // external review: since 7af7ef0d0 an arming lasts 10 minutes). Counts stay.
  function forgetGame(code) {
    for (const [a, r] of arms) if (r.code === code) arms.delete(a);
  }
  function takeArm(address) {
    const r = arms.get(address);
    arms.delete(address);
    return r && r.until > now() ? r.code : null;
  }

  // --- The game's connections ---
  const server = net.createServer({ pauseOnConnect: false }, (sock) => {
    sock.on('error', () => {});
    sock.setNoDelay(true);
    if (open >= maxConns) { strangers.limits++; sock.destroy(); return; }
    open++;
    let address = null, counted = null, ws = null, ended = false, idle = null, code = null, first = null, helloTimer = null, host = null;
    // The first screen: watched from the arming's use (tArm) to the host's first whole screen (screenMs), or the end.
    const screen = new FirstScreen();
    let tArm = 0, screenMs = null, screenTimer = null;
    const t0 = now(), st = { proxy: proxyProto ? 'none' : 'off', first: 'none', upgrade: 'none' };
    let armed = false, stranger = null;
    const reader = new FrameReader();
    let head = Buffer.alloc(0), pending = [], pendingBytes = 0;
    // by: who ended it ('the game', 'the relay', 'idle'), or nothing (the bridge itself, after a refusal).
    const end = (by) => {
      if (ended) return;
      ended = true;
      clearTimeout(screenTimer);
      if (armed) log(`online pc: connection proxy ${st.proxy}, arming ok, first ${st.first}, upgrade ${st.upgrade}, ${screenMs === null ? 'screen none' : `screen sent after ${screenMs} ms`}, stage ${stage()}, closed${typeof by === 'string' ? ` by ${by}` : ''} after ${Math.max(0, now() - t0)} ms`);
      else if (stranger) strangers[stranger]++;
      open--;
      if (counted) counted.open--;
      clearTimeout(idle);
      clearTimeout(proxyTimer);
      clearTimeout(helloTimer);
      sock.destroy();
      if (ws) { try { ws.readyState === WebSocket.CONNECTING ? ws.terminate() : ws.close(1000); } catch { /* closed */ } }
    };
    // The last stage the connection reached: reserved (the arming used), relay (a manager of the game), reset, first_screen_sent.
    const stage = () => (st.upgrade === 'ok' ? screen.stage : 'reserved');
    const touch = () => { clearTimeout(idle); idle = setTimeout(() => end('idle'), idleMs); };
    const proxyTimer = proxyProto ? setTimeout(() => { stranger = 'badProxy'; end(); }, proxyMs) : null;
    touch();
    sock.on('close', () => end('the game'));

    function start(a, rest) {
      clearTimeout(proxyTimer);
      address = ipv4Of(a);
      // An address with no arming leaves no record (C192): it is closed before anything is counted for it.
      if (!address || !arms.has(address)) { stranger = 'noArming'; return end(); }
      stranger = 'limits';
      const c = countOf(address);
      if (!c) return end();
      const t = now();
      if (t - c.minute >= 60000) c.minute = t, c.conns = 0;
      c.conns++;
      if (c.conns > connRate || c.open >= CONNS_PER_ADDRESS) return end();
      c.open++;
      counted = c;
      code = takeArm(address);                        // no arming: closed at once (C128)
      if (!code) { stranger = 'noArming'; return end(); }
      stranger = null, armed = true;
      tArm = now();
      screenTimer = setTimeout(() => {
        if (ended || screenMs !== null) return;
        log(`online pc: first screen not sent within ${firstScreenMs} ms, stage ${stage()} (observed only)`);
      }, firstScreenMs);
      host = hostOf(code);
      first = Buffer.alloc(0);                         // a join block, or the standard game (HELLO_TAG)
      helloTimer = setTimeout(() => { helloTimer = setTimeout(end, proxyMs); if (!first.length) { st.first = 'silent'; openRelay(Buffer.alloc(0)); } }, helloWaitMs);
      if (rest.length) firstBytes(rest);
    }
    // The first bytes: a join block (whole, up to its empty line) or not one.
    function firstBytes(d) {
      first = Buffer.concat([first, d]);
      const tag = Buffer.from(HELLO_TAG, 'latin1'), n = Math.min(first.length, tag.length);
      if (!first.subarray(0, n).equals(tag.subarray(0, n))) { st.first = 'data'; return openRelay(first); }
      const stop = first.indexOf('\n\n', 0, 'latin1');
      if (stop < 0) return first.length > HELLO_MAX ? end() : undefined;
      if (stop + 2 > HELLO_MAX) return end();
      const rest = first.subarray(stop + 2);
      first = null;
      st.first = 'hello';
      sock.write(HELLO_OK, 'latin1');
      openRelay(rest);
    }
    function openRelay(rest, waited = 0) {
      clearTimeout(helloTimer);
      if (ended) return;
      first = null;
      const state = host();
      if (state === 'gone') { st.upgrade = 'host_gone'; return end(); }
      if (state === 'away') {                         // its host is reconnecting: wait a little, the game's bytes held
        if (waited >= HOST_WAIT_MS) { st.upgrade = 'host_away'; return end(); }
        sock.pause();
        helloTimer = setTimeout(() => openRelay(rest, waited + HOST_POLL_MS), HOST_POLL_MS);
        return;
      }
      const tk = ticket(code);
      if (!tk) { st.upgrade = 'no_ticket'; return end(); }
      ws = new WebSocket(`${relayUrl()}/v1/games/${code}/relay?role=manager&ticket=${encodeURIComponent(tk)}`,
        { headers: { 'fly-client-ip': address }, maxPayload: 2 * 1024 * 1024 });
      // A refused upgrade: the relay's error code (online.mjs MESSAGES: host_not_connected, bad_ticket, relay_full, …).
      ws.on('unexpected-response', (req, res) => {
        let body = '';
        res.on('data', (d) => { if (body.length < 512) body += d; });
        res.on('end', () => {
          let e = null;
          try { e = JSON.parse(body)?.error; } catch { /* not the relay's JSON */ }
          st.upgrade = typeof e === 'string' && /^[a-z_]{1,32}$/.test(e) ? e : `http_${res.statusCode}`;
          end();
        });
        res.on('error', () => end());
      });
      ws.on('open', () => {
        st.upgrade = 'ok';
        if (ended) return;
        for (const p of pending) ws.send(p);
        pending = [], pendingBytes = 0;
        log('online pc: a game joined');
      });
      ws.on('message', (data, binary) => {
        if (!binary || ended) return;                 // away, back, reload: the game has no screen for them
        touch();
        if (sock.writableLength > TO_GAME_QUEUE) return end();
        sock.write(data);
        if (screen.push(data)) { screenMs = Math.max(0, now() - tArm); clearTimeout(screenTimer); }
      });
      ws.on('close', () => end('the relay'));
      ws.on('error', () => end());
      if (rest.length) fromGame(rest);
      if (!ended && sock.isPaused()) sock.resume();
    }
    function fromGame(chunk) {
      let packets;
      try { packets = reader.push(chunk); } catch { return end(); }   // a malformed length: dropped
      for (const p of packets) {
        if (ws.readyState === WebSocket.OPEN) ws.send(p);
        else if ((pendingBytes += p.length) > PENDING_BYTES) return end();
        else pending.push(p);
      }
      if (reader.buf.length > PENDING_BYTES + MAX_PACKET) end();
    }
    sock.on('data', (d) => {
      if (ended) return;
      touch();
      if (ws) return fromGame(d);
      if (first) return firstBytes(d);
      if (code) return;                               // between the arming's use and the relay: not reached
      head = Buffer.concat([head, d]);
      const p = parseProxyV1(head);
      if (p.error) { stranger = 'badProxy'; return end(); }
      st.proxy = 'ok';
      if (!p.wait) start(p.address, p.rest);
    });
    if (!proxyProto) start(sock.remoteAddress, Buffer.alloc(0));
  });
  server.maxConnections = maxConns + 10;
  const timer = setInterval(prune, 30000);
  timer.unref();
  const stageTimer = setInterval(flushStageCounts, 60000);
  stageTimer.unref();

  return {
    server, mayArm, armFailed, arm, forgetGame, armSeconds,
    close() { clearInterval(timer); clearInterval(stageTimer); server.close(); },
    flushStageCounts,
    // Test hooks: counts only, no address.
    counts: () => ({ arms: arms.size, addresses: counts.size, open }),
  };
}
