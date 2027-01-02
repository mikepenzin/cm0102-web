// A new player's first download (web/README.md, "The first download"): the files the browser's game never opens are not in it, and
// the packed copies (deploy/packs.mjs) are small, right to the byte, made once, and made anew when the way of packing changes.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompressSync, brotliDecompressSync, constants } from 'node:zlib';
import { PACKING, packAll, takeSent } from '../deploy/packs.mjs';
import { stage } from '../deploy/stage.mjs';
import { unusedFile } from '../gamefiles.js';
import { createApp, inventory } from '../server.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const UNUSED = ['cm0102_GDI.exe', 'piced.exe', 'piccfg.exe', 'Data/Cpuinf32.dll', 'Editor/cm0102ed.exe', 'Editor/faq.txt'];
let tmp, opts, files;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-packs-'));
  const game = join(tmp, 'game'), build = join(tmp, 'build-web');
  for (const d of [join(game, 'Data'), join(game, 'Editor'), join(build, 'seasons')]) mkdirSync(d, { recursive: true });
  files = { 'cm0102.exe': Buffer.from('MZ'.padEnd(20000, 'this compresses well ')), 'Data/staff.dat': randomBytes(5000), 'Data/club.dat': Buffer.from('club '.repeat(4000)) };
  for (const p of UNUSED) files[p] = Buffer.from(`${p} `.repeat(300));
  for (const [p, b] of Object.entries(files)) writeFileSync(join(game, p), b);
  const manifest = join(tmp, 'manifest.tsv');
  writeFileSync(manifest, Object.entries(files).map(([p, b]) => `${sha(b)}\t${b.length}\t${p}\n`).join(''));
  writeFileSync(join(build, 'cm0102_recomp.js'), '// engine glue '.repeat(500));
  writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.concat([Buffer.from([0, 0x61, 0x73, 0x6d]), Buffer.alloc(8000)]));
  for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), `${t}\n`.repeat(50));
  opts = { game, build, out: join(tmp, 'stage'), manifest, jspiOnly: true, deps: false, packs: join(tmp, 'packs') };
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

test('the unused files of the clean set are the 15 programs and their papers, by name, and nothing the game reads', () => {
  const all = readFileSync(new URL('../../tools/clean_files/manifest.tsv', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t')[2]);
  assert.deepEqual(all.filter(unusedFile).sort(), ['Data/Cpuinf32.dll', 'Editor/CM0102ED.GID', 'Editor/Cm0102ed.hlp', 'Editor/WhatsNew.txt', 'Editor/ZipDll.dll', 'Editor/ZipSFX.bin', 'Editor/cm0102ed.CNT', 'Editor/cm0102ed.exe',
    'Editor/cm0102ed.exe.manifest', 'Editor/faq.txt', 'Editor/faq_technical.txt', 'Editor/faq_usage.txt', 'cm0102_GDI.exe', 'piccfg.exe', 'piced.exe']);
  assert.equal(['cm0102.exe', 'Data/staff.dat', 'Data/Editor/x.dat', 'Seasons/rules.tsv'].some(unusedFile), false);
});

test('files.json does not list the unused files, nor call them missing; the others keep their versions', async () => {
  const seen = (o) => inventory({ gameDir: opts.game, buildDir: opts.build, manifestPath: opts.manifest, ...o });
  const inv = seen();
  assert.deepEqual(inv.files.filter((f) => !f.path.startsWith('Seasons/')).map((f) => [f.path, f.v]),
    ['cm0102.exe', 'Data/staff.dat', 'Data/club.dat'].map((p) => [p, sha(files[p]).slice(0, 16)]));
  rmSync(join(opts.game, 'Editor'), { recursive: true });
  assert.deepEqual(seen().missing, [], 'a game folder without them is whole');
  // A server whose folder has none of them: a plain 404, which a start goes on from (end-check.mjs).
  const server = createApp({ gameDir: opts.game, buildDir: opts.build, manifestPath: opts.manifest });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try { assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/game/Editor/faq.txt?v=${sha(files['Editor/faq.txt']).slice(0, 16)}`)).status, 404); } finally { server.close(); server.closeAllConnections(); }
});

test('a tab of the release before still gets the unused files, which no list names: the stage keeps them, and counts them in no download', async () => {
  const { raw } = await stage(opts);
  rmSync(opts.out, { recursive: true });
  const bare = join(tmp, 'bare');
  cpSync(opts.game, bare, { recursive: true, filter: (f) => !unusedFile(f.slice(opts.game.length + 1)) });
  assert.equal((await stage({ ...opts, game: bare })).raw, raw, 'a game folder without them stages too, and the download is the same');
  await stage(opts);
  const server = createApp({ gameDir: join(opts.out, 'game'), buildDir: join(opts.out, 'build-web'), manifestPath: opts.manifest });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}`;
  try {
    const list = await (await fetch(`${site}/files.json`)).json();
    assert.equal(list.files.some((f) => unusedFile(f.path)), false);
    for (const p of UNUSED) {
      const r = await fetch(`${site}/game/${p}?v=${sha(files[p]).slice(0, 16)}`, { headers: { 'accept-encoding': 'br' } });
      assert.deepEqual([r.status, r.headers.get('content-encoding')], [200, 'br'], p);
      assert.ok(Buffer.from(await r.arrayBuffer()).equals(files[p]), p);
    }
    assert.equal((await fetch(`${site}/game/Editor/other.txt`)).status, 404);
  } finally { server.close(); server.closeAllConnections(); }
  writeFileSync(join(opts.game, 'Editor/faq.txt'), 'x'.repeat(files['Editor/faq.txt'].length));
  await assert.rejects(stage(opts), /not the clean files.*Editor\/faq\.txt/);
});

test('the stage names how it packed', async () => {
  await stage(opts);
  assert.equal(readFileSync(join(opts.out, 'web/packing.txt'), 'utf8'), `${PACKING}\n`);
});

test('every packed copy unpacks to its file, and quality 11 is smaller than the 5 of before', async () => {
  const text = Buffer.from(Array.from({ length: 9000 }, (_, i) => `player ${(i * 7919) % 5003} of club ${(i * 31) % 97};`).join(''));
  writeFileSync(join(opts.build, 'seasons/names.tsv'), text);
  await stage(opts);
  const dir = join(opts.out, 'build-web/seasons/names.tsv');
  assert.ok(brotliDecompressSync(readFileSync(`${dir}.br`)).equals(text));
  assert.ok(statSync(`${dir}.br`).size < brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length);
});

test('a stage packed another way is packed anew once, and not again', async () => {
  await stage(opts);
  const br = join(opts.out, 'game/cm0102.exe.br'), good = readFileSync(br);
  const old = brotliCompressSync(files['cm0102.exe'], { params: { [constants.BROTLI_PARAM_QUALITY]: 1 } });
  writeFileSync(br, old);                                   // a stage folder of before: no packing.txt
  rmSync(join(opts.out, 'web/packing.txt'));
  const r = await stage({ ...opts, packs: join(tmp, 'packs2') });
  assert.ok(r.compressed >= 3 && r.changed === 0, `${r.compressed} ${r.changed}`);
  assert.ok(readFileSync(br).equals(good));
  const again = await stage({ ...opts, packs: join(tmp, 'packs2') });
  assert.deepEqual([again.changed, again.compressed, again.reused, again.removed], [0, 0, 0, 0]);
});

test('a fresh stage folder (each cloud deploy has one) takes the packed copies that were made before, the ones that do not pack too', async () => {
  const first = await stage(opts);
  assert.ok(first.compressed > 3);
  const r = await stage({ ...opts, out: join(tmp, 'stage2') });
  assert.equal(r.compressed, 0);
  assert.equal(r.sent, first.sent);
  assert.equal(existsSync(join(tmp, 'stage2/game/Data/staff.dat.br')), false);
  assert.ok(brotliDecompressSync(readFileSync(join(tmp, 'stage2/game/cm0102.exe.br'))).equals(files['cm0102.exe']));
});

test('a stage that was stopped in the middle is finished by the next one; a broken kept copy is never used', async () => {
  await stage(opts);
  const br = join(opts.out, 'game/cm0102.exe.br'), good = readFileSync(br);
  writeFileSync(br, good.subarray(0, 20));
  writeFileSync(join(opts.out, 'packing.unfinished'), '');  // what a stopped stage leaves
  const kept = join(opts.packs, PACKING, `${sha(files['cm0102.exe'])}.br`);
  writeFileSync(kept, good.subarray(0, 20));
  const r = await stage(opts);
  assert.equal(r.compressed, 1, 'only the broken one is made again');
  assert.ok(readFileSync(br).equals(good) && readFileSync(kept).equals(good));
  assert.equal(existsSync(join(opts.out, 'packing.unfinished')), false);
});

test('a stage that fails while it packs leaves its mark, so the next one looks at every copy', async () => {
  await assert.rejects(stage({ ...opts, pack: async () => { throw new Error('stopped'); } }), /stopped/);
  assert.ok(existsSync(join(opts.out, 'packing.unfinished')));
  await stage(opts);
  assert.ok(brotliDecompressSync(readFileSync(join(opts.out, 'game/cm0102.exe.br'))).equals(files['cm0102.exe']));
});

test('no more files are packed at once than asked, the largest first', async () => {
  const dir = join(tmp, 'many'), list = [];
  mkdirSync(dir);
  for (let i = 1; i <= 9; i++) { list.push(join(dir, `f${i}`)); writeFileSync(list.at(-1), Buffer.alloc(i * 100, i)); }
  let now = 0, most = 0;
  const order = [];
  await packAll(list, { atOnce: 3, pack: async (from, to) => {
    most = Math.max(most, ++now); order.push(statSync(from).size);
    await new Promise((r) => setTimeout(r, 30));
    writeFileSync(to, brotliCompressSync(readFileSync(from))); now--;
  } });
  assert.equal(most, 3);
  assert.ok(order[0] >= 700, 'one of the three largest: they start together');
  assert.equal(readdirSync(dir).filter((n) => n.endsWith('.br')).length, 9);
});

// cloud-deploy.sh: the live site's own packed copies, as it sent them, so a new container does not pack them again.
test('what the live site sent packed is unpacked into the file and kept for the stage; what came plain the stage tries itself', async () => {
  const dl = join(tmp, 'dl'), packs = join(tmp, 'packs3');
  mkdirSync(join(dl, 'game/Data'), { recursive: true });
  writeFileSync(join(dl, 'game/cm0102.exe.sent-br'), brotliCompressSync(files['cm0102.exe']));
  writeFileSync(join(dl, 'game/Data/staff.dat.sent-plain'), files['Data/staff.dat']);
  assert.deepEqual(await takeSent(dl, packs), { br: 1, plain: 1 });
  assert.deepEqual(readdirSync(join(dl, 'game')).sort(), ['Data', 'cm0102.exe']);
  assert.ok(readFileSync(join(dl, 'game/cm0102.exe')).equals(files['cm0102.exe']));
  assert.ok(readFileSync(join(dl, 'game/Data/staff.dat')).equals(files['Data/staff.dat']));
  assert.equal((await stage({ ...opts, packs })).reused, 1);
  // A network on the way that unpacks the files (review C657): all come plain, and the site's own packing goes out all the same.
  const proxied = join(tmp, 'packs4'), out = join(tmp, 'proxied');
  mkdirSync(join(dl, 'proxied'));
  for (const p of ['cm0102.exe', 'club.dat']) writeFileSync(join(dl, 'proxied', `${p}.sent-plain`), files[p] ?? files[`Data/${p}`]);
  assert.deepEqual(await takeSent(join(dl, 'proxied'), proxied), { br: 0, plain: 2 });
  await stage({ ...opts, out, packs: proxied });
  for (const p of ['cm0102.exe', 'Data/club.dat']) assert.ok(existsSync(join(out, 'game', `${p}.br`)), `${p} goes out packed`);
  writeFileSync(join(dl, 'game/cm0102.exe.sent-br'), brotliCompressSync(files['cm0102.exe']).subarray(0, 30));   // cut short
  await assert.rejects(takeSent(dl, packs));
});

// The script's own lines, against a server that runs the staged folder as the live site does.
const noTools = ['python3', 'curl'].some((t) => spawnSync(t, ['--version']).status !== 0) && 'needs python3 and curl';
test('cloud-deploy.sh takes the files, packed, from a site that packs the same way; the next stage packs only what came plain', { skip: noTools }, async () => {
  // The versions of the engine and the season tables are their times, to the ms. Half of all times come out 1 ms early when they
  // are set through a fraction of a second: take one that does, so that the versions below say whether the deploy keeps it.
  const wasm = join(opts.build, 'cm0102_recomp.wasm'), early = (ms) => { utimesSync(wasm, ms / 1000, ms / 1000); return Math.floor(statSync(wasm).mtimeMs) !== ms; };
  let ms = 1767300000000;
  while (!early(ms)) ms++;
  for (const f of [wasm, ...readdirSync(join(opts.build, 'seasons')).map((n) => join(opts.build, 'seasons', n))]) utimesSync(f, (ms + 0.5) / 1000, (ms + 0.5) / 1000);
  await stage(opts);
  const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), { createApp: staged } = await import(join(opts.out, 'web/server.mjs'));
  const code = /\npython3 -I - "\$work\/files\.json"[^\n]*<<'EOF'\n([\s\S]*?)\nEOF\n/.exec(readFileSync(join(root, 'web/deploy/cloud-deploy.sh'), 'utf8'))[1];
  const server = staged({ gameDir: join(opts.out, 'game'), buildDir: join(opts.out, 'build-web'), manifestPath: opts.manifest });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}`, env = { ...process.env, no_proxy: '*', NO_PROXY: '*' };
  const take = async (name, list, packing = PACKING) => {
    const dl = join(tmp, name), packs = join(tmp, `${name}-packs`);
    writeFileSync(join(tmp, 'files.json'), JSON.stringify(list));
    writeFileSync(join(tmp, 'take.py'), code);
    const { stdout: unlisted } = await promisify(execFile)(process.execPath, [join(root, 'web/deploy/packs.mjs'), '--unlisted', opts.manifest]);
    await promisify(execFile)('python3', ['-I', join(tmp, 'take.py'), join(tmp, 'files.json'), dl, site, packs, packing, join(root, 'web/deploy/packs.mjs'), unlisted], { env });
    return { dl, packs };
  };
  try {
    const list = await (await fetch(`${site}/files.json`)).json();
    assert.equal(list.packing, PACKING);
    assert.equal(list.engineVersion, ms.toString(36), 'the stage keeps the time');
    const plain = [...list.files.map((f) => (f.path.startsWith('Seasons/') ? `build-web/seasons/${f.path.slice(8)}` : `game/${f.path}`)),
      'build-web/cm0102_recomp.js', 'build-web/cm0102_recomp.wasm', ...UNUSED.map((p) => `game/${p}`)].filter((f) => !existsSync(join(opts.out, `${f}.br`))).length;
    for (const [name, its, reused] of [['same', list, true], ['before', { ...list, packing: undefined }, false]]) {
      const { dl, packs } = await take(name, its);
      assert.ok(readFileSync(join(dl, 'game/cm0102.exe')).equals(files['cm0102.exe']));
      for (const p of UNUSED) assert.ok(readFileSync(join(dl, 'game', p)).equals(files[p]), `${p}: the next deploy has it too`);
      assert.equal(readdirSync(dl, { recursive: true }).some((f) => /\.(sent|part|br)/.test(f)), false);
      const r = await stage({ ...opts, game: join(dl, 'game'), build: join(dl, 'build-web'), out: join(tmp, `${name}-stage`), packs });
      assert.deepEqual([r.reused > 0, r.compressed], reused ? [true, plain] : [false, r.files + UNUSED.length], name);
      const again = inventory({ gameDir: join(tmp, `${name}-stage/game`), buildDir: join(tmp, `${name}-stage/build-web`), manifestPath: opts.manifest });
      assert.deepEqual(again.files.map((f) => f.v), list.files.map((f) => f.v), 'the same versions: no player downloads a file again');
      assert.deepEqual(again.engines.map((e) => e.version), list.engines.map((e) => e.version));
    }
    rmSync(join(opts.out, 'game/Editor'), { recursive: true });
    await (await fetch(`${site}/files.json`)).text();          // the server looks at its folder anew
    for (const packing of [PACKING, 'another']) {
      const { dl } = await take(`gone-${packing}`, { ...list, packing }, PACKING);
      assert.equal(existsSync(join(dl, 'game/Editor/faq.txt')), false, 'a site that has them no more: the deploy goes on');
      assert.ok(existsSync(join(dl, 'game/piced.exe')));
    }
    list.files[0].size++;                                   // not the file the list names: the deploy stops
    await assert.rejects(take('wrong', list), /1 downloads failed/);
  } finally { server.close(); server.closeAllConnections(); }
});
