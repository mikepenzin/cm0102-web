// Rules of a manager's finished seasons in a save that its two readers share: Season review and the year ledger
// (career.js) and the Career diary (savepieces.js). Pure functions of what they read. Addresses: the original, 3.9.68.

export const SEASON_DAY = 170;                  // the first day of a season (from 0), as the game counts it
export const BREAK = 60;                        // days: a longer gap between a club's matches of a competition ends an edition
// The season of a date (year, day of the year from 0).
export const seasonOf = (year, day) => (day >= SEASON_DAY ? year : year - 1);
export const ordinal = (year, day) => Date.UTC(year, 0, 1) / 86400000 + day;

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

// A club's matches of its league in the season that began in that calendar year, by date: those after New Year too, up to
// the first long break (Brazil's final). matches: the club's of that league, each with year and ord.
export function calendarSeason(matches, year) {
  const runs = [];
  for (const m of [...matches].sort((a, b) => a.ord - b.ord)) { const last = runs.at(-1); if (last && m.ord - last.at(-1).ord <= BREAK) last.push(m); else runs.push([m]); }
  return runs.filter((r) => r[0].year === year).flat();
}
