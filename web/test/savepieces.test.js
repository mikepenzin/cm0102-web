// The Career diary's reader (savepieces.js) against career.js on made-up saves: every fact of every season, whatever the
// size of the pieces; and what differs on purpose. docs/superpowers/specs/2026-12-22-career-diary-design.md, section 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builtSave, careerSave } from './career-fake.mjs';
import { openCareer, openSeasons } from '../career.js';
import { openLight, SaveReader, readerOf, serve } from '../savepieces.js';
import { addLook, careerView, keyOf } from '../diary.js';

const LEEDS = 1, DERBY = 2, BETIS = 3, YORK = 4, BURY = 5, PREM = 7, LIGA = 40, FA = 351, LC = 352, SUPER = 353, RESERVES = 900;
const CLUBS = ['Nobody', 'Leeds United', 'Derby County', 'Real Betis', 'York City', 'Bury'];
const COMPS = [[PREM, 'English Premier Division'], [LIGA, 'Spanish First Division'], [FA, 'English FA Cup'], [LC, 'English League Cup'], [SUPER, 'Community Shield'], [RESERVES, 'English Reserve League']];
const blobOf = (bytes) => new Blob([bytes]);
const read = async (bytes, how = {}, opts) => { const r = await SaveReader.open(blobOf(bytes), how); return { r, look: await r.look(opts) }; };

// Seasons of a league of five clubs, 2001 on, at random (from seed): matches, tables, cups, players who come and go.
function world({ years = 6, seed = 1, date = null, moves = {} } = {}) {
  let s = seed;
  const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
  const spec = { clubs: CLUBS, comps: COMPS, tables: [], trophies: [], matches: [], players: [], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [] }, { first: 'Ann', second: 'Other', club: DERBY, finishes: [] }] };
  for (let i = 0; i < 40; i++) spec.players.push({ first: `First${i}`, second: `Second${i}`, ...(i % 7 === 0 ? { common: `Common${i}` } : {}), records: [], club: 1 + (i % 5) });
  let mine = LEEDS;
  for (let y = 2001; y < 2001 + years; y++) {
    mine = moves[y] ?? mine;
    const clubs = [1, 2, 3, 4, 5], row = new Map(clubs.map((c) => [c, [0, 0, 0, 0, 0, 0, 0]]));
    let day = 230;
    const play = (comp, home, away, yy = y, dd = day) => {
      const hg = rnd(5), ag = rnd(4);
      spec.matches.push([comp, home, away, hg, ag, yy, dd]);
      if (comp === PREM) for (const [c, us, them] of [[home, hg, ag], [away, ag, hg]]) { const r = row.get(c); r[0]++; r[us > them ? 1 : us < them ? 3 : 2]++; r[4] += us; r[5] += them; r[6] += us > them ? 3 : us === them ? 1 : 0; }
      return [hg, ag];
    };
    for (const home of clubs) for (const away of clubs) if (home !== away) { day += 12; play(PREM, home, away, day > 365 ? y + 1 : y, day > 365 ? day - 365 : day); }
    play(RESERVES, mine, YORK, y, 300);
    spec.matches.push([PREM, mine, YORK, -1, -1, y, 364]);
    const table = clubs.map((c) => [c, row.get(c)]).sort((a, b) => b[1][6] - a[1][6] || (b[1][4] - b[1][5]) - (a[1][4] - a[1][5]) || a[0] - b[0]);
    table.forEach(([c, r], k) => spec.tables.push([y, PREM, c, k + 1, ...r]));
    spec.trophies.push([PREM, y + 1, table[0][0], table[1][0]]);
    for (const [cup, d] of [[LC, 60], [FA, 137]]) {
      const [a, b] = [1 + rnd(5), 1 + rnd(4)], other = b >= a ? b + 1 : b, [hg, ag] = play(cup, a, other, y + 1, d);
      spec.trophies.push([cup, y + 1, ...(hg >= ag ? [a, other] : [other, a])]);
    }
    const [a, b] = [1, 2], [hg, ag] = play(SUPER, a, b, y, 224);
    spec.trophies.push([SUPER, y, ...(hg >= ag ? [a, b] : [b, a])]);
    spec.managers[0].finishes.push([y + 1, 130, mine, PREM, table.findIndex(([c]) => c === mine) + 1]);
    spec.managers[1].finishes.push([y + 1, 130, DERBY, PREM, table.findIndex(([c]) => c === DERBY) + 1]);
    for (const p of spec.players) {
      const games = rnd(5) ? 1 + rnd(38) : 0, leaves = rnd(4) === 0;
      p.records.push([y, p.club, 2, games, rnd(12), games * (5 + rnd(4)), rnd(4), leaves ? 1000 * rnd(9000) : -1]);
      p.records.push([y, p.club, 3, 4, 2, 24, 0]);
      if (leaves) { p.club = 1 + ((p.club + rnd(4)) % 5); if (rnd(2)) p.records.push([y, p.club, 2, 1 + rnd(9), rnd(3), 40, 0]); }
    }
  }
  spec.managers[0].club = mine;
  spec.date = date ?? [2001 + years, 200];
  return spec;
}

// One season of career.js in the reader's words.
function asCareer(career, manager, s) {
  const r = career.review(manager, s.year), side = (m) => (m ? [m.us, m.them, m.opponent, m.compName, m.home ? 1 : 0] : null);
  const own = (x) => x.comp === s.comp;
  return { y: s.year, club: [s.club, s.clubName], comp: [s.comp, s.compName], pos: s.pos, lg: r.row ? [r.row.p, r.row.w, r.row.d, r.row.l, r.row.gf, r.row.ga, r.row.pts] : null,
    champ: r.trophies.some((x) => x.won && own(x)), rec: [r.record.w, r.record.d, r.record.l, r.record.gf, r.record.ga], big: side(r.biggestWin), bad: side(r.worstDefeat),
    won: r.trophies.filter((x) => x.won).map((x) => x.comp).sort(), lost: r.trophies.filter((x) => !x.won && !own(x)).map((x) => x.comp).sort(),
    signing: r.signing, sale: r.sale, players: career.people(s.club, s.year).players };
}
async function compare(bytes, how) {
  const career = await openCareer(blobOf(bytes)), { r, look } = await read(bytes, how), list = [];
  for (const p of look.places) for (const s of p.seasons) list.push({ place: p.place, key: keyOf(s.y, s.mark) });
  const people = await r.read(list);
  let n = 0;
  for (const p of look.places) {
    const manager = career.game.staff.count - 1 - p.place;
    assert.equal(p.name, career.staffName(manager));
    assert.deepEqual(p.seasons.map((s) => s.y), career.seasons(manager).filter((s) => !s.running).map((s) => s.year).reverse());
    for (const s of p.seasons) {
      const want = asCareer(career, manager, career.seasons(manager).find((x) => x.year === s.y)), ppl = people.people.find((x) => x.place === p.place && x.key === keyOf(s.y, s.mark)).ppl;
      assert.deepEqual({ y: s.y, club: s.club, comp: s.comp, pos: s.pos, lg: s.lg, champ: s.champ, rec: s.res.rec, big: s.res.big, bad: s.res.bad,
        won: s.res.won.map(([c]) => c).sort(), lost: s.res.lost.map(([c]) => c).sort(),
        signing: ppl.in ? { name: ppl.in[0], fee: ppl.in[1], from: ppl.in[2] } : null, sale: ppl.out ? { name: ppl.out[0], fee: ppl.out[1], to: ppl.out[2] } : null,
        players: ppl.p.map(([, name, apps, goals, points, mom]) => ({ name, apps, goals, mom, rating: Math.round((points / apps) * 100) / 100 })) }, want, `${p.name} ${s.y}`);
      n++;
    }
  }
  return { n, look, people };
}

test('reader: every fact of every season as career.js has it, whatever the size of a piece', async () => {
  for (const [seed, how] of [[1, {}], [2, { piece: 997 }], [3, { piece: 128 }], [4, { piece: 5000 }]]) {
    const { n, look } = await compare(await builtSave(world({ seed, moves: { 2004: BETIS } })), how);
    assert.equal(n, 12);
    assert.deepEqual(look.odd, []);
    assert.equal(look.g, 2007200);
  }
});

test('reader: the fixtures each in a file of their own, as saves before 0.6.2 have them', async () => {
  assert.equal((await compare(await builtSave({ ...world({ seed: 5, years: 3 }), merged: false }), { piece: 300 })).n, 6);
});

test('reader: the stand-in of the Season review', async () => {
  const bytes = await careerSave(), { look } = await read(bytes);
  assert.equal(look.places.length, 1);
  assert.equal(look.places[0].place, 1);
  assert.equal(look.places[0].name, 'Anna Testa');
  assert.deepEqual(look.places[0].seasons.map((s) => [s.y, s.pos, s.champ, s.res?.rec]), [[2001, 1, true, [1, 1, 1, 6, 3]], [2002, 3, false, [1, 0, 1, 4, 2]]]);
});

// ---- What is hard ----

const hundred = (club, comp, y, { pos = 1, row = [38, 20, 10, 8, 60, 40, 70], others = [DERBY, YORK] } = {}) => [club, ...others].map((c, k) => [y, comp, c, k === 0 ? pos : k + (k >= pos ? 1 : 0), ...row]);
const spec = (more) => ({ clubs: CLUBS, comps: COMPS, date: [2010, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [] }], tables: [], ...more });
const cupsOf = (look) => look.places[0].seasons.map((s) => [s.res.won.map(([c]) => c), s.res.lost.map(([c]) => c)]);

// C230: two editions of a cup end for the club in one calendar year.
test('reader: a cup won in March and the next edition lost in November: each in its season, whenever it is read', async () => {
  const finishes = [[2002, 130, LEEDS, PREM, 2], [2003, 130, LEEDS, PREM, 2], [2004, 130, LEEDS, PREM, 2]], want = [[[LC], []], [[], []], [[], []]];
  for (const seasons of [1, 2, 3]) {
    const { look } = await read(await builtSave(spec({ date: [2001 + seasons, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: finishes.slice(0, seasons) }],
      tables: [2001, 2002, 2003].slice(0, seasons).flatMap((y) => hundred(LEEDS, PREM, y, { pos: 2 })),
      trophies: [[LC, 2002, LEEDS, DERBY], ...(seasons > 1 ? [[LC, 2003, YORK, DERBY]] : [])],
      matches: [[LC, LEEDS, YORK, 2, 0, 2001, 300], [LC, LEEDS, DERBY, 1, 0, 2002, 65], ...(seasons > 1 ? [[LC, BURY, LEEDS, 1, 0, 2002, 310]] : [])] })));
    assert.deepEqual(cupsOf(look), want.slice(0, seasons), `read after ${seasons}`);
    assert.deepEqual(look.odd, []);
  }
});

test('reader: a final lost in March, the next edition won in December against the same club', async () => {
  const base = { managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 130, LEEDS, PREM, 2], [2003, 130, LEEDS, PREM, 2]] }], tables: [2001, 2002].flatMap((y) => hundred(LEEDS, PREM, y, { pos: 2 })),
    matches: [[PREM, LEEDS, YORK, 1, 1, 2001, 300], [LC, LEEDS, DERBY, 0, 1, 2002, 65], [LC, LEEDS, DERBY, 3, 0, 2002, 340]] };
  const { look } = await read(await builtSave(spec({ ...base, trophies: [[LC, 2002, DERBY, LEEDS], [LC, 2002, LEEDS, DERBY]] })));
  assert.deepEqual(cupsOf(look), [[[], [LC]], [[LC], []]]);
});

test('reader: a trophy no match explains is left out and named, never guessed', async () => {
  const { look } = await read(await builtSave(spec({ managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 130, LEEDS, PREM, 2]] }], tables: hundred(LEEDS, PREM, 2001, { pos: 2 }),
    trophies: [[LC, 2002, LEEDS, DERBY], [FA, 2002, LEEDS, DERBY]], matches: [[PREM, LEEDS, YORK, 1, 1, 2001, 300], [LC, LEEDS, YORK, 1, 0, 2002, 20], [LC, LEEDS, BURY, 1, 0, 2002, 200], [FA, LEEDS, BURY, 1, 0, 2002, 137]] })));
  assert.deepEqual(cupsOf(look), [[[FA], []]], 'one run that year: a competition without a final');
  assert.deepEqual(look.odd, [{ comp: 'English League Cup', year: 2002, won: true, ends: 2 }]);
});

test('reader: two titles in a league with a long winter break: a title each season', async () => {
  const matches = [2005, 2006].flatMap((y) => [[LIGA, LEEDS, DERBY, 2, 0, y, 60], [LIGA, LEEDS, YORK, 1, 0, y, 150], [LIGA, BURY, LEEDS, 0, 1, y, 240], [LIGA, LEEDS, BURY, 1, 0, y, 305]]);
  for (const seasons of [1, 2]) {
    const years = [2005, 2006].slice(0, seasons), { look } = await read(await builtSave(spec({ date: [2005 + seasons, 10], matches,
      managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: years.map((y) => [y, 305, LEEDS, LIGA, 1]) }], tables: years.flatMap((y) => hundred(LEEDS, LIGA, y)), trophies: years.map((y) => [LIGA, y, LEEDS, DERBY]) })));
    assert.deepEqual(look.places[0].seasons.map((s) => [s.y, s.champ, s.res.won.map(([c]) => c), s.res.rec]), years.map((y) => [y, true, [LIGA], [4, 0, 0, 5, 0]]));
  }
});

test('reader: two leagues finished in one season at one club: two seasons, and no match in both', async () => {
  const { r, look } = await read(await builtSave(spec({ managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2005, 305, LEEDS, LIGA, 1], [2006, 130, LEEDS, PREM, 1]] }],
    tables: [...hundred(LEEDS, LIGA, 2005), ...hundred(LEEDS, PREM, 2005)], trophies: [[LIGA, 2005, LEEDS, DERBY], [PREM, 2006, LEEDS, DERBY]],
    matches: [[LIGA, LEEDS, DERBY, 2, 0, 2005, 60], [LIGA, LEEDS, YORK, 1, 0, 2005, 250], [PREM, LEEDS, YORK, 1, 1, 2006, 20]], players: [{ first: 'A', second: 'B', records: [[2005, LEEDS, 2, 30, 30, 200, 1]] }] }))), p = look.places[0];
  assert.deepEqual(p.seasons.map((s) => [s.y, s.comp[0], s.champ, s.res.rec]), [[2005, LIGA, true, [2, 0, 0, 3, 0]], [2005, PREM, true, [0, 1, 0, 1, 1]]]);
  assert.notEqual(p.seasons[0].mark, p.seasons[1].mark);
  const people = await r.read(p.seasons.map((s) => ({ place: 0 + p.place, key: keyOf(s.y, s.mark) })));
  assert.deepEqual(people.people.map((x) => x.ppl.p[0][3]), [30, 30]);
});

test('reader: a player who left and came back in a season: both his spells are counted', async () => {
  const bytes = await builtSave(spec({ managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 130, LEEDS, PREM, 1]] }], tables: hundred(LEEDS, PREM, 2001),
    players: [{ first: 'Mats', second: 'Ekberg', records: [[2001, LEEDS, 2, 10, 9, 80, 1], [2001, DERBY, 2, 4, 3, 28, 0], [2001, LEEDS, 2, 12, 11, 90, 2]] }] }));
  const { r, look } = await read(bytes), s = look.places[0].seasons[0], { people } = await r.read([{ place: look.places[0].place, key: keyOf(s.y, s.mark) }]);
  assert.deepEqual(people[0].ppl.p, [[0, 'Mats Ekberg', 22, 20, 170, 3]]);
});

test('reader: a table with a gap waits while the season runs; a season is settled by the game\'s date', async () => {
  const one = (date, tables) => builtSave(spec({ date, managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 130, LEEDS, PREM, 1]] }], tables, matches: [[PREM, LEEDS, YORK, 1, 0, 2001, 300]] }));
  const whole = hundred(LEEDS, PREM, 2001), gap = whole.filter((r) => r[3] !== 2);
  const of = async (date, t) => { const { look } = await read(await one(date, t)), [s] = look.places[0].seasons; return [s.whole, s.over, addLook(null, look.places[0], { at: 1, day: '2026-12-22' }).added]; };
  assert.deepEqual(await of([2002, 131], whole), [true, false, 1]);
  assert.deepEqual(await of([2002, 131], gap), [false, false, 0]);
  assert.deepEqual(await of([2002, 169], gap), [false, false, 0]);
  assert.deepEqual(await of([2002, 170], gap), [false, true, 1]);
});

test('reader: the matches gone from an old season: said so, its league title still known', async () => {
  const w = world({ seed: 6 }), { look } = await read(await builtSave({ ...w, matches: w.matches.filter((m) => m[5] > 2002) }));
  const p = look.places[1], v = careerView(addLook(null, p, { at: 1, day: '2026-12-22' }).rec);
  assert.deepEqual(p.seasons.map((s) => Boolean(s.none)), [true, true, false, false, false, false]);
  assert.deepEqual(v.seasons.at(-1).results, { none: true });
  assert.equal(v.totals.known, 4);
});

test('reader: only what the diary lacks is read; a removed career not at all; no results when they are not asked for', async () => {
  const bytes = await builtSave(world({ seed: 7, years: 4 })), { look } = await read(bytes), p = look.places[1], keys = p.seasons.map((s) => keyOf(s.y, s.mark));
  const known = (list) => Object.fromEntries(list.map((n, i) => [`${p.place}|${keys[i]}`, n]).filter(([, n]) => n));
  const had = async (list, opts) => (await read(bytes, {}, { known: known(list), ...opts })).look.places[1].seasons.map((s) => Boolean(s.res));
  assert.deepEqual(await had([2, 2, 2, 2]), [false, false, false, true], 'the last one always: a cup final can have been played again');
  assert.deepEqual(await had([2, 2, 2, 0]), [false, false, true, true], 'and the one before a new season');
  assert.deepEqual(await had([2, 1, 2, 2]), [false, true, false, true]);
  assert.deepEqual(await had([3, 3, 3, 0]), [false, false, false, false]);
  assert.deepEqual(await had([0, 0, 0, 0], { results: false }), [false, false, false, false]);
});

test('reader: players not archived yet are not a season without players', async () => {
  const w = world({ seed: 8, years: 2, date: [2003, 172] });
  for (const p of w.players) p.records = p.records.filter((r) => r[0] < 2002);
  const { r, look } = await read(await builtSave(w)), p = look.places[1], keys = p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) }));
  assert.deepEqual((await r.read(keys)).people.map((x) => x.key), [keys[0].key]);
  const { r: later } = await read(await builtSave({ ...w, date: [2003, 300] }));
  assert.deepEqual((await later.read(keys)).people.map((x) => [x.ppl.done, x.ppl.p.length > 0]), [[1, true], [1, false]], 'months later it is so for good');
});

test('reader: lists that go back in their part are read right', async () => {
  const w = world({ seed: 9, years: 3 });
  assert.equal((await compare(await builtSave({ ...w, backwards: true }), { piece: 700 })).n, 6);
});

test('reader: a damaged or cut save, or one without a part, fails with a message, and a stop stops', async () => {
  const bytes = await builtSave(world({ seed: 10, years: 2 }));
  const all = async (b, how) => { const { r, look } = await read(b, how); await r.read(look.places.flatMap((p) => p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) })))); };
  await all(bytes);
  for (const cut of [100, 0x416ec + 10, bytes.length - 40]) await assert.rejects(all(bytes.slice(0, cut)), (e) => typeof e.key === 'string', `cut at ${cut}`);
  // Any byte of the parts changed: a wrong fact can't be told, but nothing hangs or breaks without a message.
  let s = 11;
  for (let i = 0; i < 60; i++) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const b = bytes.slice(), o = 0x416ec + (s % (b.length - 0x416ec));
    b[o] = 0x7f; b[o + 1] = 0x7f;
    try { await all(b); } catch (e) { assert.equal(typeof e.key, 'string', String(e.stack)); }
  }
  let pieces = 0;
  await assert.rejects(all(bytes, { check: () => { if (++pieces > 3) throw new Error('stopped'); } }), /stopped/);
});

// ---- The worker ----

// A worker as the browser's: its own side is serve(), messages are copied and come later.
function fakeWorker({ broken = false } = {}) {
  const port = { postMessage: (m) => setTimeout(() => { if (!w.gone) w.onmessage({ data: structuredClone(m) }); }) };
  const w = { gone: false, asked: 0, terminate() { w.gone = true; }, postMessage(m) { w.asked++; if (broken) setTimeout(() => w.onerror({}), 1); else setTimeout(() => { if (!w.gone) port.onmessage({ data: m }); }); } };
  serve(port);
  return w;
}

test('reader: in a worker, in the page, and in the page when the worker does not start: the same', async () => {
  const blob = blobOf(await builtSave(world({ seed: 12, years: 2 }))), want = (await SaveReader.open(blob)).look();
  for (const makeWorker of [() => fakeWorker(), () => null, () => { throw new Error('no workers'); }, () => fakeWorker({ broken: true })]) {
    const r = readerOf(blob, { makeWorker }), look = await r.look();
    assert.deepEqual(look, await want);
    const s = look.places[0].seasons[0];
    assert.equal((await r.read([{ place: look.places[0].place, key: keyOf(s.y, s.mark) }])).people.length, 1);
    r.end();
    await assert.rejects(r.look(), (e) => e.stopped === true);
  }
});

test('reader: ended while it reads: the worker is gone at once and the read says it was stopped', async () => {
  const blob = blobOf(await builtSave(world({ seed: 12, years: 2 })));
  for (const makeWorker of [() => fakeWorker(), () => null]) {
    const r = readerOf(blob, { makeWorker }), look = r.look();
    r.end();
    await assert.rejects(look, (e) => e.stopped === true);
  }
  await assert.rejects(readerOf(blobOf(new Uint8Array(10)), { makeWorker: () => fakeWorker() }).look(), (e) => e.key === 'it is too short to be a saved game');
});

// The year ledger's look (yearbook.js): the managers and seasons career.js openSeasons gives, field by field.
const lightOf = (c) => c.managers().map((m) => ({ ...m, seasons: c.seasons(m.id) }));
async function sameLight(bytes, label) {
  const old = lightOf(await openSeasons(blobOf(bytes)));
  assert.deepEqual(lightOf(await openLight(blobOf(bytes))), old, label);
  return old;
}
test('the year ledger\'s look: the same managers and seasons as career.js openSeasons', async () => {
  let running = 0;
  for (const [label, spec] of [['six seasons', world()], ['moves', world({ seed: 3, moves: { 2003: BETIS, 2005: LEEDS } })], ['a season under way', world({ date: [2007, 300] })],
    ['just finished', world({ date: [2007, 140] })], ['long', world({ years: 30, seed: 9 })]]) {
    for (const backwards of [false, true]) running += (await sameLight(await builtSave({ ...spec, backwards }), label)).flatMap((m) => m.seasons).filter((s) => s.running).length;
  }
  assert.ok(running, 'some had one under way');
  // Two finishes in one year: the first of the list only, as ever. Two leagues of the calendar year. No club now. No finish.
  const two = world({ years: 2 });
  two.managers[0].finishes.push([2002, 125, BETIS, LIGA, 3], [2003, 300, BETIS, LIGA, 1]);
  two.managers.push({ first: 'Free', second: 'Man', club: -1, finishes: [[2002, 130, YORK, PREM, 4]] }, { first: 'New', second: 'Man', club: BURY, finishes: [] });
  const list = await sameLight(await builtSave(two), 'two in a year'), of = (name) => list.find((m) => m.name === name).seasons.map((s) => s.year);
  assert.deepEqual([of('Tom Hartley'), of('Free Man'), of('New Man')], [[2003, 2002, 2001], [2001], [2003]]);
  const plain = await careerSave();
  await sameLight(plain, 'the review\'s own stand-in');
});

test('the year ledger\'s look: what is no career is refused by both; a reader that breaks says so', async () => {
  for (const bytes of [await careerSave({ withCareer: false }), new Uint8Array(500)]) {
    const [a, b] = await Promise.all([openSeasons, openLight].map((f) => f(blobOf(bytes)).then(() => null, (e) => e)));
    assert.ok(a && b && !b.broke);
    assert.equal(b.key, a.key);
  }
  const bytes = await careerSave(), dead = () => { const w = { postMessage: () => setImmediate(() => { w.onmessage({ data: { n: 0 } }); w.onerror(); }), terminate() {} }; return w; };
  await assert.rejects(openLight(blobOf(bytes), { makeWorker: dead }), (e) => e.broke === true);
  let ended = false;
  await assert.rejects(openLight(blobOf(bytes), { makeWorker: () => ({ postMessage() {}, terminate() { ended = true; } }), limit: 20 }), (e) => e.broke === true);
  assert.ok(ended, 'no answer: its worker is ended');
});
