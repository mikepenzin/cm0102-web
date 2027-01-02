// The figures beside the pitch of the match view (matchview.js): what the match has given so far, out of the game's own record of the match (the
// one that Match Stats, Player Ratings and Last 5 Mins are drawn from) and the engine's notes (matchnotes.js). Nothing is written.
//
// The record is filled after each step of the match (0x729ff0, called at 0x6b591c), and a step that has lines is over only when the last of them
// was told, so nothing here is ahead of the commentary: a shot, a goal or a card is shown when the record has it. cm0102.exe 3.9.68.
import { LENGTH, WIDTH, kindOf } from './matchplay.js';

// The record (the match entry's +0x5f): +0x4d the minute, +0x4f where the period ends in 11ths of a minute, +0x53 a shoot-out, +0x57 fifty incidents of 4 bytes (side
// or 255, player, what, minute; draw_match_overview_panel 0x71cd21..0x71cf37). A side's block is 0x625 bytes: shots +0x127 and on target +0x128 (refresh_match_stats_values
// 0x71e750), the last five minutes' possession +0x142 (refresh_possession_bar 0x71d9e0), and twenty players of 0x49 bytes from +0x190 (0x723350): none when
// +0x1d is 0xfb, yellow cards +0x2c, a red one +0x2d, the minutes +0x30 replaced, +0x32 came on, +0x33 off injured, +0x34 sent off. The game shows each minute one higher.
const SIDE = 0x625, MAN = 0x49, GOAL = 1, OWN = 2, PENALTY = 3, MISSED = 4, OFF = 5, HURT = 6;
// The event after "GOAL FOR ...!!" (8191) is the scorer's, and what the record makes of it (0x72a292..0x72a459, its table at 0x72a9f4). A goal that is disallowed has none.
const scorer = (id) => (id === 8141 ? 'own' : id === 8143 ? 'penalty' : id === 8140 || (id >= 8211 && id <= 8219) || id === 8468 ? 'goal' : null);

export function matchRecord(v, entry) {
  const r = entry ? v.getUint32(entry + 0x5f, true) : 0;
  if (!r) return null;
  const both = (o) => [v.getUint8(r + o), v.getUint8(r + o + SIDE)], men = [], incidents = [];
  for (let i = 0; i < 50; i++) {
    const o = r + 0x57 + 4 * i, side = v.getInt8(o);
    if (side < 0) break;
    incidents.push({ id: side * 20 + v.getInt8(o + 1), what: v.getInt8(o + 2), minute: v.getInt8(o + 3) + 1 });
  }
  for (let id = 0; id < 40; id++) {
    const o = r + 0x190 + Math.floor(id / 20) * SIDE + id % 20 * MAN, m = (k) => v.getInt8(o + k) + 1;
    if (v.getUint8(o + 0x1d) === 0xfb) continue;
    men.push({ id, yellow: v.getUint8(o + 0x2c), red: v.getUint8(o + 0x2d) > 0, replaced: m(0x30), on: m(0x32), hurt: m(0x33), off: m(0x34) });
  }
  const five = both(0x142);
  return { at: r, minute: v.getInt16(r + 0x4d, true), end: v.getInt16(r + 0x4f, true), shots: both(0x127), target: both(0x128), five: v.getInt32(r + 0x53, true) ? null : five[0] && five[1] ? five : [50, 50], men, incidents };
}

// Which of the match's events (the newest first) stay where there is room for so many rows, in their order: the goals first, then red cards, missed penalties,
// yellow cards before the substitutions and injuries; of one kind the newest. What happened last stands on top whatever it is. The last row is then for how many are left out.
const RANK = { goal: 0, own: 0, penalty: 0, red: 1, missed: 2, yellow: 3, sub: 4, hurt: 5 };
export function kept(events, room) {
  if (events.length <= room) return { rows: events, more: 0 };
  const stay = new Set(events.map((e, i) => [e, i]).sort((a, b) => (a[1] && b[1] ? RANK[a[0].what] - RANK[b[0].what] : 0) || a[1] - b[1]).slice(0, Math.max(1, room - 1)).map(([e]) => e));
  return { rows: events.filter((e) => stay.has(e)), more: events.length - stay.size };
}

const key = (e) => `${e.what} ${e.id} ${e.minute}`;

export class MatchFigures {
  constructor(notes) { this.notes = notes; this.restart(); }

  restart() {
    this.match = this.notes.match; this.record = null; this.nextTick = this.nextEvent = 0; this.sign = '';
    this.attacks = [];                                       // a tick with the ball at a man in the last third: [minute, side]
    this.tries = [];                                         // shots of the notes that the record has not counted: { side, x, y, rank, goal }
    this.shots = []; this.counted = [0, 0]; this.last = this.scored = null; this.booked = new Map(); this.cards = new Map(); this.came = new Map(); this.minutes = []; this.end = 495; this.from = this.notes.ticks > 200 ? null : 0;
    this.goals = []; this.soon = []; this.score = null;      // the goals of the notes (events); those the record has not yet; the score that is shown
  }

  // The score, and the goal among the events, with the ball in the net. The record and the game's own score bar have a goal only when the last line of its step is told, seconds later; the notes have
  // its count (engine +0xf5bd, +0xf5f3) with its line. At a quick speed it is the other way round: the game can be there while the ball still flies. game: the two numbers of the game's bar.
  goal(picture, game) {
    const n = this.notes;
    if (n.match !== this.match || n.ticks < this.nextTick) this.restart();
    this.follow();
    this.goals = this.goals.filter((i) => i >= n.events - 500);
    const told = this.goals.filter((i) => i < picture.told), there = told.filter((i) => !picture.flies(i)), sum = ([a, b]) => a + b, last = there.length ? n.event(there.at(-1)).goals : null, flies = told.find((i) => picture.flies(i));
    const now = last && sum(last) > sum(game) ? last : game, due = flies === undefined ? null : n.event(flies).goals;
    if (!due || !this.score || sum(now) < sum(due) || sum(this.score) >= sum(due)) this.score = [...now];
    const had = this.record?.incidents.filter((i) => [GOAL, OWN, PENALTY].includes(i.what)).length ?? 0;
    this.soon = there.filter((i) => i + 1 < n.events && scorer(n.event(i + 1).id) && sum(n.event(i).goals) > had).map((i) => { const e = n.event(i + 1); return { minute: this.minutes[Math.max(0, e.tick - 1)], what: scorer(e.id), id: e.who }; });
    return this.score;
  }

  // Whether anything has changed.
  read(record) {
    const n = this.notes;
    if (!record) return false;
    if (n.match !== this.match || n.ticks < this.nextTick) this.restart();
    this.follow();
    const sign = JSON.stringify([record.minute, record.end, record.shots, record.five, record.incidents, record.men.map((m) => [m.yellow, m.red, m.on, m.replaced, m.off])]);
    if (sign === this.sign) return false;
    // The notes begin in the middle of the match (switched on in a pause): the minutes of the cards before are not known.
    if (!this.record && this.from !== null && record.minute > (n.ticks ? n.tick(0).clock / 11 : 0) + 2) this.from = null;
    this.sign = sign; this.record = record;
    for (const s of [0, 1]) this.count(s, record.shots[s] - this.counted[s]);
    // A yellow card has no minute in the record: it is that of its event (8185) in the notes, or else the one at which the record first has it.
    for (const m of record.men) { const b = this.booked.get(m.id) ?? []; while (b.length < m.yellow) b.push(this.cards.get(m.id)?.[b.length] ?? (this.from === null ? 0 : record.minute + 1)); if (b.length) this.booked.set(m.id, b); }
    this.from = 0;
    for (const e of this.events.reverse()) if (!this.came.has(key(e))) this.came.set(key(e), this.came.size);          // in which order they came, for those of one minute
    return true;
  }

  follow() {
    const n = this.notes;
    for (this.nextTick = Math.max(this.nextTick, n.ticks - 250); this.nextTick < n.ticks; this.nextTick++) {
      const K = n.tick(this.nextTick), y = K.ball?.[1] ?? 5, side = K.holder < 0 ? -1 : K.holder < 20 ? 0 : 1;
      // The minute of the tick as the game writes one: in added time that of the end of the half. Where the half ends the engine knows (11 to a minute; 0 or 1 once play is over).
      if (K.end > 1) this.end = K.end;
      this.minutes[this.nextTick] = Math.min(this.end / 11, Math.floor(K.clock / 11) + 1);
      if ((side === 0 && y >= 8) || (side === 1 && y <= 3)) this.attacks.push([Math.min(K.clock, this.end - 1) / 11, side]);
    }
    for (this.nextEvent = Math.max(this.nextEvent, n.events - 500); this.nextEvent < n.events; this.nextEvent++) {
      const e = n.event(this.nextEvent), k = kindOf(e.id), was = this.last;
      if (e.id === 8191) this.goals.push(this.nextEvent);
      if (e.id === 8185 && e.who >= 0) this.cards.set(e.who, [...(this.cards.get(e.who) ?? []), this.minutes[Math.max(0, e.tick - 1)]]);
      if (e.id === 8429 && this.scored) this.scored.goal = false;          // EVENT_GOAL_DISALLOWED, told after "GOAL FOR ...!!": the shot stays, without the ring
      if (k === '-') continue;
      this.last = { k, who: e.who };
      if ((k === 's' || k === 'P') && e.who >= 0 && !(was?.k === 's' && was.who === e.who)) this.tries.push({ side: e.who < 20 ? 0 : 1, ...this.place(e, k), rank: 2, goal: false, event: this.nextEvent });
      const s = this.tries[this.tries.length - 1];
      if (!s || s.rank !== 2) continue;
      if (k === 'G') { s.goal = true; s.rank = 0; this.scored = s; } else if (k === 'b') s.rank = 3; else if ('vWwoOB'.includes(k)) s.rank = 1;
    }
  }

  // Where it was taken from: the part of the pitch the engine had the man in (9 x 12 parts), a little off its middle so that two shots from one part are two marks.
  place(e, k) {
    const n = this.notes, i = Math.min(e.tick, n.ticks - 1);
    if (k === 'P') return { x: e.who < 20 ? LENGTH - 11 : 11, y: WIDTH / 2 };
    const c = (i >= Math.max(0, n.ticks - 250) && n.tick(i).cells.get(e.who)) || e.ball || [4, e.who < 20 ? 10 : 1], off = (q) => ((this.nextEvent * q) % 1 - 0.5) * 0.7;
    return { x: (c[1] + 0.5 + off(0.618)) * LENGTH / 12, y: (c[0] + 0.5 + off(0.367)) * WIDTH / 9 };
  }

  // The record counts d more shots of this side: which of the notes' they are. A shot that a defender stopped is mostly not one for the game: it is taken last.
  count(side, d) {
    if (d <= 0) return;
    const own = this.tries.filter((s) => s.side === side).sort((a, b) => a.rank - b.rank || (a.rank === 3 ? b.event - a.event : a.event - b.event)).slice(0, d), until = Math.max(-1, ...own.map((s) => s.event));
    this.counted[side] += d;
    this.shots.push(...own);
    this.tries = this.tries.filter((s) => s.side !== side || s.event > until);
  }

  // The match's events, the newest first: { minute (0: not known), side whose colour it has, what: goal, own, penalty, missed, yellow, red, hurt or sub, id, off }.
  get events() {
    const r = this.record, all = [];
    if (!r) return all;
    const side = (id) => (id < 20 ? 0 : 1), add = (minute, what, id, more) => all.push({ minute, what, id, side: side(id), ...more });
    for (const i of r.incidents) {
      if (i.what === GOAL) add(i.minute, 'goal', i.id); else if (i.what === PENALTY) add(i.minute, 'penalty', i.id); else if (i.what === MISSED) add(i.minute, 'missed', i.id);
      else if (i.what === OWN) add(i.minute, 'own', i.id, { side: 1 - side(i.id) }); else if (i.what === OFF) add(i.minute, 'red', i.id); else if (i.what === HURT) add(i.minute, 'hurt', i.id);
    }
    for (const g of this.soon) add(g.minute, g.what, g.id, g.what === 'own' ? { side: 1 - side(g.id) } : {});
    // A second yellow card is the red one: one row.
    const sent = new Set(r.incidents.filter((i) => i.what === OFF).map((i) => i.id));
    for (const m of r.men) for (const minute of (this.booked.get(m.id) ?? []).slice(0, sent.has(m.id) ? 1 : undefined)) add(minute, 'yellow', m.id);
    const gone = r.men.filter((m) => m.replaced > 0 || m.hurt > 0).map((m) => ({ id: m.id, minute: Math.max(m.replaced, m.hurt) }));
    for (const m of r.men) {
      if (m.on <= 0) continue;
      const i = gone.findIndex((g) => side(g.id) === side(m.id) && g.minute === m.on), off = i < 0 ? null : gone.splice(i, 1)[0].id;
      add(m.on, 'sub', m.id, { off });
    }
    const when = (e) => this.came.get(key(e)) ?? Infinity;
    return all.map((e, i) => [e, i]).sort((a, b) => b[0].minute - a[0].minute || (when(a[0]) === when(b[0]) ? b[1] - a[1] : when(b[0]) - when(a[0]))).map(([e]) => e);
  }

  // Three minutes a bar: how many more ticks of attack the home side had (up) or the away side (down).
  get bars() {
    const long = (this.record?.end ?? 0) > 990, bars = Array(long ? 40 : 30).fill(0);
    for (const [minute, side] of this.attacks) if (minute < (this.record?.minute ?? -1) + 1) bars[Math.min(bars.length - 1, Math.floor(minute / 3))] += side ? -1 : 1;
    return bars;
  }
}
