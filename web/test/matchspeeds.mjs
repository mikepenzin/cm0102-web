// The 2D match at every entry of the game's Commentary Speed menu, desktop and phone: a whole match each (matchcup-check.mjs), a row of a table each.
//
//   NODE_PATH=$(npm root -g) node web/test/matchspeeds.mjs <build-web folder> <game folder> <save> [--only desktop|phone] [--speeds 1,2,3] [--seed n] [options of matchcup-check.mjs: --brief, --slow 4 ...]
//
// Two to ten minutes a match, one after the other, with nothing else running: a busy machine makes the frame rate and the delay worthless.
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), take = (n, other) => { const i = args.indexOf(n); return i < 0 ? other : args.splice(i, 2)[1]; }, only = take('--only'), seed = Number(take('--seed', 1));
const NAMES = ['Fastest', 'Faster', 'Very Fast', 'Fast', 'Medium', 'Slow', 'Very Slow'], speeds = take('--speeds', '1,2,3,4,5,6,7').split(',').map(Number), files = args.splice(0, 3).map((a) => resolve(a));
console.log('| Speed | On | Lines told / shown | Goals / drawn / too early | Goal after its line, s: median, worst | Any line drawn after it, s: median, 90 %, worst | Lines drawn / jumped; cuts to another moment | Main moments | Played, % of the time | Jumps of a man | Frames a second: median; slowest 5 % | To the end |');
console.log(`|${' --- |'.repeat(12)}`);
let bad = 0;
for (const on of ['desktop', 'phone'].filter((o) => !only || o === only)) for (const n of speeds) {
  let r, tries = 0;
  do {
    const p = spawnSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'matchcup-check.mjs'), ...files, '--speed', String(n), '--seed', String(seed + n * 10 + tries), ...(on === 'phone' ? ['--phone'] : []), ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
    r = { code: p.status, out: p.stdout, ...JSON.parse(/^= (.*)$/m.exec(p.stdout)?.[1] ?? 'null') };
  } while (!r.lines && ++tries < 2);          // no match: say so below
  const f = (ms) => (ms ? Math.round(1000 / ms) : '?'), s = (a) => (a ? a.map((x) => x ?? '-').join(', ') : '-');
  if (r.code) { bad++; for (const l of r.out.split('\n').filter((x) => x.startsWith('FAIL'))) console.error(`${NAMES[n - 1]}, ${on}: ${l.slice(0, 400)}`); }
  console.log(`| ${NAMES[n - 1]} | ${on} | ${r.lines} / ${r.told} | ${r.goals} / ${r.goalsDrawn} / ${r.early} | ${s(r.goalDelay)} | ${s(r.delay)} | ${r.drawn} / ${r.skipped}; ${r.cuts} | ${r.moments || '-'} | ${Math.round((r.played ?? 0) * 100)} | ${r.jumps} | ${f(r.ms?.[0])}; ${f(r.ms?.[1])} | ${/^ok {3}the match came to its end/m.test(r.out) ? 'yes' : 'NO'}${r.code ? ', FAILED' : ''} |`);
}
process.exitCode = bad ? 1 : 0;
