// The year ledger (web/README.md, "The year ledger"): what the page has seen of the player's careers, so that a year's
// story ("Your 2027 in CM") counts only what was achieved in that year. A save carries only the game's dates, so a
// season finished in 2026 and one finished in 2024 look the same in it; the ledger keeps, per career, each finished
// season with the real day (UTC) the page first saw it finished. Page and server alike (cloud.mjs checks a ledger with
// cleanLedger): no imports.
//
// A ledger: { v: 1, careers: { "<manager>|<first year>/<first club>": { s: { "<year>/<club>": { d: 'YYYY-MM-DD', f:
// facts } }, r: { "<year>/<club>": 'YYYY-MM-DD' } } } }. The career's key is the one yearSummary (yearcard.js) uses to
// count a career in two saves once; s: the finished seasons, d the day first seen finished; r: the running seasons,
// with the day first seen running.
//
// Two careers can have one manager name and one first club. career.js mark() tells them apart (8 hex digits, from the
// first finished season and its row in the final table): the career that has the key says so in m, and another one gets
// the key "<key>~<its mark>". A page or a server from before the marks (22 December 2026) keeps such a key as a career of
// its own and drops m, which the next look puts back. A career with no mark (no finished season yet) goes by the key alone.
//
// The facts of a season are kept, not read again from the saves at story time: a finished season never changes, but
// the save that holds it can go (deleted, written over with an older copy, a career started again in the same file,
// a cloud save replaced), and the story in December should still tell a season finished in March. They are only what
// the year card and the Season review already read (club, trophies, record, best and worst result, top scorer,
// player of the season, biggest signing and sale), cut short, a few hundred bytes a season.
// The page's own looks read a save light only (review C96: never a whole save beside the running game): a season is
// recorded with its day and what the light read has (year, club, league, place), marked p: 1, and gets its whole facts
// when the player opens the year card or a Season review, which read the save anyway (fill). A season whose save goes
// before that keeps only those: the story tells it as a season at its club (careersOfYear marks it partial: true, its
// record null).

//
// Whole facts can be too early (read between the last league day and the cup final), or have a cup in the wrong season (read
// before C230, career.js trophies). A later whole read of the same season adds what is new (join), and one with every
// league match (full) moves such a cup to its season (settle). t on an entry: 2, its trophies are placed by today's rule;
// 1, read since, but not with every match. v: the trophies moved away from it, so that an older page's copy does not bring
// one back. o: 1, a save of this career (its mark) has this season, so it is the career's own; without it, it may be another
// career's of that name, kept before the marks. q: the place an older page gave this season, when it is another (career.js
// wasPos), so that a merge knows that page's entry for the same one. A page from before keeps the facts and drops t, v, o, q.
// w on a career: the key and mark an older page has it under, as it did not see its first season (career.js older).
//
// A league with two tables a season (Argentina; career.js halves): the first half keeps the season's key, the second has
// "<year>/<club>/2" when the first is the manager's too. A page from before 23 December 2026 kept one entry, with
// December's finish and the matches of that calendar year. h on an entry: 1 or 2, read whole as that half; it wins over an
// entry of the same season without h (halved), which keeps the older day and players, and whose cups move as above.

import { oneOf } from './seasonrules.js';
export const LEDGER_VERSION = 1;
export const FIRST_YEAR = 2026;              // the ledger began in December 2026: its story counts every season before 2027
export const MAX_CAREERS = 200, MAX_SEASONS = 1500, MAX_BYTES = 1 << 20;
const NAME = 60;                             // characters of a name kept
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);     // the UTC day of a time
export const emptyLedger = () => ({ v: LEDGER_VERSION, careers: {} });
export const careerKey = (manager, first) => `${manager}|${first}`;
const MARK = /^[0-9a-f]{8}$/, SPLIT = /~([0-9a-f]{8})$/;
export const baseOf = (k) => k.replace(SPLIT, '');
export const seasonKey = (year, clubName, second = false) => `${year}/${clubName}${second ? '/2' : ''}`;
// The key of one of career.js's seasons: the one that the page before had for it (was), so that a kept season never moves and
// that page finds its own. Only one that it didn't show has a new key: a Brazilian state championship "<year>/<club>/s1".
export const seasonKeyOf = (s) => (s.was ? seasonKey(s.was.year, s.clubName, s.was.second) : s.was === null && s.spring ? `${s.year}/${s.clubName}/s${s.n ?? 1}` : seasonKey(s.year, s.clubName, s.second));
// The part of a season that one of them is: a half (1, 2), 3 one of Brazil's two leagues a year, 0 a whole season.
export const partOf = (s) => s.half || (s.spring === undefined ? 0 : 3);
// How the ledger knows the career of the manager m: { first, mark, older }, by the page before's first season and its mark, too.
// A career that begins with a season the game wrote no finish of has its own, and that page's as older (claim, takeOver).
export function identityOf(career, m, seasons) {
  const first = seasons.at(-1), mark = career.mark?.(m) ?? null, older = career.older?.(m) ?? null;
  if (older && !first.unwritten) return { first: older.first, mark: older.mark ?? mark, older: null };
  return { first: seasonKeyOf(first), mark, older };
}

const str = (x) => (typeof x === 'string' ? x.slice(0, NAME) : '');
const int = (x, max = 1e10) => (Number.isFinite(Number(x)) ? Math.max(-max, Math.min(max, Math.round(Number(x)))) : 0);
const num = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x) * 100) / 100 : 0);
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
// A person of a review: its name and those of its figures it has (kept as the review gave them, cut short).
const person = (p, extra) => (obj(p) ? Object.fromEntries(Object.entries({ name: str(p.name), ...extra(p) }).filter(([k]) => k === 'name' || p[k] !== undefined)) : null);
const player = (p) => ({ apps: int(p.apps, 999), goals: int(p.goals, 999), rating: num(p.rating), mom: int(p.mom, 999) });
const result = (g) => (obj(g) ? { us: int(g.us, 99), them: int(g.them, 99), opponent: str(g.opponent), compName: str(g.compName) } : null);

// The facts kept of a finished season: a career.js review (or the facts of another ledger, checked again), in the
// review's own shape, so yearSummary reads them as it reads a review.
export function factsOf(r) {
  const rec = obj(r?.record) ? r.record : {};
  return {
    ...oneOf(r), year: int(r?.year, 9999), clubName: str(r?.clubName), compName: str(r?.compName), pos: obj(r?.row) ? int(r.row.pos, 999) : int(r?.pos, 999),
    trophies: (Array.isArray(r?.trophies) ? r.trophies : []).slice(0, 20).filter(obj).map((x) => ({ compName: str(x.compName), won: x.won === true })),
    record: obj(r?.record) ? Object.fromEntries(['p', 'w', 'd', 'l', 'gf', 'ga'].map((k) => [k, int(rec[k], 9999)])) : null,
    biggestWin: result(r?.biggestWin), worstDefeat: result(r?.worstDefeat),
    topScorer: person(r?.topScorer, player),
    playerOfSeason: person(r?.playerOfSeason, player),
    signing: person(r?.signing, (p) => ({ fee: int(p.fee), from: str(p.from) })),
    sale: person(r?.sale, (p) => ({ fee: int(p.fee), to: str(p.to) })),
  };
}

// The key of a career ({ manager, first, mark, pos: its first season's place, 0 not known, wasPos: career.js, row: the club's
// row of its final table or null, older: career.js }) in a ledger. An entry kept before the marks is the career's, unless its first season ended
// in another place, or its matches (not fewer than the league's) cannot hold the row.
export function keyIn(ledger, { manager, first, mark = null, pos = 0, wasPos = 0, row = null, older = null }) {
  const base = careerKey(manager, first);
  if (!mark) return base;
  const split = `${base}~${mark}`, c = ledger.careers[base];
  if (ledger.careers[split]) return split;
  if (!c || c.m === mark || (older?.first === first && older.mark && c.m === older.mark)) return base;
  const was = c.s[first]?.f;
  return c.m || (was?.pos && pos && was.pos !== pos && was.pos !== wasPos) || (row && was?.record && was.record.p >= row.p && more(row, was.record) < 0) ? split : base;
}

// The careers' marks put on the entries that have none yet, and o on their seasons; and for a career that begins before the
// one a page of before kept (career.js older), w: that one's key. Returns the number put.
export function claim(ledger, careers) {
  let n = 0;
  for (const c of careers) {
    const k = keyIn(ledger, c), e = ledger.careers[k];
    if (!c.mark || !e) continue;
    n += rightPlaces(e, c);
    if (e.m !== c.mark && !SPLIT.test(k)) { e.m = c.mark; n++; }
    for (const s of c.seasons ?? []) {
      const sk = seasonKeyOf(s), was = e.s[sk];
      if (!s.running && was && !was.o && !another({ f: { pos: s.pos, compName: s.compName }, h: partOf(s), ...placeBefore(placeThen(s)) }, was)) { e.s[sk] = { ...was, o: 1 }; n++; }
    }
    n += nameSeasons(e, c);
    if (c.older?.mark) n += takeOver(ledger, e, k, `${c.older.first}~${c.older.mark}`);
  }
  return n;
}

// The seasons of a league of one calendar year get their name (one: 1), which a page of before did not keep.
function nameSeasons(e, c) {
  let n = 0;
  for (const s of c.seasons ?? []) {
    const sk = seasonKeyOf(s), was = e.s[sk];
    if (s.running || !was || was.f.one || !oneOf(s).one || (was.f.compName && was.f.compName !== s.compName)) continue;
    e.s[sk] = { ...was, f: { one: 1, ...was.f } };
    n++;
  }
  return n;
}

// A season for which an older page gives another place (career.js wasPos: Poland's autumn group, December's of a manager who
// came in January) gets that one as q, so that a merge knows that page's entry for the same season; and one kept with the
// place of Poland's autumn the final table's. A Brazilian state championship gets its own year. Returns the number changed.
const placeThen = (s) => [s.wasPos, s.was?.pos, s.was?.row?.pos].find((p) => p && p !== s.pos) ?? 0;
function rightPlaces(e, c) {
  let n = 0;
  for (const s of c.seasons ?? []) {
    const sk = seasonKeyOf(s), was = e.s[sk];
    if (s.running || !was || (was.f.compName && was.f.compName !== s.compName)) continue;
    const next = { ...was, ...placeBefore(placeThen(s) || was.q), f: { ...was.f, year: s.year, ...(s.unwritten && was.f.pos === s.wasPos ? { pos: s.pos } : {}) } };
    if (!sameLedger(next, was)) { e.s[sk] = next; n++; }
  }
  return n;
}

// The entry under w ("<first season>~<mark>") is an older page's of the same career, which has fewer seasons: the career c (key
// k) takes over the days and what that page had read. It stays, as an older page would write it again; careersOfYear counts
// a season that both have once (olderOf).
function takeOver(ledger, c, k, w) {
  let n = 0;
  if (c.w !== w) { c.w = w; n++; }
  for (const was of olderOf(ledger, k)) {
    for (const [sk, e] of Object.entries(c.s)) {
      const o = was.s[sk];
      if (!o || another(e, o)) continue;
      const both = join(o, e), one = both && !both.ask.length ? both.e : e.p === 1 && o.p !== 1 ? { ...o, d: e.d } : e;
      const next = { ...one, d: [e.d, o.d].sort()[0], ...(e.o ? { o: 1 } : {}) };
      if (!sameLedger(next, e)) { c.s[sk] = next; n++; }
    }
    // What was finished before a season that page saw was finished by then.
    const days = Object.entries(c.s).sort(([p], [q]) => byTime(partsOfKey(q), partsOfKey(p)));
    days.reduce((day, [sk, e]) => { if (e.d > day) { c.s[sk] = { ...e, d: day }; n++; } return c.s[sk].d; }, '9999');
  }
  return n;
}
const olderOf = (ledger, k) => {
  const w = ledger.careers[k]?.w, cut = w?.lastIndexOf('~') ?? -1;
  if (cut < 0) return [];
  const base = `${k.slice(0, k.indexOf('|'))}|${w.slice(0, cut)}`, mark = w.slice(cut + 1), b = ledger.careers[base];
  return [b && (!b.m || b.m === mark) ? b : null, ledger.careers[`${base}~${mark}`]].filter((x) => x && x !== ledger.careers[k]);
};

// For a ledger from before the marks, once: a career that was mixed into another's entry takes the earlier day which that
// entry has for the same season, so that a season seen in an earlier year never counts in this one.
export function takeOldDays(ledger) {
  for (const [k, c] of Object.entries(ledger.careers)) {
    const from = SPLIT.test(k) ? ledger.careers[baseOf(k)] : null;
    if (!from) continue;
    for (const [sk, e] of Object.entries(c.s)) if (from.s[sk]?.d < e.d) c.s[sk] = { ...e, d: from.s[sk].d };
    for (const [sk, d] of Object.entries(c.r)) if (from.r[sk] < d) c.r[sk] = from.r[sk];
  }
}

// A ledger as the page and the cloud keep it: anything else dropped (a wrong field, a bad day, a key too long), and
// within the limits (the careers and seasons seen first kept). Throws only for what is not a ledger at all.
// q of an entry: the place an older page gave the season, when it is another.
const placeBefore = (...q) => { const p = q.map((x) => int(x, 999)).find((x) => x > 0); return p ? { q: p } : {}; };
const movedOf = (...lists) => {
  const v = [...new Set(lists.flatMap((x) => (Array.isArray(x) ? x : [])).filter((c) => typeof c === 'string' && c && c.length <= 100))].sort().slice(0, 10);
  return v.length ? { v } : {};
};
export function cleanLedger(x) {
  if (!obj(x) || !obj(x.careers)) throw new Error('not a year ledger');
  const out = emptyLedger();
  let seasons = 0;
  const entries = Object.entries(x.careers).filter(([k, c]) => typeof k === 'string' && k.length <= 200 && obj(c))
    .sort(([, a], [, b]) => firstDay(a).localeCompare(firstDay(b)));
  for (const [k, c] of entries) {
    if (Object.keys(out.careers).length >= MAX_CAREERS) break;
    const s = {}, r = {};
    for (const [sk, e] of Object.entries(obj(c.s) ? c.s : {})) {
      if (seasons >= MAX_SEASONS || sk.length > 100 || !obj(e) || !DAY.test(e.d)) continue;
      s[sk] = { d: e.d, f: factsOf(e.f), ...(e.p === 1 ? { p: 1 } : e.t === 1 || e.t === 2 ? { t: e.t } : {}),
        ...(e.p !== 1 && [1, 2, 3].includes(e.h) ? { h: e.h } : {}), ...(e.o === 1 ? { o: 1 } : {}), ...placeBefore(e.q), ...movedOf(e.v) };
      seasons++;
    }
    for (const [sk, d] of Object.entries(obj(c.r) ? c.r : {})) if (sk.length <= 100 && DAY.test(d) && Object.keys(r).length < 100) r[sk] = d;
    if (Object.keys(s).length || Object.keys(r).length) out.careers[k] = { s, r, ...(MARK.test(c.m) ? { m: c.m } : {}), ...(typeof c.w === 'string' && c.w.length <= 120 && SPLIT.test(c.w) ? { w: c.w } : {}) };
  }
  return out;
}
function firstDay(c) {
  const days = [...Object.values(obj(c?.s) ? c.s : {}).map((e) => e?.d), ...Object.values(obj(c?.r) ? c.r : {})].filter((d) => DAY.test(d));
  return days.sort()[0] ?? '9999';
}

// Whether y's record is x's with more matches, or the same one (0): -1 when it is neither.
function more(x, y) {
  if (!x || !y) return -1;
  const keys = ['p', 'w', 'd', 'l', 'gf', 'ga'];
  if (keys.some((k) => y[k] < x[k])) return -1;
  return y.p - x.p > 0 ? 1 : keys.every((k) => y[k] === x[k]) ? 0 : -1;
}
// Whether two entries of one season key are one season: the same place, and the same league and record where both have them
// (a light read has neither). loose: a place not known counts as the same.
const sameSeason = (x, y, loose = false) => (x.pos === y.pos || (loose && !(x.pos && y.pos))) && (!x.compName || !y.compName || x.compName === y.compName)
  && (!x.record || !y.record || Object.keys(x.record).every((k) => x.record[k] === y.record[k]));
// Whether two entries of one season key are surely of two seasons (two careers with one name, or a season played again): another
// place (an entry from before the halves has December's, so not against a second half) or league, or matches of which neither
// can be an early read of the other.
const another = ({ f: x, h, q }, { f: y, h: g, q: r }) => Boolean((x.pos && y.pos && x.pos !== y.pos && x.pos !== r && y.pos !== q && (h === g || (h !== 2 && g !== 2))) || (x.compName && y.compName && x.compName !== y.compName)
  || (x.record && y.record && more(x.record, y.record) < 0 && more(y.record, x.record) < 0));
// Whether two entries are of one season, one of them perhaps from before the halves.
const oneSeason = (x, y) => sameSeason(x.f, y.f) || (Boolean(x.h) !== Boolean(y.h) && x.p !== 1 && y.p !== 1 && halved(x.h ? x : y, x.h ? y : x) !== null);
// The other careers of the same name and first club as the one under key k.
const apart = (ledger, k) => Object.entries(ledger.careers).filter(([x]) => x !== k && baseOf(x) === baseOf(k)).map(([, c]) => c);
// Whether the season kept under k is another career's, which has it in its own entry with the same facts.
export const isOthers = (ledger, k, sk) => { const e = ledger.careers[k]?.s[sk]; return Boolean(e?.f.record) && apart(ledger, k).some((o) => o.s[sk]?.f.record && oneSeason(o.s[sk], e)); };
const best = (x, y, by) => (!x || !y ? x ?? y : by(y) > by(x) ? y : x);
const hasCup = (list, x) => list.some((y) => y.compName === x.compName && y.won === x.won);

// Two whole entries of one season as one, or null when they are not surely one season. The more complete read (the one
// with more matches) gives the record; the players stay as the read that had them all, as one who retired is gone from a
// later one. ask: the trophies of the older rule that today's does not have there; they stay in f until settle finds
// them in their season. older: whose they are, x or y.
function join(x, y) {
  if (x.p !== 1 && y.p !== 1 && Boolean(x.h) !== Boolean(y.h)) return halved(x.h ? x : y, x.h ? y : x);
  if (x.p === 1 || y.p === 1 || x.h !== y.h || !sameSeason({ ...x.f, record: null }, { ...y.f, record: null }, true)) return null;
  const n = !x.f.record ? (y.f.record ? 1 : -1) : more(x.f.record, y.f.record);        // y's matches: more 1, the same 0
  const fewer = n < 0 && more(y.f.record, x.f.record) > 0;                              // or fewer
  if (n < 0 && !fewer) return null;
  const f = { ...x.f }, a = theirs(x, y), b = theirs(y, x);
  if (n > 0 || fewer) {
    const [late, early] = fewer ? [x.f, y.f] : [y.f, x.f];
    f.record = late.record;
    f.biggestWin = best(early.biggestWin, late.biggestWin, (g) => (g.us - g.them) * 1000 + g.us);
    f.worstDefeat = best(early.worstDefeat, late.worstDefeat, (g) => (g.them - g.us) * 1000 + g.them);
    f.topScorer = best(early.topScorer, late.topScorer, (p) => p.goals ?? 0);
    f.playerOfSeason = early.playerOfSeason ?? late.playerOfSeason;
    for (const k of ['signing', 'sale']) f[k] = best(early[k], late[k], (p) => p.fee ?? 0);
    f.compName = late.compName || early.compName;
    f.pos = late.pos || early.pos;
  }
  // Today's rule decides when it had the more complete read, or the same one; else what either has stays, a final won
  // over the same one lost.
  const now = y.t === 2 && x.t !== 2 && !fewer ? b : x.t === 2 && y.t !== 2 && n <= 0 ? a : null;
  let t = Math.min(x.t ?? 0, y.t ?? 0), ask = [];
  if (now) { ask = (now === a ? b : a).filter((z) => !hasCup(now, z)); f.trophies = [...now, ...ask]; t = 2; }
  else if (n === 0 && (x.t || y.t)) { t = Math.max(x.t ?? 0, y.t ?? 0); f.trophies = a; }      // an unsure read brings no cup
  else { const all = [...a, ...b.filter((z) => !hasCup(a, z))]; f.trophies = all.filter((z) => z.won || !all.some((w) => w.won && w.compName === z.compName)); }
  f.trophies = [...f.trophies].sort((p, q) => q.won - p.won);
  return { e: { d: x.d < y.d ? x.d : y.d, f, ...(t ? { t } : {}), ...(x.o || y.o ? { o: 1 } : {}), ...(x.h ? { h: x.h } : {}), ...placeBefore(x.q, y.q), ...movedOf(x.v, y.v) }, ask, older: now === a ? y : x };
}

const theirs = (e, o) => (e.t ? e.f.trophies : e.f.trophies.filter((z) => !(z.won && o.v?.includes(z.compName))));   // e's, not one moved away from o

// The same of an entry read whole as a half (h) and one of the season from before the halves, or an early read of the half.
// null when the older one is not surely of this season: one's matches must hold the other's.
function halved(half, was) {
  const x = half.f, y = was.f;
  if ((x.compName && y.compName && x.compName !== y.compName) || (half.h === 1 && x.pos && y.pos && x.pos !== y.pos)) return null;
  if (y.record && more(x.record, y.record) < 0 && more(y.record, x.record) < 0) return null;
  const ask = theirs(was, half).filter((z) => !hasCup(x.trophies, z));
  const f = { ...x, trophies: [...x.trophies, ...ask].sort((p, q) => q.won - p.won), playerOfSeason: y.playerOfSeason ?? x.playerOfSeason,
    topScorer: best(y.topScorer, x.topScorer, (p) => p.goals ?? 0), signing: best(y.signing, x.signing, (p) => p.fee ?? 0), sale: best(y.sale, x.sale, (p) => p.fee ?? 0) };
  return { e: { d: half.d < was.d ? half.d : was.d, f, ...(half.t ? { t: half.t } : {}), h: half.h, ...(half.o || was.o ? { o: 1 } : {}), ...placeBefore(half.q, was.q), ...movedOf(half.v, was.v) }, ask, older: was };
}

// Brazil: an older page's national league has the year's state title too. When the state championship of that club and year was
// read whole and has the title, it is not the national league's: it goes from there, for good (v). The asks still left to settle.
function stateTitles(s, asked) {
  for (const [qk, q] of Object.entries(s)) {
    const title = { compName: q.f.compName, won: true };
    if (q.h !== 3 || !hasCup(q.f.trophies, title)) continue;
    for (const [sk, e] of Object.entries(s)) {
      if ((q.t !== 2 && !e.v?.includes(title.compName)) || e.f.year !== q.f.year || e.f.clubName !== q.f.clubName || e.f.compName === q.f.compName || byTime(partsOfKey(sk), partsOfKey(qk)) <= 0 || !hasCup(e.f.trophies, title)) continue;
      s[sk] = { ...e, f: { ...e.f, trophies: e.f.trophies.filter((x) => !hasCup([title], x)) }, ...movedOf(e.v, [title.compName]) };
    }
  }
  return asked.map(([sk, ask, ...had]) => [sk, ask.filter((x) => hasCup(s[sk].f.trophies, x)), ...had]).filter(([, ask]) => ask.length);
}

// The trophies asked about by join, [[season key, ask, had]] of a career's seasons s (had: the seasons as the older reading
// had them). Each goes from there only for a season that gains it: one of the year before or after at the same club (or the
// other half), or the next one along seasons in a row that had it and have it. A season gains one once, so two cups never
// become one. Else it stays, and the season is asked again another time.
// sure: Map of season key -> the competitions whose finals the read has all placed, as a function: a cup of these that no
// season gains, but the one before or after has, was kept twice and goes (review C259).
function settle(s, asked, sure = new Map()) {
  const gained = new Set(), stays = new Map(asked.map(([sk, ask]) => [sk, ask]));
  const placed = new Set(Object.keys(s).filter((k) => s[k].t === 2));        // before a season that keeps one loses its t
  const today = (k, x) => placed.has(k) && hasCup(s[k].f.trophies, x) && !(stays.has(k) && hasCup(stays.get(k), x));
  const inTime = Object.keys(s).map(partsOfKey).sort(byTime);
  for (const [sk, ask, had] of [...asked].sort(([p], [q]) => byTime(partsOfKey(p), partsOfKey(q)))) {
    const from = partsOfKey(sk), moved = [], club = inTime.filter((k) => k.club === from.club), i = club.findIndex((k) => k.key === sk);
    for (const x of ask) {
      let to = null;
      for (const step of [-1, 1]) {
        for (let j = i + step, last = from.year; !to && club[j] && Math.abs(club[j].year - last) <= 1; j += step) {
          const { key, year } = club[j];
          if (!today(key, x)) continue;
          if (had[key] && hasCup(had[key].f.trophies, x)) last = year;
          else if (!gained.has(`${key}|${x.compName}|${x.won}`)) to = key;
          else break;
        }
        if (to) break;
      }
      if (to) { gained.add(`${to}|${x.compName}|${x.won}`); moved.push(x); }
      else if (sure.get(sk)?.(x.compName) && [club[i - 1], club[i + 1]].some((n) => n && Math.abs(n.year - from.year) <= 1 && today(n.key, x))) moved.push(x);
    }
    const e = s[sk];
    s[sk] = { ...e, f: { ...e.f, trophies: e.f.trophies.filter((x) => !hasCup(moved, x)) }, ...movedOf(e.v, moved.filter((x) => x.won).map((x) => x.compName)) };
    if (moved.length < ask.length) delete s[sk].t;
  }
}
// A season's key as { key, year, club, half: 2 a second half, 0.1 a state championship (/s1) }, and their order in time.
const partsOfKey = (key) => { const cut = key.indexOf('/'), end = /\/(s?)([1-9])$/.exec(key.slice(cut)); return { key, year: Number(key.slice(0, cut)), club: key.slice(cut + 1, end ? -end[0].length : undefined), half: end ? Number(end[2]) / (end[1] ? 10 : 1) : 1 }; };
const byTime = (a, b) => a.year - b.year || a.half - b.half || (a.key < b.key ? -1 : 1);

// Whether a whole read could tell more of a season than its entry e has: games, the season's matches in the save now;
// half: the half it is (career.js), and the entry may be from before the halves. q: read before its place was put right.
export const wantsRead = (e, games = 0, half = 0) => !e || e.p === 1 || !e.f.record || !e.t || games > e.f.record.p || (half > 0 && !e.h) || (e.q > 0 && e.t === 1);

// An entry as o knows better, when it is surely the same season: with o's place, when it has the one that an older page gave it
// (q), and the later year (an older page has a Brazilian state championship in the year before).
const placed = (e, o) => {
  if (another(e, o)) return e;
  const pos = o.q && !e.q && e.f.pos === o.q, year = o.f.year > e.f.year;
  return pos || year ? { ...e, f: { ...e.f, ...(pos ? { pos: o.f.pos } : {}), ...(year ? { year: o.f.year } : {}) }, ...(pos ? { q: o.q } : {}) } : e;
};

// Two ledgers (two devices, or this browser's and the cloud's) as one: per season the earliest day wins, with its facts
// (on the same day, a's); whole facts of one season, one read later than the other, are joined. Where the two gave one key to
// two careers (two marks), the lower mark keeps it and the other career goes to its own key with all it has. Against an entry
// with no mark (main's page, any career of that name) a career with a mark goes to its own key when their first seasons are
// surely two (another), and what is not surely its own (o) stays in the entry. Of two facts that are surely of two seasons,
// those read whole from the career's save stay, then those that are its own.
export function mergeLedgers(a, b) {
  const out = emptyLedger(), has = (k) => Boolean(a?.careers?.[k] || b?.careers?.[k]);
  const keyFor = (k, m) => {
    if (!m) return k;
    if (has(`${k}~${m}`)) return `${k}~${m}`;
    const other = [a, b].map((l) => l?.careers?.[k]?.m).find((x) => x && x !== m), first = k.slice(k.indexOf('|') + 1);
    const [x, y] = [a, b].map((l) => l?.careers?.[k]);
    if (x && y && Boolean(x.m) !== Boolean(y.m) && x.s?.[first] && y.s?.[first] && another(x.s[first], y.s[first])) return `${k}~${m}`;
    return other && other < m && !has(`${k}~${other}`) ? `${k}~${m}` : k;
  };
  const asked = new Map(), from = new Map(), sure = (e) => (e.o ? (e.t === 2 ? 2 : 1) : 0);  // from: the seasons an entry came with, of its own ledger
  for (const l of [a, b]) {
    for (const [there, c] of Object.entries(l?.careers ?? {})) {
      const mine = keyFor(there, c.m), o1 = out.careers[mine] ??= { s: {}, r: {} };
      if (c.m && mine === there) o1.m = c.m;
      if (c.w && !o1.w) o1.w = c.w;
      for (const [sk, e] of Object.entries(c.s ?? {})) {
        const k = e.o ? mine : there, o = out.careers[k] ??= { s: {}, r: {} };
        const was = o.s[sk];
        if (!was) { o.s[sk] = e; from.set(e, c.s); continue; }
        const mineNow = placed(e, was), wasNow = placed(was, e), first = e.d < was.d ? mineNow : wasNow, other = first === mineNow ? wasNow : mineNow, both = join(first, other);
        if (both) {
          o.s[sk] = both.e;
          if (both.ask.length) asked.set(k, [...(asked.get(k) ?? []), [sk, both.ask, both.older === mineNow ? c.s : from.get(was) ?? {}]]);
          continue;
        }
        // A finished season never changes: the earliest day, with the facts of the career's own, or of whichever has them whole.
        // A page from before takes the whole facts, always: so light ones give way here too, or the two would never settle.
        if (first.p === other.p && sure(first) !== sure(other) && another(first, other)) o.s[sk] = sure(first) > sure(other) ? first : { ...other, d: first.d };
        else o.s[sk] = { ...(first.p === 1 && other.p !== 1 ? { ...other, d: first.d } : first), ...(another(first, other) ? {} : { ...(first.o || other.o ? { o: 1 } : {}), ...placeBefore(first.q, other.q) }) };
      }
      for (const [sk, d] of Object.entries(c.r ?? {})) if (!o1.r[sk] || d < o1.r[sk]) o1.r[sk] = d;
    }
  }
  for (const [k, c] of Object.entries(out.careers)) { const list = stateTitles(c.s, asked.get(k) ?? []); if (list.length) settle(c.s, list); }
  // A season that one of the two had passed over was finished before those after it, which the other saw earlier.
  for (const c of Object.values(out.careers)) for (const [sk, e] of Object.entries(c.s)) { const d = dayFor(c, sk, e.d, e.o === 1); if (d < e.d) c.s[sk] = { ...e, d }; }
  // A name that only one of the two knows (nameSeasons) stays.
  const named = new Set([a, b].flatMap((l) => Object.entries(l?.careers ?? {}).flatMap(([k, c]) => Object.entries(c.s ?? {}).filter(([, e]) => e.f.one).map(([sk, e]) => `${baseOf(k)}|${sk}|${e.f.compName}`))));
  for (const [k, c] of Object.entries(out.careers)) for (const [sk, e] of Object.entries(c.s)) if (!e.f.one && named.has(`${baseOf(k)}|${sk}|${e.f.compName}`)) c.s[sk] = { ...e, f: { one: 1, ...e.f } };
  for (const [k, c] of Object.entries(out.careers)) if (!Object.keys(c.s).length && !Object.keys(c.r).length) delete out.careers[k];
  return out;
}
export const sameLedger = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (x) => (obj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : Array.isArray(x) ? x.map(sorted) : x);

// The seasons of one save that the ledger has not seen yet: careers [{ manager, first, mark, pos, seasons: [{ year,
// clubName, running }] }] (career.js seasons, newest first). { finished: [{ career, key, manager id, year }], runs: [...] }.
export function unseen(ledger, careers) {
  const finished = [], runs = [];
  for (const c of careers) {
    const k = keyIn(ledger, c), known = ledger.careers[k];
    for (const s of c.seasons) {
      const sk = seasonKeyOf(s);
      if (s.running) { if (!known?.r?.[sk]) runs.push({ career: k, key: sk }); }
      else if (!known?.s?.[sk]) finished.push({ career: k, key: sk, id: c.id, year: s.year, season: s });
    }
  }
  return { finished, runs };
}

// The ledger with these seasons recorded as first seen on day (a season already in it keeps its day). seasons: [{
// career, key, facts, partial }] finished (partial: facts of the light read only, p: 1), runs: [{ career, key }].
// Returns the number added.
export function record(ledger, { seasons = [], runs = [] }, day) {
  let added = 0;
  for (const s of seasons) {
    const c = ledger.careers[s.career] ??= { s: {}, r: {} };
    if (!c.s[s.key]) { c.s[s.key] = { d: dayFor(c, s.key, day), f: factsOf(s.facts), ...(s.partial ? { p: 1 } : {}) }; added++; }
  }
  for (const s of runs) {
    const c = ledger.careers[s.career] ??= { s: {}, r: {} };
    if (!c.r[s.key]) { c.r[s.key] = day; added++; }
  }
  return added;
}

// The day of a season first seen on day: a second half or a state championship that a page from before passed over was finished before the
// seasons after it, so its day is no later than theirs.
// own: only by seasons surely the same career's (o).
function dayFor(c, key, day, own = false) {
  const me = partsOfKey(key);
  if (me.half === 1) return day;
  const later = [...Object.entries(c.s).filter(([k, e]) => (!own || e.o) && byTime(partsOfKey(k), me) > 0 && (me.half < 1 || partsOfKey(k).year > me.year)).map(([, e]) => e.d),
    ...Object.entries(c.r).filter(([k]) => partsOfKey(k).year > me.year).map(([, d]) => d)];
  return [day, ...later].sort()[0];
}

// The whole facts of seasons a player's own open read (the year card's careers, careersOf's shape: [{ manager, first,
// seasons: [review or { running }] }]): a season recorded light gets them and keeps its day; one not recorded yet is
// recorded on day with them; one with whole facts gets what is new (join). Returns the number changed.
export function fill(ledger, careers, day) {
  let changed = 0;
  for (const c of careers) {
    let k = keyIn(ledger, { ...placeOf(c), ...c });
    if (c.mark && ledger.careers[k]) changed += rightPlaces(ledger.careers[k], c);
    const read = (r) => { const whole = Boolean(r.full && c.mark); return { f: factsOf(r), t: whole ? 2 : 1, ...(whole && partOf(r) ? { h: partOf(r) } : {}), ...(c.mark ? { o: 1, ...placeBefore(placeThen(r)) } : {}) }; };   // a cup moves only in a career surely the same, a half read in full
    // The kept entry turns out to be another career's: it stays, with no mark, and this one gets its own.
    const start = c.seasons.find((r) => !r.running && seasonKeyOf(r) === c.first), kept = ledger.careers[k];
    if (c.mark && start?.full && kept && !SPLIT.test(k) && kept.s[c.first] && another(kept.s[c.first], read(start))) { delete kept.m; k = `${k}~${c.mark}`; }
    const asked = [], before = new Map(), sure = new Map(), had = { ...ledger.careers[k]?.s };
    // The latest first, so that a second half passed over finds the days of the seasons after it.
    for (const r of c.seasons) {
      if (r.running) continue;
      const sk = seasonKeyOf(r), e = ledger.careers[k]?.s?.[sk], now = { d: e?.d ?? day, ...read(r) };
      // An autumn half with no table yet, or a national league of Brazil that the save has not whole: an older page's entry
      // holds the matches and titles of the year's first months too. The season's own days take its place when the save has
      // every match that it counted (with no mark: the very same ones); a match gone from the save, and it stays.
      if (r.sinceJanuary && e && e.p !== 1 && !e.h && e.f.record && (c.mark ? more(e.f.record, r.sinceJanuary) >= 0 : more(e.f.record, r.sinceJanuary) === 0)) now.h = partOf(r);
      sure.set(sk, (name) => now.t === 2 && !r.unplaced?.includes(name));
      if (e && now.t === 2 && isOthers(ledger, k, sk) && !oneSeason(e, now)) { ledger.careers[k].s[sk] = now; changed++; continue; }
      if (e && e.p !== 1) {
        // A read with fewer matches than the kept one, or of another season, changes nothing (t: it was read).
        const both = !e.f.record || (now.h && !e.h) || more(e.f.record, now.f.record) >= 0 ? join(e, now) : null;
        before.set(sk, e);
        ledger.careers[k].s[sk] = both ? { ...both.e, t: both.e.t ?? 1 } : { ...e, t: partOf(r) && !e.h ? 1 : e.t ?? 1 };
        if (both?.ask.length) asked.push([sk, both.ask, had]);
        continue;
      }
      if (!e) record(ledger, { seasons: [{ career: k, key: sk, facts: r }] }, day);
      ledger.careers[k].s[sk] = { ...now, d: ledger.careers[k].s[sk].d };
      changed++;
    }
    const left = c.mark && ledger.careers[k] ? stateTitles(ledger.careers[k].s, asked) : asked;
    if (left.length) settle(ledger.careers[k].s, left, sure);
    for (const [sk, e] of before) changed += !sameLedger(e, ledger.careers[k].s[sk]);
  }
  return changed + claim(ledger, careers.map((c) => ({ ...placeOf(c), ...c })));
}
const placeOf = (c) => ({ pos: c.seasons.at(-1)?.pos, wasPos: c.seasons.at(-1)?.wasPos });

// Whether a day belongs to a year's story: the first year (the ledger's start) takes every day up to its end, as
// "before"; a later year only its own days.
const inYear = (d, year) => (year <= FIRST_YEAR ? d.slice(0, 4) <= String(year) : d.slice(0, 4) === String(year));

// The whole facts of a season that a career's own entry has light only, from an entry that has them but not as its own, or
// null.
function wholeOf(ledger, k, sk) {
  const e = ledger.careers[k].s[sk];
  return e.o || SPLIT.test(k) ? apart(ledger, k).map((c) => c.s[sk]).find((x) => x && x.p !== 1 && !x.o && sameSeason(x.f, e.f))?.f ?? null : null;
}

// The careers of a year, in the shape yearSummary (yearcard.js) reads: [{ manager, first, mark, seasons }] (mark: the
// ledger's own key, so no two are taken for one): the seasons first
// seen finished in that year (their facts), and as running those first seen running in it and not finished in it.
export function careersOfYear(ledger, year) {
  const out = [];
  const owned = new Map();                            // an older page's entry -> the careers that took it over (claim)
  for (const k of Object.keys(ledger.careers)) for (const was of olderOf(ledger, k)) owned.set(was, [...(owned.get(was) ?? []), ledger.careers[k]]);
  // An entry with running seasons only, all of which another career of that name has that began earlier: a page from before
  // looked at that career when no finish of it was written (Croatia, career.js unwritten), so it is that one.
  const began = (k, c, first) => !Object.keys(c.s).length && Object.entries(ledger.careers).some(([x, o]) => o !== c && x.slice(0, x.indexOf('|')) === k.slice(0, k.indexOf('|'))
    && Object.keys(o.s).some((sk) => partsOfKey(sk).year < partsOfKey(first).year) && Object.keys(c.r).every((sk) => o.s[sk] || o.r[sk]));
  for (const [k, c] of Object.entries(ledger.careers)) {
    // What an entry holds of another career of that name, which has it itself, counts there, once: any season of an entry with
    // no mark, else one that is not surely its own (o).
    const owners = owned.get(c) ?? [], others = apart(ledger, k), at = k.indexOf('|'), first = baseOf(k).slice(at + 1), marked = c.m || SPLIT.test(k);
    const there = (sk, e) => owners.some((o) => o.s[sk] && !another(o.s[sk], e)) || others.some((o) => o.s[sk] && (marked ? !e.o && o.s[sk].o && oneSeason(o.s[sk], e) : !another(o.s[sk], e)));
    const finished = Object.entries(c.s).filter(([sk, e]) => inYear(e.d, year) && !there(sk, e));
    const running = Object.entries(c.r).filter(([sk, d]) => inYear(d, year) && !finished.some(([fk]) => fk === sk) && (marked || !others.some((o) => o.r[sk] || o.s[sk])) && !owners.some((o) => o.r[sk] || o.s[sk]));
    if (!finished.length && (!running.length || began(k, c, first))) continue;
    out.push({ manager: k.slice(0, at), first, mark: k, seasons: [
      ...running.map(([sk]) => ({ running: true, year: Number(sk.slice(0, sk.indexOf('/'))), clubName: sk.slice(sk.indexOf('/') + 1) })),
      ...finished.map(([sk, e]) => (e.p === 1 ? wholeOf(ledger, k, sk) ?? { ...e.f, partial: true } : e.f)).sort((a, b) => b.year - a.year)] });
  }
  return out;
}
