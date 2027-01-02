// Game files from the public address (publicfiles.js, loader.js download; CM_PUBLIC_FILES) on the page itself, in a real browser: the real
// server and page with the stand-in engine, small game files, and a stand-in for the bucket over https that can fail in every way.
//   off: no request for the bucket, every file once from our server; on: the sounds from the bucket, once each, kept under the same keys
//   with the right bytes; the next visit, the setting off again, and no connection ask for nothing; each fault of the bucket: our server,
//   the same game, no word of it on the page; a file the browser has; an old page while a release goes out; two tabs.
// Run: NODE_PATH=$(npm root -g) node web/test/publicfiles-check.mjs     (BROWSER=firefox or webkit)
// CM_WEB=<another checkout's web/server.mjs>: the "off" case alone, with that page and server, to compare the requests it prints.
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { brotliCompressSync } from 'node:zlib';

const playwright = createRequire(import.meta.url)('playwright');
const { createApp } = await import(process.env.CM_WEB ? pathToFileURL(process.env.CM_WEB) : '../server.mjs');
const WHICH = process.env.BROWSER || 'chromium', HERE = dirname(fileURLToPath(import.meta.url)), ONLY_OFF = Boolean(process.env.CM_WEB);
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${JSON.stringify(more).slice(0, 900)}`}`); };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const tmp = mkdtempSync(join(tmpdir(), 'cm0102-public-'));
const builds = ['build-web', 'build-asyncify'].map((n) => join(tmp, n));
for (const [i, b] of builds.entries()) {
  mkdirSync(join(b, 'seasons'), { recursive: true });
  for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(b, 'seasons', `${t}.tsv`), 'x\n');
  copyFileSync(join(HERE, 'fake-emscripten.js'), join(b, 'cm0102_recomp.js'));
  writeFileSync(join(b, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
  writeFileSync(join(b, 'CMakeCache.txt'), `CM0102_WEB_SUSPEND:STRING=${i ? 'asyncify' : 'jspi'}\n`);
}
// Some that pack and some that do not, under and over the size that stays in the cache (loader.js LAZY_MIN).
const noise = (n) => Buffer.from(randomBytes(n)), plain = (n, c) => Buffer.alloc(n, `${c} packs well `);
const GAME = { 'cm0102.exe': Buffer.from('MZ the game'), 'Data/staff.dat': noise(150000), 'Data/small.dat': noise(900), 'Data/big.dat': noise(1500000),
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`Sounds/S${i}.wav`, i % 3 ? noise(20000 * (i + 1)) : plain(30000 * (i + 1), i)])) };
const SOUNDS = Object.keys(GAME).filter((f) => f.endsWith('.wav')), ALL = Object.keys(GAME).length + 4;

execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=127.0.0.1', '-keyout', join(tmp, 'key'), '-out', join(tmp, 'cert')], { stdio: 'pipe' });
const TLS = { key: readFileSync(join(tmp, 'key')), cert: readFileSync(join(tmp, 'cert')) };
// The bucket: fault says how it fails; asked: the names it was asked for.
async function bucketOf(fault = null, { only = null } = {}) {
  const objects = new Map(Object.values(GAME).map((b) => [sha(b), b])), asked = [], odd = [];
  const server = https.createServer(TLS, (q, a) => {
    const name = q.url.slice(1), b = objects.get(name);
    if (!q.late) asked.push(name);
    if (q.method !== 'GET' || q.headers.cookie || q.headers.referer) odd.push([q.method, q.headers.cookie, q.headers.referer]);
    const how = !only || only.includes(name) ? fault : null;
    if (how === 'silent') return;
    if (how === 'late' && !q.late) { q.late = true; setTimeout(() => server.emit('request', q, a), 2500); return; }
    if (how === 'gone' || !b) { a.writeHead(404, { 'Access-Control-Allow-Origin': '*' }).end('no'); return; }
    const br = brotliCompressSync(b), packed = br.length < b.length * 0.9, body = how === 'wrong' ? Buffer.alloc(b.length, 1) : packed ? br : b;
    a.writeHead(200, { ...(how === 'cors' ? {} : { 'Access-Control-Allow-Origin': '*' }), 'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable',
      ...(packed && how !== 'wrong' ? { 'Content-Encoding': 'br' } : {}), ...(how === 'trickle' ? {} : { 'Content-Length': body.length }) });
    if (how === 'cut') { a.write(body.subarray(0, body.length / 2)); setTimeout(() => a.destroy(), 50); return; }
    if (how === 'trickle') { let i = 0; const t = setInterval(() => a.write(body.subarray(i, ++i)), 200); a.on('close', () => clearInterval(t)); return; }
    a.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { base: `https://127.0.0.1:${server.address().port}`, objects, asked, odd, close: () => { server.closeAllConnections(); return new Promise((r) => server.close(r)); } };
}
// The site: opts may change while it runs (publicFiles); sent: the game files it was asked for.
async function siteOf(name, { publicFiles = null, asyncifyReads = 'all', jspi = true, deaf = false } = {}) {
  const dir = join(tmp, name), opts = { yearInvite: false, gameDir: dir, buildDir: builds[jspi ? 0 : 1], asyncifyDir: builds[1], manifestPath: join(tmp, `${name}.tsv`), asyncifyReads, publicFiles, log: () => {} };
  const put = (files) => {
    for (const [f, b] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), b); }
    writeFileSync(opts.manifestPath, Object.entries({ ...GAME, ...files }).map(([f, b]) => `${sha(b)}\t${b.length}\t${f}\n`).join(''));
  };
  put(GAME);
  const site = { sent: [], put };
  const listen = async (port) => {
    const app = site.server = createApp(opts);
    if (deaf) site.server = http.createServer((q, a) => { if (!q.url.startsWith('/game/none')) app.emit('request', q, a); });      // the probe of publicfiles.js looks() is never answered
    site.server.prependListener('request', (q) => { const u = new URL(q.url, 'http://x'); if (u.pathname.startsWith('/game/') && u.pathname !== '/game/none') site.sent.push([decodeURIComponent(u.pathname.slice(6)), q.headers['cache-control'] ?? '', q.headers.pragma ?? '']); });
    await new Promise((r) => site.server.listen(port, '127.0.0.1', r));
    site.port = site.server.address().port; site.base = `http://127.0.0.1:${site.port}`;
  };
  await listen(0);
  site.close = () => { site.server.closeAllConnections(); return new Promise((r) => site.server.close(r)); };
  site.set = async (publicFilesNow) => { await site.close(); opts.publicFiles = publicFilesNow; await listen(site.port); };
  return site;
}
const pubOf = (b, kinds = ['wav']) => ({ base: b.base, kinds, share: 100 });
const browser = await playwright[WHICH].launch();
// asks: this browser sends only-if-cached requests to the server, as Playwright's WebKit on Linux does by itself (publicfiles.js looks()).
const contextOf = async ({ asks = false } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, ignoreHTTPSErrors: true });
  await ctx.addInitScript(() => { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v); });
  if (asks) await ctx.addInitScript(() => { const real = window.fetch; window.fetch = (u, o) => real(u, o?.cache === 'only-if-cached' ? { ...o, cache: 'no-store' } : o); });
  // A failed request that the page forgot to catch: told by the page itself, as Playwright's page errors in WebKit are not only that (errorsOf).
  await ctx.addInitScript(() => { window.__uncaught = []; addEventListener('unhandledrejection', (e) => window.__uncaught.push(`not caught: ${e.reason?.message ?? e.reason}`)); });
  return ctx;
};
// Playwright gives WebKit's own console line about a refused request ("Fetch API cannot load https://... due to access control checks.") as a page error.
const errorsOf = (p, errors) => p.on('pageerror', (e) => { if (!(WHICH === 'webkit' && /^\/127\.0\.0\.1:\d+\/[0-9a-f]{64} due to access control checks\.$/.test(e.message))) errors.push(e.message); });
const ready = (p) => p.waitForFunction(() => window.__fake || document.getElementById('go') || document.querySelector('#overlay .error, #overlay.error'), null, { timeout: 30000 });
const play = async (p) => { if (await p.locator('#go').count()) await p.click('#go'); await p.waitForFunction(() => window.__fake, null, { timeout: 40000 }); };
// One visit to the game's start: what the page said, what it keeps (path -> sha256) and what the engine was given.
async function visit(ctx, site, { before = null, keep = false } = {}) {
  const p = await ctx.newPage(), errors = [], from = Date.now(); let t0 = from;
  errorsOf(p, errors);
  await p.goto(`${site.base}/`, { waitUntil: 'commit' });
  await ready(p);
  if (before) await before(p);
  t0 = Date.now();
  await play(p);
  const ms = Date.now() - t0;
  const seen = await p.evaluate(async () => {
    const h = async (b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const c = await caches.open('cm0102-game-files'), kept = {}, keys = [];
    for (const k of await c.keys()) { const u = new URL(k.url); keys.push(u.pathname + u.search); kept[decodeURIComponent(u.pathname.slice(6))] = await h(await (await c.match(k)).arrayBuffer()); }
    return { kept, keys, uncaught: window.__uncaught, log: document.getElementById('log')?.textContent ?? '', words: document.querySelector('#overlay')?.textContent ?? '', toasts: [...document.querySelectorAll('.toast')].map((x) => x.textContent) };
  });
  if (!keep) await p.close();
  return { ...seen, errors: [...errors, ...seen.uncaught], ms, page: p };
}
const count = (l) => l.reduce((m, x) => ({ ...m, [x]: (m[x] ?? 0) + 1 }), {});
const once = (l, want) => JSON.stringify(Object.entries(count(l)).sort()) === JSON.stringify(want.map((f) => [f, 1]).sort());
const names = (site) => site.sent.map(([f]) => f), NOT_SOUNDS = [...Object.keys(GAME).filter((f) => !SOUNDS.includes(f)), ...['rules', 'names', 'clubs', 'club_records'].map((t) => `Seasons/${t}.tsv`)];
const right = (v) => Object.keys(v.kept).length === ALL && Object.entries(GAME).every(([f, b]) => v.kept[f] === sha(b)) && !v.errors.length;
const quiet = (v) => !/public address/.test(v.words + v.toasts.join(' '));
const line = (v) => /page: the public address: .*/.exec(v.log)?.[0] ?? '';

const cases = {
  async off() {
    const site = await siteOf('off'), ctx = await contextOf();
    const v = await visit(ctx, site);
    check('the setting off: every file once from our server', once(names(site), [...SOUNDS, ...NOT_SOUNDS]) && right(v), { sent: names(site), errors: v.errors });
    if (!ONLY_OFF) check('the setting off: the log says nothing of an address', !line(v), line(v));
    console.log(`     the requests, with how they ask the cache: ${sha(JSON.stringify(site.sent.map(([f, ...h]) => [f, ...h]).sort())).slice(0, 16)}, the keys: ${sha(JSON.stringify(v.keys.map((k) => k.replace(/(Seasons.*)\?v=.*/, '$1')).map((k) => k.replace(/\?v=.*/, '?v')).sort())).slice(0, 16)}`);
    await ctx.close(); await site.close();
  },
  async on() {
    const b = await bucketOf(), site = await siteOf('on', { publicFiles: pubOf(b) }), ctx = await contextOf();
    const v = await visit(ctx, site), at = b.asked.length;
    check('on, the first visit: the sounds once each from the bucket, the others once from our server', once(b.asked, SOUNDS.map((f) => sha(GAME[f]))) && once(names(site), NOT_SOUNDS), { bucket: b.asked.length, sent: names(site) });
    check('... kept whole, under the keys of always', right(v) && v.keys.every((k) => /^\/game\/.+\?v=[\w-]+$/.test(k)) && SOUNDS.every((f) => v.keys.includes(`/game/${f}?v=${sha(GAME[f]).slice(0, 16)}`)), { keys: v.keys, errors: v.errors });
    check('... with no cookie and no referrer', !b.odd.length, b.odd);
    check('... and the log has the totals', /12 files from there, 0 from our server/.test(line(v)) && quiet(v), line(v));
    site.sent.length = 0;
    const two = await visit(ctx, site, { keep: true });
    check('the second visit asks nobody for a game file', !site.sent.length && b.asked.length === at && right(two), { sent: names(site), bucket: b.asked.length - at });
    // The page's own copy, for a start with no connection: 15 s after the engine's start (loader.js COPY_AFTER_MS).
    for (let i = 0; i < 90 && !await two.page.evaluate(async () => Boolean(await (await caches.open('cm0102-shell')).match('/__copy/current'))); i++) await two.page.waitForTimeout(500);
    await two.page.close();
    await site.set(null);
    const back = await visit(ctx, site);
    check('the setting off again: nothing is asked for, nothing to do in the browser', !site.sent.length && b.asked.length === at && right(back), names(site));
    await site.close(); await b.close();
    // As in onecopy-check.cjs: only Chromium is checked with the server gone.
    const gone = await visit(ctx, site).catch((e) => ({ kept: {}, errors: [e.message.slice(0, 200)] }));
    if (WHICH === 'chromium') check('no connection: the game starts from the browser', right(gone), gone.errors); else console.log(`     no connection (not checked in ${WHICH}): ${right(gone)}`);
    await ctx.close();
  },
  // Every file in memory (the Asyncify engine elsewhere): the other way through download().
  async memory() {
    const b = await bucketOf(), site = await siteOf('memory', { publicFiles: pubOf(b), asyncifyReads: 'memory', jspi: false }), ctx = await contextOf();
    const v = await visit(ctx, site);
    check('an engine with every file in memory: the same', once(b.asked, SOUNDS.map((f) => sha(GAME[f]))) && once(names(site), NOT_SOUNDS) && right(v), { sent: names(site), errors: v.errors });
    await ctx.close(); await site.close(); await b.close();
  },
  ...Object.fromEntries([['blocked', 'not reached', 5000], ['cors', 'not reached', 5000], ['gone', 'HTTP 404', 5000], ['wrong', 'wrong bytes', 5000], ['cut', 'not reached|wrong size', 5000], ['silent', 'slow', 14000], ['trickle', 'slow', 14000]].map(([fault, why, ms]) => [fault, async () => {
    const b = await bucketOf(fault), site = await siteOf(fault, { publicFiles: pubOf(b) }), ctx = await contextOf();
    if (fault === 'blocked') await b.close();
    const v = await visit(ctx, site);
    check(`the bucket ${fault}: the same game, every sound once from our server, and no word of it on the page`, once(names(site), [...SOUNDS, ...NOT_SOUNDS]) && right(v) && quiet(v), { sent: names(site), errors: v.errors, log: line(v) });
    check(`... why is in the log, and the start took ${v.ms} ms`, new RegExp(why).test(line(v)) && v.ms < ms, line(v));
    site.sent.length = 0;
    await visit(ctx, site);
    check('... and the next visit asks for nothing', !site.sent.length, names(site));
    await ctx.close(); await site.close(); if (fault !== 'blocked') await b.close();
  }])),
  // Review C659: every file comes, each 2.5 s later than ours would. In WebKit on Linux our server's speed is known only from the answers to
  // the looks (onecopy.js fromHere), which are downloads there.
  ...Object.fromEntries([false, true].map((asks) => [asks ? 'late, every look asked of the server' : 'late', async () => {
    const b = await bucketOf('late'), site = await siteOf(asks ? 'late2' : 'late', { publicFiles: pubOf(b) }), ctx = await contextOf({ asks });
    const v = await visit(ctx, site), n = b.asked.length;
    check(`a bucket slow to answer${asks ? ', in a browser that asks the server for every look,' : ''} is left alone after the first files (${n}), and no sound comes twice; the start took ${v.ms} ms`, n < SOUNDS.length && once([...names(site), ...b.asked.map((s) => SOUNDS.find((f) => sha(GAME[f]) === s))], [...SOUNDS, ...NOT_SOUNDS]) && right(v) && quiet(v) && /left alone/.test(line(v)), { bucket: n, sent: names(site), errors: v.errors, log: line(v) });
    await ctx.close(); await site.close(); await b.close();
  }])),
  // Review C665: WebKit on Linux asks our server for the probe, and that never answers: every file from our server, after one short wait.
  ...Object.fromEntries([false, true].map((asks) => [asks ? 'probe, every look asked of the server' : 'probe', async () => {
    const b = await bucketOf(), site = await siteOf(asks ? 'probe2' : 'probe', { publicFiles: pubOf(b), deaf: true }), ctx = await contextOf({ asks });
    const v = await visit(ctx, site), web = asks || WHICH === 'webkit';
    check(`a probe that is never answered${asks ? ', in a browser that sends it' : ''}: the game starts (${v.ms} ms), each file once`, once(names(site), web ? [...SOUNDS, ...NOT_SOUNDS] : NOT_SOUNDS) && b.asked.length === (web ? 0 : SOUNDS.length) && right(v) && v.ms < 9000, { bucket: b.asked.length, sent: names(site), errors: v.errors, log: line(v) });
    await ctx.close(); await site.close(); await b.close();
  }])),
  async one() {
    const b = await bucketOf('wrong', { only: [sha(GAME['Sounds/S4.wav'])] }), site = await siteOf('one', { publicFiles: pubOf(b) }), ctx = await contextOf();
    const v = await visit(ctx, site);
    check('one wrong file in the bucket: that one from our server, the others from there', once(names(site), [...NOT_SOUNDS, 'Sounds/S4.wav']) && right(v) && /11 files from there, 1 from our server/.test(line(v)), { sent: names(site), log: line(v) });
    await ctx.close(); await site.close(); await b.close();
  },
  // A player who has the files: some in the page's cache; one only in the browser's HTTP cache (a player of before 27 December 2026).
  async has() {
    const b = await bucketOf(), site = await siteOf('has'), ctx = await contextOf();
    const v = await visit(ctx, site, { keep: true });
    await v.page.evaluate(async () => {
      const c = await caches.open('cm0102-game-files'), at = (n) => c.keys().then((l) => l.find((k) => k.url.includes(n)).url);
      const a = await at('S5.wav'); await (await fetch(a)).arrayBuffer(); await c.delete(a);
      await c.delete(await at('S7.wav'));
    });
    await v.page.close();
    await site.set(pubOf(b)); site.sent.length = 0;
    const two = await visit(ctx, site), theirs = b.asked.map((s) => SOUNDS.find((f) => sha(GAME[f]) === s));
    if (WHICH === 'webkit') console.log(`     a file only in the HTTP cache, in WebKit (not checked): the bucket was asked for ${theirs}`);
    else check('a player who has the files: only the one that is nowhere comes, also not the one in the HTTP cache', !site.sent.length && once(theirs, ['Sounds/S7.wav']) && right(two), { sent: names(site), theirs });
    await ctx.close(); await site.close(); await b.close();
  },
  // The page has its list; then a release brings other sounds. The bucket still has the old ones.
  async release() {
    const b = await bucketOf(), site = await siteOf('release', { publicFiles: pubOf(b) }), ctx = await contextOf();
    const v = await visit(ctx, site, { before: () => site.put({ 'Sounds/S1.wav': noise(GAME['Sounds/S1.wav'].length) }) });
    check('an old page while a release goes out: its own version of the sound, from the bucket', right(v) && !names(site).includes('Sounds/S1.wav'), { sent: names(site), errors: v.errors });
    await ctx.close(); await site.close(); await b.close();
  },
  async tabs() {
    const b = await bucketOf(), site = await siteOf('tabs', { publicFiles: pubOf(b) }), ctx = await contextOf();
    const pages = [await ctx.newPage(), await ctx.newPage()], errors = [];
    for (const p of pages) { errorsOf(p, errors); await p.goto(`${site.base}/`, { waitUntil: 'commit' }); }
    await Promise.all(pages.map(async (p) => { await p.waitForSelector('#go', { timeout: 20000 }).catch(() => {}); if (await p.locator('#go').count()) await p.click('#go', { timeout: 3000 }).catch(() => {}); }));
    await Promise.any(pages.map((p) => p.waitForFunction(() => window.__fake, null, { timeout: 30000 })));
    for (const p of pages) await p.close();
    const asked = b.asked.length; site.sent.length = 0;
    const v = await visit(ctx, site);
    check('two tabs at once: one plays, each sound came at most twice, and then the browser has every file right', right(v) && !errors.length && Object.values(count(b.asked)).every((n) => n <= 2) && !site.sent.length && b.asked.length === asked, { errors: [...errors, ...v.errors], asked: count(b.asked), sent: names(site) });
    await ctx.close(); await site.close(); await b.close();
  },
};
try {
  const left = Object.entries(cases).filter(([n]) => !ONLY_OFF || n === 'off');
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (left.length) { const [n, run] = left.shift(); await run().catch((e) => check(`the case "${n}" ran to its end`, false, e.message.split('\n')[0])); }
  }));
} finally { await browser.close(); rmSync(tmp, { recursive: true, force: true }); }
console.log(failed ? `public files check: ${failed} FAILED` : 'public files check: all ok');
process.exit(failed ? 1 : 0);
