// How the story of a career (story.js) is laid out on paper and in the picture: the pages of an A4 PDF, and one tall picture. No
// canvas and no PDF here: what is drawn is a list of simple things (ops) in points, and storyfile.js paints it on a canvas,
// storypdf.js writes it into a PDF. So both show the same, and a test reads what is where (test/storydraw.test.js).
//
// ops: ['rect', x, y, w, h, r, colour], ['line', x1, y1, x2, y2, width, colour, dash?], ['ring', x, y, r, width, colour], ['dot', x, y, r, colour],
// ['ground', x, y, w, h, from, to] (a gradient from the top left corner), ['text', x, y, text, size, bold, colour, spacing?] (y: the
// letters' line), ['trophy', trophy, x, y, size], ['clip', x, y, w, h, ops], ['link', x, y, w, h, url].
// kit: { measure(text, size, bold): its width, letters(text): as the letters we have can write it, art: trophyart.js or null }.
import { SITE, SITE_URL } from './sharing.js';
import { t } from './i18n.js';
import { FILLERS, chapterYears, countText, cupsText, eventText, gapText, halfText, placeText, praiseOf, seasonsText, titlesText, totalsOf, yearsText } from './story.js';

const GOLD = '#e3b341';
// The paper of the PDF, light to be printed too, and the picture's ground, in the shared pictures' colours. gold: for words.
const PAPER = { ground: '#fbfaf6', text: '#15201a', soft: '#4d5c53', faint: '#6d7a72', gold: '#8a5f00', rail: '#cdd6cf', raised: '#eef1ea' };
const NIGHT = { ground: '#0a120e', text: '#ffffff', soft: '#c3d3ca', faint: '#93a89c', gold: GOLD, rail: '#2c4a3a', raised: '#16241c' };
const MEDAL = '#10271c', DEEP = ['#1f4a35', '#08130d'];
export const PAGE = { width: 595.28, height: 841.89 };
export const PICTURE_WIDTH = 410;                    // points; the picture's 1080 pixels (storyfile.js)
const LINE = 1.36;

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
const fit = (kit, text, size, bold, max, least) => { let s = size; while (s > least && kit.measure(text, s, bold) > max) s -= 0.5; return s; };

// ---- The parts under one another: { h, kind, draw(ops, y, { first, last }) } ----

// Where things stand across: the year's right edge, the line, the words. margin: the page's.
const columns = (width, margin) => ({ left: margin, right: width - margin, year: margin + 52, rail: margin + 78, text: margin + 107, words: width - margin * 2 - 107 });

function seasonPart(kit, c, stop, look, slim = false) {
  const { gold, cup, quiet } = { gold: stop.look === 'gold', cup: stop.look === 'cup', quiet: stop.look === 'quiet' };
  const art = kit.art, medal = art && (gold || cup) ? [...stop.won].sort((a, b) => b.league - a.league || art.trophyOf(a).rank - art.trophyOf(b).rank)[0] : null;
  const r = gold ? 18 : cup ? 15 : quiet ? 9.5 : 11, mid = gold ? 23 : cup ? 19 : 15;
  const out = [];                                    // { x, y, text, size, bold, colour } from the part's top, and its trophies
  let y = gold ? 21 : quiet ? 18.5 : cup ? 20 : 19;
  const say = (text, size, bold, colour, x = c.text) => { for (const line of wrap(kit, text, size, bold, c.right - x)) { out.push(['text', x, y, line, size, bold, colour]); y += size * LINE; } };
  if (gold) { say(t('Champions'), 17, true, look.gold); y -= 3; say(stop.comp.name, 11, true, look.text); }
  else say(placeText(stop), quiet ? 10.5 : 12, !quiet, quiet ? look.soft : look.text);
  // The trophies by name; the league's is in the medal, and in the words above.
  const named = stop.won.filter((x) => !(gold && x.league && medal));
  if (named.length) {
    const size = art ? 20 : 0, letters = 10.5, tall = Math.max(size + 3, letters * LINE + 2);
    let x = c.text;
    y += art ? 5 : 0;
    for (const x1 of named) {
      const [first, ...rest] = wrap(kit, x1.name, letters, true, c.right - c.text - size - 6), wide = Math.max(...[first, ...rest].map((l) => kit.measure(l, letters, true)));
      if (x > c.text && x + size + 5 + wide > c.right) { x = c.text; y += tall; }
      if (art) out.push(['dot', x + size / 2, y - 3.8, size / 2, MEDAL], ['trophy', art.trophyOf(x1, x1.league), x + size * 0.18, y - 3.8 - size * 0.32, size * 0.64]);
      out.push(['text', x + (size ? size + 5 : 0), y, first, letters, true, look.gold]);
      for (const l of rest) { y += letters * LINE; out.push(['text', x + (size ? size + 5 : 0), y, l, letters, true, look.gold]); }
      x += size + 5 + wide + 14;
    }
    y += art ? 19 : tall;
  }
  for (const e of slim && quiet ? [] : stop.events) {
    const main = !FILLERS.includes(e.kind);
    y += 1;
    if (main) out.push(['dot', c.text + 2, y - 3.3, 1.7, gold || cup ? look.gold : look.faint]);
    say(eventText(e), 9.5, false, main ? look.text : look.faint, main ? c.text + 10 : c.text);
  }
  const month = halfText(stop), end = Math.max(y - 9 + (quiet ? 5 : gold ? 14 : 10), mid + r + 6);
  return { kind: 'season', stop, h: end, node: [mid, r], draw(ops, top, { first, last, more = 0 }) {
    const at = top + mid;
    if (!first) ops.push(['line', c.rail, top, c.rail, at - r, 1.6, look.rail]);
    if (!last) ops.push(['line', c.rail, at + r, c.rail, top + end + more, 1.6, look.rail]);
    if (medal) {
      if (gold) ops.push(['ring', c.rail, at, r + 1.6, 1, GOLD]);
      ops.push(['dot', c.rail, at, r - 1, MEDAL], ['ring', c.rail, at, r - 1.4, gold ? 2.2 : 1.6, gold ? GOLD : '#9fb1a7'], ['trophy', art.trophyOf(medal, medal.league), c.rail - r * 0.62, at - r * 0.62, r * 1.24]);
    } else {
      ops.push(['dot', c.rail, at, r, gold || cup ? GOLD : look.raised], ['ring', c.rail, at, r - 0.6, 1.2, gold || cup ? GOLD : look.rail]);
      const text = stop.pos ? countText(stop.pos) : '–', size = quiet ? 9 : 10.5;
      ops.push(['text', c.rail - kit.measure(text, size, true) / 2, at + size * 0.36, text, size, true, gold || cup ? '#1a1300' : quiet ? look.soft : look.text]);
    }
    const size = fit(kit, stop.called, quiet ? 9.5 : 11, true, c.year - c.left, 6);
    ops.push(['text', c.year - kit.measure(stop.called, size, true), at + size * 0.36, stop.called, size, true, gold ? look.gold : quiet ? look.faint : look.text]);
    if (month) { const s = fit(kit, month, 7.5, false, c.year - c.left, 5); ops.push(['text', c.year - kit.measure(month, s, false), at + size * 0.36 + 10, month, s, false, look.faint]); }
    for (const op of out) ops.push(op[0] === 'dot' || op[0] === 'text' ? [op[0], op[1], op[2] + top, ...op.slice(3)] : ['trophy', op[1], op[2], op[3] + top, op[4]]);
  } };
}
function gapPart(kit, c, stop, look) {
  const lines = wrap(kit, gapText(stop), 9, false, c.words), h = 16 + lines.length * 9 * LINE;
  return { kind: 'gap', stop, h, draw(ops, top, { first, last, more = 0 }) {
    if (!first || !last) ops.push(['line', c.rail, top, c.rail, top + h + more, 1.6, look.rail, [2.5, 4]]);
    lines.forEach((l, i) => ops.push(['text', c.text, top + 16.5 + i * 9 * LINE, l, 9, false, look.faint]));
  } };
}
// A club: its name and years. again: at the top of a page, for the seasons that go on there.
function clubPart(kit, c, chapter, look, { again = false, first = false } = {}) {
  const years = chapterYears(chapter), side = kit.measure(years, 10.5, true), size = again ? 11 : 20;
  const lines = wrap(kit, chapter.club.name, size, true, c.right - c.left - (again ? 0 : side + 16)), top = again ? 0 : first ? 10 : 22, h = top + lines.length * size * 1.2 + (again ? 10 : 13);
  return { kind: again ? 'again' : 'club', chapter, h, draw(ops, y) {
    lines.forEach((l, i) => ops.push(['text', c.left, y + top + size * 0.95 + i * size * 1.2, l, size, true, again ? look.faint : look.text]));
    if (!again) ops.push(['text', c.right - side, y + top + size * 0.95, years, 10.5, true, look.faint]);
    ops.push(['line', c.left, y + h - 5, c.right, y + h - 5, 0.8, look.rail]);
  } };
}

// ---- The cover: who, when, where, and all that was won ----

// The markings of a pitch, faint, at the right: the middle line and the circle on it.
const pitch = (w, h) => { const x = w * 0.8, y = h * 0.42, r = Math.min(h * 0.36, w * 0.24), k = 'rgba(255, 255, 255, 0.07)'; return [['ring', x, y, r, 1.6, k], ['line', x, 0, x, h, 1.6, k], ['dot', x, y, 3.4, k]]; };
function cover(kit, story, width, margin, { foot }) {
  const c = { left: margin, right: width - margin }, room = c.right - c.left, art = kit.art, all = totalsOf(story, art), ops = [];
  let y = margin + 4;
  const say = (text, size, bold, colour, by = LINE, spacing = 0) => { for (const l of wrap(kit, text, size, bold, room).map((x) => x.replace(/^[\s·]+/, ''))) { y += size * by; ops.push(['text', c.left, y, l, size, bold, colour, spacing]); } };
  y -= 8;
  say(t('A career in Championship Manager 01/02'), 10, true, GOLD);
  y += 8;
  const name = kit.letters(story.name);
  say(name, fit(kit, name, 40, true, room, 27), true, '#ffffff', 1.12);
  y += 6;
  say([yearsText(story), seasonsText(all.seasons)].join('  ·  '), 13, true, '#dbe8e0');
  y += 3;
  say([...new Map(story.chapters.map((x) => [x.club.id, x.club.name])).values()].join('  ·  '), 11, false, '#b4c7bc');
  const words = [all.titles ? titlesText(all.titles) : '', all.cups ? cupsText(all.cups) : ''].filter(Boolean).join('  ·  ') || praiseOf(story);
  if (words) { y += 14; say(words, 14, true, GOLD); }
  if (art && all.won.length) {
    // Each trophy once, with how often; more rows where they do not fit in one.
    const size = all.won.length > 14 ? 24 : 31, letters = 12;
    let x = c.left;
    y += 11;
    for (const one of all.won) {
      const n = `×${countText(one.n)}`, wide = size + 4 + kit.measure(n, letters, true);
      if (x > c.left && x + wide > c.right) { x = c.left; y += size + 7; }
      ops.push(['trophy', art.trophyOf(one, one.league), x, y, size], ['text', x + size + 4, y + size / 2 + letters * 0.36, n, letters, true, GOLD]);
      x += wide + 13;
    }
    y += size;
  }
  const h = y + (foot ? 26 : 20);
  return { h, draw(out, ground) { if (ground) out.push(['ground', 0, 0, width, h, ...DEEP]); out.push(['clip', 0, 0, width, h, pitch(width, h)], ...ops); if (ground) out.push(['rect', 0, h - 2.4, width, 2.4, 0, GOLD]); } };
}

// The parts of a story, chapter by chapter.
const partsOf = (kit, c, story, look, slim) => story.chapters.map((chapter, i) => ({ chapter, head: clubPart(kit, c, chapter, look, { first: i === 0 }),
  stops: chapter.stops.map((s) => (s.gap ? gapPart : seasonPart)(kit, c, s, look, slim)) }));

// ---- The PDF's pages: [{ width, height, ops, parts }] ----
// The cover's band over the first page, then the seasons, each whole on one page; a club's name never alone at a page's end, and
// said again (small) where its seasons go on. A last page of one season takes the one before along; a page that is not the last has
// what is left of it shared out between its seasons, up to SPREAD each. parts: what stands on the page, for the tests: [{ kind, y, h, key }].
const SPREAD = 16;
export function layPages(story, kit) {
  const { width, height } = PAGE, margin = 48, c = columns(width, margin), look = PAPER, bottom = height - 52, top = 44;
  const front = cover(kit, story, width, margin, { foot: false }), sheets = [{ y: front.h + 8, parts: [] }];
  const room = (h) => sheets.at(-1).y + h <= bottom, put = (part, how = {}) => { sheets.at(-1).parts.push({ part, how }); sheets.at(-1).y += part.h; };
  const turn = (chapter = null) => { sheets.push({ y: top, parts: [] }); if (chapter) put(clubPart(kit, c, chapter, look, { again: true })); };
  for (const { chapter, head, stops } of partsOf(kit, c, story, look)) {
    if (sheets.at(-1).parts.length && !room(head.h + stops[0].h)) turn();
    put(head);
    stops.forEach((part, i) => { if (!room(part.h) && i) turn(chapter); put(part, { chapter, first: i === 0, last: i === stops.length - 1 }); });
  }
  const last = sheets.at(-1), before = sheets.at(-2);
  if (last.parts.length === 2 && last.parts[0].part.kind === 'again' && before.parts.at(-1).how.first === false && before.parts.length > 2) {
    const moved = before.parts.pop();
    before.y -= moved.part.h; last.parts.splice(1, 0, moved);
  }
  const pages = sheets.map((sheet, n) => {
    const page = { width, height, ops: [['rect', 0, 0, width, height, 0, look.ground]], parts: [] }, seasons = sheet.parts.filter((x) => x.how.chapter).length;
    const more = n < sheets.length - 1 ? Math.max(0, Math.min(SPREAD, (bottom - sheet.y) / seasons)) : 0;
    if (!n) front.draw(page.ops, true);
    let y = n ? top : front.h + 8;
    for (const { part, how } of sheet.parts) {
      const extra = how.chapter ? more : 0;
      page.parts.push({ kind: part.kind, y, h: part.h, key: part.stop?.key ?? null });
      part.draw(page.ops, y, { ...how, more: extra });
      y += part.h + extra;
    }
    return page;
  });
  pages.forEach((p, i) => {
    const at = height - 26, n = `${i + 1} / ${pages.length}`, said = kit.letters(t('Championship Manager 01/02, played in the browser')), site = kit.measure(SITE, 10, true);
    p.ops.push(['line', margin, height - 42, width - margin, height - 42, 0.8, look.rail], ['text', margin, at, SITE, 10, true, '#1c7a4b'], ['link', margin, at - 11, site, 15, SITE_URL],
      ['text', margin + site + 10, at, said, 8.5, false, look.faint], ['text', width - margin - kit.measure(n, 9, true), at, n, 9, true, look.faint]);
  });
  return pages;
}

// ---- The picture: { width, height, ops, parts }, one, however long the career ----
// slim: the quiet seasons without their second line (storyfile.js sheetOf).
export function layPicture(story, kit, { slim = false } = {}) {
  const width = PICTURE_WIDTH, margin = 26, c = columns(width, margin), look = NIGHT, ops = [], parts = [], front = cover(kit, story, width, margin, { foot: true });
  let y = front.h;
  for (const { head, stops } of partsOf(kit, c, story, look, slim)) {
    for (const [i, part] of [head, ...stops].entries()) { parts.push({ kind: part.kind, y, h: part.h, key: part.stop?.key ?? null }); part.draw(ops, y, { first: i === 1, last: i === stops.length }); y += part.h; }
  }
  const height = Math.ceil(y + 66), said = wrap(kit, t('Championship Manager 01/02, played in the browser'), 9.5, false, width - 2 * margin - kit.measure(SITE, 17, true) - 16);
  const foot = [['line', margin, height - 50, width - margin, height - 50, 0.8, look.rail], ...said.map((l, i) => ['text', margin, height - 23 - (said.length - 1 - i * 2) * 6.2, l, 9.5, false, look.faint]),
    ['text', width - margin - kit.measure(SITE, 17, true), height - 21, SITE, 17, true, '#35b673']];
  const ground = [['rect', 0, 0, width, height, 0, look.ground], ['ground', 0, 0, width, Math.min(height, 620), DEEP[0], look.ground]], front0 = [];
  front.draw(front0, false);
  return { width, height, parts, ops: [...ground, ...front0, ...ops, ...foot] };
}
