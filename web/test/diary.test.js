// The Career diary's record (diary.js): recognising a career, merging two devices, notes, removal, what is certain.
// The design: docs/superpowers/specs/2026-12-22-career-diary-design.md, sections 1, 2, 4, 5 and 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addLook, addPeople, bringBack, bytesOf, careerView, cleanCareer, cleanNote, findCareer, isRemoved, keyOf, MAX_CAREER, mergeCareers,
  removeCareer, resultKey, sameCareer, sameFacts, seasonMark, setNote, settleNote, versionsOf } from '../diary.js';
import { BETIS, FA, LC, LEEDS, LIGA, PREM, look, people, results, season } from './diary-fake.mjs';

const at = (n) => 1.8e12 + n * 1000, day = '2026-12-22';
const see = (rec, seasons, n = 1, opts) => addLook(rec, look(seasons, opts), { at: at(n), day }).rec;
const k = (s) => keyOf(s.y, s.mark);
const three = [season(2001), season(2002, { pos: 3 }), season(2003, { pos: 1, res: results(25, { won: [PREM, FA] }) })];
const both = (a, b) => { const x = mergeCareers(a, b), y = mergeCareers(b, a); assert.deepEqual(x, y, 'the same in either order'); return x; };
const roundTrip = (rec) => assert.deepEqual(cleanCareer(JSON.parse(JSON.stringify(rec))), rec, 'checked again it stays the same');

// ---- Section 2: when two saves are the same career ----

test('diary: a career from a save: its seasons linked, its id from the place and the first season alone', () => {
  const { rec, added } = addLook(null, look(three), { at: at(1), day });
  assert.equal(added, 3);
  assert.match(rec.id, /^[0-9a-f]{24}$/);
  assert.equal(see(null, three.slice(0, 1)).id, rec.id, 'the same career after its first season');
  assert.notEqual(see(null, three, 1, { place: 1 }).id, rec.id, 'another human place is another career');
  assert.deepEqual(three.map((s) => rec.s[k(s)].up), [undefined, k(three[0]), k(three[1])]);
  assert.equal(rec.s[k(three[0])].d, day);
  roundTrip(rec);
});

test('diary: the mark holds ids and numbers, never a name, and the order the rows came in does not matter', () => {
  const x = { fin: [2002, 131], club: 1, comp: 2, pos: 1, table: [{ pos: 1, club: 1, p: 1, w: 1, d: 0, l: 0, gf: 2, ga: 0, pts: 3 }, { pos: 2, club: 9, p: 1, w: 0, d: 0, l: 1, gf: 0, ga: 2, pts: 0 }] };
  assert.equal(seasonMark(x), seasonMark({ ...x, table: [...x.table].reverse().map((r) => ({ ...r, clubName: 'Renamed' })) }));
  assert.notEqual(seasonMark(x), seasonMark({ ...x, table: x.table.map((r, i) => (i ? { ...r, ga: 3 } : r)) }));
});

test('diary: the save renamed or copied, the manager renamed: the same career, each season once', () => {
  const rec = see(null, three), found = findCareer([rec], look(three, { name: 'T. Hartley' }));
  assert.equal(found, rec);
  const again = addLook(found, look(three, { name: 'T. Hartley' }), { at: at(2), day: '2026-12-24' });
  assert.equal(again.added, 0);
  assert.equal(again.rec.name, 'T. Hartley', 'the newer save names him');
  assert.equal(Object.keys(again.rec.s).length, 3);
  assert.equal(again.rec.s[k(three[0])].d, day, 'the day first seen stays');
  assert.equal(addLook(again.rec, look(three, { name: 'Old name' }), { at: at(1), day }).rec.name, 'T. Hartley', 'an older save does not');
});

test('diary: two careers of one name at one club are two; the save finds its own', () => {
  const a = see(null, three), other = [season(2001, { seed: 4 })], b = see(null, other);
  assert.notEqual(a.id, b.id);
  assert.equal(findCareer([a, b], look(other)), b);
  assert.equal(findCareer([a], look(other)), null);
  assert.equal(findCareer([a, b], look(three, { place: 2 })), null, 'the same seasons at another place are the friend\'s career');
});

test('diary: an older save played on: one career, the shared seasons once, two versions; an old copy is none', () => {
  let rec = see(null, three, 5);
  const back = [three[0], three[1], season(2003, { pos: 8, seed: 9 })];
  rec = see(rec, back, 3);
  assert.equal(Object.keys(rec.s).length, 4);
  let v = versionsOf(rec);
  assert.deepEqual(v.map((x) => x.tip), [k(three[2]), k(back[2])], 'the one whose save is newest is first');
  assert.equal(versionsOf(rec, k(back[2]))[0].tip, k(back[2]), 'or the one the player chose');
  rec = see(rec, three.slice(0, 2), 9);                     // an old copy that ends on the shared path, written last
  v = versionsOf(rec);
  assert.deepEqual(v.map((x) => x.tip), [k(three[2]), k(back[2])], 'it is no version and does not change which is shown');
  rec = see(rec, back, 10);
  assert.equal(versionsOf(rec)[0].tip, k(back[2]));
  assert.equal(careerView(rec).totals.seasons, 3, 'the totals count the version shown');
  assert.equal(careerView(rec).totals.titles, 0);
  assert.equal(careerView(rec, k(three[2])).totals.titles, 1);
});

test('diary: what a career has won, each competition once under its latest name, with how often', () => {
  const won = (list) => careerView(see(null, list)).won.map((x) => [x.name, x.league, x.n]);
  const champ = (y, cups, comp = PREM) => season(y, { pos: 1, seed: y, comp, res: results(25, { won: [comp, ...cups] }) });
  assert.deepEqual(won([season(2001)]), []);
  assert.deepEqual(won([champ(2001, [FA]), champ(2002, [FA, LC]), season(2003, { seed: 3, res: results(20, { won: [LC] }) }), champ(2004, [], [PREM[0], 'Premier League'])]).sort(),
    [['English FA Cup', false, 2], ['English League Cup', false, 2], ['Premier League', true, 3]]);
  const v = careerView(see(null, [champ(2001, [FA]), season(2002, { res: undefined, seed: 2 })]));
  assert.equal(v.won.reduce((n, x) => n + x.n, 0), v.totals.titles + v.totals.cups);
});

test('diary: another club, a year out, a club managed twice', () => {
  const rec = see(null, [three[0], three[1], season(2004, { club: BETIS, comp: LIGA, pos: 9 }), season(2005, { seed: 3 })]);
  const v = careerView(rec);
  assert.deepEqual(v.clubs.map((c) => [c.name, c.from, c.to]), [['Leeds United', 2001, 2003], ['Real Betis', 2004, 2005], ['Leeds United', 2005, 2006]]);
  assert.deepEqual(v.strip.map((x) => (x.gap ? 'gap' : `${x.pos}${x.moved ? ' moved' : ''}`)), ['5', '3', 'gap', '9 moved', '5 moved']);
  assert.deepEqual(v.strip.map((x) => x.label), v.seasons.map((s) => s.label).reverse(), 'each box has its season\'s name, a year with none finished too');
  assert.deepEqual(v.seasons.map((s) => [s.label, Boolean(s.gap)]), [['2005/06', false], ['2004/05', false], ['2003/04', true], ['2002/03', false], ['2001/02', false]]);
});

test('diary: two leagues finished in one season are both kept, by date', () => {
  const nov = season(2005, { club: [77, 'IFK Göteborg'], comp: [80, 'Allsvenskan'], fin: [2005, 305] }), may = season(2005, { fin: [2006, 131] });
  const rec = see(null, [nov, may]), v = careerView(rec);
  assert.deepEqual(v.seasons.map((s) => s.club.name), ['Leeds United', 'IFK Göteborg']);
  assert.ok(v.strip.every((x) => !x.gap));
});

test('diary: a season waits for its whole table while it runs, and is kept once it is over', () => {
  const half = season(2003, { whole: false, over: false });
  assert.equal(Object.keys(see(null, [three[0], three[1], half]).s).length, 2);
  assert.equal(addLook(null, look([half]), { at: at(1), day }).rec, null, 'no season yet: no career');
  assert.equal(Object.keys(see(null, [three[0], three[1], { ...half, over: true }]).s).length, 3);
});

// C276: the finish comes with the league's last round, the final table only after every later stage (0x6849aa to 0x6849fa):
// in Argentina in December and in May. A mark made between them is of no table, and the career would be there twice.
test('diary: C276: a finish without its final table is no season yet, also after the new year and in the summer; then it is the same career', () => {
  const table = { fin: [2003, 340], y: 2003 }, done = { ...season(2003), ...table }, none = { ...done, mark: 'f'.repeat(32), whole: false, lg: null };
  const at2 = (seasons, g) => addLook(null, { ...look(seasons), g }, { at: at(1), day }).rec;
  for (const g of [2003350, 2004013, 2004147, 2004180, 2004272]) {
    assert.equal(at2([none], g), null, String(g));
    assert.deepEqual(Object.keys(at2([three[0], none], g).s), [k(three[0])], 'the seasons before it are kept');
  }
  const rec = addLook(at2([three[0], none], 2004013), { ...look([three[0], done]), g: 2004150 }, { at: at(2), day }).rec;
  assert.deepEqual(Object.keys(rec.s).length, 2);
  assert.equal(Object.keys(at2([three[0], none], 2004273).s).length, 2, 'one that never comes stops no career');
  assert.equal(Object.keys(at2([three[0], none, season(2004)], 2005200).s).length, 3);
});

// ---- Settled results ----

test('diary: results read before the season was over are read again, and settled ones never change', () => {
  const early = season(2001, { over: false, res: results(20, { g: 2002140 }) });
  let rec = see(null, [early]);
  assert.equal(careerView(rec).seasons[0].results.value.over, false);
  assert.equal(careerView(rec).wants[0].people, true);
  rec = see(rec, [{ ...early, over: true, res: results(21, { won: [FA], g: 2002175 }) }], 2);
  const s = Object.values(rec.s)[0];
  assert.equal(s.now, undefined);
  assert.equal(careerView(rec).totals.cups, 1);
  const next = season(2002);
  rec = see(rec, [{ ...early, over: true, res: results(21, { won: [FA], g: 2002175 }) }, next], 3);
  const other = see(rec, [{ ...early, over: true, res: results(3) }, next], 4);
  assert.deepEqual(other.s, rec.s, 'a later read of a settled season changes nothing');
});

test('diary: the cup final played again: each version shows its own', () => {
  const lost = season(2001, { res: results(20, { lost: [FA] }) }), won = { ...lost, res: results(21, { won: [FA] }) };
  assert.equal(lost.mark, won.mark, 'the league is the same');
  const nextA = season(2002, { seed: 1 }), nextB = season(2002, { seed: 2 });
  let rec = see(null, [lost, nextA], 1);
  rec = see(rec, [won], 2);                                          // gone back, the final won, saved before the next league ends
  assert.equal(Object.keys(rec.s[k(lost)].res).length, 2);
  assert.equal(careerView(rec).totals.cups, 0, 'the season that follows says which final it follows');
  rec = see(rec, [won, nextB], 3);
  assert.equal(careerView(rec, k(nextA)).totals.cups, 0);
  assert.equal(careerView(rec, k(nextB)).totals.cups, 1);
  // The last season of a save has no season after it: the tip says which.
  let end = see(null, [lost], 1);
  end = see(end, [won], 2);
  assert.equal(careerView(end).totals.cups, 1, 'the newest save');
  assert.equal(careerView(both(see(null, [lost], 1), see(null, [won], 2))).totals.cups, 1, 'on two devices too');
  roundTrip(rec);
});

test('diary: two endings are told apart by the matches, and the league title comes later if its row does', () => {
  const m = [[2001, 230, 7, 1, 2, 3, 0], [2002, 130, 351, 2, 1, 1, 1]];
  assert.match(resultKey(m), /^[0-9a-f]{8}$/);
  assert.notEqual(resultKey(m), resultKey([m[0], [...m[1].slice(0, 6), 0]]));
  const s = season(2001, { pos: 1, over: false }), rec = see(null, [{ ...s, champ: false }]);
  assert.equal(careerView(see(rec, [{ ...s, champ: true }], 2)).totals.titles, 1);
  assert.equal(careerView(both(rec, see(rec, [{ ...s, champ: true }], 2))).totals.titles, 1);
});

test('diary: results unknown: no invented total, no milestone after them, first place is not a title', () => {
  const champ = { ...season(2002, { pos: 1, seed: 1, res: null }), none: 1 };
  const v = careerView(see(null, [season(2001, { res: results(90) }), champ, season(2003, { seed: 2, pos: 1, res: results(30, { won: [PREM, FA] }) })]));
  assert.equal(v.seasons[1].champions, false, 'first, and no title without the trophy');
  assert.deepEqual(v.seasons[1].results, { none: true });
  assert.equal(v.totals.known, 2);
  assert.equal(v.totals.seasons, 3);
  assert.deepEqual(v.seasons[0].milestones, [{ kind: 'title' }], 'the 100th win and the first cup may have been in the season before');
  const known = careerView(see(null, [season(2001), { ...champ, champ: true }]));
  assert.equal(known.totals.titles, 1, 'the title needs no matches');
  assert.deepEqual(known.seasons[0].milestones, [{ kind: 'title' }]);
});

// ---- Merging ----

test('diary: two devices: every season and the better facts, in any order; three devices the same', () => {
  const p = (goals, done) => people([[1, 'Mats Ekberg', 30, goals, 220, 3]], { done });
  const a = addPeople(see(null, three.slice(0, 2), 1), k(three[0]), p(20, 1)).rec, b = addPeople(see(null, three, 4), k(three[0]), p(12, 1)).rec;
  const c = see(see(null, [three[0]], 2), [three[0], season(2002, { seed: 6 })], 8);
  const m = both(a, b);
  assert.equal(Object.keys(m.s).length, 3);
  assert.equal(m.s[k(three[0])].ppl.p[0][3], 20, 'the read with more goals found: later reads lack the retired');
  const all = mergeCareers(mergeCareers(a, b), c);
  for (const [x, y, z] of [[a, c, b], [b, c, a], [c, a, b]]) assert.deepEqual(mergeCareers(mergeCareers(x, y), z), all);
  assert.deepEqual(mergeCareers(all, a), all, 'an old copy adds nothing');
  assert.equal(versionsOf(all).length, 2);
  roundTrip(all);
});

test('diary: a save written again with nothing new is no change to send', () => {
  const a = see(null, three, 1), b = see(a, three, 2);
  assert.equal(sameCareer(a, b), false);
  assert.equal(sameFacts(a, b), true);
  assert.equal(sameFacts(a, setNote(a, k(three[0]), 'x', at(3))), false);
});

test('diary: three devices at random: they agree in the end, whatever the order, and no words are lost', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
  const paths = [three, [three[0], three[1], season(2003, { seed: 9 })], [three[0], season(2002, { seed: 5 })], [{ ...three[0], res: results(7) }, season(2002, { seed: 6 })]];
  for (let run = 0; run < 150; run++) {
    let clock = 1;
    const off = [0, 40, -25], gone = new Set(), text = (n) => cleanNote(n.t);      // each device's clock is its own
    const dev = [0, 1, 2].map(() => see(null, three.slice(0, 1), clock));
    for (let step = 0; step < 14; step++) {
      const d = rnd(3), key = Object.keys(dev[d].s)[rnd(Object.keys(dev[d].s).length)];
      clock += rnd(2);                                     // sometimes the very same moment
      const what = rnd(5);
      if (what === 0) { const p = paths[rnd(4)]; dev[d] = see(dev[d], p.slice(0, 1 + rnd(p.length)), clock); }
      else if (what === 1) dev[d] = addPeople(dev[d], key, people([[1, 'A', 10, rnd(9), 70, 0]], { g: rnd(3), done: rnd(2) })).rec;
      else if (what === 2) { if (dev[d].n[key]) gone.add(`${key} ${text(dev[d].n[key])}`); dev[d] = setNote(dev[d], key, `${run}/${step}`, at(clock + off[d])); }
      else if (what === 3) dev[d] = both(dev[d], dev[rnd(3)]);
      else assert.deepEqual(mergeCareers(dev[d], dev[d]), dev[d]);
    }
    let [a, b, c] = dev;
    a = both(a, b); c = both(c, b); b = both(a, c); a = both(a, b); c = both(c, b);
    assert.deepEqual(a, b); assert.deepEqual(c, b);
    roundTrip(b);
    const kept = new Set(Object.entries(b.n).flatMap(([key, n]) => [n.t, ...(n.alt ?? []).map((x) => x.t)].map((t) => `${key} ${t}`)));
    for (const x of dev) for (const [key, n] of Object.entries(x.n)) if (!gone.has(`${key} ${n.t}`)) assert.ok(kept.has(`${key} ${n.t}`), `the words of ${key} are there`);
  }
});

// ---- Notes ----

test('diary: a note: plain text, cut to its limit, its line breaks kept; empty deletes the words', () => {
  assert.equal(cleanNote('  <b>a</b>\r\n\u0007b\tc \u0000'), '<b>a</b>\nb c');
  assert.equal(cleanNote('x'.repeat(499) + '😀').length, 499, 'never half a letter');
  const key = k(three[0]), a = setNote(see(null, three), key, ' Cardiff in the rain. ', at(5));
  assert.equal(careerView(a).seasons[2].note.text, 'Cardiff in the rain.');
  assert.equal(setNote(a, key, 'Cardiff in the rain.', at(9)), a, 'nothing changed');
  const gone = setNote(a, key, '', at(6));
  assert.ok(!JSON.stringify(gone).includes('Cardiff'));
  assert.equal(careerView(gone).seasons[2].note, null);
  assert.equal(both(a, gone).n[key].t, '', 'deleted everywhere');
  assert.equal(setNote(a, '2001.00000000', 'x', at(9)), a, 'only on a season of the career');
});

test('diary: a note edited twice on one device is simply newer; two written apart are both kept until settled', () => {
  const key = k(three[0]), base = setNote(see(null, three), key, 'first', at(5));
  const twice = setNote(setNote(base, key, 'second', at(6)), key, 'third', at(7));
  assert.deepEqual(both(base, twice).n[key], twice.n[key]);
  const phone = setNote(base, key, 'from the phone', at(8)), m = both(twice, phone);
  const note = careerView(m).seasons[2].note;
  assert.equal(note.text, 'from the phone');
  assert.deepEqual(note.others.map((x) => [x.text, x.at]), [['third', at(7)]]);
  const other = note.others[0].id;
  const use = settleNote(m, key, { id: other, use: true }, at(9));
  assert.equal(careerView(use).seasons[2].note.text, 'third');
  assert.deepEqual(careerView(use).seasons[2].note.others, []);
  const drop = settleNote(m, key, { id: other, use: false }, at(9));
  assert.equal(careerView(drop).seasons[2].note.text, 'from the phone');
  for (const old of [m, twice, phone, base]) {
    assert.deepEqual(careerView(both(drop, old)).seasons[2].note, careerView(drop).seasons[2].note, 'a settled one never comes back');
    assert.equal(careerView(both(use, old)).seasons[2].note.others.length, 0);
  }
});

test('diary: a note deleted on one device and written on the other: the words are offered, never lost', () => {
  const key = k(three[0]), base = setNote(see(null, three), key, 'first', at(5));
  const wrote = setNote(base, key, 'second', at(6)), deleted = setNote(base, key, '', at(7));
  const offered = careerView(both(wrote, deleted)).seasons[2].note;
  assert.deepEqual([offered.text, offered.at, offered.others.map((x) => [x.text, x.at])], ['', at(7), [['second', at(6)]]]);
  const later = setNote(base, key, 'third', at(9));
  assert.deepEqual(careerView(both(later, deleted)).seasons[2].note, { text: 'third', at: at(9), others: [] });
});

test('diary: a clock that is behind does not make a new note older than the one it replaced', () => {
  const key = k(three[0]), a = setNote(see(null, three), key, 'first', at(100)), b = setNote(a, key, 'second', at(1));
  assert.equal(both(a, b).n[key].t, 'second');
});

test('diary: deleting a note deletes the other device\'s words offered beside it too, everywhere', () => {
  const key = k(three[0]), base = see(null, three), a = setNote(base, key, 'laptop', at(5)), b = setNote(base, key, 'phone', at(6)), m = both(a, b);
  assert.equal(careerView(m).seasons[2].note.others.length, 1);
  const gone = setNote(m, key, '', at(7));
  assert.ok(!/laptop|phone/.test(JSON.stringify(gone)));
  for (const old of [a, b, m]) assert.equal(careerView(both(gone, old)).seasons[2].note, null);
  // Deleted on one device while words written elsewhere are offered: pressing delete once more takes those too.
  const d = setNote(both(setNote(a, key, '', at(8)), b), key, '', at(9));
  assert.ok(!/laptop|phone/.test(JSON.stringify(d)));
});

test('diary: two notes of the very same moment: both devices show the same one, and offer the other', () => {
  const key = k(three[0]), base = see(null, three), m = both(setNote(base, key, 'a', at(5)), setNote(base, key, 'b', at(5)));
  assert.equal(careerView(m).seasons[2].note.text, 'b');
  assert.deepEqual(careerView(m).seasons[2].note.others.map((x) => x.text), ['a']);
});

// ---- Removal ----

test('diary: a removed career is codes alone, and stays removed when a device that was away has read more', () => {
  const key = k(three[0]), a = setNote(see(null, three.slice(0, 2)), key, 'mine', at(5)), gone = removeCareer(a, at(6));
  assert.ok(isRemoved(gone));
  assert.deepEqual(Object.keys(gone).sort(), ['gone', 'id', 'keys', 'life', 'place', 'v']);
  assert.ok(!/Hartley|Leeds|mine/.test(JSON.stringify(gone)));
  const away = setNote(see(a, three, 9), k(three[2]), 'later', at(10)), m = both(gone, away);
  assert.ok(isRemoved(m));
  assert.equal(m.keys.length, 3);
  assert.ok(!/Hartley|Leeds|later/.test(JSON.stringify(m)));
  assert.equal(findCareer([m], look(three)), m, 'a look knows it');
  assert.equal(see(m, three, 11), m, 'and leaves it alone');
  roundTrip(m);
});

test('diary: brought back: the seasons read again, the old notes stay gone', () => {
  const key = k(three[0]), a = setNote(see(null, three), key, 'mine', at(5)), gone = removeCareer(a, at(6));
  const back = see(bringBack(gone, at(7)), three, 7);
  assert.equal(back.id, a.id);
  assert.equal(careerView(back).totals.seasons, 3);
  assert.deepEqual(both(back, a), back, 'the copy of a device that was away does not bring its notes');
  assert.deepEqual(both(back, gone), back);
  const again = removeCareer(back, at(8));
  assert.ok(isRemoved(both(again, back)));
});

test('diary: brought back on two devices: the notes written since on both stay', () => {
  const gone = removeCareer(see(null, three), at(6));
  const a = setNote(see(bringBack(gone, at(7)), three, 7), k(three[0]), 'laptop', at(8)), b = setNote(see(bringBack(gone, at(9)), three, 9), k(three[1]), 'phone', at(10));
  const third = both(both(a, gone), b);
  assert.deepEqual(third, both(a, b), 'a third device that knew only of the removal');
  assert.deepEqual(careerView(both(a, b)).seasons.map((s) => s.note?.text), [undefined, 'phone', 'laptop']);
});

test('diary: clocks an hour apart: a removal counts, and so does bringing it back', () => {
  const HOUR = 3600, key = k(three[0]);
  // Brought back on a device an hour ahead, then removed on one whose clock is right.
  const ahead = setNote(see(bringBack(removeCareer(see(null, three), at(0)), at(HOUR)), three, 1), key, 'mine', at(HOUR + 1));
  const gone = removeCareer(ahead, at(60));
  assert.ok(isRemoved(gone));
  assert.ok(isRemoved(both(gone, ahead)));
  // Removed an hour ahead, brought back on the device whose clock is right.
  const late = removeCareer(see(null, three), at(HOUR)), back = see(bringBack(late, at(60)), three, 61);
  assert.ok(!isRemoved(back));
  assert.deepEqual(both(back, late), back);
  // A device that was away: what it had of the old life stays gone.
  const away = setNote(see(null, three), key, 'old', at(2 * HOUR));
  assert.equal(both(back, away).n[key], undefined);
});

// ---- Limits and versions ----

test('diary: a career at its limit: the new part refused, nothing kept lost', () => {
  const long = Array.from({ length: 100 }, (_, i) => season(2001 + i, { seed: i }));
  let rec = see(null, long);
  for (const s of long) {
    rec = addPeople(rec, k(s), people(Array.from({ length: 25 }, (_, i) => [i, 'A Name Of Usual Length', 30, 3, 210, 1]))).rec;
    rec = setNote(rec, k(s), 'n'.repeat(500), at(3));
  }
  assert.ok(bytesOf(rec) < 230e3, `100 seasons with notes: ${bytesOf(rec)} bytes`);
  const more = Array.from({ length: 1000 }, (_, i) => season(2101 + i, { seed: i % 50, club: [i, 'x'.repeat(60)], comp: [i, 'y'.repeat(60)], res: results(20, { won: Array.from({ length: 20 }, (_, n) => [n, 'z'.repeat(60)]) }) }));
  const r = addLook(rec, look([...long, ...more]), { at: at(9), day });
  assert.equal(r.full, true);
  assert.equal(r.rec, rec);
  assert.ok(bytesOf(rec) < MAX_CAREER);
});

test('diary: what is no career is refused; unknown fields go; a newer page\'s record keeps its version', () => {
  for (const x of [null, [], {}, { v: 1, id: 'x', place: 0 }, { v: 1, id: 'a'.repeat(24), place: 16 }, { v: 0, id: 'a'.repeat(24), place: 1 }]) assert.throws(() => cleanCareer(x));
  const rec = see(null, three), odd = cleanCareer({ ...rec, extra: 1, s: { ...rec.s, bad: {}, '2001.zzzzzzzz': {} }, v: 2 });
  assert.deepEqual(odd, { ...rec, v: 2 });
  assert.equal(careerView(odd).newer, true);
  assert.equal(careerView(rec).newer, false);
});

test('diary: seasons that point in a circle do not hang the page', () => {
  const rec = see(null, three.slice(0, 2)), [a, b] = Object.keys(rec.s);
  const odd = cleanCareer({ ...rec, s: { [a]: { ...rec.s[a], up: b }, [b]: { ...rec.s[b], up: a } } });
  assert.equal(versionsOf(odd).length, 1);
});

// ---- What is certain ----

test('diary: top scorer, player of the season and signing, each only while it is certain', () => {
  const s = season(2001, { gf: 60 }), key = k(s), rec = see(null, [s]);
  const with_ = (p, more) => careerView(addPeople(rec, key, people(p, more)).rec).seasons[0];
  assert.deepEqual(with_([]).topScorer, { unsure: 'goals', found: 0, of: 60 });
  assert.deepEqual(careerView(rec).seasons[0].topScorer, { unread: true });
  const whole = with_([[1, 'Mats Ekberg', 30, 40, 225, 9], [2, 'Paul Renshaw', 34, 18, 272, 2], [3, 'A Sub', 9, 0, 81, 0]], { in: ['Mats Ekberg', 9e6, 'Lyn'] });
  assert.equal(whole.topScorer.value.name, 'Mats Ekberg');
  assert.equal(whole.playerOfSeason.value.name, 'Paul Renshaw', '8.0 in 34 games; nine games are too few');
  assert.deepEqual(whole.signing, { value: { name: 'Mats Ekberg', fee: 9e6, from: 'Lyn' } });
  assert.equal(whole.sale, null, 'nobody sold: no line');
  const some = with_([[1, 'Mats Ekberg', 30, 31, 225, 9]]);
  assert.equal(some.topScorer.value.goals, 31, 'more than the 29 whose scorers are gone');
  assert.deepEqual(some.playerOfSeason, { unsure: 'goals', found: 31, of: 60 });
  assert.deepEqual(some.sale, { unsure: 'goals', found: 31, of: 60 });
  assert.deepEqual(with_([[1, 'Mats Ekberg', 30, 30, 225, 9]]).topScorer, { unsure: 'goals', found: 30, of: 60 }, 'as many could be another\'s');
  const over = with_([[1, 'Mats Ekberg', 30, 61, 225, 9]]);
  assert.deepEqual([over.topScorer, over.playerOfSeason], Array(2).fill({ unsure: 'goals', found: 61, of: 60 }), 'more than the league saw: other matches are among them');
});

test('diary: the milestones, each in its season', () => {
  const list = [season(2001, { res: results(60) }), season(2002, { pos: 1, res: results(39, { won: [PREM] }) }), season(2003, { res: results(1, { won: [FA, LC] }) }),
    season(2004), season(2005), season(2006, { club: BETIS, comp: LIGA })];
  const v = careerView(see(null, list)), of = (y) => v.seasons.find((s) => s.year === y).milestones;
  assert.deepEqual(of(2001), []);
  assert.deepEqual(of(2002), [{ kind: 'title' }]);
  assert.deepEqual(of(2003), [{ kind: 'cup' }, { kind: 'wins', n: 100 }]);
  assert.deepEqual(of(2005), [{ kind: 'years', n: 5, club: 'Leeds United' }]);
  assert.deepEqual(of(2006), []);
  assert.deepEqual([v.totals.titles, v.totals.cups], [1, 2]);
  const gap = careerView(see(null, [2001, 2002, 2003, 2005, 2006].map((y) => season(y))));
  assert.ok(gap.seasons.every((s) => !s.milestones?.some((m) => m.kind === 'years')), 'a year out ends the row');
});

test('diary: the hall of fame: a player by number and name, thirty games for a rating, what is missing said', () => {
  const list = [season(2001, { gf: 30 }), season(2002, { gf: 30, seed: 1 }), season(2003, { gf: 90, seed: 2 }), season(2004, { seed: 3 })];
  let rec = see(null, list);
  rec = addPeople(rec, k(list[0]), people([[1, 'Mats Ekberg', 20, 25, 160, 0], [2, 'One Month', 5, 5, 50, 0]])).rec;
  rec = addPeople(rec, k(list[1]), people([[1, 'Mats Ekberg', 20, 20, 150, 0], [2, 'A Newcomer', 30, 10, 200, 0]])).rec;
  rec = addPeople(rec, k(list[2]), people([[1, 'Mats Ekberg', 1, 1, 7, 0]])).rec;
  const { hall, best } = careerView(rec);
  assert.deepEqual(hall.games.map((p) => [p.name, p.games]), [['Mats Ekberg', 41], ['A Newcomer', 30], ['One Month', 5]]);
  assert.deepEqual(hall.goals.map((p) => [p.name, p.goals]), [['Mats Ekberg', 46], ['A Newcomer', 10], ['One Month', 5]]);
  assert.deepEqual(hall.rating.map((p) => [p.name, p.rating, p.club]), [['Mats Ekberg', 7.73, 'Leeds United'], ['A Newcomer', 6.67, 'Leeds United']]);
  assert.deepEqual([hall.incomplete, hall.unread], [[2003], [2004]]);
  assert.equal(best, null, 'a season not read, and 89 goals without a scorer');
});

test('diary: the club\'s goals with the play-offs: the players certain again, but not of two leagues in one season', () => {
  const s = season(2001, { gf: 60 }), view = (list, all, seasons = [s]) => { let rec = see(null, seasons); for (const x of seasons) rec = addPeople(rec, k(x), { ...people(list), ...(all ? { all } : {}) }).rec; roundTrip(rec); return careerView(rec); };
  const top = [1, 'Mats Ekberg', 40, 25, 300, 0], squad = (n) => [top, [2, 'Per Holm', 40, n - 25, 260, 0]];
  const fine = view(squad(64), 65).seasons[0];
  assert.deepEqual([fine.topScorer.value?.goals, fine.playerOfSeason.value?.name], [39, 'Mats Ekberg']);
  assert.deepEqual(view(squad(64), 65).hall.incomplete, []);
  // Seven goals of players who are gone: more than the table would tell.
  assert.deepEqual(view(squad(58), 65).seasons[0].playerOfSeason, { unsure: 'goals', found: 58, of: 65 });
  assert.equal(view(squad(66), 65).seasons[0].topScorer.value?.goals, 41, 'more than the matches had: nobody is missing');
  assert.equal(view(squad(64)).seasons[0].topScorer.unsure, 'goals', 'the table alone');
  const two = view(squad(64), 64, [season(2025, { fin: [2025, 349], gf: 20 }), season(2025, { fin: [2026, 131], gf: 44, seed: 5 })]);
  assert.deepEqual([two.seasons.map((x) => x.topScorer.unsure), two.hall.goals[0].goals], [['goals', 'goals'], 39]);
});

test('diary: two leagues in one season at one club: the players counted once, and never certain', () => {
  const nov = season(2025, { fin: [2025, 330], gf: 40 }), jun = season(2025, { fin: [2026, 150], gf: 40, seed: 5 }), p = people([[1, 'Mats Ekberg', 40, 40, 300, 0]]);
  let rec = see(null, [nov, jun]);
  for (const s of [nov, jun]) rec = addPeople(rec, k(s), p).rec;
  const v = careerView(rec);
  assert.equal(v.hall.goals[0].goals, 40);
  assert.equal(v.seasons[0].topScorer.unsure, 'goals');
  assert.equal(v.best, null);
});

test('diary: C267: players read before the game had put them all away: early, not gone', () => {
  const s = season(2001, { gf: 60 }), rec = see(null, [s]), some = [[1, 'Mats Ekberg', 18, 5, 140, 0]];
  const early = careerView(addPeople(rec, k(s), people(some, { done: undefined, all: 60, g: 2002139 })).rec);
  assert.deepEqual([early.seasons[0].early, early.hall.early, early.hall.incomplete], [true, [2001], []]);
  assert.deepEqual(early.wants.map((w) => [w.people, w.read]), [[true, 2002139]]);
  const done = careerView(addPeople(rec, k(s), people(some, { all: 60 })).rec);
  assert.deepEqual([done.seasons[0].early, done.hall.early, done.hall.incomplete], [false, [], [2001]], 'read in the summer: gone');
  assert.deepEqual([careerView(rec).seasons[0].early, careerView(rec).hall.unread], [false, [2001]], 'not read at all');
});

test('diary: C271: from when it is worth reading a season\'s players again', () => {
  const from = (...list) => careerView(see(null, list)).wants.map((w) => w.from);
  assert.deepEqual(from(season(2001)), [2002170]);
  const dec = (y, half) => season(y, { fin: [y, 349], half, seed: y });
  assert.deepEqual(from(dec(2001)), [2002170], 'the first one may be a half');
  assert.deepEqual(from(dec(2001), dec(2002)), [2002000, 2003000], 'a league of the calendar year');
  assert.deepEqual(from(season(2001, { fin: [2002, 131], half: 2 }), dec(2002)), [2002170, 2003170], 'a league that has halves');
});

test('diary: Brazil: a season that ends in May of its own year has that year for a name, and shares its players with the national one', () => {
  const state = season(2002, { fin: [2002, 116], gf: 40, seed: 3 }), national = season(2002, { fin: [2002, 311], gf: 60, seed: 4 }), who = people([[1, 'Mats Ekberg', 60, 58, 400, 0]], { all: 60 });
  let rec = see(null, [state, national]); for (const s of [state, national]) rec = addPeople(rec, k(s), who).rec;
  const v = careerView(rec);
  assert.deepEqual(v.seasons.map((s) => [s.label, s.topScorer.unsure]), [['2002', 'goals'], ['2002', 'goals']]);
  assert.deepEqual(v.strip.map((x) => x.label), ['2002', '2002']);
  assert.equal(v.hall.goals[0].goals, 58, 'counted once');
  // Two halves of a state, and the national league after them: the records are of all three.
  const h1 = season(2002, { fin: [2002, 72], gf: 20, seed: 5, half: 1 }), h2 = season(2002, { fin: [2002, 120], gf: 40, seed: 6, half: 2 });
  let more = see(null, [h1, h2, national]); for (const s of [h1, h2, national]) more = addPeople(more, k(s), who).rec;
  assert.deepEqual(careerView(more).seasons.map((s) => s.topScorer?.unsure ?? null), ['goals', 'goals', null]);
});

test('diary: C268: two halves of a season are one season, each with its half; the players once, on the second', () => {
  const dec = season(2025, { fin: [2025, 349], gf: 20, half: 1 }), may = season(2025, { fin: [2026, 131], gf: 44, seed: 5, half: 2 }), next = season(2026, { fin: [2026, 348], gf: 25, seed: 6, half: 1 });
  const p = people([[1, 'Mats Ekberg', 40, 39, 300, 0], [2, 'Per Holm', 40, 25, 260, 0]], { all: 64 });
  const put = (list, ppl = p) => { let rec = see(null, list); for (const s of list) rec = addPeople(rec, k(s), ppl).rec; roundTrip(rec); return careerView(rec); };
  const v = put([dec, may]), [second, first] = v.seasons;
  assert.deepEqual([second.half, first.half, v.totals.seasons, v.strip.map((x) => x.half)], [2, 1, 1, [1, 2]]);
  assert.deepEqual([second.topScorer.value.goals, second.playerOfSeason.value.name, first.topScorer, first.signing], [39, 'Mats Ekberg', null, null]);
  assert.deepEqual([v.hall.goals[0].goals, v.hall.incomplete, v.best], [39, [], { name: 'Mats Ekberg', goals: 39 }]);
  assert.equal(put([dec, may, next]).totals.seasons, 2);
  // One half alone: the goals of the season's both halves, and not of his alone.
  assert.equal(put([may]).seasons[0].topScorer.value.goals, 39);
  assert.deepEqual(put([may], { ...p, all: undefined }).seasons[0].topScorer, { unsure: 'goals', found: 64, of: null }, 'the half\'s own table says nothing of them');
  assert.deepEqual(put([dec, may], { ...p, all: 90 }).hall.incomplete, [2025], 'said once');
  // C270: the first half alone (gone in January): the records are of the whole season, so he has none of them.
  const gone = put([dec]);
  assert.deepEqual([gone.seasons[0].topScorer, gone.seasons[0].early, gone.hall.goals, gone.hall.incomplete, gone.hall.unread, gone.best, gone.wants], [null, false, [], [], [], null, []]);
  assert.deepEqual(careerView(see(null, [dec])).hall.unread, []);
  const later = put([dec, { ...next, y: 2027, fin: [2028, 131], half: 0, mark: next.mark }], people([[1, 'Mats Ekberg', 40, 25, 300, 0]], { all: 25 }));
  assert.deepEqual([later.hall.goals[0].goals, later.best], [25, null], 'nobody knows who scored in that half');
  // The first December of a save is no half yet: known later, also from another device.
  const was = see(null, [{ ...dec, half: 0 }]), now = see(was, [dec, may], 2);
  assert.deepEqual([now.s[k(dec)].h, both(now, was).s[k(dec)].h], [1, 1]);
});

// ---- The review of S1 (docs/codereview/2026-12-22-diary-record.md) ----

test('diary: C246: a record of a newer page is never changed here, and never cut and kept as whole', () => {
  const key = k(three[0]), rec = { ...see(null, three), v: 2, mood: 'glad' }, before = JSON.stringify(rec);
  for (const [what, out] of [['a look', see(rec, [...three, season(2004)], 9)], ['players', addPeople(rec, key, people([[1, 'A', 1, 1, 7, 0]])).rec], ['a note', setNote(rec, key, 'x', at(9))],
    ['a settled note', settleNote(rec, key, { id: 'x', use: true }, at(9))], ['a removal', removeCareer(rec, at(9))]]) assert.equal(out, rec, what);
  const gone = { v: 2, id: rec.id, place: 0, life: 0, gone: 5, keys: [key], why: 'x' };
  assert.equal(bringBack(gone, at(9)), gone);
  for (const [a, b] of [[rec, see(null, three)], [see(null, three), rec], [rec, rec]]) assert.throws(() => mergeCareers(a, b), (e) => e.newer === true);
  assert.equal(JSON.stringify(rec), before);
  assert.equal(careerView(cleanCareer(rec)).newer, true, 'it can be shown');
});

test('diary: C247: a clock that is ahead does not make another device\'s words vanish', () => {
  const key = k(three[0]), base = setNote(see(null, three), key, 'first', at(3600));
  const phone = setNote(base, key, 'PHONE WORDS', at(10)), laptop = setNote(setNote(base, key, 'laptop', at(3600)), key, 'laptop, better', at(3600));
  const note = careerView(both(phone, laptop)).seasons[2].note;
  assert.equal(note.text, 'laptop, better');
  assert.deepEqual(note.others.map((x) => x.text), ['PHONE WORDS']);
  // The same moment on both: the player's own edit leaves the offered words.
  const m = both(setNote(base, key, 'one', at(5000)), setNote(base, key, 'two', at(5000))), edited = setNote(m, key, 'two, better', at(5001));
  assert.deepEqual(careerView(edited).seasons[2].note.others.map((x) => x.text), ['one']);
});

test('diary: C249: the career\'s best scorer only when no known player either could have more', () => {
  const list = [season(2001, { gf: 58 }), season(2002, { gf: 33, seed: 1 })], ek = (g) => [1, 'Mats Ekberg', 30, g, 220, 0], of = (second) => {
    let rec = addPeople(see(null, list), k(list[0]), people([ek(20), [2, 'Paul Renshaw', 30, second, 220, 0]])).rec;
    rec = addPeople(rec, k(list[1]), people([ek(20)])).rec;
    return careerView(rec).best;
  };
  assert.equal(of(38), null, 'Renshaw retired: 13 goals of the next season may be his');
  list[0] = season(2001, { gf: 25 });
  assert.deepEqual(of(5), { name: 'Mats Ekberg', goals: 40 });
});

test('diary: C250: results that may not be the last are said to be so, asked for, and nothing after them is certain', () => {
  // 1. Read by hand between the league's end and the cup final; the next look, a season later, reads no matches there.
  const early = { ...three[0], over: false, res: results(20) }, light = (s) => ({ ...s, res: undefined, over: true });
  let rec = see(null, [early], 1);
  assert.equal(careerView(rec).seasons[0].results.again, true);
  rec = see(rec, [light(three[0]), light(three[1])], 2);
  const after = see(rec, [light(three[0]), { ...three[1], res: results(20, { won: [FA] }) }], 3), v = careerView(after);
  assert.equal(v.wants.find((w) => w.year === 2001).results, true);
  assert.equal(v.seasons[1].results.value.over, false);
  assert.equal(v.totals.sure, false);
  assert.deepEqual(v.seasons[0].milestones, [], 'the first cup may have been the one before');
  // 2. The final lost, read and kept; gone back, played again, saved: the light look does not know this save's ending.
  const lost = { ...three[0], res: results(20, { lost: [FA] }) };
  let two = see(null, [lost], 1);
  assert.equal(careerView(two).totals.sure, true);
  assert.equal(careerView(two).seasons[0].results.again, undefined);
  two = see(two, [light(three[0])], 2);
  const w = careerView(two);
  assert.equal(w.seasons[0].results.again, true);
  assert.equal(w.wants[0].results, true);
  assert.equal(w.totals.sure, false);
  two = see(two, [{ ...three[0], res: results(21, { won: [FA] }) }], 2);
  assert.equal(careerView(two).totals.cups, 1);
  assert.equal(careerView(two).totals.sure, true);
});

test('diary: results read early stay when the matches have left the save; a chosen version played on stays chosen', () => {
  const early = { ...three[0], over: false, res: results(12) }, gone = { ...three[0], res: null, none: 1 };
  const m = both(see(null, [early], 1), see(null, [gone, three[1]], 2)), v = careerView(m);
  assert.equal(v.seasons[1].results.value.w, 12);
  assert.equal(v.wants.find((x) => x.year === 2001).results, false, 'there is nothing more to read');
  assert.equal(v.totals.sure, false);
  const other = [three[0], three[1], season(2003, { seed: 9 })], on = [...other, season(2004, { seed: 9 })];
  let rec = see(see(null, three, 9), other, 3);
  rec = see(rec, on, 4);
  assert.equal(versionsOf(rec, k(other[2]))[0].tip, k(on[3]));
});

test('C268: two halves of a season are known once the results of both are', () => {
  const half = (h, more) => ({ ...season(2001, { fin: h === 1 ? [2001, 340] : [2002, 150], seed: h, ...more }), half: h });
  const both = careerView(see(null, [half(1), half(2)])).totals, one = careerView(see(null, [half(1), half(2, { res: null })])).totals;
  assert.deepEqual([both.seasons, both.known, one.seasons, one.known], [1, 1, 1, 0]);
});
