// node check_page.mjs <plain.sav> <merged.sav> <done.sav> <donor.sav> <nation id>...: the page's checks (web/leagueschecks.js) on the files of a run, with
// plain.sav.map and done.sav.map beside them. SPOIL=<part>:<offset>:<value>[:done]: one byte of the merged save (or of done) changed first, to see a check say so.
import { readFileSync } from 'node:fs';
import { faultsOf } from '../../../web/leagueschecks.js';
import { Parts } from '../../../web/leaguesparts.js';

const [plain, merged, done, donor, ...ids] = process.argv.slice(2), read = (f) => new Uint8Array(readFileSync(f)), t0 = Date.now();
const files = { plain: read(plain), map: read(`${plain}.map`), merged: read(merged), done: read(done), doneMap: read(`${done}.map`), donor: read(donor) };
if (process.env.SPOIL) {
  const [part, at, value, which = 'merged'] = process.env.SPOIL.split(':'), s = new Parts(files[which]), b = s.copy(part);
  b[at] = Number(value); s.put(part, b); files[which] = s.toBytes();
}
const faults = faultsOf(files, ids.map(Number));
console.log(`${(Date.now() - t0) / 1000} s; faults`, faults.length || 'none');
for (const f of faults.slice(0, 12)) console.log('  ', f.slice(0, 250));
process.exitCode = Number(faults.length > 0);
