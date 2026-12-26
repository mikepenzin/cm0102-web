// put.mjs <chrome>: which sizes the cache keeps, in which way
import http from 'node:http'; import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { createRequire } from 'node:module'; import { mkdtempSync, rmSync } from 'node:fs';
const { chromium } = createRequire(`${process.env.NODE_PATH}/`)('playwright'); const chunk = Buffer.alloc(1 << 20, 7);
const s = http.createServer(async (q, a) => { const m = /^\/f(\d+)/.exec(q.url); if (!m) { a.writeHead(200, { 'content-type': 'text/html' }); a.end('<p>x'); return; } const n = Number(m[1]); a.writeHead(200, { 'content-length': n << 20, 'cache-control': process.env.CC ?? 'public, max-age=31536000, immutable' }); for (let i = 0; i < n; i++) if (!a.write(chunk)) await new Promise((r) => { a.once('drain', r); a.once('close', r); }); a.end(); });
await new Promise((r) => s.listen(18790, r)); const dir = mkdtempSync(join(tmpdir(), 'put_'));
const ctx = await chromium.launchPersistentContext(dir, { executablePath: process.argv[2] || undefined, args: ['--headless=new'] }), p = await ctx.newPage(); await p.goto('http://127.0.0.1:18790/');
console.log(ctx.browser()?.version() ?? await p.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)[0]));
for (const n of [100, 150, 195, 250]) for (const how of ['put', 'clone']) console.log(n, how, await p.evaluate(async ([n, how]) => { const c = await caches.open('x'); try { const r = await fetch(`/f${n}?${how}`);
  if (how === 'put') await c.put(`/k${n}`, r); else { const w = c.put(`/c${n}`, r.clone()); w.catch(() => {}); const g = r.body.getReader(); for (;;) { if ((await g.read()).done) break; } await w; } const b = await (await c.match(`/${how === 'put' ? 'k' : 'c'}${n}`)).blob(); return `kept ${b.size >> 20}`; } catch (e) { return `${e.name}: ${e.message}`; } }, [n, how]).catch((e) => e.message.split('\n')[0]));
await ctx.close(); s.close(); rmSync(dir, { recursive: true, force: true });process.exit(0)
