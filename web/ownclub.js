// Create club, apart from how it is drawn (docs/features/ideas/create-your-own-club/README.md; features.js 'own-club', Club Legends
// first): its clubs, styles and starting details, and the making. Its tab in Squad Hub is web/app/src/hub/hub-ownclub.ts, which
// keeps what the player chose. The writer is dataset.js (takeOver, addMade), the squad clubgen.js, the key clubs keyclubs.js.
// ds: the open DataSet, which changes only when the squad is made, or the details applied; Save writes it, as every edit of one.
import { ATTRIBUTES, cashLimit } from './dataset.js';
import { STYLES, clubDefaults, leagueProfile, makePlayer, makeSquad, mixedDivision } from './clubgen.js';

export { STYLES, cashLimit };

const i32 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(o, true);
const i16 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(o, true);
const PLACES = 50;                                       // a club's squad list (dataset.js)
const seedNow = () => Math.floor(Math.random() * 2 ** 31);
// The CA percentiles of each style's best 11 and rest (clubgen.js STYLE), for the style's line; none for the youth.
const BANDS = { pro: [75, 40], semi: [50, 20], amateur: [25, 10] };

// The clubs with a league, by name: [{ id, name, nation, division, league, reputation }].
export function leagueClubs(ds) {
  const out = [], names = new Map();
  for (let i = 0; i < ds.count(0); i++) {
    const r = ds.row(0, i), division = i32(r, 0x57);
    if (division < 0) continue;
    if (!names.has(division)) names.set(division, ds.leagueOf(i));
    const league = names.get(division), name = league && ds.clubName(i);
    if (name) out.push({ id: i, name, nation: i32(r, 0x53), division, league, reputation: i16(r, 0x80) });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Why the club cannot be replaced: 'key' (the game looks for it by its name), or an error's { key, vars }; null when it can.
export function whyNot(ds, id, keys) {
  const p = ds.takeOverProblem(id, keys);
  return p?.key === '{club} is a club the game itself looks for: it cannot be replaced' ? 'key' : p;
}

// For a club of a division of many nations, which is none of the game's leagues, what its squad is fitted to: 'nation-in-division'
// (the nation's clubs in it), 'nation' (the nation's clubs anywhere) or 'division' (code review C63); null for a league's.
export const mixedBasis = (ds, id) => (mixedDivision(ds, id) ? leagueProfile(ds, id, { exclude: id }).basis : null);

// What each style means for this club: [{ style, best, rest, reputation }], the CA of its best 11 and of the rest.
export function styleLevels(ds, id) {
  const { percentile } = leagueProfile(ds, id, { exclude: id });
  return STYLES.map((style) => ({ style, best: percentile('ca', BANDS[style]?.[0] ?? 0), rest: percentile('ca', BANDS[style]?.[1] ?? 0), reputation: clubDefaults(ds, id, style).reputation }));
}

// The details to begin with: no names, the old club's ground and kit (a colour that colour.dat has, else none: -2, as the data
// has for none), and the style's money and standing.
export function firstDetails(ds, id, style) {
  const c = ds.club(id), { reputation, cash, status } = clubDefaults(ds, id, style), n = ds.count(2);
  return { name: '', short: '', stadium: '', capacity: c.stadium?.capacity || 5000, kit: Object.fromEntries(Object.entries(c.kit).map(([k, v]) => [k, v >= 0 && v < n ? v : -2])), reputation, cash, status };
}

const trimmed = (d) => { const name = d.name.trim(); return { ...d, name, short: d.short.trim() || name, stadium: d.stadium.trim() }; };

// The squad is made (nothing is written by that), then the club taken over, which refuses before it writes, and the players added.
// The players of it whom the person created stay (dataset.js createdAt; a player's report, 19 December 2026); those only moved there leave.
// Gives { rows, squad, replaced, released, kept }: the players' rows and what they were made of, the old club's name, how many left
// it and how many stayed.
export function makeClub(ds, id, { style, size, details, keys }) {
  const keep = ds.createdAt(id);
  if (keep.length + size > PLACES) {
    throw Object.assign(new Error('the squad has no room for them'), { key: 'a club has {count} places: {kept} players you created and {size} new ones are too many', vars: { count: PLACES, kept: keep.length, size } });
  }
  const squad = makeSquad(ds, id, { style, size, seed: seedNow(), attrs: ATTRIBUTES }), replaced = ds.clubName(id);
  const { released } = ds.takeOver(id, trimmed(details), keys, { keep });
  const rows = squad.map((p) => ds.addMade(p));
  for (const r of rows) ds.created.delete(r);
  return { rows, squad, replaced, released: released.length, kept: keep.length };
}

// The details again: the club's fields only. Its squad stays, the made players and whoever joined it since.
export function applyDetails(ds, id, details, keys) { ds.takeOver(id, trimmed(details), keys, { keepSquad: true }); }

// The whole squad again, each player in the row of the one before (a player made after the squad, with Create player or Add a
// player, comes after these rows, so they cannot be taken out from the end; code review C62).
export function squadAgain(ds, id, { rows }, style) {
  const squad = makeSquad(ds, id, { style, size: rows.length, seed: seedNow(), attrs: ATTRIBUTES });
  rows.forEach((r, k) => ds.write(r, squad[k]));
  return squad;
}

// The k-th player again, in his row.
export function playerAgain(ds, id, { rows, squad }, style, k) {
  const p = makePlayer(ds, id, squad[k].slot, { style, seed: seedNow(), squad: squad.filter((_, n) => n !== k), attrs: ATTRIBUTES });
  ds.write(rows[k], p);
  return squad.map((x, n) => (n === k ? p : x));
}

// How old the player of that row is at the season's start; null when the data has no date.
export function ageAt(ds, row) {
  const { born } = ds.read(row);
  return born ? ds.season - born.year - (born.month >= 7 ? 1 : 0) : null;
}
