// A large data set on an iPhone or iPad while the game runs (docs/research/2026-12-10-report-triage.md, 3d): the editor
// reads the whole data set into the tab beside an engine of 1,920 MB, and iOS closes the tab. The editor can then open it
// on its own instead: the player is asked (save first), the page loads again with the editor only (the game's main is not
// called, so the engine's memory stays at its first 768 MB, most of it never written), and Back to the game loads the
// page again as a normal visit. Small data sets, and every other device, open in place as before.
//
// The line: 150,000 players (BIG_SET_PLAYERS; the owner's decision on review C92, 10 December 2026). Every reported stop
// was at 152,479 players (the 2025/26 data); none at 139,769, whose players kept editing it beside their game, so that
// set opens in place, unasked. Measured on stand-in data sets of the game's format (test/fakes.mjs, fakeDataSet extra),
// the editor's open (a copy of the files, the model, the game's own data for the dates, the lists) peaks at about 66 MB
// for 74,185 players (the game's own data) and 106 MB for 152,479; the real files weigh more (their name tables).
// Above the line the page asks (loader.js opensAlone): on its own (recommended), here anyway (beside the game, as
// before this line existed), or Cancel. Nothing is taken away: here anyway keeps the old open.
export const BIG_SET_PLAYERS = 150000;

// The players of a data set by its index.dat alone (1.5 KB; dataset.js has the layout: 8 bytes, then 22 entries of
// 0x43 bytes, the table at +0x33 and its count at +0x37): table 10, the players. 0 when it cannot be read.
export function setPlayers(index) {
  if (!(index instanceof Uint8Array) || index.length < 8 + 22 * 0x43) return 0;
  const dv = new DataView(index.buffer, index.byteOffset, index.byteLength);
  for (let k = 0; k < 22; k++) {
    const o = 8 + k * 0x43;
    if (dv.getInt32(o + 0x33, true) === 10) return Math.max(0, dv.getInt32(o + 0x37, true));
  }
  return 0;
}

// Whether a data set opens on its own: an iPhone or iPad (device, loader.js appleMobile), the game running, and a large
// data set.
export const editorAloneNeeded = ({ device, running, players }) => Boolean(device) && Boolean(running) && players >= BIG_SET_PLAYERS;

// The page's note to itself across the reload (sessionStorage: this tab only). Taken off when it is read, so a later
// reload or visit starts the game; older than WAIT_MS (a reload that never came) it is ignored.
export const ALONE_KEY = 'cm0102-editor-alone';
export const WAIT_MS = 10 * 60000;
// True when the note is written (the reload may go).
export const askEditorAlone = (storage, set, now = Date.now()) => askAlone(storage, { set: String(set) }, now);
// what: { set }, a data set for the editor, or { leagues: true }, Add leagues on a phone (leaguespart.js).
export function askAlone(storage, what, now = Date.now()) {
  try { storage.setItem(ALONE_KEY, JSON.stringify({ ...what, at: now })); return true; } catch { return false; }
}
// { set } or { leagues: true } when this visit is that on its own, else null.
export function takeEditorAlone(storage, now = Date.now()) {
  let w = null;
  try { w = JSON.parse(storage?.getItem(ALONE_KEY) ?? 'null'); } catch { /* none */ }
  try { storage?.removeItem(ALONE_KEY); } catch { /* read once anyway: this visit takes it */ }
  if (typeof w?.at !== 'number' || !(now - w.at >= 0 && now - w.at < WAIT_MS)) return null;
  if (w.leagues === true) return { leagues: true };
  return typeof w.set === 'string' && w.set ? { set: w.set } : null;
}
