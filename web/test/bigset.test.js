// Tests of the editor on its own for a large data set on an iPhone or iPad (bigset.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIG_SET_PLAYERS, setPlayers, editorAloneNeeded, askEditorAlone, takeEditorAlone, ALONE_KEY, WAIT_MS } from '../bigset.js';
import { fakeDataSet } from './fakes.mjs';
import { DataSet } from '../dataset.js';

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('setPlayers reads the players of index.dat, as the model counts them', () => {
  for (const extra of [0, 5000]) {
    const files = fakeDataSet({ extra });
    assert.equal(setPlayers(files['index.dat']), new DataSet(files).players().length);
  }
  assert.equal(setPlayers(fakeDataSet({ format: 2 })['index.dat']), 3);
  assert.equal(setPlayers(new Uint8Array(10)), 0);
  assert.equal(setPlayers(null), 0);
});

test('only an iPhone or iPad, with the game running, and a large data set opens on its own', () => {
  const big = BIG_SET_PLAYERS, small = 74185;
  assert.equal(editorAloneNeeded({ device: 'iPhone', running: true, players: 152479 }), true);
  assert.equal(editorAloneNeeded({ device: 'iPad', running: true, players: big }), true);
  assert.equal(editorAloneNeeded({ device: 'iPhone', running: true, players: big - 1 }), false);
  assert.equal(editorAloneNeeded({ device: 'iPhone', running: true, players: small }), false, 'the game\'s own data opens in place');
  assert.equal(editorAloneNeeded({ device: 'iPhone', running: true, players: 139769 }), false, 'the 139,769-player set of the reports: in place (C92)');
  assert.equal(BIG_SET_PLAYERS, 150000);
  assert.equal(editorAloneNeeded({ device: null, running: true, players: 152479 }), false, 'a computer or Android: as before');
  assert.equal(editorAloneNeeded({ device: 'iPhone', running: false, players: 152479 }), false, 'no game running: opens in place');
});

test('the note across the reload is read once, and only within its time', () => {
  const s = store();
  assert.equal(askEditorAlone(s, 'Update 2025', 1000), true);
  assert.deepEqual(takeEditorAlone(s, 2000), { set: 'Update 2025' });
  assert.equal(s.m.has(ALONE_KEY), false, 'taken off: the next visit starts the game');
  assert.equal(takeEditorAlone(s, 3000), null);
  askEditorAlone(s, 'Old', 0);
  assert.equal(takeEditorAlone(s, WAIT_MS + 1), null, 'a reload that never came is ignored');
  assert.equal(s.m.has(ALONE_KEY), false, 'and taken off');
  s.setItem(ALONE_KEY, '{bad');
  assert.equal(takeEditorAlone(s, 0), null);
  s.setItem(ALONE_KEY, JSON.stringify({ set: '', at: 0 }));
  assert.equal(takeEditorAlone(s, 0), null);
  askEditorAlone(s, 'Future', 5000);
  assert.equal(takeEditorAlone(s, 1000), null, 'a time ahead of the clock is not trusted');
});

test('storage that throws: no note, so no reload', () => {
  const bad = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  assert.equal(askEditorAlone(bad, 'x'), false);
  assert.equal(takeEditorAlone(bad), null);
  assert.equal(takeEditorAlone(null), null);
});
