// Game files from the public address (web/README.md, "Game files from a public address"; the server's setting CM_PUBLIC_FILES, off by
// default). files.json then names the address (publicFiles) and gives the files that are there their whole sha256, which is their name
// there. Without the setting nothing here asks for anything.
//
// The address has no version of ours to tell (retry.js, X-CM-Version), so a file counts only once its size and its sha256 are the
// list's. Anything else gives null, and the page asks our own server as it always did: the player sees nothing of it.
const WINDOW_MS = 6000;                                // each window must bring LEAST bytes, the first one the answer too
const LEAST = 16 << 10;                                // under 3 KB/s: no connection on which someone downloads the game
const SLOWER = 4;                                      // this many times slower than our own server in this visit: our server
const ENOUGH = 1 << 20;                                // of ours, before the two are compared: a few small files say little
const WRONG = 3;                                       // files not there or not right, until the address is left alone

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const failed = (why, off) => Object.assign(new Error(why), { why, off });

export function createPublicFiles(info, { get = (...a) => fetch(...a), log = () => {}, subtle = globalThis.crypto?.subtle ?? null, windowMs = WINDOW_MS } = {}) {
  const base = subtle && typeof info?.publicFiles === 'string' ? info.publicFiles.replace(/\/+$/, '') : null;
  const reasons = {}, open = new Set();
  let taken = 0, back = 0, wrong = 0, off = false, ourBytes = 0, ourMs = 0;

  async function fromThere(f, { signal, mode, onBytes }) {
    const stop = new AbortController(), theirs = () => stop.abort();
    let got = 0, since = 0, late = null;
    signal?.addEventListener('abort', theirs);
    // Ends this file's download: late is why. Not only by the signal: the read below must end also where a browser does not heed it.
    let no; const ended = new Promise((_, r) => { no = r; }); ended.catch(() => {});
    const end = (e) => { late ??= e; stop.abort(); no(late); };
    open.add(end);
    const timer = setInterval(() => {
      const least = Math.max(LEAST * windowMs / WINDOW_MS, ourBytes > ENOUGH ? ourBytes / ourMs * windowMs / SLOWER : 0);
      if (got - since < least) end(failed('slow', true)); else since = got;
    }, windowMs);
    try {
      const r = await Promise.race([ended, get(`${base}/${f.sha256}`, { signal: stop.signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: mode })]);
      if (!r.ok) throw failed(`HTTP ${r.status}`, r.status === 429 || r.status >= 500);
      const buf = new Uint8Array(f.size), reader = r.body?.getReader();
      while (reader) {
        const { done, value } = await Promise.race([ended, reader.read()]);
        if (done) break;
        if (got + value.length > f.size) throw failed('wrong size', false);
        buf.set(value, got);
        got += value.length;
        onBytes(value.length);
      }
      if (got !== f.size) throw failed('wrong size', false);
      if (hex(await subtle.digest('SHA-256', buf)) !== f.sha256) throw failed('wrong bytes', false);
      return buf;
    } catch (e) {
      if (got) onBytes(-got);
      if (signal?.aborted) throw new DOMException('The download was stopped.', 'AbortError');
      throw late ?? (e.why ? e : failed('not reached', true));
    } finally {
      clearInterval(timer);
      open.delete(end);
      signal?.removeEventListener('abort', theirs);
      stop.abort();                                    // the rest of a body that is not wanted
    }
  }

  // Whether the browser looks into its HTTP cache alone when it is asked to. WebKit of Playwright on Linux asks the server, which would then
  // give every file itself: a name that no server has tells, by its 404.
  let looking = null;
  const looks = () => (looking ??= get(`/game/none?v=${Math.random().toString(36).slice(2)}`, { cache: 'only-if-cached', mode: 'same-origin' }).then((r) => r.status !== 404, () => true));
  const note = (why) => { back++; reasons[why] = (reasons[why] ?? 0) + 1; return null; };
  return {
    // The file as a Response, or null: our server is asked. A Response with counted = true is whole and right, and its bytes went to
    // onBytes already. What the browser's HTTP cache has of our own address comes first (onecopy.js): no one downloads a file again.
    async take(f, url, { signal, mode = 'default', onBytes = () => {} } = {}) {
      if (!base || !f.sha256) return null;
      if (signal?.aborted) throw new DOMException('The download was stopped.', 'AbortError');
      if (await looks()) {
        const here = await get(url, { signal, cache: 'only-if-cached', mode: 'same-origin' }).catch(() => null);
        if (here?.ok) return here;
      } else if (mode !== 'no-store') return null;     // its HTTP cache may have the file, and only a usual request tells
      if (signal?.aborted) throw new DOMException('The download was stopped.', 'AbortError');
      if (off) return note('left alone');
      try {
        const buf = await fromThere(f, { signal, mode, onBytes });
        taken++;
        return Object.assign(new Response(buf, { headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(f.size) } }), { counted: true });
      } catch (e) {
        if (!e.why) throw e;
        if (!off) log(`page: ${f.path} did not come from the public address (${e.why}): our server is asked`);
        if (!off && (e.off || ++wrong >= WRONG)) {
          off = true;
          log('page: the public address is left alone for this visit');
          if (e.off) for (const end of [...open]) end(failed(e.why, true));
        }
        return note(e.why);
      }
    },
    // What our own server sent (the bytes on the way, packed), and in which time: the address must not be much slower.
    ours(bytes, ms) { ourBytes += bytes; ourMs += ms; },
    // For the log: totals, no file's name. null: the public address was not in use, or no file was to come.
    summary() {
      if (!base || !(taken + back)) return null;
      const why = Object.entries(reasons).map(([k, n]) => `${k}: ${n}`).join(', ');
      return `page: the public address: ${taken} file${taken === 1 ? '' : 's'} from there, ${back} from our server${why ? ` (${why})` : ''}`;
    },
  };
}
