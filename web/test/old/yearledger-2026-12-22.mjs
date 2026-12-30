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

export const LEDGER_VERSION = 1;
export const FIRST_YEAR = 2026;              // the ledger began in December 2026: its story counts every season before 2027
export const MAX_CAREERS = 200, MAX_SEASONS = 1500, MAX_BYTES = 1 << 20;
const NAME = 60;                             // characters of a name kept
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);     // the UTC day of a time
export const emptyLedger = () => ({ v: LEDGER_VERSION, careers: {} });
export const careerKey = (manager, first) => `${manager}|${first}`;
export const seasonKey = (year, clubName) => `${year}/${clubName}`;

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
    year: int(r?.year, 9999), clubName: str(r?.clubName), compName: str(r?.compName), pos: obj(r?.row) ? int(r.row.pos, 999) : int(r?.pos, 999),
    trophies: (Array.isArray(r?.trophies) ? r.trophies : []).slice(0, 20).filter(obj).map((x) => ({ compName: str(x.compName), won: x.won === true })),
    record: obj(r?.record) ? Object.fromEntries(['p', 'w', 'd', 'l', 'gf', 'ga'].map((k) => [k, int(rec[k], 9999)])) : null,
    biggestWin: result(r?.biggestWin), worstDefeat: result(r?.worstDefeat),
    topScorer: person(r?.topScorer, player),
    playerOfSeason: person(r?.playerOfSeason, player),
    signing: person(r?.signing, (p) => ({ fee: int(p.fee), from: str(p.from) })),
    sale: person(r?.sale, (p) => ({ fee: int(p.fee), to: str(p.to) })),
  };
}

// A ledger as the page and the cloud keep it: anything else dropped (a wrong field, a bad day, a key too long), and
// within the limits (the careers and seasons seen first kept). Throws only for what is not a ledger at all.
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
      s[sk] = { d: e.d, f: factsOf(e.f), ...(e.p === 1 ? { p: 1 } : {}) };
      seasons++;
    }
    for (const [sk, d] of Object.entries(obj(c.r) ? c.r : {})) if (sk.length <= 100 && DAY.test(d) && Object.keys(r).length < 100) r[sk] = d;
    if (Object.keys(s).length || Object.keys(r).length) out.careers[k] = { s, r };
  }
  return out;
}
function firstDay(c) {
  const days = [...Object.values(obj(c?.s) ? c.s : {}).map((e) => e?.d), ...Object.values(obj(c?.r) ? c.r : {})].filter((d) => DAY.test(d));
  return days.sort()[0] ?? '9999';
}

// Two ledgers (two devices, or this browser's and the cloud's) as one: per season the earliest day wins, with its facts
// (on the same day, a's).
export function mergeLedgers(a, b) {
  const out = emptyLedger();
  for (const l of [a, b]) {
    for (const [k, c] of Object.entries(l?.careers ?? {})) {
      const o = out.careers[k] ??= { s: {}, r: {} };
      for (const [sk, e] of Object.entries(c.s ?? {})) {
        const was = o.s[sk];
        if (!was) { o.s[sk] = e; continue; }
        const first = e.d < was.d ? e : was, other = first === e ? was : e;
        // A finished season never changes: the earliest day, with the facts of whichever has them whole.
        o.s[sk] = first.p === 1 && other.p !== 1 ? { d: first.d, f: other.f } : first;
      }
      for (const [sk, d] of Object.entries(c.r ?? {})) if (!o.r[sk] || d < o.r[sk]) o.r[sk] = d;
    }
  }
  return out;
}
export const sameLedger = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const sorted = (x) => (obj(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : Array.isArray(x) ? x.map(sorted) : x);

// The seasons of one save that the ledger has not seen yet: careers [{ manager, first, seasons: [{ year, clubName,
// running }] }] (career.js seasons, newest first). { finished: [{ career, key, manager id, year }], runs: [...] }.
export function unseen(ledger, careers) {
  const finished = [], runs = [];
  for (const c of careers) {
    const k = careerKey(c.manager, c.first), known = ledger.careers[k];
    for (const s of c.seasons) {
      const sk = seasonKey(s.year, s.clubName);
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
    if (!c.s[s.key]) { c.s[s.key] = { d: day, f: factsOf(s.facts), ...(s.partial ? { p: 1 } : {}) }; added++; }
  }
  for (const s of runs) {
    const c = ledger.careers[s.career] ??= { s: {}, r: {} };
    if (!c.r[s.key]) { c.r[s.key] = day; added++; }
  }
  return added;
}

// The whole facts of seasons a player's own open read (the year card's careers, careersOf's shape: [{ manager, first,
// seasons: [review or { running }] }]): a season recorded light gets them and keeps its day; one not recorded yet is
// recorded on day with them. Returns the number changed.
export function fill(ledger, careers, day) {
  let changed = 0;
  for (const c of careers) {
    const k = careerKey(c.manager, c.first);
    for (const r of c.seasons) {
      if (r.running) continue;
      const sk = seasonKey(r.year, r.clubName), e = ledger.careers[k]?.s?.[sk];
      if (e && e.p !== 1) continue;
      if (e) { ledger.careers[k].s[sk] = { d: e.d, f: factsOf(r) }; changed++; }
      else changed += record(ledger, { seasons: [{ career: k, key: sk, facts: r }] }, day);
    }
  }
  return changed;
}

// Whether a day belongs to a year's story: the first year (the ledger's start) takes every day up to its end, as
// "before"; a later year only its own days.
const inYear = (d, year) => (year <= FIRST_YEAR ? d.slice(0, 4) <= String(year) : d.slice(0, 4) === String(year));

// The careers of a year, in the shape yearSummary (yearcard.js) reads: [{ manager, first, seasons }]: the seasons first
// seen finished in that year (their facts), and as running those first seen running in it and not finished in it.
export function careersOfYear(ledger, year) {
  const out = [];
  for (const [k, c] of Object.entries(ledger.careers)) {
    const finished = Object.entries(c.s).filter(([, e]) => inYear(e.d, year));
    const running = Object.entries(c.r).filter(([sk, d]) => inYear(d, year) && !finished.some(([fk]) => fk === sk));
    if (!finished.length && !running.length) continue;
    const at = k.indexOf('|');
    out.push({ manager: k.slice(0, at), first: k.slice(at + 1), seasons: [
      ...running.map(([sk]) => ({ running: true, year: Number(sk.slice(0, sk.indexOf('/'))), clubName: sk.slice(sk.indexOf('/') + 1) })),
      ...finished.map(([, e]) => (e.p === 1 ? { ...e.f, partial: true } : e.f)).sort((a, b) => b.year - a.year)] });
  }
  return out;
}
