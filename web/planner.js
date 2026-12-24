// The Squad planner of Squad Hub: a club's squad of a saved game by position and side, and its gaps. It only reads.
// Every field and its address: docs/research/2026-12-23-squad-planner-fields.md. It runs in the page and in Node (the
// tests), uses no DOM and makes no text: groups, signs and gaps are keys, the tab has their words.
import { clubNationName, contractClubs, contractedTo, readDate } from './savedit.js';
import { SUMMER } from './seasonrules.js';
import { bansOf, injuryOf, today as dayOf } from './unavailable.js';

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
const WELL = 18;                                // from here a gap would be doubtful, so none is told
const goodAs = (rating, best) => rating >= Math.min(WELL, best);
// Equal ratings: the middle of the pitch before the sides, from the back.
const TIES = ['gk', 'cb', 'dm', 'cm', 'am', 'st', 'rb', 'lb', 'rm', 'lm'];

// Where a player can play, his best place first: [{ group, rating, side, well }] from the twelve ratings of his form. side: his
// rating on the side the group is played on, the centre where it names none (and for a sweeper). well: he plays there as
// well as in his best place, or all but naturally (WELL), by the rating and, where the group has a side, the side too: the game's
// data often gives 20 at several. A player with no position from 15 stands under his highest one, one with no side from 15 on his strongest.
export function placesOf(pos) {
  const top = Math.max(...pos.slice(0, 8)), from = Math.min(COUNTS, top);
  const topSide = Math.max(pos[RIGHT], pos[LEFT], pos[CENTRE]), sideFrom = Math.min(COUNTS, topSide);
  const out = [];
  for (const { group, of, side } of GROUPS) {
    const rated = of.filter((p) => pos[p] >= from && (side === undefined || p === SW || pos[side] >= sideFrom));
    if (!rated.length) continue;
    const rating = Math.max(...rated.map((p) => pos[p]));
    out.push({ group, rating, side: pos[side === undefined || rated.every((p) => p === SW) ? CENTRE : side], sided: side !== undefined });
  }
  out.sort((a, b) => b.rating - a.rating || b.side - a.side || TIES.indexOf(a.group) - TIES.indexOf(b.group));
  const [best] = out, places = out.map(({ sided, ...x }) => ({ ...x, well: goodAs(x.rating, best.rating) && (!sided || goodAs(x.side, best.side)) }));
  return top < COUNTS ? places.slice(0, 1) : places;
}

// ---- Dates ----

const days = ({ year, month, day }) => Date.UTC(year, month - 1, day) / 86400000;
const dayAfter = ({ year, month, day }, n) => { const d = new Date(Date.UTC(year, month - 1, day + n)); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };
// Whether a contract ends with this season, with the next one or later ('this', 'next', null). A season is counted to 30
// June, and the contracts that end in the July after it go with it (1 July and 31 July are usual last days in the game's
// data). calendar: a league played within one calendar year (seasonrules.js SUMMER): to 31 December, with the January after.
export function endsIn(end, today, calendar = false) {
  if (!end) return null;
  const last = calendar ? { year: today.year + 1, month: 1, day: 31 } : { year: today.year + (today.month > 6 ? 1 : 0), month: 7, day: 31 };
  if (days(end) <= days(last)) return 'this';
  return days(end) <= days({ ...last, year: last.year + 1 }) ? 'next' : null;
}

// ---- Injuries and bans (unavailable.js reads them) ----

const LEAVE = 0x51;                             // among the kinds of injury, but it is none: he is away on leave
const injury = (x) => (!x || x.kind === LEAVE ? null : x.light ? 'recovering' : 'injured');
// Of a player's bans the one his club feels: not one from his national team's matches alone; one that runs before one to
// come, one by time before one of matches, the longer first. { matches } still to serve or { days }, with { from } (days
// from now) when it starts later; null for none.
export function banOf(list) {
  const weight = (x) => (x.starts ? 0 : 1e9) + (x.days ? 1e6 + x.days : x.matches);
  const [x] = (list ?? []).filter((b) => b.scope !== 'international').sort((a, b) => weight(b) - weight(a));
  return x ? { ...(x.days ? { days: x.days } : { matches: x.matches }), ...(x.starts ? { from: x.starts } : {}) } : null;
}

// ---- The squad ----

// Reads and unpacks them, with a pause after each: in a large save of a slow phone they are a fifth of a second together.
export async function loadMembers(game, pause = async () => {}) {
  await game.file.load(MEMBERS);
  for (const name of MEMBERS) if (game.file.ready(name)) { game.file.read(name); await pause(); }
}

export const gameDate = (game) => readDate(game.file.read('general.dat'), GAME_DATE);

// The club's players, those on loan here and those of it on loan elsewhere: [{ row, name, age, ability, reserve, places, end,
// ends, loan: null | { in: true, club, end } | { out: true, club, end }, injury, ban }]. end: of his contract with the club he
// belongs to; ends (endsIn) only for this club's own players. reserve: in the reserves as the game splits the squad (staff
// +0x5e bit 2; for one out on loan, where he comes back to). ability: the current ability of the Players list.
export function squadOf(game, club) {
  const today = gameDate(game), now = dayOf(game), calendar = SUMMER.includes(clubNationName(game, club));
  const bans = bansOf(game, now);                 // null: this save's bans can't be read, so none is shown
  const out = [], theirs = contractedTo(game, club);
  for (const p of game.players()) {
    const here = p.clubId === club;
    if (!here && !theirs.has(p.row)) continue;
    const { main, loan } = contractClubs(game, p.row);
    if (!here && !(loan && main?.club === club)) continue;
    const f = game.read(p.row), end = main?.end ?? null;
    const away = loan && main && main.club !== p.clubId, ban = banOf(bans?.get(p.row));
    out.push({ row: p.row, name: p.name, age: f.age, ability: f.ca, places: placesOf(f.positions), end,
      reserve: here ? f.more.clubReserve : main.reserve,
      ends: away && here ? null : endsIn(end, today, calendar),
      loan: !away ? null : here ? { in: true, club: game.clubs.get(main.club) ?? '', end: loan.end } : { out: true, club: p.club, end: loan.end },
      injury: injury(injuryOf(game, p.row, now)), ban: ban && { ...ban, ...(ban.from ? { from: dayAfter(today, ban.from) } : {}) } });
  }
  return out;
}

// ---- The plan ----

// The squad under its positions, and the gaps. groups: [{ key, players: [{ ...player, rating, well, cover, best }] }], first those
// whose best place it is (the first team, the reserves, those out on loan), then the cover (cover: true; best: the group
// where he stands) in the same order, each by ability. gaps: at most one a group, of the first team, [{ group, gap, player?, others? }]:
// - none: nobody of the players here can play there; one: only one can (player: his name);
// - cover: nobody plays there well (placesOf), but player can cover, and others more;
// - leaving: every player there has a contract that ends this season, or is here on loan;
// - old: no player there is under 30.
// Those out on loan are not here, but count for the last two: they come back.
// ability: false (the game's option Show attributes as: Hidden): by name instead, for the order would give it away.
export function plan(squad, { ability = true } = {}) {
  const groups = GROUPS.map(({ group: key }) => {
    const players = squad.flatMap((p) => {
      const at = p.places.findIndex((x) => x.group === key);
      return at < 0 ? [] : [{ ...p, rating: p.places[at].rating, well: p.places[at].well, cover: at > 0, best: p.places[0].group }];
    });
    const order = (p) => (p.cover ? 3 : 0) + (p.loan?.out ? 2 : p.reserve ? 1 : 0);
    players.sort((a, b) => order(a) - order(b) || (ability ? b.ability - a.ability : 0) || a.name.localeCompare(b.name) || a.row - b.row);
    return { key, players };
  });
  const gaps = [];
  for (const { key, players } of groups) {
    const first = players.filter((p) => !p.reserve), here = first.filter((p) => !p.loan?.out);
    if (!here.length) gaps.push({ group: key, gap: 'none' });
    else if (!here.some((p) => p.well)) gaps.push({ group: key, gap: 'cover', player: here[0].name, others: here.length - 1 });
    else if (here.length === 1) gaps.push({ group: key, gap: 'one', player: here[0].name });
    else if (first.every((p) => p.loan?.in || p.ends === 'this')) gaps.push({ group: key, gap: 'leaving' });
    else if (!first.some((p) => p.age < YOUNG)) gaps.push({ group: key, gap: 'old' });
  }
  return { groups, gaps };
}
