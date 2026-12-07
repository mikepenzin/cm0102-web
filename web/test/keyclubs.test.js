// Tests of the key clubs' names (keyclubs.js): the list of addresses is the port's own, and the names come from the bytes
// of cm0102.exe as the game compares them.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEY_CLUB_NAME_ADDRESSES, keyClubNames, keyFold } from '../keyclubs.js';
import { fakeExe } from './fakes.mjs';

test('the addresses are those of g_key_club_chain in src/cm3/key_ids_table.c', () => {
  const c = readFileSync(new URL('../../src/cm3/key_ids_table.c', import.meta.url), 'latin1');
  const chain = c.slice(c.indexOf('g_key_club_chain[] = {'), c.indexOf('};', c.indexOf('g_key_club_chain[] = {')));
  const addresses = [...new Set([...chain.matchAll(/\{(0x[0-9a-f]+),/g)].map((m) => Number(m[1])))];
  assert.equal(addresses.length, 366);
  assert.deepEqual(KEY_CLUB_NAME_ADDRESSES, addresses);
});

test('the names are read from the exe at those addresses, folded as _stricmp folds them', () => {
  const names = keyClubNames(fakeExe({ Juventus: KEY_CLUB_NAME_ADDRESSES.at(-1) }));
  assert.equal(names.size, 366);
  assert.ok(names.has('juventus'));
  assert.ok(names.has('k0'));
  assert.equal(keyFold('Brighton and Hove ALBION'), 'brighton and hove albion');
  assert.equal(keyFold('ÉTOILE'), 'Étoile', 'only ASCII letters lose their case');
});

test('a file that is not the game\'s program is refused', () => {
  assert.throws(() => keyClubNames(new Uint8Array(100)), /not the game's program/);
  const exe = fakeExe(), last = 0x400 + KEY_CLUB_NAME_ADDRESSES.at(-1) - 0x400000 - 0x58a000;
  assert.throws(() => keyClubNames(exe.subarray(0, last + 2)), /not the game's program/, 'a name that runs off the end');
});
