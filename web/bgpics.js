// Background pictures for the game (docs/superpowers/specs/2026-12-03-own-backgrounds-design.md): the game shows a
// background picked at random from the pool of Pictures/pics.cfg (setup_background_system 0x41b3d0 reads it once at
// start, the picker 0x41bfb0 draws from it at each new screen). The page puts the player's choice in that pool: each
// picture as an RGN file of the screen's size, and a pics.cfg whose [NATIONS] line names them. No DOM here, so the
// server's tests can read it too (backgrounds.js draws on a canvas and calls these).

// The picture size of each display mode: 800x600 in classic; 1280x800 in widescreen, which the runtime draws as it is
// (it scales only a picture of exactly 800x600, display.c, and cuts rows off it).
export const screenOf = (mode) => (mode === 'classic' ? { w: 800, h: 600 } : { w: 1280, h: 800 });

// The middle part of a picture of sw x sh that has the screen's shape (w x h): the sides go from a wider picture, the
// top and the bottom from a taller one.
export function coverCrop(sw, sh, w, h) {
  if (sw * h > sh * w) { const cw = Math.floor((sh * w) / h); return { sx: Math.floor((sw - cw) / 2), sy: 0, sw: cw, sh }; }
  const ch = Math.floor((sw * h) / w);
  return { sx: 0, sy: Math.floor((sh - ch) / 2), sw, sh: ch };
}

// An RGN file (the game's picture format, rgn.mjs decodeRgn; gui_load_rgn_picture 0x5e40d0) of RGBA pixels: the header
// of 12 little-endian numbers as the game's own backgrounds have it (width, height, size, then 0x1684c14, 0x20, 0x40, 0,
// 16 bits, the RGB565 masks), then the pixels, row by row.
// The black layer over a set's and a player's own pictures in the game (the tab's previews show it too: index.html
// .bg-strip img). The game's own pictures are dark already and stay as they are.
export const DIM = 0.4;
// dim: a black layer of that opacity over the picture (0 none), so the game's text reads on a bright one.
export function rgnOf(rgba, w, h, { dim = 0 } = {}) {
  const out = new Uint8Array(48 + w * h * 2), dv = new DataView(out.buffer), keep = 1 - dim;
  [w, h, w * h * 2, 0x1684c14, 0x20, 0x40, 0, 0x10, 0xf800, 0x7e0, 0x1f, 0].forEach((v, k) => dv.setUint32(k * 4, v, true));
  for (let i = 0, o = 48; i < w * h; i++, o += 2) {
    const r = Math.round(rgba[i * 4] * keep), g = Math.round(rgba[i * 4 + 1] * keep), b = Math.round(rgba[i * 4 + 2] * keep);
    dv.setUint16(o, ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3), true);
  }
  return out;
}

// The game's pics.cfg with the pool of [NATIONS] made of these names (keepGame: the game's line as it is, then these),
// the other sections as they are. The names go in lines of LINE names at most (Pool1: ..., Pool2: ...): a line no longer
// than the game's own (35 names), whatever a set holds; the picker draws a line, then a name of it (0x41bfb0), and the
// key is not matched to the screen. LF line ends: the game keeps a CR on the last name of a line, and that name's file
// then does not open (docs/research/2026-10-14-start-screen-helpers.md, section 6).
const LINE = 12;
export function picsCfgWith(text, names, { keepGame = false } = {}) {
  const lines = String(text ?? '').replace(/\r/g, '').split('\n');
  if (!names.length) return lines.join('\n');
  const pool = [];
  for (let i = 0; i < names.length; i += LINE) pool.push(`Pool${pool.length + 1}: ${names.slice(i, i + LINE).join(', ')}`);
  let section = '', done = false;
  const out = [];
  for (const line of lines) {
    const head = /^\s*\[([^\]]*)\]/.exec(line);
    if (head) {
      if (section === 'NATIONS' && !done) { out.push(...pool); done = true; }
      section = head[1].trim().toUpperCase();
      out.push(line);
      continue;
    }
    if (section === 'NATIONS' && /^\s*[^#:\s][^:]*:/.test(line)) {
      if (keepGame) out.push(line);
      if (!done) { out.push(...pool); done = true; }
      continue;                                       // with no keepGame, the game's lines of the pool go
    }
    out.push(line);
  }
  if (!done) {
    if (section === 'NATIONS') out.push(...pool);
    else out.push('', '[NATIONS]', ...pool);
  }
  let result = out.join('\n');
  if (!result.endsWith('\n')) result += '\n';
  return result;
}

// The pictures' files for a start: w x h, the picture drawn into box, places pictures at most. A computer: the screen's
// size and every picture. A phone or tablet (small): 800x600 (0.96 MB each, half of widescreen's 2 MB) and 16 a start.
// In widescreen the runtime scales an 800x600 picture by 1.6 to cover the screen, centred (display.c, picture load
// 0x5e40d0), so 50 rows go at the top and the bottom: the picture goes in the 800x500 between.
export const SMALL_PLACES = 16;
export function pictureFrame(mode, small) {
  if (!small) { const { w, h } = screenOf(mode); return { w, h, box: { x: 0, y: 0, w, h }, places: Infinity }; }
  return { w: 800, h: 600, box: mode === 'classic' ? { x: 0, y: 0, w: 800, h: 600 } : { x: 0, y: 50, w: 800, h: 500 }, places: SMALL_PLACES };
}

// My pictures and a set on a phone: how many of each go into the places, [mine, the set's]. Each has half (mine the odd
// one); what one has too few for, the other fills. With no cap (Infinity), all of both.
export function startShares(own, set, places) {
  const mine = Math.min(own, Math.max(Math.ceil(places / 2), places - set));
  return [mine, Math.min(set, places - mine)];
}
