// Cloud saves and data sets straight between the page and the store (cloud.mjs, "direct"; web/README.md, "Cloud saves").
// An upload: the server checks it may go and signs a link (?direct=put), the page sends the file to the store with that
// link, and the server then checks the file and puts it in its place (?direct=done). A download: a link from the
// server (?direct=get), then the store. The files do not pass the server's machine.
//
// When the server has it off it says so ({ direct: false }), and the callers send the file through the server as before.
// When the store does not answer the page (no CORS rules for this site, a network that blocks the store) or refuses a
// link, the page goes through the server for the rest of the visit.

// How long a request may stand still, in ticks of the page's own clock: a phone that sleeps has none meanwhile, so an upload is not given up
// for the time it was asleep. still: an upload of which nothing more goes; answer: the answer, once all is sent, or to a request without a file,
// and the first of an upload to go (before a file the browser asks the store, a preflight, and tells nothing of it: review C606). A browser may
// never end a request whose connection died (Chromium and WebKit both stood for 20 minutes), and every sync waits for the one before it:
// "Saving…" stood until the page was loaded again (27 December 2026).
export const PATIENCE = { tick: 5000, still: 24, answer: 36 };
// Given up: as a lost connection (a TypeError, as fetch says it), so it is tried again.
const stoodStill = () => new TypeError('the connection stood still');
function patience(ticks, giveUp) {
  let left = ticks;
  const t = setInterval(() => { if (--left <= 0) { clearInterval(t); giveUp(); } }, PATIENCE.tick);
  return { more: (n) => { left = n; }, end: () => clearInterval(t) };
}

// A file sent (PUT) with XMLHttpRequest, which tells how it goes (fetch does not): a slow upload goes on as long as something goes. Resolves to a
// Response, as fetch does.
export function sendFile(url, { body, headers = {}, signal } = {}) {
  return new Promise((ok, no) => {
    if (signal?.aborted) { no(signal.reason); return; }
    const x = new XMLHttpRequest();
    const over = (f, v) => { wait.end(); signal?.removeEventListener('abort', stop); f(v); };
    const stop = () => { over(no, signal.reason); x.abort(); };
    const wait = patience(PATIENCE.answer, () => { over(no, stoodStill()); x.abort(); });
    signal?.addEventListener('abort', stop);
    let sent = 0;
    x.open('PUT', url);
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    x.responseType = 'arraybuffer';
    x.upload.onprogress = (e) => { if (e.loaded > sent) { sent = e.loaded; wait.more(e.loaded >= e.total ? PATIENCE.answer : PATIENCE.still); } };
    x.onload = () => {
      const h = new Headers();
      for (const l of x.getAllResponseHeaders().trim().split(/[\r\n]+/)) { const i = l.indexOf(':'); if (i > 0) h.append(l.slice(0, i), l.slice(i + 1).trim()); }
      over(ok, new Response([204, 205, 304].includes(x.status) ? null : x.response, { status: x.status, headers: h }));
    };
    x.onerror = () => over(no, new TypeError('the connection was lost'));
    x.send(body);
  });
}

// fetch for the cloud's requests, none of which waits for ever: a file goes with sendFile, and the headers of any other answer have their time (the
// body of a download is not timed).
export async function request(url, opts = {}) {
  if (opts.method === 'PUT' && opts.body && typeof opts.body !== 'string' && typeof XMLHttpRequest === 'function') return sendFile(url, opts);
  const c = new AbortController(), { signal } = opts, stop = () => c.abort(signal.reason);
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });        // stays for the body
  let late = false;
  const wait = patience(PATIENCE.answer, () => { late = true; c.abort(); });
  try { return await fetch(url, { ...opts, signal: c.signal }); } catch (err) { throw late ? stoodStill() : err; } finally { wait.end(); }
}

let off = false;
const JSON_CHANGE = { 'content-type': 'application/json', 'x-cm': '1' };

function turnOff(log, why) {
  if (!off) log(`page: the cloud store did not answer this page directly (${why}): saves and data sets go through the server`);
  off = true;
}

// url: the API address of the file (/api/saves/<name>); body: the Blob or bytes to send; fields: what the server checks before
// (rawSize, saved); base: the ETag the change is made on, or 'none'; over: it goes over a version of another device. Resolves to null (send it through the server
// instead), or to the answer the caller reads as the server's own: the last step's, or the first's when the server
// refused the upload (409 changed, 507 full, 413, 401...). A store that failed (500 and up) gives its answer: try again.
export async function upDirect({ url, body, fields = {}, base, over = false, mine = null, signal, log = () => {}, send = request }) {
  if (off) return null;
  const ask = await send(`${url}?direct=put`, { method: 'POST', signal, headers: JSON_CHANGE,
    body: JSON.stringify({ ...fields, size: body.size ?? body.byteLength, base }) });
  if (!ask.ok) return ask;
  const link = await ask.clone().json();
  if (!link.direct) return null;
  let put;
  try { put = await send(link.url, { method: 'PUT', body, headers: link.headers, signal }); } catch (err) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError') throw err;
    turnOff(log, err.message);
    return null;
  }
  if (put.status >= 500) return put;
  if (!put.ok) { turnOff(log, `HTTP ${put.status}`); return null; }
  return send(`${url}?direct=done`, { method: 'POST', signal, headers: JSON_CHANGE, body: JSON.stringify({ key: link.key, base, ...(over ? { over } : {}), ...(mine ? { mine } : {}) }) });
}

// Resolves to null (get it through the server instead), or { response, etag, saved, sha }: response is the store's answer
// with the file, or the server's when it refused (404, 401...) or the store failed (500 and up: try again).
//
// The bytes are those of the version the link names: its GET carries If-Match with the link's ETag, so a version sent
// by another device between the link and the GET is refused (412) rather than recorded with the older version's ETag
// and fingerprint; a store that does not check If-Match still says the ETag of what it sends (the bucket's CORS rules
// expose ETag), and another one is refused here too. Either way a new link is asked for, at most PINNED_TRIES times.
// Then it is no change on another device: the store refuses the very version it names (27 December 2026: a save stayed out of the cloud at
// every start), and the file comes through the server, whose one GET gives the bytes with their own ETag and fingerprint (cloud.mjs getSave).
// here: the time of the save that it would go over, if any. An older version does not come that way, but { older: true }: the refused pins say that the
// store may be telling of the past, and through the server there is no pin.
export const PINNED_TRIES = 3;
// An ETag for the log: its form (length, quotes, W/) and its start, not all of it.
export const shortTag = (e) => (typeof e === 'string' && e ? `${e.slice(0, 7)}… (${e.length})` : 'none');
export async function downDirect({ url, signal, log = () => {}, send = request, here = 0 }) {
  let saved = null;
  for (let i = 0; i < PINNED_TRIES; i++) {
    if (off) return null;
    const ask = await send(`${url}?direct=get`, { cache: 'no-store', signal });
    if (!ask.ok) return { response: ask };
    const link = await ask.json();
    if (!link.direct) return null;
    saved = Number(link.saved) || null;
    let r;
    try { r = await send(link.url, { cache: 'no-store', signal, headers: link.etag ? { 'If-Match': link.etag } : {} }); } catch (err) {
      if (err.name === 'AbortError' || err.name === 'TimeoutError') throw err;
      turnOff(log, err.message);
      return null;
    }
    const got = r.headers.get('etag');
    if (r.status === 412 || (r.ok && link.etag && got && got !== link.etag)) {
      await r.body?.cancel().catch(() => {});
      log(`page: ${decodeURIComponent(url.split('/').pop())} changed in the cloud while it was fetched: ${i + 1 < PINNED_TRIES ? 'a new link for the version there now' : 'through the server this time'} (HTTP ${r.status}; the link's ETag ${shortTag(link.etag)}, the store's ${shortTag(got)})`);
      continue;
    }
    if (r.status >= 500) return { response: r };
    if (!r.ok) { turnOff(log, `HTTP ${r.status}`); return null; }
    return { response: r, etag: link.etag, saved: link.saved, sha: link.sha ?? null };   // of the version the link is for
  }
  return here && saved && saved < here ? { older: true } : null;
}

export const directOff = () => off;
