// The save tool of apply_b_team_run.py, over the page's own reader of saves (web/savedit.js).
//   node apply_b_team_save.mjs read <save> <club>...
//     a JSON object: each club (its long name) with the staff row of the manager it has itself (club +0xcf), or null, and
//     the human managers with their clubs; applications: the clubs with the news that they have a manager's application
//     (news.dat: the type 0x1773 of apply_for_job 0x69ca00, a byte, then slot 0, the club; 0x77bc16, 0x7857ac).
//   node apply_b_team_save.mjs write <save> <new save> <club> [<its B team>]
//     The club's manager now manages the B team (club +0xcf of both, his club +0x39), so the club has none;
//     with no B team named he leaves the game's clubs. The human manager took his own club a year
//     ago (+0x3e, days +0 and year +2) and is as well known as can be (non-player +0x08, +0x0a, +0x0c: 10,000)
//     and as able (+0x04, +0x06: 200, read by the score 0x69d1b0 at 0x69d317 and 0x69d330), so that he
//     may be offered a job (0x68fc17: 90 days) and is the best applicant.
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveGame } from '../../web/savedit.js';

const CLUB = 0x245, STAFF = 0x6e, NON_PLAYER = 0x44, HUMANS = 16;
const [cmd, path, ...rest] = process.argv.slice(2);
const game = await SaveGame.open(new Blob([readFileSync(path)]));
await game.loadMore();
const staff = game.staff.dv, clubs = game.clubTables[0];
const rowOf = (name) => {
  for (let i = 0; i < clubs.count; i++) if (game.clubs.get(clubs.dv.getInt32(i * CLUB, true)) === name) return i * CLUB;
  throw new Error(`no club ${name}`);
};
const humans = [];
for (let i = game.staff.count - HUMANS; i < game.staff.count; i++) if (staff.getUint8(i * STAFF + 0x5f)) humans.push(i);
if (cmd === 'read') {
  const out = {};
  for (const name of rest) { const id = clubs.dv.getInt32(rowOf(name) + 0xcf, true); out[name] = id < 0 ? null : id; }
  out.humans = humans.map((i) => ({ id: i, club: game.clubs.get(staff.getInt32(i * STAFF + 0x39, true)) ?? null }));
  await game.file.load(['news.dat']);
  const news = game.file.read('news.dat'), nv = new DataView(news.buffer, news.byteOffset, news.byteLength);
  out.applications = [];
  for (let o = 0; o + 9 <= news.length; o++)
    if (nv.getInt32(o, true) === 0x1773 && game.clubs.has(nv.getInt32(o + 5, true)))
      out.applications.push(game.clubs.get(nv.getInt32(o + 5, true)));
  console.log(JSON.stringify(out));
} else {
  const [out, club, bTeam] = rest, at = rowOf(club), b = bTeam ? rowOf(bTeam) : -1, id = clubs.dv.getInt32(at + 0xcf, true);
  if (id < 0 || (bTeam && clubs.dv.getInt32(b + 0xcf, true) >= 0)) throw new Error(`${club} has no manager, or ${bTeam} has one`);
  clubs.dv.setInt32(at + 0xcf, -1, true);
  if (bTeam) clubs.dv.setInt32(b + 0xcf, id, true);
  else staff.setUint8(id * STAFF + 0x3d, 0);
  staff.setInt32(id * STAFF + 0x39, bTeam ? clubs.dv.getInt32(b, true) : -1, true);
  const np = game.file.read('nonplayer.dat'), nv = new DataView(np.buffer, np.byteOffset, np.byteLength);
  for (const i of humans) {
    staff.setInt16(i * STAFF + 0x40, staff.getInt16(i * STAFF + 0x40, true) - 1, true);
    const q = staff.getInt32(i * STAFF + 0x69, true) * NON_PLAYER;
    for (const o of [0x04, 0x06]) nv.setInt16(q + o, 200, true);
    for (const o of [0x08, 0x0a, 0x0c]) nv.setInt16(q + o, 10000, true);
  }
  game.file.changed('nonplayer.dat');
  game.file.changed(clubs.name);
  game.file.changed(game.staff.name);
  writeFileSync(out, Buffer.from(await game.file.toBlob().arrayBuffer()));
}
