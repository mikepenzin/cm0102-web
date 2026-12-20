// Opt-in check for a disposable browser-hosted game. See pc_join.md.
// No host token, port probe, retries or clicks. Use --arm-only for a real game, or --live to dial once.
import net from 'node:net';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createOnline } from '../../web/online.js';
import { FrameReader, HELLO_OK, PC_PORT } from '../../web/onlinepc.mjs';

const base = 'https://online.cm0102.app';
const arm = 'https://pc.online.cm0102.app';
const site = 'https://cm0102.app';
const hello = 'BOSMAN HELLO 1\nversion=0.8.1\npassword=\ndisplay=classic\n\n';

// For tests, inject the HTTP transport and dialer. The CLI has no arbitrary target option.
export async function checkJoin({ code, password = '', mode = 'standard', armOnly = false, request = fetch,
  dial = (host) => net.connect({ host, port: PC_PORT, family: 4 }), timeout = 20000 }) {
  if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/.test(code ?? '')) throw Error('invalid test game code');
  if (!['standard', 'bosman'].includes(mode)) throw Error('invalid client mode');
  const page = createOnline({ base, site, storage: null, fetch: (url, options) =>
    request(url, { ...options, headers: { ...options.headers, Origin: site },
      signal: AbortSignal.timeout(10000), redirect: 'error' }) });
  try {
    const info = await page.pcInfo();
    if (info?.arm?.replace(/\/+$/, '') !== arm || !net.isIPv4(info.address)) throw Error('invalid PC relay metadata');
    if (!(await page.pcGame(code))?.pcAddress) throw Error('test game missing or PC joins off');
    const a = await page.armPc(info, code, password);
    if (!a.ok) {
      const reason = ['wrong_password', 'unknown_game', 'pc_ipv6', 'pc_busy', 'pc_too_many',
        'host_not_connected', 'plain_not_allowed', 'forbidden', 'network'].includes(a.error) ? a.error : 'refused';
      throw Error('arming failed: ' + reason);
    }
    if (a.address !== info.address) throw Error('relay changed during arming');
    if (armOnly) return { address: a.address };
    const started = performance.now();
    const socket = dial(a.address);
    let stage = 'TCP connect';
    const deadline = setTimeout(() => socket.destroy(Error('timeout')), timeout);
    try {
      const reader = new FrameReader();
      const ok = Buffer.from(HELLO_OK);
      let matched = mode === 'bosman' ? 0 : ok.length;
      let reset = false, frames = 0;
      socket.once('connect', () => {
        stage = mode === 'bosman' ? 'Bosman reply' : 'first screen';
        if (mode === 'bosman') socket.write(hello);
      });
      for await (let data of socket) {
        if (matched < ok.length) {
          const n = Math.min(data.length, ok.length - matched);
          if (!data.subarray(0, n).equals(ok.subarray(matched, matched + n))) throw Error('bad reply');
          matched += n;
          if (matched < ok.length) continue;
          data = data.subarray(n);
          stage = 'first screen';
        }
        // Display::process_command_packet, section 3 of the network reading note.
        for (const packet of reader.push(data)) {
          frames++;
          if (packet[4] === 4) throw Error('host quit');
          if (packet[4] === 0) reset = true;
          if (reset && packet[4] === 3) return { mode, frames, elapsedMs: Math.round(performance.now() - started) };
        }
      }
      throw Error('early close');
    } catch (e) {
      // Avoid printing connection errors, which can contain an address.
      throw Error(stage + (e.message === 'timeout' ? ' timed out' : ' failed'));
    } finally {
      clearTimeout(deadline);
      socket.destroy();
    }
  } finally { page.stop(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const armOnly = process.argv[2] === '--arm-only' && process.argv.length === 3;
  if ((!armOnly && process.argv[2] !== '--live') || !process.env.CM_TEST_GAME) {
    console.error('Requires a disposable CM_TEST_GAME and either --arm-only or --live [standard|bosman]. See tests/online/pc_join.md.');
    process.exitCode = 2;
  } else {
    try {
      const result = await checkJoin({ code: process.env.CM_TEST_GAME.trim().toUpperCase(),
        password: process.env.CM_TEST_PASSWORD, armOnly, mode: process.argv[3] });
      if (armOnly) console.log('Armed for the game at', result.address);
      else console.log('PASS: received reset through draw', result);
    } catch (e) {
      console.error(/^(invalid |test game |arming failed: |relay changed |TCP connect |Bosman reply |first screen )/.test(e.message)
        ? e.message : 'PC join check failed');
      process.exitCode = 1;
    }
  }
}
