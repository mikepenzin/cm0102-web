// Tests of the check of the game's log for Add leagues (enginelog.js). Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KNOWN, wrongLines } from '../enginelog.js';

const TABLE = 'recomp: rules table: 7106 rows from seasons/rules.tsv';

test('a run with nothing wrong, and one without the rules table', () => {
  assert.deepEqual(wrongLines([TABLE, 'recomp: message box from 0x1: CD Not Required', 'recomp: cup entrants: cro_cup (Croatian Cup) 2002: 12 of 48 places empty (the first is place 0), 12 filled',
    'recomp: season history: corrected rows in 2005: 0 fields corrected, 0 rows cleared, 8 rows written, 0 names not found']), []);
  assert.equal(wrongLines([TABLE, 'recomp: season history: corrected rows in 2005: 8 rows written, 10 names not found']).length, 1);
  assert.deepEqual(wrongLines(['recomp: window opened']), ['the engine had no rules table']);
});

test('a complaint that nobody has looked at refuses the run', () => {
  const bad = ['recomp: turkish groups: FAULT: 2005: groups of 9 9 9 9 and 32 clubs do not make the season\'s form', 'recomp: message box from 0x60084c: Error: v3.9.68 human_manager..cpp 2710',
    'recomp: cup engine: spa_cup 2004/05: not applied: the draw has no room', 'recomp: cup entrants: cro_cup (Croatian Cup) 2002: 12 of 48 places empty (the first is place 0), 11 filled',
    'recomp: club chain: con_champ 2007: FAILED (a draw), the cup ends'];
  assert.deepEqual(wrongLines([TABLE, ...bad].join('\n')), bad);
});

test('every known line has a reason', () => { for (const [line, why] of KNOWN) { assert.ok(line instanceof RegExp); assert.ok(why.length > 10); } });
