// What the game's log says is wrong in a run that makes or loads a career for Add leagues (addleagues.js). A run with a line
// that looks like a complaint and is not in KNOWN is refused: nobody reads the log of a player's phone.
// The tools use it too: node web/enginelog.js < log, one bad line per line, exit code 1 when there is one.
const COMPLAINT = /\bfault|FAILED|message box from|not applied|too few|too many|empty places?\b|places? .*\bempty|cannot|could not|not made|no tie with|does not relegate|not found|no balanced|error|refus|missing|no clubs \(/i;
const NONE = /\b0 (?:names|rows|clubs)[^,;(]*not found/g;           // "0 names not found" is good news
const TABLE = /^recomp: rules table: \d+ rows/;

// [the line, why it is no fault]. Each stands in ordinary games of the same season too, made without this tool.
export const KNOWN = [
  [/message box from \S+: CD Not Required/, 'the greeting that the engine closes by itself at each start'],
  [/(\d+) of \d+ places empty.*, \1 filled$/, 'every empty place got a club'],
  [/cup places: pol_cup \d+: \d+ of \d+ places empty, \d+ from /, 'the Polish cup looks for clubs division by division, one line each'],
  [/cup engine: spa_cup \S+: not applied: too few clubs for the row of \d+$/, 'the Spanish cup of a game without the lower Spanish clubs keeps the form of the original'],
  [/cup engine: pol_lge_cup \S+: not applied: the phases do not fit the class's dates$/, 'the Polish league cup of 2006 to 2009 keeps the form of the original'],
  [/ladder: ita_ser_b \d+: (?:no tie with the division above|the division above does not relegate)/, 'Italian play-offs that the season does not have'],
  [/cup places: ire_\w+ \d+: \d+ of \d+ places empty, \d+ from its senior league$/, 'Irish provincial cups with fewer clubs in the database'],
  [/new cups: new_\w+ \d+ not made, its first match is past$/, 'a cup whose first day has passed: it is not played this season'],
  [/new cups: new_por_lge_cup 2020 not made, its clubs are not in the game$/, 'its clubs come from the league table of the day, which is not made yet at the load that adds Portugal: not played this season'],
  [/super cups: (?:spa|new_tur)_super \d+: four clubs not found, two clubs play$/, 'a supercup of four that starts in its old form of two'],
  [/new cups: new_\w+_super \d+(?:: no clubs \((?:one club won both titles|the first source has no winner in the game)\)| not made, its (?:clubs are not in the game|first match is past))$/, 'a supercup without two winners yet, or whose day has passed'],
  [/(?:national qualifying: \S+|season gold cup) \d+: the data cannot field [^,]+, its place stays empty/, 'a country that the database does not have'],
  [/(?:concacaf champions|club chain: (?:asia_club_champ|new_acl_two)) \d+: place of \S+ empty, .* is not in the database/, 'clubs that the database does not have'],
  [/(?:concacaf|asian) champions \d+: \d+ (?:clubs|places) for the chain, \d+ empty/, 'the same places, counted'],
  [/cup entrants: (?:asia_club_champ|new_acl_two|new_liber_qual) \([^)]*\) \d+: \d+ of \d+ places empty, not filled \(clubs of \d+ other nations\)$/, 'the same places'],
  [/club chain: CONCACAF Champions' Cup \d+: \d+ empty places have no history row$/, 'the same places, in the history'],
  [/club chain: con_champ 200[12]: FAILED \(a draw\), the cup ends$/, 'the North American cup of these two years ends early in ordinary games too'],
  [/brazil states: .*: too few clubs of \S+ for its format: the original's region$/, 'a Brazilian state cup keeps the form of the original'],
  [/club cup (?:new_liber_qual|new_acl_two) \d+: place \d+ stays empty \(no club of its nation, /, 'a place of a South American or Asian country that sends no club'],
  [/club moves: Danish Second Division plays with \d+ clubs: \d+ of the list's \d+ are in this database \(missing: /, 'small Danish clubs that the database does not have'],
  [/uefa: (?:Champions|Europa|Conference) League \S+: \d+ free places \(entry code \d+\) stay empty$/, 'places of countries whose league is not in the game'],
];

/** "new_cro_super is not played in 2003": right when the line before it says that one club won the league and the cup. */
const afterDouble = (line, lines) => {
  const m = line.match(/new cups: (\w+) is not played in (\d+): its clubs are not found /);
  return !!m && lines.includes(`recomp: new cups: ${m[1]} ${m[2]}: no clubs (one club won both titles)`);
};

/** A box of the engine that nobody answers in a run without a player: the run would wait in its menu until the script's end. */
export const stopsTheRun = (line) => /^recomp: message box from /.test(line) && !KNOWN.some(([known]) => known.test(line));

/** The lines of a log (an array or one text) that say something is wrong, and are not known. */
export function wrongLines(log) {
  const lines = (Array.isArray(log) ? log : log.split('\n')).map((l) => l.trimEnd());
  const bad = lines.filter((l) => l.startsWith('recomp:') && COMPLAINT.test(l.replace(NONE, '')) && !KNOWN.some(([known]) => known.test(l)) && !afterDouble(l, lines));
  return lines.some((l) => TABLE.test(l)) ? bad : ['the engine had no rules table', ...bad];
}

if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('enginelog.js')) {
  const { readFileSync } = await import('node:fs');
  const bad = wrongLines(readFileSync(0, 'latin1'));
  if (bad.length) { console.log(bad.join('\n')); process.exitCode = 1; }
}
