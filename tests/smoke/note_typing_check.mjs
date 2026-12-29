// Manager's notes typed on a phone (F210; docs/research/2026-12-30-manager-notes.md): the real engine in Chromium as an
// iPhone held sideways. Three players of start.sav get a note with the page's keyboard: typed a letter at a time, the
// same with accents, and handed over in one go (dictation, a paste), each with one tap on Confirm. The game is saved on its own
// Save Game screen and the notes are read from the save. The third fails while F210 is open: the tap on Confirm overtakes
// the letters that still wait in the engine's queue (web_feed, src/recomp_rt/win/user32.c), and the note is cut.
//
//   NODE_PATH=$(npm root -g) node tests/smoke/note_typing_check.mjs <game folder> <build-web> [--shots <folder>] [--asyncify]
//
// FIXTURES_DIR (default ~/fixtures) holds start.sav (tests/fixtures/fixtures.py make). About two minutes; --asyncify four.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp } from '../../web/server.mjs';
import { SaveFile } from '../../web/savedit.js';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2);
const shots = args.includes('--shots') ? resolve(args[args.indexOf('--shots') + 1]) : null;
const asyncify = args.includes('--asyncify');
const [gameDir, buildDir] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--shots');
if (!gameDir || !buildDir) { console.error('usage: note_typing_check.mjs <game folder> <build-web> [--shots <folder>] [--asyncify]'); process.exit(2); }
if (shots) mkdirSync(shots, { recursive: true });
process.env.CM_WEB_SKIP_VERIFY = '1';                  // the clean files: their sizes are checked, not their hashes

// The row of the squad list (1280x800), what is typed, how.
const NOTES = [
  { y: 396, text: 'Regen of Overmars', how: 'a letter at a time' },
  { y: 420, text: 'Regen of Cañizares, Müller é', how: 'a letter at a time' },
  { y: 468, text: 'Regen of Marc Overmars, bought from Ajax in 2004', how: 'in one go' },
];

// notes.dat (Notes::save 0x794f00): 16 managers, two lists each; a count, then its records (0x114 bytes for a player's
// note: the staff id at 0, the text at 4; 0x10c for the second list).
function readNotes(bytes) {
  const b = new SaveFile(bytes).read('notes.dat'), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  for (let list = 0, o = 0; list < 32; list++) {
    const n = dv.getInt32(o, true);
    o += 4;
    for (let i = 0; i < n; i++, o += list % 2 ? 0x10c : 0x114) {
      if (list % 2 === 0) out.push(Buffer.from(b.subarray(o + 4, b.indexOf(0, o + 4))).toString('latin1'));
    }
  }
  return out;
}

const site = createApp({ gameDir: resolve(gameDir), buildDir: resolve(buildDir), asyncifyDir: asyncify ? `${resolve(buildDir)}-asyncify` : null, log: () => {} });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--enable-features=WebAssemblyJSPromiseIntegration'] });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const slow = asyncify ? 2.5 : 1;                       // the Asyncify engine draws its screens later
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
try {
  const ctx = await browser.newContext({ ...devices['iPhone 15 landscape'] });
  const page = await ctx.newPage(), lines = [];
  await ctx.addInitScript(() => {                      // the engine's lines (Module.print) to this script
    let m;
    Object.defineProperty(window, 'Module', { configurable: true, get: () => m, set: (v) => {
      for (const k of ['print', 'printErr']) { const f = v[k]; v[k] = (t) => { console.log(`[engine] ${t}`); f?.(t); }; }
      m = v;
    } });
  });
  page.on('console', (m) => lines.push(m.text()));
  const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const tap = async (x, y, ms) => {                    // a place of the 1280x800 picture
    const b = await page.locator('#canvas').boundingBox();
    await page.touchscreen.tap(b.x + (x / 1280) * b.width, b.y + (y / 800) * b.height);
    await wait(ms * slow);
  };
  await page.goto(`http://127.0.0.1:${site.address().port}/${asyncify ? '?engine=asyncify' : ''}`);
  await page.locator('#go').waitFor({ timeout: 60000 }).then(() => page.locator('#go').click());
  for (let i = 0; i < 240 && !lines.some((l) => l.startsWith('[engine] recomp: ')); i++) await wait(500);
  page.getByText('Skip the tour').click({ timeout: 60000 }).catch(() => {});
  const sav = readFileSync(`${process.env.FIXTURES_DIR ?? `${process.env.HOME}/fixtures`}/start.sav`).toString('base64');
  await page.evaluate((b64) => Module.FS.writeFile('/user/Mine.sav', Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))), sav);
  await wait(5000 * slow);
  await tap(640, 400, 6000);                           // the intro
  await tap(835, 363, 800); await tap(1059, 699, 4000);   // Game Settings: Background Changes Off, Ok
  await tap(443, 323, 3000); await tap(712, 343, 1000); await tap(1128, 764, 10000);   // Restore Saved Game: Mine, Ok
  await shot('0-loaded');

  for (const [i, n] of NOTES.entries()) {
    await tap(72, 220, 1500); await tap(199, 203, 3000); await tap(336, n.y, 2500);   // the squad, a player
    await tap(1150, 18, 1200); await tap(1178, 254, 2000);                            // Action, Create Manager Note
    await tap(500, 258, 1200);                                                        // the entry: the keyboard opens
    if (n.how === 'in one go') await page.keyboard.insertText(n.text);
    else { await page.keyboard.type(n.text, { delay: 90 * slow }); await wait(700 * slow); }
    await shot(`${i + 1}-typed`);
    await tap(1126, 764, 2500);                                                       // Confirm, once
    await shot(`${i + 1}-confirmed`);
  }

  await tap(72, 454, 1500); await tap(190, 442, 3000);  // Game Options, Save Game
  await shot('8-save-game');
  await tap(1128, 764, 2500);                           // Ok, over Mine
  await shot('9-asked');
  await tap(1128, 764, 5000);                           // Yes
  await shot('10-saved');
  // The page keeps the saves in its own storage (web/vault.js): read there.
  let stored = [];
  for (let i = 0; i < 20 * slow && !stored.length; i++, await wait(2000)) {
    const b64 = await page.evaluate(async () => {
      const { savesInStorage } = await import('/vault.js');
      const f = (await savesInStorage()).find((x) => x.name === 'Mine.sav');
      if (!f) return '';
      const b = new Uint8Array(await (await f.blob()).arrayBuffer());
      let t = '';
      for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode(...b.subarray(i, i + 32768));
      return btoa(t);
    });
    if (b64) stored = readNotes(new Uint8Array(Buffer.from(b64, 'base64')));
  }
  for (const [i, n] of NOTES.entries()) check(stored[i] === n.text, `typed ${n.how}: "${n.text}" is stored whole ("${stored[i] ?? 'no note'}")`);
} finally {
  await browser.close();
  site.close();
}
console.log(failed ? `note typing: FAILED (${failed})` : 'note typing: all ok');
process.exit(failed ? 1 : 0);
