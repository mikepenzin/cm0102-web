// video-site.mjs (the films' local mirror of the live site): its cache of the live site's files. A page file that is not
// versioned (index.html) is kept per release of the live site, and when the release is unknown (no /version.json) it is
// not kept across runs: a stale index.html met new scripts and stopped the films on a black canvas (20 December 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startSite } from './video-site.mjs';

// A stand-in of the live site: `page` is the body of /, `release` the answer of /version.json (null: a 404, as when it fails).
async function stub(state) {
  const server = http.createServer((req, res) => {
    if (req.url === '/version.json') {
      if (state.release === null) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ release: state.release }));
    }
    if (req.url === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(state.page); }
    if (req.url.startsWith('/game.bin?v=')) { res.writeHead(200, { 'content-type': 'application/octet-stream' }); return res.end('game-' + req.url); }
    res.writeHead(404); res.end();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}
const get = async (site, path) => (await fetch(site.base + path)).text();

async function run(upstream, cacheDir, path) {
  const site = await startSite({ upstream, cacheDir });
  try { return await get(site, path); } finally { site.relay.server.close(); site.close?.(); }
}

test('the page of a release is kept for that release only; a new release is fetched again', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vs-cache-'));
  const state = { release: 'r1', page: 'page one' }, up = await stub(state);
  try {
    assert.equal(await run(up.url, dir, '/'), 'page one');
    state.page = 'changed under the same release';
    assert.equal(await run(up.url, dir, '/'), 'page one', 'the same release is kept');
    state.release = 'r2';
    assert.equal(await run(up.url, dir, '/'), 'changed under the same release', 'a new release is fetched again');
  } finally { up.server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('with no /version.json nothing unversioned is kept across runs (C209)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vs-cache-'));
  const state = { release: null, page: 'page one' }, up = await stub(state);
  try {
    assert.equal(await run(up.url, dir, '/'), 'page one');
    state.page = 'page two';
    assert.equal(await run(up.url, dir, '/'), 'page two', 'a stale index.html is not served to the next run');
  } finally { up.server.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('a versioned file (with a query) is kept across releases', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vs-cache-'));
  const state = { release: 'r1', page: 'p' }, up = await stub(state);
  try {
    const first = await run(up.url, dir, '/game.bin?v=abc');
    up.server.close();                                      // the upstream is gone: only the cache can answer
    state.release = 'r2';
    const up2 = await stub(state);
    const second = await run(up2.url, dir, '/game.bin?v=abc');
    up2.server.close();
    assert.equal(first, 'game-/game.bin?v=abc');
    assert.equal(second, first);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
