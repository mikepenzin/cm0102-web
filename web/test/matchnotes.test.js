// matchnotes.js against match_record.c (the layout), and matchplay.js on a small match made here: no goal, score or line before the
// match screen has it, every man in his part at each tick, a man who left is not drawn, and a second half goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAYOUT, SIZE, MatchNotes, standing } from '../matchnotes.js';
import { MatchPicture, MatchPlay, Pace, FEWER } from '../matchplay.js';
import { MatchFigures, matchRecord, kept } from '../matchstats.js';
import { flatTest, isHalfTime, kits, kicksHold, mainOnly, waitsFor } from '../matchview.js';

test('the layout is that of match_record.c', () => {
  const c = readFileSync(new URL('../../src/recomp_rt/win/match_record.c', import.meta.url), 'utf8'), n = (name) => Number(new RegExp(`#define ${name} (\\d+)`).exec(c)[1]);
  assert.deepEqual([n('VERSION'), n('TICKS'), n('EVENTS'), n('LINES')], [LAYOUT.version, LAYOUT.ticks, LAYOUT.events, LAYOUT.lines]);
  assert.match(c, /char club\[2\]\[52\]/); assert.match(c, /char name\[30\]/); assert.match(c, /char text\[236\]/); assert.match(c, /uint8_t cell\[40\]/); assert.match(c, /uint16_t clock, end;/);
  assert.equal(SIZE, 20 + 104 + 40 * 32 + 256 * 56 + 512 * 12 + 32 * 240);
});

test('a tick, an event, a player and a line are read back', () => {
  const memory = { buffer: new ArrayBuffer(65536) }, at = 64, v = new DataView(memory.buffer), b = new Uint8Array(memory.buffer), N = new MatchNotes(() => memory, at);
  [2, 7, 1, 1, 1].forEach((x, i) => v.setUint32(at + 4 * i, x, true));
  b.set([0x4f, 0x64, 0x64], at + 20);
  b.set([22, 0, 0x4c, 0x75, 0xe9], at + 124 + 21 * 32);
  const tick = at + 124 + 1280; v.setUint32(tick, 0, true); v.setUint16(tick + 4, 33, true); v.setUint16(tick + 6, 495, true); b.set([3, 21, 4, 5, 0, 2], tick + 8); b.fill(255, tick + 14, tick + 54); b[tick + 14 + 21] = 5 * 9 + 4;
  const line = at + SIZE - 32 * 240; v.setUint32(line, 1, true); b.set([...'Goal !'].map((c) => c.charCodeAt(0)), line + 4);
  assert.ok(N.right); assert.equal(N.match, 7); assert.equal(N.club(0), 'Odd');
  assert.deepEqual(N.player(21), { number: 22, keeper: false, name: 'Lué' });
  const t = N.tick(0);
  assert.equal(t.end, 495); assert.deepEqual([t.clock, t.stop, t.holder, t.ball, t.goals, [...t.cells]], [33, 3, 21, [4, 5], [0, 2], [[21, [4, 5]]]]);
  assert.deepEqual(N.line(0), { event: 1, text: 'Goal!' });
});

// A match as match_record.c would note it: 22 men, a tick each quarter of a second.
function made() {
  const T = [], E = [], L = [], n = { match: 1, get ticks() { return T.length; }, get events() { return E.length; }, get lines() { return L.length; }, tick: (i) => T[i], event: (i) => E[i], line: (i) => L[i],
    // The game's own word (Match_Events +5): a line is still to come. Here: the newest events have none yet, and no further tick came. Set it to say otherwise.
    open: 0, get over() { return E.length - this.open; }, held: null, get waits() { return this.held ?? E.some((e, i) => e.tick >= T.length && i >= (L.at(-1)?.event ?? 0)); } };
  const add = (ids, goals, clock, end = 495) => T.push({ firstEvent: E.length, clock, end, stop: 0, holder: 5, ball: [4, 6], goals, keepers: new Set([0, 20]),
    cells: new Map(ids.map((id) => [id, [id % 20 % 9, id < 20 ? 2 + (id % 7) : 9 - (id % 7)]])) });
  return { n, E, L, add };
}
const SIDE = [...Array(11).keys()], ALL = [...SIDE, ...SIDE.map((i) => i + 20)];

test('a goal is not shown before its line, and a man who was replaced leaves the pitch', () => {
  const m = made(), V = new MatchPicture(m.n);
  for (let i = 0; i < 12; i++) { m.add(ALL, [0, 0], 11 + i); for (let k = 0; k < 15; k++) V.frame(1 / 60); }
  m.E.push({ tick: m.n.ticks, id: 8191, who: 9, other: -1, ball: [4, 11], goals: [1, 0] });
  // The next moment is known too, as in the game: the men run on, but the ball does not get to the goal.
  for (let k = 0; k < 600; k++) { V.frame(1 / 60); assert.equal(V.goals, 0, 'the goal has no line yet'); assert.ok((V.play.ballAt(V.play.now)?.x ?? 50) < 103, 'the ball is not in the goal'); }
  m.L.push({ event: 1, text: 'Goal' });
  const later = ALL.map((i) => (i === 10 ? 13 : i));
  for (let i = 0; i < 40; i++) { m.add(later, [1, 0], 30 + i); for (let k = 0; k < 60; k++) V.frame(1 / 60); }
  assert.equal(V.goals, 1);
  const P = V.play, on = [...P.players.values()].filter((p) => P.now >= (p.since ?? 0) && (p.on || P.now < p.off)).map((p) => p.id);
  assert.equal(on.length, 22); assert.ok(on.includes(13) && !on.includes(10));
});

test('at a quick commentary speed every goal is shown, soon after its line', () => {
  const m = made(), V = new MatchPicture(m.n), at = {}, shown = [];
  let wall = 0, goals = 0;
  const run = (n) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); wall += 1 / 60; if (V.goals > shown.length) shown.push(wall); } };
  const say = (id, who, ball, text) => { m.E.push({ tick: m.n.ticks, id, who, other: -1, ball, goals: [goals, 0] }); m.L.push({ event: m.E.length, text }); at[text] = wall; };
  // Three attacks, each of nine passes across the pitch, told in three seconds.
  for (let a = 1; a <= 3; a++) {
    for (let i = 0; i < 60; i++) { m.add(ALL, [goals, 0], a * 25 + (i >> 3)); run(4); }
    for (let i = 0; i < 9; i++) { say(8283, i % 2 ? 9 : 3, [i % 2 ? 1 : 7, 2 + i], `pass ${a} ${i}`); m.add(ALL, [goals, 0], a * 25 + 8); run(18); }
    goals++; say(8191, 9, [4, 11], `goal ${a}`); run(12);
  }
  for (let i = 0; i < 40; i++) { m.add(ALL, [goals, 0], 100); run(20); }
  for (let a = 1; a <= 3; a++) { const s = shown[a - 1] - at[`goal ${a}`]; assert.ok(s >= 0 && s < 3, `goal ${a}: shown after ${s} s`); }
  assert.equal(V.goals, 3);
});

test('the discs: in the colours of the score bar, never like the grass or each other, the number readable', () => {
  const lum = (c) => { const [a, b, d] = c.match(/\d+/g).map(Number); return a * 0.299 + b * 0.587 + d * 0.114; }, side = (back, ink) => ({ back, ink });
  const [h, a] = kits([side(0xffff, 0), side(0xe000, 0xffff)]);
  assert.deepEqual([h.disc, h.ink, a.disc, a.ink], ['rgb(255,255,255)', 'rgb(0,0,0)', 'rgb(230,0,0)', 'rgb(255,255,255)']);
  for (const two of [[side(0xe000, 0xffff), side(0xe000, 0xffff)], [side(0x0300, 0x0300), side(0x01e0, 0x0000)], [side(0, 0), side(0x0861, 0)], [side(0x001f, 0xffff), side(0x0018, 0x001f)]]) {
    const k = kits(two);
    assert.notEqual(k[0].disc, k[1].disc);
    for (const c of k) assert.ok(Math.abs(lum(c.disc) - lum(c.ink)) > 60, `${c.disc} with ${c.ink}`);
  }
});

// The game's record of the match, as 0x729ff0 fills it: what matchstats.js reads of it.
test('the figures come from the game\'s record: shots counted there, cards, substitutions and goals with their minutes', () => {
  const v = new DataView(new ArrayBuffer(8192)), R = 512, b = (o, x) => v.setInt8(R + o, x), man = (id, o, x) => b(0x190 + Math.floor(id / 20) * 0x625 + id % 20 * 0x49 + o, x);
  v.setUint32(64 + 0x5f, R, true);
  b(0x57, -1);
  for (let id = 0; id < 40; id++) { man(id, 0x1d, id % 20 < 14 ? 6 : 0xfb); for (const o of [0x30, 0x32, 0x33, 0x34]) man(id, o, -1); }
  const m = made(), F = new MatchFigures(m.n), read = () => F.read(matchRecord(v, 64)), what = () => F.events.map((e) => [e.minute, e.what, e.id, e.side, e.off ?? null].join());
  v.setInt16(R + 0x4f, 495, true); m.add(ALL, [0, 0], 1);
  assert.ok(read()); assert.ok(!read(), 'nothing new'); assert.deepEqual(F.record.five, [50, 50]);
  // Two shots of the notes, a defender stops the first: nothing is shown until the record has them, and then only what it counts.
  m.E.push({ tick: 0, id: 8077, who: 5, ball: [4, 9] }, { tick: 0, id: 8068, who: 25, ball: [4, 9] }, { tick: 0, id: 8082, who: 9, ball: [4, 11] }, { tick: 0, id: 8191, who: 9, ball: [4, 11] });
  read(); assert.equal(F.shots.length, 0);
  b(0x127, 1); b(0x142, 60); b(0x142 + 0x625, 40); [0, 9, 1, 11].forEach((x, i) => b(0x57 + i, x)); b(0x5b, -1); v.setInt16(R + 0x4d, 12, true);
  assert.ok(read()); assert.deepEqual([F.shots.length, F.shots[0].goal, F.shots[0].side, F.record.five], [1, true, 0, [60, 40]]); assert.deepEqual(what(), ['12,goal,9,0,']);
  // An own goal has the other side's colour; a card's minute is the one at which it came; the man who came on is with the man he replaced.
  [1, 3, 2, 29].forEach((x, i) => b(0x5b + i, x)); b(0x5f, -1); man(24, 0x2c, 1); v.setInt16(R + 0x4d, 30, true); read();
  man(24, 0x2d, 1); man(24, 0x34, 70); [1, 4, 5, 70].forEach((x, i) => b(0x5f + i, x)); b(0x63, -1); man(7, 0x30, 60); man(12, 0x32, 60); v.setInt16(R + 0x4d, 70, true); read();
  assert.deepEqual(what(), ['71,red,24,1,', '61,sub,12,0,7', '31,yellow,24,1,', '30,own,23,0,', '12,goal,9,0,']);
  // At the fastest speed the record has a card some minutes late: its minute is that of the card in the notes.
  m.add(ALL, [1, 0], 75 * 11 + 3, 990); m.E.push({ tick: m.n.ticks, id: 8185, who: 3, other: -1, ball: null }); m.add(ALL, [1, 0], 78 * 11, 990); man(3, 0x2c, 1); v.setInt16(R + 0x4d, 79, true); read(); assert.equal(what()[0], '76,yellow,3,0,');
  // His second yellow card, which the record has a minute after the red one, is no row of its own.
  const before = what(); man(24, 0x2c, 2); v.setInt16(R + 0x4d, 72, true); assert.ok(read()); assert.deepEqual(what(), before);
  b(0x53, 1); assert.equal(matchRecord(v, 64).five, null, 'no possession in a shoot-out, as on the game\'s screen');
});

test('where the events are too many for the place: the newest on top whatever it is, then goals, red cards and yellow ones before substitutions, and the rest is counted', () => {
  const list = (s) => [...s].map((c, i) => ({ minute: 90 - i, what: { g: 'goal', r: 'red', m: 'missed', s: 'sub', h: 'hurt', y: 'yellow', o: 'own', p: 'penalty' }[c] })), what = (s, room) => { const k = kept(list(s), room); return [k.rows.map((e) => e.what[0]).join(''), k.more]; };
  assert.deepEqual(what('ygsr', 4), ['ygsr', 0]);
  assert.deepEqual(what('ygsrssprgsgs', 8), ['ygrprgg', 5], 'a yellow card in the last minute');
  assert.deepEqual(what('yysgyhrsgmy', 6), ['ygrgm', 6]);
  assert.deepEqual(what('sssyg', 4), ['syg', 2]);
  assert.deepEqual(what('yyyyr', 2), ['y', 4]);
  assert.deepEqual(what('gggggg', 3), ['gg', 4]);
  assert.deepEqual(kept([], 0), { rows: [], more: 0 });
});

test('at the fastest speed only the main moments are played out, whole, no goal before its line, and no man jumps', () => {
  const m = made(), V = new MatchPicture(m.n), shown = [], at = {};
  V.brief = true;
  let wall = 0, far = 0, goals = 0, was = new Map(), on = 0, frames = 0;
  const run = (n) => { for (let k = 0; k < n; k++) {
    V.frame(1 / 60); wall += 1 / 60; frames++; if (V.playing) on++; if (m.n.ticks) assert.ok(V.ball, 'the ball is always there');
    if (V.goals > shown.length) shown.push(wall);
    const now = new Map(V.places().map((p) => [p.id, [p.x, p.y]]));
    if (!V.dim) for (const [id, [x, y]] of now) if (was.has(id)) far = Math.max(far, Math.hypot(x - was.get(id)[0], y - was.get(id)[1]));
    was = now;
  } };
  const say = (id, who, ball, text) => { m.E.push({ tick: m.n.ticks - 1, id, who, other: -1, ball, goals: [goals, 0] }); return [m.E.length, text]; };
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
  assert.ok(!V.playing && V.ball.who < 0 && V.dim > 0.2, 'nothing is played: nobody has the ball, the pitch darker'); assert.equal(V.places().length, 22);
  for (let a = 1; a <= 4; a++) {
    // An attack as the engine works it out: whole at once, then told, eight lines a second. The first two end in a goal, the third in a save, the last is only passes.
    const lines = [];
    for (let i = 0; i < 8; i++) { m.add(ALL, [goals, 0], a * 25 + i); lines.push(say(8283, i % 2 ? 9 : 3, [i % 2 ? 3 : 5, 3 + i], `pass ${a} ${i}`)); }
    if (a < 4) { m.add(ALL, [goals, 0], a * 25 + 9); lines.push(say(8070, 9, [4, 11], `shot ${a}`)); lines.push(a < 3 ? (goals++, say(8191, 9, [4, 11], `goal ${a}`)) : say(8162, 20, [4, 11], `saved ${a}`)); }
    for (const [event, text] of lines) { run(8); assert.ok(V.goals <= Object.keys(at).filter((k) => k.startsWith('goal')).length, 'a goal without its line'); m.L.push({ event, text }); at[text] = wall; }
    for (let i = 0; i < 24; i++) { m.add(ALL, [goals, 0], a * 25 + 12 + (i >> 1)); run(12); }
  }
  assert.equal(V.drawn, 3, 'two goals and a save'); assert.equal(V.goals, 2);
  shown.forEach((s, i) => assert.ok(s >= at[`goal ${i + 1}`] && s - at[`goal ${i + 1}`] < 3, `goal ${i + 1}: ${s - at[`goal ${i + 1}`]} s after its line`));
  assert.ok(on / frames < 0.6 && far < 1, `played in ${on} of ${frames} frames, a man moved ${far} m in one`);
  V.brief = false; run(60); assert.ok(V.ball && !V.dim, 'another speed: the whole match again');
});

test('the page was away in the middle of a main moment: no note that is written over is read, and the next goal is drawn', () => {
  const m = made(), V = new MatchPicture(m.n), real = m.n.tick;
  m.n.tick = (i) => { assert.ok(i >= m.n.ticks - 256, `tick ${i} of ${m.n.ticks} is written over`); return real.call(m.n, i); };
  V.brief = true;
  const say = (id, text) => { m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); return { event: m.E.length, text }; }, run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  const attack = () => { const lines = []; for (let i = 0; i < 4; i++) { m.add(ALL, [0, 0], 50 + i); lines.push(say(8283, 'pass')); } lines.push(say(8070, 'shot'), say(8191, 'goal')); return lines; };
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
  const lines = attack(); m.L.push(...lines.slice(0, 4)); run(40);
  assert.ok(V.moment, 'on its way to the shot');
  m.L.push(...lines.slice(4)); for (let i = 0; i < 400; i++) m.add(ALL, [1, 0], 60 + (i % 20));          // another screen of the game meanwhile: no frame is drawn
  run(120); assert.ok(!V.moment && V.ball, 'that one is over');
  const next = attack(); for (const l of next) { m.L.push(l); run(8); } for (let i = 0; i < 30; i++) { m.add(ALL, [2, 0], i % 20); run(10); }
  assert.equal(V.goals, 1);
});

test('a goal whose notes are all read is played out, however far the match has gone on meanwhile', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  V.brief = true;
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
  for (const id of [8283, 8283, 8070, 8191]) { m.add(ALL, [0, 0], 50); m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); m.L.push({ event: m.E.length, text: String(id) }); }
  for (let i = 0; i < 200 && !(V.moment?.on && V.nextEvent > 3); i++) { m.add(ALL, [0, 0], 51); run(1); }
  assert.ok(V.owes && V.moment?.on && V.goals === 0, 'the goal is told, and on its way');
  for (let i = 0; i < 250; i++) m.add(ALL, [1, 0], i % 20);
  run(240); assert.equal(V.goals, 1); assert.ok(!V.owes);
});

test('Commentary Speed changed while a goal is told and not drawn yet: it is played out all the same, both ways', () => {
  for (const [from, after] of [[true, 1], [true, 30], [true, 70], [false, 1], [false, 20]]) {
    const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
    V.brief = from;
    for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
    for (const id of [8283, 8283, 8283, 8070, 8191]) { m.add(ALL, [0, 0], 50); m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); }
    for (let i = 1; i <= m.E.length; i++) m.L.push({ event: i, text: String(i) });
    run(after); assert.ok(V.owes && !V.goals, `${from} ${after}: on its way`);
    V.brief = !from;
    for (let i = 0; i < 40; i++) { m.add(ALL, [1, 0], i % 20); run(8); }
    assert.equal(V.goals, 1, `brief ${from} to ${!from} after ${after} frames`); assert.ok(!V.owes);
  }
});

test('a long attack to a goal at the fastest speed, and another goal soon after: both are played out, each soon after its line, though the notes are written over meanwhile', () => {
  const m = made(), { tick, event } = m.n;
  m.n.tick = (i) => { assert.ok(i >= m.n.ticks - 256, `tick ${i} of ${m.n.ticks} is written over`); return tick(i); };
  m.n.event = (i) => { assert.ok(i >= m.n.events - 512, `event ${i} of ${m.n.events} is written over`); return event(i); };
  const V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  V.brief = true;
  const note = (id, who = 9, ball = [4, 11]) => m.E.push({ tick: m.n.ticks - 1, id, who, other: -1, ball, goals: [0, 0] }), tell = () => { while (m.L.length < m.E.length) { m.L.push({ event: m.L.length + 1, text: '' }); run(6); } };
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
  // A shot, and from it a corner and much passing, all of one tick: some fourteen seconds of play to the goal.
  m.add(ALL, [0, 0], 50); note(8070); run(20); for (let i = 0; i < 9; i++) note(8283, i % 2 ? 9 : 3, [i % 2 ? 0 : 8, i % 2 ? 11 : 3]); note(8191); tell();
  for (let i = 0; i < 10; i++) { m.add(ALL, [1, 0], 51); run(6); }
  m.add(ALL, [1, 0], 52); note(8070); note(8191); tell();
  for (let i = 0; i < 300; i++) { m.add(ALL, [2, 0], i % 20); if (i % 5 === 0) run(1); }
  run(600); assert.equal(V.goals, 2); assert.ok(V.waits.every((w) => w < 6), `${V.waits}`);
});

test('a goal owed when the kicks begin: the pitch waits out the other screen, stays at the stop after it, and goes when it is played, when the match is re-started or after six seconds', () => {
  // The manager's own match: the whistle, Penalty Takers over it (the picture's clock stands), then the stop.
  let H = kicksHold();
  assert.ok(H(true, 30, 4)); assert.ok(H(true, 30.2, 3), 'back from Penalty Takers'); assert.ok(H(true, 33, 3)); assert.ok(!H(false, 33.1, 3), 'the goal is played out');
  H = kicksHold(); assert.ok(H(true, 30, 4) && H(true, 30.2, 3)); assert.ok(!H(true, 31, 4), 'Re-start Match: at once');
  H = kicksHold(); assert.ok(H(true, 30, 3) && H(true, 35.9, 3)); assert.ok(!H(true, 36.1, 3), 'six seconds at most');
  // Two sides of the game's own: no stop, the kicks go on under it.
  H = kicksHold(); assert.ok(H(true, 30, 4) && H(true, 35, 4)); assert.ok(!H(true, 36.1, 4));
  H = kicksHold(); assert.ok(!H(false, 30, 4), 'nothing owed: no pitch');
});

test('a card in added time has the minute the game gives a goal there: 45 or 90, and a card just after the break its own', () => {
  const m = made(), F = new MatchFigures(m.n), R = { minute: 99, end: 990, shots: [0, 0], five: null, incidents: [], men: [3, 4, 5, 6].map((id) => ({ id, yellow: 1, red: 0, on: -1, replaced: -1, off: -1, hurt: -1 })) };
  const card = (clock, who, end = 495) => { m.add(ALL, [0, 0], clock, end); m.E.push({ tick: m.n.ticks, id: 8185, who, other: -1, ball: null }); };
  card(30 * 11, 3); card(47 * 11, 4); card(47 * 11, 5, 990); card(92 * 11, 6, 990); F.read(R);
  assert.deepEqual(F.events.map((e) => [e.id, e.minute]), [[6, 90], [5, 48], [4, 45], [3, 31]]);
});

test('Commentary Speed: at Fastest and Faster only the main moments are played out, from Very Fast on the whole match', () => {
  assert.deepEqual([10, 15, 20, 55, 90, 125, 150].map(mainOnly), [true, true, false, false, false, false, false]);
});

test('back from the usual screen or another tab: what was told there is not played again, and the next goal is', () => {
  for (const brief of [true, false]) {
    const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
    V.brief = brief;
    const attack = () => { for (const id of [8283, 8070, 8191]) { m.add(ALL, [0, 0], 50); m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); } }, tell = () => { while (m.L.length < m.E.length) m.L.push({ event: m.L.length + 1, text: '' }); };
    for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
    attack(); tell(); for (let i = 0; i < 30; i++) m.add(ALL, [1, 0], 52);          // all of it while the pitch is away
    V.back(m.L.length); run(300); assert.equal(V.goals, 0, `brief ${brief}: told elsewhere`); assert.ok(!V.owes && V.ball);
    attack(); tell(); for (let i = 0; i < 40; i++) { m.add(ALL, [2, 0], i % 20); run(8); }
    assert.equal(V.goals, 1, `brief ${brief}: the next one`);
    // Told in the last moment before the pitch came back: it is still played.
    attack(); const until = m.L.length; tell(); V.back(until); for (let i = 0; i < 40; i++) { m.add(ALL, [3, 0], i % 20); run(8); }
    assert.equal(V.goals, 2, `brief ${brief}: the one just told`);
    // Told on the pitch, and then a short look at the usual screen: still owed. A long one: over.
    for (const long of [false, true]) { attack(); tell(); run(3); assert.ok(V.owes); const was = V.goals; V.back(m.L.length, long); for (let i = 0; i < 40; i++) { m.add(ALL, [3, 0], i % 20); run(8); } assert.equal(V.goals - was, long ? 0 : 1, `brief ${brief}, long ${long}`); }
  }
});

test('a short look at the usual screen loses no goal told on the pitch, at whatever moment it comes', () => {
  for (const brief of [true, false]) for (let wait = 1; wait < 200; wait += 3) for (const gone of [3, 30]) {
    const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
    V.brief = brief;
    const tell = () => { while (m.L.length < m.E.length) m.L.push({ event: m.L.length + 1, text: '' }); };
    for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
    for (const id of [8283, 8070, 8191]) { m.add(ALL, [0, 0], 50); m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); }
    tell();
    for (let f = 0; f < wait; f++) { if (f % 8 === 0) m.add(ALL, [1, 0], 50 + f % 5); run(1); }
    for (let i = 0; i < gone; i++) { m.add(ALL, [1, 0], 45); if (i % 3 === 0) { m.E.push({ tick: m.n.ticks - 1, id: 8283, who: 9, other: -1, ball: [4, 11], goals: [1, 0] }); tell(); } }
    V.back(m.L.length);
    for (let i = 0; i < 60; i++) { m.add(ALL, [1, 0], i % 20); run(8); }
    assert.equal(V.goals, 1, `brief ${brief}, ${wait} frames after the line, ${gone} ticks away`);
  }
});

test('a goal whose moment goes on after its line (one more event of the same tick), and the usual screen right after the line: still owed', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  V.brief = true;
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], i); run(6); }
  for (const [i, id] of [8283, 8070, 8191, 8070].entries()) { if (i < 3) m.add(ALL, [0, 0], 50); m.E.push({ tick: m.n.ticks - 1, id, who: 9, other: -1, ball: [4, 11], goals: [0, 0] }); }
  while (m.L.length < m.E.length - 1) m.L.push({ event: m.L.length + 1, text: '' });      // up to the goal; what came after it is not told yet
  run(2);
  m.L.push({ event: m.E.length, text: '' });
  for (let i = 0; i < 12; i++) { m.add(ALL, [1, 0], 45); m.E.push({ tick: m.n.ticks - 1, id: 8283, who: 9, other: -1, ball: [4, 11], goals: [1, 0] }); m.L.push({ event: m.E.length, text: '' }); }
  V.back(m.L.length);
  for (let i = 0; i < 60; i++) { m.add(ALL, [1, 0], i % 20); run(8); }
  assert.equal(V.goals, 1);
});

test('how often the pitch is drawn: a weak machine ten times a second, a good one and a screen of 30 a second as often as they can', () => {
  const run = (P, s, f) => { let got = 0; for (let t = 0, i = 0; t < s * 1000; i++) { const ms = f(i); t += ms; got = P.frame(ms); } return got; };
  const good = (i) => i % 40 ? 16.7 : 33, weak = (i) => [16.7, 33, 33, 50, 16.7, 117][i % 6], thirty = (i) => 33.3 + (i % 3 - 1);
  assert.equal(run(new Pace(), 120, good), 0); assert.equal(run(new Pace(), 120, thirty), 0);
  assert.equal(run(new Pace(), 2, weak), 0, 'a short trouble is none');
  const P = new Pace(); P.frame(1e5); assert.equal(run(P, 4, weak), FEWER);
  // Half a minute later the full rate again; still weak: fewer once more, for longer. Good by now: it stays.
  assert.equal(run(P, 31, good), 0); assert.equal(run(P, 20, good), 0);
  assert.equal(run(P, 5, weak), FEWER); assert.equal(run(P, 45, good), FEWER); assert.equal(run(P, 20, good), 0);
});

test('a screen of 30 pictures a second (an iPhone in Low Power Mode) with a few late ones is no weak machine', () => {
  const run = (P, seconds, ms) => { let fewer = 0, all = 0; for (let t = 0, i = 0; t < seconds * 1000; i++) { const d = ms(i); t += d; all += d; if (P.frame(d)) fewer += d; } return fewer / all; };
  // Of 30 pictures `n` are dropped: the one after comes two beats later.
  const dropped = (beat, n, of = 30) => (i) => i % (of - n) < n ? 2 * beat : beat + (i % 3 - 1) * 0.6;
  for (const n of [0, 1, 2, 3, 4]) assert.equal(run(new Pace(), 300, dropped(33.3, n)), 0, `30 a second, ${n} of 30 dropped`);
  for (const n of [0, 4, 8]) assert.equal(run(new Pace(), 300, dropped(16.7, n, 60)), 0, `60 a second, ${n} of 60 dropped`);
  // One that does fall behind still gets fewer: 60 that falls to 20, 30 with a third of them late, a beat below 30.
  for (const n of [0, 12, 40]) assert.equal(run(new Pace(), 300, dropped(8.3, n, 120)), 0, `120 a second, ${n} of 120 dropped`);
  assert.equal(run(new Pace(), 300, (i) => i % 25 ? 8.3 : 110), 0, '120 a second and the 110 ms of a game step each third of a second');
  for (const [what, ms] of [['60 that falls to 20', (i) => i < 600 ? 16.7 : 50], ['30, and 10 of 30 dropped', dropped(33.3, 10)], ['60, and 20 of 60 dropped', dropped(16.7, 20, 60)], ['20 a second', () => 50]]) assert.ok(run(new Pace(), 60, ms) > 0.4, what);
  const P = new Pace(); run(P, 10, () => 16.7); assert.equal(P.gap, 0); run(P, 6, () => 50); assert.equal(P.gap, FEWER); run(P, 45, () => 16.7); assert.equal(P.gap, 0, 'and comes back');
});

test('the notes start in the middle of a match: a card has the minute of the half the game is in', () => {
  // clock, the end of the half as the game has it (engine +0x8ed4), the minute to show. Extra time: 990 to 1155 to 1320.
  for (const [minute, end, want] of [[55, 990, 56], [46, 990, 47], [46, 495, 45], [94, 1155, 95], [91, 990, 90], [106, 1155, 105], [106, 1320, 107], [121, 1320, 120]]) {
    const m = made(), F = new MatchFigures(m.n);
    m.add(ALL, [0, 0], minute * 11 - 5, end); m.add(ALL, [0, 0], minute * 11, end); m.E.push({ tick: m.n.ticks, id: 8185, who: 4, other: -1, ball: null });
    F.read({ minute: 125, end, shots: [0, 0], five: null, incidents: [], men: [{ id: 4, yellow: 1, red: 0, on: -1, replaced: -1, off: -1, hurt: -1 }] });
    assert.deepEqual(F.events.map((e) => e.minute), [want], `${minute}' on the clock, the half to ${end / 11}'`);
  }
});

test('an attack in the added time of the first half is in the bar of its last minutes, not in the second half\'s', () => {
  const m = made(), F = new MatchFigures(m.n);
  for (let i = 0; i < 9; i++) { m.add(ALL, [0, 0], 48 * 11 + i, 495); m.n.tick(i).ball = [4, 10]; }
  F.read({ minute: 60, end: 990, shots: [0, 0], five: null, incidents: [], men: [] });
  assert.deepEqual([F.bars[14], F.bars[15], F.bars[16]], [9, 0, 0]);
});

test('a goal that does not stand has no ring on the map of the shots', () => {
  const m = made(), F = new MatchFigures(m.n), R = (shots) => ({ minute: 60, end: 990, shots, five: null, incidents: [], men: [] }), put = (id, who) => m.E.push({ tick: m.n.ticks, id, who, other: -1, ball: [4, 11], goals: [0, 0] });
  m.add(ALL, [0, 0], 600, 990); put(8070, 9); put(8191, 9); put(8140, 9); F.read(R([1, 0])); assert.deepEqual(F.shots.map((s) => s.goal), [true]);
  m.add(ALL, [1, 0], 620, 990); put(8070, 9); put(8191, 9); put(8441, 9); put(8429, 9); F.read(R([2, 0])); assert.deepEqual(F.shots.map((s) => s.goal), [true, false], 'But the goal won\'t stand!');
});

test('the events of one minute stand in the order they came, and a card from before the notes began has no minute', () => {
  const v = new DataView(new ArrayBuffer(8192)), R = 512, b = (o, x) => v.setInt8(R + o, x), man = (id, o, x) => b(0x190 + Math.floor(id / 20) * 0x625 + id % 20 * 0x49 + o, x);
  v.setUint32(64 + 0x5f, R, true); b(0x57, -1); v.setInt16(R + 0x4f, 990, true);
  for (let id = 0; id < 40; id++) { man(id, 0x1d, id % 20 < 14 ? 6 : 0xfb); for (const o of [0x30, 0x32, 0x33, 0x34]) man(id, o, -1); }
  const m = made(), F = new MatchFigures(m.n), read = () => F.read(matchRecord(v, 64)), what = () => F.events.map((e) => `${e.minute} ${e.what} ${e.id}`);
  man(3, 0x2c, 1); v.setInt16(R + 0x4d, 77, true); read(); assert.deepEqual(what(), ['0 yellow 3']);
  m.add(ALL, [0, 0], 77 * 11, 990); man(7, 0x30, 77); man(12, 0x32, 77); read();
  m.E.push({ tick: 1, id: 8185, who: 4, other: -1, ball: null }); m.add(ALL, [0, 0], 77 * 11 + 1, 990); man(4, 0x2c, 1); v.setInt16(R + 0x4d, 78, true); read();
  assert.deepEqual(what(), ['78 yellow 4', '78 sub 12', '0 yellow 3']);
});

test('a man looks where he runs to, standing to the ball, with it to the goal he plays to, and turns no quicker than a man can', () => {
  const m = made(), V = new MatchPicture(m.n), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let i = 0; i < 20; i++) { m.add(ALL, [0, 0], 11 + i); for (let k = 0; k < 15; k++) V.frame(1 / 60); }
  for (let k = 0; k < 240; k++) V.frame(1 / 60);
  const b = V.ball; assert.equal(b.who, 5);
  for (const p of V.places()) assert.ok(off(p.a, p.id === 5 ? 0 : Math.atan2(b.y - p.y, b.x - p.x)) < 0.35, `man ${p.id} stands`);
  // All of them three parts up the pitch: they look the way they run.
  const T = m.n.tick(0), far = new Map([...T.cells].map(([id, [x, y]]) => [id, [x, Math.min(11, y + 3)]]));
  T.cells = far; m.add(ALL, [0, 0], 40); m.n.tick(m.n.ticks - 1).cells = far; for (let i = 0; i < 4; i++) { m.add(ALL, [0, 0], 41); m.n.tick(m.n.ticks - 1).cells = far; }
  let was = new Map(V.places().map((p) => [p.id, p])), ran = 0, wrong = 0;
  for (let k = 0; k < 300; k++) {
    V.frame(1 / 60); const now = new Map(V.places().map((p) => [p.id, p]));
    for (const [id, p] of now) { const o = was.get(id), v = Math.hypot(p.x - o.x, p.y - o.y) * 60; assert.ok(off(p.a, o.a) < 0.13, 'no man spins'); if (v > 4) { ran++; if (off(p.a, Math.atan2(p.y - o.y, p.x - o.x)) > 1.2) wrong++; } }
    was = now;
  }
  assert.ok(ran > 100 && wrong < ran * 0.08, `${ran} pictures of a man who runs, in ${wrong} of them he looks elsewhere (he is turning)`);
  V.brief = true; for (let k = 0; k < 120; k++) V.frame(1 / 60);
  assert.ok(V.places().every((p) => Number.isFinite(p.a)));
});

test('the ball\'s way: behind the ball from the kick, on to where it goes only when that is told, and never for a shot', () => {
  const P = new MatchPlay(), cells = new Map(ALL.map((id) => [id, [id % 9, id < 20 ? 2 + (id % 7) : 9 - (id % 7)]])), run = (until, told, see) => { while (P.now < until) { P.go(P.now + 1 / 60); P.ballAt(P.now); const w = P.way(told); if (w) see.push(w); } };
  P.tick({ stop: 0, firstEvent: 0, holder: 5, ball: [0, 4], cells, keepers: new Set([0, 20]) });
  const a = P.event({ id: 8283, who: 3, other: 9, ball: [1, 3], told: true }); a.event = 0;
  const c = P.event({ id: 8230, who: 9, other: -1, ball: [7, 9], told: true }); c.event = 1;
  const hidden = [], open = [];
  run(a.t + 0.01, 1, []); run((a.t + a.w + c.t) / 2, 1, hidden); run(c.t + 1, 2, open);
  const long = hidden.filter((w) => w.left === 1); assert.ok(long.length > 5 && long.every((w) => w.next === null), 'the end is not told yet');
  assert.ok(open.some((w) => w.next)); assert.ok(open.some((w) => w.left < 1), 'it fades once the ball has come'); assert.equal(P.way(2), null);
  const w = open.find((x) => x.next), [s, e] = [w.past[0], w.next.at(-1)]; assert.ok(Math.hypot(s[0] - e[0], s[1] - e[1]) > 20); assert.deepEqual(w.past.at(-1), w.next[0]);
  const s1 = P.event({ id: 8077, who: 9, other: -1, ball: [7, 9], told: true }); s1.event = 2; const g = P.event({ id: 8191, who: 9, other: -1, ball: [4, 11], told: true }); g.event = 3;
  const shot = []; run(g.t + 0.1, 9, shot); assert.ok(shot.length > 3 && shot.every((x) => x.next === null), 'a shot never shows where it goes');
});

test('nothing noted yet, in a pause: the men stand where the engine has them, with their numbers, the ball only when no line waits; and they stay there when the match goes on', () => {
  const v = new DataView(new ArrayBuffer(1 << 18)), u32 = (p, x) => v.setUint32(p, x, true), ENTRY = 64, E = 0x10000, R = 0x8000, M = 0x4000, word = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  assert.equal(standing(v, ENTRY), null); assert.equal(standing(v, 0), null);
  u32(ENTRY + 0x57, E); u32(ENTRY + 0x5f, R); u32(E + 0x4792, 0x5000); u32(E + 0x8f7a, M); v.setUint8(E + 0x8ea7, 4); v.setUint8(E + 0x8ea8, 6); u32(E + 0xf582, E + 0x4796 + 5 * 0x1be);
  for (let id = 0; id < 40; id++) {
    const p = E + 0x4796 + id * 0x1be, staff = 0x1000 + id * 32, row = R + 0x190 + Math.floor(id / 20) * 0x625 + id % 20 * 0x49, i = id % 20;
    u32(p + 0x69, staff); u32(staff, 700 + id); u32(staff + 8, 0x2000 + id * 16); word(0x2000 + id * 16, `Man${id}`); u32(row, 700 + id); v.setUint8(row + 0x1c, id + 1);
    v.setInt8(p + 0x19, i < 11 ? i : -1); v.setUint8(p + 0x102, i % 9); v.setUint8(p + 0x103, id < 20 ? 2 + (id % 7) : 9 - (id % 7));
  }
  const s = standing(v, ENTRY); assert.equal(s.tick.cells.size, 22); assert.deepEqual([s.tick.ball, s.tick.holder], [[4, 6], 5]); assert.deepEqual(s.men[23], { number: 24, keeper: false, name: 'Man23' }); assert.ok(s.men[20].keeper);
  // The engine's memory grows or goes: what was read holds none of it, and still says the same.
  { const plain = JSON.stringify(s.men); structuredClone(s); structuredClone(v.buffer.slice(0)); const w = new DataView(v.buffer.slice(0)), late = standing(w, ENTRY); structuredClone(w.buffer, { transfer: [w.buffer] }); assert.throws(() => w.byteLength); assert.equal(JSON.stringify(late.men), plain); assert.equal(late.tick.cells.size, 22); }
  v.setUint8(M + 5, 1); assert.deepEqual([standing(v, ENTRY).tick.ball, standing(v, ENTRY).tick.holder], [null, -1], 'a line waits'); v.setUint8(E, 1); assert.equal(standing(v, ENTRY), null, 'a quick simulation');
  v.setUint8(E, 0); for (let id = 0; id < 40; id++) v.setUint16(E + 0x4796 + id * 0x1be + 0x102, 0, true); { const b = standing(v, ENTRY); assert.equal(b.tick, null, 'before the kick-off nobody is placed'); assert.equal(b.men[23].number, 24); }
  const m = made(), V = new MatchPicture(m.n); V.frame(0.1); assert.deepEqual(V.places(), []); assert.equal(V.ball, null);
  V.stand(s.tick); V.frame(0.1);
  m.n.match++; V.frame(0.1);          // the engine begins to note: the men stay
  const before = new Map(V.places().map((p) => [p.id, p])); assert.equal(before.size, 22); assert.ok(V.ball && [...before.values()].every((p) => Number.isFinite(p.a))); assert.equal(V.way, null);
  m.add(ALL, [0, 0], 22); for (let k = 0; k < 4; k++) V.frame(1 / 60);
  for (const p of V.places()) assert.ok(Math.hypot(p.x - before.get(p.id).x, p.y - before.get(p.id).y) < 1, `man ${p.id} stays`);
});

test('the match goes on after such a pause somewhere else at once, a corner at the other end: the men and the ball glide there, in the main moments they walk', () => {
  for (const brief of [false, true]) {
    const m = made(), V = new MatchPicture(m.n), cells = (up) => new Map(ALL.map((id) => [id, [id % 9, up ? 11 - id % 5 : id % 5]]));
    V.brief = brief; V.stand({ firstEvent: 0, clock: 100, end: 0, stop: 0, holder: -1, cells: cells(false), keepers: new Set(), ball: [4, 2] }); V.frame(0.1); m.n.match++; V.frame(0.1);
    let was = new Map(V.places().map((p) => [p.id, p])), ball = V.ball, most = 0, far = 0; assert.equal(was.size, 22);
    for (let i = 0; i < 3; i++) { m.add(ALL, [0, 0], 100 + i); Object.assign(m.n.tick(i), { cells: cells(true), ball: [0, 11], stop: i ? 0 : 3 }); for (let k = 0; k < 60; k++) { V.frame(1 / 60); const now = new Map(V.places().map((p) => [p.id, p])); for (const [id, p] of now) { const q = was.get(id); if (q) most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y)); } const b = V.ball; if (b && ball) far = Math.max(far, Math.hypot(b.x - ball.x, b.y - ball.y)); was = now; ball = b; } }
    assert.ok(most < 2.5 && far < 4, `${brief ? 'main moments' : 'all'}: in one picture a man went ${most.toFixed(1)} m, the ball ${far.toFixed(1)} m`);
  }
});

test('while the match stands at a line the men walk about their places, each within his part of the pitch, and with less motion they do not', () => {
  for (const calmly of [false, true]) {
    const m = made(), V = new MatchPicture(m.n); V.calmly = calmly;
    for (let i = 0; i < 12; i++) { m.add(ALL, [0, 0], 11 + i); for (let k = 0; k < 15; k++) V.frame(1 / 60); }
    for (let k = 0; k < 400; k++) V.frame(1 / 60);
    const at = () => new Map(V.places().map((p) => [p.id, p])), a = at(), b = V.ball, far = (q, id) => Math.hypot(q.get(id).x - a.get(id).x, q.get(id).y - a.get(id).y); let was = a, most = 0, step = 0;
    for (let k = 0; k < 300; k++) { V.frame(1 / 60); const now = at(); for (const id of ALL) { most = Math.max(most, far(now, id)); step = Math.max(step, Math.hypot(now.get(id).x - was.get(id).x, now.get(id).y - was.get(id).y)); } was = now; }
    assert.ok(far(was, 5) < 1.3 && Math.hypot(V.ball.x - b.x, V.ball.y - b.y) < 1.5, 'the man with the ball, and it, hardly move');
    if (calmly) assert.ok(most < 0.02); else { assert.ok(most > 1 && most < 5.5, `${most} m`); assert.ok(step < 0.05, `at a walk: ${step * 60} m/s`);
      for (const p of was.values()) { const c = m.n.tick(m.n.ticks - 1).cells.get(p.id); assert.ok(Math.abs(p.x / 105 * 12 - c[1] - 0.5) < 0.62 && Math.abs(p.y / 68 * 9 - c[0] - 0.5) < 0.62, `man ${p.id} is in his part`); } }
  }
});

test('the canvas drawing: on the preview only, by the address, and kept in the browser', () => {
  const kept = new Map(), storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) }, on = (search, channel = 'preview') => flatTest({ search, channel, storage });
  assert.deepEqual([on(''), on('?pitch=canvas', 'live'), on(''), on('?pitch=canvas'), on(''), on('', 'live'), on('?pitch=svg'), on('')], [false, false, false, true, true, false, false, false]);
});

test('a quiet minute the match runs through: the men and the ball glide to the next moment, nobody jumps and nothing goes dark; only a kick-off is a break', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n, see) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); see?.(); } };
  const put = (shift, clock, stop = 0) => { m.add(ALL, [0, 0], clock); const T = m.n.tick(m.n.ticks - 1); T.stop = stop; T.cells = new Map(ALL.map((id) => [id, [id % 20 % 9, Math.max(0, Math.min(11, (id < 20 ? 2 + (id % 7) : 9 - (id % 7)) + shift))]])); };
  const say = (text) => { m.E.push({ tick: m.n.ticks, id: 8283, who: 5, other: 7, ball: [5, 6], goals: [0, 0] }); m.L.push({ event: m.E.length, text }); };
  for (let i = 0; i < 4; i++) { put(0, i); run(60); }
  let was = new Map(), ball = null, most = 0, far = 0, dark = 0;
  const see = () => { const now = new Map(V.places().map((p) => [p.id, p])), b = V.ball; for (const [id, p] of now) { const q = was.get(id); if (q) most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y)); } if (ball) far = Math.max(far, Math.hypot(b.x - ball.x, b.y - ball.y)); was = now; ball = b; dark = Math.max(dark, V.shade); };
  for (let i = 0; i < 44; i++) put(Math.round(3 * Math.sin(i / 6)), 4 + i);
  say('a pass'); run(240, see);
  assert.ok(V.glides >= 1 && V.cuts === 0 && dark === 0, JSON.stringify([V.glides, V.cuts, dark]));
  assert.ok(most < 1.2 && far < 2.2, `in one picture a man went ${most} m, the ball ${far} m`);
  for (let i = 0; i < 30; i++) put(i % 3, 50 + i, i === 20 ? 8 : 0);
  say('after the kick-off'); run(240);
  assert.equal(V.cuts, 1, 'the kick-off is a break');
});

test('a second line of an event that the pitch is past waits for nothing', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  for (let i = 0; i < 3; i++) { m.add(ALL, [0, 0], i); run(60); }
  m.E.push({ tick: m.n.ticks, id: 8283, who: 5, other: 7, ball: [5, 6], goals: [0, 0] }); m.L.push({ event: 1, text: 'a pass' }); run(1); assert.ok(V.behind >= 0 && V.lines.length === 1);
  run(240); assert.equal(V.lines.length, 0, 'played');
  m.L.push({ event: 1, text: 'and it was a good one' }); run(2); assert.equal(V.behind, 0);
});

test('the next line waits for the pitch from Medium on, and for a goal where only the main moments are played', () => {
  assert.deepEqual([10, 15, 20, 55, 90, 125, 150].map(waitsFor), [true, true, false, false, true, true, true]);
});

test('the line on the bar is played before the next one: the picture says so until the ball is nearly at the next touch', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n) => { let k = 0; for (; k < n; k++) V.frame(1 / 60); };
  for (let i = 0; i < 3; i++) { m.add(ALL, [0, 0], i); run(60); }
  run(200); assert.equal(V.plays, false, 'nothing told');
  m.E.push({ tick: m.n.ticks, id: 8283, who: 5, other: 9, ball: [5, 6], goals: [0, 0] }, { tick: m.n.ticks, id: 8283, who: 9, other: 7, ball: [0, 7], goals: [0, 0] });
  m.L.push({ event: 1, text: 'a long pass' }); run(1); assert.equal(V.plays, true);
  let took = 0; while (V.plays && took < 400) { run(1); took++; }
  assert.ok(took > 20 && took < 240, `${took / 60} s`);
  const ball = V.ball; assert.ok(ball.who !== 9, 'the next man has no line yet'); run(200); assert.equal(V.plays, false); assert.ok(V.marks.length === 1, 'and waits for it');
});

test('a free kick near the goal: the taker steps back, a wall goes towards its place, and nobody leaves his part of the pitch', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
  const cells = new Map(ALL.map((id) => [id, id === 5 ? [4, 9] : id < 20 ? [id % 9, 7] : id === 20 ? [4, 11] : [3 + id % 3, 10]]));
  for (let i = 0; i < 4; i++) { m.add(ALL, [0, 0], i); Object.assign(m.n.tick(i), { cells, ball: [4, 9], holder: 5, stop: i === 3 ? 6 : 0 }); run(70); }
  const at = (id) => V.places().find((p) => p.id === id);
  run(120); const P = V.play.players.get(5), [x] = V.play.at(P, V.play.now);
  run(200); assert.ok(at(5).x < x - 1.5, `the taker is ${x - at(5).x} m behind the ball`);
  for (const p of V.places()) { const c = cells.get(p.id); if (p.id !== 5) assert.ok(Math.abs(p.x / 105 * 12 - c[1] - 0.5) < 0.62 && Math.abs(p.y / 68 * 9 - c[0] - 0.5) < 0.62, `man ${p.id}`); }
});

test('a foul: the ball is at the man who is fouled before the next line, not still with the one who passed to him', () => {
  for (const id of [8169, 8170, 8171, 8172, 8174, 8178, 8179]) {
    const m = made(), V = new MatchPicture(m.n), run = (n) => { for (let k = 0; k < n; k++) V.frame(1 / 60); };
    for (let i = 0; i < 3; i++) { m.add(ALL, [0, 0], i); run(60); }
    run(120);
    // 5 passes to 9, 24 fouls 9: the lines come one after the other.
    for (const [e, text] of [[{ id: 8311, who: 5, other: 9, ball: [5, 6] }, 'a pass to 9'], [{ id, who: 24, other: 9, ball: [1, 8] }, '24 fouls 9']]) { m.E.push({ tick: m.n.ticks, goals: [0, 0], ...e }); m.L.push({ event: m.E.length, text }); run(1); for (let k = 0; V.plays && k < 300; k++) run(1); run(60); }
    const b = V.ball, p = V.places().find((q) => q.id === 9);
    assert.ok(Math.hypot(b.x - p.x, b.y - p.y) < 2.5, `${id}: the ball is ${Math.hypot(b.x - p.x, b.y - p.y).toFixed(1)} m from him`);
  }
});

test('the game works out an attack over several pictures of the page: further ticks tell nothing while its lines are still to come', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n, each = () => {}) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); each(); } };
  for (let i = 0; i < 6; i++) { m.add(ALL, [0, 0], 11 + i); run(20); }
  m.n.held = true;
  m.E.push({ tick: m.n.ticks, id: 8311, who: 5, other: 9, ball: [4, 9], goals: [0, 0] }, { tick: m.n.ticks, id: 8191, who: 9, other: -1, ball: [4, 11], goals: [1, 0] });
  run(10); m.add(ALL, [0, 0], 18); run(10); m.add(ALL, [0, 0], 19);
  run(400, () => assert.equal(V.goals, 0, 'the goal before its line'));
  m.L.push({ event: 1, text: 'a pass' }); run(300, () => assert.equal(V.goals, 0, 'the goal before its line'));
  m.L.push({ event: 2, text: 'Goal' }); run(300); assert.equal(V.goals, 1);
  // Events without a line are over when no line is to come.
  m.n.held = null; m.E.push({ tick: m.n.ticks, id: 8311, who: 5, other: 9, ball: [4, 6], goals: [1, 0] }); m.n.held = false; run(10); assert.equal(V.told, 3);
});

test('no line waits and the match goes on, and then an important event brings lines for the ones before it (C651): none of these is played before its line', () => {
  const m = made(), V = new MatchPicture(m.n), run = (n, each = () => {}) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); each(); } }, far = (id) => { const p = V.places().find((q) => q.id === id), b = V.ball; return Math.hypot(p.x - b.x, p.y - b.y); };
  for (let i = 0; i < 4; i++) { m.add(ALL, [0, 0], i); run(60); }
  const say = (i) => m.L.push({ event: i + 1, text: `line ${i}` }), put = (who, other, ball) => { m.E.push({ tick: m.n.ticks, id: 8311, who, other, ball, goals: [0, 0] }); m.n.open++; };
  m.n.held = false;
  put(5, 9, [5, 6]); m.add(ALL, [0, 0], 4); run(50); put(9, 7, [1, 8]); m.add(ALL, [0, 0], 5); run(50); put(7, 8, [7, 9]); m.add(ALL, [0, 0], 6);
  let near = 99; run(300, () => { near = Math.min(near, far(7)); });
  assert.equal(V.told, 0, 'all three can still get a line'); assert.ok(near > 4, `the ball was ${near.toFixed(1)} m from the third man, and no line had said so`);
  m.n.held = true; for (const i of [0, 1, 2]) { say(i); m.n.open--; run(150); } assert.equal(V.told, 3); assert.ok(far(8) < 4 || far(7) < 4);
  // What has left the ring without a line is over.
  m.n.held = false; put(8, 5, [5, 6]); put(5, 9, [5, 6]); m.n.open = 1; run(10); assert.equal(V.told, 4);
});

test('which events are surely over: what is left in the game\'s ring of twelve can still get a line, also when it is full, and when an event never got into it', () => {
  const buffer = new ArrayBuffer(1 << 16), v = new DataView(buffer), E = 0x1000, M = 0xc000, ids = [], N = new MatchNotes(() => ({ buffer }), 0x100, () => 64);
  v.setUint32(64 + 0x57, E, true); v.setUint32(E + 0x8f7a, M, true);
  Object.defineProperties(N, { events: { get: () => ids.length }, event: { value: (i) => ({ id: ids[i] }) } });
  const ring = (r, w, of) => { v.setUint16(M + 12, r, true); v.setUint16(M + 8, w, true); for (let i = 0; i < 12; i++) v.setUint16(M + 0x30 + 14 * i, of[i] ?? 0, true); };
  for (let i = 0; i < 20; i++) ids.push(8300 + i);
  ring(8, 8, {}); assert.equal(N.over, 20, 'empty: all is told');
  ring(5, 8, { 5: 8317, 6: 8318, 7: 8319 }); assert.equal(N.over, 17);
  ring(5, 8, { 6: 8318 | 0x8000, 7: 8319 }); assert.equal(N.over, 18, 'the one at the read place is told');
  ring(8, 8, Object.fromEntries(Array.from({ length: 12 }, (_, i) => [(8 + i) % 12, 8308 + i]))); assert.equal(N.over, 8, 'full');
  ids.splice(18, 0, 9999); ring(5, 8, { 5: 8317, 6: 8318, 7: 8319 }); assert.equal(N.over, 17, 'the 9999 is in the notes and not in the ring');
  v.setUint32(E + 0x8f7a, 0, true); assert.equal(N.over, 21, 'no match there');
});

// Half time: the first half's last ticks end at 495, the second half's at 990.
const halfTime = (brief, gone = false) => {
  const m = made(), V = new MatchPicture(m.n), run = (s, each = () => {}) => { for (let k = 0; k < s * 60; k++) { V.frame(1 / 60); each(k / 60); } };
  const put = (clock, end, stop, men = ALL) => { m.add(men, [0, 0], clock, end); Object.assign(m.n.tick(m.n.ticks - 1), { stop, cells: new Map(men.map((id) => [id, [id % 9, id < 20 ? 1 + id % 5 : 10 - id % 5]])) }); };
  V.brief = brief; for (let i = 0; i < 4; i++) { put(510 + i, 495, 0); run(1); }
  return { m, V, run, put };
};
const TUNNEL = [52.5, 68];

test('half time: all run off to the tunnel at the halfway line, at a run a man can do, and the ball with them; the pitch stays empty', () => {
  for (const brief of [false, true]) {
    const { V, run } = halfTime(brief); let was = new Map(V.places().map((p) => [p.id, p])), most = 0; assert.equal(was.size, 22);
    V.leave(); run(18, () => { const now = V.places(); for (const p of now) { const q = was.get(p.id); assert.ok(q, 'nobody comes'); most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y) * 60); } for (const [id, q] of was) if (!now.some((p) => p.id === id)) assert.ok(Math.hypot(q.x - TUNNEL[0], q.y - TUNNEL[1]) < 2.5, `man ${id} went at ${q.x.toFixed(0)}, ${q.y.toFixed(0)}`); was = new Map(now.map((p) => [p.id, p])); });
    assert.deepEqual([V.places().length, V.ball, V.way, V.plays], [0, null, null, false]); assert.ok(most > 4 && most < 9, `${most} m a second`); run(60); assert.equal(V.places().length, 0);
  }
});

test('half time: a line of the first half that is still to be played comes first', () => {
  const { m, V, run } = halfTime(false); m.E.push({ tick: m.n.ticks, id: 8311, who: 5, other: 9, ball: [5, 6], goals: [0, 0] }); m.L.push({ event: 1, text: 'a pass' });
  run(1 / 60); assert.equal(V.lines.length, 1); V.leave(); let at = null, t = 0; run(12, () => { t += 1 / 60; if (at === null && V.lines.length === 0) at = t; if (at === null) assert.equal(V.places().length, 22); });
  assert.ok(at > 0.2 && at < 5, `${at}`); assert.equal(V.delays.length, 1, 'it was drawn'); run(8); assert.equal(V.places().length, 0);
});

test('half time: switched on or come back to in it, the pitch is empty at once', () => {
  const { V, run } = halfTime(false); V.leave(true); run(1 / 60); assert.equal(V.places().length, 0); assert.equal(V.ball, null);
  const a = halfTime(false); a.V.leave(); a.run(2); assert.ok(a.V.places().length > 5); a.V.leave(true); assert.equal(a.V.places().length, 0);
  const m = made(), N = new MatchPicture(m.n); N.stand({ firstEvent: 0, clock: 495, end: 990, stop: 8, holder: 5, cells: new Map(ALL.map((id) => [id, [id % 9, id % 12]])), keepers: new Set(), ball: [4, 6] }); N.leave(true); N.frame(0.1); assert.equal(N.places().length, 0); assert.equal(N.ball, null);
  m.n.match++; for (let i = 0; i < 2; i++) { m.add(ALL, [0, 0], 496 + i, 990); for (let k = 0; k < 120; k++) N.frame(1 / 60); } assert.equal(N.places().length, 22);
});

test('the second half: they come from the tunnel to their places in two seconds at most, with the men who came on and without those who went off, and the picture does not wait for it', () => {
  for (const brief of [false, true]) for (const hasty of [false, true]) {
    const { V, run, put } = halfTime(brief); V.leave(); run(16); V.hasty = hasty;
    const men = ALL.filter((id) => id !== 3).concat(13); put(496, 990, 8, men); V.frame(1 / 60);
    const near = V.places(); assert.ok(near.every((p) => Math.hypot(p.x - TUNNEL[0], p.y - TUNNEL[1]) < 6), 'from the tunnel'); let most = 0, was = new Map(near.map((p) => [p.id, p]));
    run(hasty ? 1.1 : 2, () => { const now = V.places(); for (const p of now) { const q = was.get(p.id); if (q) most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y)); } was = new Map(now.map((p) => [p.id, p])); });
    assert.deepEqual([...was.keys()].sort((a, b) => a - b), [...men].sort((a, b) => a - b)); assert.ok(was.has(13) && !was.has(3)); assert.ok(V.ball); assert.ok(most < 3.5, `${most} m in one picture`);
    const there = V.places().map((p) => [p.id, p.x, p.y]); run(0.5); if (!brief) for (const [id, x, y] of there) { const p = V.places().find((q) => q.id === id); assert.ok(Math.hypot(p.x - x, p.y - y) < 8, `man ${id} is in his place`); }
    assert.equal(V.shade, 0, 'no dark');
  }
});

test('half time is the stop where the engine has the second half ready (clock 495 of 990), no other stop', () => {
  assert.deepEqual([[3, 495, 990], [4, 495, 990], [3, 990, 1155], [3, 1155, 1320], [3, 1320, 1320], [3, 300, 495], [3, 520, 495], [3, 700, 990]].map((a) => isHalfTime(...a)), [true, false, false, false, false, false, false, false]);
});

test('the pitch is looked at again well into the second half (another tab, the usual screen): nobody comes from the tunnel, all are where the match has them', () => {
  for (const brief of [false, true]) {
    const { m, V, put } = halfTime(brief); V.leave(true); V.frame(1 / 60); for (let i = 0; i < 60; i++) put(496 + i, 990, i ? 0 : 8);
    V.frame(1 / 60); const a = V.places(); assert.equal(a.length, 22); assert.ok(a.filter((p) => Math.hypot(p.x - TUNNEL[0], p.y - TUNNEL[1]) < 8).length < 4); assert.equal(V.come, null); assert.ok(V.notes.ticks - V.next < 3 || brief);
  }
});

// A match that waits for the picture (Medium and slower): what was between two lines is played, at a man's speed, and a line is told when its move begins.
const far = (x) => new Map(ALL.map((id) => [id, [id % 9, Math.max(0, Math.min(11, x + (id % 5) - 2))]]));
const patient = () => {
  const m = made(), V = new MatchPicture(m.n), seen = { men: 0, ball: 0, told: [] }; V.patient = true; let was = new Map(), b0 = null;
  const put = (x, { stop = 0, holder = 5, event } = {}) => { m.add(ALL, [0, 0], m.n.ticks + 1); Object.assign(m.n.tick(m.n.ticks - 1), { stop, holder, ball: [4, x], cells: far(x), firstEvent: m.E.length }); if (event) m.E.push({ tick: m.n.ticks, who: holder, other: -1, ball: [4, x], goals: [0, 0], ...event }); };
  const run = (s) => { for (let k = 0; k < s * 60; k++) { const said = V.said; V.frame(1 / 60); if (V.said !== said) seen.told.push(V.wall); const now = new Map(V.places().map((p) => [p.id, p])), b = V.ball; for (const [id, p] of now) { const q = was.get(id); if (q) seen.men = Math.max(seen.men, Math.hypot(p.x - q.x, p.y - q.y) * 60); } if (b && b0) seen.ball = Math.max(seen.ball, Math.hypot(b.x - b0.x, b.y - b0.y) * 60); was = now; b0 = b; } };
  return { m, V, put, run, seen };
};

test('the match waits: forty ticks later and half a pitch away, nobody hurries and nothing is cut, and the line is told when the ball is there', () => {
  const { m, V, put, run, seen } = patient(); for (let i = 0; i < 4; i++) put(2); run(3);
  for (let i = 0; i < 40; i++) put(2 + Math.round(i / 8)); put(7, { holder: 7, event: { id: 8311 } }); put(7, { holder: 7 }); m.L.push({ event: 1, text: 'a pass far off' });
  const at = V.wall; run(1 / 60); assert.equal(V.said, 0, 'not told yet'); assert.ok(V.plays, 'the match is held'); run(13);
  assert.equal(V.said, 1); const took = seen.told[0] - at; assert.ok(took > 1.5 && took < 9, `${took} s`);
  assert.ok(seen.men < 9.1, `a man at ${seen.men} m/s`); assert.ok(seen.ball < 31, `the ball at ${seen.ball} m/s`); assert.deepEqual([V.cuts, V.glides, V.skipped], [0, 0, 0]); assert.equal(V.delays.length, 1); assert.ok(V.delays[0] < 0.6);
});

test('the match waits: after a goal they walk to the kick-off, and a man plays the ball to the middle', () => {
  const { m, V, put, run, seen } = patient(); for (let i = 0; i < 3; i++) put(10); put(11, { event: { id: 8191, ball: [4, 11] } }); m.L.push({ event: 1, text: 'GOAL' }); run(8); assert.equal(V.goals, 1);
  const kicks = []; const touch = V.play.touch.bind(V.play); V.play.touch = (o) => { kicks.push([o.k, o.who]); return touch(o); };
  put(5, { stop: 8, holder: 25 }); const t = V.wall; let there = null; for (let k = 0; k < 200; k++) { run(0.1); if (there === null && V.ball && Math.hypot(V.ball.x - 52.5, V.ball.y - 34) < 3) there = V.wall - t; }
  assert.ok(there !== null && there < 11, `${there}`); assert.ok(seen.men < 9.1, `${seen.men}`); assert.equal(V.cuts, 0); const by = kicks.find(([, who]) => who >= 0); assert.ok(by && by[1] >= 20 && by[1] !== 25, 'a man of the side that kicks off'); assert.equal(V.shade, 0);
});

test('the match waits no more (another speed, a menu): what was kept back is told at once', () => {
  const { m, V, put, run } = patient(); for (let i = 0; i < 4; i++) put(2); run(2); for (let i = 0; i < 30; i++) put(3 + Math.floor(i / 4)); put(10, { event: { id: 8311 } }); m.L.push({ event: 1, text: 'x' }); run(0.2); assert.equal(V.said, 0);
  const before = new Map(V.places().map((p) => [p.id, p])); V.patient = false; assert.equal(V.said, 1); assert.equal(V.due.length, 0); for (const p of V.places()) { const q = before.get(p.id); if (q) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 3, 'nobody jumps'); }
});

test('the match waits, and the player goes to the usual screen: a line kept back then is told there, and not once more on the pitch', () => {
  const { m, V, put, run } = patient(); for (let i = 0; i < 4; i++) put(2); run(2); for (let i = 0; i < 30; i++) put(3 + Math.floor(i / 4));
  put(10, { event: { id: 8311 } }); m.L.push({ event: 1, text: 'kept back' }); run(0.2); assert.deepEqual([V.said, V.due.length], [0, 1]);
  for (let i = 0; i < 6; i++) put(9); V.back(m.L.length); assert.deepEqual([V.said, V.due.length], [1, 0]); run(0.5); assert.equal(V.delays.length, 0, 'not played'); assert.ok(!V.plays, 'the match is not held for it');
  put(8, { event: { id: 8311 } }); m.L.push({ event: 2, text: 'the next' }); run(12); assert.equal(V.said, 2); assert.equal(V.delays.length, 1);
});

// Who is drawn where, from one picture to the next, when the speed changes under the picture.
const steps = (V, act, s = 3) => { const was = new Map(V.places().map((p) => [p.id, p])), b0 = V.ball; act(); let most = 0, ball = 0, men = was, b = b0; for (let k = 0; k < s * 60; k++) { V.frame(1 / 60); if (V.shade > 0.9 || V.leaving) { men = new Map(); b = null; continue; } const now = new Map(V.places().map((p) => [p.id, p])); for (const [id, p] of now) { const q = men.get(id); if (q) most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y)); } if (b && V.ball) ball = Math.max(ball, Math.hypot(V.ball.x - b.x, V.ball.y - b.y)); men = now; b = V.ball; } return [most, ball]; };
test('the match waits: from the quickest speeds, from Fast, and back to them, nobody is somewhere else at once', () => {
  for (const [from, to] of [[{ brief: true }, { patient: true }], [{}, { patient: true }], [{ patient: true }, { brief: true }], [{ patient: true }, {}]]) {
    const { m, V, put, run } = patient(); const set = ({ brief = false, patient = false }) => { V.brief = brief; V.patient = patient; }; set(from);
    for (let i = 0; i < 4; i++) put(2); run(2); for (let i = 0; i < 20; i++) { put(2 + Math.floor(i / 4)); run(0.2); } for (let i = 0; i < 6; i++) put(9);
    const [men, ball] = steps(V, () => set(to)); assert.ok(men < 0.8, `${JSON.stringify([from, to])}: a man ${men} m on in one picture`); assert.ok(ball < 1.2, `${JSON.stringify([from, to])}: the ball ${ball} m`); assert.ok(V.places().length === 22);
  }
});

test('the match waits: on after a pause the men only stood in, they go from where they stood', () => {
  const m = made(), V = new MatchPicture(m.n); V.stand({ cells: far(2), ball: [4, 2], holder: 5, keepers: new Set(), stop: 0, clock: 5, end: 495, goals: [0, 0], firstEvent: 0 }); V.patient = true; V.frame(1 / 60); assert.equal(V.places().length, 22);
  const [men] = steps(V, () => { for (let i = 0; i < 3; i++) { m.add(ALL, [0, 0], i + 1); Object.assign(m.n.tick(m.n.ticks - 1), { stop: 0, holder: 5, ball: [4, 9], cells: far(9), firstEvent: 0 }); } }); assert.ok(men < 0.2, `${men}`);
});

test('the page was out of sight (another tab) while the match went on: what was told there is over, the newest line is there at once and holds nothing (C653)', () => {
  for (const wait of [true, false]) {
    const { m, V, put, run } = patient(); V.patient = wait; for (let i = 0; i < 4; i++) put(2); run(2);
    for (let k = 0; k < 20; k++) { for (let i = 0; i < 4; i++) put((k * 5) % 11); put((k * 7) % 11, { event: { id: 8311 } }); m.L.push({ event: k + 1, text: `meanwhile ${k}` }); }
    V.missed(30); V.frame(1 / 60); assert.deepEqual([V.said, V.due.length, V.plays], [20, 0, false], `waits ${wait}`); assert.equal(V.places().length, 22);
    put(2, { event: { id: 8311 } }); m.L.push({ event: 21, text: 'the next' }); const at = V.wall; let after = null; for (let k = 0; k < 130; k++) { run(0.1); if (after === null && V.said === 21) after = V.wall - at; } assert.ok(after < 5, `the next line after ${after} s`);
  }
  // A single late picture of a busy machine is no absence: the line that came in it is played.
  const { m, V, put, run } = patient(); for (let i = 0; i < 4; i++) put(2); run(2); put(3, { event: { id: 8311 } }); m.L.push({ event: 1, text: 'x' }); V.missed(1.2); run(6); assert.equal(V.delays.length, 1);
  // A goal told before, and not in the net yet, is still played after a short absence.
  { const { m, V, put, run } = patient(); for (let i = 0; i < 3; i++) put(10); put(11, { event: { id: 8191, ball: [4, 11] } }); m.L.push({ event: 1, text: 'GOAL' }); for (let k = 0; k < 300 && !V.owes; k++) run(1 / 60); assert.ok(V.owes); for (let k = 0; k < 3; k++) { put(10, { event: { id: 8311 } }); m.L.push({ event: k + 2, text: 'y' }); } V.missed(3); run(8); assert.equal(V.goals, 1); }
});

// The score at the top and the goal among the events change when the ball is in the net, not when the game's own bar follows, after the last line of the step (4 to 10 s later at Medium).
const scored = () => {
  const { m, V, put, run } = patient(), F = new MatchFigures(m.n), record = { minute: 30, end: 495, shots: [0, 0], five: null, incidents: [], men: [] };
  F.read(record); const see = (game) => { F.goal(V, game); return [F.score.join('-'), F.events.map((e) => `${e.what} ${e.id} ${e.side}`).join()]; };
  // A goal as the engine notes it: the event, the scorer's (none when it is disallowed), and the count, which the notes have when its line is told.
  const goal = (who, goals, { by = 8140, x = 11 } = {}) => { put(x === 11 ? 10 : 1); put(x, { event: { id: 8191, who, ball: [4, x], goals } }); const i = m.E.length; m.E.push(by === null ? { tick: m.n.ticks, id: 8429, who: -1, other: -1, ball: null, goals } : { tick: m.n.ticks, id: by, who, other: -1, ball: null, goals }); return () => m.L.push({ event: i, text: 'GOAL FOR' }); };
  return { m, V, put, run, F, record, see, goal };
};

test('the score changes when the ball is in the net: not before the line, and not seconds after it', () => {
  const { V, put, run, see, goal } = scored(); for (let i = 0; i < 3; i++) put(8); run(2);
  const tell = goal(9, [1, 0]); for (let k = 0; k < 120; k++) { run(1 / 60); assert.deepEqual(see([0, 0]), ['0-0', ''], 'no line yet'); }
  tell(); let line = null, at = null;
  for (let k = 0; k < 900 && at === null; k++) { run(1 / 60); const [s, list] = see([0, 0]); if (V.said && line === null) line = V.wall; if (s === '1-0') { at = V.wall; assert.equal(V.goals, 1, 'the ball is in the net'); assert.equal(list, 'goal 9 0'); } else assert.equal(V.goals, 0, 'in the net, and the score has not changed'); }
  assert.ok(at !== null && at >= line && at - line < 1.2, `${at - line} s after the line`);
});

test('a goal at a quick speed: the match waits, and the line comes with the ball in the net; not online, and never for long', () => {
  const quick = (brief) => { const s = scored(); s.V.patient = false; s.V.brief = brief; s.V.holds = true; for (let i = 0; i < 3; i++) { s.put(8); s.run(0.3); } return s; };
  for (const brief of [false, true]) {
    const { V, run, goal } = quick(brief); goal(9, [1, 0])(); let told = null;
    for (let k = 0; k < 600 && told === null; k++) { run(1 / 60); if (V.kept) { assert.equal(V.goals, 0); assert.ok(V.plays, 'the match waits'); } else told = V.wall; }
    assert.ok(told !== null); assert.equal(V.goals, 1, 'the line, and the ball is not in the net');
    let stays = 0; while (V.plays && stays < 5) { run(1 / 60); stays += 1 / 60; } assert.ok(stays > 0.4 && stays < 2, `to be read: ${stays} s`);
  }
  // The game's own pause at a goal is short, and the next line is there before the ball is in (only that one can be held): the goal's line still comes, and stays to be read, before it.
  for (const wait of [false, true]) {
    const { m, V, put, run, goal } = quick(false); V.holds = !wait; V.patient = wait; run(3); const n = m.L.length; goal(9, [1, 0])(); run(0.2); m.L.push({ event: m.E.length, text: 'He scores' }); let first = null, then = null;
    for (let k = 0; k < 900 && then === null; k++) { run(1 / 60); if (V.said === n + 1 && first === null) { first = V.wall; assert.equal(V.goals, 1); } if (V.said === n + 2) then = V.wall; }
    assert.ok(first !== null && then !== null, 'a line is lost'); assert.ok(then - first > (wait ? 1.4 : 0.5) && then - first < 3, `the goal's line stays ${then - first} s`);
  }
  // The game has two or three lines for one goal, and after a long pause all of them at once (real, 2 January 2027): only the first is the goal's, and each of the others is on the bar for a moment too.
  for (const wait of [false, true]) {
    const { m, V, run, goal } = quick(false); V.holds = !wait; V.patient = wait; run(3); const n = m.L.length; goal(9, [1, 0])(); run(0.1); const of = m.L[m.L.length - 1].event; m.L.push({ event: of, text: 'He scores' }); run(0.05); m.L.push({ event: of, text: 'One more' });
    const at = {}; for (let k = 0; k < 900 && !at[n + 3]; k++) { run(1 / 60); at[V.said] ??= V.wall; assert.ok(V.due.slice(1).every((d) => !d.goal), 'a goal once'); assert.equal(V.goals, V.said > n ? 1 : 0); }
    assert.ok(at[n + 1] && at[n + 3], 'a line is lost'); if (wait) assert.ok(at[n + 2] && at[n + 2] - at[n + 1] > 1.4 && at[n + 3] - at[n + 2] > 0.25, JSON.stringify(at)); assert.equal(V.goals, 1);
  }
  // Any other line does not wait at Fast and Very Fast.
  { const { m, V, put, run } = quick(false); put(9, { event: { id: 8311 } }); m.L.push({ event: m.E.length, text: 'x' }); for (let k = 0; k < 120; k++) { run(1 / 60); assert.equal(V.plays, false, 'the match waits at a line that is no goal'); } }
  // Online the match does not wait: the line is there at once.
  { const { V, run, goal } = quick(false); V.holds = false; goal(9, [1, 0])(); run(1 / 60); assert.equal(V.kept, null); }
  // The player goes to the usual screen, or the match does not wait any more (a menu, another speed): nothing is kept back.
  for (const end of [(V, m) => V.back(m.n.lines), (V) => { V.holds = false; }]) { const { m, V, run, goal } = quick(false); goal(9, [1, 0])(); run(1 / 60); assert.ok(V.kept); end(V, m); run(1 / 60); assert.equal(V.kept, null); }
  // A goal that is never drawn holds the line six seconds at most.
  { const { V, run, goal } = quick(false); goal(9, [1, 0])(); run(1 / 60); V.frame = (dt) => { V.wall += dt; V.keeps(); }; run(5.5); assert.ok(V.kept); run(1); assert.equal(V.kept, null); }
});

test('two lines kept back at once, as after a pause: one after the other, each to be read', () => {
  const { m, V, put, run } = patient(); for (let i = 0; i < 3; i++) put(8); run(2); const n = m.L.length, at = {};
  put(9, { event: { id: 8311 } }); m.L.push({ event: m.E.length, text: 'x' }); m.L.push({ event: m.E.length, text: 'y' }); m.L.push({ event: m.E.length, text: 'z' });
  for (let k = 0; k < 1200 && !at[n + 3]; k++) { run(1 / 60); at[V.said] ??= V.wall; }
  assert.ok(at[n + 2] - at[n + 1] > 0.25 && at[n + 3] - at[n + 2] > 0.25, JSON.stringify(at));
});

test('from the main moments to a speed that plays everything: the men and the ball go on from where they are drawn, until it is dark', () => {
  const { m, V, put, run } = patient(); V.patient = false; V.brief = true; for (let i = 0; i < 3; i++) put(2); run(1);
  put(9, { event: { id: 8066 } }); m.L.push({ event: m.E.length, text: 'He shoots' }); run(12);          // a moment played, and the match goes on elsewhere
  for (let i = 0; i < 30; i++) { put(10 - Math.floor(i / 4)); run(0.3); } run(4);
  let was = new Map(V.places().map((p) => [p.id, p])), ball = V.ball, cuts = V.cuts, most = 0, far = 0; V.brief = false;
  for (let k = 0; k < 120; k++) { V.frame(1 / 60); const now = new Map(V.places().map((p) => [p.id, p])), b = V.ball; if (V.cuts === cuts) { for (const [id, p] of now) { const q = was.get(id); if (q) most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y)); } if (ball && b) far = Math.max(far, Math.hypot(b.x - ball.x, b.y - ball.y)); } else assert.ok(V.shade > 0.9 || k > 30, 'a break with no dark'); cuts = V.cuts; was = now; ball = b; }
  assert.ok(most < 1 && far < 1, `in one picture a man went ${most} m, the ball ${far} m`);
});

test('a goal told where the match waits for the pitch: the line comes with the ball in the net, and stays to be read', () => {
  for (const by of [8140, null]) {
    const { m, V, put, run, see, goal } = scored(); for (let i = 0; i < 3; i++) put(8); run(2);
    put(10, { event: { id: 8311, who: 9, ball: [4, 10] } }); m.L.push({ event: m.E.length, text: 'He shoots' }); run(9); assert.equal(V.said, 1);
    goal(9, by ? [1, 0] : [0, 0], { by })(); let told = null, close = null;
    for (let k = 0; k < 900 && told === null; k++) { const b = V.ball; run(1 / 60); see([0, 0]); if (V.said === 2) { told = V.wall; close = b; } else { assert.equal(V.goals, 0, 'in the net before its line'); assert.ok(V.plays, 'the match waits'); } }
    assert.ok(told !== null); assert.equal(V.goals, 1, 'the line, and the ball is not in the net'); assert.ok(close.x > 103, `the ball is at the goal line: ${close.x}`);
    assert.equal(see([0, 0])[0], by ? '1-0' : '0-0');
    let stays = 0; while (V.plays && stays < 5) { run(1 / 60); stays += 1 / 60; } assert.ok(stays > 1.2 && stays < 2.5, `${stays} s`);
  }
});

test('the score: the game follows, and nothing is counted twice; an own goal, a penalty, two goals, one that is disallowed', () => {
  const { V, put, run, F, record, see, goal } = scored(); for (let i = 0; i < 3; i++) put(8); run(2);
  goal(9, [1, 0])(); run(9); assert.deepEqual(see([0, 0]), ['1-0', 'goal 9 0']);
  record.incidents = [{ id: 9, what: 1, minute: F.events[0].minute }]; F.read({ ...record }); assert.deepEqual(see([1, 0]), ['1-0', 'goal 9 0']);
  // Before the game has the second, the third is told too. The own goal is the other side's.
  goal(25, [2, 0], { by: 8141 })(); run(9); goal(29, [2, 1], { by: 8143, x: 0 })(); run(18); assert.equal(V.goals, 3); assert.deepEqual(see([1, 0]), ['2-1', 'penalty 29 1,own 25 0,goal 9 0']);
  record.incidents.push({ id: 25, what: 2, minute: 1 }, { id: 29, what: 3, minute: 1 }); F.read({ ...record }); assert.deepEqual(see([2, 1])[0], '2-1'); assert.equal(F.events.length, 3);
  // "GOAL FOR ...!!", and then it does not stand: the game never counts it, nor does the page.
  goal(9, [2, 1], { by: null })(); run(18); assert.equal(V.goals, 4); assert.deepEqual(see([2, 1])[0], '2-1'); assert.equal(F.events.length, 3);
});

test('the score at a quick speed: the game counts on while the ball is still on its way, and the page waits for it', () => {
  const { m, V, put, run, F, record, see, goal } = scored(); V.patient = false; for (let i = 0; i < 3; i++) { put(8); run(0.3); } assert.equal(see([0, 0])[0], '0-0');
  const tell = goal(9, [1, 0]); tell(); put(6); record.incidents = [{ id: 9, what: 1, minute: 1 }]; let before = 0;
  for (let k = 0; k < 600; k++) { run(1 / 60); const s = see([1, 0])[0]; if (!V.goals) { before++; assert.equal(s, '0-0', 'the ball is not in the net'); } else assert.equal(s, '1-0'); }
  assert.ok(before > 0 && V.goals === 1);
  // Back from the usual screen, or from another tab: what was told there is over, and the score is the game's at once.
  goal(9, [2, 0])(); V.back(m.n.lines, true); assert.equal(see([1, 0])[0], '2-0'); assert.equal(see([2, 0])[0], '2-0');
  // Notes that begin in the middle of a match (the option switched on then): the score is the game's.
  const b = scored(); assert.equal(b.see([3, 2])[0], '3-2');
});
