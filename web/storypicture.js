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
import { best, block, cabinet, FAINT, fit, GOLD, GROUND, head, M, MEDAL, middle, moved, pitch, ROOM, say, SOFT, WHITE, WIDTH, wonOf, wrap } from './storyblocks.js';
import { chapterYears, countText, cupsText, halfText, placeText, totalsOf } from './story.js';

export const TALLEST = 2160, SMALLEST = 28;
const RAIL = '#2c4a3a', RAISED = '#1a2c22';

// ---- The seasons ----

const FORMS = [{ columns: 1, words: true }, { columns: 1, words: false }, { columns: 2, words: false }];
const YEAR = 142, CHIP = 56;
const cupsOf = (s) => s.won.filter((x) => !x.league);
// The words of a season's line: in full with its league, or short under a line that names the league.
// Half a season says its month, in two columns 1/2 or 2/2: there is no room for the month, and the two halves must not look the same.
const halfOf = (s, form) => (!s.half ? '' : form.columns === 2 ? `${s.half}/2` : halfText(s));
const wordsOf = (s, form) => [s.champion ? [t('Champions'), form.words ? s.comp.name : ''].filter(Boolean).join(' · ') : form.words ? placeText(s) : '', halfOf(s, form)].filter(Boolean).join(' · ');
const iconsOf = (kit, s, wide, size) => { const n = cupsOf(s).length; return !n ? 0 : !kit.art ? kit.measure(cupsText(n), 28, true) : Math.min(size * n, wide - YEAR - CHIP - 24 - (s.half ? 56 : 0)); };
const fits = (kit, s, wide, form, size) => kit.measure(wordsOf(s, form), 30, true) <= wide - YEAR - CHIP - 24 - (iconsOf(kit, s, wide, size) || -12) - 12;

function seasonRow(kit, s, wide, form, { size, named }) {
  const { art } = kit, h = form.columns === 1 ? 68 : 64, mid = h / 2, ops = [], cups = cupsOf(s), league = s.won.find((x) => x.league), at = YEAR + CHIP / 2, x = YEAR + CHIP + 18;
  if (s.champion) ops.push(['rect', -14, 3, wide + 28, h - 6, 12, 'rgba(227, 179, 65, 0.13)']);
  const year = fit(kit, s.called, 34, true, YEAR - 14, SMALLEST);
  ops.push(['text', 0, mid + year * 0.36, s.called, year, true, s.champion ? GOLD : cups.length ? WHITE : SOFT]);
  if (s.champion && league && art) ops.push(['dot', at, mid, CHIP / 2, MEDAL], ['ring', at, mid, CHIP / 2 - 1.5, 3, GOLD], ['trophy', art.trophyOf(league, true), at - 18, mid - 18, 36]);
  else ops.push(['dot', at, mid, CHIP / 2 - 2, s.champion ? GOLD : RAISED], ['ring', at, mid, CHIP / 2 - 3, 2, s.champion ? GOLD : '#4f7360'], middle(kit, at, mid, s.pos ? countText(s.pos) : '–', 30, true, s.champion ? '#1a1300' : WHITE));
  const words = named ? wordsOf(s, form) : halfOf(s, form);
  if (words) ops.push(['text', x, mid + 11, words, 30, true, s.champion ? GOLD : cups.length ? WHITE : SOFT]);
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

// The seasons in one form: null where their words do not fit, else (keep) => { h, ops, parts } with those of `keep`. Many choices of them are tried
// for a long career, so what stands in a column is made once and only its heights are added up while the second column's start is looked for.
function lister(kit, story, form) {
  const two = form.columns === 2, wide = two ? (ROOM - 48) / 2 : ROOM, size = two ? 50 : 62, made = new Map();
  const once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
  const whole = story.chapters.map((c, i) => ({ ...c, key: `club-${i}`, stops: c.stops.filter((s) => !s.gap) })), short = new Set(whole.flatMap((c) => c.stops).filter((s) => !fits(kit, s, wide, form, size)));
  return form.words && short.size ? null : (keep) => list(kit, form, whole.map((c) => ({ ...c, stops: c.stops.filter((s) => keep.has(s)) })).filter((c) => c.stops.length), { two, wide, size, once, short });
}
function list(kit, form, chapters, { two, wide, size, once, short }) {
  const all = chapters.flatMap((c) => c.stops.map((s) => ({ c, s }))), named = !all.some(({ s }) => short.has(s));
  // One club has its name over both columns.
  const alone = two && chapters.length === 1;
  // What stands over season i: its club and its league, where they are not the ones of the season before it in the same column.
  const over = (i, first) => {
    const { c, s } = all[i], last = first ? null : all[i - 1], parts = [];
    if (last?.c !== c && !alone) { const again = i > 0 && all[i - 1].c === c; parts.push({ ...once(`${c.key}|${again}`, () => clubHead(kit, c, wide, again)), gap: first ? 0 : 20 }); }
    if (!form.words && (last?.c !== c || last.s.comp.id !== s.comp.id)) parts.push(once(`league|${s.comp.id}|${s.comp.name}`, () => leagueLine(kit, s.comp.name, wide)));
    return parts;
  };
  const high = (parts) => parts.reduce((n, p) => n + p.h + (p.gap ?? 0), 0), line = form.columns === 1 ? 68 : 64;
  let cut = all.length;
  if (two) {
    const after = [], starts = all.map((_, i) => high(over(i, true)) + line), goes = all.map((_, i) => (i ? high(over(i, false)) + line : 0));
    for (let i = all.length - 1, rest = 0; i >= 0; i--) { after[i] = starts[i] + rest; rest += goes[i]; }
    for (let i = 1, before = starts[0], least = Infinity; i <= all.length; i++) { const h = Math.max(before, after[i] ?? 0); if (h < least) { least = h; cut = i; } before += goes[i] ?? 0; }
  }
  const column = (from, to) => ({ parts: all.slice(from, to).flatMap(({ s }, k) => [...over(from + k, !k), once(`${s.key}|${named}`, () => seasonRow(kit, s, wide, form, { size, named }))]) });
  const columns = two ? [column(0, cut), column(cut, all.length)] : [column(0, all.length)];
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

function foot(kit) {
  const b = block(), site = kit.measure(SITE, 42, true), said = wrap(kit, t('Championship Manager 01/02, played in the browser'), 28, false, ROOM - site - 28), h = Math.max(48, said.length * 34);
  b.ops.push(['line', 0, 0, ROOM, 0, 2, RAIL]);
  said.forEach((l, i) => b.ops.push(['text', 0, 24 + h / 2 + (i - (said.length - 1) / 2) * 34 + 10, l, 28, false, FAINT]));
  b.ops.push(['text', ROOM - site, 24 + h / 2 + 15, SITE, 42, true, '#35b673']);
  b.h = 24 + h;
  return b;
}

// Which seasons stay when not all can: a club's best one before another's second, then by what was won, then by the place; the last one always.
// A season in two halves is one, as in totalsOf: [[its stops], …].
function byWeight(story) {
  const worth = (of) => Math.max(...of.map((s) => s.won.length * 100 + (s.champion ? 150 : 0) + s.events.filter((e) => ['up', 'final'].includes(e.kind)).length * 20 - (s.pos || 30)));
  const lists = story.chapters.map((c) => {
    const of = [];
    for (const s of c.stops) if (!s.gap) { const first = of.at(-1)?.[0]; if (s.half === 2 && first?.half === 1 && first.year === s.year && first.comp.id === s.comp.id) of.at(-1).push(s); else of.push([s]); }
    return of;
  }), last = lists.at(-1)?.at(-1), sorted = lists.map((l) => [...l].sort((a, b) => worth(b) - worth(a)));
  const firsts = sorted.flatMap((l) => l.slice(0, 1)).sort((a, b) => worth(b) - worth(a)), rest = sorted.flatMap((l) => l.slice(1)).sort((a, b) => worth(b) - worth(a));
  return [...new Set([last, ...firsts, ...rest])];
}

// { width, height, ops, parts: [{ kind, key, x, y, w, h }], left: the seasons that are not in it }.
/** @param {any} story @param {any} kit */
export function layPicture(story, kit) {
  const all = totalsOf(story, kit.art), top = head(kit, story, all), won = wonOf(story, kit.art), end = foot(kit), seasons = new Set(story.stops.filter((s) => !s.gap)), GAP = 34;
  let shelf = cabinet(kit, won, { sure: story.sure });
  const around = (bests) => M + top.h + (shelf.h ? GAP + shelf.h + 32 : 0) + GAP + (bests.h ? GAP + bests.h : 0) + 24 + end.h + 36;
  const forms = FORMS.map((f) => lister(kit, story, f)), every = forms.map((of) => of?.(seasons)).filter(Boolean), last = every.at(-1);
  let bests = best(kit, story, 4), left = 0, rows = every.find((r) => around(bests) + r.h <= TALLEST) ?? null;
  if (!rows) {
    // A smaller cabinet, then a highlight less, before a season is left out.
    shelf = cabinet(kit, won, { sure: story.sure, small: true });
    if (around(bests) + last.h > TALLEST) bests = best(kit, story, 3);
    if (around(bests) + last.h <= TALLEST) rows = last;
  }
  if (!rows) {
    const order = byWeight(story), line = block(), room = TALLEST - around(bests) - 48;
    // From the most there can be room for: two columns of nothing but seasons.
    for (let n = Math.min(order.length - 1, Math.max(1, 2 * Math.floor(room / 64))); !rows; n--) { const got = forms[2](new Set(order.slice(0, n).flat())); if (got.h <= room || n === 1) { rows = got; left = order.length - n; } }
    line.h = rows.h + 12;
    say(kit, line, tn(left, { one: 'and {n} more season', other: 'and {n} more seasons' }), 30, false, SOFT);
    rows = { ...rows, h: rows.h + 48, ops: [...rows.ops, ...line.ops] };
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
  return { width: WIDTH, height, left, parts, ops: [['rect', 0, 0, WIDTH, height, 0, GROUND[1]], ['ground', 0, 0, WIDTH, Math.min(height, 1500), ...GROUND], ['clip', 0, 0, WIDTH, 620, pitch(WIDTH, 620)], ...ops] };
}
