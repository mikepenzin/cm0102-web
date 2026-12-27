// One copy of a game file on the disk (docs/research/2026-12-27-one-copy-on-disk.md). The page keeps the game files in its own cache, and the
// browser's HTTP cache kept each a second time, about 470 MB: a download with cache: 'no-store' leaves that copy out. Only for a file
// that the page's cache is going to keep: where it refuses one, the second copy is what saves the next visit's download.
export const BIG = 8 << 20;                            // Chrome with less than about 4 GB of free disk keeps no download of 12 MB or more
const TRY = 16 << 20, TRY_URL = '/__room';
// As a download comes, piece by piece: Chrome takes the same bytes when it has them all at once, and refuses the stream.
const piece = () => {
  let left = TRY >> 20;
  return new Response(new ReadableStream({ pull(c) { if (left-- > 0) c.enqueue(new Uint8Array(1 << 20)); else c.close(); } }));
};

// files: the ones to download now. Gives (file) => the cache mode of its fetch. A piece of 16 MB says whether large files are kept, the
// browser's estimate whether there is room for all of them; anything unclear is 'default', as before.
export async function fetchModes(cache, files, { estimate = () => globalThis.navigator?.storage?.estimate?.() } = {}) {
  const usual = () => 'default';
  if (!cache || !files.length) return usual;
  const wanted = files.reduce((n, f) => n + f.size, 0), est = await Promise.resolve().then(estimate).catch(() => null);
  if (!(est?.quota - est?.usage > wanted + TRY)) return usual;
  let large = false;
  if (files.some((f) => f.size > BIG)) {
    try { await cache.put(TRY_URL, piece()); large = true; } catch { /* refused */ }
    await cache.delete(TRY_URL).catch(() => {});
  }
  return (f) => (f.size <= BIG || large ? 'no-store' : 'default');
}
