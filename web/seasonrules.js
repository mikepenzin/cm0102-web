// The rules of a manager's finished seasons in a save, for its two readers: Season review and the year ledger (career.js,
// the save's parts whole in memory) and the Career diary (savepieces.js, a piece at a time). They read the parts each
// their own way and ask here what a season is: its year and days, its league's table, a half of it, whose a title is.
// Pure functions of what they read; no save, no page and no text of the page in here. Addresses: the original, 3.9.68.
// Design: docs/superpowers/specs/2026-12-22-career-diary-design.md, "Rules found in real saves".

export const SEASON_DAY = 170;                  // the first day of a season (from 0), as the game counts it
export const CLOSING = 90;                      // day of the year: a job held from here to the season's end makes its table the manager's
export const BREAK = 60;                        // days: a longer gap between a club's matches of a competition ends an edition
export const at = (year, day) => year * 1000 + day;
export const ordinal = (year, day) => Date.UTC(year, 0, 1) / 86400000 + day;
// The season (its first year) that a day is in: May 2007 is season 2006, a calendar-year league's November 2007 is 2007.
export const seasonOf = (year, day) => (day >= SEASON_DAY ? year : year - 1);
// A season's name: "2002" for a league played within one calendar year, "2002/03" for any other (one: oneYear). A finish in the
// season's own first year ends such a one, but for a first half (half, or open: perhaps one) and Poland's autumn (doubtful).
export const seasonName = (y, one = false) => (one ? `${y}` : `${y}/${String((y + 1) % 100).padStart(2, '0')}`);
export const oneYear = (s) => s.fin[0] === s.y && (s.fin[1] < SEASON_DAY || !(s.half || s.open || s.doubtful));
// The same of a season as career.js gives it (called) or the year ledger keeps it (one: 1): { one: 1 } or {}.
export const oneOf = (s) => (s?.one === 1 || (s?.called && s.called === `${s.year}`) ? { one: 1 } : {});
// The days of a season that ended on that day, as { from, to }: from summer to summer, or the calendar year.
export const windowOf = (year, day) => (day < SEASON_DAY ? { from: at(year - 1, SEASON_DAY), to: at(year, SEASON_DAY) } : { from: at(year, 0), to: at(year + 1, 0) });
const byFinish = (a, b) => at(...a.fin) - at(...b.fin);

// ---- The leagues with rules of their own ----

// By the nation of the competition (club_comp.dat 0x5d):
// - Croatia. League::check_complete (0x689ad0) writes the finishes (add_league_finish_records 0x86a070) only with the
//   league's flag +0xe6 at 0. Its three leagues begin a season with 1 (0x51497e, 0x515e80, 0x516f9e) and put it back only
//   when no two neighbours of the table are level on points (0x514da8, 0x516238, 0x517358); Italy and Russia, the others
//   with the flag, clear it after their play-off. So most seasons there have a final table and no finish.
// - Poland. Its first division (0x7c9450, 0x7c9b60) plays two groups of eight to November and two more to May. The finishes
//   are written after the first two, for only a table's own rounds are asked (0x689b3d) and the last groups are too small
//   (+0xa9 not above 8, 0x689b78): the place in the autumn's group, no finish at all.
// - Brazil. Its state championships end by May, and their table and title have that same year, not the one before.
// - Argentina and Turkey. A league of theirs can have two tables a season (placeSeasons), and until the second is written the
//   first December cannot be told from the end of a whole season.
export const TABLED = ['Croatia', 'Poland'], SPLIT = ['Argentina', 'Turkey'], NATIONS = [...TABLED, ...SPLIT, 'Brazil'];
// Whose leagues play within one calendar year, for a season not finished yet (a finished one says it itself, oneYear).
export const SUMMER = ['Brazil', 'Finland', 'Japan', 'Norway', 'Russia', 'South Korea', 'Sweden', 'United States'];
// nations: Map(id -> name), of NATIONS at least; comps: [[id, nation's id]]. tabled: the leagues whose final table can be
// a season without a finish; phased: those whose finish of the autumn is none; states: those whose spring is of its own year;
// split: those that can have two tables a season.
export function kindsOf(nations, comps) {
  const kinds = { tabled: new Set(), phased: new Set(), states: new Set(), split: new Set() };
  for (const [id, nation] of comps) {
    const name = nations.get(nation);
    if (name === 'Brazil') kinds.states.add(id);
    if (TABLED.includes(name)) kinds.tabled.add(id);
    if (name === 'Poland') kinds.phased.add(id);
    if (SPLIT.includes(name)) kinds.split.add(id);
  }
  return kinds;
}

// ---- The seasons ----

// The finished seasons of a manager, by date: [{ y, fin, club, comp, pos, from, to }], and on some
// - spring: true, one of Brazil's that ended by the summer of its own year;
// - unwritten: true, one whose finish the game never wrote, taken from the final table: when he had taken the job and no job
//   of his changed from CLOSING to the season's end. It gets the last day of a season for its finish, which every later save
//   gives too. autumn: the finish of Poland's autumn that it stands for;
// - doubtful: true, a finish of Poland's autumn whose season has no such table (he left in the winter, or it isn't over).
//   The diary leaves a doubtful season out; Season review and the year ledger show it;
// - open: true, a finish of the autumn that can still turn out to be a first half (SPLIT), until the next summer.
// finishes: [{ fin: [year, day], club, comp, pos }] in the save's order; jobs: [{ at, club, taken }]; years: Map(club ->
// [{ comp, y, pos }]), the final tables of the clubs in jobs that have any, or null when they were not read; g: the date.
export function seasonsOf({ finishes, jobs = [], years = null, kinds, g }) {
  const all = finishes.map(({ fin: [year, day], club, comp, pos }) => (kinds.states.has(comp) && day < SEASON_DAY
    ? { y: year, fin: [year, day], club, comp, pos, from: at(year, 0), to: at(year, SEASON_DAY), spring: true }
    : { y: seasonOf(year, day), fin: [year, day], club, comp, pos, ...windowOf(year, day), ...(day >= SEASON_DAY && kinds.phased.has(comp) ? { doubtful: true } : {}),
      ...(day >= SEASON_DAY && kinds.split.has(comp) && g < at(year + 1, SEASON_DAY) ? { open: true } : {}) }));
  const known = all.filter((s) => !s.doubtful), out = [...all];
  const mine = years ? jobs.filter((j) => years.has(j.club)).sort((a, b) => a.at - b.at) : [];      // a national team has no table
  for (const [club, list] of mine.length ? years : []) {
    for (const { comp, y, pos } of list) {
      const from = at(y + 1, CLOSING), to = at(y + 1, SEASON_DAY), job = mine.filter((j) => j.at < from).at(-1);
      if (!kinds.tabled.has(comp) || g < to || !job?.taken || job.club !== club || mine.some((j) => j.at >= from && j.at < to)) continue;
      if (list.filter((x) => x.y === y).length > 1 || known.some((s) => s.y === y && s.fin[0] === y + 1)) continue;
      const s = { y, fin: [y + 1, SEASON_DAY - 1], club, comp, pos, ...windowOf(y + 1, SEASON_DAY - 1), unwritten: true };
      const i = out.findIndex((x) => x.doubtful && x.comp === comp && x.y === y && x.club === club);
      if (i >= 0) [s.autumn] = out.splice(i, 1);
      out.push(s);
    }
  }
  return out.sort(byFinish);
}

// ---- The final tables ----

// The leagues' tables that seasons need: [[comp, year]].
export const tablesFor = (seasons) => seasons.flatMap((s) => [[s.comp, s.y - 1], [s.comp, s.y]]);
// The matches of a table's row. Turkey's third level: its last groups' rows have the results of the first phase in them,
// but only their own count of matches.
export const playedOf = (r) => Math.max(r.p, r.w + r.d + r.l);
const carries = (r) => r.w + r.d + r.l > r.p;
// A league had two tables in a season when more than one club has a second row (a single one is a stray).
const doubled = (tables) => tables[1].length > 1;

// Puts on each of a manager's seasons what its league's final tables say, and drops halves without a match. tablesOf(comp, y):
// [the clubs' first rows of that season, their second rows], each row { pos, club, p, w, d, l, gf, ga, pts }.
// - half: 0 a whole season, 1 or 2 a half of one. A league can have two tables a season (Argentina: August to December,
//   February to May; Turkey's third level; Bahia and Pernambuco, both in one spring). The clubs' rows of both name the
//   season's first year, the first half's first. A half that is not sure yet (the first December of a save) counts as whole;
// - from, to: of a half, or of the second of two leagues in one season, its own days; lost: when it began is not known;
// - table (by position), row (the club's own, or null), played (its matches), whole (the club stands in the table at the
//   place of the finish, and every place from 1 is there), over (g is past its last day);
// - both(f): what f gives of the club's row, in a half of both rows together; NaN when one of them is missing;
// - ends: the last day of its players' records.
export function placeSeasons(seasons, tablesOf, g) {
  seasons.forEach((s, i) => {
    const tables = tablesOf(s.comp, s.y).map((t) => [...t].sort((a, b) => a.pos - b.pos)), autumn = s.fin[0] === s.y && !s.spring, two = doubled(tables);
    s.two = two;
    s.half = two ? (autumn ? 1 : 2) : autumn && doubled(tablesOf(s.comp, s.y - 1)) ? 1 : 0;
    if (s.spring && two) springHalf(s, tables, seasons.find((x) => x !== s && x.comp === s.comp && x.club === s.club && x.y === s.y));
    else if (s.half === 1) s.from = at(s.y, SEASON_DAY); else if (s.half) s.from = at(s.y + 1, 0);
    const table = s.table = tables[s.half === 2 ? 1 : 0], row = s.row = table.find((r) => r.club === s.club) ?? null, places = new Set(table.map((r) => r.pos));
    s.played = row ? playedOf(row) : 0;
    s.whole = row?.pos === s.pos && table.every((_, k) => places.has(k + 1) || k + 1 > table.at(-1).pos);
    s.over = g >= s.to;
    s.both = (f) => {
      if (!s.half) return row ? f(row) : NaN;
      const [a, z] = tables.map((t) => t.find((x) => x.club === s.club));
      return a && z ? (carries(z) ? f(z) : f(a) + f(z)) : NaN;
    };
    s.ends = s.spring ? at(s.y + 1, 0) : s.half ? at(s.y + 1, SEASON_DAY) : s.to;
    // A second finish of the same time at the club: its matches begin where the first one's season ends.
    for (const e of seasons.slice(0, i)) if (!unplayed(e) && e.club === s.club && e.to > s.from && e.to < s.to) s.from = e.to;
  });
  for (const s of seasons) if (misplaced(s)) s.doubtful = true;
  return seasons.filter((s) => !unplayed(s));
}
// A half without a match is no season: Bahia's big clubs join its championship only for the second table.
const unplayed = (s) => s.half > 0 && s.row !== null && s.played === 0;
// A place of the autumn that the season's final table doesn't have is doubtful (Poland's, should another league do it).
const misplaced = (s) => s.over && !s.half && s.fin[0] === s.y && !s.whole && s.row !== null && s.row.pos !== s.pos;
// Two tables in one spring: the manager's finishes in their order; one alone by the table that has his place, else by its
// day (the first tables end in March). When the second began is known only with the first's finish.
function springHalf(s, tables, other) {
  const has = tables.map((t) => t.some((r) => r.club === s.club && r.pos === s.pos));
  s.half = other ? (byFinish(s, other) < 0 ? 1 : 2) : has[0] !== has[1] ? (has[0] ? 1 : 2) : s.fin[1] < 100 ? 1 : 2;
  if (s.half === 1) s.to = at(s.fin[0], s.fin[1] + 1); else if (!other) s.lost = true;
  else if (tables[0].find((r) => r.club === s.club)?.p) s.from = at(other.fin[0], other.fin[1] + 1);        // else all of the spring: the club joined only now
}
// The save's first season; first: the earliest year of any club's league rows (Infinity: no table yet, the first winter: the
// date's season). The winners of that year can be the database's, from before the first match.
export const firstSeason = (first, seasons, g) => (first !== Infinity ? first : g ? seasonOf(Math.floor(g / 1000), g % 1000) : Math.min(...seasons.map((s) => s.y)));

// ---- The titles ----

// The title of each season of a league with one title a season, when some have the next year on them: Map(season -> { rows,
// shared }); else null, and each title is the season's of its year. years: the seasons the league has a final table of; rows:
// its titles in the history, [{ year, first, second }]; start: the save's first season.
// The day the league is over with all its stages, the game puts the final table in the clubs' history and then the title in
// the competitions' (League::update_for_date: 0x6849fa -> 0x442e80, 0x684a8f -> record_season_honours, vtable +0x30, 0x684640),
// with the year of that day (comp_util_add_history_record 0x4afce0, 0x4afd57 to 0x4afd62). So a season with a table has one
// title, in the same order; but one that ends around New Year has the next year on it: Brazil's national league in some
// games, whose play-offs (0x42a9e0; its title is their final's, 0x408eb0) go on to 1 January (review C278). Counted from the
// last season back, as the database's title of the first year can be there too. shared: true, more than one title of that
// year could be the season's (one of January, one of December). Only when every season from the first has its table (Brazil's
// third division has titles without) and one of them no title of its own year.
export function titlesOf(years, rows, start) {
  const seasons = [...years].sort((a, b) => b - a), titles = rows.filter((r) => r.year >= start).sort((a, b) => b.year - a.year), out = new Map();
  if (seasons.length !== seasons[0] - start + 1 || seasons.every((y) => titles.some((t) => t.year === y))) return null;
  if (titles.slice(seasons.length).some((t, i) => i > 0 || t.year !== start)) return null;
  for (const [i, y] of seasons.entries()) {
    const year = titles[i]?.year;
    if (year !== y && year !== y + 1) return null;
    const same = titles.filter((t) => t.year === year);
    out.set(y, { rows: same, shared: same.length > 1 });
  }
  return out;
}

// Puts titled on the seasons whose title has a year of its own: { year, shared } of titlesOf. yearsOf(comp): the seasons the
// league has a final table of; rowsOf(comp): its titles, [{ year, first, second }].
export function putTitled(seasons, yearsOf, rowsOf, start) {
  const known = new Map();
  for (const s of seasons) {
    if (s.half || s.spring || s.fin[0] !== s.y || s.y <= start) continue;
    if (!known.has(s.comp)) known.set(s.comp, titlesOf(yearsOf(s.comp), rowsOf(s.comp), start));
    const t = known.get(s.comp)?.get(s.y);
    if (t) s.titled = { year: t.rows[0].year, shared: t.shared };
  }
}
// A league of a calendar year can end on 1 January (Brazil): the season goes on to its last match, and the club's next one
// starts then. matchesOf(s): the club's matches of its league. Without a table the league isn't over, or the season is
// Argentina's first half.
export function toLastMatch(seasons, matchesOf) {
  for (const s of seasons) {
    const last = s.half || s.spring || s.fin[0] !== s.y || !s.row ? null : calendarSeason(matchesOf(s), s.y).at(-1);
    if (!last || last.at < s.to) continue;
    for (const n of seasons) if (n !== s && n.club === s.club && n.from >= s.to && n.from <= last.at) n.from = last.at + 1;
    s.to = last.at + 1;
  }
}

// Whether a title of the season's league in titleYear(s) is this season's (s: of placeSeasons): { ours, doubt, rivals }.
// title: { first, second }, one of the two the season's club; titles: all of that league and year; start: firstSeason; g:
// the date. Two titles a season: each is its table's first. One: it is the second half's, known once the season is over.
// The first season's title of a league that ends in the autumn can be the database's (a season before the save) unless it
// names the table's first two: a doubt, which the club's matches settle (titleByMatches); so is one of two that could be the
// season's (titled.shared). rivals: the other clubs of the titles it can be, none when that is not known.
export const titleYear = (s) => s.titled?.year ?? (s.half && !s.spring ? s.y + 1 : s.fin[0]);
export function titleOf(s, title, titles, start, g) {
  const won = title.first === s.club, has = (pos, club) => s.table.some((r) => r.pos === pos && r.club === club);
  const named = has(2, title.second) && (won ? s.pos === 1 : has(1, title.first)), each = titles.length >= 2 || !s.two;
  const shared = Boolean(s.titled?.shared), doubt = shared || (!s.half && s.fin[0] === s.y && !s.spring && s.y <= start && !named);
  const ours = !s.half || (each ? (won ? s.pos === 1 : named) : s.half === 2 && g >= at(s.spring ? s.y : s.y + 1, SEASON_DAY));
  const other = (t) => (won ? t.second : t.first), same = titles.filter((t) => (won ? t.first : t.second) === s.club);
  return { ours: ours && !doubt, doubt, rivals: shared || titles.length === 1 ? same.map(other) : [] };
}
// A doubtful title is the season's when the league began before the summer (its season is the year's, and so is the title),
// or when the club played more than the table's rounds and its last match was the final against one of rivals (Brazil's in
// December or on 1 January). matches: the club's; isFinal(match).
export function titleByMatches(s, rivals, matches, isFinal) {
  const list = calendarSeason(matches.filter((m) => m.comp === s.comp), s.y), last = list.at(-1), shared = s.titled?.shared;
  if (!shared && list.some((m) => m.year === s.y && m.day < SEASON_DAY)) return true;
  return list.length > s.both(playedOf) && rivals.includes(last.home === s.club ? last.away : last.home) && (shared || isFinal(last));
}
// Whether a match (ord, home, away) was its competition's final: no tie of two other clubs in the days before it (it was no
// earlier round; the finalists' own semi-finals may be days before), and no match of anybody else after it. all: the
// competition's matches, [[ord, home, away]].
export function isFinal(m, all) {
  const two = (h, a) => (h === m.home || h === m.away) + (a === m.home || a === m.away);
  return !all.some(([ord, h, a]) => ord >= m.ord - 6 && ord <= m.ord + BREAK && two(h, a) < 2 && (ord >= m.ord || two(h, a) === 0));
}
// A club's matches of one competition, by date, cut into runs at breaks of more than BREAK days: [[match]].
export function runsOf(matches) {
  const runs = [];
  for (const m of [...matches].sort((a, b) => a.ord - b.ord)) { const last = runs.at(-1); if (last && m.ord - last.at(-1).ord <= BREAK) last.push(m); else runs.push([m]); }
  return runs;
}
// A club's matches of its league in the season that began in that calendar year, by date: those after New Year too, up to the
// first break. matches: the club's of that league.
export const calendarSeason = (matches, year) => runsOf(matches).filter((r) => r[0].year === year).flat();
// The match that a row of the history ({ year, first, second }) names as a club's final: { match, sure, guess }, or null.
// A row names a calendar year, and two editions of a cup can end in one (C230: won in March, out of the next in November).
// ends: the last matches of the club's runs in the competition that ended in that year, by date. Of these the ones against
// the other finalist; of several, those whose winner the row can name (none: a final of two matches; all stay); the earliest.
// sure: exactly one fits; only: just one is against the other finalist, whoever won it (a final of two matches, the last
// of them lost). None against the finalist (a competition without a final): the year's only run, or the last
// (guess: it is not known which). start: firstSeason; a row of that year counts only with its final, and is the
// database's without one (C262, C264).
export function finalOf(row, club, ends, start, isFinal) {
  const won = row.first === club, other = won ? row.second : row.first, first = row.year === start;
  const finals = ends.filter((m) => (m.home === other || m.away === other) && (!first || isFinal(m)));
  const fits = finals.filter((m) => { const d = (m.home === club ? 1 : -1) * (m.hg - m.ag); return won ? d >= 0 : d <= 0; });
  const match = fits[0] ?? finals[0] ?? (first ? undefined : ends.at(-1));
  return match ? { match, sure: fits.length === 1, only: finals.length === 1, guess: !finals.length && ends.length > 1 } : null;
}
