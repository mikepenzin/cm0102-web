// Create your own club's writer on the game's own data (3.9.68): the key clubs read from cm0102.exe, a take over of
// Exeter City (English Third Division) with a squad of made players, and every byte outside the made club, its ground,
// its new players and its released players unchanged. Runs only with CM_GAME_DIR (the folder with cm0102.exe and Data).
// Run: cd web && CM_GAME_DIR=~/cm0102-game node --test test/ownclub-real.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ATTRIBUTES, DATA_SET_FILES, DataSet } from '../dataset.js';
import { keyClubNames } from '../keyclubs.js';

const dir = process.env.CM_GAME_DIR;
const skip = dir ? false : 'CM_GAME_DIR is not set';
const i32 = (b, o) => new DataView(b.buffer, b.byteOffset).getInt32(o, true);

function gameData() {
  const data = join(dir, 'Data'), have = new Map(readdirSync(data).map((f) => [f.toLowerCase(), f]));
  return Object.fromEntries(DATA_SET_FILES.map((f) => [f, new Uint8Array(readFileSync(join(data, have.get(f))))]));
}

test('the key clubs of the 3.9.68 exe hold the research\'s clubs, and they cannot be taken over', { skip }, () => {
  const keys = keyClubNames(readFileSync(join(dir, 'cm0102.exe')));
  assert.equal(keys.size, 366);
  for (const n of ['arsenal', 'brighton and hove albion', 'swansea city', 'wrexham', 'elgin city', 'glasgow celtic']) assert.ok(keys.has(n), n);
  const ds = new DataSet(gameData()), club = (n) => ds.clubs().find((c) => c.name === n).id;
  assert.equal(ds.takeOverProblem(club('Arsenal'), keys).key, '{club} is a club the game itself looks for: it cannot be replaced');
  assert.equal(ds.takeOverProblem(club('Wrexham'), keys).key, '{club} is a club the game itself looks for: it cannot be replaced');
  assert.equal(ds.takeOverProblem(club('Exeter City'), keys), null);
});

test('Exeter City taken over with 22 made players: only the club, its ground, the new rows and the released players change', { skip }, () => {
  const files = gameData(), keys = keyClubNames(readFileSync(join(dir, 'cm0102.exe')));
  const ds = new DataSet(files), exeter = ds.clubs().find((c) => c.name === 'Exeter City').id;
  assert.equal(exeter, 3735);
  const old = ds.club(exeter);
  assert.equal(old.league, 'English Third Division');
  const nStaff = ds.count(6), nPlayers = ds.count(10), nStadiums = ds.count(5);
  const { released, stadium } = ds.takeOver(exeter, { name: 'Test Rovers', short: 'Test Rovers', reputation: 3000, cash: 5000000, status: 1,
    kit: old.kit, stadium: 'Rovers Park', capacity: 9000 }, keys);
  assert.equal(released.length, 26);
  const england = ds.club(exeter).nation;
  const runOf = (t) => { for (let i = 0; i < ds.count(t); i++) if (i32(ds.row(t, i), 0x37) === england) return i; return -1; };
  const first = runOf(13), second = runOf(14);
  const rows = [];
  for (let k = 0; k < 22; k++) {
    rows.push(ds.addMade({ names: { first: first + 2 + k, second: second + k, common: 0 }, born: { year: 1980, month: 1 + (k % 12), day: 1 + k }, nation: england,
      nation2: -2, club: exeter, contractEnd: { year: 2003, month: 6, day: 30 }, ca: 60 + k, pa: 100 + k,
      positions: k < 3 ? [20, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20] : [1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 20, 1],
      attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 10])) }));
  }
  assert.deepEqual(rows, Array.from({ length: 22 }, (_, k) => nStaff + k));
  const out = { ...files, ...ds.output() };
  assert.deepEqual(Object.keys(ds.output()).sort(), ['club.dat', 'index.dat', 'staff.dat', 'stadium.dat'].sort());
  const g = new DataSet(out);
  assert.deepEqual([g.count(6), g.count(10), g.count(5)], [nStaff + 22, nPlayers + 22, nStadiums + (old.stadium.shared ? 1 : 0)]);
  assert.deepEqual(g.club(exeter).squad, rows);
  assert.equal(g.club(exeter).name, 'Test Rovers');
  for (const id of released) assert.equal(g.read(id).club, -1);

  // club.dat: only Exeter's row; within it the fields of the take over and the squad (+0xd7) and the 20 selected (+0x1e0).
  const allowedClub = [[4, 0x53], [0x64, 0x6d], [0x80, 0x82], [0x83, 0x9b], [0xd7, 0xd7 + 200], [0x1e0, 0x1e0 + 80]];
  const a = files['club.dat'], b = out['club.dat'];
  assert.equal(a.length, b.length);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const row = Math.floor(i / 581), o = i % 581;
    assert.ok(row === exeter && allowedClub.some(([lo, hi]) => o >= lo && o < hi), `club.dat row ${row} +0x${o.toString(16)}`);
  }
  // staff.dat: the staff rows of the released players (+0x39 club, +0x3d job) change; the rest of the old tables is the
  // same bytes, moved by the new rows.
  const sIdx = (ds2) => ds2.entry(6), staffOld = files['staff.dat'], staffNew = out['staff.dat'];
  const e6 = sIdx(new DataSet(files)), size = 157, gone = new Set(released);
  for (let r = 0; r < e6.count; r++) {
    const x = staffOld.subarray(e6.offset + r * size, e6.offset + (r + 1) * size), y = g.row(6, r);
    for (let o = 0; o < size; o++) if (x[o] !== y[o]) assert.ok(gone.has(r) && o >= 0x39 && o < 0x3e, `staff row ${r} +0x${o.toString(16)}`);
  }
  for (const t of [9, 10]) {
    const e = new DataSet(files).entry(t), rs = t === 9 ? 68 : 70;
    assert.deepEqual(Buffer.compare(staffOld.subarray(e.offset, e.offset + e.count * rs), g.files.get('staff.dat').bytes.subarray(g.entry(t).offset, g.entry(t).offset + e.count * rs)), 0, `table ${t}`);
  }
  assert.equal(staffNew.length, staffOld.length + 22 * (157 + 70));
  assert.equal(old.stadium.shared, false, 'Exeter City\'s ground is its own: the copy is checked with Billericay Town below');
  // stadium.dat: Exeter's ground only (or the new row when it was shared).
  const sa = files['stadium.dat'], sb = out['stadium.dat'];
  for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) assert.equal(Math.floor(i / 78), stadium, `stadium.dat byte ${i}`);
});

test('Billericay Town, whose ground another club names too: a copy of its own; the old ground and every other byte unchanged', { skip }, () => {
  const files = gameData(), keys = keyClubNames(readFileSync(join(dir, 'cm0102.exe')));
  const ds = new DataSet(files), id = ds.clubs().find((c) => c.name === 'Billericay Town').id, old = ds.club(id);
  assert.equal(old.stadium.shared, true);
  const others = ds.groundUsers(old.stadium.id).filter((c) => c !== id), nStadiums = ds.count(5);
  const { stadium } = ds.takeOver(id, { name: 'Test Rovers', short: 'Test Rovers', reputation: old.reputation, cash: 0, status: 2,
    kit: old.kit, stadium: 'Rovers Park', capacity: 3000 }, keys);
  assert.equal(stadium, nStadiums);
  const out = { ...files, ...ds.output() }, g = new DataSet(out);
  for (const o of others) assert.equal(g.club(o).stadium.id, old.stadium.id, 'the other club keeps the old ground');
  const sa = files['stadium.dat'], sb = out['stadium.dat'];
  assert.equal(sb.length, sa.length + 78);
  assert.equal(Buffer.compare(sa, sb.subarray(0, sa.length)), 0, 'every old stadium row, byte for byte');
  const copy = sb.subarray(sa.length), was = sa.subarray(old.stadium.id * 78, old.stadium.id * 78 + 78);
  for (let o = 0; o < 78; o++) if (!(o < 0x37 || (o >= 0x3c && o < 0x48))) assert.equal(copy[o], was[o], `copy +0x${o.toString(16)}`);
  const a = files['club.dat'], b = out['club.dat'];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const row = Math.floor(i / 581), o = i % 581;
    assert.ok(row === id && [[4, 0x53], [0x64, 0x6d], [0x80, 0x82], [0x83, 0x9b], [0xd7, 0xd7 + 200], [0x1e0, 0x1e0 + 80]].some(([lo, hi]) => o >= lo && o < hi), `club.dat row ${row} +0x${o.toString(16)}`);
  }
  for (const f of Object.keys(files)) if (!['club.dat', 'stadium.dat', 'staff.dat', 'index.dat'].includes(f)) assert.equal(out[f], files[f], f);
});
