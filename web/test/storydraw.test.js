// The pages of the story's PDF (storydraw.js, storypdf.js, storyfile.js): what stands where, and that the PDF is one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLanguage } from '../i18n.js';
import { eventText, gapText, placeText, storyOf } from '../story.js';
import { wrap } from '../storyblocks.js';
import { layPages, PAGE, SMALLEST } from '../storydraw.js';
import { makeFile } from '../storyfile.js';
import { lettersOf, pathOf, readFont, writePdf } from '../storypdf.js';
import * as art from '../trophyart.js';
import { readPdf, textsOf } from './pdf-read.mjs';
import { BARE, EIGHT, many, NORBRIDGE, TEN } from './story-fake.mjs';

const [regular, bold] = ['Regular', 'Bold'].map((n) => readFont(new Uint8Array(readFileSync(new URL(`../fonts/Inter-${n}.ttf`, import.meta.url)))));
const kit = { ...lettersOf(regular, bold), art }, story = (list, name = 'Aleksandra Wiśniewska-Kowalczyk') => storyOf(name, list, art);
const flat = (ops) => ops.flatMap((op) => (op[0] === 'clip' ? flat(op[5]) : [op]));
const texts = (ops) => flat(ops).filter((op) => op[0] === 'text');

// Everything written or drawn on a page: [x1, y1, x2, y2, what].
const boxes = (p) => p.ops.flatMap((op) => (op[0] === 'text' && op[3] ? [[op[1], op[2] - op[4] * 0.72, op[1] + kit.measure(op[3], op[4], op[5]), op[2] + op[4] * 0.05, op[3]]] : op[0] === 'trophy' ? [[op[2] + op[4] * 0.12, op[3] + op[4] * 0.08, op[2] + op[4] * 0.88, op[3] + op[4] * 0.92, 'trophy']] : []));
const oneClub = (n) => many(n).map((s) => ({ ...s, club: NORBRIDGE })), hops = (n) => many(n).map((s, i) => ({ ...s, club: { id: 9300 + i, name: `${s.club.name} ${i + 1}` } }));
const full = (n) => Array.from({ length: n }, (_, i) => ({ ...TEN[i % 10], key: `f${i}`, year: 2001 + i, called: `${2001 + i}/${String((2002 + i) % 100).padStart(2, '0')}`, endYear: 2002 + i }));
const inside = (a, b) => a[0] >= b.x - 0.5 && a[2] <= b.x + b.w + 0.5 && a[1] >= b.y - 0.5 && a[3] <= b.y + b.h + 0.5;

test('every season has a card, whole on one page and with its words inside; no club’s name ends a page; no letter under 9: ten languages', async () => {
  try {
    for (const code of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
      await setLanguage(code, { keep: false });
      for (const [what, list] of [...[1, 2, 3, 7, 10, 11, 40, 80].flatMap((n) => [[`${n}`, many(n)], [`${n}, one club`, oneClub(n)], [`${n}, full`, full(n)]]), ['hops', hops(12)], ['eight', EIGHT], ['bare', BARE]]) {
        const s = story(list), pages = layPages(s, kit), where = `${code}, ${what}`;
        assert.deepEqual(pages.flatMap((p) => p.parts.filter((x) => x.kind === 'season').map((x) => x.key)), s.stops.filter((x) => !x.gap).map((x) => x.key), where);
        assert.deepEqual(pages.flatMap((p) => p.parts.filter((x) => x.kind === 'gap').map((x) => x.key)), s.stops.filter((x) => x.gap).map((x) => x.key), where);
        pages.forEach((p, i) => {
          const at = `${where}, page ${i + 1}`, drawn = boxes(p);
          for (const [k, a] of p.parts.entries()) {
            assert.ok(a.y + a.h <= PAGE.height - 49 && a.x >= 30 && a.x + a.w <= PAGE.width - 30, `${at}: ${a.key} over the edge`);
            assert.ok(a.kind !== 'season' || a.h >= a.needs - 0.01, `${at}: a card too low`);
            for (const b of p.parts.slice(k + 1)) assert.ok(a.y + a.h <= b.y + 0.01 || a.x + a.w <= b.x, `${at}: ${a.key} on ${b.key}`);
          }
          if (i) assert.ok(['club', 'again'].includes(p.parts[0].kind) && p.parts.at(-1).kind !== 'club' && p.parts.at(-1).kind !== 'again', `${at}: a club’s name`);
          for (const op of texts(p.ops)) assert.ok(op[4] >= SMALLEST && SMALLEST >= 9, `${at}: letters of ${op[4]}: ${op[3]}`);
          for (const [k, a] of drawn.entries()) {
            assert.ok(a[0] >= 20 && a[2] <= p.width - 20 && a[3] <= p.height - 15, `${at}: ${a}`);
            for (const b of drawn.slice(k + 1)) assert.ok(a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3], `${at}: on one another: ${a[4]} | ${b[4]}`);
          }
          if (i) for (const a of drawn) assert.ok(a[1] > PAGE.height - 42 || p.parts.some((x) => inside(a, x)), `${at}: not in its card: ${a[4]}`);
        });
      }
    }
  } finally { await setLanguage('en', { keep: false }); }
});

test('the cover’s cabinet says how often each trophy was won, also while a season’s cups are not known, and then says so', () => {
  for (const known of [true, false]) {
    const said = texts(layPages(story(TEN.map((s, i) => (i ? s : { ...s, known }))), kit)[0].ops).map((op) => op[3]);
    assert.equal(said.filter((x) => /^×\d+$/.test(x)).length, 7);
    assert.equal(said.includes("Not every season's cups are known"), !known);
  }
});

test('the PDF has everything of every season; of titles one after another only how many it came to', () => {
  for (const list of [EIGHT, BARE, TEN, many(40), hops(12)]) {
    const s = story(list), said = layPages(s, kit).map((p) => texts(p.ops).map((op) => op[3]).join(' ')).join(' ').replace(/\s+/g, ' ');
    for (const stop of s.stops) {
      if (stop.gap) { assert.ok(said.includes(gapText(stop))); continue; }
      for (const x of [stop.called, stop.club.name, ...stop.won.map((c) => c.name), ...stop.events.filter((e) => e.kind !== 'streak').map(eventText), stop.champion ? 'Champions' : placeText(stop)]) assert.ok(said.includes(kit.letters(x)), `${stop.called}: ${x}`);
    }
  }
  const lines = layPages(story(TEN), kit).slice(1).flatMap((p) => texts(p.ops)).map((op) => op[3]).filter((x) => /in a row/.test(x));
  assert.deepEqual(lines, ['9 league titles in a row']);
  const again = full(8).map((x, i) => (i === 4 ? { ...x, pos: 3, champion: false, won: [] } : x)), runs = layPages(story(again), kit).slice(1).flatMap((p) => texts(p.ops)).map((op) => op[3]).filter((x) => /in a row/.test(x));
  assert.deepEqual(runs, ['3 league titles in a row', '3 league titles in a row'], 'two runs: each said once');
});

test('a short career is one page; six to eight cards on a full page of the others', () => {
  for (const n of [1, 2, 3]) assert.equal(layPages(story(many(n)), kit).length, 1);
  for (const [list, least] of [[oneClub(40), 6], [full(40), 6]]) for (const p of layPages(story(list), kit).slice(1, -1)) { const n = p.parts.filter((x) => x.kind === 'season').length; assert.ok(n >= least && n <= 8, String(n)); }
});

test('the cover: every trophy that was won, however many different ones', () => {
  const list = Array.from({ length: 12 }, (_, i) => ({ ...EIGHT[0], key: `c${i}`, year: 2001 + i, called: `${2001 + i}`, won: Array.from({ length: 4 }, (_, k) => ({ id: 5000 + i * 4 + k, name: `Invented Trophy of the North ${i * 4 + k}`, league: false })) }));
  const said = texts(layPages(story(list), kit)[0].ops).map((op) => op[3]).join(' ');
  for (let i = 0; i < 48; i++) assert.ok(new RegExp(`North ${i}\\b`).test(said), String(i));
});

test('nothing is wider than its page, with the longest names, in ten languages', async () => {
  const s = [...many(40).map((x, i) => (i % 3 ? x : { ...x, club: { ...x.club, name: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch United' } }))];
  try {
    for (const code of ['en', 'de', 'fr', 'es', 'pt', 'it', 'nl', 'da', 'no', 'sv']) {
      await setLanguage(code, { keep: false });
      for (const p of layPages(story(s, 'Bartholomew Maximilian Fitzgerald-Wiśniewska-Kowalczyk-Żółtowski'), kit)) {
        for (const [, x, , text, size, heavy] of texts(p.ops)) assert.ok(x >= 0 && x + kit.measure(text, size, heavy) <= p.width - 20, `${code}: ${text}`);
      }
    }
  } finally { await setLanguage('en', { keep: false }); }
});

test('a text in lines: at the spaces, and a word too long by itself is cut', () => {
  assert.deepEqual(wrap(kit, 'one two', 10, false, 1000), ['one two']);
  assert.ok(wrap(kit, 'Llanfairpwllgwyngyll', 10, false, 40).every((l) => kit.measure(l, 10, false) <= 40));
  assert.equal(wrap(kit, 'Llanfairpwllgwyngyll', 10, false, 40).join(''), 'Llanfairpwllgwyngyll');
});

test('the letters: those of the names we meet are in the font, another comes without its mark, or as a question mark', () => {
  for (const x of ['Łukasz Żółć', 'Đorđe Šćepanović', 'Şükrü Büyükçekmeceoğlu İı', 'Åkerlund Ærø Þór Ð', 'Dvořák Ťažký Ľ', 'Ștefan Țîță', 'Õ ő ű Ķ', '£4.6m – 3 €']) assert.equal(kit.letters(x), x);
  assert.equal(kit.letters('Nguyễn Tiến'), 'Nguyen Tien');
  assert.equal(kit.letters('田'), '?');
  assert.equal(kit.letters('a\u202fb\u00a0c'), 'a b c');
});

test('a trophy’s path as PDF: a half circle goes over the top or under', () => {
  assert.equal(pathOf('M1 2H5V6Z'), '1 2 m 5 2 l 5 6 l h');
  assert.match(pathOf('M0 0a5 5 0 0 1 10 0'), /5 -5 c .* 10 0 c$/);
  assert.match(pathOf('M0 0a5 5 0 0 0 10 0'), /5 5 c .* 10 0 c$/);
});

test('the PDF: its objects where its table says, a page each, both fonts whole, and every letter it writes can be read back', async () => {
  const s = story(many(40)), pages = layPages(s, kit);
  for (const without of [false, true]) {
    const had = globalThis.CompressionStream;
    if (without) globalThis.CompressionStream = undefined;                         // an older browser: the same file, not packed
    let bytes;
    try { bytes = await writePdf(pages, { regular, bold, drawingOf: art.drawingOf, title: 'Żółć (1) \\', lang: 'en' }); } finally { globalThis.CompressionStream = had; }
    const objects = readPdf(bytes), of = (what) => objects.filter((o) => o.dict.includes(what));
    assert.equal(of('/Type /Page ').length, pages.length);
    assert.deepEqual(of('/Length1').map((o) => o.stream.length).sort(), [regular, bold].map((f) => f.bytes.length).sort());
    assert.ok(without || bytes.length < 120_000, `${bytes.length} bytes`);
    assert.deepEqual(textsOf(objects), pages.map((p) => texts(p.ops).map((op) => op[3])));
    assert.doesNotMatch(objects.map((o) => o.dict + (o.stream && o.stream.length < 60_000 && !o.dict.includes('/Length1') ? o.stream.toString('latin1') : '')).join(), /NaN|undefined|Infinity/);
  }
});

test('a career without a trophy: its cover has a line of its own', () => {
  assert.ok(texts(layPages(story(BARE), kit)[0].ops).some((op) => op[3].includes('Promoted to the English') && op[4] > 20));
});

test('a file nobody waits for is not made', async () => {
  const stop = new AbortController(), was = [globalThis.fetch, globalThis.FontFace, globalThis.document];
  globalThis.fetch = async (u) => new Response(readFileSync(new URL(`..${u}`, import.meta.url)));
  globalThis.FontFace = class { async load() { return this; } };
  globalThis.document = { fonts: { add() {} }, createElement() { throw new Error('a canvas was made'); } };
  try {
    const making = makeFile('picture', story(many(2)), { signal: stop.signal });
    stop.abort();
    await assert.rejects(making, { name: 'AbortError' });
  } finally { [globalThis.fetch, globalThis.FontFace, globalThis.document] = was; }
});
