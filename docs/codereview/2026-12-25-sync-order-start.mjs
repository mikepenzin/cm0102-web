// The run of review C561 (2026-12-25-full-disk-to-cloud.md): at the start a large save that was never sent cannot get through (fails), or the
// player presses "Start without them" (skip), while another device has played the career on. Put it in web/test/, then:
//   node web/test/2026-12-25-sync-order-start.mjs fails|skip
import { gzipSync, gunzipSync } from 'node:zlib'; import { createHash } from 'node:crypto';
import { createCloudSync } from '../account.js'; import { fakeSaveBytes } from './fakes.mjs'; import { memFS } from './memfs.mjs';
const how = process.argv[2], FS = memFS(), sha = (b) => createHash('sha256').update(b).digest('hex');
const old = fakeSaveBytes(20), elsewhere = fakeSaveBytes(21), played = fakeSaveBytes(22), big = Buffer.concat([fakeSaveBytes(30), Buffer.alloc(3 << 20, 7)]);
const T = Date.now() - 9 * 3600e3;
const write = (n, b, at) => { FS.writeFile(`/user/${n}`, b); FS.utime(`/user/${n}`, at, at); };
write('Big.sav', big, T); write('Career.sav', old, T + 1000e3);                              // Career played here after Big
const cloud = new Map([['Career.sav', { etag: '"E1"', bytes: old, saved: T + 1000e3 }]]); const log = [], sentNames = [];
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
let bigFails = false;
globalThis.fetch = async (url, o = {}) => {
  const u = new URL(url, 'http://page'), name = decodeURIComponent(u.pathname.split('/').pop());
  if (o.signal?.aborted) throw o.signal.reason;
  if (u.pathname === '/api/saves') return json({ saves: [...cloud].map(([n, c]) => ({ name: n, etag: c.etag, size: 9, rawSize: c.bytes.length, saved: c.saved, sha: sha(c.bytes) })), maxSaves: 30, store: 's1' });
  if (u.searchParams.has('direct')) return json({ direct: false });
  if (!o.method || o.method === 'GET') { const c = cloud.get(name); return new Response(gzipSync(c.bytes), { headers: { etag: c.etag, 'x-saved': String(c.saved), 'x-save-sha256': sha(c.bytes) } }); }
  if (name === 'Big.sav' && bigFails) throw new TypeError('Failed to fetch');                        // the line does not carry it
  const b = gunzipSync(Buffer.from(await new Response(o.body).arrayBuffer())); sentNames.push(`${name}${/over/.test(url + JSON.stringify(o.headers ?? {})) ? ' OVER' : ''}`);
  const etag = `"S${sentNames.length}"`; cloud.set(name, { etag, bytes: b, saved: Date.now() }); return json({ etag, size: 9, rawSize: b.length, saved: Date.now() });
};
const mk = () => createCloudSync({ FS, sync: () => {}, log: (l) => log.push(l), toast: () => {}, account: 'a@example.com', holdBig: false });
const which = (b) => { b = Buffer.from(b); return b.equals(old) ? 'the old one' : b.equals(elsewhere) ? 'the one played elsewhere' : b.equals(played) ? 'played on from the old one here' : '?'; };
// Before: Career in step, Big never sent.
FS.rename('/user/Big.sav', '/tmpbig'); await mk().run({ replace: true }); FS.rename('/tmpbig', '/user/Big.sav');
cloud.set('Career.sav', { etag: '"E2"', bytes: elsewhere, saved: T + 8 * 3600e3 });                   // the other device plays
for (let start = 1; start <= 2; start++) {
  bigFails = how === 'fails'; const abort = new AbortController(), steps = [];
  const onStep = (s, job) => { steps.push(`${job.do} ${job.name}`); if (how === 'skip' && job.name === 'Big.sav' && job.do === 'up') abort.abort(new DOMException('skip', 'AbortError')); };
  const s = mk(), t0 = Date.now(), jobs = await s.run({ replace: true, onStep, signal: abort.signal });
  console.log(`start ${start}: steps [${steps}] ${jobs ? 'ended' : 'FAILED AS A WHOLE'} after ${Math.round((Date.now() - t0) / 1000)} s; Career here: ${which(FS.readFile('/user/Career.sav'))}`);
  if (start === 1 && which(FS.readFile('/user/Career.sav')) === 'the old one') { write('Career.sav', played, Date.now()); log.length = 0; await s.run({ replace: false }); console.log(`  the player plays on; the cloud's Career: ${which(cloud.get('Career.sav').bytes)}; ${log.filter((l) => /Career.sav: /.test(l))}; saves here: ${FS.readdir('/user').filter((f) => /sav$/.test(f))}`); break; }
}
process.exit(0);
