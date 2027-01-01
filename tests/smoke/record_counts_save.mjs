// The save tool of record_counts_run.py, over the page's own reader of saves (web/savedit.js).
//   node record_counts_save.mjs write <save> <new save>
//     In each club, the holder of this season's goals record (club records.dat +0x168) who is still at the club gets
//     HIGH goals and assists in all and in the league (player stats.dat), and the club's six records of them (goals,
//     league goals and assists, of this season and of all time). HIGH is 130 in a club with an even row and 254 in one
//     with an odd row. The same in each competition (<name>_<number>.tmp) for the holders of its goals and of its assists.
//     Prints { clubs: { club row: { name, played, staff, high } }, comps: { "<file> goals": { staff, high, ... } } }.
//   node record_counts_save.mjs read <save> <the output of write>
//     Prints the same rows with what the save holds now: records [[goals, holder], ...] in the order of FIELDS, this
//     season's and then those of all time, and has [goals, league goals, assists] of the player himself. A competition's
//     records are its season's and its all time one, and has is his [goals] or [assists] there.
//
// club records.dat (Club_Records::save 0x451ff0): int, count and records of all time, int, count and records of this
// season, count and a row of 0x6a bytes a club, which starts with the numbers of its two records (0x452710, 0x4528d0).
// player stats.dat: int, count and records of 0x20 bytes, count and an entry of 0x27 bytes a player, which starts with
// the numbers of his records: the league is the second, all matches the sixth (0x7c3920). A competition's file: its
// record of all time and this season's, 0x269 bytes each, one after the other (goals +0x113, assists +0x16a), and an
// entry of each player: staff, club, matches (+8), goals (+0xa), assists (+0xe). They are found by the holder's names and
// number, which the file holds as staff.dat has them.
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveGame, clubNationName } from '../../web/savedit.js';

const STAFF = 0x6e, RECORD = 0x38b, ENTRY = 0x6a, STATS_RECORD = 0x20, STATS_ENTRY = 0x27, REF = 0x18;
const FIELDS = [0x168, 0x183, 0x1d6];              // club: goals, league goals, assists; the holder's reference follows
const COMP = 0x269, COMP_FIELDS = { goals: [0x113, 0xa], assists: [0x16a, 0xe] };   // [the record, the player's entry]
const [cmd, path, arg] = process.argv.slice(2);
const game = await SaveGame.open(new Blob([readFileSync(path)]));
const COMPS = game.file.members.map((m) => m.name).filter((n) => /_\d+\.tmp$/.test(n));
await game.file.load(['club records.dat', 'player stats.dat', ...COMPS]);
const view = (name) => { const b = game.file.read(name); return Object.assign(new DataView(b.buffer, b.byteOffset, b.byteLength), { b }); };
const staff = game.staff.dv, rec = view('club records.dat'), st = view('player stats.dat');
const i4 = (v, o) => v.getInt32(o, true);

const all = 8, nAll = i4(rec, 4), season = all + nAll * RECORD + 8, nSeason = i4(rec, season - 4);
const rows = season + nSeason * RECORD + 4, nRows = i4(rec, rows - 4);
const blocks = (club) => [i4(rec, rows + club * ENTRY + 4), i4(rec, rows + club * ENTRY)]
  .map((n, i) => (n < 0 ? -1 : (i ? all : season) + n * RECORD));
const entries = 8 + i4(st, 4) * STATS_RECORD + 4;
const figures = (id) => [5, 1].map((c) => {
  const n = i4(st, entries + i4(staff, id * STAFF + 0x61) * STATS_ENTRY + 4 * c);
  return n < 0 ? -1 : 8 + n * STATS_RECORD;
});
const holder = (v, at) => i4(v, at + 1 + 0xc);

// The start of a competition's record of all time, or -1: where both records name a scorer.
const named = (v, at) => {
  const id = holder(v, at);
  return id > 0 && id < game.staff.count && [4, 8, 0xc].every((k, i) => i4(v, at + 1 + 4 * i) === i4(staff, id * STAFF + k));
};
const compBlock = (v) => {
  for (let o = 0; o + 2 * COMP <= v.byteLength; o++) if (named(v, o + 0x113) && named(v, o + COMP + 0x113)) return o;
  return -1;
};
const compEntry = (v, id, club) => {
  for (let o = 0; o + 0x29 <= v.byteLength; o++) if (i4(v, o) === id && i4(v, o + 4) === club) return o;
  return -1;
};

if (cmd === 'write') {
  const out = { clubs: {}, comps: {} };
  for (let c = 0; c < nRows; c++) {
    const [now, ever] = blocks(c);
    if (now < 0 || ever < 0 || rec.b[now + 0x168] === 0xff) continue;
    const id = holder(rec, now + 0x168);
    if (id < 0 || id >= game.staff.count || i4(staff, id * STAFF + 0x39) !== c) continue;
    const [total, league] = figures(id), high = c % 2 ? 254 : 130;
    if (total < 0 || league < 0) continue;
    st.b[total + 2] = st.b[league + 2] = st.b[total + 6] = st.b[league + 6] = high;
    const ref = rec.b.slice(now + 0x169, now + 0x169 + REF);
    for (const b of [now, ever]) for (const f of FIELDS) { rec.b[b + f] = high; rec.b.set(ref, b + f + 1); }
    out.clubs[c] = { name: game.clubs.get(c), played: clubNationName(game, c) === 'England', staff: id, high };
  }
  for (const [k, name] of COMPS.entries()) {
    const v = view(name), ever = compBlock(v), now = ever + COMP, high = k % 2 ? 254 : 130;
    if (ever < 0) continue;
    for (const [what, [at, own]] of Object.entries(COMP_FIELDS)) {
      const id = holder(v, now + at), club = i4(v, now + at + 1 + REF), entry = compEntry(v, id, club);
      if (v.b[now + at] === 0xff || entry < 0 || v.b[entry + own] !== v.b[now + at]) continue;
      v.b[entry + own] = high;
      v.b[now + at] = v.b[ever + at] = high;
      v.b.set(v.b.slice(now + at + 1, now + at + 1 + REF), ever + at + 1);
      game.file.changed(name);
      out.comps[`${name} ${what}`] = { name, what, club, staff: id, high };
    }
  }
  game.file.changed('club records.dat');
  game.file.changed('player stats.dat');
  writeFileSync(arg, Buffer.from(await game.file.toBlob().arrayBuffer()));
  console.log(JSON.stringify(out));
} else {
  const was = JSON.parse(readFileSync(arg)), out = { clubs: {}, comps: {} };
  for (const [c, x] of Object.entries(was.clubs)) {
    const [total, league] = i4(staff, x.staff * STAFF + 0x61) < 0 ? [-1, -1] : figures(x.staff);
    out.clubs[c] = { ...x, stays: i4(staff, x.staff * STAFF + 0x39) === Number(c),
      records: blocks(Number(c)).flatMap((b) => FIELDS.map((f) => [rec.b[b + f], holder(rec, b + f)])),
      has: total < 0 || league < 0 ? null : [st.b[total + 2], st.b[league + 2], st.b[total + 6]] };
  }
  for (const [key, x] of Object.entries(was.comps)) {
    const v = view(x.name), ever = compBlock(v), [at, own] = COMP_FIELDS[x.what], entry = compEntry(v, x.staff, x.club);
    out.comps[key] = { ...x, stays: entry >= 0, records: ever < 0 ? [] : [ever + COMP, ever].map((b) => [v.b[b + at], holder(v, b + at)]),
      has: entry < 0 ? null : [v.b[entry + own]] };
  }
  console.log(JSON.stringify(out));
}
