// A browser whose ledger is empty, on an account whose cloud has what the page of 22 December 2026 (old/) kept. It looks at its
// saves first, then merges the cloud. The server of that day keeps d, f and p only. Then three rounds beside that page, which
// writes its own seasons again. seen: [careers, seasons] of the manager after each; places: the finished ones of 2026.
import { openCareer } from '../career.js';
import { createYearLedger } from '../yearbook.js';
import { yearSummary } from '../yearcard.js';
import { careersOfYear } from '../yearledger.js';
import { builtSave } from './career-fake.mjs';
import { memFS } from './memfs.mjs';
import * as old from './old/yearledger-2026-12-22.mjs';

export async function firstVisit(spec, there, { review = false, manager = 'Mike Testa', now = '2026-12-23T12:00:00Z' } = {}) {
  const bytes = await builtSave(spec), fs = memFS();
  fs.writeFile('/user/A.sav', bytes);
  fs.utime('/user/A.sav', Date.parse(now) - 1000, Date.parse(now) - 1000);        // saved just before the look
  let cloud = old.cleanLedger(there), n = 1;
  const fetch = async (url, o = {}) => {
    if (o.method === 'PUT') { cloud = old.cleanLedger(JSON.parse(o.body).ledger); n++; return new Response(JSON.stringify({ etag: `"${n}"` })); }
    return new Response(JSON.stringify({ ledger: cloud, etag: `"${n}"`, account: 'a' }));
  };
  const page = createYearLedger({ FS: fs, dir: '/user', readBlob: async (f, p) => new Blob([f.readFile(p)]), now: () => Date.parse(now), fetch });
  await page.setAccount('a', { cloud: true });
  if (review) await page.fillFrom(await openCareer(new Blob([bytes])));
  // The older page beside it, which writes its own season again.
  let b = structuredClone(there);
  const count = (l) => [2026, 2027].map((y) => yearSummary(careersOfYear(l, y).filter((c) => c.manager === manager))).reduce((x, y) => [x[0] + y.careers, x[1] + y.seasons], [0, 0]), seen = [count(page.ledger)];
  for (let i = 0; i < 3; i++) { b = old.mergeLedgers(old.cleanLedger(cloud), b); cloud = old.cleanLedger(b); await page.setAccount('a', { cloud: true }); seen.push(count(page.ledger)); }
  return { seen, page, bytes, older: old.cleanLedger(b), places: careersOfYear(page.ledger, 2026).filter((c) => c.manager === manager).flatMap((c) => c.seasons.filter((x) => !x.running).map((x) => `${x.year} ${x.pos}`)).sort() };
}
