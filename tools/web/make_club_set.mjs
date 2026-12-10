// Makes a club in a data set as the page's Create club does (web/dataset.js takeOver and addMade, web/clubgen.js
// makeSquad), for a run of the real game on it (docs/research/2026-12-09-update-team-create.md, the engine run): a club
// of a league of the nation taken over (the club of the second tier with the most players that the game does not look
// for), its squad of 22 made players (style pro), and one player made as Create player makes him (no club).
// Usage: node tools/web/make_club_set.mjs <data set folder> <out folder> <game folder> [nation]
//   <game folder>: the folder with cm0102.exe (the key clubs) and Data (the game's own data, for the date shift).
// Prints one line of JSON: { club, name, league, rows, format, season }.
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ATTRIBUTES, DATA_SET_FILES, DataSet, dateShift } from '../../web/dataset.js';
import { clubDefaults, makeSquad } from '../../web/clubgen.js';
import { keyClubNames } from '../../web/keyclubs.js';
import { keyFold } from '../../web/keyclubs.js';

const [src, out, game, nation = 'England'] = process.argv.slice(2);
const load = (dir) => {
  const have = new Map(readdirSync(dir).map((f) => [f.toLowerCase(), f]));
  return Object.fromEntries(DATA_SET_FILES.map((f) => [f, new Uint8Array(readFileSync(join(dir, have.get(f))))]));
};
const files = load(src), ds = new DataSet(files), base = new DataSet(load(join(game, 'Data')));
ds.shift = dateShift(ds, base);
const keys = keyClubNames(readFileSync(join(game, 'cm0102.exe')));
const fit = ds.clubs().filter((c) => ds.nationName(c.nation) === nation && ds.takeOverProblem(c.id, keys) === null && !keys.has(keyFold(c.name)))
  .map((c) => ({ ...c, club: ds.club(c.id) }));
// The leagues of the nation by the reputation of their clubs: the second one.
const leagues = [...new Set(fit.map((c) => c.club.league))].map((l) => {
  const reps = fit.filter((c) => c.club.league === l).map((c) => c.club.reputation).sort((a, b) => a - b);
  return { l, rep: reps[Math.floor(reps.length / 2)] };
}).sort((a, b) => b.rep - a.rep);
const league = (leagues[1] ?? leagues[0]).l;
const pick = fit.filter((c) => c.club.league === league).sort((a, b) => b.club.squad.length - a.club.squad.length || a.id - b.id)[0];
const old = pick.club, d = clubDefaults(ds, pick.id, 'pro');
ds.takeOver(pick.id, { name: 'Test Rovers', short: 'Test Rovers', reputation: d.reputation, cash: d.cash, status: d.status, kit: old.kit,
  stadium: 'Rovers Park', capacity: Math.max(old.stadium?.capacity ?? 0, 8000) }, keys);
const rows = makeSquad(ds, pick.id, { style: 'pro', size: 22, seed: 7, attrs: ATTRIBUTES }).map((p) => ds.addMade(p));
rows.push(ds.addMade({ names: { first: 'Testfirst', second: 'Testsecond', common: '' }, born: { year: ds.season - 16, month: 3, day: 3 },
  nation: old.nation, nation2: -1, club: -1, contractEnd: null, ca: 80, pa: 190, positions: [1, 1, 1, 1, 20, 1, 1, 1, 1, 1, 20, 1],
  attrs: Object.fromEntries(ATTRIBUTES.map((a) => [a.name, 12])) }));
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src)) copyFileSync(join(src, f), join(out, f));
const have = new Map(readdirSync(src).map((f) => [f.toLowerCase(), f]));
for (const [f, b] of Object.entries(ds.output())) writeFileSync(join(out, have.get(f.toLowerCase()) ?? f), b);
console.log(JSON.stringify({ club: pick.id, was: old.name, name: 'Test Rovers', league, rows: rows.length, format: ds.format, season: ds.season }));
