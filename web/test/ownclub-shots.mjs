// Screenshots of Create club on the game's own data, for the owner (not a check). From ownclub-check.mjs: the same
// page and steps, with the game folder given (cm0102.exe and Data).
// NODE_PATH=$(npm root -g) node web/test/ownclub-shots.mjs <game folder> <out folder>
// (was: The browser check of Create club (ownclub.js; features.js 'own-club'): a data set in Squad Hub, the Create club tab,
// a club picked (a key club refused), a style, the details, the squad made, one player and the whole squad made again,
// a made player in the player editor, Save, and the data set read again; early access (a Club Legend, a member before
// the day, signed out, open). The game's data: the small data set of fakes.mjs with a league of 40 players and names of
// Italy; cm0102.exe: fakeExe, with Juventus a key club.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/ownclub-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { DATA_SET_FILES } from '../dataset.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const GAME = resolve(process.argv[2]), SHOTS = resolve(process.argv[3]);

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-ownclub-check-'));
const game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const exe = readFileSync(join(GAME, 'cm0102.exe'));
writeFileSync(join(game, 'cm0102.exe'), exe);
const sha = (b) => createHash('sha256').update(b).digest('hex');
let manifest = `${sha(exe)}\t${exe.length}\tcm0102.exe\n`;
for (const name of DATA_SET_FILES) {
  const bytes = readFileSync(join(GAME, 'Data', name));
  writeFileSync(join(game, 'Data', name), bytes);
  manifest += `${sha(bytes)}\t${bytes.length}\tData/${name}\n`;
}
writeFileSync(join(tmp, 'manifest.tsv'), manifest);
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir: new URL('../app/dist-check', import.meta.url).pathname });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;


const day = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
const me = { auth: true, user: { email: 'legend@example.com', cloud: false }, offer: { price: '$5 a month', free: false }, maxSaves: 30, early: { hidden: [], legend: true, features: { 'own-club': day } } };
const browser = await chromium.launch();
try {
  for (const [label, viewport, touch] of [['desktop', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const p = await ctx.newPage();
    p.on('dialog', (d) => d.accept());
    await p.goto(BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 60000 });
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fake, null, { timeout: 120000 });
    await p.click('#editor-open');
    await p.fill('#editor-new-name', 'My club');
    await p.click('#editor-new');
    await p.waitForSelector('#editor .ed-row', { timeout: 120000 });
    const shot = (n) => p.screenshot({ path: join(SHOTS, `${n}-${label}.png`) });
    mkdirSync(SHOTS, { recursive: true });
    await p.click('#editor-tab-ownclub');
    await p.waitForSelector('#editor-ownclub [data-oc-club]', { timeout: 60000 });
    await p.selectOption('#oc-league', { label: 'English Third Division' });
    await p.locator('#editor-ownclub [data-oc-club]:has-text("Swansea City")').scrollIntoViewIfNeeded();
    if (touch) await shot('1-club-list');
    await p.click('#editor-ownclub [data-oc-club]:has-text("Exeter City")');
    await p.waitForSelector('#editor-form h4:has-text("Exeter City")');
    await shot('1-club');
    await p.click('#oc-next');
    await p.waitForSelector('[name="oc-style"]');
    await shot('2-style');
    await p.click('#oc-next');
    await p.waitForSelector('[data-cf="name"]');
    await p.fill('[data-cf="name"]', 'Harbour Rovers');
    await p.fill('[data-cf="stadium"]', 'The Quay');
    await shot('3-details');
    await p.click('#oc-make');
    await p.waitForSelector('.oc-squad-row', { timeout: 60000 });
    await shot('4-squad');
    await p.click('.oc-squad-row:nth-child(4) .ed-row');
    await p.waitForSelector('#editor-form [data-cf="ca"]');
    await shot('5-player');
    await ctx.close();
  }
} finally { await browser.close(); server.close(); }
console.log('shots in', SHOTS);
