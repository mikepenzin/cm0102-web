// Why the game ended, said for the player (loader.js onExit). The Bosman runtime refuses a save it cannot load (a save
// with no season part and renamed competitions, or a damaged season part: season.c load_game) with its own box, and
// returns a failed load. From Restore Saved Game on the start screen the original then shows "Setup..cpp 1044" (from
// 0x81c668, after its load at 0x81c53a) and ends, as it does for any failed load there (docs/research/
// 2026-10-17-season-save-part.md, 3.2). That end is no error of the game to send in: the save was refused.

// { box, save } when the game ended right after refusing a save (the box's text, the save's file name), else null.
export function refusedLoad(lines) {
  let i = lines.length - 1;
  for (; i >= 0; i--) if (/^recomp: message box from 0x[0-9a-f]+: Error: /.test(lines[i])) break;
  if (i < 0 || !/Setup\.\.cpp 1044$/.test(lines[i])) return null;          // the end of a failed load from the list
  for (let j = i - 1; j >= 0; j--) {
    if (/^recomp: message box from 0x[0-9a-f]+: Error: /.test(lines[j])) return null;
    const m = /^recomp: season box: Load Game: (.+)$/.exec(lines[j]);
    if (!m) continue;
    let save = null;
    for (let k = j - 1; k >= 0 && !save; k--) {
      const s = /^(?:cm0102_)?recomp: the save (.+?) has /.exec(lines[k]);
      if (s) save = s[1].split(/[\\/]/).pop();
    }
    return { box: m[1], save };
  }
  return null;
}
