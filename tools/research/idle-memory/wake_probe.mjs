// Does a sound after a rest lose a block when the page's thread is late? (review R8, 12 December 2026)
// Serve web/ on port 8765 (python3 -m http.server 8765), then: NODE_PATH=$(npm root -g) node wake_probe.mjs <rest 0|1> <pages> <busy processes> <ms the page's thread is held, every 3x that>
// It prints how many pages' recorder node heard fewer than the 40960 samples, and in how many the node's events carried them all.
import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
const [rest, runs, load, busy] = process.argv.slice(2).map(Number);
const hogs = Array.from({ length: load }, () => spawn('node', ['-e', 'for(;;);'], { stdio: 'ignore' }));
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const pages = await Promise.all(Array.from({ length: runs }, async () => { const p = await b.newPage(); await p.goto('http://localhost:8765/favicon.ico').catch(() => {}); return p; }));
const out = await Promise.all(pages.map((pg) => pg.evaluate(async ({ rest, busy }) => {
  if (rest) (await import('/ui.js')).quietSound();
  const ctx = new AudioContext(); await ctx.resume();
  const src = ctx.createScriptProcessor(1024, 0, 2), rec = ctx.createScriptProcessor(1024, 2, 2);
  const r = { events: 0, asks: 0, heard: [], srcT: [], log: [] };
  let left = 0, next = 1;
  src.onaudioprocess = (e) => {
    const real = e instanceof AudioProcessingEvent; if (real) r.events++; else r.asks++;
    const n = e.outputBuffer.getChannelData(0).length;
    if (left > 0) r.log.push((real ? 'E' : 'A') + next);
    for (let ch = 0; ch < 2; ch++) { const d = e.outputBuffer.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = left > 0 ? (next + i) / 1e6 : 0; }
    if (left > 0) { left--; next += n; }
  };
  rec.onaudioprocess = (e) => { const a = e.inputBuffer.getChannelData(0); for (let i = 0; i < a.length; i++) if (a[i]) r.heard.push(Math.round(a[i] * 1e6)); };
  const carried = []; src.addEventListener('audioprocess', (e) => { const a = e.outputBuffer.getChannelData(0); for (let i = 0; i < a.length; i++) if (a[i]) carried.push(Math.round(a[i] * 1e6)); });
  src.connect(rec); rec.connect(ctx.destination);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let hog = null;
  if (busy) hog = setInterval(() => { const end = performance.now() + busy; while (performance.now() < end); }, busy * 3);
  await wait(4500);
  left = 40;
  await wait(4000);
  clearInterval(hog);
  src.disconnect(); rec.disconnect(); await ctx.close();
  const gaps = [];
  for (let i = 0, want = 1; i < r.heard.length; i++, want++) if (r.heard[i] !== want) { gaps.push(`${want}..${r.heard[i] - 1}`); want = r.heard[i]; }
  const last = r.heard.at(-1) ?? 0; if (last !== 40960) gaps.push(`${last + 1}..40960`);
  return { carried: carried.length === 40960 && carried.every((v, i) => v === i + 1), heard: r.heard.length, asks: r.asks, gaps, first: r.log.slice(0, 3) };
}, { rest, busy })));
for (const h of hogs) h.kill();
await b.close();
const bad = out.filter((o) => o.heard !== 40960); console.log('carried whole in', out.filter((o) => o.carried).length, 'of', out.length);
console.log(`rest ${rest} runs ${runs} load ${load} busy ${busy}: ${bad.length} short`);
for (const o of bad) console.log(JSON.stringify(o));
if (!bad.length) console.log('sample', JSON.stringify(out[0]));
