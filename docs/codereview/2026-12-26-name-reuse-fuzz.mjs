// As 2026-12-26-refused-copies-fuzz.mjs, with REUSE=1: the name of the later copy goes to another career, here or on the other device, or by a rename. Put it in web/test/:
// CUT=1 GONE=1 REUSE=1 node web/test/2026-12-26-name-reuse-fuzz.mjs <runs> <first seed> del      (main 2ff2b223: 5 of the first 50 lose a copy)
// The runs of the review of claude/refused-copies 219cf4e9 (2026-12-25-full-disk-to-cloud.md): as 2026-12-26-sync-order-fuzz.mjs, and at the end all is
// well again and two starts of each device must bring its career into the cloud. UN=1: copies cannot be read at a start, and at times read again;
// REFUSE=1: the server often cannot keep a replaced version. CUT=1: each run begins with a cut sync,
// the phone playing on and the laptop syncing in the same visit; GONE=1: a delete goes from the cloud too, as in Saved games, and no copy that the page takes away may
// be the last of its line (review C570). Put it in web/test/ there: node web/test/2026-12-26-refused-copies-fuzz.mjs <runs> <first seed> [del]
// The order of a sync (account.js planSync), and what it must never cost: a career played on another device comes down though a large
// upload does not get through; and with no place left in the cloud (the most saves an account keeps), or one that a new save
// wants too, the other device's version is never written over unless it is kept somewhere else in the cloud. Whole devices
// (account.js createCloudSync, a file system each, a restart is a new one on the same files) against the real server
// (cloud.mjs, server.mjs) and the stand-in store.
const hooks = { b: [], a: [], e: [] }; const before = (f) => hooks.b.push(f), after = (f) => hooks.a.push(f), afterEach = (f) => hooks.e.push(f);
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
globalThis.Worker = class { async postMessage({ id, blob }) { const sha = createHash('sha256').update(Buffer.from(await blob.arrayBuffer())).digest('hex'); this.onmessage({ data: { id, sha } }); } };
import { gunzipSync } from 'node:zlib';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { createCloudSync, planSync } from '../account.js';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';
import { memFS } from './memfs.mjs';

let tmp, google;
const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, open = [];
// The pauses before a request is tried again (3 and 10 s) take no time here.
globalThis.setTimeout = (f, ms, ...rest) => realTimeout(f, ms === 3000 || ms === 10000 ? 0 : ms, ...rest);
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-full-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  google = await fakeGoogle();
});
afterEach(() => { globalThis.fetch = realFetch; for (const c of open.splice(0)) c.close(); });
after(() => { globalThis.setTimeout = realTimeout; google.close(); rmSync(tmp, { recursive: true, force: true }); });

const T = 1765000000000, OTHER = 'Career (other device).sav';
const v1 = fakeSaveBytes(1, 9000), phones = fakeSaveBytes(2, 9000), laptops = fakeSaveBytes(3, 9000), small = fakeSaveBytes(4, 100);

// A cloud that keeps max saves, with a career played on on a phone and, a little earlier, on a laptop that also has a new
// small save. filled: other saves in the cloud beside the career.
// changed: false: the laptop's career is as it was, and only the phone played on.
async function conflict(max, filled, { changed = true } = {}) {
  const s3fake = await fakeS3(), s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'x'.repeat(40), cloudUsers: ['player@example.com'],
    google: google.google, log: () => {}, maxSaves: max });
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  open.push(server, s3fake);
  const base = `http://127.0.0.1:${server.address().port}`;
  await cloud.directReady;
  const crumbs = (r) => r.headers.getSetCookie().map((c) => c.split('; ')[0]).filter((c) => !c.endsWith('=')).join('; ');
  const start = await realFetch(`${base}/auth/google/start?mode=page`, { redirect: 'manual' });
  const back = await realFetch(start.headers.get('location'), { redirect: 'manual' });
  const cookie = crumbs(await realFetch(back.headers.get('location'), { redirect: 'manual', headers: { cookie: crumbs(start) } }));
  globalThis.fetch = (url, opts = {}) => (String(url).startsWith('http') ? realFetch(url, opts)
    : realFetch(`${base}${url}`, { ...opts, headers: { ...Object.fromEntries(new Headers(opts.headers ?? {})), cookie } }));

  const toasts = [], lines = [], device = (FS, id, more = {}) => createCloudSync({ ...more, FS, sync: () => {}, log: (l) => { lines.push(l); if (process.env.NOTE_LOG) console.log(l); }, toast: (text) => toasts.push(text), account: 'player@example.com', device: { id, name: id } });
  const save = (FS, name, bytes, at) => { FS.writeFile(`/user/${name}`, bytes); FS.utime(`/user/${name}`, at, at); };
  const phoneFS = memFS(), laptopFS = memFS();
  save(laptopFS, 'Career.sav', v1, T);
  for (let i = 0; i < filled; i++) save(laptopFS, `Filler ${i}.sav`, fakeSaveBytes(10 + i), T);
  await device(laptopFS, 'laptop').run({ replace: true });
  await device(phoneFS, 'phone').run({ replace: true });
  save(phoneFS, 'Career.sav', phones, T + 90000);
  await device(phoneFS, 'phone').run({ replace: false });
  if (changed) save(laptopFS, 'Career.sav', laptops, T + 60000);
  save(laptopFS, 'Small.sav', small, T + 60000);
  const objects = () => [...s3fake.objects].filter(([k]) => /^(saves|backup)\//.test(k));
  const inCloud = (bytes) => objects().filter(([, o]) => { try { return gunzipSync(o.body ?? o.bytes ?? o.data).equals(Buffer.from(bytes)); } catch { return false; } }).map(([k]) => k.split('/').at(-1) && (k.startsWith('backup/') ? 'kept: ' : '') + Buffer.from(k.split('/').at(-1).split('.')[0], 'base64url').toString());
  return { device, s3fake, toasts, lines, inCloud, laptopFS, save, laptop: (more) => device(laptopFS, 'laptop', more), phone: () => device(phoneFS, 'phone'), phoneFS, copies: () => [...laptopFS.files.keys()].filter((p) => /other device/.test(p)).map((p) => p.slice(6)) };
}

const RUNS = +process.argv[2], SEED0 = +process.argv[3] || 1, DEL = process.argv[4] === 'del';
function rng(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
for (const f of hooks.b) await f();
const bad = [], stat = { runs: 0, over: 0, copies: 0, full: 0, errors: 0 };
for (let seed = SEED0; seed < SEED0 + RUNS; seed++) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)], max = process.env.CUT ? pick([4, 5, 30]) : pick([2, 2, 3, 4]);
  const c = await conflict(max, 1, { changed: process.env.CUT ? true : R() < 0.5 });
  const known = new Map(), key = (b) => Buffer.from(b).toString('latin1');     // bytes -> { id, parent, kids }
  const reg = (b, parent, id) => { known.set(key(b), { id, parent, kids: 0 }); if (parent) parent.kids++; };
  reg(v1, null, 'v1'); reg(phones, known.get(key(v1)), 'phone1'); reg(laptops, known.get(key(v1)), 'laptop1');
  let clock = T + 200000, n = 0; const ops = [], dev = { laptop: { FS: c.laptopFS }, phone: { FS: c.phoneFS } }; const pageFetch = globalThis.fetch; let cutAt = -1, lost = false, count = 0;
  globalThis.fetch = async (u, o) => { const w = o?.method && o.method !== 'GET'; if (count++ === cutAt) { if (lost && w) await pageFetch(u, o); cutAt = count; throw new TypeError('Failed to fetch'); } return pageFetch(u, o); };
  const UN = process.env.UN; const page = (d) => { const D = dev[d]; D.un ??= new Map(); for (const [f, x] of [...D.un]) if (R() < 0.4 || D.heal) { if (!D.FS.files.has('/user/' + f)) { c.save(D.FS, f, x.b, x.mtime); ops.push(`${d}: ${f} reads again`); } else { stat.nameTaken = (stat.nameTaken ?? 0) + 1; if (!c.inCloud(x.b).length && !Buffer.from(D.FS.readFile('/user/' + f)).equals(x.b)) { const v = known.get(key(x.b)); (stat.gone ??= []).push(`${seed} ${f} ${v?.id} kids ${v?.kids} deleted ${v?.deleted}`); if (stat.gone.length === 1) console.log('FIRST', JSON.stringify(ops), JSON.stringify(c.lines.slice(-14))); } } D.un.delete(f); }
    if (UN && !D.heal) for (const p of saves(D.FS)) if (/other/.test(p) && R() < 0.35) { const b = Buffer.from(D.FS.readFile(p)), st = D.FS.stat(p); D.un.set(p.slice(6), { b, size: b.length, mtime: +new Date(st.mtime) }); D.FS.unlink(p); stat.unread = (stat.unread ?? 0) + 1; }
    D.page = c.device(D.FS, d, { unreadable: () => new Map([...D.un].map(([f, x]) => [f, { size: x.size, mtime: x.mtime }])) }); };
  const saves = (FS) => [...FS.files.keys()].filter((p) => /^\/user\/Career.*\.sav$/.test(p));
  const seen = new Set(); page('laptop'); page('phone');
  if (process.env.CUT) { c.s3fake.faults.failPuts = 1000; await dev.laptop.page.run({ replace: false }); c.s3fake.faults.failPuts = 0;
    const from = known.get(key(phones)), b = Buffer.concat([Buffer.from(fakeSaveBytes(50, 9000)), Buffer.from(`cut ${seed}`)]); reg(b, from, 'phone2'); clock += 60000; c.save(c.phoneFS, 'Career.sav', b, clock); await dev.phone.page.run({ replace: false });
    await dev.laptop.page.run({ replace: false }); ops.push('cut, the phone plays on, the laptop syncs in the same visit'); }
  if (process.env.REUSE) {      // the later copy's name goes to another career at once: here, on the phone, or by a rename
    const f = 'Career (other device) (2).sav', p = `/user/${f}`, m = R();
    if (c.laptopFS.files.has(p)) { stat.began = (stat.began ?? 0) + 1;
      const other = (FS, who) => { const b = Buffer.concat([Buffer.from(fakeSaveBytes(90, 9000)), Buffer.from(`${seed}:b`)]); clock += 5000; reg(b, null, `${who} another career`); c.save(FS, f, b, clock); };
      if (m < 0.75) { known.get(key(c.laptopFS.readFile(p))).deleted = true; c.laptopFS.unlink(p); await dev.laptop.page.remove(f, { deleted: true }); }
      if (m < 0.35) other(c.laptopFS, 'laptop'); else if (m < 0.6) { other(c.phoneFS, 'phone'); await dev.phone.page.run({ replace: false }); }
      else if (m >= 0.75) { await dev.phone.page.run({ replace: true }); if (c.phoneFS.files.has(p)) { known.get(key(c.phoneFS.readFile(p))).deleted = true; other(c.phoneFS, 'phone'); await dev.phone.page.run({ replace: false }); } }
      if (R() < 0.3) await dev.laptop.page.run({ replace: false });
      ops.push(`begins: ${m < 0.35 ? 'reused here' : m < 0.6 ? 'reused on the phone' : m < 0.75 ? 'deleted' : 'reused on the phone, here still'}`); } }
  for (let step = 0; step < (process.env.REUSE ? 7 : 12) && !bad.some((b) => b.seed === seed); step++) {
    const d = pick(['laptop', 'phone']), FS = dev[d].FS, r = R();
    if (r < 0.3) { const p = saves(FS); if (p.length) { const f = R() < 0.85 ? '/user/Career.sav' : pick(p); if (!FS.files.has(f)) continue; const from = known.get(key(FS.readFile(f))); const b = Buffer.concat([Buffer.from(fakeSaveBytes(50, 9000)), Buffer.from(`${seed}:${++n}`)]); clock += 5000; reg(b, from, `${d}#${n}<${from?.id}`); c.save(FS, f.slice(6), b, clock); ops.push(`${d} plays ${f.slice(6)}`); } }
    else if (r < 0.38) { clock += 5000; c.save(FS, `New${++n}.sav`, fakeSaveBytes(60 + n, 200), clock); ops.push(`${d} new save`); }
    else if (DEL && r < (process.env.REUSE ? 0.55 : 0.44)) { const p = saves(FS).filter((x) => /other/.test(x)); if (p.length) { const f = pick(p); known.get(key(FS.readFile(f))).deleted = true; for (const [k, v] of known) if (c.inCloud(Buffer.from(k, 'latin1')).includes(f.slice(6))) v.deleted = true; /* the cloud's of that name goes too */ const held = process.env.GONE && dev[d].page.holds(f.slice(6)); FS.unlink(f); if (held) { try { await dev[d].page.remove(f.slice(6), { deleted: true }); } catch { /* */ } } ops.push(`${d} deletes ${f.slice(6)}`);
      if (process.env.REUSE && R() < 0.75) {      // REUSE=1: another career takes the name, here or on the other device; or another copy is renamed to it
        const e = R() < 0.6 ? d : pick(['laptop', 'phone']), E = dev[e].FS, rest = saves(E).filter((x) => /other/.test(x)); stat.reused = (stat.reused ?? 0) + 1;
        if (!E.files.has(f)) { if (rest.length && R() < 0.25) { E.rename(rest[0], f); ops.push(`${e} renames ${rest[0].slice(6)} to ${f.slice(6)}`); }
          else { const b = Buffer.concat([Buffer.from(fakeSaveBytes(90, 9000)), Buffer.from(`${seed}:r${++n}`)]); clock += 5000; reg(b, null, `${e} another career#${n}`); c.save(E, f.slice(6), b, clock); ops.push(`${e} another career as ${f.slice(6)}`); } } } } }
    else { const restart = R() < 0.4; if (restart) page(d); const m = R(); cutAt = -1; lost = false; if (m < 0.35) { cutAt = count + Math.floor(R() * 9); lost = R() < 0.5; } const fault = m >= 0.35 && m < (process.env.REFUSE ? 0.75 : 0.5); if (fault) Object.assign(c.s3fake.faults, { failPuts: 1000, failMatch: (process.env.REFUSE ? /^backup\// : pick([/^backup\//, /^saves\//])) });
      const had = process.env.GONE ? saves(FS).filter((p) => /other/.test(p)).map((p) => [p, key(FS.readFile(p))]) : []; let res; try { res = await dev[d].page.run({ replace: restart }); } catch (e) { stat.errors++; res = e; } if (process.env.GONE) globalThis.HAD = had; cutAt = -1; c.s3fake.faults.failPuts = 0; delete c.s3fake.faults.failMatch; ops.push(`${d} sync${restart ? ' at a start' : ''}${m < 0.35 ? (lost ? ' answer lost' : ' cut') : fault ? ' store fails' : ''}${res === null ? ' (failed)' : ''}`); }
    if (globalThis.HAD) { const had = globalThis.HAD; globalThis.HAD = null;
      const all = [c.laptopFS, c.phoneFS], anywhere = (k) => all.some((F) => saves(F).some((p) => key(F.readFile(p)) === k)) || Object.values(dev).some((D) => [...(D.un ?? new Map()).values()].some((x) => key(x.b) === k)) || c.inCloud(Buffer.from(k, 'latin1')).length > 0;
      const from = (v, a) => { for (let x = v; x; x = x.parent) if (x === a) return true; return false; };
      for (const [p, k] of had) { const a = known.get(k); if (a && !a.deleted && !anywhere(k) && ![...known].some(([kk, v]) => from(v, a) && anywhere(kk))) bad.push({ seed, max, what: `the page took ${p.slice(6)} (${a.id}) away: neither it nor anything played on from it is left`, ops: [...ops] }); } }
    stat.most = Math.max(stat.most ?? 0, c.copies().length);
    const cloudHas = (b) => [...c.s3fake.objects].some(([k, o]) => /^(saves|backup)\//.test(k) && (() => { try { return gunzipSync(o.body ?? o.bytes ?? o.data).equals(b); } catch { return false; } })());
    const FSs = [c.laptopFS, c.phoneFS];
    for (const [k, v] of known) { if (v.id === 'laptop1' && !seen.has(k) && !(FSs.some((F) => saves(F).some((p) => key(F.readFile(p)) === k)) || Object.values(dev).some((D) => [...(D.un ?? new Map()).values()].some((x) => key(x.b) === k))) && !cloudHas(Buffer.from(k, 'latin1'))) continue;
      const b = Buffer.from(k, 'latin1'), inC = cloudHas(b), here = (FSs.some((F) => saves(F).some((p) => key(F.readFile(p)) === k)) || Object.values(dev).some((D) => [...(D.un ?? new Map()).values()].some((x) => key(x.b) === k))); if (inC) seen.add(k);
      if (v.kids || v.deleted) continue;
      if (seen.has(k) && !inC) bad.push({ seed, max, what: `${v.id} was in the cloud and is not any more${here ? ' (here still)' : ' AND NOWHERE'}`, ops: [...ops] }); else if (!inC && !here) bad.push({ seed, max, what: `${v.id} is nowhere`, ops: [...ops] }); }
  }
  // all well again: two starts of each device bring each device's career into the cloud
  if (!bad.some((x) => x.seed === seed)) { for (let i = 0; i < 2; i++) for (const d of ['laptop', 'phone']) { dev[d].heal = true; page(d); await dev[d].page.run({ replace: true }); }
    for (const d of ['laptop', 'phone']) { const F = dev[d].FS, k = F.files.has('/user/Career.sav') ? Buffer.from(F.readFile('/user/Career.sav')) : null; if (k && !c.inCloud(k).length) bad.push({ seed, max, what: `END: the career of the ${d} is not in the cloud`, ops: [...ops], state: Buffer.from(F.readFile('/user/.cloud-sync.json')).toString().slice(0, 500) }); } }
  stat.runs++; stat.outdated = (stat.outdated ?? 0) + (c.lines.some((l) => /goes: a later version/.test(l)) ? 1 : 0); if (c.lines.some((l) => /over another device's/.test(l))) stat.over++; if (c.copies().length) stat.copies++; if (c.lines.some((l) => /507/.test(l)) || c.toasts.some((x) => /at most/.test(x))) stat.full++;
  for (const f of hooks.e) await f();
}
console.log(JSON.stringify(stat)); console.log('BAD', bad.length); for (const b of bad.slice(0, 4)) console.log(JSON.stringify(b));
for (const f of hooks.a) await f(); process.exit(0);
