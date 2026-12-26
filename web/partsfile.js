// A kept file as its stored parts, read like a Blob (size, slice, arrayBuffer, stream) with no Blob made from a stored one.
//
// Chromium ends the whole tab ("Bad blob references in BlobRegistry::Register") when a page joins or cuts a stored Blob whose id
// its browser process does not have at that moment: 9 of 102 loads of a save, 7 to 8 s after the load, and most starts of the vault
// with 60 stored saves in a small test page, also with every handle kept (26 December 2026,
// docs/research/2026-12-26-first-minute-memory.md, section 1). Reading a stored Blob
// whole, or its own stream, asks for no new Blob and never did it. Safari and Firefox read the joined Blob, as before.

// Chrome, Edge, Opera, Samsung Internet, a test's HeadlessChrome; not Chrome on an iPhone (CriOS), which is WebKit.
export const isChromium = (agent) => /Chrome\/\d/.test(agent ?? '');

const HEAD = 256 << 10;                              // a read that ends this early in a part takes the start of its stream
const WHOLE = 8 << 20;                               // a file stored whole (an older page's upload) and larger than this is cut, not read whole

async function head(blob, n) {
  const r = blob.stream().getReader(), out = new Uint8Array(n);
  let at = 0;
  try {
    while (at < n) {
      const { done, value } = await r.read();
      if (done) break;
      const some = value.subarray(0, n - at);
      out.set(some, at); at += some.length;
    }
  } finally { r.cancel().catch(() => {}); }
  return out.subarray(0, at);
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
    if (a === 0 && b === blob.size) return new Uint8Array(await blob.arrayBuffer());
    if (this.#last.k !== k) {
      if (b <= HEAD && blob.size > HEAD) return (await head(blob, b)).subarray(a);
      if (blob.size > WHOLE) return new Uint8Array(await blob.slice(a, b).arrayBuffer());
      const last = this.#last, bytes = blob.arrayBuffer().then((x) => new Uint8Array(x));
      last.k = k; last.bytes = bytes;
      bytes.catch(() => { if (last.bytes === bytes) last.k = undefined; });    // asked again at the next read
    }
    return (await this.#last.bytes).subarray(a, b);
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
    let part = null;                                 // the reader of a part wanted whole: its own stream, never in memory whole
    return new ReadableStream({
      pull: async (c) => {
        for (;;) {
          if (part) {
            const { done, value } = await part.read();
            if (!done) { c.enqueue(value); return; }
            part = null;
          }
          const { value: w, done } = all.next();
          if (done) { c.close(); return; }
          if (w.a === 0 && w.b === w.blob.size) part = w.blob.stream().getReader();
          else { c.enqueue((await this.#read(w)).slice()); return; }
        }
      },
      cancel: (why) => part?.cancel(why),
    }, { highWaterMark: 0 });
  }
  toString() { throw new TypeError('a kept file read in parts is not a Blob (partsfile.js): take vault.blob for one'); }
}

// What a worker got: a PartsFile comes as plain data.
export const asFile = (x) => (x?.blobs && !(x instanceof PartsFile) ? new PartsFile(x.blobs, x.from, x.to) : x);

// Bytes and pieces of a file, one after the other, as one file to store: a Blob, but parts where a piece is of a kept file.
export const joined = (pieces) => (pieces.some((p) => p instanceof PartsFile) ? new PartsFile(pieces.map((p) => (p instanceof Uint8Array ? new Blob([p]) : p))) : new Blob(pieces));
