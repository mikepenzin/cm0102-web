// Create club and Create player on real data sets in the Update Team's layout, format 2
// (docs/research/2026-12-09-update-team-create.md): in each data set, a club of a league taken over with 22 made
// players and one player made with Create player, read back with the page's own reader, and every byte of every file
// compared: only the club, its ground, the released players' club and job, the new rows and index.dat's counts and
// offsets of their tables change. Then Make again: every file as it was.
// Runs only with CM_UT_DIR: one or more data set folders (the 20 database files each; a Library data set unpacked),
// separated by the path list separator, and CM_GAME_DIR (the folder with cm0102.exe, for the key clubs).
// Run: cd web && CM_GAME_DIR=~/cm0102-game CM_UT_DIR="$HOME/sets/October 2026 Data Update" node --test test/ownclub-format2-real.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { delimiter, join, basename } from 'node:path';
import { ATTRIBUTES, DATA_SET_FILES, DataSet } from '../dataset.js';
import { keyClubNames } from '../keyclubs.js';

const dirs = (process.env.CM_UT_DIR ?? '').split(delimiter).filter(Boolean), game = process.env.CM_GAME_DIR;
const skip = dirs.length && game ? false : 'CM_UT_DIR and CM_GAME_DIR are not set';
const i32 = (b, o) => new DataView(b.buffer, b.byteOffset).getInt32(o, true);

function load(dir) {
  const have = new Map(readdirSync(dir).map((f) => [f.toLowerCase(), f]));
  return Object.fromEntries(DATA_SET_FILES.map((f) => [f, new Uint8Array(readFileSync(join(dir, have.get(f))))]));
}

// A club of a league that may be taken over, with a squad: in England when the data has one, else the first.
function pickClub(ds, keys) {
  const fit = ds.clubs().filter((c) => ds.takeOverProblem(c.id, keys) === null && ds.club(c.id).squad.length >= 10);
  return fit.find((c) => ds.nationName(c.nation) === 'England') ?? fit[0];
}

for (const dir of dirs.length ? dirs : ['(none)']) {
  test(`${basename(dir)}: a club taken over with 22 made players and one Create player; only their bytes change; Make again undoes it`, { skip }, () => {
    const files = load(dir), keys = keyClubNames(readFileSync(join(game, 'cm0102.exe')));
    const ds = new DataSet(files);
    assert.equal(ds.format, 2, 'a format 2 data set');
    assert.equal(ds.layoutProblem(), null, 'the layout of the Library\'s format 2 data sets');
    const club = pickClub(ds, keys), old = ds.club(club.id);
    const e = Object.fromEntries([6, 9, 10, 22, 5].map((t) => [t, { ...ds.entry(t) }]));
    const { released, stadium } = ds.takeOver(club.id, { name: 'Test Rovers', short: 'Test Rovers', reputation: 3000, cash: 0, status: 1,
      kit: old.kit, stadium: 'Rovers Park', capacity: 9000 }, keys);
    const attrs = Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 10]));
    const rows = [];
    for (let k = 0; k < 22; k++) {
      rows.push(ds.addMade({ names: { first: 1 + k, second: 1 + k, common: 0 }, born: { year: ds.season - 22, month: 1 + (k % 12), day: 1 + k },
        nation: old.nation, nation2: -1, club: club.id, contractEnd: { year: ds.season + 2, month: 6, day: 30 }, ca: 60 + k, pa: 100 + k,
        positions: k < 3 ? [20, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 20] : [1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 20, 1], attrs }));
    }
    const own = ds.addMade({ names: { first: 'Testfirst', second: 'Testsecond', common: '' }, born: { year: ds.season - 18, month: 3, day: 3 },
      nation: old.nation, nation2: -1, club: -1, contractEnd: null, ca: 80, pa: 150, positions: [1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 20, 1], attrs });
    rows.push(own);
    const n = rows.length;
    assert.deepEqual(rows, Array.from({ length: n }, (_, k) => e[6].count + k));
    const out = { ...files, ...ds.output() }, g = new DataSet(out);

    // Read back with the page's own reader.
    assert.equal(g.layoutProblem(), null, 'the written set still has the known layout');
    assert.deepEqual([g.count(6), g.count(10), g.count(22)], [e[6].count + n, e[10].count + n, e[22].count + n]);
    assert.deepEqual(g.club(club.id).squad, rows.slice(0, 22));
    assert.equal(g.club(club.id).name, 'Test Rovers');
    for (const r of released) assert.equal(g.read(r).club, -1);
    rows.forEach((r, k) => {
      const s = g.row(6, r);
      assert.deepEqual([i32(s, 0), i32(s, 0x61), i32(s, 0x65), i32(s, 0x69), s[0x5f], i32(g.row(22, e[22].count + k), 0)],
        [r, e[10].count + k, e[22].count + k, -1, 2, e[22].count + k]);
    });
    assert.deepEqual([g.read(own).first, g.read(own).second, g.read(own).club, g.read(own).ca], ['Testfirst', 'Testsecond', -1, 80]);

    // staff.dat: each old table byte for byte at its new offset; in the staff rows only the released players' club and job.
    const sa = files['staff.dat'], sb = out['staff.dat'], gone = new Set(released);
    assert.equal(sb.length, sa.length + n * (110 + 70 + 52));
    for (let r = 0; r < e[6].count; r++) {
      const x = sa.subarray(r * 110, r * 110 + 110), y = g.row(6, r);
      for (let o = 0; o < 110; o++) if (x[o] !== y[o]) assert.ok(gone.has(r) && o >= 0x39 && o < 0x3e, `staff row ${r} +0x${o.toString(16)}`);
    }
    for (const [t, rs] of [[9, 68], [10, 70], [22, 52]]) {
      const a = sa.subarray(e[t].offset, e[t].offset + e[t].count * rs), b = sb.subarray(g.entry(t).offset, g.entry(t).offset + e[t].count * rs);
      assert.equal(Buffer.compare(a, b), 0, `table ${t}`);
    }
    const end = e[22].offset + e[22].count * 52;
    assert.equal(Buffer.compare(sa.subarray(end), sb.subarray(sb.length - (sa.length - end))), 0, 'the bytes after the last table');
    // club.dat: the club's row only, the fields of the take over.
    const ca = files['club.dat'], cb = out['club.dat'];
    for (let i = 0; i < ca.length; i++) {
      if (ca[i] === cb[i]) continue;
      const row = Math.floor(i / 581), o = i % 581;
      assert.ok(row === club.id && [[4, 0x53], [0x64, 0x6d], [0x80, 0x82], [0x83, 0x9b], [0xd7, 0xd7 + 200], [0x1e0, 0x1e0 + 80]].some(([lo, hi]) => o >= lo && o < hi), `club.dat row ${row} +0x${o.toString(16)}`);
    }
    // stadium.dat: the ground, or its copy at the end.
    const ta = files['stadium.dat'], tb = out['stadium.dat'];
    for (let i = 0; i < ta.length; i++) if (ta[i] !== tb[i]) assert.equal(Math.floor(i / 78), stadium, `stadium.dat byte ${i}`);
    // index.dat: the counts and offsets of the tables with new rows, and of the tables after them in staff.dat.
    const ia = files['index.dat'], ib = out['index.dat'];
    for (let i = 0; i < ia.length; i++) {
      if (ia[i] === ib[i]) continue;
      const k = Math.floor((i - 8) / 0x43), o = (i - 8) % 0x43, table = i32(ia, 8 + k * 0x43 + 0x33);
      assert.ok([5, 6, 9, 10, 22, 13, 14].includes(table) && o >= 0x37 && o < 0x3f, `index.dat entry ${k} (table ${table}) +0x${o.toString(16)}`);
    }
    // Every other file as it was but the name tables, which may only grow (one new first name and one new surname).
    for (const f of Object.keys(files)) if (!['club.dat', 'stadium.dat', 'staff.dat', 'index.dat', 'first_names.dat', 'second_names.dat'].includes(f)) assert.equal(out[f], files[f], f);
    for (const f of ['first_names.dat', 'second_names.dat']) {
      assert.equal(Buffer.compare(files[f], out[f].subarray(0, files[f].length)), 0, f);
      assert.ok(out[f].length - files[f].length <= 60, f);
    }

    // Make again: the made players out (the newest first); then the club's take over is all that is left.
    const g2 = new DataSet(load(dir));
    g2.takeOver(club.id, { name: 'Test Rovers', short: 'Test Rovers', reputation: 3000, cash: 0, status: 1, kit: old.kit, stadium: 'Rovers Park', capacity: 9000 }, keys);
    const before = { ...files, ...g2.output() };
    const again = [0, 1, 2].map((k) => g2.addMade({ names: { first: 1 + k, second: 1 + k, common: 0 }, born: { year: 1980, month: 1, day: 1 },
      nation: old.nation, nation2: -1, club: club.id, contractEnd: null, ca: 60, pa: 100, positions: [1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 20, 1], attrs }));
    g2.dropMade(again);
    const after = { ...files, ...g2.output() };
    for (const f of Object.keys(before)) assert.equal(Buffer.compare(before[f], after[f]), 0, `${f} after Make again`);
  });
}
