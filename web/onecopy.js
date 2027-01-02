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
// browser's estimate whether there is room for all of them; anything unclear, or no answer in ms, is 'default', as before.
export async function fetchModes(cache, files, { estimate = () => globalThis.navigator?.storage?.estimate?.(), ms = 3000 } = {}) {
  const usual = () => 'default';
  if (!cache || !files.length) return usual;
  const within = (p) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('no answer')), ms); })]);
  const wanted = files.reduce((n, f) => n + f.size, 0), est = await within(Promise.resolve().then(estimate)).catch(() => null);
  if (!(est?.quota - est?.usage > wanted + TRY)) return usual;
  let large = false;
  if (files.some((f) => f.size > BIG)) {
    try { await within(cache.put(TRY_URL, piece())); large = true; } catch { /* refused */ }
    await within(cache.delete(TRY_URL)).catch(() => {});
  }
  return (f) => (f.size <= BIG || large ? 'no-store' : 'default');
}

// A game file in the mode of fetchModes. no-store does not look into the HTTP cache either, and a player of the page before 27 December 2026
// has the files there (review C603): so that copy is asked first, but not when the file is asked for again, as it may be the bad one.
export async function fetchGame(url, mode, { signal, again = false, get = (...a) => fetch(...a) } = {}) {
  if (mode === 'no-store' && !again) {
    const r = await get(url, { signal, cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null);
    if (r?.ok) return Object.assign(r, { fromHere: true });      // no download, but where the browser asks the server (publicfiles.js ours)
  }
  return get(url, { signal, cache: mode });
}
