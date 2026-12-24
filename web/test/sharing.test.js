// Tests of web/sharing.js: what Share says when the browser refuses, with stand-ins of the browser. In a browser: loading-check.mjs, review-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSharer } from '../sharing.js';

// A computer whose clipboard takes nothing, takes the plain text only, or takes all; without a link.
async function shareWith({ write, writeText, none = false, phone = false, answer = null }) {
  const refuse = async () => { throw new DOMException('refused', 'NotAllowedError'); }, take = async () => {}, told = [], saved = [], before = {};
  const a = { remove() {}, click() { saved.push(a.download); } };
  const stand = { navigator: { ...(phone ? { share: refuse, canShare: () => true } : {}), clipboard: none ? undefined : { write: write ? take : refuse, writeText: writeText ? take : refuse } }, ClipboardItem: class {},
    document: { createElement: () => a, body: { append() {} } }, matchMedia: () => ({ matches: phone }),
    fetch: async () => { if (answer) return answer; throw new Error('no connection'); } };
  for (const [k, value] of Object.entries(stand)) { before[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }); }
  try {
    const canvas = { toBlob: (done) => done(new Blob(['x'])) };
    await createSharer({ log() {}, toast: (x) => told.push(x), what: 'test' })
      .send({ key: 'k', canvas: () => canvas, title: () => 'T', text: () => 'words', file: () => 'a.png', fileTitle: () => 'T', label: 'l', still: () => true, onLink() {} });
  } finally { for (const [k, d] of Object.entries(before)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
  return { told, saved };
}

test('without a link a computer saves the picture, and says that the text was copied only when it was', async () => {
  const copied = 'Picture saved and text copied: add both to your post.';
  assert.deepEqual(await shareWith({ write: true, writeText: true }), { told: [copied], saved: ['a.png'] });
  assert.deepEqual(await shareWith({ write: false, writeText: true }), { told: [copied], saved: ['a.png'] });
  assert.deepEqual(await shareWith({ write: false, writeText: false }), { told: ['Picture saved, but the text was not copied: press Copy text, then add both to your post.'], saved: ['a.png'] });
  assert.match((await shareWith({ none: true })).told[0], /the text was not copied/);
});

// The upload took so long that the phone no longer counts the press: both sheets ask for another one, each for what is ready.
test('a share sheet that is refused asks for another press', async () => {
  for (const [answer, says] of [[{ ok: true, json: async () => ({ url: 'https://cm0102.app/s/abc' }) }, 'Your link is ready: press Share again.'], [null, 'Your picture is ready: press Share again.']])
    assert.deepEqual(await shareWith({ phone: true, answer }), { told: [says], saved: [] });
});

// C474: an upload that fails only after the phone stopped counting the press. The next press must not wait for it again.
test('a phone whose upload fails late: the second press shares the picture at once, and a later one tries for a link again', async () => {
  let active = false, uploads = 0;
  const told = [], shared = [], before = {};
  const stand = { navigator: { canShare: () => true, share: async (d) => { if (!active) throw new DOMException('refused', 'NotAllowedError'); shared.push(d.files ? 'picture' : 'link'); } }, matchMedia: () => ({ matches: true }),
    fetch: async () => { uploads++; active = false; throw new Error('no connection'); } };
  for (const [k, value] of Object.entries(stand)) { before[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }); }
  try {
    const canvas = { toBlob: (done) => done(new Blob(['x'])) }, { send } = createSharer({ log() {}, toast: (x) => told.push(x), what: 'test' });
    const press = (key = 'k') => { active = true; return send({ key, canvas: () => canvas, title: () => 'T', text: () => 'words', file: () => 'a.png', fileTitle: () => 'T', label: 'l', still: () => true, onLink() {} }); };
    await press();
    assert.deepEqual([told.splice(0), shared, uploads], [['Your picture is ready: press Share again.'], [], 1]);
    await press();
    assert.deepEqual([told, shared, uploads], [[], ['picture'], 1]);
    await press('another');                              // another picture has its own first try
    await press();                                       // shared once: the connection may be back, a link is tried for again
    assert.equal(uploads, 3);
  } finally { for (const [k, d] of Object.entries(before)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
});
