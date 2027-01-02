// The packed (brotli) copies of the files a player downloads: how they are made, and a folder that keeps them by the contents of
// their file, so that a copy is made once. Quality 11 takes some minutes for the whole game, and each cloud deploy stages into an
// empty folder (cloud-deploy.sh), so without it every deploy would take them again.
//
//   node web/deploy/packs.mjs --name                    how this version packs (PACKING)
//   node web/deploy/packs.mjs --take <folder> <packs>   takeSent: cloud-deploy.sh, after its downloads
//   node web/deploy/packs.mjs --unlisted <manifest>     the files cloud-deploy.sh takes though files.json does not name them
//
// The folder: <packs>/<PACKING>/<sha256 of the file>.br, or .none (empty) for a file that does not pack. Another way of packing has a
// folder of its own, so PACKING changes with any setting below.
import { copyFileSync, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { constants, createBrotliCompress, createBrotliDecompress } from 'node:zlib';
import { unusedFile } from '../gamefiles.js';

const KEEP_BR = 0.9;          // a packed copy is kept when it is at most 90% of the file
const KEEP_DAYS = 30;         // a kept copy that no stage used for so long goes
export const PACKING = `brotli-q11-w24-keep${KEEP_BR * 100}`;

// The window: as large as the file, 16 MB at most, the largest that every browser unpacks (RFC 7932; more is another format). A
// browser takes up to that much memory for it while the file comes, so no more than the file needs.
export const windowOf = (size) => Math.min(constants.BROTLI_MAX_WINDOW_BITS, Math.max(16, Math.ceil(Math.log2(size + 16))));

export const packFile = (from, to) => {
  const { size } = statSync(from);
  return pipeline(createReadStream(from), createBrotliCompress({ params: { [constants.BROTLI_PARAM_QUALITY]: 11,
    [constants.BROTLI_PARAM_LGWIN]: windowOf(size), [constants.BROTLI_PARAM_SIZE_HINT]: size } }), createWriteStream(to));
};

async function shaOf(file, ...unpack) {
  const h = createHash('sha256');
  await pipeline(createReadStream(file), ...unpack, h);
  return h.digest('hex');
}
const unpacksTo = async (br, sha) => { try { return await shaOf(br, createBrotliDecompress()) === sha; } catch { return false; } };

// A file under its own name only when it is whole.
function put(from, to) {
  copyFileSync(from, `${to}.part`);
  renameSync(`${to}.part`, to);
}

// The packed copy of a file beside it (<file>.br), or none when it does not pack: from the kept ones, else made. What is put there
// was unpacked and is the file to the byte. true: it was made now.
async function packOne(file, { packs, pack }) {
  const sha = await shaOf(file), br = `${file}.br`, part = `${br}.part`;
  const kept = packs && join(packs, PACKING, `${sha}.br`), none = packs && join(packs, PACKING, `${sha}.none`);
  const used = (f) => utimesSync(f, new Date(), new Date());
  if (packs && existsSync(none)) { used(none); rmSync(br, { force: true }); return false; }
  if (packs && existsSync(kept)) {
    if (await unpacksTo(kept, sha)) { used(kept); put(kept, br); return false; }
    rmSync(kept);
  }
  await pack(file, part);
  if (!await unpacksTo(part, sha)) throw new Error(`${file}: its packed copy does not unpack to it`);
  if (packs) mkdirSync(join(packs, PACKING), { recursive: true });
  if (statSync(part).size > statSync(file).size * KEEP_BR) {
    rmSync(part); rmSync(br, { force: true });
    if (packs) writeFileSync(none, '');
  } else {
    renameSync(part, br);
    if (packs) put(br, kept);
  }
  return true;
}

// The packed copies of these files. atOnce: a core is left free, and no more than four (Node packs on four threads; each large file takes
// some hundred MB of memory). The largest first, as the language database alone takes a minute.
export async function packAll(files, { packs = null, pack = packFile, atOnce = Math.min(4, Math.max(1, availableParallelism() - 1)) } = {}) {
  const left = files.map((f) => [f, statSync(f).size]).sort((a, b) => b[1] - a[1]).map(([f]) => f);
  let made = 0, reused = 0;
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let f; (f = left.shift());) try { if (await packOne(f, { packs, pack })) made++; else reused++; } catch (e) { left.length = 0; throw e; }
  }));
  return { made, reused };
}

// Kept copies that no stage used for KEEP_DAYS.
export function tidyPacks(packs, now = Date.now()) {
  const dir = join(packs, PACKING);
  if (!existsSync(dir)) return;
  for (const n of readdirSync(dir)) if (/^[0-9a-f]{64}\.(br|none)(\.part)?$/.test(n) && now - statSync(join(dir, n)).mtimeMs > KEEP_DAYS * 86400e3) rmSync(join(dir, n));
}

// The files of a site that packs as this version does (files.json packing), as it sent them: <file>.sent-br packed, <file>.sent-plain
// not. Each becomes the file, and its packed copy is kept for the stage. One that came plain the stage tries to pack itself: a network on the
// way may have unpacked it (review C657), and the few that do not pack take it seconds.
export async function takeSent(folder, packs) {
  const dir = join(packs, PACKING), n = { br: 0, plain: 0 };
  mkdirSync(dir, { recursive: true });
  const names = readdirSync(folder, { recursive: true }).map(String);
  for (const name of names) {
    const how = /^(.+)\.sent-(br|plain)$/.exec(name);
    if (!how) continue;
    const sent = join(folder, name), file = join(folder, how[1]);
    if (how[2] === 'br') {
      await pipeline(createReadStream(sent), createBrotliDecompress(), createWriteStream(`${file}.part`));
      renameSync(`${file}.part`, file);
      put(sent, join(dir, `${await shaOf(file)}.br`));
      rmSync(sent);
    } else renameSync(sent, file);
    n[how[2]]++;
  }
  return n;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [what, folder, packs] = process.argv.slice(2);
  if (what === '--name') console.log(PACKING);
  else if (what === '--take' && folder && packs) {
    const n = await takeSent(resolve(folder), resolve(packs));
    console.log(`${n.br} packed copies taken as the site sent them, ${n.plain} files came plain: the stage tries them`);
  } else if (what === '--unlisted' && folder) {
    // The unused files (gamefiles.js) as the site serves them, which files.json does not name: [{ path, v, size }], of the manifest.
    console.log(JSON.stringify(readFileSync(folder, 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('\t'))
      .filter(([, , path]) => unusedFile(path)).map(([sha, size, path]) => ({ path, v: sha.slice(0, 16), size: Number(size) }))));
  } else { console.error('usage: packs.mjs --name | --take <folder> <packs> | --unlisted <manifest>'); process.exit(2); }
}
