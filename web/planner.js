// The Squad planner of Squad Hub: a club's squad of a saved game by position and side, and its gaps. It only reads.
// Every field and its address: docs/research/2026-12-23-squad-planner-fields.md. It runs in the page and in Node (the
// tests), uses no DOM and makes no text: groups, signs and gaps are keys, the tab has their words.
import { clubNationName, contractClubs, readDate, STAFF_SIZE } from './savedit.js';
import { SUMMER } from './seasonrules.js';

// The save's members it reads beside the tables (SaveGame.open reads those).
export const MEMBERS = ['contract.dat', 'general.dat', 'injury.dat', 'discipline.dat'];
const GAME_DATE = 0xf85;                        // general.dat (save_game_data 0x82e430), as shortlist.js reads it

// ---- Positions ----

const COUNTS = 15;                              // a position or side counts from this rating, as in the Scout (RATED)
export const YOUNG = 30;                        // the gaps ask for a player under this age
const [GK, SW, D, DM, M, AM, F, WB, RIGHT, LEFT, CENTRE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];   // savedit.js POSITIONS
// The groups in the order they are shown: the positions of each, and its side (none: any).
export const GROUPS = [
  { group: 'gk', of: [GK] },
  { group: 'rb', of: [D, WB], side: RIGHT },
  { group: 'cb', of: [D, SW], side: CENTRE },
  { group: 'lb', of: [D, WB], side: LEFT },
  { group: 'dm', of: [DM] },
  { group: 'rm', of: [M, AM], side: RIGHT },
  { group: 'cm', of: [M], side: CENTRE },
  { group: 'lm', of: [M, AM], side: LEFT },
  { group: 'am', of: [AM], side: CENTRE },
  { group: 'st', of: [F] },
];
// Equal ratings: the middle of the pitch before the sides, from the back.
const TIES = ['gk', 'cb', 'dm', 'cm', 'am', 'st', 'rb', 'lb', 'rm', 'lm'];

// Where a player can play, his best place first: [{ group, rating, side }] from the twelve ratings of his form. A sweeper
// has no side. A player with no position from 15 stands under his highest one, one with no side from 15 on his strongest.
export function placesOf(pos) {
  const top = Math.max(...pos.slice(0, 8)), from = Math.min(COUNTS, top);
  const topSide = Math.max(pos[RIGHT], pos[LEFT], pos[CENTRE]), sideFrom = Math.min(COUNTS, topSide);
  const out = [];
  for (const { group, of, side } of GROUPS) {
    const rated = of.filter((p) => pos[p] >= from && (side === undefined || p === SW || pos[side] >= sideFrom));
    if (!rated.length) continue;
    const rating = Math.max(...rated.map((p) => pos[p]));
    out.push({ group, rating, side: side === undefined || rated.every((p) => p === SW) ? 0 : pos[side] });
  }
  out.sort((a, b) => b.rating - a.rating || b.side - a.side || TIES.indexOf(a.group) - TIES.indexOf(b.group));
  return top < COUNTS ? out.slice(0, 1) : out;
}

// ---- Dates ----

const days = ({ year, month, day }) => Date.UTC(year, month - 1, day) / 86400000;
// Whether a contract ends with this season, with the next one or later ('this', 'next', null). A season is counted to 30
// June, and the contracts that end in the July after it go with it (1 July and 31 July are usual last days in the game's
// data). calendar: a league played within one calendar year (seasonrules.js SUMMER): to 31 December, with the January after.
export function endsIn(end, today, calendar = false) {
  if (!end) return null;
  const last = calendar ? { year: today.year + 1, month: 1, day: 31 } : { year: today.year + (today.month > 6 ? 1 : 0), month: 7, day: 31 };
  if (days(end) <= days(last)) return 'this';
  return days(end) <= days({ ...last, year: last.year + 1 }) ? 'next' : null;
}

// ---- Injuries (injury.dat) ----

const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const FITNESS = 31, INJURY = 0x30, HOLIDAY = 0x51;
// 'injured', 'recovering' (back in training) or null, as Injury::get_player_injury_status 0x62c400 says it: the person's
// record names his injury (+0x0e), and its start (+0x20) and two lengths in days (+0x2a, +0x28) are asked with today.
export function injuryOf(b, staffCount, id, today) {
  const dv = view(b), at = staffCount * FITNESS;
  if (id >= staffCount || at + 4 > b.length) return null;
  const k = dv.getInt32(id * FITNESS + 0x0e, true), n = dv.getInt32(at, true), o = at + 4 + k * INJURY;
  if (k < 0 || k >= n || o + INJURY > b.length || b[o] === HOLIDAY) return null;
  const start = readDate(b, o + 0x20);
  if (!start) return null;
  const since = days(today) - days(start);
  return since < dv.getInt16(o + 0x2a, true) ? 'injured' : since < dv.getInt16(o + 0x28, true) ? 'recovering' : null;
}

// ---- Bans (discipline.dat) ----

const PERSON = 29, SLOT = 5, ENTRY = 14, CASE = 0x70, BAN = 20, BODIES = 43, INTERNATIONAL = 3, WORLD = 2;
// Discipline::save 0x555dd0 writes the persons, then the ruling bodies the game has (up to 43) with no number of them, then
// the bans, the nations and what is held back. So the end of the bodies is where the rest fits the member to its last
// byte; null when no place or more than one fits (then no ban is shown).
export function readBans(b, staffCount) {
  const dv = view(b), bodies = [];
  const tail = (at) => {                        // the bans' place when the three lists end with the member
    let o = at;
    const list = (size, signed) => {
      if (o + 2 > b.length) return -1;
      const n = signed ? dv.getInt16(o, true) : dv.getUint16(o, true);
      o += 2 + n * size;
      return o <= b.length ? n : -1;
    };
    const n = list(BAN, true);
    return n >= 0 && list(8, true) >= 0 && list(10, false) >= 0 && o === b.length ? { at: at + 2, n } : null;
  };
  const fits = [];
  for (let at = staffCount * PERSON, k = 0; k <= BODIES && at <= b.length; k++) {
    const end = tail(at);
    if (end) fits.push({ ...end, bodies: k });
    if (at + 4 > b.length) break;
    const n = dv.getInt32(at, true), cases = at + 4 + n * ENTRY;
    if (n < 0 || cases + 2 > b.length) break;
    bodies.push({ at: at + 4, n });
    at = cases + 2 + dv.getUint16(cases, true) * CASE;
  }
  return fits.length === 1 ? { b, dv, staffCount, at: fits[0].at, n: fits[0].n, bodies: bodies.slice(0, fits[0].bodies) } : null;
}
// A player's ban from his club's matches: { matches } still to serve, { until } a day, either with { from } when it starts
// later; null for none. The slots of his record are the domestic bodies (0, 1), the continental (2) and the international
// one (3): its ban counts when it is world-wide (ban +0x13 bit 2, 90 or 180 days for an assault on the referee,
// Discipline::handle_referee_assault 0x55e448); without the bit it is from his national team's matches only (0x7e86c2).
// A slot names an entry of a ruling body, the entry him and his ban (RulingBody::is_player_banned 0x7e85b0); which body it
// is the save does not say, so it is the one whose entry at that place is his, and none when two are.
export function banOf(bans, id, today) {
  if (!bans || id >= bans.staffCount) return null;
  const { b, dv } = bans, found = [];
  for (let slot = 0; slot <= INTERNATIONAL; slot++) {
    const s = id * PERSON + slot * SLOT, j = dv.getInt32(s + 1, true);
    if (b[s] === 0xff || j < 0) continue;
    const his = bans.bodies.filter((r) => j < r.n && dv.getInt32(r.at + j * ENTRY, true) === id);
    if (his.length !== 1) continue;
    const k = dv.getInt16(his[0].at + j * ENTRY + 6, true), o = bans.at + k * BAN;
    if (k < 0 || k >= bans.n || (slot === INTERNATIONAL && !(b[o + 0x13] & WORLD))) continue;
    const start = readDate(b, o + 4), length = dv.getInt16(o + 2, true), later = start && days(start) > days(today) ? { from: start } : {};
    if (length === -1) {
      const left = dv.getInt8(o) - dv.getInt8(o + 1);
      if (left > 0) found.push({ matches: left, ...later });
    } else if (start) {
      const until = new Date((days(start) + length) * 86400000);
      if (until.getTime() / 86400000 > days(today)) found.push({ until: { year: until.getUTCFullYear(), month: until.getUTCMonth() + 1, day: until.getUTCDate() }, ...later });
    }
  }
  // One sign a player: a ban in force before one to come, days before matches, the longer first.
  const weight = (x) => (x.from ? 0 : 1e9) + (x.until ? 1e6 + days(x.until) : x.matches);
  return found.sort((x, y) => weight(y) - weight(x))[0] ?? null;
}

// ---- The squad ----

export const loadMembers = (game) => game.file.load(MEMBERS);

export const gameDate = (game) => readDate(game.file.read('general.dat'), GAME_DATE);

// The club's players, those on loan here and those of it on loan elsewhere: [{ row, name, age, ability, reserve, places, end,
// ends, loan: null | { in: true, club, end } | { out: true, club, end }, injury, ban }]. end: of his contract with the club he
// belongs to; ends (endsIn) only for this club's own players. reserve: in the reserves as the game splits the squad (staff
// +0x5e bit 2; for one out on loan, where he comes back to). ability: the current ability of the Players list.
export function squadOf(game, club) {
  const today = gameDate(game), staffCount = game.staff.count, calendar = SUMMER.includes(clubNationName(game, club));
  const injuries = game.file.ready('injury.dat') ? game.file.read('injury.dat') : null;
  const bans = game.file.ready('discipline.dat') ? readBans(game.file.read('discipline.dat'), staffCount) : null;
  const out = [];
  for (const p of game.players()) {
    const here = p.clubId === club, { main, loan } = contractClubs(game, p.row);
    if (!here && !(loan && main?.club === club)) continue;
    const f = game.read(p.row), end = main?.end ?? null, id = game.staff.dv.getInt32(p.row * STAFF_SIZE, true);
    const away = loan && main && main.club !== p.clubId;
    out.push({ row: p.row, name: p.name, age: f.age, ability: f.ca, places: placesOf(f.positions), end,
      reserve: here ? f.more.clubReserve : main.reserve,
      ends: away && here ? null : endsIn(end, today, calendar),
      loan: !away ? null : here ? { in: true, club: game.clubs.get(main.club) ?? '', end: loan.end } : { out: true, club: p.club, end: loan.end },
      injury: injuries && injuryOf(injuries, staffCount, id, today), ban: banOf(bans, id, today) });
  }
  return out;
}

// ---- The plan ----

// The squad under its positions, and the gaps. groups: [{ key, players: [{ ...player, rating, cover, best }] }], first those
// whose best place it is (the first team, the reserves, those out on loan), then the cover (cover: true; best: the group
// where he stands) in the same order, each by ability. gaps: at most one a group, of the first team, [{ group, gap, player?, others? }]:
// - none: nobody of the players here can play there; one: only one can (player: his name);
// - cover: it is nobody's best place, but player can cover, and others more;
// - leaving: every player there has a contract that ends this season, or is here on loan;
// - old: no player there is under 30.
// Those out on loan are not here, but count for the last two: they come back.
// ability: false (the game's option Show attributes as: Hidden): by name instead, for the order would give it away.
export function plan(squad, { ability = true } = {}) {
  const groups = GROUPS.map(({ group: key }) => {
    const players = squad.flatMap((p) => {
      const at = p.places.findIndex((x) => x.group === key);
      return at < 0 ? [] : [{ ...p, rating: p.places[at].rating, cover: at > 0, best: p.places[0].group }];
    });
    const order = (p) => (p.cover ? 3 : 0) + (p.loan?.out ? 2 : p.reserve ? 1 : 0);
    players.sort((a, b) => order(a) - order(b) || (ability ? b.ability - a.ability : 0) || a.name.localeCompare(b.name) || a.row - b.row);
    return { key, players };
  });
  const gaps = [];
  for (const { key, players } of groups) {
    const first = players.filter((p) => !p.reserve), here = first.filter((p) => !p.loan?.out);
    if (!here.length) gaps.push({ group: key, gap: 'none' });
    else if (here[0].cover) gaps.push({ group: key, gap: 'cover', player: here[0].name, others: here.length - 1 });
    else if (here.length === 1) gaps.push({ group: key, gap: 'one', player: here[0].name });
    else if (first.every((p) => p.loan?.in || p.ends === 'this')) gaps.push({ group: key, gap: 'leaving' });
    else if (!first.some((p) => p.age < YOUNG)) gaps.push({ group: key, gap: 'old' });
  }
  return { groups, gaps };
}
