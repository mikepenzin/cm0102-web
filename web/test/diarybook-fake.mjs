// A made-up Career diary as this browser would have kept it (diarystore.js), for the screens: the careers of the design's
// mockups (docs/shots/career-diary/), each made by the diary's own functions, so that no rule of diary.js is told twice.
// Used by the component tests (web/app/src/careers/), and by careers-check.mjs, which puts it into the page's IndexedDB.
import { addLook, addPeople, keyOf, mergeCareers, removeCareer, setNote } from '../diary.js';
import { look, results, season } from './diary-fake.mjs';

const LEEDS = [3747, 'Leeds United'], BETIS = [1200, 'Real Betis'], GBG = [2100, 'IFK Göteborg'];
const PREM = [7, 'English Premier Division'], LIGA = [40, 'Spanish First Division'], ALLS = [60, 'Swedish Premier Division'];
const CL = [300, 'European Champions Cup'], FA = [351, 'English FA Cup'], LC = [352, 'English League Cup'], COPA = [360, 'Spanish Cup'], SVC = [370, 'Swedish Cup'];
const T0 = Date.parse('2026-12-20T18:00:00Z'), DAY = '2026-12-20';

// The players of a season: the scorers given, and one with the rest of the goals less the ones missing.
let numbers = new Map();
const number = (n) => { if (!numbers.has(n)) numbers.set(n, numbers.size); return numbers.get(n); };
const people = (list, more = {}) => ({ g: 2010200, done: 1, p: list.map(([n, games, goals, rating]) => [number(n), n, games, goals, Math.round(games * rating), 3]), ...more });
const goalsOf = (list) => list.reduce((n, [, , g]) => n + g, 0);

// rows: [{ y, club, comp, pos, w, d, l, won, squad: [[name, games, goals, rating]], in: [name, fee, from], miss, note }]
function career(rows, { name = 'Tom Hartley', place = 0, seed = 1, at = T0, players = true, read = true, ...more } = {}) {
  const seasons = rows.map((r) => season(r.y, { club: r.club, comp: r.comp, pos: r.pos, seed, gf: goalsOf(r.squad ?? []) + (r.miss ?? 0) || 40,
    res: read ? results(r.w, { d: r.d, l: r.l, won: r.pos === 1 ? [r.comp, ...(r.won ?? [])] : r.won ?? [] }) : null, ...more }));
  let { rec } = addLook(null, look(seasons, { place, name }), { at, day: DAY });
  const keys = seasons.map((s) => keyOf(s.y, s.mark));
  rows.forEach((r, i) => {
    if (players && r.squad) rec = addPeople(rec, keys[i], people(r.squad, r.in ? { in: r.in } : {})).rec;
    if (r.note) rec = setNote(rec, keys[i], r.note, at + i);
  });
  return { rec, seasons, keys, tip: keys.at(-1) };
}

const HARTLEY = [
  { y: 2001, club: LEEDS, comp: PREM, pos: 5, w: 24, d: 10, l: 14, squad: [['Paul Renshaw', 36, 17, 7.31], ['Gareth Pryce', 35, 6, 7.4], ['Iker Zubeldia', 30, 9, 7.1]], miss: 12, in: ['Iker Zubeldia', 6500000, 'Real Sociedad'], note: 'Took over a side in debt. Fifth felt like a title.' },
  { y: 2002, club: LEEDS, comp: PREM, pos: 3, w: 27, d: 11, l: 14, squad: [['Paul Renshaw', 32, 21, 7.4], ['Mats Ekberg', 34, 19, 7.9], ['Gareth Pryce', 37, 7, 7.4], ['Dario Conti', 9, 1, 6.9]], in: ['Mats Ekberg', 9000000, 'Brøndby'] },
  { y: 2003, club: LEEDS, comp: PREM, pos: 4, w: 29, d: 9, l: 17, won: [FA], squad: [['Mats Ekberg', 35, 19, 7.8], ['Paul Renshaw', 26, 13, 7.2], ['Dario Conti', 30, 12, 7.3], ['Gareth Pryce', 34, 5, 7.5]], in: ['Dario Conti', 7200000, 'Udinese'], note: 'Cardiff in the rain. Conti in the 88th minute.' },
  { y: 2004, club: LEEDS, comp: PREM, pos: 2, w: 33, d: 10, l: 12, squad: [['Mats Ekberg', 36, 26, 8.1], ['Luis Amaro', 33, 11, 7.6], ['Dario Conti', 31, 16, 7.4], ['Gareth Pryce', 33, 4, 7.3]], in: ['Luis Amaro', 12500000, 'Porto'] },
  { y: 2005, club: LEEDS, comp: PREM, pos: 1, w: 37, d: 8, l: 9, won: [LC], squad: [['Mats Ekberg', 36, 29, 8.2], ['Luis Amaro', 32, 12, 7.8], ['Jonas Brandt', 34, 11, 7.5], ['Gareth Pryce', 32, 3, 7.4]], in: ['Jonas Brandt', 10000000, 'Hertha BSC'], note: 'Champions at last, four years after the board wanted me out.' },
  { y: 2006, club: LEEDS, comp: PREM, pos: 1, w: 38, d: 7, l: 11, won: [CL], squad: [['Luis Amaro', 33, 24, 7.9], ['Mats Ekberg', 35, 15, 7.7], ['Rui Falcão', 36, 22, 7.81]], in: ['Rui Falcão', 18000000, 'Sporting'] },
  { y: 2008, club: BETIS, comp: LIGA, pos: 9, w: 17, d: 12, l: 17, squad: [['Óscar Lebrón', 35, 14, 7.5], ['Emil Sørby', 30, 9, 7.2]], in: ['Emil Sørby', 3100000, 'Rosenborg'], note: 'A year out of work, then Seville. Nobody expected much.' },
  { y: 2009, club: BETIS, comp: LIGA, pos: 4, w: 25, d: 11, l: 13, won: [COPA], squad: [['Óscar Lebrón', 36, 22, 7.7], ['Nico Haas', 31, 12, 7.4]], in: ['Nico Haas', 5400000, 'Freiburg'] },
];
const LINDQVIST = [
  { y: 2001, club: GBG, comp: ALLS, pos: 6, w: 14, d: 8, l: 9, squad: [['Henrik Dahl', 24, 9, 7.1], ['Joel Aronsson', 22, 7, 7]] },
  { y: 2002, club: GBG, comp: ALLS, pos: 2, w: 19, d: 7, l: 6, squad: [['Henrik Dahl', 26, 14, 7.5], ['Joel Aronsson', 25, 8, 7.2]] },
  { y: 2003, club: GBG, comp: ALLS, pos: 1, w: 22, d: 7, l: 5, squad: [['Henrik Dahl', 26, 17, 7.8], ['Joel Aronsson', 24, 10, 7.4]] },
  { y: 2004, club: GBG, comp: ALLS, pos: 3, w: 17, d: 8, l: 7, squad: [['Henrik Dahl', 25, 13, 7.4], ['Joel Aronsson', 21, 6, 7.1]] },
  { y: 2005, club: GBG, comp: ALLS, pos: 1, w: 22, d: 5, l: 5, won: [SVC], squad: [['Henrik Dahl', 26, 18, 7.9], ['Joel Aronsson', 26, 11, 7.5]], in: ['Joel Aronsson', 850000, 'Örgryte'], note: 'The double, on the smallest budget in the league.' },
  { y: 2006, club: GBG, comp: ALLS, pos: 2, w: 18, d: 6, l: 7 },
];
// Two versions from 2003 on, facts that are not certain, a note written on two devices.
function branched() {
  const A = [
    { y: 2001, club: LEEDS, comp: PREM, pos: 8, w: 18, d: 12, l: 19, squad: [['Paul Renshaw', 30, 11, 7.1], ['Gareth Pryce', 32, 9, 7], ['Alan Shaw', 34, 18, 7]], miss: 14 },
    { y: 2002, club: LEEDS, comp: PREM, pos: 7, w: 19, d: 13, l: 18, squad: [['Paul Renshaw', 33, 16, 7.2], ['Alan Shaw', 31, 8, 7]], miss: 6, in: ['Alan Shaw', 900000, 'Barnsley'] },
  ];
  const last = (pos, w, more) => ({ y: 2003, club: LEEDS, comp: PREM, pos, w, d: 14, l: 15, squad: [['Paul Renshaw', 34, 18, 7.5], ['Mats Ekberg', 28, 12, 7.4]], in: ['Mats Ekberg', 8000000, 'Brøndby'], ...more });
  const one = career([...A, last(6, 21, { note: 'Kept the job on the last day.' })], { seed: 3, at: T0 - 3000 });
  const two = career([...A, last(11, 14)], { seed: 3, at: T0 - 9000 });
  const other = { ...one.rec, n: {} }, key = one.keys[2];
  const written = setNote(other, key, 'Kept the job. Just.', T0 - 9000);
  return { ...one, rec: mergeCareers(mergeCareers(one.rec, two.rec), written) };
}

const LONG = 'Bartholomew Fitzgerald-Wiśniewska-Kowalczyk';
// n seasons one after another, a club for each ten of them.
function long(n, { name = 'Aleksandra Wiśniewska-Kowalczyk', seed = 20, at = T0 - 20000, players = true } = {}) {
  const CLUBS = [LEEDS, BETIS, [9001, 'Borussia Mönchengladbach Amateure'], [9002, 'Wolverhampton Wanderers'], GBG, [9003, 'Deportivo de La Coruña']];
  return career(Array.from({ length: n }, (_, i) => ({ y: 2001 + i, club: CLUBS[Math.floor(i / 10) % 6], comp: PREM, pos: 1 + ((i * 7 + 2) % 19), w: 15 + (i % 15), d: 8, l: 10, won: i % 6 === 5 ? [FA] : [],
    squad: Array.from({ length: 24 }, (_x, k) => [`${LONG.slice(k % 9)} ${Math.floor(i / 8)}`, 30 - (k % 8), Math.max(0, 14 - k), 7 + (k % 9) / 10]), in: ['Aleksandr Vyacheslavovich Ivanov', 23400000, 'x'] })), { name, seed, at, players });
}

// The saves of this device: { name: { place, careers: [{ id, tip }] } } as a look left them; the marks need the files'
// size and time (sig). files: what careers-check writes, [{ name, size, at }].
export function madeUp({ many = 0 } = {}) {
  numbers = new Map();
  const tom = career(HARTLEY), anna = career(LINDQVIST, { name: 'Anna Lindqvist', place: 0, seed: 7, at: T0 - 1000 }), again = branched();
  const all = [tom, anna, again];
  for (let i = 0; i < many; i++) all.push(long(1 + (i % 7) * 3, { name: `${LONG} ${i + 1}`, seed: 40 + i, at: T0 - 30000 - i }));
  const files = [{ name: 'Leeds 2010-07-02.sav', size: 1201, at: T0, of: tom }, { name: 'Leeds again.sav', size: 1202, at: T0 - 3000, of: again }];
  return { careers: all.map((c) => c.rec), files, tom, anna, again };
}
export const entryOf = (rec) => ({ rec, etag: null, rev: 1, sent: 0 });
export const lookedOf = (files, more = {}) => ({ saves: Object.fromEntries(files.map((f) => [f.name, { sig: `${f.size}:${f.at}`, g: 2010200, careers: [{ id: f.of.rec.id, tip: f.of.tip }] }])), ...more });
// n seasons that won everything: the league and six cups, every year.
export const winner = (n) => career(Array.from({ length: n }, (_, i) => ({ y: 2001 + i, club: LEEDS, comp: PREM, pos: 1, w: 40, d: 9, l: 5,
  won: [CL, [325, 'Intercontinental Cup'], FA, LC, [353, 'English Charity Shield'], [329, 'European Super Cup']] })), { name: 'Bartholomew Fitzgerald', seed: 30, at: T0 - 30000 });
export { career, long, HARTLEY, LINDQVIST, T0 };
export const removed = (rec) => removeCareer(rec, T0 + 1);
// Puts it into a store of diarystore.js, under who.
export async function fill(store, who, { careers, files }, drafts = {}) {
  for (const rec of careers) await store.change(who, rec.id, () => ({ entry: entryOf(rec), drafts: drafts[rec.id] ?? {} }));
  await store.change(who, null, () => ({ looked: lookedOf(files) }));
}
