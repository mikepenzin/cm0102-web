// How many certain crashes (in both groups together) an experiment with two equal groups of players needs before it
// can show that a change removed a share of them. Section 9 of docs/research/2026-12-26-stop-experiments.md.
//
// Exact, with no approximation: given n crashes in all, the number that fall in the changed group is binomial, with
// one half when the change does nothing and (1 - gone) / (2 - gone) when it removes the share "gone". The test says
// "it helped" when so few fall in the changed group that chance alone gives that in at most 5% of experiments. The
// size is the first n at which a real effect is found in 80% of experiments. "One direction" asks only "did it
// help?"; "both directions" also guards against "it made things worse" (2.5% on each side), as a careful test would.
//
//   node events_needed.mjs            (plain Node, no browser; under a second)
const lf = [0];
for (let i = 1; i <= 2000; i++) lf[i] = lf[i - 1] + Math.log(i);
const pmf = (n, k, p) => Math.exp(lf[n] - lf[k] - lf[n - k] + k * Math.log(p) + (n - k) * Math.log(1 - p));
const cdf = (n, c, p) => { let s = 0; for (let k = 0; k <= c; k++) s += pmf(n, k, p); return s; };

function found(n, q, alpha) {           // the share of experiments of n crashes that find a real effect
  let c = -1;
  while (cdf(n, c + 1, 0.5) <= alpha) c++;
  return c < 0 ? 0 : cdf(n, c, q);
}
function need(gone, alpha) {
  const q = (1 - gone) / (2 - gone);
  for (let n = 1; n <= 2000; n++) if (found(n, q, alpha) >= 0.8) return n;
  return null;
}

const rows = [['nine in ten gone', 0.9], ['three in four', 0.75], ['half', 0.5], ['three in ten', 0.3], ['one in five', 0.2]];
console.log('what the change removes | crashes needed, one direction | both directions');
for (const [name, gone] of rows) console.log(`${name} | ${need(gone, 0.05)} | ${need(gone, 0.025)}`);
