// The admin page under a realistic load (docs/research/admin-memory.md): web/server.mjs on this machine with a store
// (test/fakes.mjs) that holds made-up people, accounts, memberships, error reports with long logs, a library and
// background sets, and answers each request after LAT ms, as a store over the network does. No real player data.
//
//   NODE_PATH=$(npm root -g) [ENV...] node admin_probe.mjs <out.json>
//
// ENV: REPO=<folder> (another checkout: main for "before")   MODE=load|soak|route (default load)
//   PEOPLE=6000 (statistics records; a third are accounts)  ACCOUNTS=2000  MEMBERS=300  LIBRARY=40  SETS=6 (x 20 pictures)  DRAW=300 (entries)
//   LAT=30 (ms a store request takes)   MIN=30 (soak: minutes)   TABS=overview,people,... (default: all eight)
//   ALL=1 (soak: People with "Show all" pressed, the heaviest state of the page)
//   LIVE=20 (people whose record changes every 15 s, as on a site in use; 0: nothing changes)
//   TICK=60000 (soak: the page's minute as this many real ms; 60000 is real time)
// server: each /api/admin endpoint alone: its time, the store requests it makes, its size.
// load: each tab opened in a new browser: first paint, the tab's content, the last answer of the server, heap, DOM.
// rss: as soak, with nothing attached to the page (the honest reading of a tab left open): the renderer's RssAnon
//       each minute, and the heap and DOM once at the end.
// soak: each tab open for MIN minutes in its own browser: each minute the renderer's memory (/proc), JS heap, DOM
//       nodes, listeners, and the requests it made; a forced collection at the end.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
const E = process.env;
const REPO = resolve(E.REPO ?? new URL('../../..', import.meta.url).pathname);
const imp = (f) => import(`${REPO}/web/${f}`);
const [{ createApp }, { createStats, statsStore }, { createCloud }, { createLibrary }, { createBackgrounds }, { createEarly }, { createS3 }, { levelsFromEnv }, { fakeS3, fakeGoogle }] =
  await Promise.all(['server.mjs', 'stats.mjs', 'cloud.mjs', 'library.mjs', 'backgrounds.mjs', 'early.mjs', 's3.mjs', 'levels.mjs', 'test/fakes.mjs'].map(imp));
const require = createRequire(`${E.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const { createCanvas } = createRequire(`${REPO}/web/`)('@napi-rs/canvas');
const out = process.argv[2] ?? '/dev/null';
const N = (k, d) => Number(E[k] ?? d);
const PEOPLE = N('PEOPLE', 6000), ACCOUNTS = N('ACCOUNTS', 2000), MEMBERS = N('MEMBERS', 300), LIBRARY = N('LIBRARY', 40), SETS = N('SETS', 6);
const LAT = N('LAT', 30), MIN = N('MIN', 30), MODE = E.MODE ?? 'load', TICK = N('TICK', 60000);
const TABS = (E.TABS ?? 'overview,people,members,errors,library,backgrounds,early,draw').split(',');
const TOKEN = 'an-admin-token-of-16-chars-x', DAY = 86400000, now = Date.now();

// ---- The store and what it holds ----
const s3fake = await fakeS3(), google = await fakeGoogle();
const put = (key, v, type = 'application/json') => s3fake.objects.set(key, { body: Buffer.isBuffer(v) ? v : Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)),
  etag: `"${createHash('md5').update(key).digest('hex')}"`, type, meta: {}, modified: new Date().toUTCString() });
{ // the fake's own shape of an object, from one real put
  const probe = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  await probe.put('probe.json', Buffer.from('{}'), { type: 'application/json' });
  const shape = s3fake.objects.get('probe.json') ?? [...s3fake.objects.values()][0];
  const keys = Object.keys(shape);
  for (const k of ['body', 'etag']) if (!keys.includes(k)) throw new Error(`the fake store keeps objects as { ${keys.join(', ')} }: change put() here`);
  s3fake.objects.clear();
}
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const uuid = (i) => `${String(i).padStart(8, '0')}-aaaa-4aaa-8aaa-${String(i * 7).padStart(12, '0')}`;
const BROWSERS = ['Chrome 158 on Windows', 'Chrome 158 on macOS', 'Safari 26 on iOS', 'Firefox 146 on Windows', 'Edge 158 on Windows', 'Chrome 158 on Android'];
const LANGS = ['en-GB', 'en-US', 'de-DE', 'pt-BR', 'es-ES', 'it-IT', 'fr-FR', 'nl-NL', 'sv-SE', 'da-DK', 'nb-NO', 'pl-PL', 'tr-TR'];
const people = {};
const sized = () => ({ n: Math.floor(rnd() * 12), bytes: Math.floor(rnd() * 400e6) });
for (let i = 0; i < PEOPLE; i++) {
  const account = i < ACCOUNTS * 0.8;                                   // the rest of the accounts have no play record
  const id = account ? `g:${100000000000 + i}` : `a:${uuid(i)}`;
  const last = now - Math.floor(rnd() ** 3 * 120 * DAY);
  people[id] = { id, kind: account ? 'account' : 'anon', ...(account ? { email: `player${i}@example.com`, name: `Player ${i} Example`, cloud: rnd() < 0.1 } : {}),
    first: last - Math.floor(rnd() * 200 * DAY), last, lastDay: new Date(last).toISOString().slice(0, 10), seconds: Math.floor(rnd() * 400000), sessions: 1 + Math.floor(rnd() * 300),
    days: 1 + Math.floor(rnd() * 90), reports: rnd() < 0.05 ? 1 + Math.floor(rnd() * 4) : 0, saves: sized(), older: sized(), sets: sized(),
    browser: pick(BROWSERS), engine: 'JSPI 0.8.1 776076c3922a', vault: rnd() < 0.9, lang: pick(LANGS), session: `s${i}`,
    ...(!account && rnd() < 0.2 ? { account: `g:${100000000000 + Math.floor(rnd() * ACCOUNTS * 0.8)}` } : {}) };
}
const days = {};
for (let d = 0; d < 120; d++) days[new Date(now - d * DAY).toISOString().slice(0, 10)] = { active: 200 + Math.floor(rnd() * 300), seconds: Math.floor(rnd() * 3e6), sessions: 900, new: Math.floor(rnd() * 60), reports: Math.floor(rnd() * 12), allowed: 40, declined: 9 };
const MESSAGES = ['RuntimeError: memory access out of bounds', 'The game stopped: it asked for a file that is not there (Data/index.dat)', 'RuntimeError: unreachable', 'Uncaught TypeError: Cannot read properties of null (reading \'getContext\')',
  'The save did not write: QuotaExceededError', 'RangeError: WebAssembly.Memory.grow(): Maximum memory size exceeded', 'Sent from Help', 'The game stopped: abort(Assertion failed: player index in range)'];
const reports = [];
const ids = Object.keys(people);
for (let i = 0; i < 200; i++) {
  const t = now - i * 3 * 3600e3 - Math.floor(rnd() * 3600e3), at = new Date(t).toISOString();
  const key = `reports/${at.slice(0, 10)}/${t}-r${String(i).padStart(5, '0')}.json`, sent = i % 4 === 0;
  const r = { at, id: pick(ids), message: pick(MESSAGES) + (i % 7 === 0 ? ` (${i})` : ''), browser: pick(BROWSERS), engine: 'JSPI 0.8.1 776076c3922a', key,
    ...(sent ? { sent: true, note: 'It stopped when I pressed Continue after the cup match; the same thing twice this evening. '.repeat(2).slice(0, 200) } : {}) };
  reports.push(r);
  // the report's own file: its whole log (2000 lines for one the player sent, 60 for one the page sent)
  put(key, { ...r, where: 'the game, 14 August 2003', token: 't',
    log: Array.from({ length: sent ? 2000 : 60 }, (_, k) => `[${String(k).padStart(5, '0')}] ${(k * 37).toFixed(1)} ms page: engine step ${k}, screen 0x8${(k * 991).toString(16)}, heap ${k % 97} MB, a line as long as the log's lines are in a real report of the game`) });
}
put('stats/stats.json', { version: 1, people, days, today: { day: new Date(now).toISOString().slice(0, 10), ids: ids.slice(0, 300) }, reports });
put('reports/states.json', Object.fromEntries(reports.filter((_, i) => i % 3 === 0).map((r, i) => [r.key, { state: ['fixed', 'nofix', 'notneeded', 'feature'][i % 4], by: 'owner', at: r.at }])));
for (let i = 0; i < ACCOUNTS; i++) {
  const sub = String(100000000000 + i);
  put(`accounts/${sub}.json`, { sub, email: `player${i}@example.com`, name: `Player ${i} Example`, created: new Date(now - Math.floor(rnd() * 300 * DAY)).toISOString(), seen: new Date(now - Math.floor(rnd() * 30 * DAY)).toISOString() });
  if (i % 40 === 0) put(`grants/${sub}.json`, { sub, email: `player${i}@example.com`, by: 'owner', at: new Date(now - 20 * DAY).toISOString(), level: i % 80 ? 'squad' : 'legend' });
}
for (let i = 0; i < MEMBERS; i++) {
  const email = i % 5 === 4 ? `supporter${i}@example.org` : `player${i * 3}@example.com`;   // a fifth pay with another email
  put(`members/${createHash('sha256').update(email).digest('hex')}.json`, { email, on: i % 6 !== 5, until: new Date(now + 20 * DAY).toISOString(), cancelAt: null, id: `m${i}`,
    status: i % 6 !== 5 ? 'active' : 'canceled', level: ['Supporter', 'Squad Player', 'Club Legend'][i % 3], levelId: i % 3, eventAt: now, event: 'membership.updated', at: new Date(now - i * 3600e3).toISOString() });
}
put('members/last.json', { type: 'membership.updated', at: new Date(now - 3600e3).toISOString(), result: 'kept' });
// The library: each database with its title card (a 256x192 PNG with some detail, a few tens of KB as the real ones).
const picture = (w, h, i, type) => {
  const c = createCanvas(w, h), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, w, h); grad.addColorStop(0, `hsl(${(i * 47) % 360} 60% 35%)`); grad.addColorStop(1, `hsl(${(i * 47 + 120) % 360} 60% 20%)`);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 400; k++) { g.fillStyle = `hsla(${(k * 13 + i) % 360} 70% 60% / 0.5)`; g.fillRect((k * 7919 + i * 31) % w, (k * 104729) % h, 2 + (k % 9), 2 + (k % 7)); }
  return c.toBuffer(type, 88);
};
const entries = [];
for (let i = 0; i < LIBRARY; i++) {
  const id = `00000000000${String(i).padStart(5, '0')}`;
  put(`library/${id}.zip`, Buffer.from('PK'), 'application/zip');
  put(`library/${id}.png`, picture(256, 192, i, 'image/png'), 'image/png');
  entries.push({ id, name: `${2001 + (i % 25)}-${String((2 + i) % 100).padStart(2, '0')} squads, update ${i}`, season: 2001 + (i % 25), note: 'Made-up: a database of that season with the summer transfers, by an example author', size: 3e6 + i * 1e5, rawSize: 9e6, card: true,
    added: new Date(now - i * 5 * DAY).toISOString(), ...(i < 3 ? { early: new Date(now + 5 * DAY).toISOString().slice(0, 10) } : {}) });
}
put('library/index.json', { entries });
const sets = [];
for (let s = 0; s < SETS; s++) {
  const set = { id: `00000000000000b${s}`, name: `Example grounds ${s + 1}`, published: s % 2 === 0, added: new Date(now - s * DAY).toISOString(), pictures: [] };
  for (let k = 0; k < 20; k++) {
    const pic = `0000000000${s}c${String(k).padStart(4, '0')}`, thumb = picture(240, 150, s * 20 + k, 'image/jpeg');
    put(`backgrounds/sets/${set.id}/${pic}.thumb.jpg`, thumb, 'image/jpeg');
    put(`backgrounds/sets/${set.id}/${pic}.jpg`, thumb, 'image/jpeg');
    set.pictures.push({ id: pic, w: 2560, h: 1600, size: 900000 + k * 1000 });
  }
  sets.push(set);
}
put('backgrounds/index.json', { sets });
for (let i = 0; i < N('DRAW', 300); i++) {
  const sub = String(100000000000 + i * 5);
  put(`draw/entries/${sub}.json`, { sub, email: `player${i * 5}@example.com`, name: `Player ${i * 5} Example`, shown: `Player ${i * 5} E.`, news: i % 2 === 0, lang: 'en', joined: new Date(now - i * 3600e3).toISOString() });
}

// Each request of the store takes LAT ms from here on, and is counted.
let storeRequests = 0;
{
  const real = s3fake.server.listeners('request');
  s3fake.server.removeAllListeners('request');
  s3fake.server.on('request', (req, res) => { storeRequests++; setTimeout(() => real.forEach((f) => f(req, res)), LAT); });
}
const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
const early = createEarly({ s3, features: [{ key: 'demo-feature', name: 'Demo feature' }] });
const cloud = createCloud({ s3, early, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'v'.repeat(40), google: google.google, price: '$5 a month',
  coffee: { secret: 'probe', url: 'https://buymeacoffee.com/membership', levels: levelsFromEnv({}) }, log: () => {} });
const library = createLibrary({ s3, levelOf: async () => 'free' });
const backgrounds = createBackgrounds({ s3, userOf: () => null, levelOf: async () => 'free', isAdmin: (req) => req.headers.authorization === `Bearer ${TOKEN}` });
const stats = createStats({ store: statsStore(s3), log: () => {} });
const draw = (await imp('draw.mjs')).createDraw({ s3, cloud, mail: null, first: '2026-11', site: 'https://cm0102.app', pace: 0 });
// A stand-in game folder (one file and its list): the probe opens only /admin.
const game = mkdtempSync(join(tmpdir(), 'cm0102-admin-probe-'));
writeFileSync(join(game, 'cm0102.exe'), 'MZ');
writeFileSync(join(game, 'manifest.tsv'), `${createHash('sha256').update('MZ').digest('hex')}\t2\tcm0102.exe\n`);
const server = createApp({ gameDir: game, buildDir: game, manifestPath: join(game, 'manifest.tsv'), cloud, library, backgrounds, early, draw, stats, statsMode: 'optout', adminToken: TOKEN, log: () => {},
  site: { seller: '', price: '$5 a month', coffee: 'https://buymeacoffee.com' } });
// The time each admin request takes on the server, and the store requests it made (one request at a time: load mode).
const served = [];
server.prependListener('request', (req, res) => {
  if (!req.url.startsWith('/api/admin/')) return;
  const t0 = performance.now(), s0 = storeRequests;
  res.on('finish', () => served.push({ path: req.url, ms: Math.round(performance.now() - t0), store: storeRequests - s0, bytes: Number(res.getHeader('content-length') ?? 0) }));
});
// A site in use: every 15 s LIVE people play another minute (their record changes, so each minute's statistics do).
if (N('LIVE', 20)) setInterval(() => {
  const all = Object.values(stats.data.people);
  for (let k = 0; k < N('LIVE', 20); k++) { const p = all[Math.floor(Math.random() * all.length)]; p.last = Date.now(); p.seconds += 60; }
}, 15000).unref();
// MODE=rss: the browser is started by hand with no way to send the token, so here every request is the admin's.
if (MODE === 'rss') server.prependListener('request', (req) => { req.headers.authorization = `Bearer ${TOKEN}`; });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(1));

// ---- The browser ----
const MARK = `--admin-probe=${process.pid}`;
const MB = 1048576, r1 = (x) => Math.round(x * 10) / 10;
const parent = (pid) => { try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /, '').split(' ')[1]); } catch { return 0; } };
function renderers(mark) {
  const res = [];
  for (const pid of readdirSync('/proc').filter((d) => /^\d+$/.test(d))) {
    try {
      const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8');
      if (!/--type=renderer/.test(cmd)) continue;
      let mine = false;
      for (let p = Number(pid), k = 0; p > 1 && k < 6; p = parent(p), k++) if (readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(mark)) { mine = true; break; }
      if (!mine) continue;
      const st = readFileSync(`/proc/${pid}/status`, 'utf8');
      res.push({ pid: Number(pid), RssAnon: r1(Number(/RssAnon:\s+(\d+)/.exec(st)?.[1] ?? 0) / 1024) });
    } catch { /* gone */ }
  }
  return res.sort((a, b) => b.RssAnon - a.RssAnon);
}
const READY = { overview: '#view-overview .chart', people: '#people tr.person', members: '#view-members table tbody tr', errors: '#reports tr.rep', library: '#library table tbody tr',
  backgrounds: '#view-backgrounds .bg-pic', early: '#view-early table', draw: '#view-draw .panel' };
async function open(tab, extra = '') {
  const mark = `${MARK}-${tab}${extra}`;
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info', mark] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { authorization: `Bearer ${TOKEN}` } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`page error (${tab}):`, String(e.message).slice(0, 300)));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable');
  const reqs = { n: 0, bytes: 0, open: new Set(), lastDone: 0, get pending() { return this.open.size; } };
  page.on('request', (r) => { if (r.url().includes('/api/')) { reqs.n++; reqs.open.add(r); } });
  const done = (r, bytes = 0) => { if (!reqs.open.delete(r)) return; reqs.lastDone = performance.now(); reqs.bytes += bytes; };
  page.on('response', async (res) => { const b = await res.body().catch(() => null); done(res.request(), b?.length ?? 0); });   // the body as the page gets it (unpacked)
  page.on('requestfailed', (r) => done(r));
  const measure = async (gc = false) => {
    if (gc) { await cdp.send('HeapProfiler.collectGarbage'); await new Promise((r) => setTimeout(r, 300)); }
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    const rss = renderers(mark)[0]?.RssAnon ?? null;
    return { js: r1(m.JSHeapUsedSize / MB), jsTotal: r1(m.JSHeapTotalSize / MB), nodes: m.Nodes, listeners: m.JSEventListeners, layouts: m.LayoutCount, script: r1(m.ScriptDuration), task: r1(m.TaskDuration), RssAnon: rss };
  };
  return { browser, ctx, page, cdp, reqs, measure };
}

console.log(`seeded: ${s3fake.objects.size} objects; ${BASE}`);
const result = { mode: MODE, repo: REPO, head: null, data: { PEOPLE, ACCOUNTS, MEMBERS, LIBRARY, SETS, DRAW: N('DRAW', 300), reports: 200 }, LAT, version: null };
const save = () => writeFileSync(out, JSON.stringify(result, null, 1));
try {
  if (MODE === 'hold') {                // the server only, for a hand-made experiment against BASE (the token: TOKEN above)
    await new Promise((r) => setTimeout(r, N('HOLD', 600000)));
  } else if (MODE === 'server') {
    // Each endpoint alone, twice (the second within the server's minute of memory): time, store requests, size.
    result.endpoints = [];
    for (const round of [1, 2]) for (const path of (E.PATHS ?? 'stats,members,errors,library,backgrounds,early,draw').split(',')) {
      const t0 = performance.now(), s0 = storeRequests;
      const r = await fetch(`${BASE}/api/admin/${path}`, { headers: { authorization: `Bearer ${TOKEN}` } }), body = await r.text();
      const row = { path, round, status: r.status, ms: Math.round(performance.now() - t0), store: storeRequests - s0, KB: r1(body.length / 1024) };
      if (round === 2) {                                                // as it goes over the wire to a browser, and with the version the page has
        const raw = await new Promise((ok) => http.get(`${BASE}/api/admin/${path}`, { headers: { authorization: `Bearer ${TOKEN}`, 'accept-encoding': 'gzip', ...(r.headers.get('etag') ? { 'if-none-match': r.headers.get('etag') } : {}) } },
          (res) => { let n = 0; res.on('data', (d) => { n += d.length; }).on('end', () => ok({ status: res.statusCode, n })); }));
        const wire = await new Promise((ok) => http.get(`${BASE}/api/admin/${path}`, { headers: { authorization: `Bearer ${TOKEN}`, 'accept-encoding': 'gzip' } },
          (res) => { let n = 0; res.on('data', (d) => { n += d.length; }).on('end', () => ok(n)); }));
        row.wireKB = r1(wire / 1024); row.again = raw.status;
      }
      result.endpoints.push(row);
      console.log(`${path.padEnd(22)} round ${round}  ${row.status}  ${String(row.ms).padStart(6)} ms  ${String(row.store).padStart(6)} store requests  ${row.KB} KB${row.wireKB ? `  (${row.wireKB} KB over the wire; asked again with its version: ${row.again})` : ''}`);
    }
  } else if (MODE === 'load') {
    result.tabs = {};
    for (const tab of TABS) {
      served.length = 0;
      const b = await open(tab);
      result.version = b.browser.version();
      const t0 = performance.now();
      await b.page.goto(`${BASE}/admin#${tab}`, { waitUntil: 'commit' });
      await b.page.waitForSelector(READY[tab], { state: 'visible', timeout: 600000 });
      const content = performance.now() - t0;
      // settled: no request of the page for half a second (every part of the page has its answer)
      while (b.reqs.pending > 0 || performance.now() - b.reqs.lastDone < 500) {
        if (performance.now() - t0 > N('SETTLE', 600000)) throw new Error(`not settled: ${[...b.reqs.open].map((r) => r.url()).join(' ')}`);
        await new Promise((r) => setTimeout(r, 50));
      }
      const settled = b.reqs.lastDone - t0;
      const paint = await b.page.evaluate(() => Object.fromEntries(performance.getEntriesByType('paint').map((e) => [e.name, Math.round(e.startTime)])));
      const longest = await b.page.evaluate(() => new Promise((ok) => { let max = 0, sum = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) { max = Math.max(max, e.duration); sum += e.duration; } }).observe({ type: 'longtask', buffered: true }); setTimeout(() => ok({ max: Math.round(max), sum: Math.round(sum) }), 200); }));
      const before = await b.measure(), after = await b.measure(true);
      result.tabs[tab] = { firstPaint: paint['first-contentful-paint'] ?? paint['first-paint'], contentMs: Math.round(content), settledMs: Math.round(settled), longTasks: longest,
        requests: b.reqs.n, bytes: b.reqs.bytes, heap: before, afterGC: after, served: served.map((s) => ({ ...s })) };
      console.log(`${tab.padEnd(11)} paint ${result.tabs[tab].firstPaint} ms · content ${Math.round(content)} ms · settled ${Math.round(settled)} ms · long tasks ${longest.sum} ms (max ${longest.max}) · js ${before.js} MB (${after.js} after GC) · nodes ${after.nodes} · listeners ${after.listeners} · RssAnon ${after.RssAnon} MB · ${b.reqs.n} requests, ${r1(b.reqs.bytes / MB)} MB`);
      await b.browser.close();
      save();
    }
    console.log('server, per request (last tab):'); for (const s of served) console.log(`  ${s.path.padEnd(28)} ${String(s.ms).padStart(6)} ms  ${String(s.store).padStart(6)} store requests  ${r1(s.bytes / 1024)} KB`);
  } else if (MODE === 'rss') {
    // Each tab in a Chrome of its own, started by hand with the address and nothing attached to the page (a DevTools
    // session keeps each answer's body, some 3 MB a minute here, which the soak mode then counts as the page's).
    // Each minute the renderer's RssAnon; at the end a session is attached for a forced collection, the heap and DOM.
    const chrome = E.CHROME ?? chromium.executablePath();
    const tabs = TABS.map((tab) => {
      const dir = mkdtempSync(join(tmpdir(), 'admin-rss-')), mark = `${MARK}-${tab}-rss`;
      const proc = spawn(chrome, [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-sandbox', '--no-first-run', '--headless=new', '--window-size=1440,900', mark, `${BASE}/admin#${tab}`], { stdio: 'ignore' });
      return { tab, dir, mark, proc, samples: [] };
    });
    result.tabs = Object.fromEntries(tabs.map((t) => [t.tab, t.samples]));
    await new Promise((r) => setTimeout(r, N('WARM', 90000)));          // every part has its first answer (55 s before the fix)
    if (E.ALL) for (const t of tabs.filter((x) => x.tab === 'people')) {   // "Show all" pressed through a session that is then closed
      const b = await chromium.connectOverCDP(`http://127.0.0.1:${readFileSync(join(t.dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]}`);
      await b.contexts()[0].pages()[0].click('#people-more [data-more="all"]');
      await b.close();
      await new Promise((r) => setTimeout(r, 10000));
    }
    for (let min = 0; min <= MIN; min++) {
      if (min) await new Promise((r) => setTimeout(r, 60000));
      for (const t of tabs) t.samples.push({ min, RssAnon: renderers(t.mark)[0]?.RssAnon ?? null });
      console.log(`${String(min).padStart(3)} min  ` + tabs.map((t) => `${t.tab} rss ${t.samples.at(-1).RssAnon}`).join(' | '));
      save();
    }
    for (const t of tabs) {
      try {
        const port = readFileSync(join(t.dir, 'DevToolsActivePort'), 'utf8').split('\n')[0];
        const b = await chromium.connectOverCDP(`http://127.0.0.1:${port}`), page = b.contexts()[0].pages()[0], cdp = await b.contexts()[0].newCDPSession(page);
        await cdp.send('Performance.enable');
        const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
        await cdp.send('HeapProfiler.collectGarbage'); await new Promise((r) => setTimeout(r, 1000));
        const m2 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
        t.samples.push({ min: 'gc', RssAnon: renderers(t.mark)[0]?.RssAnon ?? null, jsBefore: r1(m.JSHeapUsedSize / MB), js: r1(m2.JSHeapUsedSize / MB), nodes: m2.Nodes, listeners: m2.JSEventListeners,
          rows: await page.evaluate(() => document.querySelectorAll('#people tr.person, #reports tr.rep, #member-rows tr, #view-members tbody tr').length), tab: await page.evaluate(() => document.body.dataset.tab) });
      } catch (e) { t.samples.push({ min: 'gc', error: e.message }); }
      t.proc.kill('SIGKILL'); rmSync(t.dir, { recursive: true, force: true });
    }
    console.log('after GC  ' + tabs.map((t) => { const x = t.samples.at(-1); return `${t.tab} rss ${x.RssAnon} js ${x.js} (${x.jsBefore} before) nodes ${x.nodes} lis ${x.listeners}`; }).join(' | '));
  } else if (MODE === 'soak') {
    const tabs = await Promise.all(TABS.map(async (tab) => {
      const b = await open(tab, '-soak');
      if (TICK !== 60000) await b.page.clock.install();
      await b.page.goto(`${BASE}/admin#${tab}`);
      await b.page.waitForSelector(READY[tab], { state: 'visible', timeout: 600000 });
      if (E.ALL && tab === 'people') { await b.page.click('#people-more [data-more="all"]'); }
      return { tab, ...b, samples: [] };
    }));
    result.version = tabs[0].browser.version();
    await new Promise((r) => setTimeout(r, 5000));
    result.tabs = Object.fromEntries(tabs.map((t) => [t.tab, t.samples]));
    for (let min = 0; min <= MIN; min++) {
      if (min) {
        if (TICK === 60000) await new Promise((r) => setTimeout(r, 60000));
        else { await Promise.all(tabs.map((t) => t.page.clock.runFor(60000))); await new Promise((r) => setTimeout(r, TICK)); }
      }
      for (const t of tabs) {
        const m = await t.measure();
        t.samples.push({ min, ...m, requests: t.reqs.n, MB: r1(t.reqs.bytes / MB) });
      }
      console.log(`${String(min).padStart(3)} min  ` + tabs.map((t) => { const s = t.samples.at(-1); return `${t.tab} rss ${s.RssAnon} js ${s.js} nodes ${s.nodes} lis ${s.listeners} req ${s.requests}`; }).join(' | '));
      save();
    }
    for (const t of tabs) { const m = await t.measure(true); t.samples.push({ min: 'gc', ...m }); await t.browser.close(); }
    console.log('after GC  ' + tabs.map((t) => { const s = t.samples.at(-1); return `${t.tab} rss ${s.RssAnon} js ${s.js} nodes ${s.nodes}`; }).join(' | '));
    save();
  }
} finally {
  save();
  server.close(); s3fake.close(); google.close(); rmSync(game, { recursive: true, force: true });
  setTimeout(() => process.exit(0), 500).unref();
}
