// The pages of the story's PDF and its picture (storydraw.js, storypdf.js, storyfile.js): what stands where, and that the PDF is one.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLanguage } from '../i18n.js';
import { storyOf } from '../story.js';
import { layPages, layPicture, PAGE, wrap } from '../storydraw.js';
import { CLEAR, MOST, LIGHT, makeFile, scaleOf, sheetOf, TALLEST, WIDTH } from '../storyfile.js';
import { lettersOf, pathOf, readFont, writePdf } from '../storypdf.js';
import * as art from '../trophyart.js';
import { readPdf, textsOf } from './pdf-read.mjs';
import { BARE, EIGHT, many } from './story-fake.mjs';

const [regular, bold] = ['Regular', 'Bold'].map((n) => readFont(new Uint8Array(readFileSync(new URL(`../fonts/Inter-${n}.ttf`, import.meta.url)))));
const kit = { ...lettersOf(regular, bold), art }, story = (list, name = 'Aleksandra Wiśniewska-Kowalczyk') => storyOf(name, list, art);
const flat = (ops) => ops.flatMap((op) => (op[0] === 'clip' ? flat(op[5]) : [op]));
const texts = (ops) => flat(ops).filter((op) => op[0] === 'text');

test('every season stands whole on one page, once, over the foot, and no club’s name ends a page', () => {
  for (const n of [1, 2, 7, 8, 11, 12, 13, 23, 40, 60]) {
    const s = story(many(n)), pages = layPages(s, kit), keys = pages.flatMap((p) => p.parts.filter((x) => x.kind === 'season').map((x) => x.key));
    assert.deepEqual(keys, s.stops.filter((x) => !x.gap).map((x) => x.key), `${n} seasons`);
    pages.forEach((p, i) => {
      let end = 0;
      for (const part of p.parts) { assert.ok(part.y >= end - 0.01, `${n}: parts on one another, page ${i + 1}`); end = part.y + part.h; }
      assert.ok(end <= PAGE.height - 51, `${n}: page ${i + 1} ends at ${end}`);
      assert.ok(!['club', 'again'].includes(p.parts.at(-1).kind), `${n}: a club's name alone at the end of page ${i + 1}`);
      if (i) assert.ok(['club', 'again'].includes(p.parts[0].kind), 'a page begins with its club');
    });
    if (pages.length > 1) assert.ok(pages.at(-1).parts.filter((x) => x.kind === 'season').length > 1 || pages.at(-1).parts[0].kind === 'club' || pages.at(-1).parts.some((x) => x.kind === 'club'), `${n}: one season alone on the last page`);
  }
});

test('nothing is wider than its page, with the longest names, in ten languages', async () => {
  const s = [...many(40).map((x, i) => (i % 3 ? x : { ...x, club: { ...x.club, name: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch United' } }))];
  try {
    for (const code of ['en', 'de', 'fr', 'es', 'pt', 'it', 'nl', 'da', 'no', 'sv']) {
      await setLanguage(code, { keep: false });
      for (const p of [...layPages(story(s, 'Bartholomew Maximilian Fitzgerald-Wiśniewska-Kowalczyk-Żółtowski'), kit), layPicture(story(s), kit)]) {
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

test('the picture: always one, with every season, and small enough for an iPhone', () => {
  for (const n of [1, 8, 40, 120]) {
    const s = layPicture(story(many(n)), kit), full = scaleOf(s), light = scaleOf(s, true);
    assert.equal(s.parts.filter((x) => x.kind === 'season').length, n);
    for (const [scale, most] of [[full, MOST], [light, LIGHT]]) { assert.ok(s.width * scale <= WIDTH + 1e-6 && s.height * scale <= TALLEST + 1e-6 && s.width * s.height * scale * scale <= most * 1.0001); }
    assert.ok(MOST < 16_777_216);
    if (n <= 40) assert.equal(full, WIDTH / s.width, 'forty seasons in full size');
  }
  assert.ok(layPicture(story(EIGHT), kit).height < 1300);
});

test('a very long career’s picture gives up the quiet seasons’ second lines before its letters get small; forty seasons keep them', () => {
  const lines = (sheet) => texts(sheet.ops).filter((op) => op[3].startsWith('Top scorer')).length, across = (sheet, light) => sheet.width * scaleOf(sheet, light);
  const forty = story(many(40)), eighty = story(many(80));
  assert.equal(lines(sheetOf(forty, kit)), lines(layPicture(forty, kit)));
  assert.ok(across(sheetOf(forty, kit)) >= CLEAR && across(sheetOf(forty, kit, true)) >= 800, String(across(sheetOf(forty, kit, true))));
  const long = sheetOf(eighty, kit, true), whole = layPicture(eighty, kit);
  assert.ok(lines(long) < lines(whole) && long.height < whole.height);
  assert.equal(long.parts.length, whole.parts.length, 'every season is there');
});

test('a career without a trophy: its cover has a line of its own', () => {
  for (const sheet of [layPicture(story(BARE), kit), layPages(story(BARE), kit)[0]]) assert.ok(texts(sheet.ops).some((op) => op[3].includes('Promoted to the English') && op[4] === 14));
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
