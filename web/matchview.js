// The match from above (features.js `match-view`): in the middle of the match screen's Match Overview, a pitch with both sides as numbered
// discs in their clubs' colours, and the ball, drawn from what the match engine keeps (matchnotes.js reads it, matchplay.js makes the
// movement). All round it stays the game's own: the score, the tabs, Last 5 Mins, the side bar, and the commentary, whose bar the game
// draws under the pitch: the page puts a copy of its picture in the free place just below. With the option Match from above on (Settings, Patches) a match opens so at kick-off; the
// button goes to the usual middle and back. Until the engine has noted something of the match on the screen there is no pitch and no button:
// before kick-off, after a Quick Result, from a penalty shoot-out on, and at a friend's computer, whose match runs on the host's. With
// the option off there is none either, and the engine takes no notes. Design: web/README.md, "The match from above".
import { MatchNotes } from './matchnotes.js';
import { MatchPicture, LENGTH, WIDTH } from './matchplay.js';

// The screen that player slot 0 sees: the first word of the top screen is the function that builds it (managerstatus.js TOP).
// 0x718e90 build_match_screen. Its values are at +0x14, 8 bytes each (PARAM_GET 0x7ff010): 0 the entry of the match, 2 which tab is open
// (1 Match Overview), 8 the widget of the commentary line. cm0102.exe 3.9.68.
const TOP = 0xb74c32, MATCH_SCREEN = 0x718e90, OVERVIEW = 1;
// The widgets of the picture (submenu.js has the addresses): flags +0x0c (1 shown, 2 to click), the place +0x10 x1, y1, x2, y2 and again
// +0x28 x1, x2, y1, y2 (set_widget_rect 0x800890 writes both, 0x567ae0 and 0x567ac0), colours in 5-6-5 bits +0x72 and +0x78, text +0x80.
const DISPLAY = 0xb74c4c, WIDGETS = 0xba95e, WIDGET = 0x18c, COUNT = 0x12e9a0;
const HEAD = 26;                                           // the row over the pitch, in the picture's pixels: who scored, and the button
const SIDE_BAR = 0.1125;                                   // the side bar's part of the picture's width (widescreen)
const INK = '#0b0d10', GRASS = [26, 51, 40];
// Whether a menu of the game is open (the Commentary Speed one opens over the pitch): submenu.js has the address.
const menuOpen = (v) => { const d = v.getUint32(DISPLAY, true); return d !== 0 && v.getUint32(d, true) === 1; };
export const MATCH_VIEW_KEY = 'match-view';

export function onMatchScreen(module, memory = globalThis.wasmMemory) {
  try {
    if (!module?._rt_web_in_game?.()) return false;
    const v = new DataView(memory.buffer), top = v.getUint32(TOP, true);
    return top !== 0 && v.getUint32(top, true) === MATCH_SCREEN;
  } catch { return false; }
}

const latin = new TextDecoder('windows-1252');
// The game's widgets on the screen: { at, i, flags, x1, y1, x2, y2, back, ink, text }.
export function widgets(v) {
  const d = v.getUint32(DISPLAY, true), n = d ? Math.min(1200, v.getInt16(d + COUNT, true)) : 0, all = [];
  for (let i = 0; i < n; i++) {
    const at = d + WIDGETS + i * WIDGET, flags = v.getUint32(at + 0x0c, true), s = (o) => v.getInt32(at + o, true);
    if (!(flags & 3) || s(0x18) <= s(0x10)) continue;
    let e = at + 0x80;
    while (e < at + 0xc0 && v.getUint8(e)) e++;
    all.push({ at, i, flags, x1: s(0x10), y1: s(0x14), x2: s(0x18), y2: s(0x1c), back: v.getUint16(at + 0x72, true), ink: v.getUint16(at + 0x78, true), text: latin.decode(new Uint8Array(v.buffer, at + 0x80, e - at - 0x80).slice()) });
  }
  return all;
}

// What of the Match Overview is where, in the picture's pixels: line, the commentary's bar; the middle between the upper tabs and Last 5
// Mins, as wide as the dark panel; row, the first row of it (First Half); clubs, the two names of the score bar. null: not that tab.
export function overview(v) {
  const top = v.getUint32(TOP, true);
  if (!top || v.getInt32(top + 0x14 + 16, true) !== OVERVIEW) return null;
  const all = widgets(v), k = v.getInt32(top + 0x14 + 64, true), line = all.find((w) => w.i === k);
  if (!line) return null;
  const { y1, y2 } = line, high = y2 - y1;
  // The upper tabs: the first row of three or more to click (who scored can be clicked too, below).
  const click = all.filter((w) => w.flags & 2 && w.x1 >= line.x1 - 120 && w.y2 < y1), roof = Math.min(...click.filter((w) => click.filter((o) => o.y1 === w.y1).length > 2).map((w) => w.y1));
  const tabs = click.filter((w) => w.y1 === roof), edge = Math.max(...tabs.map((w) => w.y2)), rest = all.filter((w) => w !== line && !tabs.includes(w) && w.x1 >= line.x1 - 120);
  const under = Math.min(...rest.filter((w) => w.y1 >= y2 && w.x2 - w.x1 > (line.x2 - line.x1) * 0.8).map((w) => w.y1));
  const row = rest.filter((w) => w.y1 > edge && w.y2 < y1).sort((a, b) => a.y1 - b.y1 || b.x2 - b.x1 - a.x2 + a.x1)[0];
  const clubs = rest.filter((w) => !(w.flags & 2) && w.y2 < roof && w.x2 - w.x1 > (line.x2 - line.x1) * 0.4).sort((a, b) => a.x1 - b.x1);
  if (!tabs.length || !Number.isFinite(under) || !row || clubs.length < 2) return null;
  const words = rest.filter((w) => w.text.trim() && w.y1 > row.y2 && w.y2 < under), first = Math.min(...words.map((w) => w.y1));        // the date's line, then who scored
  return { line, high, x1: row.x1, x2: row.x2, top: edge + 4, bottom: under - 4, row, clubs: [clubs[0], clubs[clubs.length - 1]], words: words.filter((w) => w.y1 > first) };
}

const rgb = (c) => [(c >> 11) * 255 / 31, (c >> 5 & 63) * 255 / 63, (c & 31) * 255 / 31].map(Math.round), css = (c) => `rgb(${c.join()})`;
const apart = (a, b) => Math.hypot((a[0] - b[0]) * 0.55, (a[1] - b[1]) * 0.75, (a[2] - b[2]) * 0.4);
const light = (c) => (c[0] * 0.299 + c[1] * 0.587 + c[2] * 0.114);
// Each side's disc and number, in the colours of the score bar. A disc too like the grass or the other side's takes the club's second colour, or
// else a plain one that is like neither; a number that is hard to read on it is black or white.
export function kits(clubs) {
  const kit = [];
  for (const c of clubs) {
    const own = rgb(c.back), two = rgb(c.ink), fits = (d) => apart(d, GRASS) > 42 && (!kit.length || apart(d, kit[0].disc) > 60);
    const disc = [own, two, [255, 255, 255], [255, 200, 40], [20, 20, 24], [90, 180, 255]].find(fits) ?? own;
    const other = disc === own ? two : own;
    kit.push({ disc, ink: Math.abs(light(other) - light(disc)) > 90 ? other : light(disc) > 128 ? [11, 13, 16] : [255, 255, 255] });
  }
  return kit.map((k) => ({ disc: css(k.disc), ink: css(k.ink), dark: light(k.disc) < 70 }));
}

// module(): the engine; stage: the element the game's canvas lies in; on(): the option; calm(): the player wants less motion.
export function mountMatchView({ module, stage, canvas, on, t, onLanguage = () => {}, log = () => {}, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const $ = (q) => stage.querySelector(q), button = $('#matchview-open'), box = $('#matchview'), pitch = $('#matchview-pitch'), scorers = [$('#matchview-home'), $('#matchview-away')], strip = $('#matchview-line');
  const g = pitch.getContext('2d');
  let wanted = true, match = null, kicks = false, shown = false, there = false, notes = null, picture = null, frame = 0, was = 0, stillAt = 0, names = 0, players = [], told = -1, place = '', kit = null;
  const view = () => new DataView(globalThis.wasmMemory.buffer);

  const words = () => { button.textContent = shown ? t('Match screen') : t('Match from above'); button.setAttribute('aria-pressed', String(shown)); box.setAttribute('aria-label', t('Match from above')); place = ''; };

  function record(on) {
    const at = module()?._rt_web_match_record?.(on ? 1 : 0);
    if (!on || !at) { notes = picture = null; return Boolean(at); }
    notes = new MatchNotes(() => globalThis.wasmMemory, at >>> 0);
    if (!notes.right) { log('page: the match notes are of another version'); notes = null; return false; }
    picture = new MatchPicture(notes); names = 0; players = [];
    return true;
  }

  // The commentary's bar as the game has drawn it, copied from the game's picture to under the pitch (nothing of the engine is written). A WebGL
  // canvas keeps its picture only until the browser has shown it, so the copy is made right after the game drew, before anything else runs;
  // and only when the line is another one or flashes. It counts when its ends have the bar's colour: else there is no line, or not drawn yet.
  const ink = strip.getContext('2d', { willReadFrequently: true });
  let due = false, had = '', at = 0, gl = null, listening = false;
  function copy() {
    due = false;
    if (!listening || !onMatchScreen(module())) return;
    const v = view(), top = v.getUint32(TOP, true), k = v.getInt32(top + 0x14 + 64, true), w = v.getUint32(DISPLAY, true) + WIDGETS + k * WIDGET, now = performance.now();
    if (v.getInt32(top + 0x14 + 16, true) !== OVERVIEW || k < 0 || k >= 1200) { clear(); return; }
    const n = (o) => v.getInt32(w + o, true), flags = n(0x0c), back = v.getUint16(w + 0x72, true), fore = v.getUint16(w + 0x78, true), flash = (flags & 0x1000) !== 0;
    let text = '';
    for (let e = w + 0x80; e < w + 0xc0 && v.getUint8(e); e++) text += String.fromCharCode(v.getUint8(e));
    if (!(flags & 1) || !text.trim()) { clear(); return; }
    const sign = [k, flags, back, fore, n(0x10), n(0x14), canvas.width, text].join();
    if (sign === had && (!flash || now - at < 50)) return;
    const src = document.getElementById('canvas-2d') ?? canvas, size = module()?._rt_web_picture?.() ?? 0, z = src.width / (size >>> 16 || 1280), q = src.height / (size & 0xffff || 800);
    const [x, y, W, H] = [n(0x10) * z, n(0x14) * q, (n(0x18) - n(0x10)) * z, (n(0x1c) - n(0x14)) * q].map(Math.round);
    if (W < 8 || H < 8) return;
    if (strip.width !== W || strip.height !== H) { strip.width = W; strip.height = H; }
    ink.drawImage(src, x, y, W, H, 0, 0, W, H);
    const ends = [[0.015, 0.3], [0.985, 0.3], [0.015, 0.7], [0.985, 0.7]].map(([a, b]) => ink.getImageData(Math.floor(W * a), Math.floor(H * b), 1, 1).data);
    const bar = [rgb(back), rgb(fore)].some((c) => ends.every((d) => d[3] === 255 && Math.abs(d[0] - c[0]) + Math.abs(d[1] - c[1]) + Math.abs(d[2] - c[2]) < 18));
    if (bar) { had = sign; at = now; strip.hidden = false; } else if (sign !== had) clear();
  }
  function clear() { had = ''; strip.hidden = true; }
  const drew = () => { if (!due) { due = true; queueMicrotask(copy); } };
  function listen(yes) {
    if (listening === yes) return;
    listening = yes;
    if (!yes) { if (gl) { delete gl.drawArrays; delete gl.drawElements; gl = null; } clear(); return; }
    gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    // The context's own functions, with a word to the copy after each: until the pitch is off again.
    if (gl) for (const f of ['drawArrays', 'drawElements']) { const own = gl[f]; gl[f] = function (...a) { drew(); return own.apply(this, a); }; }
  }

  // The pitch over the middle of the panel, down to the place of the commentary's copy, a row over it. The button is at that row's right end;
  // where it is too low or a finger presses it, at the foot of the side bar.
  function lay(o) {
    const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect(), size = module()?._rt_web_picture?.() ?? 0, W = size >>> 16 || 1280, H = size & 0xffff || 800, k = c.width / W, q = c.height / H;
    const key = [c.left, c.top, c.width, c.height, s.left, s.top, o?.x1, o?.top, o?.bottom, o?.high].map((n) => Math.round(n ?? -1)).join();
    if (key === place) return;
    place = key;
    const left = c.left - s.left, top = c.top - s.top, side = c.width * SIDE_BAR, head = HEAD * q, foot = head < 22 || matchMedia('(pointer: coarse)').matches;
    const style = (el, o) => Object.assign(el.style, Object.fromEntries(Object.entries(o).map(([k, n]) => [k, typeof n === 'number' ? `${n}px` : n])));
    if (o) {
      style(box, { left: left + o.x1 * k, top: top + o.top * q, width: (o.x2 - o.x1) * k, height: (o.bottom - o.high - 4 - o.top) * q, fontSize: Math.max(9, Math.min(14, 14 * k)), gridTemplateRows: `${Math.max(13, head)}px 1fr` });
      style(strip, { left: (o.line.x1 - o.x1) * k, top: (o.bottom - o.high - o.top) * q, width: (o.line.x2 - o.line.x1) * k, height: o.high * q });
      style(scorers[1], { paddingRight: foot ? 6 : 14 + button.offsetWidth });
    }
    button.classList.toggle('foot', foot);
    if (foot) style(button, { left: left + 4, width: side - 8, right: '', top: '', height: '', fontSize: Math.max(8, Math.min(12, side * 0.17)), bottom: Math.max(0, s.height - top - c.height) + 4 });
    else if (o) style(button, { left: '', width: '', right: s.width - left - o.x2 * k + 3, top: top + o.top * q + 1, height: head - 2, bottom: '', fontSize: Math.max(11, Math.min(13, 13 * k)) });
  }

  // Which match the screen shows: its entry, and the game's date (visitend.js TODAY), for an entry's memory can be used again.
  const which = () => { const v = new DataView(globalThis.wasmMemory.buffer); return `${v.getUint32(v.getUint32(TOP, true) + 0x14, true)} ${v.getUint32(0xae2c90, true)}`; };

  // A penalty shoot-out (engine +0x8eb3, run_match_steps 0x6b9b0a; the engine at the entry's +0x57) takes about one step a kick, too few
  // to draw: from its start on the usual screen has the rest of the match.
  const shootOut = () => { const v = new DataView(globalThis.wasmMemory.buffer), e = v.getUint32(v.getUint32(v.getUint32(TOP, true) + 0x14, true) + 0x57, true); return e !== 0 && v.getUint8(e + 0x8eb3) !== 0; };

  function look() {
    const active = on() && typeof module()?._rt_web_match_record === 'function', now = active && onMatchScreen(module());
    if (!active && notes) record(false);
    if (now && match !== which()) { match = which(); wanted = true; kicks = false; record(false); }         // another match: from above again, and nothing of the last one
    if (now && !notes && !record(true)) return;
    kicks ||= now && notes.ticks > 0 && shootOut();
    const v = now ? view() : null, o = now && notes.ticks > 0 && !kicks ? overview(v) : null, some = Boolean(o);
    if (some !== there) { there = some; button.hidden = !some; }
    if (there) { lay(o); kit = kits(o.clubs); who(o); }
    const show = there && wanted;
    listen(now && !kicks);
    if (show === shown) return;
    shown = show;
    box.hidden = !shown;
    words();
    if (o) lay(o);
    if (shown) { was = 0; frame ||= requestAnimationFrame(tick); }
  }

  button.addEventListener('click', () => {
    wanted = !wanted;
    look();
    canvas.focus({ preventScroll: true });                   // the keys stay the game's
  });
  onLanguage(words);
  words();
  setInterval(look, 300);

  function tick(now) {
    frame = 0;
    if (!shown || !picture) return;
    const dt = was ? Math.min(0.1, (now - was) / 1000) : 0;
    was = now;
    const v = view(), under = menuOpen(v) ? 'hidden' : '';       // out of the way of the game's menu
    if (box.style.visibility !== under) box.style.visibility = under;
    if (!onMatchScreen(module()) || v.getInt32(v.getUint32(TOP, true) + 0x14 + 16, true) !== OVERVIEW) { look(); if (!shown) return; }       // another tab, at once
    if (!gl) copy();                                         // a 2D canvas keeps its picture
    picture.frame(dt);
    if (names !== picture.match) { names = picture.match; players = []; told = -1; }
    // Less motion: a still picture at each line, and every few seconds while the match says nothing.
    const lines = picture.delays.length + picture.skipped;
    if (!calm() || lines !== told || now > stillAt) { stillAt = now + 3000; told = lines; draw(); }
    frame = requestAnimationFrame(tick);
  }

  // Who scored and who was sent off, as the panel under the pitch has them: each side's in its column.
  function who(o) {
    const mid = (o.x1 + o.x2) / 2, rows = [new Map(), new Map()];
    for (const w of o.words) { const m = rows[(w.x1 + w.x2) / 2 < mid ? 0 : 1]; m.set(w.y1, [...(m.get(w.y1) ?? []), w].sort((a, b) => a.x1 - b.x1)); }
    rows.forEach((m, i) => { const text = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r.map((w) => w.text.trim()).join(' ')).join(', '); if (scorers[i].textContent !== text) scorers[i].textContent = text; });
  }

  function size() {
    const r = pitch.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (pitch.width !== w || pitch.height !== h) { pitch.width = w; pitch.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0);
    return [r.width, r.height];
  }

  // The pitch is drawn longer than it is (kx > ky), as the panel is wide and low; its circles stay round.
  function field(X, Y, kx, ky) {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#1a3328' : '#172e24'; g.fillRect(X(i * 8.75), Y(0), 8.75 * kx + 1, WIDTH * ky); }
    g.strokeStyle = '#5d8270'; g.lineWidth = Math.max(1, ky * 0.2);
    const R = (x, y, w, h) => g.strokeRect(X(x), Y(y), w * kx, h * ky), C = (x, r, s = 0, e = 7) => { g.beginPath(); g.arc(x, Y(34), r * ky, s, e); g.stroke(); };
    R(0, 0, LENGTH, WIDTH); R(0, 0, LENGTH / 2, WIDTH); R(0, 13.85, 16.5, 40.3); R(88.5, 13.85, 16.5, 40.3); R(0, 24.85, 5.5, 18.3); R(99.5, 24.85, 5.5, 18.3);
    C(X(52.5), 9.15); C(X(16.5) - 5.5 * ky, 9.15, -0.925, 0.925); C(X(88.5) + 5.5 * ky, 9.15, 2.217, 4.066); R(-1.6, 30.34, 1.6, 7.32); R(LENGTH, 30.34, 1.6, 7.32);
  }

  function draw() {
    if (!kit) return;
    const [w, h] = size(), ky = h / 71, r = Math.max(7, Math.min(13, 2.7 * ky)), kx = (w - 6) / (LENGTH + 4), ox = (w - LENGTH * kx) / 2, oy = (h - WIDTH * ky) / 2, X = (v) => ox + v * kx, Y = (v) => oy + v * ky, P = picture.play, now = P.now;
    g.clearRect(0, 0, w, h);
    field(X, Y, kx, ky);
    const b = P.ballAt(now), font = 'system-ui, sans-serif', men = [];
    for (const p of P.players.values()) {
      if (now < (p.since ?? 0) || (!p.on && now >= p.off)) continue;
      const [x, y] = P.at(p, now), info = players[p.id] ??= notes.player(p.id);
      men.push({ id: p.id, x: X(x), y: Y(y), x0: X(x), y0: Y(y), info, has: b?.who === p.id });
    }
    spread(men, r * 1.9, w, h, r);
    men.sort((a, c) => a.has - c.has);
    g.globalAlpha = 1 - picture.shade; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const m of men) {
      const c = kit[m.id < 20 ? 0 : 1], keeper = m.info.keeper, n = String(m.info.number || '');
      g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.fillStyle = c.disc; g.fill(); g.lineWidth = 1; g.strokeStyle = c.dark ? '#cfd6d2' : INK; g.stroke();
      if (keeper) { g.beginPath(); g.arc(m.x, m.y, r + 1.5, 0, 7); g.lineWidth = 2.5; g.strokeStyle = '#3ddc97'; g.stroke(); }          // a keeper: a ring
      if (m.has) { g.beginPath(); g.arc(m.x, m.y, r + 2.5, 0, 7); g.strokeStyle = '#ffe14d'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = c.ink; g.font = `700 ${r * (n.length > 1 ? 1.15 : 1.35)}px ${font}`; g.fillText(n, m.x, m.y + r * 0.06);
    }
    const holder = men.find((m) => m.has), s = Math.max(2.6, r * 0.36), from = holder ?? { x: 0, y: 0, x0: 0, y0: 0 };
    // At his feet the ball keeps clear of his number, whatever the pitch's shape.
    let bx = b ? X(b.x) + from.x - from.x0 : 0, by = b ? Y(b.y) + from.y - from.y0 : 0;
    if (holder && b) { const dx = bx - holder.x, dy = by - holder.y, d = Math.hypot(dx, dy) || 1, k = (r + s * 0.6) / d; bx = holder.x + (d > 0.1 ? dx : 1) * k; by = holder.y + dy * k; }
    if (holder) name(holder, b && { x: bx, y: by }, men, r, Math.max(10, r * 1.15), w, h, font);
    if (b) {
      const up = b.z * ky * 0.75, q = s * (1 + Math.min(0.5, b.z * 0.06));
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(bx + up * 0.25, by + 1.5, q, q * 0.6, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(bx, by - up, q, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Men who are near each other move a little apart, so that each number can be read.
  function spread(men, d, w, h, r) {
    for (let turn = 0; turn < 6; turn++) for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
      const a = men[i], c = men[j], dx = c.x - a.x, dy = c.y - a.y, l = Math.hypot(dx, dy);
      if (l >= d) continue;
      const k = (d - l) / 2 / (l || 1), px = l ? dx * k : d / 2, py = dy * k;
      a.x -= px; a.y -= py; c.x += px; c.y += py;
    }
    for (const m of men) { m.x = Math.max(r + 1, Math.min(w - r - 1, m.x)); m.y = Math.max(r + 1, Math.min(h - r - 1, m.y)); }
  }

  // The name of the man on the ball, on the side of him where it covers the fewest others and not the ball.
  function name(m, ball, men, r, px, w, h, font) {
    g.font = `650 ${px}px ${font}`;
    const half = g.measureText(m.info.name).width / 2 + 3, gap = r + px * 0.75 + 3;
    let best = null;
    for (const [x, y] of [[m.x, m.y - gap], [m.x, m.y + gap], [m.x + r + half + 4, m.y], [m.x - r - half - 4, m.y]]) {
      let bad = x - half < 0 || x + half > w || y - px / 2 < 0 || y + px / 2 > h ? 50 : 0;
      for (const o of men) if (o !== m && Math.abs(o.x - x) < half + r && Math.abs(o.y - y) < px / 2 + r) bad++;
      if (ball && Math.abs(ball.x - x) < half + 4 && Math.abs(ball.y - y) < px / 2 + 4) bad++;
      if (!best || bad < best.bad - (best.at === m.nameAt ? 0 : 0.5)) best = { x, y, bad };
    }
    g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeText(m.info.name, best.x, best.y); g.fillStyle = '#fff'; g.fillText(m.info.name, best.x, best.y);
  }

  return { refresh: look, get picture() { return picture; }, get notes() { return notes; }, get shown() { return shown; }, get line() { return strip.hidden ? null : had; } };
}
