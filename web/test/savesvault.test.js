// Tests of engine.js savesInVault and choicePromising: where the saves live with each engine, and how the page calls
// the data set choice into it (10 December 2026, the owner's go: the saves vault on a hooked Asyncify engine).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savesInVault, choicePromising } from '../engine.js';

test('the saves stay in the vault with a hooked engine of either kind; an unhooked one reads them into memory as before', () => {
  assert.equal(savesInVault({ suspend: 'jspi' }, true), true);
  assert.equal(savesInVault({ suspend: 'asyncify' }, true), true, 'a hooked Asyncify engine: the vault, not IDBFS in memory');
  assert.equal(savesInVault({ suspend: 'asyncify' }, false), false, 'an Asyncify engine built before 8 December 2026: as today');
  assert.equal(savesInVault({ suspend: 'jspi' }, false), false);
  assert.equal(savesInVault(undefined, true), false);
});

test('the data set choice is made promising only for a JSPI engine: never the Asyncify engine\'s raw exports', () => {
  assert.equal(choicePromising({ suspend: 'jspi' }, { vaultActive: true, promising: true }), true);
  assert.equal(choicePromising({ suspend: 'asyncify' }, { vaultActive: true, promising: true }), false, 'iOS 27 or Chrome with ?engine=asyncify');
  assert.equal(choicePromising({ suspend: 'jspi' }, { vaultActive: false, promising: true }), false);
  assert.equal(choicePromising({ suspend: 'jspi' }, { vaultActive: true, promising: false }), false);
});
