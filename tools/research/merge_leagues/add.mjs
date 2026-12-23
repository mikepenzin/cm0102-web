// node add.mjs <in.sav> <out.sav> <data folder> <nation>...: web/addleagues.js on a saved game file.
import { readFileSync, writeFileSync } from 'node:fs';
import { SaveFile } from '../../../web/savedit.js';
import { DATABASE_PARTS, addLeagues } from '../../../web/addleagues.js';

const [from, to, data, ...nations] = process.argv.slice(2);
const file = new SaveFile(new Uint8Array(readFileSync(from)));
const database = Object.fromEntries(DATABASE_PARTS.map((n) => [n, new Uint8Array(readFileSync(`${data}/${n}`))]));
console.log(JSON.stringify(addLeagues(file, nations, database)));
writeFileSync(to, file.toBytes());
