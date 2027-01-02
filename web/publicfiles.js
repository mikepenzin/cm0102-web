// Game files from the public address (web/README.md, "Game files from a public address"; the server's setting CM_PUBLIC_FILES, off by
// default). files.json then names the address (publicFiles) and gives the files that are there their whole sha256, which is their name
// there. Without the setting nothing here asks for anything.
//
// The address has no version of ours to tell (retry.js, X-CM-Version), so a file counts only once its size and its sha256 are the
// list's. Anything else gives null, and the page asks our own server as it always did: the player sees nothing of it.
const WINDOW_MS = 6000;                                // each window must bring LEAST bytes, the first one the answer too
const LOOK_MS = 1500;                                  // the browser's own cache answers at once; longer: it asked the server (C665)
const LEAST = 16 << 10;                                // under 3 KB/s: no connection on which someone downloads the game
const SLOWER = 4;                                      // this many times slower than our own server in this visit: our server
const ENOUGH = 1 << 20;                                // of ours, before the two are compared: a few small files say little
const LARGE = 64 << 10;                                // on the way: a smaller file is mostly waiting, and says nothing of the rate
const TWICE = 2;                                       // over all files that came from there: more than twice our own server's time for the
                                                       // same files is time lost; WINDOW_MS of it, added up, and our server sends the rest
const WRONG = 3;                                       // files not there or not right, until the address is left alone

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const stopped = () => new DOMException('The download was stopped.', 'AbortError');
const failed = (why, off) => Object.assign(new Error(why), { why, off });

export function createPublicFiles(info, { get = (...a) => fetch(...a), log = () => {}, subtle = globalThis.crypto?.subtle ?? null, windowMs = WINDOW_MS, lookMs = LOOK_MS } = {}) {
  const base = subtle && typeof info?.publicFiles === 'string' ? info.publicFiles.replace(/\/+$/, '') : null;
  const reasons = {}, open = new Set();
  let taken = 0, back = 0, wrong = 0, off = false;
  // Our own server: the bytes on the way and the time of its large files' bodies; how long it takes to answer, over all files.
  let ourBytes = 0, ourMs = 0, ourWait = 0, ourFiles = 0;
  const came = [];                                     // the files from there: { wire, ms }, the waiting included
  // Review C659: files that each come within the window, but much later than ours would. Worked out anew each time: our server's
  // figures may come after the first files from there.
  function slower() {
    if (ourBytes <= ENOUGH) return false;
    let lost = 0;
    for (const { wire, ms } of came) {
      lost = Math.max(0, lost + ms - TWICE * (ourWait / ourFiles + wire * ourMs / ourBytes));
      if (lost > windowMs) return true;
    }
    return false;
  }

  async function fromThere(f, { signal, mode, onBytes }) {
    const stop = new AbortController(), from = performance.now();
    let got = 0, since = 0, late = null, packed = 1;     // packed: its bytes on the way for each byte of the file
    // Ends this file's download: late is why. Not only by the signal: the read below must end also where a browser does not heed it.
    let no; const ended = new Promise((_, r) => { no = r; }); ended.catch(() => {});
    const end = (e) => { late ??= e; stop.abort(); no(late); };
    const theirs = () => end(stopped());
    signal?.addEventListener('abort', theirs);
    open.add(end);
    let timer = setInterval(() => {
      const least = Math.max(LEAST * windowMs / WINDOW_MS, ourBytes > ENOUGH ? ourBytes / ourMs * windowMs / SLOWER : 0);
      if (got - since < least / packed) end(failed('slow', true)); else since = got;
    }, windowMs);
    try {
      const r = await Promise.race([ended, get(`${base}/${f.sha256}`, { signal: stop.signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: mode })]);
      if (!r.ok) throw failed(`HTTP ${r.status}`, r.status === 429 || r.status >= 500);
      const length = Number(r.headers.get('content-length'));      // a page may read it also from another address; none: as if not packed
      if (length > 0 && length < f.size) packed = length / f.size;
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
      const ms = performance.now() - from;
      clearInterval(timer);                            // it is here: what is left is the check, which has a window of its own
      timer = setTimeout(() => end(failed('not checked in time', true)), windowMs);
      if (hex(await Promise.race([ended, subtle.digest('SHA-256', buf)])) !== f.sha256) throw failed('wrong bytes', false);
      came.push({ wire: f.size * packed, ms });
      return buf;
    } catch (e) {
      if (got) onBytes(-got);
      if (signal?.aborted) throw stopped();
      throw late ?? (e.why ? e : failed('not reached', true));
    } finally {
      clearInterval(timer); clearTimeout(timer);
      open.delete(end);
      signal?.removeEventListener('abort', theirs);
      stop.abort();                                    // the rest of a body that is not wanted
    }
  }

  // What the browser's HTTP cache has for url: the Response, null (nothing), or LATE: no answer within lookMs, and the request is ended.
  // A stop ends the wait at once. Neither waits for a browser that does not heed its signal.
  const LATE = {};
  const look = (url, signal) => new Promise((ok, no) => {
    const stop = new AbortController();
    let done = false;
    const end = (say, what, keep = false) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (!keep) { signal?.removeEventListener('abort', theirs); stop.abort(); }
      say(what);
    };
    const theirs = () => { end(no, stopped()); stop.abort(); };      // also later, while the page reads the copy's body
    const timer = setTimeout(() => end(ok, LATE), lookMs);
    signal?.addEventListener('abort', theirs, { once: true });
    (async () => get(url, { signal: stop.signal, cache: 'only-if-cached', mode: 'same-origin' }))().then((r) => end(ok, r, r.ok), () => end(ok, null));
  });
  // Whether the browser looks into its HTTP cache alone when it is asked to. WebKit of Playwright on Linux asks the server, which would then
  // give every file itself: a name that no server has tells, by its 404. One answer for the visit, with no file's signal in it: 'yes', 'no',
  // or 'late', and then every file comes from our server as always.
  let looking = null, asksServer = false;
  const unsure = [];                                   // ours() of answers to only-if-cached requests, until it is known whether those are downloads
  const looks = () => (looking ??= look(`/game/none?v=${Math.random().toString(36).slice(2)}`).then((r) => {
    if (r === LATE) return 'late';
    if (r?.status !== 404) return 'yes';
    asksServer = true;
    for (const [bytes, ms, wait] of unsure.splice(0)) count(bytes, ms, wait);
    return 'no';
  }));
  const orStop = (p, signal) => new Promise((ok, no) => {
    const theirs = () => no(stopped());
    signal?.addEventListener('abort', theirs, { once: true });
    p.then(ok, no).finally(() => signal?.removeEventListener('abort', theirs));
  });
  function count(bytes, ms, wait) {
    if (!(bytes > 0)) return;
    ourFiles++; ourWait += wait;
    if (bytes >= LARGE) { ourBytes += bytes; ourMs += ms - wait; }
  }
  const note = (why) => { back++; reasons[why] = (reasons[why] ?? 0) + 1; return null; };
  return {
    // The file as a Response, or null: our server is asked. A Response with counted = true is whole and right, and its bytes went to
    // onBytes already. What the browser's HTTP cache has of our own address comes first (onecopy.js): no one downloads a file again.
    async take(f, url, { signal, mode = 'default', onBytes = () => {} } = {}) {
      if (!base || !f.sha256) return null;
      if (signal?.aborted) throw stopped();
      const how = await orStop(looks(), signal);
      if (signal?.aborted) throw stopped();            // also between the answer and here: a look started now would not hear of it
      if (how === 'late') return note('no answer from the HTTP cache');
      if (how === 'yes') {
        const here = await look(url, signal);
        if (here === LATE) { looking = Promise.resolve('late'); return note('no answer from the HTTP cache'); }
        if (here?.ok) return here;
      } else if (mode !== 'no-store') return null;     // its HTTP cache may have the file, and only a usual request tells
      if (signal?.aborted) throw stopped();
      if (!off && slower()) {                          // the files under way may end: they are on their way, and no byte comes twice
        off = true;
        log('page: the public address is slower than our server: left alone for this visit');
      }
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
    // A file from our own server: its bytes on the way (packed), its time, and how much of that went by before the answer. The address
    // must not be much slower. fromHere: the answer to an only-if-cached request, which is a download only in a browser that asks the server.
    ours(bytes, ms, wait = 0, fromHere = false) {
      if (fromHere && !asksServer) { if (base) unsure.push([bytes, ms, wait]); } else count(bytes, ms, wait);
    },
    // For the log: totals, no file's name. null: the public address was not in use, or no file was to come.
    summary() {
      if (!base || !(taken + back)) return null;
      const why = Object.entries(reasons).map(([k, n]) => `${k}: ${n}`).join(', ');
      return `page: the public address: ${taken} file${taken === 1 ? '' : 's'} from there, ${back} from our server${why ? ` (${why})` : ''}`;
    },
  };
}
