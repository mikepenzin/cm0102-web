// A kept file as its stored parts, read like a Blob (size, slice, arrayBuffer, stream) with no Blob made from a stored one.
//
// Chromium ends the whole tab ("Bad blob references in BlobRegistry::Register") when a page joins or cuts a stored Blob whose id
// its browser process does not have at that moment: 9 of 102 loads of a save, 7 to 8 s after the load, and most starts of the vault
// with 60 stored saves in a small test page, also with every handle kept (26 December 2026,
// docs/research/2026-12-26-first-minute-memory.md, section 1). Reading a stored Blob
// whole, or its own stream, asks for no new Blob and never did it. Safari and Firefox read the joined Blob, as before.

// Chrome, Edge, Opera, Samsung Internet, a test's HeadlessChrome; not Chrome on an iPhone (CriOS), which is WebKit.
export const isChromium = (agent) => /Chrome\/\d/.test(agent ?? '');

const WHOLE = 8 << 20;                               // a file stored whole (an older page's upload) and larger than this is cut, not read whole

const lost = () => new DOMException('a stored part of this file cannot be read', 'NotReadableError');

// A part's bytes, or the browser's own error for one whose file is gone or was cut short: a stream only says "network error", or ends early.
async function whole(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (bytes.length !== blob.size) throw lost();
  return bytes;
}

// Is a stored part's file there? By the first bytes of its own stream; throws as whole does. Not by a request for a range of its URL: with
// the file gone, that closed the whole browser (Chromium 159). One cut short can pass here: a read of it says so (whole, stream).
async function there(blob) {
  const r = blob.stream().getReader();
  try { if ((await r.read()).value?.length || !blob.size) return; } catch { /* asked below, for the right error */ } finally { r.cancel().catch(() => {}); }
  if (blob.size > WHOLE) throw lost();
  await whole(blob);
}

export class PartsFile {
  #last;                                             // { k, bytes }: the part read last, shared with every cut of this file
  constructor(blobs, from = 0, to = blobs.reduce((n, b) => n + b.size, 0), last = {}) {
    this.blobs = blobs; this.from = from; this.to = to; this.#last = last;
  }
  get size() { return this.to - this.from; }
  get type() { return ''; }
  slice(a = 0, b = this.size) {
    const n = this.size, clip = (x) => (x < 0 ? Math.max(0, n + x) : Math.min(x, n)), at = clip(a);
    return new PartsFile(this.blobs, this.from + at, this.from + Math.max(at, clip(b)), this.#last);
  }
  // What this file needs of each part: { blob, k, a, b }.
  *#wanted() {
    let start = 0;
    for (const [k, blob] of this.blobs.entries()) {
      const a = Math.max(0, this.from - start), b = Math.min(blob.size, this.to - start);
      if (a < b) yield { blob, k, a, b };
      start += blob.size;
      if (start >= this.to) return;
    }
  }
  async #read({ blob, k, a, b }) {
    if (a === 0 && b === blob.size) return whole(blob);
    if (this.#last.k !== k) {
      if (blob.size > WHOLE) return new Uint8Array(await blob.slice(a, b).arrayBuffer());
      const last = this.#last, bytes = whole(blob);
      last.k = k; last.bytes = bytes;
      bytes.catch(() => { if (last.bytes === bytes) last.k = undefined; });    // asked again at the next read
    }
    return (await this.#last.bytes).subarray(a, b);
  }
  // Are its parts there? The first always, the others until the time until (performance.now()). Throws the browser's error.
  async check(until = Infinity) {
    for (const { blob, k } of this.#wanted()) if (!k || performance.now() < until) await there(blob);
  }
  async arrayBuffer() {
    const all = [...this.#wanted()];
    if (all.length === 1) {                          // the game's reads: a part each, as the browser gave it, not a second copy
      const x = await this.#read(all[0]);
      return x.length === x.buffer.byteLength ? x.buffer : x.slice().buffer;
    }
    const out = new Uint8Array(this.size);
    let at = 0;
    for (const w of all) { const x = await this.#read(w); out.set(x, at); at += x.length; }
    return at === out.length ? out.buffer : out.slice(0, at).buffer;
  }
  stream() {
    const all = this.#wanted();
    let part = null;                                 // a part wanted whole goes as its own stream: { blob, reader, got }
    return new ReadableStream({
      pull: async (c) => {
        for (;;) {
          if (part) {
            const { done, value } = await part.reader.read().catch(() => ({ done: true }));
            if (!done) { part.got += value.length; c.enqueue(value); return; }
            const { blob, got } = part;
            part = null;
            if (got < blob.size) {                   // it broke off
              if (blob.size > WHOLE) throw lost();
              c.enqueue((await whole(blob)).subarray(got));
              return;
            }
          }
          const { value: w, done } = all.next();
          if (done) { c.close(); return; }
          if (w.a === 0 && w.b === w.blob.size) part = { blob: w.blob, reader: w.blob.stream().getReader(), got: 0 };
          else { c.enqueue((await this.#read(w)).slice()); return; }
        }
      },
      cancel: (why) => part?.reader.cancel(why),
    }, { highWaterMark: 0 });
  }
  toString() { throw new TypeError('a kept file read in parts is not a Blob (partsfile.js): take vault.blob for one'); }
}

// What a worker got: a PartsFile comes as plain data.
export const asFile = (x) => (x?.blobs && !(x instanceof PartsFile) ? new PartsFile(x.blobs, x.from, x.to) : x);

// Bytes and pieces of a file, one after the other, as one file to store: a Blob, but parts where a piece is of a kept file.
export const joined = (pieces) => (pieces.some((p) => p instanceof PartsFile) ? new PartsFile(pieces.map((p) => (p instanceof Uint8Array ? new Blob([p]) : p))) : new Blob(pieces));
