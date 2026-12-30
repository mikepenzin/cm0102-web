// The options any_squad_status and facilities_number with the real engine in the page, from start.sav: the Contract tab of a
// computer club's player has the row Squad Status, and a club's General Info its training facilities out of 20 after the
// words; with the options off neither is there, and the rest of both screens is the same picture. Both runs have the 4th
// column of attributes and stars on. The options are kept in the account, as a returning player's (gameoptions.js).
//
//   FIXTURES_DIR=<folder with start.sav> NODE_PATH=$(npm root -g) node web/test/squad-facilities-check.mjs <build-web folder>
//        <game folder> [picture folder]
//
// Needs what screen-options-check.mjs needs. The native twin, with every status, is tests/smoke/squad_facilities_run.py.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const require = createRequire(`${process.env.NODE_PATH ?? ''}/`);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const build = resolve(process.argv[2] ?? ''), game = resolve(process.argv[3] ?? ''), shots = process.argv[4] ? resolve(process.argv[4]) : null;
if (shots) mkdirSync(shots, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const file = join(process.env.FIXTURES_DIR ?? join(process.env.HOME, 'fixtures'), 'start.sav'), save = readFileSync(file).toString('base64');
const picked = JSON.parse(execFileSync('node', [join(HERE, '..', '..', 'tests', 'smoke', 'squad_facilities_save.mjs'), file], { encoding: 'utf8' }));
const player = picked.players.status5, club = picked.clubs.top;

const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(HERE, '..', '..', 'tools', 'clean_files', 'manifest.tsv') });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;
const me = { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'legend@example.com', cloud: false, level: 'legend' }, early: { hidden: [], legend: true, features: {} },
  offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30 };

// The runtime's test script (user32.c), widescreen positions, as in screen-options-check.mjs: Find, Player, his Contract tab;
// then Find, Club, its last tab.
const STEPS = ['wait screen:0x823950 600000', '8200 click 835 362', '8500 click 1059 698', 'wait setup', '1000 click 443 322', '4000 click 712 342', '5000 click 1128 764', 'wait first-news 600000',
  '1000 click 72 400', '2500 click 180 444', `6000 type ${player.name}`, '8000 press return', '11500 click 288 277', '14500 click 712 129', '17500 dump /user/player.bmp',
  '19000 click 72 400', '20500 click 175 403', `24000 type ${club.name}`, '26000 press return', '29500 click 288 277', '32500 click 1152 129', '36000 dump /user/club.bmp'];
const SHOW = { any_squad_status: 'on', facilities_number: 'on' }, BOTH = { hidden_attributes: 'on', attribute_display: 'stars' };

const browser = await chromium.launch();
async function run(name, options) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 2 });
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...me, user: { ...me.user, options } }) }));
  await ctx.addInitScript((s) => {
    localStorage.setItem('cm0102-tour-seen', '1');
    localStorage.setItem('cm0102-news-seen', '9999-12-31');
    localStorage.setItem('cm0102-stats', 'no');
    let mod;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => mod, set: (m) => {
      mod = m;
      if (m && Array.isArray(m.preRun)) m.preRun.push(() => { Object.assign(m.ENV, { RECOMP_SCRIPT: s, RECOMP_NO_BOX: '1', RECOMP_FIXED_CLOCK: '1' }); });
    } });
  }, STEPS.join('; '));
  const p = await ctx.newPage(), errors = [], pictures = {};
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  await p.waitForSelector('#go, #canvas[data-engine="1"]', { timeout: 600000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => /recomp: rules table/.test(document.getElementById('log')?.textContent ?? ''), null, { timeout: 600000 });
  await p.evaluate((b64) => window.Module.FS.writeFile('/user/start.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), save);
  for (const what of ['player', 'club']) {
    const there = await p.waitForFunction((f) => window.Module.FS.analyzePath(f).exists, `/user/${what}.bmp`, { timeout: 300000, polling: 200 }).then(() => true, () => false);
    check(`${name}: the picture of the ${what} came`, there);
    if (shots) await p.locator('#canvas').screenshot({ path: join(shots, `${name}-${what}.png`) });
    if (!there) break;
    await p.waitForTimeout(300);
    pictures[what] = Buffer.from(await p.evaluate((f) => { const d = window.Module.FS.readFile(f); let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(s); }, `/user/${what}.bmp`), 'base64');
  }
  const log = await p.evaluate(() => document.getElementById('log')?.textContent ?? '');
  if (shots) writeFileSync(join(shots, `${name}.log`), log);
  check(`${name}: no page errors`, errors.length === 0, errors.join('; '));
  await ctx.close();
  return { pictures, log };
}

// The rows of the picture (from the top) in which two pictures of one screen differ: [first, last], or null.
function rows(a, b) {
  const at = a.readUInt32LE(10), hh = a.readInt32LE(22), h = Math.abs(hh), stride = (a.length - at) / h, out = [];
  for (let y = 0; y < h; y++) { const i = at + (hh > 0 ? h - 1 - y : y) * stride; if (a.compare(b, i, i + stride, i, i + stride)) out.push(y); }
  return out.length ? [out[0], out.at(-1)] : null;
}

try {
  const [off, on] = await Promise.all([run('off', BOTH), run('on', { ...BOTH, ...SHOW })]);
  const status = /recomp: squad status (\d)/, level = /recomp: training facilities (\d+): .* \(\1\/20\)/;
  check('off: neither shows', !status.test(off.log) && !level.test(off.log));
  check('on: the row Squad Status says what the save has', on.log.match(status)?.[1] === String(player.status), on.log.match(status)?.[0]);
  check('on: the club has its number', on.log.match(level)?.[1] === String(club.level), on.log.match(level)?.[0]);
  if (on.pictures.club && off.pictures.club) {
    const p = rows(off.pictures.player, on.pictures.player), c = rows(off.pictures.club, on.pictures.club);
    check('the player: only the rows of the contract change', p && p[0] > 280 && p[1] < 400, JSON.stringify(p));
    check('the club: only the row of the training ground changes', c && c[0] > 400 && c[1] < 430, JSON.stringify(c));
  }
} finally {
  await browser.close();
  server.close();
}
console.log(ok ? 'squad status and facilities check: all ok' : 'squad status and facilities check: FAILED');
process.exit(ok ? 0 : 1);
