// The kept text of a report that was not sent (report.js), where the browser refuses its storage altogether.
import test from 'node:test';
import assert from 'node:assert/strict';
import { draftKept, keepDraft } from '../report.js';

test('blocked storage (reading localStorage itself throws): no draft, and nothing thrown', (t) => {
  const was = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } });
  t.after(() => { if (was) Object.defineProperty(globalThis, 'localStorage', was); else delete globalThis.localStorage; });
  assert.equal(draftKept(), '');
  assert.equal(keepDraft('x'), false);
});

test('a draft is kept for a month', () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
  assert.equal(keepDraft('hello', storage, 0), true);
  assert.equal(draftKept(storage, 29 * 86400e3), 'hello');
  assert.equal(draftKept(storage, 31 * 86400e3), '');
  assert.equal(m.size, 0);
});
