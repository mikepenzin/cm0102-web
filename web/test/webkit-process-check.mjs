// Which process a page lands in, in WebKit (docs/web-port/ios-reload-memory.md, section 8): a tab that window.open
// makes, a reload, and the hop (to another site that redirects straight back, as the server's /hop).
//
//   PLAYWRIGHT_BROWSERS_PATH=<folder with webkit> NODE_PATH=$(npm root -g) node web/test/webkit-process-check.mjs
//
// WebKit counts the bytes of every WebAssembly memory of a process (JSC_logWasmMemory=1 prints the count). The first
// page holds 100 MB; the page that is landed on makes 10 MB: a count of 10 MB is a process of its own, 110 MB or more
// is the first page's process. 127.0.0.1 is the site, localhost its other address. It passes when window.open stays
// in the old process (so Open in a new tab alone does not help) and the hop, in the same tab and in a new one, gets a
// process of its own. Needs Playwright with WebKit; in no CI.
import { createRequire } from 'node:module';
import http from 'node:http';

process.env.DEBUG = 'pw:browser';
const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { webkit } = require('playwright');
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const counts = [];
const errWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, ...rest) => {
  const text = String(chunk);
  if (!/pw:browser/.test(text)) return errWrite(chunk, ...rest);
  for (const line of text.split('\n')) { const m = /Allocated physical: \d+,.*bytes = (\d+)\//.exec(line); if (m) counts.push(Number(m[1])); }
  return true;
};
let port = 0;
const server = http.createServer((req, res) => {
  if (req.url.startsWith('/hop')) { res.writeHead(302, { Location: `http://127.0.0.1:${port}/landed`, 'Cache-Control': 'no-store' }); res.end(); return; }
  if (req.url.startsWith('/by-script')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end(`<script>location.replace('http://127.0.0.1:${port}/landed')</script>`); return; }
  res.writeHead(200, { 'Content-Type': 'text/html' });
  res.end('a page');
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
port = server.address().port;
const SITE = `http://127.0.0.1:${port}`, OTHER = `http://localhost:${port}`;
const opened = (ctx, p, url, features) => Promise.all([ctx.waitForEvent('page'), p.evaluate(([u, f]) => { window.open(u, '_blank', f); }, [url, features])]).then(([t]) => t);
const WAYS = [
  ['a tab from window.open with noopener, the same address', 'old', (p, ctx) => opened(ctx, p, `${SITE}/landed`, 'noopener')],
  ['a tab from window.open with its opener, the same address', 'old', (p, ctx) => opened(ctx, p, `${SITE}/landed`, '')],
  ['the same tab, to a page of the other site that goes back by script', null, async (p) => { await Promise.all([p.waitForURL('**/landed'), p.evaluate((u) => { location.replace(u); }, `${OTHER}/by-script`)]); return p; }],
  ['the hop in the same tab (the other site redirects straight back)', 'own', async (p) => { await Promise.all([p.waitForURL('**/landed'), p.evaluate((u) => { location.replace(u); }, `${OTHER}/hop`)]); return p; }],
  ['the hop in a tab from window.open with noopener', 'own', async (p, ctx) => { const t = await opened(ctx, p, `${OTHER}/hop`, 'noopener'); await t.waitForURL('**/landed'); return t; }],
  ['a tab opened by hand (no window.open)', 'own', async (p, ctx) => { const t = await ctx.newPage(); await t.goto(`${SITE}/landed`); return t; }],
];
for (const [name, want, go] of WAYS) {
  const browser = await webkit.launch({ env: { ...process.env, JSC_logWasmMemory: '1' } });
  try {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(SITE);
    await p.evaluate(() => { window.held = new WebAssembly.Memory({ initial: 1600 }); });      // 100 MB, kept
    const landed = await go(p, ctx);
    await landed.waitForLoadState();
    const mark = counts.length;
    await landed.evaluate(() => { window.held = new WebAssembly.Memory({ initial: 160 }); });   // 10 MB
    await landed.waitForTimeout(300);
    const mb = Math.round((counts.slice(mark).pop() ?? 0) / 1048576), got = mb <= 10 ? 'own' : 'old';
    const told = `${mb} MB counted: ${got === 'own' ? 'a process of its own' : 'the first page\'s process'}`;
    if (want) check(name, got === want, told); else console.log(`…    ${name}: ${told}`);
  } finally { await browser.close(); }
}
server.close();
console.log(ok ? 'webkit-process check: all ok' : 'webkit-process check: FAILED');
process.exit(ok ? 0 : 1);
