// Tests of the squad generator of Create your own club (clubgen.js) on a small data set (test/fakes.mjs) with a league
// of 48 players added. The styles on the game's own data: test/clubgen-real.test.js.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ATTRIBUTES, DataSet } from '../dataset.js';
import { STYLES, clubDefaults, leagueProfile, makePlayer, makeSquad, pickName, positionGroup, random } from '../clubgen.js';
import { fakeDataSet } from './fakes.mjs';
import { clubData } from './ownclub-fake.mjs';

// Juventus (Serie A) with 48 more players: CA 52, 54, ... 146 (one in four Argentinian), PA CA + 30, born 1970..1983.
function league() {
  const ds = new DataSet(fakeDataSet());
  for (let k = 0; k < 48; k++) {
    ds.add({ first: `F${k}`, second: `S${k}`, common: '', born: { year: 1970 + (k % 14), month: 3, day: 1 + (k % 28) }, nation: k % 4 === 0 ? 1 : 0,
      nation2: -2, club: 0, contractEnd: null, ca: 52 + 2 * k, pa: 82 + 2 * k, positions: [k % 8 === 0 ? 20 : 1, 1, k % 8 === 0 ? 1 : 20, 1, 1, 1, 1, 1, 1, 1, 20, 1],
      attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 8 + (k % 10)])) });
  }
  // 40 first names and 40 surnames of Italy, 10 of each of Argentina (count 1..), after the data's.
  const nameRow = (table, text, nation, count) => {
    const r = new Uint8Array(60), dv = new DataView(r.buffer);
    for (let k = 0; k < text.length; k++) r[k] = text.charCodeAt(k);
    dv.setInt32(0x33, ds.count(table), true); dv.setInt32(0x37, nation, true); r[0x3b] = count;
    ds.append(table, r);
  };
  for (const [table, stem] of [[13, 'Nome'], [14, 'Cognome']]) {
    for (let k = 0; k < 40; k++) nameRow(table, `${stem}${k}`, 0, 1 + (k % 5));
    for (let k = 0; k < 10; k++) nameRow(table, `${stem}Ar${k}`, 1, 1);
  }
  const files = { ...fakeDataSet(), ...ds.output() }, out = new DataSet(files);
  out.filesAll = files;                                              // the bytes, for a fresh DataSet of them
  return out;
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const ageOf = (p, season = 2001) => season - p.born.year - (p.born.month >= 7 ? 1 : 0);

test('the league\'s profile: CA and PA of its players (no zeros), its foreign share and nations, its clubs\' reputations', () => {
  const ds = league(), prof = leagueProfile(ds, 1);              // AC Milan's league is Serie B: no players; Juventus's is
  assert.equal(prof.ca.length, 0);
  const p = leagueProfile(ds, 0);
  assert.equal(p.ca.length, 50, 'Del Piero, Buffon and the 48');
  assert.deepEqual([p.ca[0], p.ca.at(-1)], [52, 187]);
  assert.ok(Math.abs(p.foreign - 12 / 50) < 1e-9);
  assert.deepEqual(p.foreignNations, [1]);
  assert.equal(p.percentile('ca', 50), p.ca[Math.round(0.5 * 49)]);
});

test('the same seed gives the same squad; another seed another one', () => {
  const ds = league();
  const a = makeSquad(ds, 1, { style: 'pro', seed: 7, from: 0 }), b = makeSquad(ds, 1, { style: 'pro', seed: 7, from: 0 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(makeSquad(ds, 1, { style: 'pro', seed: 8, from: 0 }), a);
});

test('a squad: its size (16 to 30), three goalkeepers in 22, every group, positions at 20 with a side, the club', () => {
  const ds = league();
  for (const size of [16, 22, 30]) {
    const s = makeSquad(ds, 0, { style: 'pro', seed: 1, size });
    assert.equal(s.length, size);
    const groups = s.map((p) => positionGroup(p.positions));
    for (const g of ['GK', 'D', 'M', 'F']) assert.ok(groups.includes(g), `${size}: ${g}`);
    assert.ok(s.every((p) => p.positions.slice(0, 8).includes(20) && (p.positions[0] === 20 || p.positions.slice(8, 11).includes(20))));
    assert.ok(s.every((p) => p.club === 0 && p.ca >= 1 && p.ca <= 200 && p.pa >= p.ca && p.pa <= 200));
  }
  assert.equal(makeSquad(ds, 0, { style: 'pro', seed: 1 }).filter((p) => positionGroup(p.positions) === 'GK').length, 3);
  assert.throws(() => makeSquad(ds, 0, { style: 'pro', seed: 1, size: 31 }), /16 to 30/);
  assert.throws(() => makeSquad(ds, 0, { style: 'galacticos', seed: 1 }), /no such style/);
});

test('each style: best 11 and the rest in their bands of the league, the ages of the style', () => {
  const ds = league(), prof = leagueProfile(ds, 0), P = (q) => prof.percentile('ca', q);
  const band = { pro: [[65, 85], [28, 52]], semi: [[40, 60], [10, 32]], amateur: [[15, 35], [0, 22]] };
  for (const style of STYLES) {
    const s = makeSquad(ds, 1, { style, seed: 3, from: 0 });            // AC Milan fitted to Serie A, Juventus's league
    const first = s.filter((p) => p.slot.first), rest = s.filter((p) => !p.slot.first);
    assert.equal(first.length, 11, style);
    if (band[style]) {
      const [[a, b], [c, d]] = band[style];
      assert.ok(mean(first.map((p) => p.ca)) >= P(a) && mean(first.map((p) => p.ca)) <= P(b), `${style} best 11 ${mean(first.map((p) => p.ca))}`);
      assert.ok(mean(rest.map((p) => p.ca)) >= P(c) && mean(rest.map((p) => p.ca)) <= P(d), `${style} the rest ${mean(rest.map((p) => p.ca))}`);
    }
    const ages = s.map((p) => ageOf(p));
    if (style === 'youth') {
      assert.ok(s.filter((p) => ageOf(p) >= 27).length >= 5 && s.filter((p) => ageOf(p) >= 27).length <= 6);
      assert.ok(s.filter((p) => ageOf(p) < 27).every((p) => ageOf(p) >= 17 && ageOf(p) <= 21));
      const young = s.filter((p) => ageOf(p) <= 21);
      assert.ok(mean(young.map((p) => p.pa)) >= prof.percentile('pa', 55), 'the young: high PA');
      assert.ok(mean(young.map((p) => p.ca)) <= P(50), 'and low CA');
    } else {
      assert.ok(ages.every((a) => a >= 17 && a <= 36), `${style} ages ${ages}`);
      assert.ok(mean(ages) >= 23 && mean(ages) <= 28, `${style} mean age ${mean(ages)}`);
    }
  }
});

test('nations and names: mostly the club\'s nation, foreigners of the league\'s nations, no real pair, none twice', () => {
  const ds = league(), s = makeSquad(ds, 1, { style: 'pro', seed: 5, size: 30, from: 0 });
  const home = s.filter((p) => p.nation === 0).length;
  assert.ok(home >= 18 && home < 30, `home ${home}`);
  assert.ok(s.every((p) => p.nation === 0 || p.nation === 1));
  const real = new Set();
  for (let i = 0; i < ds.count(6); i++) { const r = ds.row(6, i), dv = new DataView(r.buffer, r.byteOffset); real.add(`${dv.getInt32(4, true)},${dv.getInt32(8, true)}`); }
  const pairs = s.map((p) => `${p.names.first},${p.names.second}`);
  assert.ok(pairs.every((x) => !real.has(x)), 'no pair a real person has');
  assert.equal(new Set(pairs).size, pairs.length, 'none twice');
  assert.ok(s.every((p) => ds.name(13, p.names.first).length > 1 && ds.name(14, p.names.second) && p.names.common === 0));
});

test('pickName: a nation of more than 100 names takes the best count of 20; one-letter and "." first names are passed over', () => {
  const rows = [{ text: 'A.', nation: 3, count: 120 }, { text: 'B', nation: 3, count: 110 }, ...Array.from({ length: 150 }, (_, k) => ({ text: `N${k}`, nation: 3, count: k === 77 ? 100 : 1 }))];
  const table = { count: rows.length, text: (i) => rows[i].text, nation: (i) => rows[i].nation, weight: (i) => rows[i].count };
  const rng = random(11), got = new Map();
  for (let n = 0; n < 400; n++) { const i = pickName(table, 3, rng, { first: true }); got.set(i, (got.get(i) ?? 0) + 1); }
  assert.ok(!got.has(0) && !got.has(1));
  assert.ok(got.get(79) > 40, 'the common name wins often');
  assert.equal(pickName({ ...table, nation: () => 9 }, 3, random(1), { first: true }) >= 0, true, 'no run: any row');
});

test('make one player again: the same slot, the same role and group; the others stay', () => {
  const ds = league(), s = makeSquad(ds, 0, { style: 'semi', seed: 2 });
  const again = makePlayer(ds, 0, s[4].slot, { style: 'semi', seed: 99, squad: s });
  assert.deepEqual(again.slot, s[4].slot);
  assert.equal(positionGroup(again.positions), positionGroup(s[4].positions));
  assert.notDeepEqual(again.names, s[4].names);
});

test('the club\'s defaults by style: reputation from the league, cash the game uses, status', () => {
  const files = fakeDataSet();                                     // Juventus 8000 (Serie A), Milan 7000 (Serie B), both of Italy
  new DataView(files['club.dat'].buffer).setInt16(0x80, 8000, true);
  new DataView(files['club.dat'].buffer).setInt16(581 + 0x80, 7000, true);
  const ds = new DataSet(files);
  const d = clubDefaults(ds, 0, 'pro');
  assert.equal(d.status, 1);
  assert.equal(clubDefaults(ds, 0, 'semi').status, 2);
  assert.equal(clubDefaults(ds, 0, 'amateur').status, 3);
  for (const style of STYLES) {
    const x = clubDefaults(ds, 0, style);
    assert.ok(x.reputation >= 1 && x.reputation <= 8000 && x.cash > 0 && x.cash < 1.5 * x.reputation ** 2, style);
  }
  assert.ok(clubDefaults(ds, 0, 'amateur').reputation < clubDefaults(ds, 0, 'pro').reputation);
});

test('C54: the generator reads the data set as it is now: after addMade the same seed gives what a fresh data set of the same bytes gives, and no pair twice', () => {
  const files = league().filesAll;
  const ds = new DataSet(files);
  const first = makeSquad(ds, 1, { style: 'pro', seed: 4, size: 16, from: 0 });         // reads the data set (and kept caches before)
  for (const p of first) ds.addMade(p);                                        // the made players are now in the data set
  const again = makeSquad(ds, 1, { style: 'pro', seed: 9, size: 16, from: 0 });
  const fresh = makeSquad(new DataSet({ ...files, ...ds.output() }), 1, { style: 'pro', seed: 9, size: 16, from: 0 });
  assert.deepEqual(again, fresh, 'the same squad as on a fresh data set of the same bytes');
  const pairs = new Set(first.map((p) => `${p.names.first},${p.names.second}`));
  assert.ok(again.every((p) => !pairs.has(`${p.names.first},${p.names.second}`)), 'no pair a made player has');
  // The made club's own players count neither in its league nor as donors: the league reads as before them.
  const before = leagueProfile(new DataSet(files), 1, { exclude: 1 }), after = leagueProfile(ds, 1, { exclude: 1 });
  assert.deepEqual([after.ca, after.foreign], [before.ca, before.foreign]);
});

test('C55: making one player again fits the league the squad was fitted to (from)', () => {
  const ds = league(), prof = leagueProfile(ds, 0, { exclude: 1 }), P = (q) => prof.percentile('ca', q);
  const s = makeSquad(ds, 1, { style: 'pro', seed: 7, from: 0 });            // AC Milan, fitted to Serie A
  for (const seed of [99, 100, 101, 102]) {
    const again = makePlayer(ds, 1, s[4].slot, { style: 'pro', seed });
    assert.ok(again.ca >= P(75 - 7) && again.ca <= P(75 + 7), `first 11 player again: CA ${again.ca} not in ${P(68)}..${P(82)}`);
  }
  assert.equal(s[4].slot.from, 0, 'the slot names the club whose league it fits');
});

// A division of clubs of many nations (the game's "A Lower Division", 92 nations): its foreign share is read from the
// clubs of the made club's own nation there (the owner, 8 December 2026); a league of one nation is read as before.
function mixedLeague() {
  const ds = new DataSet(fakeDataSet({ mixed: true }));
  const add = (club, nation, k) => ds.add({ first: `M${club}x${k}`, second: `N${club}x${k}`, common: '', born: { year: 1978, month: 3, day: 1 + k }, nation, nation2: -2,
    club, contractEnd: null, ca: 60 + k, pa: 90 + k, positions: [1, 1, 20, 1, 1, 1, 1, 1, 1, 1, 20, 1], attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 10])) });
  for (let k = 0; k < 10; k++) { add(3, k < 9 ? 0 : 1, k); add(4, 2, k); add(5, 3, k); add(6, 1, k); }   // Roma Test: 9 Italians and 1 Argentine
  for (const [table, stem] of [[13, 'Nome'], [14, 'Cognome']]) {             // 30 names of Italy and of Argentina
    for (const [nation, tag] of [[0, ''], [1, 'Ar']]) {
      for (let k = 0; k < 30; k++) {
        const r = new Uint8Array(60), dv = new DataView(r.buffer), text = `${stem}${tag}${k}`;
        for (let c = 0; c < text.length; c++) r[c] = text.charCodeAt(c);
        dv.setInt32(0x33, ds.count(table), true); dv.setInt32(0x37, nation, true); r[0x3b] = 1;
        ds.append(table, r);
      }
    }
  }
  return new DataSet({ ...fakeDataSet({ mixed: true }), ...ds.output() });
}

test('a division of many nations: the league read from the clubs of the made club\'s nation there', () => {
  const ds = mixedLeague();
  const p = leagueProfile(ds, 2, { exclude: 2 });                     // Pro Test (Italy), A Lower Division
  assert.equal(p.ca.length, 10, 'Roma Test\'s players only, not Rio, Paris and Plata Test\'s');
  assert.ok(Math.abs(p.foreign - 0.1) < 1e-9, `foreign ${p.foreign}`);
  assert.equal(p.mixed, true);
  assert.equal(leagueProfile(ds, 0).mixed, false, 'Serie A, one nation: as before');
  const s = makeSquad(ds, 2, { style: 'pro', seed: 3 });
  assert.ok(s.filter((x) => x.nation === 0).length >= 16, `Italians ${s.filter((x) => x.nation === 0).length} of 22`);
  assert.ok(s.every((x) => x.nation === 0 || x.nation === 1), 'foreigners of the nations of those clubs only');
});

test('C63: a club alone for its nation in a division of many nations: the nation\'s clubs elsewhere, else the whole division; never a flat CA 60', () => {
  const ds = mixedLeague();
  // Rio Test, Brazil's only club anywhere: the whole division (Roma, Paris and Plata Test's 30 players).
  const rio = leagueProfile(ds, 4, { exclude: 4 });
  assert.deepEqual([rio.basis, rio.ca.length], ['division', 30]);
  const s = makeSquad(ds, 4, { style: 'pro', seed: 3 });
  assert.ok(new Set(s.map((x) => x.ca)).size > 3, `a spread of CA, not 22 x 60: ${s.map((x) => x.ca)}`);
  // Plata Test, Argentina's only club there, with Juventus made Argentine: the nation's clubs elsewhere.
  new DataView(ds.row(0, 0).buffer, ds.row(0, 0).byteOffset).setInt32(0x53, 1, true);
  const plata = leagueProfile(ds, 6, { exclude: 6 });
  assert.deepEqual([plata.basis, plata.ca.length], ['nation', 2], 'Del Piero and Buffon');
  assert.equal(leagueProfile(ds, 2, { exclude: 2 }).basis, 'nation-in-division', 'Pro Test: Roma Test, as before');
  assert.equal(leagueProfile(ds, 1).basis, 'league');
});

// C547: a foreign nation can run out of free names (the checks' sample data has 3 first names and 3 surnames of Argentina).
const pairs = (squad) => squad.map((p) => `${p.names.first},${p.names.second}`);

test('C547: a nation out of names does not refuse the squad: no seed is refused, no name twice', () => {
  const ds = new DataSet(clubData('1'));
  const before = createHash('sha256'), was = [25, 198, 215];          // the seeds the squad was refused for
  for (let seed = 1; seed <= 300; seed++) {
    const s = makeSquad(ds, 1, { style: 'pro', seed, from: 0 });
    assert.equal(new Set(pairs(s)).size, 22, `seed ${seed}`);
    if (!was.includes(seed)) before.update(JSON.stringify(s.map((p) => [p.names, p.nation, p.ca, p.pa, p.born, p.positions, p.attrs])));
  }
  // The other 297 squads are what they were before the fix (a change to the generator itself changes this).
  assert.equal(before.digest('hex'), '10ba97927ba3c72ebbd2dfef574965f6dc7f01ee71341e2bee3d93883be60487');
});

test('C547: names of the club\'s nation next, then of any nation; refused only when there is none', () => {
  const ds = new DataSet(clubData('1'));
  const squad = (nation) => Array.from({ length: 144 }, (_, k) => ({ names: { first: firsts(nation)[Math.floor(k / 12)], second: seconds(nation)[k % 12] } }));
  const rows = (t, nation) => Array.from({ length: ds.count(t) }, (_, i) => i).filter((i) => ds.row(t, i).at(0x37) === nation && ds.name(t, i));
  const firsts = (n) => rows(13, n), seconds = (n) => rows(14, n);
  const argentine = firsts(1).flatMap((f) => seconds(1).map((s) => ({ names: { first: f, second: s } })));
  const italian = squad(0);
  // a league all of foreigners from Argentina, fitted to a club of Italy
  const profile = { ...leagueProfile(ds, 0), foreign: 1, foreignNations: [1], foreignWeights: [1] };
  const make = (used) => makePlayer(ds, 1, { pos: 'F', side: 'C', from: 0 }, { style: 'pro', seed: 5, squad: used, profile });
  const next = make(argentine);
  assert.equal(next.nation, 1, 'still an Argentinian');
  assert.ok(firsts(0).includes(next.names.first) && seconds(0).includes(next.names.second), 'a name of Italy');
  const any = make([...argentine, ...italian]);
  assert.ok(!pairs([...argentine, ...italian]).includes(pairs([any])[0]));
  const all = Array.from({ length: ds.count(13) }, (_, f) => Array.from({ length: ds.count(14) }, (_, s) => ({ names: { first: f, second: s } }))).flat();
  assert.throws(() => make(all), /no free name/);
});
