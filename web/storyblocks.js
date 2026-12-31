// What the story's picture (storypicture.js) and the cover of its PDF (storydraw.js) have in common: who, when and where, the cabinet, the best of
// the career, as blocks in the picture's pixels, 1080 across; and the small tools of a layout. For the steps (ops) see storydraw.js.
import { t, tn } from './i18n.js';
import { countText, cupsText, eventText, highlightsOf, praiseOf, seasonsText, titlesText, yearsText } from './story.js';

// A text in lines no wider than max; a word that is wider by itself is cut.
export function wrap(kit, text, size, bold, max) {
  const wide = (x) => kit.measure(x, size, bold) > max, lines = [];
  let line = '';
  for (let word of kit.letters(text).split(' ')) {
    if (line && !wide(`${line} ${word}`)) { line += ` ${word}`; continue; }
    if (line) lines.push(line);
    while (word.length > 1 && wide(word)) {
      let n = word.length - 1;
      while (n > 1 && wide(word.slice(0, n))) n--;
      lines.push(word.slice(0, n)); word = word.slice(n);
    }
    line = word;
  }
  return line || !lines.length ? [...lines, line] : lines;
}
// The largest size up to size at which text is no wider than max, down to least.
export const fit = (kit, text, size, bold, max, least) => { let s = size; while (s > least && kit.measure(text, s, bold) > max) s -= 0.5; return s; };
// The markings of a pitch, faint, at the right: the middle line and the circle on it.
export const pitch = (w, h) => { const x = w * 0.8, y = h * 0.42, r = Math.min(h * 0.36, w * 0.24), k = 'rgba(255, 255, 255, 0.07)'; return [['ring', x, y, r, 1.6, k], ['line', x, 0, x, h, 1.6, k], ['dot', x, y, 3.4, k]]; };

export const WIDTH = 1080, M = 56, ROOM = WIDTH - 2 * M;
const LINE = 1.25;
export const GOLD = '#e3b341', WHITE = '#ffffff', SOFT = '#c3d3ca', FAINT = '#a3b7ab', MEDAL = '#10271c', GROUND = ['#1f4a35', '#0a120e'];

// A block of what is under one another: h, and its steps from its own top. say(): a text in lines.
export const block = () => ({ h: 0, ops: [] });
export function say(kit, b, text, size, bold, colour, { x = 0, max = ROOM, by = LINE } = {}) {
  for (const l of wrap(kit, text, size, bold, max)) { b.ops.push(['text', x, b.h + size * 0.95, l.replace(/^[\s·]+/, ''), size, bold, colour]); b.h += size * by; }
}
export const middle = (kit, x, y, text, size, bold, colour) => ['text', x - kit.measure(text, size, bold) / 2, y + size * 0.36, text, size, bold, colour];
export const moved = (ops, dx, dy) => ops.map((op) => (op[0] === 'trophy' ? ['trophy', op[1], op[2] + dx, op[3] + dy, op[4]] : op[0] === 'line' ? ['line', op[1] + dx, op[2] + dy, op[3] + dx, op[4] + dy, ...op.slice(5)] : [op[0], op[1] + dx, op[2] + dy, ...op.slice(3)]));
// The same steps, k times as large.
export const scaled = (ops, k) => ops.map((op) => {
  switch (op[0]) {
    case 'trophy': return ['trophy', op[1], op[2] * k, op[3] * k, op[4] * k];
    case 'text': return ['text', op[1] * k, op[2] * k, op[3], op[4] * k, ...op.slice(5)];
    case 'clip': return [...op.slice(0, 5).map((x) => (typeof x === 'number' ? x * k : x)), scaled(op[5], k)];
    default: return op.map((x) => (typeof x === 'number' ? x * k : x));
  }
});

export function head(kit, story, all) {
  const b = block(), name = kit.letters(story.name), clubs = [...new Map(story.chapters.map((x) => [x.club.id, x.club.name])).values()];
  say(kit, b, t('A career in Championship Manager 01/02'), 30, true, GOLD);
  b.h += 12;
  say(kit, b, name, fit(kit, name, 100, true, ROOM, 64), true, WHITE, { by: 1.08 });
  b.h += 12;
  say(kit, b, `${yearsText(story)}  ·  ${seasonsText(all.seasons)}`, 40, true, '#dbe8e0');
  b.h += 4;
  const said = clubs.join('  ·  ');
  say(kit, b, wrap(kit, said, 32, false, ROOM).length > 2 ? tn(clubs.length, { one: '{n} club', other: '{n} clubs' }) : said, 32, false, SOFT);
  const words = [all.titles ? titlesText(all.titles) : '', all.cups ? cupsText(all.cups) : ''].filter(Boolean).join('  ·  ') || praiseOf(story);
  if (words) { b.h += 16; say(kit, b, words, 44, true, GOLD); }
  return b;
}

// Every trophy that a season below shows: its name, and how often they show it: always, as the Careers screen does (what a season has that is not known
// is in neither, and cabinet() says so).
export function wonOf(story, art) {
  const won = new Map();
  for (const s of story.stops) for (const x of s.gap ? [] : s.won) { const k = `${x.id}|${x.league}`, had = won.get(k); if (had) { had.n++; had.name = x.name; } else won.set(k, { ...x, n: 1 }); }
  const rank = (x) => (art ? art.trophyOf(x, x.league).rank : x.league ? 0 : 1);
  return [...won.values()].sort((a, b) => rank(a) - rank(b) || b.n - a.n).map((x) => ({ ...x, count: `×${countText(x.n)}` }));
}
// sure: every season's cups are known; if not, and cups are counted here, a line says so.
// small: always as the list, which leaves more room for what is under it. columns, room: the list's; shelves: its rows at most, the rest is counted.
export function cabinet(kit, won, { sure = true, small = false, columns = 2, room = ROOM, shelves = 8 } = {}) {
  const b = block(), { art } = kit, noted = !sure && won.some((x) => !x.league);
  if (!won.length) return b;
  // In rows of large ones with the name under each, while there are few and no name is broken; else two columns, the name beside.
  const across = [0, 1, 2, 3, 4, 3, 3, 4, 4][won.length], wide = ROOM / (across || 1), whole = (x, size, max) => kit.letters(x.name).split(' ').every((word) => kit.measure(word, size, true) <= max);
  if (art && across && !small && won.every((x) => whole(x, 30, wide - 24))) {
    const icon = [0, 190, 170, 150, 124][across];
    for (let i = 0; i < won.length; i += across) {
      const row = won.slice(i, i + across), names = row.map((x) => wrap(kit, x.name, 30, true, wide - 24)), left = (ROOM - row.length * wide) / 2;
      // In the middle by what is drawn: a name can be wider than its trophy, or narrower.
      const spans = row.map((x, k) => { const n = kit.measure(x.count, 48, true), half = Math.max((icon + 14 + n) / 2, ...names[k].map((l) => kit.measure(l, 30, true) / 2)), at = left + (k + 0.5) * wide; return { n, at, half }; });
      const aside = ROOM / 2 - (spans[0].at - spans[0].half + spans.at(-1).at + spans.at(-1).half) / 2;
      row.forEach((x, k) => {
        const n = spans[k].n, at = spans[k].at + aside, from = at - (icon + 14 + n) / 2;
        b.ops.push(['trophy', art.trophyOf(x, x.league), from, b.h, icon], ['text', from + icon + 14, b.h + icon / 2 + 17, x.count, 48, true, GOLD]);
        names[k].forEach((l, j) => b.ops.push(middle(kit, at, b.h + icon + 26 + j * 35, l, 30, true, WHITE)));
      });
      b.h += icon + 12 + Math.max(...names.map((l) => l.length)) * 35 + 22;
    }
    b.h -= 22;
    if (noted) { b.h += 16; say(kit, b, t("Not every season's cups are known"), 28, false, FAINT); }
    return b;
  }
  const icon = art ? 64 : 0, col = (room - 28 * (columns - 1)) / columns, most = won.length > shelves * columns ? shelves * columns - 1 : won.length, shown = won.slice(0, most), rows = Math.ceil(shown.length / columns);
  for (let i = 0; i < rows; i++) {
    const cells = Array.from({ length: columns }, (_, k) => shown[i + k * rows]).filter(Boolean).map((x) => { const n = kit.measure(x.count, 36, true); return { x, n, lines: wrap(kit, x.name, 28, true, col - icon - (icon ? 14 : 0) - n - 12) }; });
    const h = Math.max(icon + 8, ...cells.map((c) => c.lines.length * 33 + 10));
    cells.forEach(({ x, n, lines }, k) => {
      const left = k * (col + 28);
      if (art) b.ops.push(['trophy', art.trophyOf(x, x.league), left, b.h + (h - icon) / 2, icon]);
      lines.forEach((l, j) => b.ops.push(['text', left + icon + (icon ? 14 : 0), b.h + h / 2 + (j - (lines.length - 1) / 2) * 33 + 10, l, 28, true, WHITE]));
      b.ops.push(['text', left + col - n, b.h + h / 2 + 13, x.count, 36, true, GOLD]);
    });
    b.h += h;
  }
  if (shown.length < won.length) { b.h += 4; say(kit, b, tn(won.length - shown.length, { one: 'and {n} more trophy', other: 'and {n} more trophies' }), 28, false, FAINT); }
  if (noted) { b.h += 8; say(kit, b, t("Not every season's cups are known"), 28, false, FAINT); }
  return b;
}

export function best(kit, story, most) {
  const b = block(), lines = highlightsOf(story, kit.art).slice(0, most);
  for (const { years, text } of lines) {
    const x = 26;
    b.ops.push(['dot', 7, b.h + 21, 6, GOLD]);
    say(kit, b, years ? `${text} (${years})` : text, 30, false, WHITE, { x, max: ROOM - x });
    b.h += 8;
  }
  return b;
}
