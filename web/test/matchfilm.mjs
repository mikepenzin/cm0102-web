// A short film of the 2D match at Commentary Speed Fastest, before and after: on the left the whole match played out, hurried, as it was; on the right only the main
// moments (matchplay.js brief). One and the same match: the engine's own script presses, so two runs of a seed are equal. From the kick-off, 26 seconds: the first half and the start of the second.
//
//   NODE_PATH=$(npm root -g) node web/test/matchfilm.mjs <build-web folder> <game folder> <eve-shield.sav> <film.mp4> [--seed n] [--seconds n]
//
// The save: tests/fixtures/cup_eves.py ... shield. It needs ffmpeg and about five minutes, with nothing else running: a busy machine makes both halves jerk.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

//   ... <film.mp4> --speed n --now <an older checkout, with its web/node_modules> [--seconds n]
//      The same match at Commentary Speed n from above (5 Medium, 7 Very Slow) three times, one after the other, each a film of its own: <film>-now.mp4 from the older checkout's page,
//      <film>-glide.mp4 with no line that waits for the pitch (as online), <film>-new.mp4. The engine is the one of <build-web folder> in all three.
const args = process.argv.slice(2), value = (n, other) => (args.includes(n) ? args[args.indexOf(n) + 1] : other), [build, game, save, film] = args.slice(0, 4).map((a) => resolve(a));
const seed = value('--seed', '2'), seconds = Number(value('--seconds', 26)), dir = mkdtempSync(join(tmpdir(), 'matchfilm-'));
const many = Array.from({ length: 13 }, () => ['wait continue 1500', '200 press space']).flat();
const speed = Number(value('--speed', 1)), now = value('--now');
// From the load to the Charity Shield: the news, the squad with a player of each position, the questions before the match, the Commentary Speed, the kick-off.
const STEPS = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '1000 click 443 322', 'wait screen:0x58f7c0', '1000 click 712 342', '2000 click 1128 764', 'wait loaded 600000', '2000 press space', ...many,
  'wait screen:0x7260f0', '1000 click 1128 764', 'wait screen:0x454900', '1500 click 947 180', '3000 click 928 205', 'wait continue', '1500 press space', 'wait screen:0x475520', '1000 click 946 206', '1500 click 1126 762', 'wait screen:0x591b70', '1000 click 1128 764',
  'wait screen:0x7260f0', '1000 click 1128 764', 'wait match', 'wait label:Kick Off', '1000 click 72 338', 'wait popup', `1000 click 201 ${303 + 20 * speed}`, 'wait label:Kick Off', '1000 click 72 160', 'wait label:Re-start 600000', '1500 click 72 160', '900000 quit'];
try {
  writeFileSync(join(dir, 'steps'), STEPS.join('; '));
  const here = dirname(fileURLToPath(import.meta.url));
  const half = (name, ...more) => made(here, name, ...more), made = (from, name, ...more) => {
    const out = join(dir, `${name}.webm`);
    spawnSync(process.execPath, [join(from, 'matchcup-check.mjs'), build, game, save, '--seed', seed, '--steps', join(dir, 'steps'), '--film', out, '--seconds', String(seconds + 2), '--label', name, ...more], { stdio: 'inherit' });
    return { out, ...JSON.parse(readFileSync(`${out}.json`)) };
  };
  if (now) {
    const films = [['now', made(join(resolve(now), 'web', 'test'), 'Now')], ['glide', half('Glide', '--no-hold')], ['new', half('New')]], first = films[0][1].lines.map(([text]) => text), count = Math.min(12, ...films.map(([, f]) => f.lines.length));
    const same = count > 7 && films.every(([, f]) => f.lines.slice(0, count).every(([text], i) => text === first[i]));
    console.log(`${same ? 'ok  ' : 'FAIL'} the same match three times: the first ${count} lines; lines in ${seconds} s: ${films.map(([name, f]) => `${name} ${f.lines.filter(([, at]) => at - f.lines[0][1] < seconds).length}`).join(', ')}`);
    let bad = !same;
    for (const [name, f] of films) { const out = film.replace(/(\.mp4)?$/, `-${name}.mp4`), done = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.max(0, f.lines[0][1] - 1)), '-t', String(seconds), '-i', f.out, '-vf', 'crop=1096:756:165:0', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: 'inherit' }); console.log(done.status === 0 ? out : `FAIL ffmpeg ${name}`); bad ||= done.status !== 0; }
    process.exitCode = bad ? 1 : 0;
  } else {
  const a = half('Before', '--whole'), b = half('After');
  const same = a.lines.length > 20 && a.lines.slice(0, 20).every(([text], i) => text === b.lines[i][0]);
  console.log(`${same ? 'ok  ' : 'FAIL'} the same match twice: ${a.lines.length} and ${b.lines.length} lines; seconds after the kick-off: goals told ${b.goals.map((g) => (g - b.lines[0][1]).toFixed(1))}, drawn before ${a.drawn.map((g) => (g - a.lines[0][1]).toFixed(1))}, after ${b.drawn.map((g) => (g - b.lines[0][1]).toFixed(1))}`);
  const cut = (f, i) => `[${i}:v]trim=start=${(f.lines[0][1] - 1).toFixed(3)}:duration=${seconds},setpts=PTS-STARTPTS,fps=25,crop=1096:712:165:0,scale=960:-2[v${i}]`;
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', a.out, '-i', b.out, '-filter_complex', `${cut(a, 0)};${cut(b, 1)};[v0][v1]hstack=inputs=2[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', film], { stdio: 'inherit' });
  console.log(r.status === 0 ? film : 'FAIL ffmpeg');
  process.exitCode = r.status === 0 && same ? 0 : 1;
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
