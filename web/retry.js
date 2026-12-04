// Which errors of a game file's download are a dropped connection, so the page asks for the file again
// (loader.js, download): fetch's TypeError, an error marked again (a short body, a server error), and the browser's
// cache refusing a body that broke on the way ("Cache.put() encountered a network error", a DOMException named
// NetworkError: an Android phone's start stopped on it, 26 November 2026). A stop the player asked for never is.
export function retryable(e) {
  if (!e || e.name === 'AbortError') return false;
  return e instanceof TypeError || e.again === true || e.name === 'NetworkError';
}

// A lazy game file's Blob when the game opens it (loader.js, install). Safari's cache storage can fail a read with
// "Internal error" after the browser closed its storage: the open then failed, and the game stopped on its own error for
// the file it could not read ("match_events..cpp 3268", events_<lang>.cfg; two reports of an iPhone, 2 December 2026).
// So a failed read opens the cache again (reopen) and tries once more, and a file still not read comes from the server
// (get, as fetch) and goes back in the cache. When that fails too it throws the error of a file the cache lost.
// io: { cache(), reopen(), get(url), log(text) }.
export async function gameFileBlob(io, url, path) {
  const fromCache = async (cache) => {
    const r = await cache?.match(url);
    return r ? r.blob() : null;
  };
  try {
    const b = await fromCache(io.cache());
    if (b) return b;
  } catch (e) {
    io.log(`page: the browser's cache did not give the game file ${path} (${e?.message ?? e}): it is opened again`);
    try {
      const b = await fromCache(await io.reopen());
      if (b) return b;
    } catch (again) {
      io.log(`page: the browser's cache did not give the game file ${path} again (${again?.message ?? again})`);
    }
  }
  try {
    const r = await io.get(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const b = await r.blob();
    io.log(`page: the game file ${path} came from the server again`);
    io.cache()?.put(url, new Response(b)).catch(() => {});
    return b;
  } catch (e) {
    io.log(`page: the game file ${path} did not come from the server (${e?.message ?? e})`);
    throw Object.assign(new Error(`the browser's cache no longer has the game file ${path}: load the page again`),
      { key: 'the browser\'s cache no longer has the game file {path}: load the page again', vars: { path } });
  }
}
