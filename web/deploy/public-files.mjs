// The public copies of some game files (web/deploy/README.md, "Game files from a public address"): says what it would upload, uploads it
// with --upload, or looks at what the public address gives.
//
//   node web/deploy/public-files.mjs --game <clean files> --kinds wav --bucket <public bucket>             the dry run: uploads nothing
//   node web/deploy/public-files.mjs --game <clean files> --kinds wav --bucket <public bucket> --upload --key-file <file>
//   node web/deploy/public-files.mjs --kinds wav --check https://<public address>                          reads each file as a page does
//
// Only files of tools/clean_files/manifest.tsv (the free release with the official patch), each with the size and the sha256 it has there:
// one that differs stops everything. An object's name is its contents' sha256, so none is ever written over, and old ones stay.
// It never uses the site's own key or bucket: the bucket is named on the command line, the key is in the file that --key-file names (or in
// CM_PUBLIC_FILES_KEY_ID and CM_PUBLIC_FILES_SECRET) and is never shown, and --upload needs BUCKET_NAME, the private bucket's name, to refuse it. A bucket that holds
// anything but such objects is refused too.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants } from 'node:zlib';
import { PUBLIC_MAX, kindOf } from '../server.mjs';
import { createS3 } from '../s3.mjs';
import { unusedFile } from '../gamefiles.js';
import { windowOf } from './packs.mjs';

const MANIFEST = join(dirname(fileURLToPath(import.meta.url)), '../../tools/clean_files/manifest.tsv');
const ENDPOINT = 'https://t3.storage.dev', NAME = /^[0-9a-f]{64}$/, AT_ONCE = 4;
export const CACHE = 'public, max-age=31536000, immutable';
const sha256 = (b) => createHash('sha256').update(b).digest('hex');
const mb = (n) => `${(n / 1048576).toFixed(1)} MB`;
const pack = promisify(brotliCompress);

// do(item) for every item, AT_ONCE at a time; the first error stops it.
async function each(items, work) {
  const left = [...items];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (left.length) try { await work(left.shift()); } catch (e) { left.length = 0; throw e; }
  }));
}

// The manifest's files of these kinds: [{ path, size, sha256 }].
export function wanted(kinds, manifest = MANIFEST) {
  const all = readFileSync(manifest, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => { const [sha, size, path] = l.split('\t'); return { path, size: Number(size), sha256: sha }; });
  const out = all.filter((f) => f.size > 0 && f.size <= PUBLIC_MAX && !unusedFile(f.path) && kinds.includes(kindOf(f.path)));
  for (const k of kinds) if (!out.some((f) => kindOf(f.path) === k)) throw new Error(`no file of the kind "${k}" that a page would take from there`);
  return out;
}

// The bytes of a file, if they are the manifest's.
function clean(game, f) {
  let b;
  try { if (statSync(join(game, f.path)).size === f.size) b = readFileSync(join(game, f.path)); } catch { /* not there */ }
  if (!b || sha256(b) !== f.sha256) throw new Error(`${f.path} is not the file of the manifest: nothing of it goes out`);
  return b;
}

// The key from the file that `tigris access-keys create --for aws --env <file>` wrote. An error names the variable, never a value.
export function keyIn(file) {
  const root = resolve(dirname(MANIFEST), '../..');
  if (resolve(file).startsWith(root + sep)) throw new Error('--key-file must be outside the repository');
  const text = readFileSync(file, 'utf8');
  const of = (name) => {
    const v = new RegExp(`^(?:export )?${name}=(["']?)(.+?)\\1\\s*$`, 'm').exec(text)?.[2];
    if (!v) throw new Error(`the key file has no ${name} (make it with --for aws)`);
    return v;
  };
  return { CM_PUBLIC_FILES_KEY_ID: of('AWS_ACCESS_KEY_ID'), CM_PUBLIC_FILES_SECRET: of('AWS_SECRET_ACCESS_KEY') };
}

// Why this bucket or key may not be used, or null.
export function refusal({ bucket, upload = false, env = process.env }) {
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket ?? '')) return '--bucket <the public bucket> is needed (small letters, digits, -)';
  if (env.BUCKET_NAME && bucket === env.BUCKET_NAME) return 'that is the private bucket (BUCKET_NAME): it never gets public files';
  if (!upload) return null;
  if (!env.BUCKET_NAME) return 'set BUCKET_NAME to the private bucket\'s name, so that it can be refused';
  if (!env.CM_PUBLIC_FILES_KEY_ID || !env.CM_PUBLIC_FILES_SECRET) return 'CM_PUBLIC_FILES_KEY_ID and CM_PUBLIC_FILES_SECRET (the public bucket\'s own key, or --key-file) are not set';
  if (env.CM_PUBLIC_FILES_KEY_ID === env.AWS_ACCESS_KEY_ID) return 'the public bucket needs a key of its own, not the site\'s (AWS_ACCESS_KEY_ID)';
  return null;
}

export async function publish({ game, kinds, bucket, upload = false, env = process.env, manifest = MANIFEST, endpoint = ENDPOINT, pathStyle = false, log = console.log }) {
  const why = refusal({ bucket, upload, env });
  if (why) throw new Error(why);
  const files = wanted(kinds, manifest);
  for (const f of files) clean(game, f);               // all of them, before the first goes out
  const s3 = upload ? createS3({ endpoint, bucket, pathStyle, accessKeyId: env.CM_PUBLIC_FILES_KEY_ID, secretAccessKey: env.CM_PUBLIC_FILES_SECRET }) : null;
  const there = new Set(s3 ? (await s3.list('')).map((o) => o.key) : []);
  const strange = [...there].filter((k) => !NAME.test(k));
  if (strange.length) throw new Error(`${strange.length} objects of ${bucket} are no game files named by their sha256: this is not the public bucket`);
  let raw = 0, sent = 0, put = 0, had = 0;
  const names = [...new Map(files.map((f) => [f.sha256, f])).values()];
  await each(names, async (f) => {
    if (there.has(f.sha256)) { had++; return; }
    const bytes = clean(game, f);
    const br = await pack(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: windowOf(bytes.length), [constants.BROTLI_PARAM_SIZE_HINT]: bytes.length } });
    const packed = br.length <= bytes.length * 0.9, body = packed ? br : bytes;
    raw += bytes.length; sent += body.length;
    if (!s3) return;
    if (await s3.put(f.sha256, body, { ifAbsent: true, headers: { 'cache-control': CACHE, ...(packed ? { 'content-encoding': 'br' } : {}) } }) === null) had++;
    else put++;
  });
  log(`${files.length} files of the manifest (${kinds.join(', ')}), ${names.length} objects: ${mb(raw)}, ${mb(sent)} packed`);
  log(s3 ? `uploaded ${put} to ${bucket}; ${had} were there already` : `the dry run: nothing was uploaded to ${bucket} (--upload does it)`);
  return { files: files.length, objects: names.length, raw, sent, put, had };
}

// What a page would get from the address: every file's bytes, the CORS header for the origin, and how long it may be kept.
export async function check({ base, kinds, origin = 'https://cm0102.app', manifest = MANIFEST, log = console.log }) {
  const files = wanted(kinds, manifest), bad = [];
  let raw = 0, sent = 0, packed = 0;
  await each(files, async (f) => {
    const say = (why) => { bad.push(`${f.path}: ${why}`); };
    try {
      const r = await fetch(`${base.replace(/\/+$/, '')}/${f.sha256}`, { headers: { origin, 'accept-encoding': 'br' }, signal: AbortSignal.timeout(60000) });
      const b = Buffer.from(await r.arrayBuffer()), allow = r.headers.get('access-control-allow-origin');
      if (r.status !== 200) { say(`HTTP ${r.status}`); return; }
      if (b.length !== f.size || sha256(b) !== f.sha256) say('wrong bytes');
      if (allow !== '*' && allow !== origin) say(`no CORS for ${origin} (${allow})`);
      if (r.headers.get('cache-control') !== CACHE) say(`Cache-Control is ${r.headers.get('cache-control')}`);
      raw += f.size; sent += Number(r.headers.get('content-length')) || 0;
      if (r.headers.get('content-encoding') === 'br') packed++;
    } catch (e) { say(e.cause?.message ?? e.message); }
  });
  for (const b of bad) log(`FAIL ${b}`);
  log(`${files.length} files, ${mb(raw)}, ${mb(sent)} on the way, ${packed} packed (br)`);
  // To a browser that does not take br: an object has one form, so what matters is what comes, not what was asked.
  const one = await fetch(`${base.replace(/\/+$/, '')}/${files[0].sha256}`, { headers: { origin, 'accept-encoding': 'identity' } }).then(async (r) => { await r.arrayBuffer(); return r.headers.get('content-encoding') ?? 'not packed'; }, (e) => e.message);
  log(`asked for without br, ${files[0].path} comes: ${one}`);
  log(bad.length ? `${bad.length} faults` : 'all ok');
  return bad;
}

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--upload') { out.upload = true; continue; }
    const key = /^--(game|kinds|bucket|check|origin|key-file)$/.exec(argv[i])?.[1];
    if (!key || argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`not known, or without its value: ${argv[i]}`);
    out[key] = argv[++i];
  }
  if (!out.kinds) throw new Error('--kinds is needed, e.g. --kinds wav');
  out.kinds = out.kinds.toLowerCase().split(/[,-]/);
  if (!out.check && !out.game) throw new Error('--game <the clean files> is needed');
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const o = args(process.argv.slice(2));
    if (o.check) process.exitCode = (await check({ ...o, base: o.check })).length ? 1 : 0;
    else await publish({ ...o, game: resolve(o.game), env: { ...process.env, ...(o['key-file'] ? keyIn(o['key-file']) : {}) } });
  } catch (e) { console.error(`public-files: ${e.message}`); process.exitCode = 1; }
}
