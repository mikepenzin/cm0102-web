// The squad generator of Create your own club (docs/features/ideas/create-your-own-club/README.md): a squad of made
// players for a club of a data set, in a club style, fitted to the club's league and nation. No DOM; runs in the page
// and in Node (test/clubgen.test.js). Its players are fields for DataSet.addMade (dataset.js).
//
// The rules, from docs/research/2026-12-06-own-club-generated-players.md ("the note"):
// - Strength relative to the league: each style takes percentiles of the CA of the league's own players (CA above 0),
//   read from the data set: in every league a club's best 11 sit at about P70..P80 and players 12 to 22 at about
//   P25..P50 (the note, section 3, "The numbers by league"). The game sets the level of 18 attributes from CA at a new
//   game (database_player_initialisation 0x535a80, 0x53898b..0x538a68), so CA is the level and the attributes the shape.
// - PA from CA and age: CA/PA of the data's players by age (docs/research/2026-12-06-own-club-ca-pa-by-age.tsv). The
//   young of a youth-driven club take the youth players' rule of the game: PA high, CA = 0.25·PA + rand(0.6·PA)
//   (PLAYER_REGEN::regenerate_as_youth_player 0x7abac0, 0x7ac3dd..0x7ac73b), capped by age and at the league's median.
// - Attributes: a donor's shape, as the game fills an attribute of 0 (0x537636..0x537bd3): a real player of similar CA
//   and the same position group among random ones, each value moved by (CA - donor CA)/10 and rand(6) - 3; with no
//   donor value rand(11) + CA/10 - 5. Kept 1..20, so the editor shows them and an edit stays.
// - Names: rows the name tables have already, of the player's nation, picked as the game picks a name for a nation
//   (database_pick_first_name_for_nation 0x539c60, ..._second_name_... 0x53a1b0): in a run of more than 100 rows the
//   best of 20 random rows by the count byte (signed, 0x539cec..0x539cf7), a first name of one letter or with "." passed
//   over (0x539cf9..0x539d38). A run of 100 or fewer: the game takes another nation's run through its group's jump table
//   (0x539df0..0x539f0e); here a random row of the nation's own run (its names), or of the whole table when it has
//   none. No pair of first name and surname that a real person of the data has, none twice in the squad.
//   A nation with no free pair left gives way to the club's nation, then to any.
// - Nations: the club's; foreigners at the league's own share, of the nations of the league's foreign players.

export const STYLES = ['pro', 'semi', 'amateur', 'youth'];

// The positions (savedit.js POSITIONS): GK, SW, D, DM, M, AM, F, WB, then the sides R, L, C, and Free Role.
const P = { GK: 0, SW: 1, D: 2, DM: 3, M: 4, AM: 5, F: 6, WB: 7, R: 8, L: 9, C: 10 };

// The squad's slots in order: the first 11 a team (4-4-2), then the rest; a squad of n takes the first n.
const SLOTS = [
  ['GK', 'C'], ['D', 'R'], ['D', 'C'], ['D', 'C'], ['D', 'L'], ['M', 'R'], ['M', 'C'], ['M', 'C'], ['M', 'L'], ['F', 'C'], ['F', 'C'],
  ['GK', 'C'], ['D', 'C'], ['M', 'C'], ['F', 'C'], ['D', 'R'], ['D', 'L'], ['DM', 'C'], ['AM', 'C'], ['F', 'C'], ['D', 'C'], ['GK', 'C'],
  ['M', 'R'], ['M', 'L'], ['F', 'C'], ['DM', 'C'], ['D', 'C'], ['AM', 'C'], ['WB', 'R'], ['WB', 'L'],
];
// A youth-driven club's older players: these slots (5, or 6 in a squad of 22 or more).
const YOUTH_VETERANS = [0, 2, 6, 9, 3, 7];

// Per style: the CA percentile of the best 11 and of the rest (with a spread), the ages of each, how far PA lies above
// CA (1: as the data's players of that age, 0: PA = CA), the club's professional status (club +0x64) and its money.
const STYLE = {
  pro: { first: [75, 7], rest: [40, 10], ageFirst: [22, 31], ageRest: [18, 34], growth: 1, status: 1, rep: 1, cash: 0.3 },
  semi: { first: [50, 7], rest: [20, 8], ageFirst: [23, 33], ageRest: [19, 34], growth: 0.6, status: 2, rep: 0.8, cash: 0.2 },
  amateur: { first: [25, 7], rest: [10, 5], ageFirst: [18, 36], ageRest: [18, 36], growth: 0.3, status: 3, rep: 0.65, cash: 0.1 },
  youth: { veteran: [50, 75], ageVeteran: [27, 32], ageYoung: [17, 21], paYoung: [60, 95], growth: 1, status: 1, rep: 0.9, cash: 0.25 },
};

// CA/PA of the data's players by age, 15..36 (own-club-ca-pa-by-age.tsv, ca/pa_mean).
const RATIO = [0.415, 0.5, 0.544, 0.591, 0.643, 0.692, 0.715, 0.743, 0.765, 0.784, 0.803, 0.812, 0.816, 0.828, 0.829, 0.829,
  0.835, 0.832, 0.828, 0.823, 0.798, 0.77];
const ratio = (age) => RATIO[Math.max(0, Math.min(RATIO.length - 1, age - 15))];
// The highest CA of a young player by age (the youth players' caps of 80 to 110, the note, section 3).
const youthCap = (age) => Math.min(110, 80 + 10 * Math.max(0, age - 16));

// A seeded random source (mulberry32): rng() in [0, 1); rng.int(n) 0..n-1. The same seed, the same squad.
export function random(seed) {
  let a = (Number(seed) >>> 0) || 1;
  const rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.int = (n) => Math.floor(rng() * n);
  rng.between = (lo, hi) => lo + rng.int(hi - lo + 1);
  return rng;
}

const i32 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(o, true);
const i16 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(o, true);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

// A position group from 12 position ratings: the group of the highest of GK..WB.
export function positionGroup(pos) {
  let best = 0;
  for (let k = 1; k < 8; k++) if (pos[k] > pos[best]) best = k;
  return best === P.GK ? 'GK' : best === P.SW || best === P.D || best === P.WB ? 'D' : best === P.F ? 'F' : 'M';
}

// The data set as it is now (code review C54: no cache outlives a call, as DataSet changes in place): its players
// (people) and the pairs of first name and surname its people have (pairs). makeSquad reads it once for its players.
function readData(ds) { return { people: people(ds), pairs: realPairs(ds) }; }

// The players of the data set with a player row: { row, nation, club, ca, pa, group, data } (data: the player row).
function people(ds) {
  const out = [], nP = ds.count(10), link = ds.link.player;
  for (let i = 0; i < ds.count(6); i++) {
    const s = ds.row(6, i), d = i32(s, link);
    if (!(s[0x5f] & 2) || d < 0 || d >= nP) continue;
    const p = ds.row(10, d);
    out.push({ row: i, nation: i32(s, 0x1a), club: i32(s, 0x39), ca: i16(p, 5), pa: i16(p, 7), group: positionGroup(p.subarray(0x0f, 0x1b)), staff: s, data: p });
  }
  return out;
}

// The league of club `id` as the generator reads it: the CA and PA (above 0) of the players of the clubs of its
// division, sorted, leaving out the players of club `exclude` (the made club: its own players, old or made, are not
// the league it is fitted to). A division whose clubs are of many nations (no nation holds half of them: the game's
// data has two, "A Lower Division" of 92 nations and "A Premier Division" of 79, which gather the clubs of no league)
// is read from the clubs of the club's own nation there (mixed: true; the owner, 8 December 2026), so its foreign
// share is that nation's, as in a league; every other division of the data holds one nation, or one with 86% or more; the share of them of another nation than the club's and those nations (most first); the
// reputations of its clubs. percentile(kind, q): the value at q (0..100) of 'ca' or 'pa'.
export function leagueProfile(ds, id, { exclude = -1, people: all = people(ds) } = {}) {
  const club = ds.row(0, id), div = i32(club, 0x57), nation = i32(club, 0x53);
  const rows = [];                                     // [club, its nation, its division, its reputation]
  for (let i = 0; i < ds.count(0); i++) { const r = ds.row(0, i); rows.push([i, i32(r, 0x53), i32(r, 0x57), i16(r, 0x80)]); }
  const inDiv = div >= 0 ? rows.filter((r) => r[2] === div) : [];
  const mixed = mixedOf(inDiv.map((r) => r[1]));
  // The clubs read (basis): the division (a league); in a division of many nations its clubs of the club's nation,
  // else, when they have no player with an ability, the nation's clubs anywhere, else the whole division (code review
  // C63: a club alone for its nation there had nothing to fit, and its squad came out at CA 60 throughout).
  const rated = (set) => all.some((x) => set.has(x.club) && x.club !== exclude && x.ca > 0);
  let basis = 'league', chosen = inDiv;
  if (mixed) {
    const tries = [['nation-in-division', inDiv.filter((r) => r[1] === nation)], ['nation', rows.filter((r) => r[1] === nation)], ['division', inDiv]];
    [basis, chosen] = tries.find(([, set]) => rated(new Set(set.map((r) => r[0])))) ?? tries.at(-1);
  }
  const clubs = new Set(chosen.map((r) => r[0])), reputations = chosen.map((r) => r[3]);
  const ca = [], pa = [], away = new Map();
  let total = 0;
  for (const x of all) {
    if (!clubs.has(x.club) || x.club === exclude) continue;
    total++;
    if (x.ca > 0) ca.push(x.ca);
    if (x.pa > 0) pa.push(x.pa);
    if (x.nation !== nation && x.nation >= 0) away.set(x.nation, (away.get(x.nation) ?? 0) + 1);
  }
  ca.sort((a, b) => a - b); pa.sort((a, b) => a - b); reputations.sort((a, b) => a - b);
  const foreign = total ? [...away.values()].reduce((a, b) => a + b, 0) / total : 0;
  const foreignNations = [...away.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([n]) => n);
  const lists = { ca, pa, reputation: reputations };
  const percentile = (kind, q) => {
    const xs = lists[kind];
    return xs.length ? xs[Math.round(Math.max(0, Math.min(100, q)) / 100 * (xs.length - 1))] : 0;
  };
  return { division: div, nation, mixed, basis, ca, pa, reputations, foreign, foreignNations, foreignWeights: foreignNations.map((n) => away.get(n)), percentile };
}

// Whether clubs of these nations make a division of many nations: none of them holds half of the clubs.
function mixedOf(nations) {
  const count = new Map();
  for (const n of nations) count.set(n, (count.get(n) ?? 0) + 1);
  return nations.length > 0 && Math.max(...count.values()) * 2 < nations.length;
}

// Whether club `id`'s division gathers clubs of many nations (leagueProfile), for Create club's warning.
export function mixedDivision(ds, id) {
  const div = i32(ds.row(0, id), 0x57);
  if (div < 0) return false;
  const nations = [];
  for (let i = 0; i < ds.count(0); i++) { const r = ds.row(0, i); if (i32(r, 0x57) === div) nations.push(i32(r, 0x53)); }
  return mixedOf(nations);
}

// A name row of a nation (see the top). table: { count, text(i), nation(i), weight(i) }. first: the first names' rule.
export function pickName(table, nation, rng, { first = false } = {}) {
  const usable = (i) => { const t = table.text(i); return t.length > (first ? 1 : 0) && !(first && t.includes('.')); };
  const run = [];
  for (let i = 0; i < table.count; i++) if (table.nation(i) === nation) run.push(i);
  if (run.length > 100) {
    let best = -1;
    for (let n = 0; n < 20; n++) {
      const i = run[rng.int(run.length)];
      if (!usable(i)) continue;
      const w = (table.weight(i) << 24) >> 24;                     // the count byte, signed as the game compares it
      if (best < 0 || w > ((table.weight(best) << 24) >> 24)) best = i;
    }
    if (best >= 0) return best;
  }
  const pool = run.filter(usable);
  if (pool.length) return pool[rng.int(pool.length)];
  for (let n = 0; n < 1000; n++) { const i = rng.int(table.count); if (usable(i)) return i; }
  return -1;
}

function nameTable(ds, t) {
  return { count: ds.count(t), text: (i) => ds.name(t, i), nation: (i) => i32(ds.row(t, i), 0x37), weight: (i) => ds.row(t, i)[0x3b] };
}

// The pairs (first name row, surname row) of the data's people.
function realPairs(ds) {
  const out = new Set();
  for (let i = 0; i < ds.count(6); i++) { const s = ds.row(6, i); out.add(`${i32(s, 0x04)},${i32(s, 0x08)}`); }
  return out;
}

function positions([pos, side], rng) {
  const out = new Array(12).fill(1);
  out[P[pos]] = 20;
  if (pos === 'GK') { out[P.C] = 20; return out; }
  out[P[side]] = 20;
  // A second position at 15..18 for about half the players, next to the first.
  const near = { D: ['SW', 'WB', 'DM'], M: ['DM', 'AM', 'WB'], DM: ['D', 'M'], AM: ['M', 'F'], F: ['AM'], WB: ['D', 'M'] }[pos];
  if (rng() < 0.5) out[P[near[rng.int(near.length)]]] = rng.between(15, 18);
  if (side !== 'C' && rng() < 0.3) out[P.C] = rng.between(12, 17);
  return out;
}

// A date of birth for an age on 1 July of the season (the game's start).
function bornAt(age, season, rng) {
  const month = rng.between(1, 12), day = rng.between(1, 28);
  return { year: season - age - (month >= 7 ? 1 : 0), month, day };
}

// The attributes: a donor's shape (see the top), for ATTRIBUTES of dataset.js by name.
function attributes(all, attrs, ca, group, rng) {
  let donor = null, score = Infinity;
  for (let n = 0; n < 250 && all.length; n++) {
    const x = all[rng.int(all.length)];
    if (!(x.ca > 0)) continue;
    const s = Math.abs(x.ca - ca) + (x.group === group ? 0 : 60);
    if (s < score) { score = s; donor = x; }
  }
  const out = {};
  for (const a of attrs) {
    const v = donor ? (a.from === 'staff' ? donor.staff : donor.data)[a.off] : 0;
    out[a.name] = v > 0 ? clamp(v + (ca - donor.ca) / 10 + rng.int(6) - 3, 1, 20) : clamp(rng.int(11) + ca / 10 - 5, 1, 20);
  }
  return out;
}

// One made player for a slot of the squad: slot = { index, pos, side, first, veteran, from (the club whose league the
// squad fits, code review C55) }. opts: { style, seed, squad
// (the players made so far: their names are not used again), attrs (dataset.js ATTRIBUTES), season }.
export function makePlayer(ds, id, slot, { style, seed, squad = [], attrs = [], season = ds.season ?? 2001, data = readData(ds),
  profile = leagueProfile(ds, slot.from ?? id, { exclude: id, people: data.people }) }) {
  const st = STYLE[style];
  if (!st) throw Object.assign(new Error(`no such style: ${style}`), { key: 'no such style' });
  const rng = random(seed), prof = profile;
  const caAt = (q) => (prof.ca.length ? prof.percentile('ca', q) : 60);
  const paAt = (q) => (prof.pa.length ? prof.percentile('pa', q) : 100);
  let age, ca, pa;
  if (style === 'youth' && !slot.veteran) {
    age = rng.between(...st.ageYoung);
    pa = clamp(paAt(rng.between(...st.paYoung)), 1, 200);
    // Low CA: the game's rule, capped by age and at the league's median (a youth squad starts below the league).
    ca = clamp(Math.min(0.25 * pa + rng() * 0.6 * pa, youthCap(age), caAt(50)), 1, pa);
  } else {
    if (style === 'youth') { age = rng.between(...st.ageVeteran); ca = caAt(rng.between(...st.veteran)); }
    else {
      const [q, spread] = slot.first ? st.first : st.rest;
      age = rng.between(...(slot.first ? st.ageFirst : st.ageRest));
      ca = caAt(q + (rng() * 2 - 1) * spread);
    }
    ca = clamp(ca, 1, 200);
    const full = ca / ratio(age) * (0.9 + 0.2 * rng());
    const growth = style === 'amateur' && age <= 21 ? 1 : st.growth;
    pa = clamp(ca + (full - ca) * growth, ca, 200);
  }
  // The nation: foreign at the league's share.
  const nation = prof.foreignNations.length && rng() < prof.foreign
    ? prof.foreignNations[weighted(prof.foreignWeights, rng)] : prof.nation;
  const used = new Set(squad.map((p) => `${p.names.first},${p.names.second}`)), real = data.pairs;
  const firsts = nameTable(ds, 13), seconds = nameTable(ds, 14);
  let names = null;
  // A nation can run out of free names (code review C547): then the club's nation's, then any nation's (NaN has no run).
  for (const of of [nation, prof.nation, NaN]) {
    for (let n = 0; n < 200 && !names; n++) {
      const f = pickName(firsts, of, rng, { first: true }), s = pickName(seconds, of, rng);
      const key = `${f},${s}`;
      if (f >= 0 && s >= 0 && !used.has(key) && !real.has(key)) names = { first: f, second: s, common: 0 };
    }
  }
  if (!names) throw Object.assign(new Error('no free name for a made player'), { key: 'no free name for a made player' });
  const pos = positions([slot.pos, slot.side], rng);
  return { slot, names, born: bornAt(age, season, rng), nation, nation2: -2, club: id,
    contractEnd: { year: season + rng.between(1, 3), month: 6, day: 30 }, ca, pa, positions: pos,
    attrs: attributes(data.people.filter((x) => x.club !== id), attrs, ca, positionGroup(pos), rng) };
}

function weighted(weights, rng) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let k = 0; k < weights.length; k++) { x -= weights[k]; if (x < 0) return k; }
  return weights.length - 1;
}

// A squad of made players for club `id`: opts { style, size (16..30, 22 by default), seed, attrs, from (the club whose
// league to fit, the club itself by default) }. Each player carries his slot, for makePlayer (make one again).
export function makeSquad(ds, id, { style, size = 22, seed = 1, attrs = [], from = id } = {}) {
  if (!STYLE[style]) throw Object.assign(new Error(`no such style: ${style}`), { key: 'no such style' });
  if (!(Number.isInteger(size) && size >= 16 && size <= 30)) throw Object.assign(new Error('a squad has 16 to 30 players'), { key: 'a squad has 16 to 30 players' });
  const data = readData(ds), donors = { people: data.people.filter((x) => x.club !== id), pairs: data.pairs };
  const profile = leagueProfile(ds, from, { exclude: id, people: data.people }), seeds = random(seed), out = [];
  const veterans = new Set(YOUTH_VETERANS.slice(0, size >= 22 ? 6 : 5));
  for (let k = 0; k < size; k++) {
    const [pos, side] = SLOTS[k];
    const slot = { index: k, pos, side, first: k < 11, veteran: style === 'youth' && veterans.has(k), from };
    out.push(makePlayer(ds, id, slot, { style, seed: seeds.int(2 ** 31), squad: out, attrs, profile, data: donors }));
  }
  return out;
}

// The made club's money and standing by style: the reputation from the median of its league's clubs (lower for the
// lesser styles), the cash a share of what the game uses at it (below 1.5 x reputation², Finance::init_for_club
// 0x5962c9), the professional status (1 professional, 2 semi-professional, 3 amateur).
export function clubDefaults(ds, id, style) {
  const st = STYLE[style];
  if (!st) throw Object.assign(new Error(`no such style: ${style}`), { key: 'no such style' });
  const prof = leagueProfile(ds, id, { exclude: id });
  const median = prof.reputations.length ? prof.percentile('reputation', 50) : 1000;
  const reputation = clamp(Math.round(median * st.rep / 50) * 50, 50, 10000);
  const cash = Math.round(1.5 * reputation * reputation * st.cash / 1000) * 1000;
  return { reputation, cash, status: st.status };
}
