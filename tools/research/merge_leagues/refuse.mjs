// node refuse.mjs <career.sav> <nation>...: the reasons that the career alone gives against these nations (web/addleagues.js,
// careerAgainst), before any run of the engine. Exit code 1 with the reason. MEASURING=1: without the table of measured months.
import { readFileSync } from 'node:fs';
import { SaveFile } from '../../../web/savedit.js';
import { careerAgainst } from '../../../web/addleagues.js';

const [path, ...nations] = process.argv.slice(2), no = careerAgainst(new SaveFile(new Uint8Array(readFileSync(path))), nations, { measuring: !!process.env.MEASURING });
if (no) { console.log(no.message); process.exitCode = 1; }
