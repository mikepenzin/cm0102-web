// The fingerprint of a save: the SHA-256 of its bytes, worked out a part at a time (crypto.subtle.digest wants the
// whole file in memory, and saves are 100 to 690 MB: an iPhone cannot hold that beside the game). account.js runs it in
// a worker (fingerprint below), so the game never waits for it; docs/research/2026-12-06-cloud-save-copies.md.

import { isChromium } from './partsfile.js';

// A SHA-256 fed in parts: update(bytes) as often as needed, then hex(). Self-contained (no names from outside), so the
// worker's source can be made from it.
export function createSha256() {
  const K = new Int32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
    0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  const H = new Int32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Int32Array(64), tail = new Uint8Array(64);
  let held = 0, total = 0;
  function block(b, o) {
    for (let i = 0; i < 16; i++, o += 4) W[i] = (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3];
    for (let i = 16; i < 64; i++) {
      const x = W[i - 15], y = W[i - 2];
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }
    let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return {
    update(bytes) {
      let i = 0;
      total += bytes.length;
      if (held) {                                         // fill the part block of the last update first
        const n = Math.min(64 - held, bytes.length);
        tail.set(bytes.subarray(0, n), held);
        held += n; i = n;
        if (held < 64) return this;
        block(tail, 0); held = 0;
      }
      for (; i + 64 <= bytes.length; i += 64) block(bytes, i);
      if (i < bytes.length) { tail.set(bytes.subarray(i), 0); held = bytes.length - i; }
      return this;
    },
    hex() {
      const bits = total * 8, pad = new Uint8Array(((held < 56 ? 56 : 120) - held) + 8);
      pad[0] = 0x80;
      const v = new DataView(pad.buffer);
      v.setUint32(pad.length - 8, Math.floor(bits / 0x100000000));
      v.setUint32(pad.length - 4, bits >>> 0);
      this.update(pad);
      return [...H].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
    },
  };
}

// The fingerprint of a Blob, in a worker made from createSha256 (a Blob URL: no page file of its own). Resolves to the
// hex, or null when this browser has no worker for it (the sync then keeps the length and time check).
const LIMIT_MS = 300e3;                               // far more than the largest save needs
let worker = null, asked = 0;
const waiting = new Map();
export function fingerprint(blob) {
  if (typeof Worker !== 'function' || typeof Blob !== 'function') return Promise.resolve(null);
  try {
    worker ??= (() => {
      const src = `const createSha256 = ${createSha256.toString()};
onmessage = async (e) => {
  const { id, blob, piece } = e.data;
  try {
    const h = createSha256();
    for (const part of blob.blobs ?? [blob]) {            // a kept save comes as its parts (partsfile.js), always all of them
      let left = part.size;
      if (piece) {                                        // not Chromium: disk.js steady
        for (let at = 0; at < part.size; at += piece) { const value = new Uint8Array(await part.slice(at, at + piece).arrayBuffer()); h.update(value); left -= value.length; }
        if (left) throw new Error('the file ends early');
        continue;
      }
      const r = part.stream().getReader();
      for (;;) { const { done, value } = await r.read(); if (done) break; h.update(value); left -= value.length; }
      if (left) throw new Error('a part of the file ends early');       // cut short on the disk: no fingerprint, not a wrong one
    }
    postMessage({ id, sha: h.hex() });
  } catch (err) { postMessage({ id, sha: null, error: String(err) }); }
};`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = (e) => { waiting.get(e.data.id)?.(e.data.sha); waiting.delete(e.data.id); };
      w.onerror = () => { for (const done of waiting.values()) done(null); waiting.clear(); worker = null; };
      return w;
    })();
  } catch { return Promise.resolve(null); }
  const id = ++asked;
  return new Promise((done) => {
    // A worker that never answers must not hold the save back: it goes up without its fingerprint.
    const mine = worker, late = setTimeout(() => {
      if (worker === mine) { worker = null; mine.terminate(); for (const f of [...waiting.values()]) f(null); waiting.clear(); }
    }, LIMIT_MS);
    waiting.set(id, (sha) => { clearTimeout(late); done(sha); });
    mine.postMessage({ id, blob, piece: isChromium(globalThis.navigator?.userAgent) ? 0 : 4 << 20 });
  });
}
