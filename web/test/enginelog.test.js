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

test('lines that an ordinary new game of 2016 to 2025 has too', () => {
  assert.deepEqual(wrongLines([TABLE, 'recomp: uefa: Conference League 2024/25: 4 free places (entry code 25) stay empty', 'recomp: super cups: spa_super 2025: four clubs not found, two clubs play',
    'recomp: super cups: new_tur_super 2025: four clubs not found, two clubs play', 'recomp: new cups: new_fin_lge_cup 2016 not made, its first match is past']), []);
  const ladder = 'recomp: ladder: spa_second 2025: the division above does not relegate 3, no ladder';   // no ordinary game has it
  assert.deepEqual(wrongLines([TABLE, ladder]), [ladder]);
});

test('a cup of an added nation that began before the career\'s date is not made this season', () => {
  assert.deepEqual(wrongLines([TABLE, 'recomp: new cups: new_por_lge_cup 2013 not made, its first match is past', 'recomp: new cups: new_arg_cup 2011 not made, its first match is past', 'recomp: new cups: new_aus_cup 2017 not made, its first match is past']), []);
  const clubs = 'recomp: new cups: new_por_lge_cup 2013 not made, its clubs are not in the game';
  assert.deepEqual(wrongLines([TABLE, clubs]), [clubs]);
  assert.deepEqual(wrongLines([TABLE, clubs.replace('2013', '2020')]), []);      // its clubs come from the table of that day, not made yet at the load
});

test('the second Asian cup of a game with Australia alone has the same empty places as an ordinary one', () => {      // main's engine, new game of 2025
  assert.deepEqual(wrongLines([TABLE, 'recomp: club chain: new_acl_two 2025: place of HKG empty, Tai Po is not in the database (L28)',
    'recomp: club cup new_acl_two 2025: place 32 stays empty (no club of its nation, L28)',
    'recomp: cup entrants: new_acl_two (AFC Champions League Two) 2025: 20 of 33 places empty, not filled (clubs of 12 other nations)']), []);
  const other = 'recomp: club cup uefa_cup 2025: place 32 stays empty (no club of its nation, L28)';
  assert.deepEqual(wrongLines([TABLE, other]), [other]);
});

test('the engine\'s ordinary first lines are no complaint: "defaults" is not "fault" (C459)', () => {      // src/recomp_rt/win/first_database.c
  for (const size of ['Normal', 'Minimum', 'Maximum']) assert.deepEqual(wrongLines([TABLE, `recomp: the defaults: Database ${size}`]), []);
  assert.deepEqual(wrongLines([TABLE, 'recomp: a fault in the table', 'recomp: MEMORY FAULT']), ['recomp: a fault in the table', 'recomp: MEMORY FAULT']);
});

test('every known line has a reason', () => { for (const [line, why] of KNOWN) { assert.ok(line instanceof RegExp); assert.ok(why.length > 10); } });

test('a supercup left out after a double is no fault; without the double it is one', () => {
  const table = 'recomp: rules table: 7106 rows from x', both = 'recomp: new cups: new_cro_super 2003: no clubs (one club won both titles)';
  const out = 'recomp: new cups: new_cro_super is not played in 2003: its clubs are not found (a double, or a division not in the game; year stays 2002)';
  assert.deepEqual(wrongLines([table, both, out]), []);
  assert.deepEqual(wrongLines([table, out]), [out]);
  assert.deepEqual(wrongLines([table, both.replace('2003', '2002'), out]), [out]);
});
