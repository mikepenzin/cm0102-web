// Tests of web/deploy/public-files.mjs: what it uploads, and what it refuses. The bucket is the stand-in of fakes.mjs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliDecompressSync } from 'node:zlib';
import { CACHE, check, keyIn, publish, refusal, wanted } from '../deploy/public-files.mjs';
import { fakeS3 } from './fakes.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const soft = Buffer.alloc(9000, 'easy to pack '), hard = randomBytes(5000), PRIVATE = 'the-private-one';
let tmp, game, manifest, s3, opts;
before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm-public-')); game = join(tmp, 'game'); manifest = join(tmp, 'manifest.tsv');
  mkdirSync(join(game, 'Sounds'), { recursive: true });
  writeFileSync(join(game, 'Sounds/a.WAV'), soft); writeFileSync(join(game, 'Sounds/b.wav'), hard); writeFileSync(join(game, 'Sounds/same.wav'), hard);
  writeFileSync(join(game, 'Sounds/mine.wav'), 'not in the manifest'); writeFileSync(join(game, 'x.exe'), 'MZ');
  writeFileSync(manifest, [[sha(soft), 9000, 'Sounds/a.WAV'], [sha(hard), 5000, 'Sounds/b.wav'], [sha(hard), 5000, 'Sounds/same.wav'], [sha('MZ'), 2, 'x.exe']].map((l) => l.join('\t')).join('\n'));
  s3 = await fakeS3({ bucket: 'public-one', accessKeyId: 'tid_public', secretAccessKey: 'tsec_public' });
  opts = { game, kinds: ['wav'], bucket: 'public-one', manifest, endpoint: s3.endpoint, pathStyle: true, log: () => {},
    env: { BUCKET_NAME: PRIVATE, AWS_ACCESS_KEY_ID: 'tid_private', CM_PUBLIC_FILES_KEY_ID: 'tid_public', CM_PUBLIC_FILES_SECRET: 'tsec_public' } };
});
after(() => { s3.close(); rmSync(tmp, { recursive: true, force: true }); });

test('without --upload nothing is asked of the store', async () => {
  const r = await publish(opts);
  assert.deepEqual([r.files, r.objects, r.put, s3.requests.length], [3, 2, 0, 0]);
});
test('the private bucket, no name for it, and the site\'s own key are refused', async () => {
  const no = async (o, env, words) => assert.rejects(publish({ ...opts, upload: true, ...o, env: { ...opts.env, ...env } }), words);
  await no({ bucket: PRIVATE }, {}, /private bucket/);
  await no({ bucket: undefined }, {}, /--bucket/);
  await no({}, { BUCKET_NAME: '' }, /set BUCKET_NAME/);
  await no({}, { CM_PUBLIC_FILES_KEY_ID: '' }, /own key/);
  await no({}, { CM_PUBLIC_FILES_KEY_ID: 'tid_private' }, /key of its own/);
  assert.match(refusal({ bucket: PRIVATE, env: opts.env }), /private bucket/, 'the dry run too');
  assert.equal(s3.requests.length, 0);
});
// Review C661: the key goes from Tigris's command into a file, and from there into the tool: no screen and no shell has the secret.
test('--key-file: the key of `tigris access-keys create --for aws --env <file>`, never shown, and never a file of the repository', () => {
  const file = join(tmp, 'key.env'), TOOL = fileURLToPath(new URL('../deploy/public-files.mjs', import.meta.url));
  writeFileSync(file, '# made by tigris\nAWS_ACCESS_KEY_ID="tid_public"\nAWS_SECRET_ACCESS_KEY=tsec_public\nAWS_REGION=auto\n');
  assert.deepEqual(keyIn(file), { CM_PUBLIC_FILES_KEY_ID: 'tid_public', CM_PUBLIC_FILES_SECRET: 'tsec_public' });
  writeFileSync(join(tmp, 'half.env'), 'AWS_SECRET_ACCESS_KEY=tsec_public\n');
  assert.throws(() => keyIn(join(tmp, 'half.env')), (e) => /AWS_ACCESS_KEY_ID/.test(e.message) && !/tsec_public/.test(e.message));
  assert.throws(() => keyIn(join(dirname(TOOL), 'key.env')), /outside the repository/);
  // The command itself: it takes the file's key, here to refuse it as the site's own, before it asks anyone anything.
  const r = spawnSync(process.execPath, [TOOL, '--game', game, '--kinds', 'wav', '--bucket', 'public-one', '--upload', '--key-file', file],
    { encoding: 'utf8', env: { PATH: process.env.PATH, BUCKET_NAME: PRIVATE, AWS_ACCESS_KEY_ID: 'tid_public' } });
  assert.match(r.stderr, /key of its own/);
  assert.equal(r.status, 1);
  assert.doesNotMatch(r.stdout + r.stderr, /tsec_public/);
});
test('the programs that the page never downloads (gamefiles.js) are not uploaded', () => {
  const list = join(tmp, 'programs.tsv');
  writeFileSync(list, ['cm0102.exe', 'cm0102_GDI.exe', 'piced.exe', 'Editor/cm0102ed.exe', 'Data/cpuinf32.dll', 'Data/b.dll'].map((p) => `${sha(p)}\t9\t${p}`).join('\n'));
  assert.deepEqual(wanted(['exe', 'dll'], list).map((f) => f.path), ['cm0102.exe', 'Data/b.dll']);
});
test('a file that is not the manifest\'s stops it before anything goes out', async () => {
  writeFileSync(join(game, 'Sounds/b.wav'), Buffer.alloc(5000));
  try { await assert.rejects(publish({ ...opts, upload: true }), /b\.wav is not the file/); } finally { writeFileSync(join(game, 'Sounds/b.wav'), hard); }
  await assert.rejects(publish({ ...opts, upload: true, kinds: ['txt'] }), /no file of the kind/);
  assert.equal(s3.requests.length, 0);
});
test('a bucket that holds anything else is refused', async () => {
  s3.objects.set('accounts/1.json', { body: Buffer.from('{}'), etag: '"1"', modified: '' });
  try { await assert.rejects(publish({ ...opts, upload: true }), /not the public bucket/); } finally { s3.objects.delete('accounts/1.json'); }
  assert.equal(s3.objects.size, 0);
});
test('the objects: named by the sha256 of the contents, packed when that saves, kept for good, never written over', async () => {
  const r = await publish({ ...opts, upload: true });
  assert.deepEqual([r.put, r.had], [2, 0]);
  assert.deepEqual([...s3.objects.keys()].sort(), [sha(soft), sha(hard)].sort());
  const a = s3.objects.get(sha(soft)), b = s3.objects.get(sha(hard));
  assert.deepEqual([a.encoding, a.cache, brotliDecompressSync(a.body).equals(soft)], ['br', CACHE, true]);
  assert.deepEqual([b.encoding, b.cache, b.body.equals(hard)], [undefined, CACHE, true]);
  const puts = () => s3.requests.filter((q) => q.startsWith('PUT')).length, n = puts(), again = await publish({ ...opts, upload: true });
  assert.deepEqual([again.put, again.had, puts()], [0, 2, n]);
});
test('--check reads every file as a page does, and names each fault', async () => {
  let fault = null;
  const server = http.createServer((q, a) => {
    const o = s3.objects.get(q.url.slice(1));
    if (!o || fault === '404') { a.writeHead(404).end(); return; }
    a.writeHead(200, { ...(fault === 'cors' ? {} : { 'access-control-allow-origin': '*' }), 'cache-control': fault === 'cache' ? 'public, max-age=3600' : o.cache, ...(o.encoding ? { 'content-encoding': o.encoding } : {}) });
    a.end(fault === 'bytes' && !o.encoding ? Buffer.alloc(5000) : o.body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const run = () => check({ base: `http://127.0.0.1:${server.address().port}/`, kinds: ['wav'], manifest, log: () => {} });
  try {
    assert.deepEqual(await run(), []);
    for (const [f, n, words] of [['404', 3, /HTTP 404/], ['cors', 3, /no CORS/], ['cache', 3, /max-age=3600/], ['bytes', 2, /wrong bytes/]]) { fault = f; const bad = await run(); assert.equal(bad.length, n, f); assert.match(bad[0], words); }
  } finally { server.close(); }
});
test('the command line: an argument it does not know, or none, uploads nothing', () => {
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('../deploy/public-files.mjs', import.meta.url)), ...a], { encoding: 'utf8', env: { PATH: process.env.PATH } });
  for (const a of [[], ['--kinds', 'wav'], ['--kinds', 'wav', '--game'], ['--all'], ['--kinds', 'wav', '--game', game], ['--kinds', 'wav', '--game', game, '--bucket', 'public-one', '--upload']]) {
    const r = run(...a);
    assert.equal(r.status, 1, a.join(' ')); assert.match(r.stderr, /^public-files: /);
  }
});
