// A file packed as the site's game files are (deploy/packs.mjs: quality 11, a window of 16 MB) comes out to the byte in the browser,
// also when it must look back further than the 4 MB window of before. In Chromium; BROWSER=firefox or webkit where Playwright has them
// (CI: vault-browsers.yml); and in the old browsers of oldbrowsers-check.mjs, when their folder is given or in CM_OLD_BROWSERS:
//   NODE_PATH=$(npm root -g) node web/test/packed-check.mjs [folder]
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { packFile } from '../deploy/packs.mjs';

const folder = process.argv[2] ?? process.env.CM_OLD_BROWSERS, own = process.env.PLAYWRIGHT_BROWSERS_PATH;
const browsers = [[createRequire(import.meta.url), 'playwright', process.env.BROWSER || 'chromium', own]];
if (folder) for (const [pack, kind] of [['playwright-1.29.2', 'chromium'], ['playwright-1.36.2', 'firefox']]) browsers.push([createRequire(join(resolve(folder), 'package.json')), pack, kind, join(resolve(folder), 'browsers')]);
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

// 2 MB that do not pack, 8 MB of nothing, then the 2 MB again: only a window of more than 8 MB finds those.
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-packed-')), MB = 1 << 20, head = randomBytes(2 * MB), data = Buffer.concat([head, Buffer.alloc(8 * MB), head]);
writeFileSync(join(tmp, 'a'), data);
await packFile(join(tmp, 'a'), join(tmp, 'a.br'));
const br = readFileSync(join(tmp, 'a.br')), sha = createHash('sha256').update(data).digest('hex');
check('the packed file says a window of 16 MB and looks back 10 MB', (br[0] & 15) === 15 && br.length < 2.2 * MB, `${br.length} bytes`);
const server = createServer((q, r) => {
  if (q.url !== '/a') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><title>packed</title>'); return; }
  r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-encoding': 'br', 'content-length': br.length }); r.end(br);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
try {
  for (const [require, pack, kind, where] of browsers) {
    let b = null, name = kind;
    try {
      if (where) process.env.PLAYWRIGHT_BROWSERS_PATH = where;       // read when the package is loaded
      // The old Firefox's tabs do not start in their sandbox on GitHub's machine (oldbrowsers-check.mjs).
      b = await require(pack)[kind].launch(pack === 'playwright-1.36.2' ? { env: { ...process.env, MOZ_DISABLE_CONTENT_SANDBOX: '1' } } : {});
      name += ` ${b.version()}`;
      const p = await b.newPage();
      await p.goto(`http://127.0.0.1:${server.address().port}/`);
      // As the page takes a large file (loader.js download): into its cache as it comes, and read from there.
      const got = await p.evaluate(async () => {
        const c = await caches.open('packed'), r = await fetch('/a');
        await c.put('/a', r.clone());
        const hex = async (x) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await x.arrayBuffer()))].map((n) => n.toString(16).padStart(2, '0')).join('');
        return [await hex(r), await hex(await c.match('/a'))];
      });
      check(`${name}: the file, from the server and from the page's cache`, got[0] === sha && got[1] === sha);
    } catch (e) { check(`${name}: the file`, false, String(e?.message ?? e)); } finally { await b?.close(); }
  }
} finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
console.log(ok ? 'packed check: all ok' : 'packed check: FAILED');
process.exit(ok ? 0 : 1);
