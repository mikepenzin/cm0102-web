// The story's one picture, for a chat (storypicture.js): its shape and its smallest letters, that nothing stands on anything else, and
// that every season is in it or counted, however long the career and in ten languages.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { setLanguage } from '../i18n.js';
import { highlightsOf, storyOf } from '../story.js';
import { WIDTH, wonOf } from '../storyblocks.js';
import { layPicture, SMALLEST, TALLEST } from '../storypicture.js';
import { lettersOf, readFont } from '../storypdf.js';
import * as art from '../trophyart.js';
import { BARE, EIGHT, many, NORBRIDGE, TEN } from './story-fake.mjs';

const [regular, bold] = ['Regular', 'Bold'].map((n) => readFont(new Uint8Array(readFileSync(new URL(`../fonts/Inter-${n}.ttf`, import.meta.url)))));
const kit = { ...lettersOf(regular, bold), art }, story = (list, name = 'Aleksandra Wiśniewska-Kowalczyk') => storyOf(name, list, art);
const one = (n) => many(n).map((s) => ({ ...s, club: NORBRIDGE })), full = (n) => Array.from({ length: n }, (_, i) => ({ ...TEN[i % 10], key: `f${i}`, year: 2001 + i, called: `${2001 + i}/${String((2002 + i) % 100).padStart(2, '0')}`, endYear: 2002 + i }));
const texts = (p) => p.ops.filter((op) => op[0] === 'text'), said = (p) => texts(p).map((op) => op[3]).join('\n'), kinds = (p, kind) => p.parts.filter((x) => x.kind === kind);
const CAREERS = [...[1, 3, 10, 20, 40, 80].flatMap((n) => [[`${n} at several clubs`, many(n)], [`${n} at one club`, one(n)], [`${n} full cabinets`, full(n)]]), ['eight', EIGHT], ['bare', BARE]];

// What is wrong with a picture: [] when nothing is.
function faults(p, seasons) {
  const out = [], boxes = [];
  if (p.width !== 1080 || p.width !== WIDTH || p.height > 2160 || p.height > TALLEST) out.push(`size ${p.width} x ${p.height}`);
  for (const op of p.ops) {
    if (op[0] === 'text') {
      const [, x, y, text, size, heavy] = op, wide = kit.measure(text, size, heavy);
      if (size < 28 || size < SMALLEST) out.push(`letters of ${size}: ${text}`);
      if (text) boxes.push([x, y - size * 0.72, x + wide, y + size * 0.05, text]);
    } else if (op[0] === 'trophy') { const [, , x, y, size] = op; if (size < 34) out.push(`a trophy of ${size}`); boxes.push([x + size * 0.12, y + size * 0.08, x + size * 0.88, y + size * 0.92, 'trophy']); }
  }
  for (const [i, a] of boxes.entries()) {
    if (a[0] < 40 || a[2] > p.width - 40 || a[1] < 20 || a[3] > p.height - 20) out.push(`over the edge: ${a}`);
    for (const b of boxes.slice(i + 1)) if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) out.push(`on one another: ${a[4]} | ${b[4]}`);
  }
  const keys = kinds(p, 'season').map((x) => x.key), real = seasons.map((s) => s.key);
  if (new Set(keys).size !== keys.length || keys.length + p.left * (seasons.some((s) => s.half) ? 2 : 1) !== real.length) out.push(`${keys.length} seasons and ${p.left} left of ${real.length}`);
  if (keys.join() !== real.filter((k) => keys.includes(k)).join()) out.push('not in their order');
  return out;
}

test('never taller than twice its width, no letter under 28, nothing on anything else, every season there or counted: ten languages', async () => {
  try {
    for (const code of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
      if (code !== 'en') await setLanguage(code, { keep: false });
      for (const [what, list] of CAREERS) for (const name of [...(code === 'en' ? ['Bo Ek'] : []), 'Bartholomew Maximilian Fitzgerald-Wiśniewska-Kowalczyk-Żółtowski']) assert.deepEqual(faults(layPicture(story(list, name), kit), list), [], `${code}, ${what}`);
    }
  } finally { await setLanguage('en', { keep: false }); }
});

// n years in a league with two tables a season, half of them won.
const argentina = (n) => one(n).flatMap((s, i) => [1, 2].map((half) => ({ ...s, half, key: `${s.key}|${half}`, pos: half === 2 && i % 2 ? 1 : 3 + half, champion: half === 2 && i % 2 === 1, won: half === 2 && i % 2 ? [{ ...s.comp, league: true }] : [], endYear: s.year + half - 1 })));
test('seasons in two halves: one season in every count, both halves there, and each says which it is', () => {
  for (const n of [4, 8, 20, 30]) {
    const list = argentina(n), p = layPicture(story(list), kit), keys = new Set(kinds(p, 'season').map((x) => x.key));
    assert.deepEqual(faults(p, list), [], `${n} years`);
    assert.ok(said(p).includes(`${n} seasons`) && keys.size / 2 + p.left === n, `${n} years: ${keys.size} rows, ${p.left} more`);
    for (const s of list) assert.equal(keys.has(s.key), keys.has(`${s.key.slice(0, -1)}${3 - s.half}`), 'both halves or none');
    if (n >= 20) for (const half of [1, 2]) assert.equal(texts(p).filter((op) => op[3].endsWith(`${half}/2`)).length, keys.size / 2);
  }
});

test('a very long career is laid out at once: 60 rows, two a season', () => {
  const long = story(argentina(30)), t0 = performance.now();
  layPicture(long, kit);
  assert.ok(performance.now() - t0 < 400, `${performance.now() - t0} ms`);
});

test('without the trophies’ drawings, with half seasons and with cups that are not known it holds too', () => {
  const halves = EIGHT.flatMap((s, i) => (i === 3 ? [{ ...s, half: 1, won: [], key: 'h1' }, { ...s, half: 2, key: 'h2' }] : [s])), unknown = TEN.map((s, i) => (i ? s : { ...s, known: false }));
  for (const list of [EIGHT, TEN, many(40)]) assert.deepEqual(faults(layPicture(storyOf('Bo Ek', list), { ...kit, art: null }), list), []);
  assert.deepEqual(faults(layPicture(story(halves), kit), halves), []);
  const p = layPicture(story(unknown), kit);
  assert.deepEqual(faults(p, unknown), []);
  assert.ok(said(p).includes('×10') && !/\d+ cups/.test(said(p)), 'each cup says how often the seasons below show it; the headline says no sum of cups while one season’s are not known');
});

test('every trophy of the cabinet has its number, and it is how often the seasons below show it, known or not', () => {
  for (const [what, list] of [['ten', TEN], ['eight', EIGHT], ['twenty', many(20)]]) for (const known of [true, false]) {
    const s = story(list.map((x, i) => (i ? x : { ...x, known }))), won = wonOf(s, art), p = layPicture(s, kit), rows = kinds(p, 'season');
    assert.equal(p.left, 0);
    for (const x of won) {
      assert.equal(x.count, `×${x.n}`, `${what}: ${x.name}`);
      const inRows = p.ops.filter((op) => op[0] === 'trophy' && op[1] === art.trophyOf(x, false) && rows.some((r) => op[3] >= r.y && op[3] < r.y + r.h && op[2] >= r.x && op[2] < r.x + r.w)).length;
      const alike = won.filter((y) => !y.league && art.trophyOf(y, false) === art.trophyOf(x, false)).reduce((n, y) => n + y.n, 0);
      if (!x.league) assert.equal(inRows, alike, `${what}: ${x.name} in the rows`);
    }
    assert.equal(texts(p).filter((op) => /^×\d+$/.test(op[3])).length, won.length, `${what}: a number each`);
  }
});

test('cups not all known: one quiet line under the cabinet, and only where cups are counted; it fits in ten languages', async () => {
  const LINE = "Not every season's cups are known", first = (list) => list.map((s, i) => (i ? s : { ...s, known: false })), leagues = TEN.map((s) => ({ ...s, won: s.won.filter((x) => x.league) }));
  assert.ok(said(layPicture(story(first(TEN)), kit)).includes(LINE));
  for (const list of [TEN, first(leagues), first(BARE)]) assert.ok(!said(layPicture(story(list), kit)).includes(LINE));
  try {
    for (const code of ['es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
      await setLanguage(code, { keep: false });
      for (const list of [TEN, EIGHT, many(20), full(40), many(80)].map(first)) for (const k of [kit, { ...kit, art: null }]) assert.deepEqual(faults(layPicture(story(list), k), list), [], `${code}, ${list.length}`);
    }
  } finally { await setLanguage('en', { keep: false }); }
});

test('the years, and a club’s own name and years, are whole; a season not shown is said', () => {
  for (const [what, list] of CAREERS) {
    const p = layPicture(story(list), kit), shown = new Set(kinds(p, 'season').map((x) => x.key));
    for (const s of list) if (shown.has(s.key)) assert.ok(texts(p).some((op) => op[3] === s.called), `${what}: ${s.called}`);
    assert.equal(/and \d+ more seasons?/.test(said(p)), p.left > 0, what);
    if (p.left) assert.ok(said(p).includes(`and ${p.left} more season`), what);
    assert.ok(shown.has(list.at(-1).key), `${what}: the last season`);
  }
  for (const list of [one(20), one(30), many(20), many(21), TEN, EIGHT]) assert.equal(layPicture(story(list, 'Bo Ek'), kit).left, 0, `${list.length} seasons`);
});

test('a full cabinet every season: each trophy named once with how often, the run of titles once, cups as pictures', () => {
  const p = layPicture(story(TEN), kit), all = said(p);
  assert.equal(p.ops.filter((op) => op[0] === 'trophy').length, 7 + 9 + TEN.reduce((n, s) => n + s.won.filter((x) => !x.league).length, 0));
  assert.deepEqual(all.match(/.*league titles in a row.*/g), ['9 league titles in a row (2002/03 – 2010/11)']);
  assert.equal(all.match(/Charity/g).length, 1);
  assert.ok(all.includes('×10') && all.includes('×9') && !all.includes('Top scorer'));
  assert.equal(kinds(p, 'club').length, 1);
});

test('the highlights: the best of each kind, not the same twice, and only what the timeline knows for certain', () => {
  const of = (list) => highlightsOf(story(list), art), kindsOf = (list) => of(list).map((x) => x.kind);
  assert.deepEqual(of(EIGHT).slice(0, 4).map((x) => x.kind), ['streak', 'goals', 'win', 'haul']);
  for (const [, list] of CAREERS) { const all = kindsOf(list); assert.equal(new Set(all).size, all.length); assert.ok(!all.includes('streak') || !all.includes('title')); }
  assert.ok(!kindsOf(EIGHT.map((s, i) => (i ? s : { ...s, matches: false, moves: false }))).some((k) => ['win', 'signing', 'sale'].includes(k)));
});
