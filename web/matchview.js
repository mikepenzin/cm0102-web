// The 2D match (features.js `match-view`): on the match screen's Match Overview, between the upper and the lower tabs, a pitch with both sides as
// numbered discs in their clubs' colours, and the ball, drawn from what the match engine keeps (matchnotes.js reads it, matchplay.js makes the movement);
// under it the commentary, each line that the game's own bar has, in the bar's colours; at the right the match's figures (matchstats.js). All round it stays the
// game's own. The button at the foot of the game's side bar goes to the usual middle and back. A press on the pitch makes it as large as the page, for a phone; the
// next one, a menu or a question of the game, half time and the end bring the usual size back. With the option 2D match on (Settings, Patches) a match opens so at
// kick-off. Until the engine has noted something of the match on the screen there is no pitch: before kick-off (the button is there), and, with no button either, after a Quick Result, from a
// penalty shoot-out on, and at a friend's computer, whose match runs on the host's. With the option off there is none either, and the engine takes no
// notes. Nothing of the game's own picture is changed. Design: web/README.md, "The 2D match".
import { MatchNotes, standing } from './matchnotes.js';
import { MatchPicture, Pace, LENGTH, WIDTH, kindOf, scores } from './matchplay.js';
import { MatchFigures, matchRecord, kept } from './matchstats.js';

// The screen that player slot 0 sees: the first word of the top screen is the function that builds it (managerstatus.js TOP).
// 0x718e90 build_match_screen. Its values are at +0x14, 8 bytes each (PARAM_GET 0x7ff010): 0 the entry of the match, 2 which tab is open
// (1 Match Overview), 1 how far it is (4 it runs, 3 half time, 5 full time), 3 the widget of the minute, 4 that of Pause Match, 8 that of the commentary line. cm0102.exe 3.9.68.
const TOP = 0xb74c32, MATCH_SCREEN = 0x718e90, OVERVIEW = 1;
// The widgets of the picture (submenu.js has the addresses): flags +0x0c (1 shown, 2 to click), the place +0x10 x1, y1, x2, y2 and again
// +0x28 x1, x2, y1, y2 (set_widget_rect 0x800890 writes both, 0x567ae0 and 0x567ac0), colours in 5-6-5 bits +0x72 and +0x78, text +0x80.
const DISPLAY = 0xb74c4c, WIDGETS = 0xba95e, WIDGET = 0x18c, COUNT = 0x12e9a0;
const INK = '#0b0d10', STRIPES = ['#19392a', '#1c4230'], GRASS = [26, 62, 45], LINES = '#6b9480', GREY = '#97a2af';
const FONT = 'system-ui, sans-serif', TRAIL = { fill: 'none', stroke: '#fff', 'stroke-width': 1.6, 'stroke-linecap': 'round' };
// Whether a menu or a question of the game is open (the Commentary Speed one opens over the pitch): submenu.js has the address.
const menuOpen = (v) => { const d = v.getUint32(DISPLAY, true); return d !== 0 && v.getUint32(d, true) !== 0; };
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

// What of the Match Overview is where, in the picture's pixels: x1, x2, top, bottom, the place between the upper and the lower tabs; the commentary's widget; the
// two clubs and the goals of the score bar; the minute; the side bar's button Pause Match, which ours looks like. null: not that tab.
export function overview(v) {
  const top = v.getUint32(TOP, true), value = (i) => v.getInt32(top + 0x14 + 8 * i, true);
  if (!top || value(2) !== OVERVIEW) return null;
  const all = widgets(v), at = (i) => all.find((w) => w.i === value(i)), line = at(8), like = at(4);
  if (!line || !like) return null;
  // The tabs: the first row of three or more to click over the line, and the first such row under it (who scored can be clicked too).
  const wide = all.filter((w) => w.x1 > like.x2), rows = wide.filter((w) => w.flags & 2 && wide.filter((o) => o.flags & 2 && o.y1 === w.y1 && o.y2 === w.y2).length > 2);
  const roof = Math.min(...rows.filter((w) => w.y2 < line.y1).map((w) => w.y1)), floor = Math.min(...rows.filter((w) => w.y1 >= line.y2).map((w) => w.y1)), tabs = rows.filter((w) => w.y1 === roof);
  const bar = wide.filter((w) => !(w.flags & 2) && w.y2 < roof).sort((a, b) => a.x1 - b.x1), clubs = bar.filter((w) => w.x2 - w.x1 > (line.x2 - line.x1) * 0.3), cells = bar.filter((w) => /^\d+$/.test(w.text.trim())), goals = cells.map((w) => Number(w.text));
  if (!Number.isFinite(roof) || !Number.isFinite(floor) || clubs.length < 2) return null;
  // Last 5 Mins as the game's own bar has it now (after the last whistle the record goes a step further than the bar): its two parts are the third and the fourth widget after value 0x21.
  const [h, a] = [3, 4].map((n) => { const w = all.find((o) => o.i === value(0x21) + n); return w ? w.x2 - w.x1 : 0; }), home = Math.round(100 * h / (h + a)), five = h + a > 0 ? [home, 100 - home] : null;
  return { line, like, x1: Math.min(...tabs.map((w) => w.x1)), x2: Math.max(...tabs.map((w) => w.x2)), top: tabs[0].y2 + 6, bottom: floor - 6, clubs: [clubs[0], clubs[clubs.length - 1]], cells, goals, minute: at(3)?.text.trim() ?? '', five };
}

// A goal told just before something that ends the pitch is played out first. hold(): whether the pitch stays once the kicks have begun; state: the match screen's (3: a stop).
// With a side of the manager's own the game goes to Penalty Takers at once, then waits at a stop for Re-start Match: the pitch is there for the goal until that is pressed.
// Else the kicks go on meanwhile. wall: the picture's seconds, which stand still while it is covered; six of them at most.
export function kicksHold() {
  let since = null, stop = false;
  return (owes, wall, state) => {
    since ??= wall; const on = owes && wall - since < 6 && !(stop && state !== 3);
    stop ||= state === 3;
    return on;
  };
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

// Up to this Commentary Speed (Fastest 10, Faster 15) only the main moments are played out: a line stands too short there for the men to play it.
const BRIEF = 15;
const EDGE = 5;                                           // the raised edge of a number in the game's score bar, in its own pixels
const CALM = 33;                                          // ms: the least often the pitch is drawn while the lines have their time (Fast and slower): the match does not wait for the processor then, and ten a second look like jumps
export const mainOnly = (speed) => speed <= BRIEF;
// At Medium 90, Slow 125 and Very Slow 150 the next line waits until the pitch has played the one on the bar, at Fastest and Faster until a goal is played out (src/recomp_rt/win/match_record.c, rt_web_match_hold).
export const waitsFor = (speed) => speed >= 90 || mainOnly(speed);
// The stop between the halves: the engine has the second half ready then, its clock (+0x8ed0) at 45 minutes of eleven steps, the end (+0x8ed4) at 90. state: the match screen's, 3 a stop.
export const isHalfTime = (state, clock, end) => state === 3 && clock === 495 && end === 990;

const MARKS = {
  goal: '<circle cx="8" cy="8" r="5.6" fill="#fff" stroke="#0b0d10"/><path d="M8 4.9 10.9 7 9.8 10.4H6.2L5.1 7Z" fill="#0b0d10"/>',
  yellow: '<rect x="4" y="2" width="8.5" height="12" rx="1" fill="#ffd21f"/>', red: '<rect x="4" y="2" width="8.5" height="12" rx="1" fill="#e5322d" stroke="#fff" transform="rotate(18 8 8)"/>',
  sub: '<path d="M5 13V4M2 7l3-3.500L8 7" stroke="#3ddc97" stroke-width="2" fill="none"/><path d="M11.5 3v9M8.5 9l3 3.500L14.5 9" stroke="#ff7b6b" stroke-width="2" fill="none"/>',
  hurt: '<path d="M8 2.500v11M2.5 8h11" stroke="#ff7b6b" stroke-width="4"/>', missed: '<circle cx="8" cy="8" r="5" fill="none" stroke="#cfd6d2" stroke-width="1.5"/><path d="m4 12 8-8" stroke="#cfd6d2" stroke-width="1.5"/>',
};
MARKS.own = MARKS.penalty = MARKS.goal;
const WORDS = { own: ' (og)', penalty: ' (pen)', missed: ' (m/pen)' };       // as the game's own panel has them, in every language

// The pitch and the two charts are SVG, not canvases: Chromium hands each canvas that is on the page over again with every picture of the page, drawn on or not, on the thread the
// match runs on (4 to 15 ms each time on a slow machine; measured 1 January 2027). Of an SVG it paints what changed, and on other threads.
const SVG = 'http://www.w3.org/2000/svg';
const node = (tag, to, o = {}) => { const e = document.createElementNS(SVG, tag); put(e, o); to?.append(e); return e; };
// Attributes, set only when they are another: each one set is work for the browser.
const put = (e, o) => { const had = e.had ??= {}; for (const k in o) { const v = typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k]; if (had[k] !== v) { had[k] = v; if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } } };

// Kept in this browser, for a page opened from the home screen has no address: ?pitch=canvas and ?pitch=svg, on the preview alone.
export function flatTest({ search, channel, storage }) {
  if (channel !== 'preview') return false;
  const key = 'cm0102-pitch-canvas', said = new URLSearchParams(search).get('pitch');
  try { if (said === 'canvas') storage.setItem(key, '1'); else if (said === 'svg') storage.removeItem(key); return storage.getItem(key) === '1'; } catch { return said === 'canvas'; }
}
// The same nodes painted on a canvas: the drawing until 1 January 2027, kept behind ?pitch=canvas on the preview until the owner has compared the two on his iPhone.
const HANDED = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray'];          // what a group hands on to what is in it
function paint(c, root, w, h) {
  const d = Math.min(devicePixelRatio || 1, 2.5), W = Math.round(w * d), H = Math.round(h * d), x = c.getContext('2d');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = 'round';
  const walk = (e, from) => {
    const a = { ...from, ...e.had };
    if (a.visibility === 'hidden' || a.opacity === 0) return;
    x.save(); x.globalAlpha *= a.opacity ?? 1;
    const at = /^translate\((\S+) (\S+)\)(?: rotate\((\S+)\))?/.exec(a.transform ?? ''); if (at) { x.translate(Number(at[1]), Number(at[2])); x.rotate((Number(at[3]) || 0) * Math.PI / 180); }
    if (e.tagName === 'g' || e === root) { const on = Object.fromEntries(HANDED.filter((k) => k in a).map((k) => [k, a[k]])); for (const k of e.children) walk(k, on); } else {
      const fill = a.fill !== 'none', stroke = a.stroke && a.stroke !== 'none';
      x.fillStyle = a.fill ?? '#000'; x.strokeStyle = a.stroke ?? '#000'; x.lineWidth = a['stroke-width'] ?? 1; if (a['stroke-dasharray'] && a['stroke-dasharray'] !== 'none') x.setLineDash(a['stroke-dasharray'].split(' ').map(Number));
      if (e.tagName === 'text') {
        x.font = `${a['font-weight'] ?? 400} ${a['font-size'] ?? 10}px ${FONT}`; x.textAlign = { start: 'left', middle: 'center', end: 'right' }[a['text-anchor'] ?? 'start']; x.textBaseline = a['dominant-baseline'] ? 'middle' : 'alphabetic';
        if (stroke) x.strokeText(a.text ?? '', a.x ?? 0, a.y ?? 0);
        x.fillText(a.text ?? '', a.x ?? 0, a.y ?? 0);
      } else {
        const p = new Path2D(e.tagName === 'path' ? a.d ?? '' : undefined);
        if (e.tagName === 'rect') p.rect(a.x ?? 0, a.y ?? 0, a.width === '100%' ? w : a.width, a.height === '100%' ? h : a.height); else if (e.tagName !== 'path') p.ellipse(a.cx ?? 0, a.cy ?? 0, a.rx ?? a.r, a.ry ?? a.r, 0, 0, 7);
        if (fill) { const k = x.globalAlpha; x.globalAlpha *= a['fill-opacity'] ?? 1; x.fill(p); x.globalAlpha = k; }
        if (stroke) x.stroke(p);
      }
    }
    x.restore();
  };
  walk(root, {});
}

// module(): the engine; stage: the element the game's canvas lies in; on(): the option; calm(): the player wants less motion; flat: draw on canvases (paint).
// The element's takes(x, y), for touch.js: whether a tap at this place of the page is ours.
export function mountMatchView({ module, stage, canvas, on, t, onLanguage = () => {}, log = () => {}, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, flat = false }) {
  const $ = (q) => stage.querySelector(q), button = $('#matchview-open'), box = $('#matchview'), bar = $('#matchview-line'), [say, before] = bar.children, side = $('#matchview-side'), list = $('#matchview-events'), score = $('#matchview-score');
  // Where something is drawn: at, the element on the page; root, the SVG with its nodes (flat: beside the page, painted on a canvas in its place).
  const surface = (id) => {
    const e = $(id), c = flat && document.createElement('canvas');
    if (!c) return { at: e, root: e };
    c.id = e.id; c.setAttribute('class', e.getAttribute('class') ?? ''); c.setAttribute('aria-hidden', 'true'); e.replaceWith(c);
    return { at: c, root: document.createElementNS(SVG, 'svg') };
  };
  const grassy = surface('#matchview-pitch'), pitch = grassy.at, sheet = grassy.root, charts = [surface('#matchview-attacks'), surface('#matchview-shots')], ruler = document.createElement('canvas'), g = ruler.getContext('2d'), pace = new Pace();
  // g only measures words, and in the page, never shown: on a phone a canvas outside of it measures them narrower than the page draws them, and the end of a line was cut off (C650).
  ruler.style.display = 'none'; box.append(ruler);
  let unseen = 0, area = null, barSize = null, parts = {}, wanted = true, full = false, early = null, earlier = '', played = false, holding = false, waiting = false, open = false, five = null, match = null, kicks = false, shown = false, there = false, notes = null, picture = null, figures = null, frame = 0, was = 0, seen = 0, stillAt = 0, names = 0, players = [], told = -1, place = '', kit = null, drawn = '', gone = false, hold = null, spot = null, heard = [];
  // The layers of the pitch: the grass with its lines, the men, the name of the one with the ball, the dark between the main moments, the ball. g only measures words.
  const grass = node('g', sheet), play = node('g', sheet), past = node('path', play, TRAIL), next = node('path', play, TRAIL), looks = node('g', play), team = node('g', play), label = node('text', play, { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': FONT, 'font-weight': 650, 'paint-order': 'stroke', stroke: INK, 'stroke-width': 3.5, 'stroke-linejoin': 'round', fill: '#fff' });
  const dark = node('rect', sheet, { width: '100%', height: '100%', fill: 'rgb(5,12,10)' }), ball = node('g', sheet), shade = node('ellipse', ball, { fill: '#000', 'fill-opacity': 0.5 }), disc = node('circle', ball, { fill: '#fff', stroke: INK });
  const discs = new Map();
  const view = () => new DataView(globalThis.wasmMemory.buffer);
  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const style = (el, o) => Object.assign(el.style, Object.fromEntries(Object.entries(o).map(([k, n]) => [k, typeof n === 'number' ? `${n}px` : n])));

  const words = () => { button.textContent = t('2D Match'); button.setAttribute('aria-pressed', String(shown || waiting)); box.setAttribute('aria-label', t('2D Match')); place = drawn = ''; };

  function record(on) {
    const at = module()?._rt_web_match_record?.(on ? 1 : 0);
    if (!on || !at) { notes = picture = figures = early = null; earlier = ''; return Boolean(at); }
    notes = new MatchNotes(() => globalThis.wasmMemory, at >>> 0, entry);
    if (!notes.right) { log('page: the match notes are of another version'); notes = null; return false; }
    picture = new MatchPicture(notes); figures = new MatchFigures(notes); names = 0; players = []; drawn = ''; area = early = null; earlier = '';
    return true;
  }

  // The commentary: what the game's own bar has now, its words and its colours, and small below it the line before. Between two lines the game draws
  // no bar: dark then, with the line before alone.
  let line = '', last = '', sign = '';
  // A line of the game that the pitch is not at yet: it is shown when its move begins (matchplay.js, patient).
  const late = () => Boolean(picture?.patient && notes.lines > picture.said) || goalNext() || Boolean(picture?.reads && notes.lines > picture.said);
  // The line kept back is a goal's: it comes with the ball in the net, and until then the bar keeps the line before (stays: its words, its colours and the one below it).
  const goalNext = () => Boolean((picture?.patient || picture?.holds) && notes.lines > picture.said && scores(notes, picture.said));
  // The last lines as the game's bar had them: for when the game is at the next one already and ours is still to be read (after a pause two can be told at once), a goal's until the next one comes.
  let bars = [];
  const goalNow = () => (notes.lines > picture?.said && (picture.patient || picture.reads) && bars.find((l) => l.line === picture.said - 1 && (l.goal || picture.wall - picture.sayAt < picture.least))) || null;
  let stays = null, stood = false;                         // stood: the match was paused at the last picture
  function speak(v) {
    const top = v.getUint32(TOP, true), k = v.getInt32(top + 0x14 + 64, true);
    if (k < 0 || k >= 1200) return;
    const w = v.getUint32(DISPLAY, true) + WIDGETS + k * WIDGET, flags = v.getUint32(w + 0x0c, true), back = v.getUint16(w + 0x72, true), fore = v.getUint16(w + 0x78, true);
    let e = w + 0x80;
    while (e < w + WIDGET && v.getUint8(e)) e++;
    const own = () => latin.decode(new Uint8Array(v.buffer, w + 0x80, e - w - 0x80).slice()).replace(/\s+/g, ' ').replace(/ !/g, '!').trim();
    if (flags & 1 && notes?.lines && bars.at(-1)?.line !== notes.lines - 1) { const line = notes.lines - 1, l = notes.line(line), text = own(); if (l.text === text) bars = [...bars.slice(-5), { line, text, back, fore, flags, goal: l.event > 0 && kindOf(notes.event(l.event - 1).id) === 'G' }]; }
    const goal = goalNow(), wait = goal ?? (goalNext() ? stays : null);
    const text = wait ? wait.text : flags & 1 && !late() ? own() : '', [wide, high] = barSize ??= [bar.clientWidth, bar.clientHeight], now = [text, wait?.back ?? back, wait?.fore ?? fore, (wait ?? { flags }).flags & 0x1000, wide, high].join();
    if (now === sign) return;
    sign = now;
    if (text !== line) { if (line) last = line; line = text; }
    if (wait && !goal) last = wait.last; else if (text) stays = { text, back: wait?.back ?? back, fore: wait?.fore ?? fore, last };
    // As large as it fits: one row, or two where the bar is high enough.
    const two = high >= 36, most = two ? high * 0.42 : high * 0.6, room = wide - 16;
    g.save(); g.font = `700 100px ${FONT}`; const long = g.measureText(text).width / 100; g.restore();
    set(say, text); set(before, two || !text ? last : '');
    const letters = Math.max(9, Math.min(most, room / Math.max(1, long)));
    style(say, { fontSize: letters });
    // What the page drew has the last word: a phone may draw the letters wider than they measure.
    if (text && say.scrollWidth > say.clientWidth) style(say, { fontSize: Math.max(9, letters * say.clientWidth / say.scrollWidth * 0.995) });
    style(before, { fontSize: Math.max(9, Math.min(13, high * 0.21)) });
    // At a goal the game swaps the two colours ten times a second (its flag 0x1000), so the bar here flashes with it. With less motion it keeps the first pair, with a frame.
    const flash = Boolean(text && (wait ?? { flags }).flags & 0x1000), still = flash && calm();
    if (!still || !bar.classList.contains('still')) { bar.style.setProperty('--back', css(rgb(wait?.back ?? back))); bar.style.setProperty('--ink', css(rgb(wait?.fore ?? fore))); }
    bar.classList.toggle('quiet', !text); bar.classList.toggle('flash', flash); bar.classList.toggle('still', still);
  }

  // The view between the game's tabs, or over the whole page; the button at the foot of the game's side bar, as wide as those over it.
  function lay(o) {
    const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect(), size = module()?._rt_web_picture?.() ?? 0, k = c.width / (size >>> 16 || 1280), q = c.height / (size & 0xffff || 800);
    const key = [c.left, c.top, c.width, c.height, s.left, s.top, s.width, s.height, devicePixelRatio * 100, o.x1, o.x2, o.top, o.bottom, o.like.x1, o.like.x2, o.like.ink, full].map((n) => Math.round(n)).join();
    if (key === place) return;
    place = key; area = barSize = null;
    const left = c.left - s.left, top = c.top - s.top, b = o.like, high = (b.y2 - b.y1 + 1) * q, w = (o.x2 - o.x1) * k, h = (o.bottom - o.top) * q;
    style(box, full ? { left: 0, top: 0, width: s.width, height: s.height } : { left: left + o.x1 * k, top: top + o.top * q, width: w, height: h });
    const H = full ? s.height : h, W = full ? s.width : w, foot = Math.max(27, Math.min(full ? 44 : 62, H * (full ? 0.1 : 0.122)));
    const tall = full && H > W;              // upright: the pitch over the whole width, below it the line, the score and the events
    box.classList.toggle('tall', tall);
    box.classList.toggle('full', full); box.classList.toggle('narrow', !full && w < 420); box.classList.toggle('small', !full && (w < 760 || h < 340));
    style(box, { gridTemplateRows: tall ? `${W / 1.5}px ${foot}px minmax(0, 1fr)` : `minmax(0, 1fr) ${foot}px`, fontSize: Math.max(9, Math.min(13, tall ? W / 28 : full ? H / 30 : h / 26)), gridTemplateColumns: tall ? 'minmax(0, 1fr)' : full ? `minmax(0, 1fr) ${Math.min(W * 0.72, (H - foot - 4) * 1.6)}px` : w < 420 ? 'minmax(0, 1fr)' : 'minmax(0, 0.69fr) minmax(0, 0.31fr)' });
    style(button, { left: left + b.x1 * k, width: (b.x2 - b.x1 + 1) * k, height: high, top: top + c.height - high - b.x1 * k, fontSize: 11.6 * k });
    button.style.setProperty('--edge', `${Math.max(1, 1.5 * k)}px`);
    button.style.setProperty('--off', css(rgb(b.ink)));
  }

  // Which match the screen shows: its entry, and the game's date (visitend.js TODAY), for an entry's memory can be used again.
  const entry = (v) => v.getUint32(v.getUint32(TOP, true) + 0x14, true), which = () => { const v = view(); return `${entry(v)} ${v.getUint32(0xae2c90, true)}`; };

  // A penalty shoot-out (engine +0x8eb3, run_match_steps 0x6b9b0a; the engine at the entry's +0x57) takes about one step a kick, too few
  // to draw: from its start on the usual screen has the rest of the match.
  const shootOut = () => { const v = view(), e = v.getUint32(entry(v) + 0x57, true); return e !== 0 && v.getUint8(e + 0x8eb3) !== 0; };
  // Commentary Speed as the match has it: a byte at +0x2db0 of the match object, which is the engine's +0x8f7a (0x6b55f5, 0x6d8bc7): Fastest 10, Faster 15, Very Fast 20.
  const speed = (v) => { const e = v.getUint32(entry(v) + 0x57, true), m = e && v.getUint32(e + 0x8f7a, true); return m ? v.getUint8(m + 0x2db0) : 100; };
  const halfTime = (v, state) => { const e = v.getUint32(entry(v) + 0x57, true); return e !== 0 && isHalfTime(state, v.getUint16(e + 0x8ed0, true), v.getUint16(e + 0x8ed4, true)); };
  const stopped = (v) => [3, 5].includes(v.getInt32(v.getUint32(TOP, true) + 0x1c, true));

  // Paused, by the player or a friend: how many have the match paused (the live block, entry +0x5b, its byte +0x108, which the live step asks at 0x6b5657; quick_result.c has the same). Not half time and the like, where the game stands by itself.
  const paused = (v) => { const live = v.getUint32(entry(v) + 0x5b, true); return live !== 0 && v.getInt32(v.getUint32(TOP, true) + 0x1c, true) === 4 && v.getUint8(live + 0x108) !== 0; };

  function look() {
    if (gone) return;
    const active = on() && typeof module()?._rt_web_match_record === 'function', now = active && onMatchScreen(module());
    if (!active && notes) record(false);
    if (now && match !== which()) { match = which(); wanted = true; kicks = full = open = false; hold = spot = null; heard = []; line = last = sign = ''; stays = null; bars = []; record(false); }         // another match: from above again, and nothing of the last one
    if (now && !notes && !record(true)) return;
    const v = now ? view() : null, state = now ? v.getInt32(v.getUint32(TOP, true) + 0x1c, true) : 0;
    // Nothing noted yet (switched on, or the page opened, in a pause): the men stand where the engine has them, until the match goes on.
    if (now && !notes.ticks) {
      const e = standing(v, entry(v)), all = e?.tick && [...e.tick.cells], key = e?.tick && e.tick.cells.size > 13 ? JSON.stringify([all, e.tick.ball, e.tick.holder]) : '';
      played = Boolean(e);
      if (key !== earlier) { earlier = key; early = key ? e : null; if (early) picture.stand(e.tick); else picture.standing = null; players = []; drawn = ''; }
    } else if (earlier) { earlier = ''; early = null; players = []; drawn = ''; }
    if (now && !kicks && shootOut()) kicks = !wanted || !(hold ??= kicksHold())(picture.owes, picture.wall, state);
    const half = now && halfTime(v, state);
    // Back from Tactics or Penalty Takers the stop has no commentary bar: the pitch stands where it was, while a goal is still to be played out, and at half time.
    const here = now && (notes.ticks > 0 || played) && !kicks, o = here ? overview(v) ?? (state === 3 && (picture.owes || half) && v.getInt32(v.getUint32(TOP, true) + 0x24, true) === OVERVIEW ? spot : null) : null, some = Boolean(o);
    if (o) spot = o;
    if (some !== there) { there = some; button.hidden = !some; }
    if (full && (!there || stopped(v) || menuOpen(v))) full = false;
    if (there) { kit = kits(o.clubs); five = o.five; lay(o); }
    if (now && !late() && !picture.flies(Infinity)) figures.read(matchRecord(v, entry(v)));
    if (there) { count(); board(o); }
    // Before the kick-off no man is placed: the usual screen stays, with our button, lit when the match will open on the pitch; a press changes that.
    const show = there && wanted && (notes.ticks > 0 || Boolean(early) || half), waits = there && wanted && !show;
    if (waits !== waiting) { waiting = waits; words(); }
    // Away by the player's own wish (the usual screen, another tab): how many lines had been told by when. What was told there is not played again on the way back.
    if (now && !show && notes.ticks && (!wanted || v.getInt32(v.getUint32(TOP, true) + 0x24, true) !== OVERVIEW)) { picture.notes.read(); heard.push([performance.now(), notes.lines]); }
    if (show && !shown && heard.length) { const t = performance.now(), last = heard.findLast(([at]) => at < t - 1000); if (last) picture.back(last[1], t - heard[0][0] > 6000); heard = []; }
    // Half time: they run off, or are gone when the player comes to the pitch only now.
    if (half) picture.leave(!(show && shown));
    if (show !== shown) {
      shown = show;
      box.hidden = !shown; barSize = null;
      words();
      if (o) lay(o);
      if (!shown) full = false;
      // Nothing was drawn for a while before the view went away (another tab, and a question of the game in it): the same as in tick(), on the way back. Away by the player's own wish is `heard`.
      if (!shown) unseen = seen && performance.now() - seen > 1000 ? (performance.now() - seen) / 1000 : 0;
      else if (unseen) { picture.missed(unseen); unseen = 0; }
      if (shown) { stood = false; was = seen = 0; frame ||= requestAnimationFrame(tick); }
    }
    numbers(v);
    if (shown) { speak(v); figure(); }
  }

  button.addEventListener('click', () => {
    wanted = !wanted;
    look();
    canvas.focus({ preventScroll: true });                   // the keys stay the game's
  });
  onLanguage(words);
  words();
  const clock = setInterval(look, 300);

  // A press on the pitch: large, and back. What is under the view must not get a press, a drag or the wheel: touch.js asks over() where a touch begins and takes() at a
  // tap; a mouse's press is held back here with all that follows it until its release, wherever that is. A press that began on the game stays the game's, its release on the
  // pitch too. Large, the view takes every press itself, for the game's buttons under it cannot be seen.
  const inside = (el, x, y) => { const r = el.getBoundingClientRect(); return x >= r.left && x < r.right && y >= r.top && y < r.bottom; }, over = (x, y) => shown && box.style.visibility !== 'hidden' && inside(box, x, y);
  const grow = () => { const v = view(); full = !full && !stopped(v); look(); };
  function takes(x, y) { if (!over(x, y)) return false; if (inside(pitch, x, y)) grow(); return true; }
  const held = new Set(), ends = new AbortController(), press = { capture: true, signal: ends.signal }, keep = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  addEventListener('mousedown', (e) => {
    held.delete(e.button);
    if (!e.isTrusted || e.target !== canvas || !over(e.clientX, e.clientY)) return;
    keep(e); held.add(e.button);
    canvas.focus({ preventScroll: true });
  }, press);
  addEventListener('mousemove', (e) => { if (!e.buttons) held.clear(); else if (e.isTrusted && held.size) keep(e); }, press);
  addEventListener('mouseup', (e) => {
    if (!e.isTrusted || !held.delete(e.button)) return;
    keep(e);
    if (e.button === 0 && !e.ctrlKey && e.target === canvas && over(e.clientX, e.clientY) && inside(pitch, e.clientX, e.clientY)) grow();
  }, press);
  addEventListener('wheel', (e) => { if (e.isTrusted && e.target === canvas && over(e.clientX, e.clientY)) keep(e); }, { ...press, passive: false });
  box.addEventListener('click', (e) => { if (full && inside(pitch, e.clientX, e.clientY)) grow(); });

  // The list of the events with more than there is room for: a press anywhere on it, or on its head, opens and closes it. It takes its own presses and its own scrolling (the style sheet).
  const head = $('#matchview-events-name');
  for (const el of [list, head]) el.addEventListener('click', (e) => { e.stopPropagation(); if (!list.classList.contains('press')) return; open = !open; events(); canvas.focus({ preventScroll: true }); });

  function tick(now) {
    frame = 0;
    if (!shown || !picture) return;
    const had = pace.gap, less = seen ? pace.frame(now - seen) : pace.gap, gap = picture.brief ? less : Math.min(less, CALM);
    if (less !== had) log(`page: the 2D match is drawn ${less ? `every ${gap} ms: late frames (a busy or slow machine)` : 'at the full rate again'}`);
    if (seen && now - seen > 1000) picture.missed((now - seen) / 1000);
    seen = now;
    const v = view(), menu = menuOpen(v), under = menu ? 'hidden' : '';       // out of the way of the game's menu
    if (box.style.visibility !== under) box.style.visibility = under;
    if (!onMatchScreen(module()) || v.getInt32(v.getUint32(TOP, true) + 0x14 + 16, true) !== OVERVIEW || (full && (menu || stopped(v)))) { look(); if (!shown) return; }       // another tab, at once
    speak(v);
    // A weak machine: the line at once all the same, the pitch less often (matchplay.js Pace).
    if (gap && was && now - was < gap - 8) { frame = requestAnimationFrame(tick); return; }
    let dt = was ? Math.min(gap ? 0.25 : 0.1, (now - was) / 1000) : 0;
    was = now;
    picture.brief = mainOnly(speed(v)); picture.calmly = calm(); picture.hasty = speed(v) < 90;
    picture.patient = !picture.brief && !picture.hasty && !picture.calmly && !menu && module()._rt_web_match_hold?.(holding ? 1 : 0) === 1;
    const stands = paused(v); if (stands) dt = 0;              // pause is pause: nothing on the pitch moves (the owner, 2 January 2027)
    // Not at Very Fast: the original leaves out every pause there (0x6b5686), ours too, so the match cannot wait and the bar would fall behind.
    picture.holds = !picture.patient && speed(v) !== 20 && !picture.calmly && !menu && module()._rt_web_match_hold?.(holding ? 1 : 0) === 1;
    for (; dt > 0.1; dt -= 0.05) picture.frame(0.05);
    const net = picture.goals; if (!stands || !stood) picture.frame(dt); stood = stands;
    if (net !== picture.goals) look();                         // in the net: the score at once
    const waits = (waitsFor(speed(v)) || picture.holds) && !calm() && !menu && picture.plays;
    if (waits || holding) module()._rt_web_match_hold?.(waits ? 1 : 0);
    holding = waits;
    if (names !== picture.match) { names = picture.match; players = []; told = -1; }
    // Less motion: a still picture at each line, and every few seconds while the match says nothing.
    const lines = picture.delays.length + picture.skipped;
    if (!calm() || lines !== told || now > stillAt) { stillAt = now + 3000; told = lines; draw(); }
    frame = requestAnimationFrame(tick);
  }

  // The notes have who was on the pitch since they began. Who left it before, and who has only just come on, is on the game's team sheet: asked again until the notes have him.
  const man = (id) => {
    if (players[id]) return players[id];
    const m = early ? early.men[id] : notes.player(id);
    return m.name && m.number ? players[id] = m : m.name ? m : standing(view(), entry(view()))?.men[id] ?? m;
  };

  // Large: the two clubs with their goals, and the minute, as the game's own score bar and side bar have them.
  function board(o) {
    for (const [i, s] of ['home', 'away'].entries()) {
      const row = $(`#matchview-${s}`), c = o.clubs[i];
      set(row.children[0], c.text.trim()); set(row.children[1], String((figures?.score ?? o.goals)[i] ?? ''));
      style(row, { background: css(rgb(c.back)), color: css(rgb(c.ink)) });
    }
    set($('#matchview-minute'), o.minute);
  }

  // The score as the pitch has it (matchstats.js goal): with two numbers in the game's bar, and notes of the match. Otherwise the game's own.
  const count = () => (spot?.goals.length === 2 && notes?.ticks && picture && figures ? figures.goal(picture, spot.goals) : null);
  // Over the two numbers of the game's score bar, all the time that the pitch is there, so that they look the same before and after the game's own have changed.
  let scored = '';
  function numbers(v) {
    const on = shown && !full && !menuOpen(v) ? figures.score : null;
    if (score.hidden !== !on) score.hidden = !on;
    if (!on) { scored = ''; return; }
    const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect(), size = module()?._rt_web_picture?.() ?? 0, k = c.width / (size >>> 16 || 1280), q = c.height / (size & 0xffff || 800), key = [on, c.left, c.top, c.width, c.height, s.left, s.top, ...spot.cells.flatMap((w) => [w.x1, w.y1, w.x2, w.y2, w.back, w.ink])].join();
    if (key === scored) return;
    scored = key;
    spot.cells.forEach((w, i) => { const e = score.children[i], h = (w.y2 - w.y1 + 1 - 2 * EDGE) * q; set(e, String(on[i])); style(e, { left: c.left - s.left + (w.x1 + EDGE) * k, top: c.top - s.top + (w.y1 + EDGE) * q, width: (w.x2 - w.x1 + 1 - 2 * EDGE) * k, height: h, fontSize: h * 0.5, background: css(rgb(w.back)), color: css(rgb(w.ink)) }); });
  }

  // The figures at the right. Drawn when something of them, the place or the language is another.
  function figure() {
    const r = figures?.record, r0 = side.getBoundingClientRect(), key = [figures?.sign, figures?.soon.length, r?.five ? five : null, figures?.shots.length, r0.width, r0.height, full, kit?.map((k) => k.disc)].join();
    if (!r || key === drawn || !r0.width) return;
    if (!drawn) parts = {};
    drawn = key;
    // Each part when its own is another: the minute alone changes nothing of them, and a weak machine needs the time for the match.
    const where = [r0.width, r0.height, full, kit.map((k) => k.disc)].join(), other = (part, ...of) => { const now = JSON.stringify([where, of]); if (parts[part] === now) return false; parts[part] = now; return true; };
    for (const [id, two, unit] of [['five', r.five ? five ?? r.five : null, '%'], ['tries', r.shots, '']]) {
      const el = $(`#matchview-${id}`), [a, b] = two ?? [0, 0], [home, both, away] = el.lastElementChild.children;
      el.style.visibility = two ? '' : 'hidden';
      set(home, `${a}${unit}`); set(away, `${b}${unit}`);
      [...both.children].forEach((s, i) => style(s, { width: `${a + b ? 100 * two[i] / (a + b) : 50}%`, background: kit[i].disc, opacity: a + b ? '1' : '0.25' }));
    }
    if (other('events', figures.events)) events();
    if (full && !box.classList.contains('tall')) return;
    if (other('attacks', figures.bars)) chart(attacks, charts[0]);
    if (other('shots', figures.shots)) chart(shots, charts[1]);
  }

  // As many as there is room for (matchstats.js kept), the newest first, and then how many more there are: a press on the list shows them all, to scroll, and the next one the few again. A long name is cut short, never what stands after it.
  function events() {
    const rows = (list, more) => list.map((e) => {
      const li = document.createElement('li'), c = document.createElement('i'), m = document.createElement('b'), n = document.createElement('span'), w = document.createElement('em');
      m.textContent = e.minute ? `${e.minute}'` : ''; c.style.background = kit[e.side].disc;
      n.textContent = `${man(e.id).name}${e.what === 'sub' && e.off !== null && man(e.off).name ? ` / ${man(e.off).name}` : ''}`; w.textContent = WORDS[e.what] ?? '';
      li.dataset.what = e.what;
      li.append(m, c); li.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 16 16" aria-hidden="true">${MARKS[e.what]}</svg>`); li.append(n, w);
      return li;
    }).concat(more ? [Object.assign(document.createElement('li'), { className: 'more', textContent: t('+ {n} more', { n: more }) })] : []);
    const all = figures.events.filter((e) => man(e.id).name), down = list.scrollTop;
    list.replaceChildren(...rows(all.slice(0, 1), 0));
    const one = list.firstElementChild?.getBoundingClientRect().height, few = kept(all, one ? Math.max(1, Math.floor((list.clientHeight + 1) / one)) : all.length);
    if (!few.more) open = false;
    list.replaceChildren(...rows(open ? all : few.rows, open ? 0 : few.more));
    list.classList.toggle('press', Boolean(few.more)); list.classList.toggle('open', open); head.setAttribute('aria-expanded', String(open)); head.dataset.more = few.more ? '1' : '';
    list.scrollTop = open ? down : 0;
  }

  const size = (c) => { const q = c.getBoundingClientRect(); return [q.width, q.height]; }, chart = (draws, s) => { const [w, h] = size(s.at); draws(s.root, w, h); if (flat && w && h) paint(s.at, s.root, w, h); };

  function attacks(x, w, h) {
    if (!w) return;
    x.replaceChildren();
    const bars = figures.bars, px = Math.max(8, Math.min(11, h * 0.16)), y = (h - px - 2) / 2, one = w / bars.length, most = Math.max(8, ...bars.map(Math.abs));
    bars.forEach((d, i) => { if (!d) return; const n = Math.max(1.5, Math.abs(d) / most * (y - 1)), k = kit[d > 0 ? 0 : 1], top = d > 0 ? y - n : y; node('rect', x, { x: i * one + 0.5, y: top, width: one - 1, height: n, fill: k.disc }); if (k.dark) node('rect', x, { x: i * one + 0.9, y: top + 0.4, width: one - 1.8, height: Math.max(0, n - 0.8), fill: 'none', stroke: GREY, 'stroke-width': 0.75 }); });
    node('rect', x, { y: y - 0.5, width: w, height: 1, fill: GREY });
    for (const m of [0, 45, 90, 120]) if (m <= bars.length * 3) node('text', x, { text: m, x: m / 3 * one, y: h - px * 0.2, fill: GREY, 'font-family': FONT, 'font-size': px, 'text-anchor': m ? m === bars.length * 3 ? 'end' : 'middle' : 'start' });
  }

  function shots(x, w, h) {
    if (!w || !h) return;
    x.replaceChildren();
    const k = Math.min(w / (LENGTH + 5), h / (WIDTH + 2)), ox = (w - LENGTH * k) / 2, oy = (h - WIDTH * k) / 2, X = (v) => ox + v * k, Y = (v) => oy + v * k, r = Math.max(2.5, Math.min(4.5, k * 1.5));
    field(x, X, Y, k, k);
    for (const s of figures.shots) {
      const c = kit[s.side], at = { cx: X(s.x), cy: Y(s.y) };
      node('circle', x, { ...at, r, fill: c.disc, stroke: c.dark ? '#cfd6d2' : INK });
      if (s.goal) node('circle', x, { ...at, r: r + 2.5, fill: 'none', stroke: '#fff', 'stroke-width': 1.8 });
    }
  }

  // The pitch is a little longer than it is where there is room for it (kx > ky); its circles stay round.
  function field(to, X, Y, kx, ky) {
    for (let i = 0; i < 12; i++) node('rect', to, { x: X(i * 8.75), y: Y(0), width: 8.75 * kx + 1, height: WIDTH * ky, fill: STRIPES[i % 2] });
    const lines = node('g', to, { fill: 'none', stroke: LINES, 'stroke-width': Math.max(1, ky * 0.2) }), R = (x, y, w, h) => node('rect', lines, { x: X(x), y: Y(y), width: w * kx, height: h * ky });
    const arc = (x, r, s, e) => node('path', lines, { d: `M${x + r * Math.cos(s)} ${Y(34) + r * Math.sin(s)}A${r} ${r} 0 0 1 ${x + r * Math.cos(e)} ${Y(34) + r * Math.sin(e)}` });
    R(0, 0, LENGTH, WIDTH); R(0, 0, LENGTH / 2, WIDTH); R(0, 13.85, 16.5, 40.3); R(88.5, 13.85, 16.5, 40.3); R(0, 24.85, 5.5, 18.3); R(99.5, 24.85, 5.5, 18.3);
    node('circle', lines, { cx: X(52.5), cy: Y(34), r: 9.15 * ky }); arc(X(16.5) - 5.5 * ky, 9.15 * ky, -0.925, 0.925); arc(X(88.5) + 5.5 * ky, 9.15 * ky, 2.217, 4.066); R(-1.6, 30.34, 1.6, 7.32); R(LENGTH, 30.34, 1.6, 7.32);
  }

  function draw() {
    if (!kit) return;
    const fresh = !area; area ??= size(pitch);
    const [w, h] = area, ky = Math.min(h / 71, w / (LENGTH + 4.5)), kx = Math.min((w - 2) / (LENGTH + 4), ky * 1.08), r = Math.max(6.6, Math.min(13, 1.7 * ky)), ox = (w - LENGTH * kx) / 2, oy = (h - WIDTH * ky) / 2, X = (v) => ox + v * kx, Y = (v) => oy + v * ky;
    if (fresh) { grass.replaceChildren(); field(grass, X, Y, kx, ky); }
    const b = picture.ball, men = picture.places().map(({ id, x, y, a }) => ({ id, x: X(x), y: Y(y), x0: X(x), y0: Y(y), a, info: man(id), has: b?.who === id }));
    spread(men, r * 1.9, w, h, r);
    const holder = men.find((m) => m.has), s = Math.max(2.6, r * 0.36), from = holder ?? { x: 0, y: 0, x0: 0, y0: 0 };
    // At his feet the ball keeps clear of his number, whatever the pitch's shape.
    let bx = b ? X(b.x) + from.x - from.x0 : 0, by = b ? Y(b.y) + from.y - from.y0 : 0;
    if (holder && b) { const dx = bx - holder.x, dy = by - holder.y, d = Math.hypot(dx, dy) || 1, k = (r + s * 0.6) / d; bx = holder.x + (d > 0.1 ? dx : 1) * k; by = holder.y + dy * k; holder.a = Math.atan2(by - holder.y, bx - holder.x); }          // and he looks at it, at a set piece too
    put(play, { opacity: 1 - picture.shade });
    for (const m of men) {
      const c = kit[m.id < 20 ? 0 : 1], n = String(m.info.number || '');
      let d = discs.get(m.id);
      if (!d) { const e = node('g', team); discs.set(m.id, d = { look: node('path', looks), e, disc: node('circle', e), keeper: node('circle', e, { fill: 'none', stroke: '#3ddc97', 'stroke-width': 2.5 }), ring: node('circle', e, { fill: 'none', stroke: '#ffe14d', 'stroke-width': 2 }), number: node('text', e, { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': FONT, 'font-weight': 700 }) }); }
      put(d.disc, { r, fill: c.disc, stroke: c.dark ? '#cfd6d2' : INK });
      put(d.keeper, { r: r + 1.5, visibility: m.info.keeper ? 'inherit' : 'hidden' }); put(d.ring, { r: r + 2.5, visibility: m.has ? 'inherit' : 'hidden' });
      put(d.number, { text: n, fill: c.ink, 'font-size': r * (n.length > 1 ? 1.15 : 1.35) });
      put(d.e, { transform: `translate(${m.x.toFixed(2)} ${m.y.toFixed(2)})` });
      // Where he looks: a point at the edge of his disc, under all the discs, so that it covers no number.
      const R = r + (m.has ? 3.5 : m.info.keeper ? 2.75 : 0.5), tip = R + Math.max(5, r * 0.62), [px, py] = [R * 0.8, R * 0.6];
      put(d.look, { d: `M${tip.toFixed(1)} 0L${px.toFixed(1)} ${py.toFixed(1)}V${(-py).toFixed(1)}Z`, fill: c.disc, stroke: c.dark ? '#cfd6d2' : INK, 'stroke-linejoin': 'round', transform: `translate(${m.x.toFixed(2)} ${m.y.toFixed(2)}) rotate(${Math.round(m.a * 180 / Math.PI)})` });
      if (m.has && team.lastChild !== d.e) team.append(d.e);          // over the others
    }
    if (discs.size > men.length) { const now = new Set(men.map((m) => m.id)); for (const [id, d] of discs) if (!now.has(id)) { d.e.remove(); d.look.remove(); discs.delete(id); } }
    // A loose ball of a pause lies still: beside a man, not on his number.
    if (!holder && b && !notes.ticks) for (const m of men) { const dx = bx - m.x, dy = by - m.y, d = Math.hypot(dx, dy), far = r + s + 1; if (d < far) { bx = m.x + (d > 0.5 ? dx / d : 1) * far; by = m.y + (d > 0.5 ? dy / d : 0) * far; } }
    if (holder) name(holder, b && { x: bx, y: by }, men, r, Math.max(10, r * 1.15), w, h); else put(label, { text: '' });
    // The ball's way: from the kick to the ball, and on to where it goes once that is told, with an arrow; broken where it is in the air.
    const way = picture.way, points = (p) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
    put(past, way ? { d: points(way.past), opacity: 0.6 * way.left, 'stroke-dasharray': way.high ? '5 5' : 'none', visibility: 'inherit' } : { visibility: 'hidden' });
    if (way?.next) {
      const [[x1, y1], [x2, y2]] = way.next.slice(-2).map(([x, y]) => [X(x), Y(y)]), q = Math.atan2(y2 - y1, x2 - x1), barb = (o) => `M${x2.toFixed(1)} ${y2.toFixed(1)}l${(7 * Math.cos(q + o)).toFixed(1)} ${(7 * Math.sin(q + o)).toFixed(1)}`;
      put(next, { d: points(way.next) + barb(2.6) + barb(-2.6), opacity: 0.4, 'stroke-dasharray': way.high ? '5 5' : 'none', visibility: 'inherit' });
    } else put(next, { visibility: 'hidden' });
    put(dark, { opacity: picture.dim > 0.01 ? picture.dim : 0 });          // between the main moments (matchplay.js brief); the ball stays bright
    put(ball, { visibility: b ? 'inherit' : 'hidden', opacity: picture.dim > 0.01 ? 1 : 1 - picture.shade });
    if (b) {
      const up = b.z * ky * 0.75, q = s * (1 + Math.min(0.5, b.z * 0.06));
      put(shade, { cx: bx + up * 0.25, cy: by + 1.5, rx: q, ry: q * 0.6 }); put(disc, { cx: bx, cy: by - up, r: q });
    }
    if (flat) paint(pitch, sheet, w, h);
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
  function name(m, ball, men, r, px, w, h) {
    g.font = `650 ${px}px ${FONT}`;
    const half = g.measureText(m.info.name).width / 2 + 3, gap = r + px * 0.75 + 3;
    let best = null;
    for (const [x, y] of [[m.x, m.y - gap], [m.x, m.y + gap], [m.x + r + half + 4, m.y], [m.x - r - half - 4, m.y]]) {
      let bad = x - half < 0 || x + half > w || y - px / 2 < 0 || y + px / 2 > h ? 50 : 0;
      for (const o of men) if (o !== m && Math.abs(o.x - x) < half + r && Math.abs(o.y - y) < px / 2 + r) bad++;
      if (ball && Math.abs(ball.x - x) < half + 4 && Math.abs(ball.y - y) < px / 2 + 4) bad++;
      if (!best || bad < best.bad - (best.at === m.nameAt ? 0 : 0.5)) best = { x, y, bad };
    }
    put(label, { text: m.info.name, x: best.x, y: best.y, 'font-size': px });
  }

  // The page goes, or the game has ended (loader.js letPageGo): nothing here runs on, and nothing keeps the engine's memory.
  function dispose() {
    gone = true;
    clearInterval(clock); cancelAnimationFrame(frame); ends.abort();
    frame = 0; notes = picture = figures = early = null; earlier = ''; players = []; kit = null; shown = there = full = holding = false;
    box.hidden = button.hidden = score.hidden = true;
  }

  return { refresh: look, over, takes, dispose, get picture() { return picture; }, get notes() { return notes; }, get early() { return early; }, get figures() { return figures; }, get shown() { return shown; }, get full() { return full; }, get pace() { return pace; }, get line() { return shown ? line : null; } };
}
