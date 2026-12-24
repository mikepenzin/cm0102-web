// Progress between saves: what changed between two saves of one career (web/README.md, "Progress between saves"). It only
// computes, from what squadread.js read of each save, one save after the other. No i18n import, nothing of the page.
//
// Who is who. A player's number (his staff row) stays his for his whole career, but the game gives the number of a person
// who retired to a new youth player (PLAYER_REGEN::regenerate_as_youth_player 0x7abac0). So the number alone is never
// taken: the same person is the same number AND the same names AND the same birth date. A birth date can be changed in Squad
// Hub (names cannot), so the same names with another date are the same person too, unless he is born later in the newer save:
// a youth player always is.
import { ATTRIBUTES } from './savedit.js';

export const SHOWN = ATTRIBUTES.map((a, k) => k).filter((k) => ATTRIBUTES[k].group !== 'Hidden');   // what the game shows
const DAY = 86400000;
export const dayOf = (d) => (d ? Date.UTC(d.year, d.month - 1, d.day) / DAY : null);
export const daysBetween = (a, b) => dayOf(b) - dayOf(a);

// Whether two saves (their facts) are of one career: null, or why they are not compared: 'career' (two separate games, of one
// data set or of two) or 'apart' (so many seasons lie between them that hardly a player is in both). How it is known, measured
// on test careers (docs/research/2026-12-23-progress-player-numbers.md): the game makes the table of people once, at the new
// game, so its length stays; and each new game rolls the potential of many players, which a career then never changes.
export const FEW = 20, SAME_POTENTIAL = 0.9;
export function otherCareer(a, b) {
  if (a.who.length !== b.who.length) return 'career';
  let same = 0, equal = 0;
  for (let i = 0; i < a.who.length; i++) {
    if (a.pa[i] < 0 || b.pa[i] < 0 || a.who[i] !== b.who[i]) continue;
    same++;
    if (a.pa[i] === b.pa[i]) equal++;
  }
  if (same < Math.min(FEW, a.pa.reduce((n, x) => n + (x >= 0), 0) / 2)) return 'apart';
  return equal < same * SAME_POTENTIAL ? 'career' : null;
}

// The same person in both saves (people() of each).
export function samePerson(was, now) {
  if (was.name !== now.name) return false;
  const a = dayOf(was.born), b = dayOf(now.born);
  return a === b || (a !== null && b !== null && b < a);
}

// The staff rows to read in both saves. scope: { club } (the squad then and now: its own players, the ones on loan elsewhere too,
// and the ones it has on loan) or { list: staff rows } (a Short List).
// A list names the people of the newer save.
export function rowsOf(older, newer, scope) {
  if (scope.list) return [...new Set(scope.list)].filter((r) => r >= 0 && r < newer.who.length).sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < newer.who.length; i++) {
    if ([older, newer].some((f) => f.pa[i] >= 0 && (f.club[i] === scope.club || f.at[i] === scope.club))) out.push(i);
  }
  return out;
}

// One player then and now. attrs: the change of each of ATTRIBUTES; up, down: how many points of the shown attributes he
// won and lost; sum: both together; positions: whether his position's text changed.
function change(was, now) {
  const attrs = now.attrs.map((v, k) => v - was.attrs[k]);
  let up = 0, down = 0;
  for (const k of SHOWN) if (attrs[k] > 0) up += attrs[k]; else down -= attrs[k];
  return { attrs, up, down, sum: up - down, value: now.value - was.value, wage: now.wage - was.wage, age: now.age - was.age, pos: was.pos !== now.pos };
}

// What happened to each: [{ row, name, status, was, now, diff }]; was and now are people()'s, null where he was no player
// of the save; diff only where he is in both. For a club, status is 'stayed', 'joined' (from: the club's id he was at, -1
// free), 'left' (to: likewise; his own club, also for one on loan), 'new' (not in the older save at all: a youth player) or 'retired'. For a list, 'stayed' or
// 'new'. A number that went from one player of the club to another gives two lines.
export function changes(olderPeople, newerPeople, scope) {
  const old = new Map(olderPeople.map((p) => [p.row, p])), out = [];
  const player = (p) => Boolean(p && !p.out), of = (p) => player(p) && !p.retired && (p.club === scope.club || p.at === scope.club);
  for (const now of newerPeople) {
    const was = old.get(now.row), same = was && samePerson(was, now);
    if (scope.list) {
      if (!player(now) || now.retired) { if (same && player(was)) out.push({ row: now.row, name: was.name, status: 'retired', was, now: null }); continue; }
      out.push(same && player(was) ? { row: now.row, name: now.name, status: 'stayed', was, now, diff: change(was, now) } : { row: now.row, name: now.name, status: 'new', was: null, now });
      continue;
    }
    const here = of(now), before = of(was);
    if (same && player(was) && player(now) && !now.retired) {
      if (!here && !before) continue;
      const diff = change(was, now), base = { row: now.row, name: now.name, was, now, diff };
      if (here && before) out.push({ ...base, status: 'stayed' });
      else if (here) out.push({ ...base, status: 'joined', from: was.club });
      else out.push({ ...base, status: 'left', to: now.club });
      continue;
    }
    if (before) out.push({ row: now.row, name: was.name, status: 'retired', was, now: null });
    if (here) out.push({ row: now.row, name: now.name, status: 'new', was: null, now });
  }
  return out;
}

// The pair to start with, from the saves of the browser: list: [{ path, date, managers: [names] }], open: the path of the save
// that is open, manager: the name of its manager (null: whoever's). The newer one is the open save and the earlier one the save of that
// manager nearest to a year before it; without an earlier one, the open save is the earlier one and the nearest to a year
// later the newer. [{ older, newer }], paths, the best first: the next ones are for when the first turns out to be of
// another career. []: no other save of that manager on another day.
const YEAR = 365;
export function pairs(list, open, manager = null) {
  const at = list.find((x) => x.path === open);
  if (!at?.date) return [];
  const rest = list.filter((x) => x.path !== open && x.date && (manager === null || x.managers.includes(manager))).map((x) => ({ x, days: daysBetween(x.date, at.date) }));
  const near = (s) => (a, b) => Math.abs(a.days * s - YEAR) - Math.abs(b.days * s - YEAR);
  return [...rest.filter((r) => r.days > 0).sort(near(1)).map((r) => ({ older: r.x.path, newer: open })),
    ...rest.filter((r) => r.days < 0).sort(near(-1)).map((r) => ({ older: open, newer: r.x.path }))];
}
