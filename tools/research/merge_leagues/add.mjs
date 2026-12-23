// node add.mjs <in.sav> <out.sav> <data folder> <nation>...: web/addleagues.js on a saved game file.
// DONOR=<save>: a new game started in the career's own season; the nations' clubs and past winners come from it (stage 2).
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveFile } from '../../../web/savedit.js';
import { DATABASE_PARTS, addLeagues, nationsOf } from '../../../web/addleagues.js';

const [from, to, data, ...nations] = process.argv.slice(2);
const file = new SaveFile(new Uint8Array(readFileSync(from)));
const database = Object.fromEntries(DATABASE_PARTS.map((n) => [n, new Uint8Array(readFileSync(`${data}/${n}`))]));
let source = null;
if (process.env.DONOR) {
  const donor = new SaveFile(new Uint8Array(readFileSync(process.env.DONOR))), view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  const index = view(donor.read('index.dat')), ids = Array.from({ length: donor.read('club.dat').length / 581 }, (_, i) => index.getInt32(1947 + 4 * i, true));
  const table = nationsOf(donor), ours = new Set(nations.map((n) => table.get(n).id));
  const sizes = new Map(), rows = view(donor.read('club.dat'));
  for (let o = 0; o < rows.byteLength; o += 581) sizes.set(rows.getInt32(o + 0x57, true), (sizes.get(rows.getInt32(o + 0x57, true)) ?? 0) + 1);
  source = { year: view(donor.read('general.dat')).getInt16(3967, true), sizes };
  // The donor's rows with the clubs in the ids of the database, as addLeagues reads them.
  const clubs = database['club.dat'], at = new Map(), mine = donor.read('club.dat');
  for (let o = 0; o < clubs.length; o += 581) at.set(view(clubs).getInt32(o, true), o);
  ids.forEach((id, i) => { const row = mine.slice(i * 581, i * 581 + 581); if (!ours.has(view(row).getInt32(0x53, true))) return; view(row).setInt32(0, id, true); clubs.set(row, at.get(id)); });
  const history = donor.read('club_comp_history.dat').slice(), h = view(history), used = [];
  for (let o = 0; o < history.length; o += 26) {
    if (h.getInt32(o + 4, true) < 0) continue;
    for (let k = 10; k < 26; k += 4) { const c = h.getInt32(o + k, true); h.setInt32(o + k, c >= 0 ? ids[c] ?? -1 : -1, true); }
    used.push(history.subarray(o, o + 26));
  }
  database['club_comp_history.dat'] = new Uint8Array(Buffer.concat(used));
}
console.log(JSON.stringify(addLeagues(file, nations, database, { source })));
writeFileSync(to, file.toBytes());
