// Tests of a career's picture and text to share (diarycard.js): what they say, what they leave out, and that every box
// of the strip fits. Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLook, addPeople, careerView, keyOf, setNote } from '../diary.js';
import { cardOf, careerText, careerTitle, createCareerShare, drawCareer, NO_YEARS, ONE_ROW, shelfOf, SHOWN, stripLayout } from '../diarycard.js';
import { MARGIN, PICTURE } from '../sharing.js';
import { BETIS, FA, LC, LEEDS, LIGA, look, people, PREM, results, season } from './diary-fake.mjs';

const recOf = (seasons, name = 'Tom Hartley') => addLook(null, look(seasons, { name }), { at: Date.UTC(2026, 11, 20), day: '2026-12-20' }).rec;
const viewOf = (seasons, name) => careerView(recOf(seasons, name));
const champions = (y, more = []) => season(y, { pos: 1, seed: y, res: results(25, { won: [PREM, ...more] }) });
const long = (n) => Array.from({ length: n }, (_, i) => season(2001 + i, { seed: i }));

test('the text: titles, cups, seasons and clubs, one or many, and none', () => {
  const both = [season(2001), champions(2002, [FA]), champions(2003, [FA, LC]), season(2004, { club: BETIS, comp: LIGA, seed: 4 })];
  assert.equal(careerText(viewOf(both)), '🏆 2 titles and 3 cups in 4 seasons: Tom Hartley at Leeds United and Real Betis.\nCan you do better? Play Championship Manager 01/02 in your browser: https://cm0102.app');
  assert.match(careerText(viewOf([champions(2001)]), 'https://cm0102.app/s/1'), /^🏆 1 title in 1 season: Tom Hartley at Leeds United\.\n.*https:\/\/cm0102\.app\/s\/1$/);
  assert.match(careerText(viewOf([season(2001, { res: results(20, { won: [FA] }) })])), /^🏆 1 cup in 1 season: /);
  assert.match(careerText(viewOf([season(2001)])), /^1 season in Championship Manager 01\/02: Tom Hartley at Leeds United\./);
  const clubs = [LEEDS, BETIS, [3, 'Port Vale'], LEEDS, [5, 'Ajax'], [6, 'PSV']].map((club, i) => season(2001 + i, { club, seed: i }));
  assert.match(careerText(viewOf(clubs)), /Tom Hartley at Leeds United, Ajax, PSV and 2 more\./, 'a club managed twice is one club');
  assert.equal(careerTitle(viewOf(both)), 'Tom Hartley, 2001/02 – 2004/05');
  assert.equal(careerTitle(viewOf([season(2001)])), 'Tom Hartley, 2001/02');
});

test('two halves of a season: one season, each box with the month it ended in', () => {
  const list = [season(2001, { fin: [2001, 349], half: 1 }), season(2001, { fin: [2002, 131], half: 2, seed: 5 }), season(2002, { seed: 6 })], card = cardOf(viewOf(list));
  assert.deepEqual([card.seasons, card.boxes.map((b) => b.year)], [2, ['Dec 01', 'May 02', '02/03']]);
});

test('what is not certain is left out: cups and wins without every result, the best scorer without every player', () => {
  const list = [champions(2001, [FA]), season(2002, { seed: 2, res: results(21, { won: [LC] }) })];
  assert.deepEqual([cardOf(viewOf(list)).cups, cardOf(viewOf(list)).wins], [2, 46]);
  const unread = cardOf(viewOf([list[0], { ...list[1], res: undefined }]));
  assert.deepEqual([unread.titles, unread.cups, unread.wins], [1, 0, null]);
  let rec = recOf(list);
  const k = list.map((s) => keyOf(s.y, s.mark));
  rec = addPeople(rec, k[0], people([[1, 'Mats Ekberg', 38, 40, 280, 3], [2, 'Another', 30, 20, 200, 0]])).rec;
  assert.equal(cardOf(careerView(rec)).best, null, 'a season not read');
  rec = addPeople(rec, k[1], people([[1, 'Mats Ekberg', 38, 38, 280, 3], [2, 'Another', 30, 21, 200, 0]])).rec;
  assert.deepEqual(cardOf(careerView(rec)).best, { name: 'Mats Ekberg', goals: 78 });
});

test('a note is nowhere in what is shared', () => {
  const s = season(2001), rec = setNote(recOf([s]), keyOf(s.y, s.mark), 'secret words', 5);
  const view = { ...careerView(rec) };
  view.seasons[0].draft = { t: 'secret draft', stale: false };
  assert.equal(view.seasons[0].note.text, 'secret words');
  assert.ok(!`${JSON.stringify(cardOf(view))}${careerText(view)}${careerTitle(view)}`.includes('secret'));
});

test('the strip: a space where the club or a year changes; every box inside the picture at any length', () => {
  const card = cardOf(viewOf([season(2001), season(2002, { seed: 1 }), season(2004, { seed: 2 }), season(2005, { seed: 3, club: BETIS })]));
  assert.deepEqual(card.boxes.map((b) => [b.year, b.space]), [['01/02', false], ['02/03', false], ['04/05', true], ['05/06', true]]);
  for (const n of [1, ONE_ROW, ONE_ROW + 1, 32, NO_YEARS - 1, NO_YEARS, SHOWN]) {
    for (const space of [false, true]) {
      const all = stripLayout(Array.from({ length: n }, (_, i) => ({ space: space && i > 0 })), 328);
      assert.ok(all.every((b, i) => b.x >= MARGIN && b.x + b.box <= PICTURE.width - MARGIN + 0.5 && b.box >= 28 && b.y + b.tall < 515
        && all.slice(i + 1).every((o) => o.y !== b.y || o.x >= b.x + b.box + 4 || o.x + o.box <= b.x - 4)), `${n} seasons, spaces ${space}`);
    }
  }
  const more = cardOf(viewOf(long(61)));
  assert.deepEqual([more.seasons, more.boxes.length, more.boxes[0].year, more.years], [61, SHOWN, '02/03', ['2001/02', '2061/62']]);
});

test('the trophies in the picture: one for each season won, a shelf with how often; without every result no cups; none, as before', async () => {
  const canvasOf = await import('@napi-rs/canvas'), art = await import('../trophyart.js');
  const was = Object.getOwnPropertyDescriptor(globalThis, 'Path2D');
  Object.defineProperty(globalThis, 'Path2D', { value: canvasOf.Path2D, configurable: true, writable: true });
  try {
    const drawn = (list, shelf) => {
      const painted = [], said = [], rec = recOf(list), canvas = canvasOf.createCanvas(1, 1), c = canvas.getContext('2d'), fill = c.fillText;
      c.fillText = function (text, ...at) { said.push(text); return fill.call(this, text, ...at); };
      canvas.getContext = () => c;
      const pic = drawCareer(canvas, careerView(rec), shelf && { trophyOf: art.trophyOf, shelves: () => shelf,
        paint: (c, trophy, x, y, size) => { painted.push([trophy.key, x, y, size]); art.paint(c, trophy, x, y, size); } });
      return { painted, said, bytes: pic.toBuffer('image/png') };
    };
    const [prem, fa] = [PREM, FA].map(([id, name]) => ({ id, name })), shelf = [{ ...prem, league: true, n: 2 }, { ...fa, league: false, n: 1 }];
    const list = [season(2001), champions(2002, [FA]), champions(2003)], all = drawn(list, shelf);
    assert.equal(all.painted.length, 4, 'two on the shelf, two in the strip');
    assert.ok(all.painted.every(([, x, y, size]) => x >= MARGIN - 4 && x + size <= PICTURE.width - MARGIN + 4 && y > 260 && y + size < 520), JSON.stringify(all.painted));
    assert.ok(!all.bytes.equals(drawn(list, null).bytes) && drawn(list, null).painted.length === 0);
    const unread = [list[0], list[1], { ...list[2], res: undefined }];
    assert.ok(!drawn(unread, shelf).painted.some(([key]) => key === art.trophyOf(fa).key), 'cups that are not certain are left out');
    const many = Array.from({ length: 40 }, (_, i) => ({ id: 9000 + i, name: `Cup ${i}`, league: i === 0, n: 88 }));
    assert.ok(drawn(list, many).painted.every(([, x, , size]) => x + size <= PICTURE.width - MARGIN), 'as many as fit');
    // The league won every season: no strip of the same trophy, the shelf large in its place, all on it.
    const every = drawn([champions(2001, [FA]), champions(2002)], shelf).painted;
    assert.equal(every.length, 2);
    assert.ok(every.every(([, , y, size]) => size > 78 && y > 330 && y + size < 500), JSON.stringify(every));
    // More seasons than the strip holds: "the last 60 shown" where it stands, not where the trophies are of all of them.
    const count = (all) => drawn(all, shelf).said.find((x) => /^61 seasons/.test(x)), sixtyOne = Array.from({ length: 61 }, (_, i) => champions(2001 + i));
    assert.equal(count([season(2001), ...sixtyOne.slice(1)]), '61 seasons, the last 60 shown');
    assert.equal(count(sixtyOne), '61 seasons');
    // Eight fit; of more, the last words count what is left out, so that all together are the trophies won.
    const eight = drawn(list, many.slice(0, 8).map((x) => ({ ...x, n: 4 }))).painted.filter(([, , y]) => y < 330);
    assert.equal(eight.length, 8);
    assert.deepEqual(shelfOf(many.slice(0, 8), 640, () => 30).more, 0);
    const cut = shelfOf(many, 640, (text) => 15 * text.length);
    assert.ok(cut.more > 0 && cut.shown.length + cut.more / 88 === 40, JSON.stringify([cut.shown.length, cut.more]));
  } finally { if (was) Object.defineProperty(globalThis, 'Path2D', was); else delete globalThis.Path2D; }
});

// A page that shares on a computer: what was sent to the server, what the clipboard has. Each upload gets a link of its own.
async function sharing(fn) {
  const canvasOf = await import('@napi-rs/canvas'), art = await import('../trophyart.js');
  const was = Object.fromEntries(['document', 'navigator', 'fetch', 'ClipboardItem', 'Path2D'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const at = { sent: 0, clip: '', wait: null };
  set('Path2D', canvasOf.Path2D);
  set('document', { createElement: () => Object.assign(canvasOf.createCanvas(1, 1), { toBlob(fn2, type) { fn2(new Blob([this.toBuffer('image/jpeg')], { type })); } }) });
  set('ClipboardItem', class { constructor(x) { this.x = x; } });
  set('navigator', { clipboard: { write: async ([i]) => { at.clip = await (await i.x['text/plain']).text(); }, writeText: async (x) => { at.clip = x; } } });
  set('fetch', async () => { const n = ++at.sent; await at.wait; return new Response(JSON.stringify({ url: `https://cm0102.app/s/${n}` })); });
  try { await fn(at, { trophyOf: art.trophyOf, paint: art.paint, shelves: (view) => view.won }); }
  finally { for (const [k, d] of Object.entries(was)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
}

test('another picture, another link: a cup put right with the same count, the trophies\' pictures come later; the same picture, the same link', () => sharing(async (at, art) => {
  const share = createCareerShare({ log: () => {}, toast: () => {} }), before = viewOf([champions(2001, [FA])]), after = viewOf([champions(2001, [LC])]);
  assert.equal(careerText(before), careerText(after), 'the words are the same');
  await share.send(before, { art });
  await share.send(before, { art });
  await share.send(viewOf([champions(2001, [FA])]), { art });
  assert.equal(at.sent, 1, 'nothing changed: the same link');
  assert.ok(share.text(before, art).endsWith('/s/1'));
  assert.ok(!share.text(after, art).includes('/s/1'), 'the text of the new picture has not the old one\'s link');
  await share.send(after, { art });
  assert.deepEqual([at.sent, share.text(after, art).slice(-4), at.clip.slice(-4)], [2, '/s/2', '/s/2']);
  assert.ok(!/\/s\/\d/.test(share.text(before, null)), 'drawn without the trophies: not the link of the picture with them');
  await share.send(before, { art: null });
  assert.equal(at.sent, 3);
  assert.deepEqual([share.text(before, null).slice(-4), share.text(before, art).slice(-4)], ['/s/3', '/s/1']);
}));

test('a link that comes after the picture changed is not used: neither in the clipboard nor beside the new picture', () => sharing(async (at, art) => {
  const share = createCareerShare({ log: () => {}, toast: () => {} }), before = viewOf([champions(2001, [FA])]), after = viewOf([champions(2001, [LC])]), shown = [];
  let go, now = before;
  at.clip = 'what it had'; at.wait = new Promise((r) => { go = r; });
  const key = share.key(before, art), sent = share.send(before, { art, still: () => share.key(now, art) === key, onLink: (url) => shown.push(url) });
  now = after; go();
  await sent;
  assert.deepEqual([at.clip, shown, /\/s\/\d/.test(share.text(after, art))], ['what it had', [], false]);
}));

test('Share on a computer: the picture goes up as a career, the text with its link is copied, once; no name in the log', async () => {
  const { createCanvas } = await import('@napi-rs/canvas');
  const was = Object.fromEntries(['document', 'navigator', 'fetch', 'ClipboardItem'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  const sent = [], logs = [], toasts = [];
  let clip = '';
  set('document', { createElement: () => Object.assign(createCanvas(1, 1), { toBlob(fn, type) { fn(new Blob([this.toBuffer('image/jpeg')], { type })); } }) });
  set('ClipboardItem', class { constructor(x) { this.x = x; } });
  set('navigator', { clipboard: { write: async ([i]) => { clip = await (await i.x['text/plain']).text(); }, writeText: async (x) => { clip = x; } } });
  set('fetch', async (url, o) => { sent.push([url, o.body.size]); return new Response(JSON.stringify({ url: 'https://cm0102.app/s/00112233445566aa' })); });
  try {
    const share = createCareerShare({ log: (x) => logs.push(x), toast: (x) => toasts.push(x) }), view = viewOf([champions(2001, [FA])]), shown = [];
    assert.ok(share.text(view).endsWith('https://cm0102.app'));
    await share.send(view, { onLink: (u) => shown.push(u) });
    await share.send(view);
    const q = new URL(sent[0][0], 'http://x').searchParams;
    assert.deepEqual([sent.length, q.get('kind'), q.get('title')], [1, 'career', 'Tom Hartley, 2001/02']);
    assert.ok(sent[0][1] > 5000 && clip.endsWith('/s/00112233445566aa') && shown.length === 1 && toasts.length === 2);
    assert.equal(share.text(view), clip);
    await share.copy(view);
    assert.equal(share.text(view), clip);
    assert.ok(!/Hartley|cm0102\.app|Leeds/.test(logs.join()), logs.join());
    await share.send(viewOf([champions(2001, [FA]), season(2002, { seed: 3 })]));
    assert.equal(sent.length, 2, 'played on: another picture, another link');
    await share.send(viewOf([season(2001, { seed: 9 })]), { still: () => false });
    assert.ok(clip.includes('2 seasons'), 'left before its link came: the clipboard keeps what it had');
  } finally { for (const [k, d] of Object.entries(was)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
});
