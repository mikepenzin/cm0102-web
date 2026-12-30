// node add.mjs <in.sav> <out.sav> <data folder> <nation>...: web/addleagues.js on a saved game file.
// MEASURING=1: also where the table of measured months says no (months.py makes that table).
// DONOR=<save>: a new game started in the career's own season; the nations' clubs and past winners come from it (stage 2).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveFile } from '../../../web/savedit.js';
import { DATABASE_PARTS, MIN_SQUAD, addLeagues, nationsOf, pastWinners } from '../../../web/addleagues.js';

const [from, to, data, ...nations] = process.argv.slice(2);
const file = new SaveFile(new Uint8Array(readFileSync(from)));
const database = Object.fromEntries(DATABASE_PARTS.map((n) => [n, new Uint8Array(readFileSync(`${data}/${n}`))]));
let source = null;
if (process.env.DONOR) {
  const donor = new SaveFile(new Uint8Array(readFileSync(process.env.DONOR))), view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  const table = nationsOf(donor), ours = new Set(nations.map((n) => table.get(n).id));
  // The clubs of the season rules have another number in each game: the donor's clubs in the career's numbers, -1 for none
  // (savio.club_numbers).
  const py = "import savio, sys, json; print(json.dumps(savio.club_numbers(savio.Save(sys.argv[1]), savio.Save(sys.argv[2]))))";
  const ids = JSON.parse(execFileSync('python3', ['-c', py, process.env.DONOR, from], { cwd: import.meta.dirname, maxBuffer: 1 << 26 }));
  const sizes = new Map(), full = new Map(), rows = view(donor.read('club.dat')), staff = view(donor.read('staff.dat')), squad = new Uint32Array(ids.length);
  for (let o = 0; o < staff.byteLength; o += 110) { const c = staff.getInt32(o + 0x39, true); if (staff.getInt32(o + 0x61, true) >= 0 && c >= 0 && c < squad.length) squad[c]++; }
  for (let i = 0; i < ids.length; i++) {
    const league = rows.getInt32(i * 581 + 0x57, true);
    sizes.set(league, (sizes.get(league) ?? 0) + 1);
    full.set(league, (full.get(league) ?? 0) + (squad[i] >= MIN_SQUAD));
  }
  source = { year: view(donor.read('general.dat')).getInt16(3967, true), sizes, full };
  // The donor's rows with the clubs in the career's numbers, as addLeagues reads them; a club that the database has not goes last.
  const at = new Map(), clubs = [database['club.dat']], mine = donor.read('club.dat');
  for (let o = 0; o < clubs[0].length; o += 581) at.set(view(clubs[0]).getInt32(o, true), o);
  ids.forEach((id, i) => {
    const row = mine.slice(i * 581, i * 581 + 581);
    if (id < 0 || !ours.has(view(row).getInt32(0x53, true))) return;
    view(row).setInt32(0, id, true);
    if (at.has(id)) clubs[0].set(row, at.get(id)); else clubs.push(row);
  });
  database['club.dat'] = new Uint8Array(Buffer.concat(clubs));
  const history = pastWinners(donor), h = view(history), used = [];
  for (let o = 0; o < history.length; o += 26) {
    if (h.getInt32(o + 4, true) < 0) continue;
    for (let k = 10; k < 26; k += 4) { const c = h.getInt32(o + k, true); h.setInt32(o + k, c >= 0 ? ids[c] ?? -1 : -1, true); }
    used.push(history.subarray(o, o + 26));
  }
  database['club_comp_history.dat'] = new Uint8Array(Buffer.concat(used));
}
console.log(JSON.stringify(addLeagues(file, nations, database, { source, measuring: !!process.env.MEASURING })));
writeFileSync(to, file.toBytes());
