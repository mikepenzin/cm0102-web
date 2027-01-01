// The engine's notes on the match of the match screen (src/recomp_rt/win/match_record.c), read out of its memory. Nothing is
// written but the switch: rt_web_match_record(1) notes from the next step on, (0) stops.
//
// LAYOUT: the numbers of match_record.c; test/matchnotes.test.js compares them with the C file.
export const LAYOUT = { version: 2, club: 52, player: 32, name: 30, tick: 56, event: 12, line: 240, ticks: 256, events: 512, lines: 32 };
const HEAD = 20, PLAYERS = HEAD + 2 * LAYOUT.club, TICKS = PLAYERS + 40 * LAYOUT.player, EVENTS = TICKS + LAYOUT.ticks * LAYOUT.tick, LINES = EVENTS + LAYOUT.events * LAYOUT.event;
export const SIZE = LINES + LAYOUT.lines * LAYOUT.line;
const letters = new TextDecoder('windows-1252');

export class MatchNotes {
  // memory(): the engine's WebAssembly.Memory; at: where the notes are.
  constructor(memory, at) { this.memory = memory; this.at = at; this.fresh(); }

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
