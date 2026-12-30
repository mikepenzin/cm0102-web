// Which errors of a game file's download are a dropped connection, so the page asks for the file again
// (loader.js, download): fetch's TypeError, an error marked again (a short body, a server error), and the browser's
// cache refusing a body that broke on the way ("Cache.put() encountered a network error", a DOMException named
// NetworkError: an Android phone's start stopped on it, 26 November 2026). A stop the player asked for never is.
export function retryable(e) {
  if (!e || e.name === 'AbortError') return false;
  return e instanceof TypeError || e.again === true || e.name === 'NetworkError';
}

// Whether something between the browser and the server may have stopped the file, not only a dropped connection: an antivirus
// program or a work or school network that lets no program files through (Edge and Chrome on Windows, 28 December 2026:
// HTTP 403, which the server sends for a game file only on the preview, to who may not play there, and "network error" on the .exe only). e.path: the file's.
export const stoppedOnTheWay = (e) => { const said = String(e?.message ?? ''); return /: HTTP 403$/.test(said) || (/\.(exe|dll)$/i.test(e?.path ?? '') && !/: HTTP \d+$/.test(said)); };

// A lazy game file's Blob when the game opens it (loader.js, install). Safari's cache storage can fail a read with
// "Internal error" after the browser closed its storage: the open then failed, and the game stopped on its own error for
// the file it could not read ("match_events..cpp 3268", events_<lang>.cfg; two reports of an iPhone, 2 December 2026).
// So a failed read opens the cache again (reopen) and tries once more, and a file still not read comes from the server
// (get, as fetch) and goes back in the cache. When that fails too it throws the error of a file the cache lost.
// The server sends the file it has now, whatever version the address asks for: after a deploy, a tab opened before it
// would get (and keep under its own version's address) another version's data. So a file whose version (X-CM-Version)
// or size (the page's list) is not this page's is neither taken nor kept: the player loads the page again.
// io: { cache(), reopen(), get(url), log(text) }; size: the file's size in the page's list. fresh: the Blob given before
// failed at a read (vault.js readForGame: WebKit's NotFoundError after the browser closed its storage, an iPad, 7 December
// 2026), so the file comes from the server, not the cache, and replaces the cache's copy.
// limitMs (the Asyncify engine, vault.js WAIT_LIMIT): the longest wait for the browser's cache, which then counts as one
// that failed. Only the cache: a download from the server may take as long as it takes (195 MB of language.ldb on
// mobile data; review C74, 8 December 2026).
export async function gameFileBlob(io, url, path, size = null, { fresh = false, limitMs = 0 } = {}) {
  // A wait for the cache, under limitMs when there is one: past it, the wait fails as a cache that failed would.
  const capped = (p) => {
    if (!limitMs) return p;
    let timer;
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`the cache took more than ${limitMs / 1000} s`)), limitMs); });
    return Promise.race([p, late]).finally(() => clearTimeout(timer));
  };
  // null too for a copy cut short: the start knows only that the cache lists the file (loader.js inCache).
  const fromCache = (cache) => capped((async () => {
    const r = await cache?.match(url), b = r ? await r.blob() : null;
    if (!b || size === null || b.size === size) return b;
    io.log(`page: the browser's cache has ${b.size} of ${size} bytes of the game file ${path}: it comes from the server`);
    return null;
  })());
  if (!fresh) try {
    const b = await fromCache(io.cache());
    if (b) return b;
  } catch (e) {
    io.log(`page: the browser's cache did not give the game file ${path} (${e?.message ?? e}): it is opened again`);
    try {
      const b = await fromCache(await capped(io.reopen()));   // the open again too (review C75)
      if (b) return b;
    } catch (again) {
      io.log(`page: the browser's cache did not give the game file ${path} again (${again?.message ?? again})`);
    }
  }
  const stale = (why) => {
    io.log(`page: the game file ${path} that came from the server is not this page's (${why}): not taken`);
    return Object.assign(new Error(`the game was updated since this page loaded (${path}): load the page again`),
      { key: 'the game was updated since this page loaded ({path}): load the page again', vars: { path } });
  };
  let b;
  try {
    const r = await io.get(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const want = new URL(url, 'http://x').searchParams.get('v'), sent = r.headers.get('x-cm-version');
    if (want && sent && sent !== want) throw Object.assign(new Error(), { stale: `version ${sent}, not ${want}` });
    b = await r.blob();
    if (size !== null && b.size !== size) throw Object.assign(new Error(), { stale: `${b.size} bytes, not ${size}` });
  } catch (e) {
    if (e?.stale) throw stale(e.stale);
    io.log(`page: the game file ${path} did not come from the server (${e?.message ?? e})`);
    throw Object.assign(new Error(`the browser's cache no longer has the game file ${path}: load the page again`),
      { key: 'the browser\'s cache no longer has the game file {path}: load the page again', vars: { path } });
  }
  io.log(`page: the game file ${path} came from the server again`);
  io.cache()?.put(url, new Response(b)).catch(() => {});
  return b;
}
