// The one picture of a career's story, to send in a chat: a phone shows it there about 390 pixels wide, so it is 1080 wide, never more than twice
// as high as it is wide, and no letter in it is smaller than SMALLEST (10 of those 390 pixels' own). What it has no room for is the PDF's
// (storydraw.js), which has everything. As drawing steps in the picture's own pixels, like storydraw.js's: storyfile.js paints them.
//
// From the top: who, when and where; the cabinet, each trophy once with its name and how often; a short line for every season, its cups
// as pictures only; the best of the career. The first of FORMS that is no higher than TALLEST.
// Where even two columns are too short the seasons that stood out stay and a line says how many more there are: never one left out
// without a word, never smaller letters.
import { SITE } from './sharing.js';
import { t, tn } from './i18n.js';
import { fit, pitch, wrap } from './storydraw.js';
import { chapterYears, countText, cupsText, eventText, halfText, highlightsOf, placeText, praiseOf, seasonsText, titlesText, totalsOf, yearsText } from './story.js';

export const WIDTH = 1080, TALLEST = 2160, SMALLEST = 28;
const M = 56, ROOM = WIDTH - 2 * M, LINE = 1.25;
const GOLD = '#e3b341', WHITE = '#ffffff', SOFT = '#c3d3ca', FAINT = '#a3b7ab', RAIL = '#2c4a3a', RAISED = '#1a2c22', MEDAL = '#10271c';

// A block of what is under one another: h, and its steps from its own top. say(): a text in lines.
const block = () => ({ h: 0, ops: [] });
function say(kit, b, text, size, bold, colour, { x = 0, max = ROOM, by = LINE } = {}) {
  for (const l of wrap(kit, text, size, bold, max)) { b.ops.push(['text', x, b.h + size * 0.95, l.replace(/^[\s·]+/, ''), size, bold, colour]); b.h += size * by; }
}
const middle = (kit, x, y, text, size, bold, colour) => ['text', x - kit.measure(text, size, bold) / 2, y + size * 0.36, text, size, bold, colour];
export const moved = (ops, dx, dy) => ops.map((op) => (op[0] === 'trophy' ? ['trophy', op[1], op[2] + dx, op[3] + dy, op[4]] : op[0] === 'line' ? ['line', op[1] + dx, op[2] + dy, op[3] + dx, op[4] + dy, ...op.slice(5)] : [op[0], op[1] + dx, op[2] + dy, ...op.slice(3)]));

function head(kit, story, all) {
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

// Every trophy that a season below shows: its name, and how often it was won (not said of a cup while some season's cups are not known).
function wonOf(story, art) {
  const won = new Map();
  for (const s of story.stops) for (const x of s.gap ? [] : s.won) { const k = `${x.id}|${x.league}`, had = won.get(k); if (had) { had.n++; had.name = x.name; } else won.set(k, { ...x, n: 1 }); }
  const rank = (x) => (art ? art.trophyOf(x, x.league).rank : x.league ? 0 : 1);
  return [...won.values()].sort((a, b) => rank(a) - rank(b) || b.n - a.n).map((x) => ({ ...x, count: x.league || story.sure ? `×${countText(x.n)}` : '' }));
}
const SHELVES = 8;                                   // rows of the cabinet as a list, at most
// small: always as the list, which leaves more room for the seasons.
function cabinet(kit, won, small = false) {
  const b = block(), { art } = kit;
  if (!won.length) return b;
  // In rows of large ones with the name under each, while there are few and no name is broken; else two columns, the name beside.
  const across = [0, 1, 2, 3, 4, 3, 3, 4, 4][won.length], wide = ROOM / (across || 1), whole = (x, size, max) => kit.letters(x.name).split(' ').every((word) => kit.measure(word, size, true) <= max);
  if (art && across && !small && won.every((x) => whole(x, 30, wide - 24))) {
    const icon = [0, 190, 170, 150, 124][across];
    for (let i = 0; i < won.length; i += across) {
      const row = won.slice(i, i + across), names = row.map((x) => wrap(kit, x.name, 30, true, wide - 24)), left = (ROOM - row.length * wide) / 2;
      row.forEach((x, k) => {
        const n = kit.measure(x.count, 48, true), at = left + (k + 0.5) * wide, from = at - (icon + (n ? 14 + n : 0)) / 2;
        b.ops.push(['trophy', art.trophyOf(x, x.league), from, b.h, icon], ['text', from + icon + 14, b.h + icon / 2 + 17, x.count, 48, true, GOLD]);
        names[k].forEach((l, j) => b.ops.push(middle(kit, at, b.h + icon + 26 + j * 35, l, 30, true, WHITE)));
      });
      b.h += icon + 12 + Math.max(...names.map((l) => l.length)) * 35 + 22;
    }
    b.h -= 22;
    return b;
  }
  const icon = art ? 64 : 0, col = (ROOM - 28) / 2, most = won.length > SHELVES * 2 ? SHELVES * 2 - 1 : won.length, shown = won.slice(0, most), rows = Math.ceil(shown.length / 2);
  for (let i = 0; i < rows; i++) {
    const cells = [shown[i], shown[i + rows]].filter(Boolean).map((x) => { const n = kit.measure(x.count, 36, true); return { x, n, lines: wrap(kit, x.name, 28, true, col - icon - (icon ? 14 : 0) - n - 12) }; });
    const h = Math.max(icon + 8, ...cells.map((c) => c.lines.length * 33 + 10));
    cells.forEach(({ x, n, lines }, k) => {
      const left = k * (col + 28);
      if (art) b.ops.push(['trophy', art.trophyOf(x, x.league), left, b.h + (h - icon) / 2, icon]);
      lines.forEach((l, j) => b.ops.push(['text', left + icon + (icon ? 14 : 0), b.h + h / 2 + (j - (lines.length - 1) / 2) * 33 + 10, l, 28, true, WHITE]));
      b.ops.push(['text', left + col - n, b.h + h / 2 + 13, x.count, 36, true, GOLD]);
    });
    b.h += h;
  }
  if (shown.length < won.length) { b.h += 4; say(kit, b, tn(won.length - shown.length, { one: 'and {n} more trophy: in the PDF', other: 'and {n} more trophies: in the PDF' }), 28, false, FAINT); }
  return b;
}

// ---- The seasons ----

const FORMS = [{ columns: 1, words: true }, { columns: 1, words: false }, { columns: 2, words: false }];
const YEAR = 142, CHIP = 56;
const cupsOf = (s) => s.won.filter((x) => !x.league);
// The words of a season's line: in full with its league, or short under a line that names the league.
const wordsOf = (s, full) => [s.champion ? [t('Champions'), full ? s.comp.name : ''].filter(Boolean).join(' · ') : full ? placeText(s) : '', halfText(s)].filter(Boolean).join(' · ');
const iconsOf = (kit, s, wide, size) => { const n = cupsOf(s).length; return !n ? 0 : !kit.art ? kit.measure(cupsText(n), 28, true) : Math.min(size * n, wide - YEAR - CHIP - 24); };
const fits = (kit, s, wide, form, size) => kit.measure(wordsOf(s, form.words), 30, true) <= wide - YEAR - CHIP - 24 - (iconsOf(kit, s, wide, size) || -12) - 12;

function seasonRow(kit, s, wide, form, { size, named }) {
  const { art } = kit, h = form.columns === 1 ? 68 : 64, mid = h / 2, ops = [], cups = cupsOf(s), league = s.won.find((x) => x.league), at = YEAR + CHIP / 2, x = YEAR + CHIP + 18;
  if (s.champion) ops.push(['rect', -14, 3, wide + 28, h - 6, 12, 'rgba(227, 179, 65, 0.13)']);
  const year = fit(kit, s.called, 34, true, YEAR - 14, SMALLEST);
  ops.push(['text', 0, mid + year * 0.36, s.called, year, true, s.champion ? GOLD : cups.length ? WHITE : SOFT]);
  if (s.champion && league && art) ops.push(['dot', at, mid, CHIP / 2, MEDAL], ['ring', at, mid, CHIP / 2 - 1.5, 3, GOLD], ['trophy', art.trophyOf(league, true), at - 18, mid - 18, 36]);
  else ops.push(['dot', at, mid, CHIP / 2 - 2, s.champion ? GOLD : RAISED], ['ring', at, mid, CHIP / 2 - 3, 2, s.champion ? GOLD : '#4f7360'], middle(kit, at, mid, s.pos ? countText(s.pos) : '–', 30, true, s.champion ? '#1a1300' : WHITE));
  const words = wordsOf(s, form.words);
  if (words && named) ops.push(['text', x, mid + 11, words, 30, true, s.champion ? GOLD : cups.length ? WHITE : SOFT]);
  const room = iconsOf(kit, s, wide, size);
  if (room && !art) ops.push(['text', wide - room, mid + 10, cupsText(cups.length), 28, true, GOLD]);
  else if (room) { const by = room / cups.length; [...cups].sort((a, b) => art.trophyOf(a).rank - art.trophyOf(b).rank).forEach((c, i) => ops.push(['trophy', art.trophyOf(c), wide - room + i * by + by * 0.07, mid - by * 0.43, by * 0.86])); }
  return { kind: 'season', key: s.key, h, ops };
}
function clubHead(kit, chapter, wide, again = false) {
  const b = block(), years = chapterYears(chapter), side = kit.measure(years, 28, true), size = again ? 28 : 38;
  const lines = wrap(kit, chapter.club.name, size, true, wide), beside = !again && kit.measure(lines.at(-1), size, true) + 20 + side <= wide;
  for (const l of lines) { b.ops.push(['text', 0, b.h + size * 0.95, l, size, true, again ? FAINT : WHITE]); b.h += size * 1.18; }
  if (!again) { if (!beside) b.h += 34; b.ops.push(['text', beside ? wide - side : 0, b.h - (beside ? size * 0.23 : 9), years, 28, true, FAINT]); }
  b.h += 6;
  b.ops.push(['line', 0, b.h, wide, b.h, 2, RAIL]);
  return { kind: 'club', key: chapter.key, h: b.h + 6, ops: b.ops };
}
function leagueLine(kit, name, wide) { const b = block(); b.h = 8; say(kit, b, name, 28, false, FAINT, { max: wide }); return { kind: 'league', h: b.h + 2, ops: b.ops }; }

// The seasons of `keep` in one form: { h, ops, parts }.
function list(kit, story, form, keep) {
  const two = form.columns === 2, wide = two ? (ROOM - 48) / 2 : ROOM, size = two ? 50 : 62;
  const chapters = story.chapters.map((c, i) => ({ ...c, key: `club-${i}`, stops: c.stops.filter((s) => keep.has(s)) })).filter((c) => c.stops.length), all = chapters.flatMap((c) => c.stops.map((s) => ({ c, s })));
  const named = form.words || all.every(({ s }) => fits(kit, s, wide, form, size));
  if (form.words && !all.every(({ s }) => fits(kit, s, wide, form, size))) return null;
  // One club has its name over both columns.
  const alone = two && chapters.length === 1;
  const column = (from, to) => {
    const parts = [];
    let club = null, league = null;
    for (let i = from; i < to; i++) {
      const { c, s } = all[i];
      if (c !== club) { if (!alone) parts.push({ ...clubHead(kit, c, wide, i > 0 && all[i - 1].c === c), gap: parts.length ? 20 : 0 }); club = c; league = null; }
      if (!form.words && s.comp.id !== league) { parts.push(leagueLine(kit, s.comp.name, wide)); league = s.comp.id; }
      parts.push(seasonRow(kit, s, wide, form, { size, named }));
    }
    return { parts, h: parts.reduce((n, p) => n + p.h + (p.gap ?? 0), 0) };
  };
  let columns = [column(0, all.length)];
  if (two) {
    const high = (cs) => Math.max(...cs.map((c) => c.h));
    for (let i = 1; i <= all.length; i++) { const cs = [column(0, i), column(i, all.length)]; if (high(cs) < high(columns) || i === 1) columns = cs; }
  }
  const out = block(), parts = [];
  if (alone) { const h = clubHead(kit, chapters[0], ROOM); out.ops.push(...h.ops); parts.push({ kind: 'club', x: 0, y: 0, w: ROOM, h: h.h }); out.h = h.h; }
  const top = out.h;
  columns.forEach((c, k) => {
    let y = top;
    for (const p of c.parts) { y += p.gap ?? 0; out.ops.push(...moved(p.ops, k * (wide + 48), y)); parts.push({ kind: p.kind, key: p.key, x: k * (wide + 48), y, w: wide, h: p.h }); y += p.h; }
    out.h = Math.max(out.h, y);
  });
  return { ...out, parts };
}

function best(kit, story, most) {
  const b = block(), lines = highlightsOf(story, kit.art).slice(0, most);
  for (const { years, text } of lines) {
    const x = 26;
    b.ops.push(['dot', 7, b.h + 21, 6, GOLD]);
    say(kit, b, years ? `${text} (${years})` : text, 30, false, WHITE, { x, max: ROOM - x });
    b.h += 8;
  }
  return b;
}
function foot(kit) {
  const b = block(), site = kit.measure(SITE, 42, true), said = wrap(kit, t('Championship Manager 01/02, played in the browser'), 28, false, ROOM - site - 28), h = Math.max(48, said.length * 34);
  b.ops.push(['line', 0, 0, ROOM, 0, 2, RAIL]);
  said.forEach((l, i) => b.ops.push(['text', 0, 24 + h / 2 + (i - (said.length - 1) / 2) * 34 + 10, l, 28, false, FAINT]));
  b.ops.push(['text', ROOM - site, 24 + h / 2 + 15, SITE, 42, true, '#35b673']);
  b.h = 24 + h;
  return b;
}

// Which seasons stay when not all can: a club's best one before another's second, then by what was won, then by the place; the last one always.
function byWeight(story) {
  const worth = (s) => s.won.length * 100 + (s.champion ? 150 : 0) + s.events.filter((e) => ['up', 'final'].includes(e.kind)).length * 20 - (s.pos || 30);
  const lists = story.chapters.map((c) => c.stops.filter((s) => !s.gap).sort((a, b) => worth(b) - worth(a))), last = story.stops.filter((s) => !s.gap).at(-1);
  const firsts = lists.flatMap((l) => l.slice(0, 1)).sort((a, b) => worth(b) - worth(a)), rest = lists.flatMap((l) => l.slice(1)).sort((a, b) => worth(b) - worth(a));
  return [...new Set([last, ...firsts, ...rest])];
}

// { width, height, ops, parts: [{ kind, key, x, y, w, h }], left: the seasons that are not in it }.
/** @param {any} story @param {any} kit */
export function layPicture(story, kit) {
  const all = totalsOf(story, kit.art), top = head(kit, story, all), won = wonOf(story, kit.art), end = foot(kit), seasons = story.stops.filter((s) => !s.gap), GAP = 34;
  let shelf = cabinet(kit, won);
  const around = (bests) => M + top.h + (shelf.h ? GAP + shelf.h + 32 : 0) + GAP + (bests.h ? GAP + bests.h : 0) + 24 + end.h + 36;
  const four = best(kit, story, 4);
  let bests = four, left = 0;
  const every = FORMS.map((f) => list(kit, story, f, new Set(seasons))).filter(Boolean);
  let rows = every.find((r) => around(four) + r.h <= TALLEST) ?? null;
  // A smaller cabinet, where every season is in it then.
  if (!rows && every.length) {
    const large = shelf, last = every.at(-1);
    shelf = cabinet(kit, won, true);
    if (around(four) + last.h <= TALLEST) rows = last; else shelf = large;
  }
  if (!rows) {
    bests = best(kit, story, 3);
    const order = byWeight(story), line = block();
    for (let n = seasons.length; !rows && n > 0; n--) {
      const got = list(kit, story, FORMS[2], new Set(order.slice(0, n)));
      left = seasons.length - n;
      if (around(bests) + got.h + (left ? 48 : 0) <= TALLEST || n === 1) rows = got;
    }
    if (left) { line.h = rows.h + 12; say(kit, line, tn(left, { one: 'and {n} more season: in the PDF', other: 'and {n} more seasons: in the PDF' }), 30, false, SOFT); rows = { ...rows, h: rows.h + 48, ops: [...rows.ops, ...line.ops] }; }
  }
  const ops = [], parts = [];
  let y = M;
  const put = (b, kind) => { ops.push(...moved(b.ops, M, y)); parts.push({ kind, x: M, y, w: ROOM, h: b.h }); y += b.h; };
  put(top, 'head');
  if (shelf.h) { y += GAP; ops.push(['rect', M - 20, y, ROOM + 40, shelf.h + 32, 20, 'rgba(255, 255, 255, 0.05)']); y += 16; put(shelf, 'cabinet'); y += 16; }
  y += GAP;
  for (const p of rows.parts) parts.push({ ...p, x: p.x + M, y: p.y + y });
  ops.push(...moved(rows.ops, M, y)); y += rows.h;
  if (bests.h) { y += GAP; put(bests, 'best'); }
  y += 24;
  put(end, 'foot');
  const height = Math.ceil(y + 36);
  return { width: WIDTH, height, left, parts, ops: [['rect', 0, 0, WIDTH, height, 0, '#0a120e'], ['ground', 0, 0, WIDTH, Math.min(height, 1500), '#1f4a35', '#0a120e'], ['clip', 0, 0, WIDTH, 620, pitch(WIDTH, 620)], ...ops] };
}
