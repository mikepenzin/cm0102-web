// How long an Angular screen takes to open, against the budget (docs/superpowers/specs/2026-12-22-angular-foundation-design.md,
// "The budget"), beside today's Settings in the same run. Not in CI: machines differ too much. The author of a screen runs
// it on a machine that does nothing else, and gives both numbers in the handoff.
//
// Chromium at phone size, the processor slowed four times, the stand-in engine; the medians of fresh visits. That is a
// stand-in for a mid-range phone, not one. Times are from the click to the frame that shows the screen; the longest stop is
// the longest the page's thread, which the game and its sound share, was held meanwhile.
//   node web/build-app.mjs --check, then NODE_PATH=$(npm root -g) node web/test/app-measure.mjs [--visits=5] [--slow=4] [--mobile] [--install | --review | --clubs | --scout | --staff | --players | --player | --home | --ownclub | --ownplayer | --save]
//   --install: Install the game (web/app/src/install) in place of the sample screen
//   --review: Season review of a small save, from its row in Saved games
//   --clubs: the tab Clubs of Squad Hub for a Squad Player, with a small save open
//   --staff: the tab Staff, with twelve human managers
//   --players: the list of players, of a league with 2,000 of them (--players=5000): its first rows; the longest stop until all are drawn
//   --player: one player's form, from the list
//   --home: the home of Squad Hub; --ownclub, --ownplayer: Create club and Create player, on a data set
//   --save: a saved game opened from Squad Hub's start, after 2.5 s there: its first rows
//   --scout: the Scout, with the hundred rows it shows at most, of a save of 2,000 players
//   --mobile: over slow mobile data as well (1.6 Mbit/s, 150 ms), for the first opening
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync } from 'node:zlib';
import { appDir, closeSite, front, seen, toGame } from './app-site.mjs';
import { appIn } from '../server.mjs';
import { careerSave } from './career-fake.mjs';
import { fakeSaveGame } from './fakes.mjs';
import { clubData, clubExe } from './ownclub-fake.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (name, otherwise) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? otherwise);
const VISITS = arg('visits', 5), SLOW = arg('slow', 4), MOBILE = process.argv.includes('--mobile');
const LIMITS = { first: 600, again: 200, stop: 400 };
// The screen measured: its button, its dialog, and what is there once it is drawn.
// before: what the player has open when they press it. back: what takes the screen away, for one that is a tab.
const REVIEW = process.argv.includes('--review'), CLUBS = process.argv.includes('--clubs'), SCOUT = process.argv.includes('--scout'), STAFF = process.argv.includes('--staff'), SAVE = process.argv.includes('--save'), PLAYERS = process.argv.some((a) => a.startsWith('--players')), MANY = Number(process.argv.find((a) => a.startsWith('--players='))?.slice(10) ?? 2000), PLAYER = process.argv.includes('--player'), ROW = '#saves-list button[data-review]:not(.dim)';
const HOME = process.argv.includes('--home'), OWNCLUB = process.argv.includes('--ownclub'), OWNPLAYER = process.argv.includes('--ownplayer');
const SCREEN = REVIEW ? { open: ROW, dialog: '#review', ready: '#review rv-seasons li' }
  : CLUBS ? { open: '#editor-tab-clubs', back: '#editor-tab-players', ready: '#clubs-search' }
  : SAVE ? { open: '#editor-home [data-open-save]', back: '#editor-home-button', ready: '#editor-results .ed-row' }
  : PLAYER ? { open: '#editor-results .ed-row', back: '#editor-form .ed-back', ready: '#editor-form .cm-app [data-form-tab]' }
  : PLAYERS ? { open: '#editor-tab-players', back: '#editor-tab-clubs', ready: '#editor-results .ed-row', all: `#editor-results .ed-row:nth-of-type(${MANY})` }
  : HOME ? { open: '#editor-open', dialog: '#editor', ready: '#editor-home #editor-new' }
  : OWNCLUB ? { open: '#editor-tab-ownclub', back: '#editor-tab-players', ready: '#editor-ownclub [data-oc-club]' }
  : OWNPLAYER ? { open: '#editor-tab-ownplayer', back: '#editor-tab-players', ready: '#editor-form #editor-apply' }
  : STAFF ? { open: '#editor-tab-managers', back: '#editor-tab-players', ready: '#managers-results [data-mgr]' }
  : SCOUT ? { open: '#editor-tab-scout', back: '#editor-tab-players', ready: '#scout-results .scout-item:nth-of-type(100)' }
  : process.argv.includes('--install') ? { open: '#help-install .install-go', dialog: '#install', ready: '#install .cm-app #install-steps' }
  : { open: '#sample-open', dialog: '#sample', ready: '#sample .cm-app td[data-raw]' };
const SETTINGS = { open: '#settings-open', dialog: '#account', ready: '#account[open] #settings-tabs' };

// In the page: opens it, waits for the frame that shows it, closes it. { ms, stop }.
const openOnce = ({ open, dialog, back, ready, all }) => new Promise((done) => {
  let stop = 0, last = performance.now();
  const beat = new MessageChannel();                   // a message comes round as soon as the thread is free
  let going = true;
  beat.port1.onmessage = () => { const t = performance.now(); stop = Math.max(stop, t - last); last = t; if (going) beat.port2.postMessage(0); };
  beat.port2.postMessage(0);
  const from = performance.now();
  document.querySelector(open).click();
  const look = () => {
    if (!document.querySelector(ready)) { requestAnimationFrame(look); return; }
    // The next frame's start, and then the thread free again: the frame with the screen has been drawn.
    requestAnimationFrame(() => setTimeout(() => {
      const ms = performance.now() - from;
      const last = () => { if (all && !document.querySelector(all)) { setTimeout(last, 50); return; } setTimeout(end, 50); };
      const end = () => { going = false; if (back) document.querySelector(back).click(); else document.querySelector(dialog).close(); setTimeout(() => done({ ms, stop }), 300); };
      last();
    }));
  };
  look();
});

const before = async (p) => {
  if ((CLUBS || SCOUT || STAFF || PLAYERS || PLAYER) && !await p.isVisible('#editor[open]')) {
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.click('#editor-home [data-open-save]');
    await p.waitForSelector('#editor-results [data-row]');
    if (PLAYERS) { await p.selectOption('#editor-league', { index: 1 }); await p.waitForSelector(SCREEN.all); await p.click(SCREEN.back); }
    await p.waitForTimeout(500);
  }
  if ((OWNCLUB || OWNPLAYER) && !await p.isVisible('#editor[open]')) {
    await p.evaluate((files) => { const { FS } = window.Module; for (const d of ['/user/Databases', '/user/Databases/Mine']) try { FS.mkdir(d); } catch { /* it is there */ } for (const [f, b] of files) FS.writeFile(f, new Uint8Array(b)); },
      [['/game/cm0102.exe', [...new Uint8Array(clubExe())]], ...Object.entries(clubData()).map(([f, b]) => [`/user/Databases/Mine/${f}`, [...b]])]);
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.click('#editor-home [data-open-set]');
    await p.waitForSelector('#editor-results [data-row]');
    await p.waitForTimeout(500);
  }
  if (!REVIEW) return;
  if (!await p.isVisible('#saves[open]')) await p.evaluate(() => document.getElementById('saves-open').click());
  await p.waitForSelector(ROW);
  await p.waitForTimeout(500);
};
const career = REVIEW ? [...await careerSave()] : CLUBS ? [...await fakeSaveGame(undefined, { finance: { balance: 1, wageBill: 1, topWage: 1 } })]
  : STAFF ? [...await fakeSaveGame(undefined, { managers: Array.from({ length: 12 }, (_, i) => ({ first: `Klaus${i}`, second: 'Kastelmann' })) })]
  : PLAYER ? [...await fakeSaveGame(undefined, { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }] })]
  : SCOUT || PLAYERS || SAVE ? [...await fakeSaveGame(Array.from({ length: PLAYERS ? MANY : 2000 }, (_, i) => ({ first: `Player${i}`, second: 'Scoutson', ca: 1 + (i % 200), pa: 200 - (i % 150), gk: 1, born: [1970 + (i % 15), 1, 1], club: 0, fill: 1 + (i % 20) })),
    { managers: [{ first: 'Klaus', second: 'Kastelmann' }] })] : null;
const MEMBER = { auth: true, early: { hidden: [], legend: false, features: {} }, user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'squad', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } };
const packed = new Map(appIn(appDir).files.map((f) => [`/app/${f}`, brotliCompressSync(readFileSync(join(appDir, f)))]));     // quality 11, as the site's
const browser = await chromium.launch();
async function visit({ mobile = false } = {}) {
  const at = await front(), { BASE } = at;
  at.packed = packed;
  const ctx = await browser.newContext({ viewport: { width: 412, height: 839 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    // The service worker fetches the screens' files outside the page, where the slow connection below would not reach them.
    serviceWorkers: mobile ? 'block' : 'allow' });
  await ctx.addInitScript(seen);
  if (CLUBS || SCOUT || STAFF || PLAYERS || PLAYER || HOME || OWNCLUB || OWNPLAYER) await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(MEMBER) }));
  const p = await ctx.newPage();
  await p.goto(BASE);
  await toGame(p);
  if (career) await p.evaluate((b) => window.Module.FS.writeFile('/user/Career 2002-05-30.sav', new Uint8Array(b)), career);
  await p.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  if (mobile) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 });
  }
  const settings = await p.evaluate(openOnce, SETTINGS);
  await before(p);
  const first = await p.evaluate(openOnce, SCREEN);
  await before(p);
  const again = await p.evaluate(openOnce, SCREEN);
  const kB = at.asked.reduce((n, [f]) => n + packed.get(f).length, 0) / 1000;
  await ctx.close();
  return { settings, first, again, kB };
}
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const line = (what, xs, limit) => {
  const m = median(xs), good = limit === undefined || m <= limit;
  console.log(`${limit === undefined ? '    ' : good ? 'ok  ' : 'FAIL'} ${what}: ${Math.round(m)} ms (${Math.round(Math.min(...xs))} to ${Math.round(Math.max(...xs))})${limit === undefined ? '' : `, limit ${limit}`}`);
  return good;
};
let ok = true;
try {
  const runs = [];
  for (let i = 0; i < VISITS; i++) runs.push(await visit());
  console.log(`${VISITS} visits, the processor slowed ${SLOW} times`);
  line('today\'s Settings, first opening', runs.map((r) => r.settings.ms));
  ok = line('the Angular screen, first opening', runs.map((r) => r.first.ms), LIMITS.first) && ok;
  ok = line('opening it again', runs.map((r) => r.again.ms), LIMITS.again) && ok;
  ok = line('the longest stop of the page at the first opening', runs.map((r) => r.first.stop), LIMITS.stop) && ok;
  if (MOBILE) {
    const slow = [];
    let kB = 0;
    for (let i = 0; i < Math.min(VISITS, 3); i++) { const v = await visit({ mobile: true }); slow.push(v.first.ms); kB = v.kB; }
    line(`the first opening on slow mobile data, ${Math.round(kB)} kB`, slow);
  }
} finally {
  await browser.close();
  await closeSite();
}
console.log(ok ? 'app measure: within the budget' : 'app measure: OVER the budget');
process.exit(ok ? 0 : 1);
