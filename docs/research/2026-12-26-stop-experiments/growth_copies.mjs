// What it costs that the game's working files grow inside Emscripten's memory file system while a save is loaded
// (experiment 4 of docs/research/2026-12-26-stop-experiments.md, "the smaller first step"). A stand-in, in Chromium: no
// engine and no save. The page writes "working files" in pieces of 200,000 bytes (the game's zwrite 0x932e10 flushes
// every 0x30d40 bytes, docs/research/2026-12-07-save-size.md; the load's pieces are taken to be alike) in three ways:
//
//   as today   one array a file, grown as MEMFS does (Emscripten, src/lib/libmemfs.js expandFileStorage: twice the room
//              under 1 MB, then 1.125 times, the whole file copied each time)
//   room       the file's whole room at once (possible where the load knows the size: the save's list of members has it)
//   chunks     the file in chunks of 4 MB, never copied (what a file kept in pages would do)
//
// The files: the sizes that the real engine showed for a save of 149 MB (docs/research/2026-12-26-first-minute-memory.md,
// "Opening a save": the players' statistics 73 MB, the matches' 35, the other working files 10, and ten language files
// of 2 MB), or the MB given on the command line. The order matters (the largest last is the worst), and so does the
// speed: this stand-in writes faster than the browser frees the old arrays, so its peak is the worst case.
//
//   NODE_PATH=$(npm root -g) node growth_copies.mjs [MB of each file ...]
//   NODE_PATH=$(npm root -g) node growth_copies.mjs 2 2 2 2 2 2 2 2 2 2 10 35 73
//
// For each way: the seconds, the bytes copied for growth, and the most the tab's process held over its start (VmHWM,
// Linux, as root) against what the files hold at the end. About 15 s.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const sizes = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [73, 35, 10, ...Array(10).fill(2)];
const server = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>growth</title>'); });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
console.log(`files of ${sizes.join(', ')} MB (${sizes.reduce((a, b) => a + b, 0)} MB together), written in pieces of 200,000 bytes`);
for (const way of ['as today', 'room', 'chunks']) {
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info'] });
  try {
    const page = await browser.newPage();
    await page.goto(url);
    const { processInfo } = await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo');
    const pid = processInfo.filter((x) => x.type === 'renderer').map((x) => x.id).at(-1);
    const held = (what) => Number(new RegExp(`${what}:\\s+(\\d+)`).exec(readFileSync(`/proc/${pid}/status`, 'utf8'))[1]) / 1024;
    writeFileSync(`/proc/${pid}/clear_refs`, '5');
    const before = held('VmRSS');
    const out = await page.evaluate(async ({ way, sizes }) => {
      const MB = 1048576, PIECE = 200000, CHUNK = 4 * MB, piece = new Uint8Array(PIECE).fill(7);
      let copied = 0;
      const files = [];
      const t = performance.now();
      for (const mb of sizes) {
        const size = mb * MB, node = { contents: way === 'room' ? new Uint8Array(size) : way === 'chunks' ? [] : new Uint8Array(0), usedBytes: 0 };
        for (let at = 0; at < size; at += PIECE) {
          const n = Math.min(PIECE, size - at), need = at + n;
          if (way === 'chunks') {
            for (let done = 0; done < n;) {
              const i = Math.floor((at + done) / CHUNK), from = (at + done) % CHUNK, take = Math.min(n - done, CHUNK - from);
              (node.contents[i] ??= new Uint8Array(Math.min(CHUNK, size - i * CHUNK))).set(piece.subarray(done, done + take), from);
              done += take;
            }
          } else {
            const have = node.contents.length;
            if (need > have) {                                   // MEMFS.expandFileStorage
              let cap = Math.max(need, (have * (have < 1024 * 1024 ? 2.0 : 1.125)) >>> 0);
              if (have !== 0) cap = Math.max(cap, 256);
              const old = node.contents;
              node.contents = new Uint8Array(cap);
              if (node.usedBytes > 0) { node.contents.set(old.subarray(0, node.usedBytes), 0); copied += node.usedBytes; }
            }
            node.contents.set(piece.subarray(0, n), at);
          }
          node.usedBytes = need;
          if (at % (PIECE * 40) === 0) await new Promise((r) => setTimeout(r));      // the game's turns: the page breathes
        }
        files.push(node);
      }
      window.files = files;
      const room = files.reduce((a, f) => a + (Array.isArray(f.contents) ? f.contents.reduce((x, c) => x + c.length, 0) : f.contents.length), 0);
      return { s: (performance.now() - t) / 1000, copiedMB: copied / MB, roomMB: room / MB, sizeMB: files.reduce((a, f) => a + f.usedBytes, 0) / MB };
    }, { way, sizes });
    const peak = held('VmHWM') - before, now = held('VmRSS') - before;
    console.log(`${way.padEnd(8)}: ${out.s.toFixed(1)} s; copied for growth ${out.copiedMB.toFixed(0)} MB; the files ${out.sizeMB.toFixed(0)} MB in ${out.roomMB.toFixed(0)} MB of room; the tab's peak +${peak.toFixed(0)} MB, at the end +${now.toFixed(0)} MB`);
  } finally { await browser.close(); }
}
server.close();
