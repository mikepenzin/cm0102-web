// The engine's notes on the match of the match screen (src/recomp_rt/win/match_record.c), read out of its memory. Nothing is
// written but the switch: rt_web_match_record(1) notes from the next step on, (0) stops.
//
// LAYOUT: the numbers of match_record.c; test/matchnotes.test.js compares them with the C file.
export const LAYOUT = { version: 2, club: 52, player: 32, name: 30, tick: 56, event: 12, line: 240, ticks: 256, events: 512, lines: 32 };
const HEAD = 20, PLAYERS = HEAD + 2 * LAYOUT.club, TICKS = PLAYERS + 40 * LAYOUT.player, EVENTS = TICKS + LAYOUT.ticks * LAYOUT.tick, LINES = EVENTS + LAYOUT.events * LAYOUT.event;
export const SIZE = LINES + LAYOUT.lines * LAYOUT.line;
const letters = new TextDecoder('windows-1252');

export class MatchNotes {
  // memory(): the engine's WebAssembly.Memory; at: where the notes are; entry(v): the match's entry.
  constructor(memory, at, entry = () => 0) { this.memory = memory; this.at = at; this.entry = entry; this.fresh(); }

  // A line of what is known is still to come: the byte +5 of Match_Events (engine +0x8f7a). The step asks get_next_event 0x6d78b0 for the next line (0x6b56b3), which has none when it is 0 (0x6d78b5),
  // and only then goes on with the match (0x6b572c).
  get waits() { const m = this.telling(); return Boolean(m?.u8(5)); }
  // How many events are surely over, the newest ones can still get a line: the game keeps the last twelve in a ring of 14 bytes each from +0x30 (0x6d6f70: the next goes to +8, the oldest
  // that is left is at +0xc, its id is 0 once it is told), an important one starts the commentary (+5), and that reads on from +0xc (0x6d78b0). Until then the match goes on for several ticks with
  // no line waiting, and the lines that come then may be of events long before. Not every event gets into the ring, so the oldest one there is looked for by its id.
  get over() {
    const m = this.telling(), all = this.events;
    if (!m) return all;
    let r = m.u16(12), n = (m.u16(8) - r + 12) % 12 || 12, id = 0;
    for (; n && !(id = m.u16(0x30 + 14 * (r % 12)) & 0x7fff); n--) r++;
    if (!n) return all;
    const at = Math.max(0, all - n);
    for (let i = at; i >= Math.max(0, at - 12); i--) if (this.event(i).id === id) return i;
    return at;
  }
  telling() { const v = this.fresh(), u32 = (p) => (p && p + 4 <= v.byteLength ? v.getUint32(p, true) : 0), e = u32(this.entry(v) + 0x57), m = e && u32(e + 0x8f7a); return m && m + 0xd8 < v.byteLength ? { u8: (o) => v.getUint8(m + o), u16: (o) => v.getUint16(m + o, true) } : null; }

  fresh() { const b = this.memory().buffer; if (this.v?.buffer !== b) { this.v = new DataView(b); this.b = new Uint8Array(b); } return this.v; }   // the memory grows: a new buffer
  number(i) { return this.fresh().getUint32(this.at + 4 * i, true); }
  text(o, most) { this.fresh(); let n = 0; while (n < most && this.b[o + n]) n++; return letters.decode(this.b.slice(o, o + n)); }

  get right() { return this.number(0) === LAYOUT.version; }
  get match() { return this.number(1); }
  get ticks() { return this.number(2); }
  get events() { return this.number(3); }
  get lines() { return this.number(4); }
  club(side) { return this.text(this.at + HEAD + side * LAYOUT.club, LAYOUT.club); }

  player(id) { const o = this.at + PLAYERS + id * LAYOUT.player; this.fresh(); return { number: this.b[o], keeper: Boolean(this.b[o + 1]), name: this.text(o + 2, LAYOUT.name) }; }

  tick(i) {
    const v = this.fresh(), o = this.at + TICKS + (i % LAYOUT.ticks) * LAYOUT.tick, x = v.getInt8(o + 10), y = v.getInt8(o + 11), cells = new Map(), keepers = new Set();
    for (let k = 0; k < 40; k++) {
      const c = this.b[o + 14 + k];
      if (c === 255) continue;
      cells.set(k, [c % 9, Math.floor(c / 9)]);
      if (this.b[this.at + PLAYERS + k * LAYOUT.player + 1]) keepers.add(k);
    }
    return { firstEvent: v.getUint32(o, true), clock: v.getUint16(o + 4, true), end: v.getUint16(o + 6, true), stop: this.b[o + 8], holder: v.getInt8(o + 9), ball: x < 0 || y < 0 ? null : [x, y], goals: [this.b[o + 12], this.b[o + 13]], cells, keepers };
  }

  event(i) {
    const v = this.fresh(), o = this.at + EVENTS + (i % LAYOUT.events) * LAYOUT.event, x = v.getInt8(o + 8), y = v.getInt8(o + 9);
    return { tick: v.getUint32(o, true), id: v.getUint16(o + 4, true), who: v.getInt8(o + 6), other: v.getInt8(o + 7), ball: x < 0 || y < 0 ? null : [x, y], goals: [this.b[o + 10], this.b[o + 11]] };
  }

  line(i) { const o = this.at + LINES + (i % LAYOUT.lines) * LAYOUT.line; return { event: this.fresh().getUint32(o, true), text: this.text(o + 4, LAYOUT.line - 4).replace(/\s+/g, ' ').replace(/ !/g, '!').trim() }; }
}

// The men of a match as the engine has them now, for a moment when nothing is noted yet: the notes begin with the next step of the match, and in a pause none comes. Read at the
// places match_record.c copies (its header has the addresses). entry: the match's entry; +0x57 the engine, +0x5f the game's record, whose shirt number of each man (a row of 0x49 bytes from
// +0x190, the staff member's id first, the number at +0x1c) is the one the game shows. null: no match is played there, or a quick simulation.
// { men: [{ number, keeper, name }] by id, of every man of the team sheet, tick: as MatchNotes.tick, null before the kick-off (all stand in the first part then); its ball only when no line waits to be told (Match_Events, engine +0x8f7a, its byte +5: 0x6d78b0) }
// Plain values: nothing of it holds the view, for the memory can grow (the old view throws then) or go while the match is paused. So no function either.
export function standing(v, entry) {
  const u32 = (p) => (p && p + 4 <= v.byteLength ? v.getUint32(p, true) : 0), u8 = (p) => (p < v.byteLength ? v.getUint8(p) : 0), e = u32(entry + 0x57), r = u32(entry + 0x5f);
  if (!entry || !e || !r || u8(e) || !u32(e + 0x4792)) return null;
  const player = (id) => e + 0x4796 + id * 0x1be, staff = (id) => u32(player(id) + 0x69), place = (id) => (u8(player(id) + 0x19) << 24) >> 24;
  const text = (p) => { let n = 0; while (p && n < LAYOUT.name && u8(p + n)) n++; return letters.decode(new Uint8Array(v.buffer, p, n).slice()); };
  const man = (id) => {
    const s = staff(id), row = r + 0x190 + Math.floor(id / 20) * 0x625 + id % 20 * 0x49;
    return s ? { number: u32(row) === u32(s) ? u8(row + 0x1c) : 0, keeper: place(id) === 0, name: text(u32(s + 12)) || text(u32(s + 8)) } : { number: 0, keeper: false, name: '' };
  };
  const cells = new Map(), keepers = new Set();
  for (let id = 0; id < 40; id++) {
    const x = u8(player(id) + 0x102), y = u8(player(id) + 0x103);
    if (place(id) < 0 || x > 8 || y > 11 || !staff(id)) continue;
    cells.set(id, [x, y]); if (place(id) === 0) keepers.add(id);
  }
  const ball = [u8(e + 0x8ea7), u8(e + 0x8ea8)], m = u32(e + 0x8f7a), told = m && !u8(m + 5) && ball[0] < 9 && ball[1] < 12, on = (u32(e + 0xf582) - e - 0x4796) / 0x1be;
  return { men: Array.from({ length: 40 }, (_, id) => man(id)), tick: new Set([...cells.values()].map(String)).size < 6 ? null : { firstEvent: 0, clock: v.getUint16(e + 0x8ed0, true), end: v.getUint16(e + 0x8ed4, true), stop: u8(e + 0x8eb2), holder: told && Number.isInteger(on) && cells.has(on) ? on : -1, ball: told ? ball : null, goals: [u8(e + 0xf5bd), u8(e + 0xf5f3)], cells, keepers } };
}
