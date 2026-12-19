// Makes the recording save of the how-to videos (make-videos.mjs, CM_VIDEO_SAVE): a new game on the real site, Italy,
// Juventus, a manager called Sam Demo, saved on its first day (29 July 2001), downloaded as a .sav. A made-up manager and
// a new game, never a player's save. The save stays out of the repo (it holds the original game's data).
//   NODE_USE_ENV_PROXY=1 NODE_PATH=$(npm root -g) node web/test/make-video-save.mjs <folder> [site]
//   → <folder>/Juventus-2001-07-29.sav (about 19 MB); then CM_VIDEO_SAVE=<that file> for make-videos.mjs.
// The game's own screens are pressed at places of its 1280x800 picture, as the page's canvas shows them.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = resolve(process.argv[2] ?? '.');
const SITE = (process.argv[3] || 'https://cm0102.app').replace(/\/+$/, '') + '/';
mkdirSync(OUT, { recursive: true });

// Places in the game's picture (1280x800). Each was read off the game's own screen on the live site.
const AT = { ok: [1060, 698] };   // Game Settings: Ok (the first start)
// The canvas is 1168x730 at (56,44) in a 1280x800 window: a page place → the game's picture.
const fromPage = (x, y) => [Math.round((x - 56) * 1280 / 1168), Math.round((y - 44) * 800 / 730)];
const P = {
  startNew: fromPage(461, 267),
  italyOff: fromPage(632, 432),   // Select League(s): England's SELECTED (on by default) off
  italyOn: fromPage(632, 594),    // Italy's SELECTED on
  next: fromPage(1084, 741),
  second: fromPage(800, 420),     // Enter Name: the Second Name line
  italian: fromPage(255, 513),    // Select Nationality: Italian
  juventus: fromPage(265, 593),   // Select Team: Juventus
  takeControl: fromPage(1110, 61),
  yes: fromPage(1084, 741),
  finish: fromPage(1084, 741),
  gameOptions: fromPage(122, 463),
  saveGame: fromPage(230, 447),
  saveOk: fromPage(1084, 741),
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', acceptDownloads: true });
await ctx.addInitScript(() => { try { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); } catch { /* none */ } });
const p = await ctx.newPage();
p.on('dialog', (d) => d.accept());
const pause = (ms) => p.waitForTimeout(ms);
const at = async (x, y) => { const b = await p.locator('#canvas').boundingBox(); return [b.x + x * b.width / 1280, b.y + y * b.height / 800]; };
const click = async ([x, y], wait = 1800) => {
  const [px, py] = await at(x, y);
  await p.mouse.move(px, py, { steps: 3 }); await pause(100); await p.mouse.down(); await pause(150); await p.mouse.up(); await pause(wait);
};
const type = async (text) => {
  await p.evaluate(() => document.activeElement?.blur());
  for (const ch of text) { await p.keyboard.down(ch); await pause(70); await p.keyboard.up(ch); await pause(70); }
  await pause(500);
};

await p.goto(SITE);
await p.getByText('Got it', { exact: true }).click({ timeout: 1500 }).catch(() => {});
await p.waitForSelector('#go');
await p.click('#consent-no', { timeout: 8000 }).catch(() => {});
await p.click('#go');
await pause(3000);
await p.waitForFunction(() => !/Loading the game files/.test(document.getElementById('overlay')?.innerText ?? ''), null, { timeout: 900000 });
await pause(20000);
// Game Settings: Ok. The main menu has Extras where Ok is, so Ok is pressed only while Game Settings is up (the menu's
// photo makes a much larger PNG than the dialog's flat colours; as startOnline in make-videos.mjs).
for (let i = 0; i < 15; i++) {
  const png = await p.screenshot({ clip: { x: 300, y: 120, width: 800, height: 520 } });
  if (png.length > 200000) break;
  await click(AT.ok, 4000);
}
await p.click('#consent-no', { timeout: 1500 }).catch(() => {});
await p.getByRole('button', { name: 'OK', exact: true }).click({ timeout: 1500 }).catch(() => {});   // the monthly draw's card
await click(P.startNew, 3000);
await click(P.italyOff, 800); await click(P.italyOn, 800);  // Select League(s): Italy only
await click(P.next, 70000);                                // the leagues are loaded (about a minute)
await type('Sam'); await click(P.second, 800); await type('Demo');
await click(P.next, 3000);                                 // Select Nationality
await click(P.italian, 800); await click(P.next, 3000);
await click(P.juventus, 800); await click(P.next, 3000);   // Select Team: Juventus
await click(P.takeControl, 4000);
await click(P.yes, 15000);                                 // Take control of Juventus? Yes
await click(P.finish, 30000);                              // Manager Status: Finish → the first news, 29.7.01
await p.screenshot({ path: join(OUT, 'step-finish.png') });   // for a failure: where the game was
await click(P.gameOptions, 2500);
await click(P.saveGame, 2500);
await p.screenshot({ path: join(OUT, 'step-save.png') });
await click(P.saveOk, 4000);                               // the default name "Juventus 2001-07-29"

// The save from Saved games: its Download button (the blob the page makes).
await p.click('#saves-open');
await p.waitForSelector('#saves-list tr:has-text("Juventus 2001-07-29.sav")', { timeout: 60000 });
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#saves-list button[data-kind="save"]')]);
const file = join(OUT, 'Juventus-2001-07-29.sav');
await dl.saveAs(file);
console.log(`made ${file}`);
await browser.close();
