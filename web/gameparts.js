// The large game files (language.ldb, 195 MB; staff.dat, 37 MB) in the browser's cache as parts.
//
// With less than about 4 GB of free disk Chrome's cache takes no file of 12 MB or more ("Cache.put() encountered a network
// error"), nor does its database take one as a Blob; it takes the same bytes in parts of 4 MB, down to 1 GB free
// (docs/research/2026-12-26-large-files-kept.md). Such a browser downloaded the 233 MB again at every visit and held them in the
// tab's memory. Now every browser gets them in parts. A copy that an earlier visit kept whole stays and is used as it is.
// The parts lie in the same cache under the file's address with &part=<n>. A file is kept when all its parts are.
import { PartsFile, isChromium } from './partsfile.js';

export const BIG = 8 << 20;                         // a file larger than this goes in parts
export const PART = 4 << 20;
const partUrl = (url, i) => `${url}${url.includes('?') ? '&' : '?'}part=${i}`;
const partUrls = (url, size) => Array.from({ length: size > BIG ? Math.ceil(size / PART) : 0 }, (_, i) => partUrl(url, i));
// The addresses that a file of the list may lie under.
export const wantedUrls = (url, size) => [url, ...partUrls(url, size)];

const fromCache = (e) => Object.assign(e ?? new Error('Cache.put failed'), { fromCache: true });
const dropParts = (cache, url, size) => Promise.all(partUrls(url, size).map((u) => cache.delete(u).catch(() => false)));

export async function bigKept(cache, url, size) {
  if (await cache.match(url)) return true;
  const parts = partUrls(url, size);
  // The last one first: it is stored last, so a download that was cut has none.
  for (const u of parts.reverse()) if (!await cache.match(u)) return false;
  return parts.length > 0;
}

// The kept file, to read: a Blob, or in Chromium its parts (partsfile.js). null: not kept, or not all of it.
export async function keptFile(cache, url, size) {
  const whole = await cache?.match(url);
  if (whole) return whole.blob();
  const urls = cache ? partUrls(url, size ?? 0) : [];
  if (!urls.length || !await cache.match(urls.at(-1))) return null;
  const blobs = await Promise.all(urls.map(async (u) => (await cache.match(u))?.blob()));
  if (blobs.some((b, i) => b?.size !== Math.min(PART, size - i * PART))) return null;
  return isChromium(globalThis.navigator?.userAgent) ? new PartsFile(blobs) : new Blob(blobs);
}

// A body into parts as it comes, 4 MB of it in memory at a time. Gives the bytes that came: another number than size, and nothing is
// kept. Throws the cache's refusal marked fromCache, or the body's own error; then nothing is kept either.
export async function keepStream(cache, url, body, size, onBytes = () => {}) {
  const reader = body.getReader(), urls = partUrls(url, size);
  let buf = new Uint8Array(PART), fill = 0, n = 0, got = 0;
  const flush = async () => {
    if (n < urls.length) await cache.put(urls[n], new Response(buf.slice(0, fill))).catch((e) => { throw fromCache(e); });
    n++; fill = 0;
  };
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      onBytes(value.length);
      for (let at = 0; at < value.length;) {
        const take = Math.min(PART - fill, value.length - at);
        buf.set(value.subarray(at, at + take), fill);
        fill += take; at += take;
        if (fill === PART) await flush();
      }
    }
    if (fill) await flush();
  } catch (e) {
    reader.cancel().catch(() => {});
    await dropParts(cache, url, size);
    throw e;
  }
  if (got === size) await cache.delete(url); else await dropParts(cache, url, size);
  return got;
}

// The same for a file that is in memory: the parts, one at a time.
export async function keepBytes(cache, url, bytes) {
  try {
    for (const [i, u] of partUrls(url, bytes.length).entries()) await cache.put(u, new Response(bytes.slice(i * PART, (i + 1) * PART)));
  } catch (e) { await dropParts(cache, url, bytes.length); throw fromCache(e); }
  await cache.delete(url);
}

// A body into memory, at most size bytes and one piece more: more or fewer than size came when the length says so.
export async function readWhole(body, size) {
  const out = new Uint8Array(size), reader = body.getReader();
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return at === size ? out : out.slice(0, at);
    if (at + value.length > size) { reader.cancel().catch(() => {}); return new Uint8Array(size + 1); }
    out.set(value, at); at += value.length;
  }
}

// Bytes in memory, read like a Blob (size, slice, arrayBuffer, stream), for a browser with no room to make one.
export class BytesFile {
  constructor(bytes) { this.bytes = bytes; }
  get size() { return this.bytes.length; }
  slice(a, b) { return new BytesFile(this.bytes.subarray(a, b)); }
  async arrayBuffer() { return this.bytes.slice().buffer; }
  stream() {
    let at = 0;
    return new ReadableStream({ pull: (c) => { if (at >= this.size) c.close(); else { c.enqueue(this.bytes.slice(at, at + PART)); at += PART; } } }, { highWaterMark: 0 });
  }
}

// A file kept whole needs no parts (a page from before parts stored it beside them).
export async function noDoubles(cache, url, size) {
  if (await cache.match(url)) await dropParts(cache, url, size);
}

// The file out of the cache, in both forms. true: something was there.
export async function dropFile(cache, url, size) {
  return (await Promise.all(wantedUrls(url, size).map((u) => cache.delete(u).catch(() => false)))).some(Boolean);
}
