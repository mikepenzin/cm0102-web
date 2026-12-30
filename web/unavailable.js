// Who can't play: a club's injured and banned players in an opened save, and the club's next match (web/README.md,
// "Injuries and bans"). It reads and never writes; it runs in the page and in Node and uses no DOM and no words of its
// own: the screen says them (web/app/src/hub/unavailable/words.ts).
//
// Facts of the original, cm0102.exe 3.9.68 (docs/research/2026-12-23-injuries-and-bans-in-a-save.md has the reads):
// - injury.dat (0x62ab00): 31 bytes a staff id, +0x0e the row of his injury or -1; then int32 n and n injuries of 0x30
//   bytes: +0x00 the kind (0x62ef30), +0x20 its date, +0x28 days until he is fit, +0x2a days until he trains again.
// - discipline.dat (0x555860): 29 bytes a staff id; the ruling bodies of the save, 3 to 43 of them, each of its own
//   length; then int16 n and n bans of 20 bytes, and two lists the board does not need. Which bodies a save has follows
//   from its leagues and is not written down, so the reader tries each count: the lists after the last body end exactly
//   where the file does.
// - What the board shows of a club is what the game shows of any club: the player's profile has his injury with the time
//   left (0x875b45) and his bans (0x7e88d0), and the club's Next match names both teams' missing players (0x45ccf0).
import { partsOf } from './career.js';
import { STAFF_SIZE, humanManagers, managerName } from './savedit.js';

const FITNESS = 31, INJURY = 0x30, RECORD = 29, ENTRY = 14, PENDING = 0x70, BAN = 20, INTERNATIONAL = 8, HELD = 10;
const MAX_BODIES = 43, FIXTURE = 0x4f, GAME_DATE = 0xf85, NONE = 0xff;
const dvOf = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

const MEMBERS = ['injury.dat', 'discipline.dat', 'general.dat', 'club_comp.dat', 'nation_comp.dat'];
// The members the board needs, read when it opens and not when the save does.
export const loadUnavailable = (game) => game.file.load([...MEMBERS, ...game.file.members.map((m) => m.name).filter((n) => /^fixtures_/i.test(n))]);

// ---- Dates: the game's are a day of the year from 0 and a year ----

const daysAt = (year, day) => Date.UTC(year, 0, 1 + day) / 864e5;       // days since 1970, to take one date from another
const dateAt = (dv, o) => {
  const day = dv.getInt16(o, true), year = dv.getInt16(o + 2, true);
  return day >= 0 && day < 366 && year > 1900 ? daysAt(year, day) : null;
};
export function today(game) {
  if (!game.file.ready('general.dat')) return null;
  const b = game.file.read('general.dat');
  return b.length < GAME_DATE + 4 ? null : dateAt(dvOf(b), GAME_DATE);
}

// How long the game says something still takes (0x7e5780): the unit and, where the game gives one, the number. The board
// never says more than the game does, so not the days themselves.
export function timeLeft(days) {
  if (days < 1) return null;
  if (days === 1) return { unit: 'day' };
  if (days < 6) return { unit: 'days' };
  if (days < 9) return { unit: 'week' };
  if (days < 14) return { unit: 'tenDays' };
  if (days < 28) return { unit: 'weeks', n: Math.trunc(days / 7) };
  if (days < 40) return { unit: 'month' };
  if (days < 365) return { unit: 'months', n: Math.trunc(days / 30) + 1 };
  if (days < 450) return { unit: 'year' };
  if (days < 630) return { unit: 'months', n: 18 };
  return { unit: 'years', n: days < 910 ? 2 : Math.trunc(days / 365) };
}

// ---- Injuries ----

// A staff row's injury on a day: { kind (0..81), light (back in light training), days (until he is fit) }, or null.
export function injuryOf(game, row, now) {
  if (now === null || !game.file.ready('injury.dat')) return null;
  const b = game.file.read('injury.dat'), dv = dvOf(b), list = game.staff.count * FITNESS;
  if (row < 0 || row >= game.staff.count || list + 4 > b.length) return null;
  const at = dv.getInt32(row * FITNESS + 0x0e, true), n = dv.getInt32(list, true), o = list + 4 + at * INJURY;
  if (at < 0 || at >= n || o + INJURY > b.length) return null;
  const from = dateAt(dv, o + 0x20);
  if (from === null) return null;
  const days = dv.getInt16(o + 0x28, true) - (now - from), out = dv.getInt16(o + 0x2a, true) - (now - from);
  return days > 0 || out > 0 ? { kind: b[o], light: out <= 0, days: Math.max(days, out) } : null;
}

// ---- Bans ----

const REASONS = ['points', 'yellow', 'red', 'misconduct', 'successive', 'substance', 'passport'];     // +0x10 (0x55d0a0)
const CUPS = new Set([5, 7, 11, 14, 18, 20, 22, 25, 27, 29, 38]);          // the ruling bodies of a nation's cups alone,
const LEAGUES = new Set([4, 6, 10, 13, 17, 19, 21, 24, 26, 28, 37]);       // and of its league alone; 0x55d420's slots
const CONTINENTS = new Set([1, 2, 35, 41]), WORLD = 0;

// Which matches a ban is for, from its four ruling bodies: 'all', 'domestic', 'league', 'cup', 'continental',
// 'domesticContinental' or 'international'.
export function scopeOf(bodies) {
  const own = bodies.filter((x) => x !== NONE && x !== WORLD && !CONTINENTS.has(x));
  const continent = bodies.some((x) => CONTINENTS.has(x)), world = bodies.includes(WORLD);
  if (own.length) {
    if (world) return 'all';
    if (continent) return 'domesticContinental';
    if (own.every((x) => LEAGUES.has(x))) return 'league';
    return own.every((x) => CUPS.has(x)) ? 'cup' : 'domestic';
  }
  return continent ? 'continental' : 'international';
}

// The parts of discipline.dat the board needs: { entries (the players' rows of every ruling body: offsets), bans (the
// offset of the first ban), n }. null when no count of bodies fits, so the board says that it can't read this save's bans
// and never shows a wrong one.
export function disciplineOf(b, staffCount) {
  const dv = dvOf(b), end = b.length, entries = [];
  const list = (o, size) => {                    // an int16 count and its rows: where they end, or -1
    if (o < 0 || o + 2 > end) return -1;
    const n = dv.getInt16(o, true), to = o + 2 + n * size;
    return n < 0 || to > end ? -1 : to;
  };
  let o = staffCount * RECORD;
  for (let bodies = 1; bodies <= MAX_BODIES && o + 4 <= end; bodies++) {
    const n = dv.getInt32(o, true);
    if (n < 0 || o + 4 + n * ENTRY > end) return null;
    for (let i = 0; i < n; i++) entries.push(o + 4 + i * ENTRY);
    o = list(o + 4 + n * ENTRY, PENDING);
    if (o < 0) return null;
    if (bodies >= 3 && list(list(list(o, BAN), INTERNATIONAL), HELD) === end) return { entries, bans: o + 2, n: dv.getInt16(o, true) };
  }
  return null;
}

// Every ban of the save that still runs on a day, by staff row: Map row -> [{ matches | days, starts (days from now, 0:
// it runs), scope, reason, amount }]. null: this save's bans can't be read.
export function bansOf(game, now) {
  if (now === null || !game.file.ready('discipline.dat')) return null;
  const b = game.file.read('discipline.dat'), at = disciplineOf(b, game.staff.count);
  if (!at) return null;
  const dv = dvOf(b), out = new Map(), seen = new Set();
  for (const e of at.entries) {                  // +0 the staff id, +6 the row of his ban: each of its bodies names it
    const row = dv.getInt32(e, true), k = dv.getInt16(e + 6, true);
    if (row < 0 || k < 0 || k >= at.n || seen.has(k)) continue;
    const o = at.bans + k * BAN, matches = dv.getInt8(o) - dv.getInt8(o + 1), from = dateAt(dv, o + 4);
    const starts = from === null ? 0 : Math.max(0, from - now);
    const days = dv.getInt16(o + 2, true) - (from === null || starts ? 0 : now - from);
    const left = dv.getInt8(o) > 0 ? { matches } : { days };
    if ((left.matches ?? left.days) <= 0) continue;
    seen.add(k);
    const list = out.get(row) ?? [];
    list.push({ ...left, starts,
      scope: b[o + 0x13] & 2 ? 'all' : scopeOf([...b.subarray(o + 0x0c, o + 0x10)]), reason: REASONS[b[o + 0x10]] ?? 'behaviour', amount: dv.getInt16(o + 0x11, true) });
    out.set(row, list);
  }
  return out;
}

// ---- The board ----

// A club's next match: { club, home, comp (its name), days (from now) }, or null. Its first team's: a reserve match is
// another team's.
export function nextMatch(game, club, now) {
  if (now === null) return null;
  let best = null;
  for (const { b } of partsOf(game.file, 'fixtures')) {
    if (b.length < 4) continue;
    const dv = dvOf(b), n = dv.getInt32(0, true);
    if (n < 0 || 4 + n * FIXTURE !== b.length) continue;
    for (let o = 4; o < b.length; o += FIXTURE) {
      const home = dv.getInt32(o + 0x0c, true), away = dv.getInt32(o + 0x10, true);
      if ((home !== club && away !== club) || dv.getInt8(o + 0x43) >= 0) continue;
      const at = daysAt(dv.getInt16(o + 0x28, true), dv.getInt16(o + 0x2a, true));
      if (!(at >= now) || (best && at >= best.at)) continue;
      const comp = compNames(game).get(dv.getInt32(o, true)) ?? '';
      if (/reserve/i.test(comp)) continue;
      best = { at, club: home === club ? away : home, home: home === club, comp };
    }
  }
  return best && { club: best.club, home: best.home, comp: best.comp, days: best.at - now };
}
const comps = new WeakMap();
function compNames(game) {
  if (comps.has(game)) return comps.get(game);
  const out = new Map(), latin1 = (b, o) => { let s = ''; for (let i = o; i < o + 51 && b[i]; i++) s += String.fromCharCode(b[i]); return s; };
  for (const name of ['club_comp.dat', 'nation_comp.dat']) {
    if (!game.file.ready(name)) continue;
    const b = game.file.read(name), dv = dvOf(b);
    for (let o = 0; o + 0x6b <= b.length; o += 0x6b) out.set(dv.getInt32(o, true), latin1(b, o + 4));
  }
  comps.set(game, out);
  return out;
}

// A club's players who can't play: { id, name, injured: [{ row, name, pos, kind, light, days }], the soonest back first,
// banned: [{ row, name, pos, ...the ban }], a ban that runs before one that starts later; null: they can't be read }.
function clubOf(game, id, now, bans) {
  const players = game.players().filter((p) => p.clubId === id), who = ({ row, name, pos }) => ({ row, name, pos });
  const injured = players.map((p) => ({ p, injury: injuryOf(game, p.row, now) })).filter((x) => x.injury).map((x) => ({ ...who(x.p), ...x.injury }));
  const banned = bans && players.flatMap((p) => (bans.get(p.row) ?? []).map((x) => ({ ...who(p), ...x })));
  const name = (a, b) => a.name.localeCompare(b.name);
  return { id, name: game.clubs.get(id) ?? '', injured: injured.sort((a, b) => a.days - b.days || name(a, b)),
    banned: banned && banned.sort((a, b) => a.starts - b.starts || (a.matches ?? a.days) - (b.matches ?? b.days) || name(a, b)) };
}

// The board of an opened save (after loadUnavailable), for each of its human managers: [{ manager, own (his club), match
// (its next match), other (the club it is against) }], null for what he has not. null: the save does not say its date.
export function unavailable(game) {
  const now = today(game);
  if (now === null) return null;
  const bans = bansOf(game, now), s = game.staff, club = (id) => clubOf(game, id, now, bans);
  return humanManagers(game).map((row) => {
    const id = s.dv.getInt32(row * STAFF_SIZE + 0x39, true), { first, second } = managerName(game, row) ?? { first: '', second: '' };
    const match = game.clubs.has(id) ? nextMatch(game, id, now) : null;
    return { id: row, manager: `${first} ${second}`.trim(), own: game.clubs.has(id) ? club(id) : null, match,
      other: match && game.clubs.has(match.club) ? club(match.club) : null };
  });
}
