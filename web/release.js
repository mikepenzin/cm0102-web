// A new version (web/README.md, "A new version"): the server names its release (/version.json: the page files and the
// engines it serves), and a page that runs an older one says so, with a button in the bar that loads the new one the
// way Restart Game does (the saves go to the browser's storage first). It never loads the page by itself: a player in
// the middle of a match or a transfer decides when. The page asks every RELEASE_EVERY_MS and when it comes back into
// view (a phone that slept, a tab left for the night).
export const RELEASE_EVERY_MS = 10 * 60000;

const fromServer = async () => {
  const r = await fetch('/version.json', { cache: 'no-store' });
  return r.ok ? r.json() : null;
};

// current: the release this page started with (files.json); onNew(release): once, when the server has another one.
export function watchRelease({ current, onNew, get = fromServer, everyMs = RELEASE_EVERY_MS }) {
  let told = false;
  async function check() {
    if (told || !current) return;
    try {
      const v = await get();
      if (v?.release && v.release !== current && !told) { told = true; onNew(v.release); }
    } catch { /* no connection now: the next time */ }
  }
  const timer = setInterval(check, everyMs);
  const onVisible = () => { if (!document.hidden) check(); };
  document.addEventListener('visibilitychange', onVisible);
  return { check, stop() { clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); } };
}

// A start whose game files do not match this page's list (a size other than files.json gives): a page from the service
// worker's kept copy (sw.js, a server that did not answer in 6 s, as a machine waking after a deploy) runs an older
// release than the server, whose /game/ files are the new ones, and no retry could help (7 December 2026: names.tsv
// "261848 of 261854 bytes", after the 0.8.1 deploy). When the server has another release, the page loads again once,
// from the server; not again for STALE_MS, so a server that keeps disagreeing with itself gives the error, not a loop.
export const STALE_KEY = 'cm0102-stale-reload';
const STALE_MS = 10 * 60000;
export async function reloadForNewer({ current, get = fromServer, reload = () => location.reload(), store = globalThis.sessionStorage, now = Date.now() }) {
  if (!current || !store) return false;
  try { if (now - Number(store.getItem(STALE_KEY) ?? -Infinity) < STALE_MS) return false; } catch { return false; }
  let v = null;
  try { v = await get(); } catch { return false; }
  if (!v?.release || v.release === current) return false;
  try { store.setItem(STALE_KEY, String(now)); } catch { return false; }   // no guard against a loop: no reload
  reload();
  return true;
}
