// node same_page.mjs <plain.sav> <raised.sav> <donor.sav> <data folder> <python.sav> <nation>...: the page's merge (web/leaguesmerge.js) on the files of
// engine_runs.py (plain.sav.map beside plain.sav), against the save that add_clubs.py, add_people.py and add.mjs made of them. Exit code 1 when a part differs.
import { readFileSync } from 'node:fs';
import { DATABASE_PARTS } from '../../../web/addleagues.js';
import { mergeLeagues } from '../../../web/leaguesmerge.js';
import { Parts } from '../../../web/leaguesparts.js';

const [plain, raised, donor, data, python, ...names] = process.argv.slice(2), read = (f) => new Uint8Array(readFileSync(f)), t0 = Date.now();
const { bytes, ...done } = mergeLeagues({ plain: read(plain), map: read(`${plain}.map`), raised: read(raised), donor: read(donor) }, names,
  Object.fromEntries(DATABASE_PARTS.map((n) => [n, read(`${data}/${n}`)])), { measuring: true });
const seconds = (Date.now() - t0) / 1000, want = read(python);
if (Buffer.compare(Buffer.from(bytes), Buffer.from(want))) {
  const a = new Parts(bytes), b = new Parts(want);
  for (const n of new Set([...a.names, ...b.names])) {
    const x = a.has(n) ? a.get(n) : null, y = b.has(n) ? b.get(n) : null;
    if (!x || !y) console.log(`  ${n}: only in ${x ? 'the page' : 'the Python'}`);
    else { let i = 0; while (i < x.length && x[i] === y[i]) i++; if (i < x.length || x.length !== y.length) console.log(`  ${n}: from byte ${i}; ${x.length} and ${y.length} bytes`); }
  }
  console.log('NOT the same save'); process.exitCode = 1;
} else console.log(`the same save, ${bytes.length} bytes in ${seconds} s`, JSON.stringify(done));
