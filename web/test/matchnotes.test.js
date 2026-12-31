// matchnotes.js against match_record.c (the layout), and matchplay.js on a small match made here: no goal, score or line before the
// match screen has it, every man in his part at each tick, a man who left is not drawn, and a second half goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LAYOUT, SIZE, MatchNotes } from '../matchnotes.js';
import { MatchPicture } from '../matchplay.js';

test('the layout is that of match_record.c', () => {
  const c = readFileSync(new URL('../../src/recomp_rt/win/match_record.c', import.meta.url), 'utf8'), n = (name) => Number(new RegExp(`#define ${name} (\\d+)`).exec(c)[1]);
  assert.deepEqual([n('VERSION'), n('TICKS'), n('EVENTS'), n('LINES')], [LAYOUT.version, LAYOUT.ticks, LAYOUT.events, LAYOUT.lines]);
  assert.match(c, /char club\[2\]\[52\]/); assert.match(c, /char name\[30\]/); assert.match(c, /char text\[236\]/); assert.match(c, /uint8_t cell\[40\]/);
  assert.equal(SIZE, 20 + 104 + 40 * 32 + 256 * 52 + 512 * 12 + 32 * 240);
});

test('a tick, an event, a player and a line are read back', () => {
  const memory = { buffer: new ArrayBuffer(65536) }, at = 64, v = new DataView(memory.buffer), b = new Uint8Array(memory.buffer), N = new MatchNotes(() => memory, at);
  [1, 7, 1, 1, 1].forEach((x, i) => v.setUint32(at + 4 * i, x, true));
  b.set([0x4f, 0x64, 0x64], at + 20);
  b.set([22, 0, 0x4c, 0x75, 0xe9], at + 124 + 21 * 32);
  const tick = at + 124 + 1280; v.setUint32(tick, 0, true); v.setUint16(tick + 4, 33, true); b.set([3, 21, 4, 5, 0, 2], tick + 6); b.fill(255, tick + 12, tick + 52); b[tick + 12 + 21] = 5 * 9 + 4;
  const line = at + SIZE - 32 * 240; v.setUint32(line, 1, true); b.set([...'Goal !'].map((c) => c.charCodeAt(0)), line + 4);
  assert.ok(N.right); assert.equal(N.match, 7); assert.equal(N.club(0), 'Odd');
  assert.deepEqual(N.player(21), { number: 22, keeper: false, name: 'Lué' });
  const t = N.tick(0);
  assert.deepEqual([t.clock, t.stop, t.holder, t.ball, t.goals, [...t.cells]], [33, 3, 21, [4, 5], [0, 2], [[21, [4, 5]]]]);
  assert.deepEqual(N.line(0), { event: 1, text: 'Goal!' });
});

// A match as match_record.c would note it: 22 men, a tick each quarter of a second.
function made() {
  const T = [], E = [], L = [], n = { match: 1, get ticks() { return T.length; }, get events() { return E.length; }, get lines() { return L.length; }, tick: (i) => T[i], event: (i) => E[i], line: (i) => L[i] };
  const add = (ids, goals, clock) => T.push({ firstEvent: E.length, clock, stop: 0, holder: 5, ball: [4, 6], goals, keepers: new Set([0, 20]),
    cells: new Map(ids.map((id) => [id, [id % 20 % 9, id < 20 ? 2 + (id % 7) : 9 - (id % 7)]])) });
  return { n, E, L, add };
}
const SIDE = [...Array(11).keys()], ALL = [...SIDE, ...SIDE.map((i) => i + 20)];

test('a goal is not shown before its line, and a man who was replaced leaves the pitch', () => {
  const m = made(), V = new MatchPicture(m.n);
  for (let i = 0; i < 12; i++) { m.add(ALL, [0, 0], 11 + i); for (let k = 0; k < 15; k++) V.frame(1 / 60); }
  m.E.push({ tick: m.n.ticks, id: 8600, who: 9, other: -1, ball: [4, 11], goals: [1, 0] });
  for (let k = 0; k < 600; k++) { V.frame(1 / 60); assert.notEqual(V.score?.[0], 1, 'the goal has no line yet'); }
  m.L.push({ event: 1, text: 'Goal' });
  const later = ALL.map((i) => (i === 10 ? 13 : i));
  for (let i = 0; i < 40; i++) { m.add(later, [1, 0], 30 + i); for (let k = 0; k < 60; k++) V.frame(1 / 60); }
  assert.equal(V.score[0], 1);
  const P = V.play, on = [...P.players.values()].filter((p) => P.now >= (p.since ?? 0) && (p.on || P.now < p.off)).map((p) => p.id);
  assert.equal(on.length, 22); assert.ok(on.includes(13) && !on.includes(10));
});

test('after a cut the line of the moment before is marked as past, and goes when it was read', () => {
  const m = made();
  for (let i = 0; i < 9; i++) m.add(ALL, [0, 0], i);
  const p = new MatchPicture(m.n);
  p.caption = { t: 0, text: 'Kick Off', kind: '-', at: 0 };
  p.start(6);
  p.frame(1 / 60);
  assert.equal(p.caption.past, true);
  for (let k = 0; k < 180; k++) p.frame(1 / 60);
  assert.equal(p.caption, null);
});

test('two lines of one moment: each has its time under the pitch, the goal the longest', () => {
  const m = made(), V = new MatchPicture(m.n), seen = {};
  const run = (n) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); if (V.caption && !V.caption.past) seen[V.caption.text] = (seen[V.caption.text] ?? 0) + 1 / 60; } };
  for (let i = 0; i < 12; i++) { m.add(ALL, [0, 0], 11 + i); run(15); }
  m.E.push({ tick: m.n.ticks, id: 8191, who: 9, other: -1, ball: [4, 11], goals: [1, 0] }, { tick: m.n.ticks, id: 8140, who: 9, other: -1, ball: [4, 11], goals: [1, 0] });
  m.L.push({ event: 1, text: 'GOAL!!' }, { event: 2, text: 'That\'s in' });
  for (let i = 0; i < 12; i++) { m.add(ALL, [1, 0], 23 + i); run(40); }
  assert.ok(seen['GOAL!!'] >= 1.9, `the goal ${seen['GOAL!!']}`);
  assert.ok(seen['That\'s in'] >= 0.7, `the next ${seen['That\'s in']}`);
});

test('at a quick commentary speed every goal is shown, soon after its line', () => {
  const m = made(), V = new MatchPicture(m.n), at = {}, shown = {};
  let wall = 0, goals = 0;
  const run = (n) => { for (let k = 0; k < n; k++) { V.frame(1 / 60); wall += 1 / 60; const c = V.caption; if (c?.kind === 'G') shown[c.text] ??= wall; } };
  const say = (id, who, ball, text) => { m.E.push({ tick: m.n.ticks, id, who, other: -1, ball, goals: [goals, 0] }); m.L.push({ event: m.E.length, text }); at[text] = wall; };
  // Three attacks, each of nine passes across the pitch, told in three seconds.
  for (let a = 1; a <= 3; a++) {
    for (let i = 0; i < 60; i++) { m.add(ALL, [goals, 0], a * 25 + (i >> 3)); run(4); }
    for (let i = 0; i < 9; i++) { say(8283, i % 2 ? 9 : 3, [i % 2 ? 1 : 7, 2 + i], `pass ${a} ${i}`); m.add(ALL, [goals, 0], a * 25 + 8); run(18); }
    goals++; say(8191, 9, [4, 11], `goal ${a}`); run(12);
  }
  for (let i = 0; i < 40; i++) { m.add(ALL, [goals, 0], 100); run(20); }
  for (let a = 1; a <= 3; a++) { const s = shown[`goal ${a}`] - at[`goal ${a}`]; assert.ok(s < 7, `goal ${a}: shown after ${s} s`); }
  assert.equal(V.score[0], 3);
});
