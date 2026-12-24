// Tests of web/sharing.js: what Share says when the browser refuses, with stand-ins of the browser. In a browser: loading-check.mjs, review-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSharer } from '../sharing.js';

// A computer whose clipboard takes nothing, takes the plain text only, or takes all; without a link.
async function shareWith({ write, writeText, active = true, none = false }) {
  const refuse = async () => { throw new DOMException('refused', 'NotAllowedError'); }, take = async () => {}, told = [], saved = [], before = {};
  const a = { remove() {}, click() { saved.push(a.download); } };
  const stand = { navigator: { userActivation: { isActive: active }, clipboard: none ? undefined : { write: write ? take : refuse, writeText: writeText ? take : refuse } }, ClipboardItem: class {},
    document: { createElement: () => a, body: { append() {} } }, fetch: async () => { throw new Error('no connection'); } };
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

test('a press that no longer counts: refused by the clipboard, it asks for another one; taken, it is done', async () => {
  assert.deepEqual(await shareWith({ write: false, writeText: false, active: false }), { told: ['Your picture is ready: press Share again.'], saved: [] });
  assert.deepEqual((await shareWith({ write: true, writeText: true, active: false })).saved, ['a.png']);
});
