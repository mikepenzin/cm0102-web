// The squad generator of Create your own club on the game's own data (3.9.68): each style's squad lands in its CA band
// of the league, in leagues from the Premier Division to the Conference and abroad; names of the nation; no real pair.
// Runs only with CM_GAME_DIR (the folder with cm0102.exe and Data).
// Run: cd web && CM_GAME_DIR=~/cm0102-game node --test test/clubgen-real.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ATTRIBUTES, DATA_SET_FILES, DataSet } from '../dataset.js';
import { STYLES, clubDefaults, leagueProfile, makeSquad } from '../clubgen.js';

const dir = process.env.CM_GAME_DIR;
const skip = dir ? false : 'CM_GAME_DIR is not set';
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
// The bands (percentiles of the league's CA): the best 11's mean and the rest's mean; for youth the older players'.
const BANDS = { pro: [[65, 85], [28, 52]], semi: [[40, 60], [10, 32]], amateur: [[15, 35], [0, 22]], youth: [[45, 80], null] };

test('every style in its band, in six leagues; names of the club\'s nation; attributes 1..20', { skip }, () => {
  const data = join(dir, 'Data'), have = new Map(readdirSync(data).map((f) => [f.toLowerCase(), f]));
  const ds = new DataSet(Object.fromEntries(DATA_SET_FILES.map((f) => [f, new Uint8Array(readFileSync(join(data, have.get(f))))])));
  const byName = new Map(ds.clubs().map((c) => [c.name, c.id]));
  for (const name of ['Leicester City', 'Exeter City', 'Woking', 'Elgin City', 'Lecce', 'Grimsby Town']) {
    const id = byName.get(name), prof = leagueProfile(ds, id), P = (q) => prof.percentile('ca', q);
    for (const style of STYLES) {
      for (const seed of [1, 2, 3]) {
        const s = makeSquad(ds, id, { style, seed, attrs: ATTRIBUTES });
        const [first, rest] = BANDS[style];
        const lead = style === 'youth' ? s.filter((p) => p.slot.veteran) : s.filter((p) => p.slot.first);
        const m = mean(lead.map((p) => p.ca));
        assert.ok(m >= P(first[0]) && m <= P(first[1]), `${name} ${style} ${seed}: best ${m} not in ${P(first[0])}..${P(first[1])}`);
        if (rest) {
          const r = mean(s.filter((p) => !p.slot.first).map((p) => p.ca));
          assert.ok(r >= P(rest[0]) && r <= P(rest[1]), `${name} ${style} ${seed}: rest ${r} not in ${P(rest[0])}..${P(rest[1])}`);
        } else {
          const young = s.filter((p) => !p.slot.veteran);
          assert.ok(mean(young.map((p) => p.pa)) >= prof.percentile('pa', 55), `${name} youth: PA`);
          assert.ok(mean(young.map((p) => p.ca)) <= P(50), `${name} youth: CA`);
        }
        assert.ok(s.every((p) => Object.values(p.attrs).every((v) => v >= 1 && v <= 20)));
        const home = s.filter((p) => p.nation === prof.nation);
        assert.ok(home.length >= s.length * (1 - prof.foreign) - 6, `${name}: ${home.length} of the nation`);
      }
    }
    const d = clubDefaults(ds, id, 'pro');
    assert.ok(d.cash < 1.5 * d.reputation ** 2);
  }
});

test('"A Lower Division" (clubs of 92 nations): a German club\'s squad is read from the German clubs there; a real league as before', { skip }, () => {
  const data = join(dir, 'Data'), have = new Map(readdirSync(data).map((f) => [f.toLowerCase(), f]));
  const ds = new DataSet(Object.fromEntries(DATA_SET_FILES.map((f) => [f, new Uint8Array(readFileSync(join(data, have.get(f))))])));
  const germany = ds.nations().find((n) => n.name === 'Germany').id;
  const club = ds.clubs().find((c) => c.name === '1.FC Bocholt').id;           // a German club of A Lower Division
  const prof = leagueProfile(ds, club, { exclude: club });
  assert.equal(prof.mixed, true);
  assert.ok(prof.foreign > 0.12 && prof.foreign < 0.22, `foreign share ${prof.foreign} (the German clubs there: about 17%)`);
  const i32 = (b, o) => new DataView(b.buffer, b.byteOffset).getInt32(o, true);
  let german = 0, named = 0;
  for (const seed of [1, 2, 3]) {
    const s = makeSquad(ds, club, { style: 'pro', seed, attrs: ATTRIBUTES });
    for (const p of s) {
      if (p.nation !== germany) continue;
      german++;
      if (i32(ds.row(13, p.names.first), 0x37) === germany && i32(ds.row(14, p.names.second), 0x37) === germany) named++;
    }
  }
  assert.ok(german >= 3 * 15, `${german} Germans in three squads of 22`);
  assert.equal(named, german, 'every German with a German first name and surname');
  // C63: Esbo Bollklubb is Finland's only club in A Lower Division; Finland has 237 clubs: the nation's clubs anywhere.
  const esbo = ds.clubs().find((c) => c.name === 'Esbo Bollklubb').id, f = leagueProfile(ds, esbo, { exclude: esbo });
  assert.equal(f.basis, 'nation');
  assert.ok(f.ca.length > 100, `${f.ca.length} Finnish club players`);
  const es = makeSquad(ds, esbo, { style: 'pro', seed: 1, attrs: ATTRIBUTES });
  assert.ok(new Set(es.map((p) => p.ca)).size > 8, `a spread of CA: ${es.map((p) => p.ca)}`);
  const exeter = ds.clubs().find((c) => c.name === 'Exeter City').id, e = leagueProfile(ds, exeter, { exclude: exeter });
  assert.equal(e.mixed, false);
  assert.ok(e.foreign > 0.18 && e.foreign < 0.26, `English Third Division as before: ${e.foreign}`);
});
