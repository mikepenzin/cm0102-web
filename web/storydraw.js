// How the story of a career (story.js) is laid out on paper: an A4 PDF with everything (the picture, for a chat, is storypicture.js's). A dark
// cover like the picture: who, when, where, the cabinet, the best of the career. Then a card for every season, two beside one another, under
// the name of the club. No PDF here: what is drawn is a list of simple things (ops) in points, and storypdf.js writes it into one;
// storyfile.js paints the picture's on a canvas. So a test reads what is where (test/storydraw.test.js).
//
// ops: ['rect', x, y, w, h, r, colour], ['line', x1, y1, x2, y2, width, colour, dash?], ['ring', x, y, r, width, colour], ['dot', x, y, r, colour],
// ['ground', x, y, w, h, from, to] (a gradient from the top left corner), ['text', x, y, text, size, bold, colour, spacing?] (y: the
// letters' line), ['trophy', trophy, x, y, size], ['clip', x, y, w, h, ops], ['link', x, y, w, h, url].
// kit: { measure(text, size, bold): its width, letters(text): as the letters we have can write it, art: trophyart.js or null }.
import { SITE, SITE_URL } from './sharing.js';
import { t } from './i18n.js';
import { best, cabinet, fit, GOLD, GROUND, head, M, MEDAL, middle, moved, pitch, ROOM, scaled, WIDTH, wonOf, wrap } from './storyblocks.js';
import { chapterYears, countText, eventText, FILLERS, gapText, halfText, placeText, totalsOf } from './story.js';

export const PAGE = { width: 595.28, height: 841.89 };
export const SMALLEST = 9;                           // points: no letter on paper is smaller
// The paper of the seasons, light to be printed too. gold: for words.
const PAPER = '#f6f5ef', TEXT = '#15201a', SOFT = '#4d5c53', FAINT = '#65726a', DARK_GOLD = '#8a5f00', EDGE = '#d5dbd4', BAND = '#1f4a35';
const K = PAGE.width / WIDTH, SIDE = M * K, FULL = ROOM * K, BETWEEN = 12, CARD = (FULL - BETWEEN) / 2, PAD = 12;
const TOP = 34, BOTTOM = PAGE.height - 50, LINE = 1.36;

// ---- A season's card ----

// Of titles one after another only the last season of the run says how many there were.
const goesOn = (story, stop, e) => e.kind === 'streak' && story.stops.slice(story.stops.indexOf(stop) + 1).flatMap((s) => s.events ?? []).find((x) => x.kind === 'streak' && x.season.comp.id === stop.comp.id)?.n === e.n + 1;

// { stop, h, draw(ops, x, y, h) }: h of its own, and as high as the one beside it when it is drawn.
function card(kit, story, stop, wide) {
  const { art } = kit, out = [], gold = stop.champion, cups = stop.won.filter((x) => !x.league), league = stop.won.find((x) => x.league), r = 20, left = PAD + 2 * r + 10, right = wide - PAD;
  let y = PAD + 14;
  const text = (said, size, bold, colour, x = PAD) => { for (const l of wrap(kit, said, size, bold, right - x)) { out.push(['text', x, y, l, size, bold, colour]); y += size * LINE; } };
  out.push(['text', left, y, stop.called, 17, true, gold ? DARK_GOLD : TEXT]);
  const month = halfText(stop);
  if (month) out.push(['text', left + kit.measure(stop.called, 17, true) + 8, y, month, 10, false, FAINT]);
  y += 17;
  if (gold) { text(t('Champions'), 13, true, DARK_GOLD, left); y -= 1; text(stop.comp.name, 10.5, true, TEXT, left); } else text(placeText(stop), fit(kit, placeText(stop), 11.5, true, right - left, 10), true, TEXT, left);
  if (gold && league && art) out.push(['dot', PAD + r, PAD + r, r, MEDAL], ['ring', PAD + r, PAD + r, r - 1, 2, GOLD], ['trophy', art.trophyOf(league, true), PAD + r - 13, PAD + r - 13, 26]);
  else out.push(['dot', PAD + r, PAD + r, r, gold ? GOLD : '#e9eee8'], ['ring', PAD + r, PAD + r, r - 0.8, 1.6, gold ? GOLD : '#a9bbaf'], middle(kit, PAD + r, PAD + r, stop.pos ? countText(stop.pos) : '–', 15, true, gold ? '#1a1300' : TEXT));
  y = Math.max(y, PAD + 2 * r + 14) + 4;
  if (cups.length) {
    // Each cup with its name; three and more in two columns, their names in smaller letters and in two lines where they are long.
    const by = art ? 27 : 0, many = cups.length > 2, size = many ? 9.5 : 10.5, cell = many ? (right - PAD - 8) / 2 : right - PAD, order = [...cups].sort((a, b) => (art ? art.trophyOf(a).rank - art.trophyOf(b).rank : 0));
    y -= art ? 0 : 6;
    for (let i = 0; i < order.length; i += many ? 2 : 1) {
      const pair = order.slice(i, i + (many ? 2 : 1)).map((cup) => ({ cup, lines: wrap(kit, cup.name, size, true, cell - by) })), high = Math.max(art ? 24 : 0, ...pair.map((c) => c.lines.length * 11.5 + 3));
      pair.forEach(({ cup, lines }, k) => {
        const x = PAD + k * (cell + 8), mid = y - 11 + high / 2;
        if (art) out.push(['dot', x + 11, mid, 11, MEDAL], ['trophy', art.trophyOf(cup), x + 3.5, mid - 7.5, 15]);
        lines.forEach((l, n) => out.push(['text', x + by, mid + (n - (lines.length - 1) / 2) * 11.5 + size * 0.36, l, size, true, DARK_GOLD]));
      });
      y += high + 2;
    }
    y += 5;
  }
  for (const e of stop.events) {
    if (goesOn(story, stop, e)) continue;
    const main = !FILLERS.includes(e.kind);
    out.push(['dot', PAD + 2, y - 3.2, 1.8, main ? DARK_GOLD : '#a9bbaf']);
    text(eventText(e), 10.5, false, main ? TEXT : SOFT, PAD + 10);
    y += 1.5;
  }
  return { stop, h: y - 10.5 + PAD, draw(ops, x, top, h) {
    ops.push(['rect', x, top, wide, h, 8, gold ? '#dcb95a' : EDGE], ['rect', x + 0.9, top + 0.9, wide - 1.8, h - 1.8, 7.2, gold ? '#fdf6e0' : '#ffffff'], ...moved(out, x, top));
  } };
}

// ---- What stands under one another: { kind, h, grows, draw(ops, y, h, dark), at(y, h): its parts } ----

const LOW = 138, LOW_WIDE = 84, ROW_GAP = 12;        // a card's least height: four rows on a page, as cards and not as a list
function row(kit, story, stops) {
  const wide = stops.length === 1, w = wide ? FULL : CARD, cards = stops.map((s) => card(kit, story, s, w)), h = Math.max(wide ? LOW_WIDE : LOW, ...cards.map((c) => c.h)), left = (i) => SIDE + i * (CARD + BETWEEN);
  return { kind: 'row', h: h + ROW_GAP, grows: true, draw(ops, y, high) { cards.forEach((c, i) => c.draw(ops, left(i), y, high - ROW_GAP)); },
    at: (y, high) => cards.map((c, i) => ({ kind: 'season', key: c.stop.key, x: left(i), y, w, h: high - ROW_GAP, needs: c.h })) };
}
function gap(kit, stop) {
  const lines = wrap(kit, gapText(stop), 9.5, false, FULL - 24), h = lines.length * 13 + 14;
  return { kind: 'gap', h, draw(ops, y, _, dark) { lines.forEach((l, i) => ops.push(['text', SIDE + 12, y + 10 + i * 13, l, 9.5, false, dark ? '#c3d3ca' : FAINT])); }, at: (y) => [{ kind: 'gap', key: stop.key, x: SIDE, y, w: FULL, h }] };
}
// A club: its name and years on a band. again: at the top of a page, for the seasons that go on there.
function club(kit, chapter, again = false) {
  const years = chapterYears(chapter), size = again ? 11 : 16, side = kit.measure(years, 10.5, true), lines = wrap(kit, chapter.club.name, size, true, FULL - 24 - side - 16), band = lines.length * size * 1.2 + (again ? 9 : 13);
  return { kind: again ? 'again' : 'club', h: band + 9, draw(ops, y, _, dark) {
    ops.push(['rect', SIDE, y, FULL, band, 7, dark ? '#2b6147' : BAND]);
    lines.forEach((l, i) => ops.push(['text', SIDE + 12, y + band / 2 + (i - (lines.length - 1) / 2) * size * 1.2 + size * 0.36, l, size, true, '#ffffff']));
    ops.push(['text', SIDE + FULL - 12 - side, y + band / 2 + 3.8, years, 10.5, true, '#dbe8e0']);
  }, at: (y) => [{ kind: again ? 'again' : 'club', key: chapter.stops[0].key, x: SIDE, y, w: FULL, h: band }] };
}
function rowsOf(kit, story, chapter) {
  const rows = [];
  let two = [];
  const put = () => { if (two.length) rows.push(row(kit, story, two)); two = []; };
  for (const s of chapter.stops) { if (s.gap) { put(); rows.push(gap(kit, s)); } else { two.push(s); if (two.length === 2) put(); } }
  put();
  return rows;
}

// ---- The cover ----

// The picture's own blocks, at the page's width. The cabinet has every trophy: smaller where there are very many.
function cover(kit, story) {
  const top = head(kit, story, totalsOf(story, kit.art)), won = wonOf(story, kit.art), lines = best(kit, story, 4), most = BOTTOM / K - M - top.h - 90 - (lines.h ? lines.h + 44 : 0) - 32;
  const forms = [[1, {}], [1, { small: true }], [0.8, { small: true, columns: 3 }], [0.62, { small: true, columns: 4 }]].map(([k, how]) => () => { const b = cabinet(kit, won, { ...how, sure: story.sure, room: ROOM / k, shelves: Infinity }); return { h: b.h * k, ops: scaled(b.ops, k) }; });
  let shelf = null;
  for (const form of forms) { shelf = form(); if (shelf.h <= most) break; }
  const ops = [];
  let y = M;
  const put = (b) => { ops.push(...moved(b.ops, M, y)); y += b.h; };
  put(top);
  if (shelf.h) { y += 46; ops.push(['rect', M - 20, y, ROOM + 40, shelf.h + 32, 20, 'rgba(255, 255, 255, 0.05)']); y += 16; put(shelf); y += 16; }
  if (lines.h) { y += 44; put(lines); }
  return { h: y * K, ops: scaled(ops, K) };
}

// ---- The pages: [{ width, height, ops, parts }] ----
// The cover, and under it the seasons where all of them fit there; else the seasons on pages of their own. A row of cards is whole on one page; a club's
// name is never alone at a page's end, and said again (small) where its seasons go on. A page that is not the last has what is left of it
// shared out between its rows, up to SPREAD each. parts: what stands on the page, for the tests: [{ kind, key, x, y, w, h }].
const SPREAD = 44;
export function layPages(story, kit) {
  const { width, height } = PAGE, front = cover(kit, story), sheets = [{ y: front.h + 20, rows: [] }], all = story.chapters.map((chapter) => ({ chapter, name: club(kit, chapter), rows: rowsOf(kit, story, chapter) }));
  const put = (x) => { sheets.at(-1).rows.push(x); sheets.at(-1).y += x.h; }, room = (h) => sheets.at(-1).y + h - ROW_GAP <= BOTTOM;
  const turn = (chapter = null) => { sheets.push({ y: TOP, rows: [] }); if (chapter) put(club(kit, chapter, true)); };
  if (!room(all.reduce((n, x) => n + x.name.h + x.rows.reduce((m, r) => m + r.h, 0), 0))) turn();
  for (const { chapter, name, rows } of all) {
    // The line of a year without a club stays with the season before it.
    const need = (i) => rows[i].h + (rows[i + 1]?.kind === 'gap' ? rows[i + 1].h + ROW_GAP : 0);
    if (sheets.at(-1).rows.length && !room(name.h + need(0))) turn();
    put(name);
    rows.forEach((r, i) => { if (i && r.kind !== 'gap' && !room(need(i))) turn(chapter); put(r); });
  }
  return sheets.map((sheet, n) => {
    const page = { width, height, ops: [], parts: [] }, grow = sheet.rows.filter((r) => r.grows).length, dark = n === 0;
    const more = n && n < sheets.length - 1 && grow ? Math.max(0, Math.min(SPREAD, (BOTTOM + ROW_GAP - sheet.y) / grow)) : 0;
    if (dark) page.ops.push(['ground', 0, 0, width, height, ...GROUND], ['clip', 0, 0, width, 380, pitch(width, 380)], ...front.ops); else page.ops.push(['rect', 0, 0, width, height, 0, PAPER]);
    let y = dark ? front.h + 20 : TOP;
    for (const r of sheet.rows) { const h = r.h + (r.grows ? more : 0); r.draw(page.ops, y, h, dark); page.parts.push(...r.at(y, h)); y += h; }
    const at = height - 24, number = `${n + 1} / ${sheets.length}`, site = kit.measure(SITE, 11, true), side = kit.measure(number, 9.5, true), said = kit.letters(t('Championship Manager 01/02, played in the browser')), quiet = dark ? '#a3b7ab' : FAINT;
    page.ops.push(['line', SIDE, height - 40, SIDE + FULL, height - 40, 0.8, dark ? '#2c4a3a' : EDGE], ['text', SIDE, at, SITE, 11, true, dark ? '#35b673' : '#1c7a4b'], ['link', SIDE, at - 11, site, 15, SITE_URL],
      ['text', SIDE + site + 12, at, said, fit(kit, said, 9.5, false, FULL - site - side - 24, SMALLEST), false, quiet], ['text', SIDE + FULL - side, at, number, 9.5, true, quiet]);
    return page;
  });
}
