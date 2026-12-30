// The Career diary's reader (savepieces.js) against career.js on made-up saves: every fact of every season, whatever the
// size of the pieces; and what differs on purpose. docs/superpowers/specs/2026-12-22-career-diary-design.md, section 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { builtSave, careerSave } from './career-fake.mjs';
import { openCareer } from '../career.js';
import { SaveReader, readerOf, serve } from '../savepieces.js';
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

// C262: the database has the winners of the year the game begins in, from before its first match.
const firstYear = (more, finish = [2002, 130, LEEDS, PREM, 2]) => spec({ date: [2002, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [finish] }], tables: hundred(LEEDS, finish[3], 2001, { pos: finish[4] }), ...more });
test('reader: a cup of the year before the game, left in the autumn: not won, and no lost final', async () => {
  for (const [why, matches] of [
    ['out against another club', [[LC, YORK, LEEDS, 1, 0, 2001, 300], [FA, LEEDS, YORK, 0, 1, 2001, 330]]],
    ['out against the club of that final', [[LC, DERBY, LEEDS, 0, 1, 2001, 280], [LC, DERBY, LEEDS, 0, 0, 2001, 300], [FA, LEEDS, DERBY, 0, 1, 2001, 330], [FA, BETIS, BURY, 1, 0, 2001, 333], [LC, YORK, BURY, 1, 0, 2001, 330]]]]) {
    const { look } = await read(await builtSave(firstYear({ trophies: [[LC, 2001, LEEDS, DERBY], [FA, 2001, DERBY, LEEDS]], matches: [[PREM, LEEDS, YORK, 1, 1, 2001, 250], ...matches] })));
    assert.deepEqual([cupsOf(look), look.odd], [[[[], []]], []], why);
  }
});

test('reader: a short cup of the first year: its semi-finals days before the final don\'t hide it, another tie of the round does', async () => {
  const of = async (...more) => (await read(await builtSave(spec({ date: [2002, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 131, LEEDS, PREM, 5]] }], tables: hundred(LEEDS, PREM, 2001, { pos: 5 }),
    trophies: [[LC, 2001, LEEDS, DERBY]], matches: [[LC, LEEDS, DERBY, 2, 1, 2001, 210], ...more] })))).look.places[0].seasons[0].res.won.map(([c]) => c);
  assert.deepEqual(await of([LC, LEEDS, YORK, 2, 0, 2001, 207], [LC, BETIS, DERBY, 0, 1, 2001, 206]), [LC]);
  assert.deepEqual(await of([LC, BETIS, YORK, 0, 1, 2001, 206]), [], 'a round of more than one tie');
  assert.deepEqual(await of([LC, LEEDS, YORK, 0, 1, 2001, 240]), [], 'the winner went on');
});

test('reader: a final played in the autumn the game begins: won, also right after it', async () => {
  const matches = [[SUPER, LEEDS, DERBY, 1, 0, 2001, 224], [LIGA, LEEDS, YORK, 1, 0, 2001, 100], [LC, LEEDS, BURY, 2, 0, 2001, 270], [LC, YORK, DERBY, 0, 2, 2001, 277], [LC, DERBY, LEEDS, 1, 0, 2001, 300], [LC, LEEDS, DERBY, 2, 0, 2001, 307]];
  for (const date of [[2001, 320], [2002, 200]]) {
    const { look } = await read(await builtSave(firstYear({ date, trophies: [[SUPER, 2001, LEEDS, DERBY], [LC, 2001, LEEDS, DERBY]], matches }, [2001, 310, LEEDS, LIGA, 2])));
    assert.deepEqual(cupsOf(look), [[[SUPER, LC], []]], date.join('/'));
  }
});

// No league table in the save yet: the season of the first finish is the save's first.
test('reader: the first winter, before any league table: a cup of the database is not this season\'s', async () => {
  const of = async (more, finish = [2001, 310, LEEDS, LIGA, 2]) => cupsOf((await read(await builtSave(firstYear({ date: [2002, 13], tables: [], matches: [[LIGA, LEEDS, YORK, 1, 0, 2001, 100], [LC, LEEDS, DERBY, 0, 2, 2001, 300]], ...more }, finish)))).look);
  assert.deepEqual(await of({ trophies: [[LC, 2001, LEEDS, BURY], [LC, 2001, DERBY, LEEDS]] }), [[[], [LC]]], 'the final lost, and the older one won');
  assert.deepEqual(await of({ trophies: [[LC, 2001, LEEDS, BURY]] }), [[[], []]], 'only the older one');
  assert.deepEqual(await of({ trophies: [[LC, 2001, DERBY, LEEDS]], matches: [[LIGA, LEEDS, YORK, 1, 0, 2001, 100], [LC, LEEDS, DERBY, 0, 2, 2001, 300], [LC, YORK, BURY, 1, 0, 2001, 303]] }), [[[], []]], 'no final: others played on');
});

test('reader: a league with a winter break: the title of the year before the game is not the first season\'s', async () => {
  const matches = [[LIGA, LEEDS, DERBY, 2, 0, 2001, 220], [LIGA, LEEDS, YORK, 1, 0, 2001, 340], [LIGA, BURY, LEEDS, 0, 1, 2002, 55], [LIGA, LEEDS, BURY, 1, 0, 2002, 128]];
  for (const [first, second] of [[LEEDS, DERBY], [DERBY, LEEDS], [LEEDS, YORK]]) {
    const { look } = await read(await builtSave(firstYear({ matches, trophies: [[LIGA, 2001, first, second], [LIGA, 2002, YORK, BURY]] }, [2002, 130, LEEDS, LIGA, 3])));
    assert.deepEqual([look.places[0].seasons[0].champ, cupsOf(look), look.odd], [false, [[[], []]], []]);
  }
});

test('reader: the club\'s goals with the play-offs, only with every match there; the table\'s when it has more', async () => {
  const league = [[PREM, LEEDS, DERBY, 2, 0, 2001, 250], [PREM, YORK, LEEDS, 1, 2, 2001, 300], [PREM, LEEDS, YORK, 3, 1, 2002, 40]], playoff = [PREM, LEEDS, DERBY, 2, 1, 2002, 135];
  const of = async (matches, { gf = 7, goals = 9, ends = 200 } = {}) => {
    const { r, look } = await read(await builtSave(spec({ date: [2002, ends], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2002, 130, LEEDS, PREM, 1]] }], tables: hundred(LEEDS, PREM, 2001, { row: [3, 3, 0, 0, gf, 2, 9] }),
      matches, players: [{ first: 'A', second: 'B', records: [[2001, LEEDS, 2, 4, goals, 30, 1]] }] })));
    const s = look.places[0].seasons[0];
    const [{ ppl }] = (await r.read([{ place: look.places[0].place, key: keyOf(s.y, s.mark) }], { results: false })).people;
    return [ppl.all, ppl.done ?? 0];
  };
  assert.deepEqual(await of([...league, playoff]), [9, 1]);
  assert.deepEqual(await of([...league, playoff], { goals: 4 }), [9, 0], 'five goals of players who are gone');
  assert.deepEqual(await of([...league, playoff], { goals: 10 }), [9, 1]);
  assert.deepEqual(await of(league, { gf: 8, goals: 8 }), [8, 1], 'Japan: the goals of extra time are in the table alone');
  assert.deepEqual(await of(league.slice(1), { goals: 7 }), [undefined, 1], 'a match is not there: the table');
});

test('reader: two titles in a league with a long winter break: a title each season', async () => {
  const matches = [2005, 2006].flatMap((y) => [[LIGA, LEEDS, DERBY, 2, 0, y, 60], [LIGA, LEEDS, YORK, 1, 0, y, 150], [LIGA, BURY, LEEDS, 0, 1, y, 240], [LIGA, LEEDS, BURY, 1, 0, y, 305]]);
  for (const seasons of [1, 2]) {
    const years = [2005, 2006].slice(0, seasons), { look } = await read(await builtSave(spec({ date: [2005 + seasons, 10], matches,
      managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: years.map((y) => [y, 305, LEEDS, LIGA, 1]) }], tables: years.flatMap((y) => hundred(LEEDS, LIGA, y)), trophies: years.map((y) => [LIGA, y, LEEDS, DERBY]) })));
    assert.deepEqual(look.places[0].seasons.map((s) => [s.y, s.champ, s.res.won.map(([c]) => c), s.res.rec]), years.map((y) => [y, true, [LIGA], [4, 0, 0, 5, 0]]));
  }
});

// C266: Croatia's leagues write no finish when two neighbours of the table are level on points (0x689ad0, 0x5148e0, 0x514c60).
test('reader: a season in Croatia whose finish the game never wrote: from the final table, only when the job is sure', async () => {
  const HNL = 80, of = async (jobs, { finishes = [], tables = hundred(LEEDS, HNL, 2001), date = [2002, 200], nations = ['England', 'Croatia'], ...more } = {}) => {
    const { r, look } = await read(await builtSave(spec({ comps: [...COMPS, [HNL, 'Prva HNL', 1]], nations, date, tables, managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes, jobs }], ...more })));
    return Object.assign(look.places[0]?.seasons ?? [], { r, place: look.places[0]?.place });
  };
  const start = [2001, 194, LEEDS, 1], shown = (l) => l.map((s) => [s.y, s.pos, s.comp[0], s.over]);
  const cup = { trophies: [[HNL, 2002, LEEDS, DERBY], [FA, 2002, LEEDS, YORK]], matches: [[HNL, LEEDS, DERBY, 2, 0, 2001, 250], [HNL, YORK, LEEDS, 0, 1, 2002, 134], [FA, LEEDS, YORK, 1, 0, 2002, 148]] };
  const won = await of([start], cup), [s] = won;
  assert.deepEqual([shown(won), s.champ, s.whole, s.lg[4], s.res.rec, s.res.won.map(([c]) => c).sort()], [[[2001, 1, HNL, true]], true, true, 60, [3, 0, 0, 4, 0], [FA, HNL].sort()]);
  assert.equal((await won.r.read([{ place: won.place, key: keyOf(s.y, s.mark) }])).places[0].seasons.length, 1, 'its players can be asked for');
  // The same mark in a later save, with the seasons after it.
  const two = await of([start], { date: [2003, 200], tables: [...hundred(LEEDS, HNL, 2001), ...hundred(LEEDS, HNL, 2002, { pos: 2 })], finishes: [[2003, 134, LEEDS, HNL, 2]] });
  assert.deepEqual([shown(two), two[0].mark], [[[2001, 1, HNL, true], [2002, 2, HNL, true]], s.mark], 'and one that was written stays once');
  // Not before the season is over; not one who left, came late or changed clubs in its last weeks; not without a job entry.
  assert.deepEqual(shown(await of([start], { date: [2002, 160] })), []);
  for (const [why, jobs] of [['left in March', [start, [2002, 80, LEEDS, 2]]], ['came in May', [[2002, 130, LEEDS, 1]]], ['left in June', [start, [2002, 150, LEEDS, 2]]], ['another club since', [start, [2002, 20, DERBY, 1], [2002, 100, DERBY, 2]]], ['no entry', []]]) {
    assert.deepEqual(shown(await of(jobs)), [], why);
  }
  assert.deepEqual(shown(await of([start, [2002, 20, LEEDS, 2], [2002, 20, DERBY, 1]])), [[2001, 2, HNL, true]], 'the club he had moved to');
  // Any other nation's league writes its finishes: a table without one is no season of his (a state championship).
  assert.deepEqual(shown(await of([start], { nations: ['England', 'Brazil'] })), []);
});

// Poland's first division plays two groups to November and two more to May, and writes finishes only after the first (0x689b78).
test('reader: Poland: the place in the autumn\'s group is no finish; the season is the final table\'s', async () => {
  const LIGA1 = 81, start = [2001, 194, LEEDS, 1], autumn = [2001, 307, LEEDS, LIGA1, 2];
  const of = async (more = {}) => {
    const { look } = await read(await builtSave(spec({ comps: [...COMPS, [LIGA1, 'I liga', 1]], nations: ['England', 'Poland'], date: [2002, 200], tables: hundred(LEEDS, LIGA1, 2001),
      managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [autumn], jobs: [start] }], trophies: [[LIGA1, 2001, YORK, DERBY], [LIGA1, 2002, LEEDS, DERBY]],
      matches: [[LIGA1, LEEDS, DERBY, 2, 0, 2001, 250], [LIGA1, YORK, LEEDS, 0, 1, 2002, 134]], ...more })));
    return (look.places[0]?.seasons ?? []).map((s) => [s.y, s.fin, s.pos, s.champ, s.res?.rec.slice(0, 3)]);
  };
  assert.deepEqual(await of(), [[2001, [2002, 169], 1, true, [2, 0, 0]]]);
  for (const date of [[2001, 340], [2002, 40], [2002, 160]]) assert.deepEqual(await of({ date, tables: hundred(LEEDS, LIGA1, 2001, { pos: 2 }), trophies: [] }), [], 'not over');
  // In the first winter the save has no league table at all, and the finish is there.
  assert.deepEqual(await of({ date: [2001, 340], tables: [], trophies: [], without: ['club league history.tmp'] }), []);
  // The title of May is not the next autumn's; one who left in the winter has no season there.
  const two = { date: [2003, 200], tables: [...hundred(LEEDS, LIGA1, 2001), ...hundred(LEEDS, LIGA1, 2002, { pos: 3 })], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [autumn, [2002, 307, LEEDS, LIGA1, 1]], jobs: [start] }] };
  assert.deepEqual((await of(two)).map((s) => s.slice(0, 4)), [[2001, [2002, 169], 1, true], [2002, [2003, 169], 3, false]]);
  assert.deepEqual(await of({ managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [autumn], jobs: [start, [2002, 20, LEEDS, 2]] }] }), []);
  // Another nation's: a place that the final table doesn't have is no season to keep.
  assert.deepEqual(await of({ nations: ['England', 'Norway'] }), []);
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

// Argentina's league as the game keeps it (seen in a save of its own engine, 22 December 2026): two tables a season, August
// to December and February to May; both are season 2001 in the clubs' rows, the first half's first; both titles are rows of
// the year after. The history of the years before has two titles of one year too.
const HALVES = 63;
const halves = ({ pos, titles, managers = [[2001, 349], [2002, 131]], years = 1, club = LEEDS }) => {
  const spec = { clubs: CLUBS, comps: [...COMPS, [HALVES, 'Argentine First Division']], tables: [], trophies: [[HALVES, 1999, YORK, BURY], [HALVES, 1999, BURY, YORK], [HALVES, 2001, LEEDS, BURY]], matches: [], players: [],
    managers: [{ first: 'Tom', second: 'Hartley', club, finishes: managers.map(([y, d], i) => [y, d, club, HALVES, pos[i]]) }], date: [2001 + years, 200] };
  pos.forEach((p, i) => {
    const y = 2001 + (i >> 1), spring = i % 2, others = [2, 3, 4, 5];
    for (const [k, c] of [...others.slice(0, p - 1), club, ...others.slice(p - 1)].entries()) spec.tables.push([y, HALVES, c, k + 1, 4, c === club ? 2 : 1, 1, 1, 5 + i, 4, c === club ? 7 : 4]);
    for (let g = 0; g < 4; g++) spec.matches.push([HALVES, club, others[g], 1 + i, 0, y + spring, (spring ? 40 : 230) + g * 12]);
  });
  titles.forEach(([year, first, second]) => spec.trophies.push([HALVES, year, first, second]));
  return spec;
};
test('a league of two tables a season: each half its own table, matches and title (Argentina)', async () => {
  const of = async (spec) => (await read(await builtSave(spec))).look.places[0].seasons.map((s) => [s.fin.join('/'), s.pos, s.lg?.[4], s.whole, s.champ, s.res.rec, s.res.won.length]);
  // Seventh in December, champions in May: the title is the May season's, though both are rows of 2002.
  assert.deepEqual(await of(halves({ pos: [3, 1], titles: [[2002, YORK, BURY], [2002, LEEDS, YORK]] })), [['2001/349', 3, 5, true, false, [4, 0, 0, 4, 0], 0], ['2002/131', 1, 6, true, true, [4, 0, 0, 8, 0], 1]]);
  assert.deepEqual((await of(halves({ pos: [1, 2], titles: [[2002, LEEDS, BURY], [2002, YORK, LEEDS]] }))).map((s) => s[4]), [true, false]);
  assert.deepEqual((await of(halves({ pos: [1, 1], titles: [[2002, LEEDS, BURY], [2002, LEEDS, YORK]] }))).map((s) => s[4]), [true, true]);
  // In January: one half so far. The title of 2001, before the game's first match, is not his.
  assert.deepEqual((await of({ ...halves({ pos: [2], titles: [[2002, YORK, LEEDS]], managers: [[2001, 349]] }), date: [2002, 10] })).map((s) => [s[1], s[4]]), [[2, false]]);
});
// Brazil's state championships end in May, and their table and title name that same year; the national league follows from August.
test('reader: Brazil: a state championship belongs to the year it ends in, before the national league of that year', async () => {
  const STATE = 83, NATIONAL = 84, CUP = 85;
  const one = (more = {}) => spec({ comps: [...COMPS, [STATE, 'Campeonato Paulista', 1], [NATIONAL, 'Campeonato Brasileiro', 1], [CUP, 'Copa do Brasil', 1]], nations: ['England', 'Brazil'], date: [2003, 20],
    managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 139, LEEDS, STATE, 2], [2001, 311, LEEDS, NATIONAL, 3], [2002, 116, LEEDS, STATE, 1], [2002, 311, LEEDS, NATIONAL, 1]] }],
    tables: [...hundred(LEEDS, STATE, 2001, { pos: 2, row: [15, 9, 3, 3, 28, 9, 30] }), ...hundred(LEEDS, NATIONAL, 2001, { pos: 3, row: [1, 1, 0, 0, 1, 0, 3] }), ...hundred(LEEDS, STATE, 2002, { row: [22, 18, 2, 2, 48, 18, 56] }), ...hundred(LEEDS, NATIONAL, 2002)],
    trophies: [[STATE, 2001, YORK, LEEDS], [NATIONAL, 2001, LEEDS, DERBY], [STATE, 2002, LEEDS, YORK], [CUP, 2002, LEEDS, BETIS], [NATIONAL, 2002, YORK, LEEDS]],
    matches: [[STATE, LEEDS, YORK, 1, 1, 2001, 100], [NATIONAL, LEEDS, YORK, 1, 0, 2001, 300], [NATIONAL, LEEDS, DERBY, 2, 0, 2001, 338], [STATE, LEEDS, YORK, 4, 0, 2002, 110], [CUP, LEEDS, BETIS, 2, 0, 2002, 190], [NATIONAL, YORK, LEEDS, 3, 0, 2002, 338]], ...more });
  const { look } = await read(await builtSave(one()));
  assert.deepEqual(look.places[0].seasons.map((s) => [s.y, s.fin[1], s.pos, s.lg[0], s.champ, s.res.rec.slice(0, 3), s.res.won.map(([c]) => c)]), [
    [2001, 139, 2, 15, false, [0, 1, 0], []], [2001, 311, 3, 1, true, [2, 0, 0], [NATIONAL]],
    [2002, 116, 1, 22, true, [1, 0, 0], [STATE]], [2002, 311, 1, 38, false, [1, 0, 1], [CUP]]]);
  // The first season's title without its final is the database's, as before.
  const lost = await read(await builtSave(one({ matches: [[NATIONAL, LEEDS, YORK, 1, 0, 2001, 300]] })));
  assert.equal(lost.look.places[0].seasons[1].champ, false);
  // Another nation's league that ends in May names the year before.
  assert.deepEqual((await read(await builtSave(one({ nations: ['England', 'Spain'] })))).look.places[0].seasons.filter((s) => s.fin[1] === 116).map((s) => s.y), [2001]);
});

test('reader: Brazil: a state with two tables in one spring: two halves, one title', async () => {
  const STATE = 83, put = (finishes, date = [2002, 200]) => spec({ comps: [...COMPS, [STATE, 'Campeonato Pernambucano', 1]], nations: ['England', 'Brazil'], date, managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes }],
    tables: [...hundred(LEEDS, STATE, 2001), ...hundred(LEEDS, STATE, 2002, { pos: 2, row: [9, 7, 1, 1, 20, 5, 22] }), ...hundred(LEEDS, STATE, 2002, { row: [9, 9, 0, 0, 30, 6, 27] })], trophies: [[STATE, 2002, LEEDS, YORK]],
    matches: [[STATE, LEEDS, YORK, 1, 0, 2002, 60], [STATE, LEEDS, YORK, 0, 1, 2002, 72], [STATE, LEEDS, YORK, 4, 0, 2002, 110]] });
  const of = async (...a) => (await read(await builtSave(put(...a)))).look.places[0].seasons.map((s) => [s.y, s.half, s.pos, s.lg[1], s.champ, s.res?.rec.slice(0, 3) ?? null]);
  const both = [[2002, 72, LEEDS, STATE, 2], [2002, 120, LEEDS, STATE, 1]];
  assert.deepEqual(await of(both), [[2002, 1, 2, 7, false, [1, 0, 1]], [2002, 2, 1, 9, true, [1, 0, 0]]]);
  assert.deepEqual(await of([both[0]]), [[2002, 1, 2, 7, false, [1, 0, 1]]]);
  assert.deepEqual(await of([both[1]]), [[2002, 2, 1, 9, true, null]], 'one who came for the second: when it began is not known');
  // Bahia's big clubs join in the second table: a finish without a match in the first is no season, and its other matches are the second's.
  const late = put(both); late.tables[3].splice(4, 7, 0, 0, 0, 0, 0, 0, 0); late.matches = [[FA, LEEDS, YORK, 1, 0, 2002, 50], late.matches[2]];
  assert.deepEqual((await read(await builtSave(late))).look.places[0].seasons.map((s) => [s.half, s.pos, s.res.rec[0]]), [[2, 1, 2]]);
});

// Turkey's third level: a classification group's row has the first phase's results in it, but only its own count of matches.
test('a second table that carries the first one\'s results: its matches are all of them, its goals counted once', async () => {
  const LIG = 82, side = (y, list) => list.map(([club, pos, ...row]) => [y, LIG, club, pos, ...row]);
  const one = spec({ comps: [...COMPS, [LIG, 'Second League Category B']], date: [2002, 200], managers: [{ first: 'Tom', second: 'Hartley', club: LEEDS, finishes: [[2001, 342, LEEDS, LIG, 2], [2002, 138, LEEDS, LIG, 1]] }],
    tables: [...side(2001, [[LEEDS, 2, 2, 1, 0, 1, 3, 2, 3], [DERBY, 1, 2, 1, 1, 0, 4, 2, 4], [YORK, 3, 2, 0, 1, 1, 1, 4, 1]]), ...side(2001, [[LEEDS, 1, 2, 3, 0, 1, 8, 3, 9], [DERBY, 2, 2, 2, 1, 1, 6, 5, 7], [YORK, 3, 2, 0, 2, 2, 2, 8, 2]])],
    matches: [[LIG, LEEDS, DERBY, 3, 0, 2001, 250], [LIG, YORK, LEEDS, 2, 0, 2001, 300], [LIG, LEEDS, YORK, 3, 1, 2002, 60], [LIG, DERBY, LEEDS, 0, 2, 2002, 100]],
    players: [{ first: 'A', second: 'B', records: [[2001, LEEDS, 2, 4, 8, 30, 1]] }] });
  const { r, look } = await read(await builtSave(one)), p = look.places[0];
  assert.deepEqual(p.seasons.map((s) => [s.half, s.lg.slice(0, 5)]), [[1, [2, 1, 0, 1, 3]], [2, [4, 3, 0, 1, 8]]]);
  const { people } = await r.read(p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) })));
  assert.deepEqual(people.map((x) => [x.ppl.all, x.ppl.done]), [[8, 1], [8, 1]]);
});

test('C276: a career read in January, before its league has a table, and again when it has: one career, one season each', async () => {
  const whole = halves({ pos: [3, 1], titles: [[2002, YORK, BURY], [2002, LEEDS, YORK]] }), first = halves({ pos: [3], titles: [], managers: [[2001, 349]] });
  let rec = null; const kept = [];
  for (const spec of [{ ...first, tables: [], date: [2002, 13] }, { ...first, tables: [], date: [2002, 88], without: ['club league history.tmp'] }, { ...first, date: [2002, 147] }, whole]) {
    const { look } = await read(await builtSave(spec));
    rec = addLook(rec, { ...look.places[0], g: look.g }, { at: kept.length + 1, day: '2026-12-23' }).rec;
    kept.push(rec && Object.values(rec.s).map((s) => s.fin.join('/')).sort());
  }
  assert.deepEqual(kept, [null, null, ['2001/349'], ['2001/349', '2002/131']]);
});
test('a league of two tables a season: which half it is, and the goals of both for the players (C268)', async () => {
  const one = halves({ pos: [3, 1], titles: [[2002, YORK, BURY], [2002, LEEDS, YORK]] });
  one.players = [{ first: 'A', second: 'B', records: [[2001, LEEDS, 2, 8, 12, 60, 1]] }];
  const { r, look } = await read(await builtSave(one)), p = look.places[0];
  assert.deepEqual(p.seasons.map((s) => s.half), [1, 2]);
  const { people } = await r.read(p.seasons.map((s) => ({ place: p.place, key: keyOf(s.y, s.mark) })));
  assert.deepEqual(people.map((x) => [x.ppl.all, x.ppl.done]), [[12, 1], [12, 1]]);
});
test('a league of two tables a season: who came in January or in July has his own half only; the marks stay', async () => {
  const spring = halves({ pos: [1, 2], titles: [[2002, LEEDS, BURY], [2002, YORK, LEEDS]] });
  spring.managers[0].finishes = [[2002, 131, LEEDS, HALVES, 2]];
  const [s] = (await read(await builtSave(spring))).look.places[0].seasons;
  assert.deepEqual([s.lg[4], s.whole, s.champ, s.res.rec, s.res.won], [6, true, false, [4, 0, 0, 8, 0], []]);
  const july = halves({ pos: [2, 3, 1, 4], years: 2, titles: [[2002, YORK, LEEDS], [2002, BURY, YORK], [2003, LEEDS, BURY], [2003, BURY, YORK]], managers: [[2001, 349], [2002, 131], [2002, 349], [2003, 131]] });
  const all = (await read(await builtSave(july))).look.places[0].seasons;
  assert.deepEqual(all.map((x) => [x.lg[4], x.champ, x.res.rec[0], x.res.rec[3]]), [[5, false, 4, 4], [6, false, 4, 8], [7, true, 4, 12], [8, false, 4, 16]]);
  july.managers[0].finishes = july.managers[0].finishes.slice(2);
  assert.deepEqual((await read(await builtSave(july))).look.places[0].seasons.map((x) => [x.mark, x.res.rec]), all.slice(2).map((x) => [x.mark, x.res.rec]));
});

test('a title in the autumn of the save\'s first season: the database\'s is not his, one of the calendar year is', async () => {
  // Argentina's second division: first in December 2001; the title of 2001 is the season before the save's.
  const second = { ...halves({ pos: [1], titles: [[2001, LEEDS, BETIS]], managers: [[2001, 349]] }), date: [2002, 95] };
  second.trophies = second.trophies.filter((r) => r[1] !== 2001 || r[3] === BETIS);
  const of = async (spec) => (await read(await builtSave(spec))).look.places[0].seasons.map((s) => [s.pos, s.champ, s.res.won.length]);
  assert.deepEqual(await of(second), [[1, false, 0]]);
  // Japan: the title is played off, so its two clubs need not be the table's first two; the league began in March.
  const japan = structuredClone(second);
  japan.matches.unshift([HALVES, LEEDS, YORK, 1, 0, 2001, 68]);
  assert.deepEqual(await of(japan), [[1, true, 1]]);
  // Norway: the table's first two are the title's. No match of it is needed.
  const norway = structuredClone(second), two = norway.tables.find((r) => r[3] === 2)[2];
  norway.trophies.push([HALVES, 2001, LEEDS, two]); norway.trophies = norway.trophies.filter((r) => r[3] !== BETIS);
  assert.deepEqual(await of(norway), [[1, true, 1]]);
});
test('a half\'s players are the whole season\'s: not called complete before the summer', async () => {
  const done = async (date, more) => { const r = await SaveReader.open(blobOf(await builtSave({ ...halves(more), date }))), { places } = await r.look(), ids = places[0].seasons.map((s) => ({ place: places[0].place, key: Object.keys({ [`${s.y}.${s.mark.slice(0, 8)}`]: 1 })[0] }));
    return (await r.read(ids)).people.map((x) => x.ppl.done ?? 0); };
  const first = { pos: [1], titles: [], managers: [[2001, 349]] };
  assert.deepEqual(await done([2002, 95], first), [], 'April of the first season: not put away yet');
  assert.deepEqual(await done([2002, 95 + 200], first), [1], 'a season that ended in the autumn: by the next one');
  assert.deepEqual(await done([2002, 180], { pos: [1, 2], titles: [] }), []);
  assert.deepEqual(await done([2002, 280], { pos: [1, 2], titles: [] }), [1, 1]);
});
