// The movement of the match view (matchview.js): smooth players and a ball from what the match engine keeps, a few ticks at a
// time. The engine knows each player's and the ball's part of the pitch (9 x 12 parts) once a tick, 11 ticks a minute, and who
// touches the ball. All of that is kept to: at each tick each player is in his part, at his touch he is at the ball. The way
// between is ours. What is drawn already never changes; what comes is only what the game has told (MatchPlay.event).
//
// Metres, x along the pitch (0..105, the home side attacks to 105), y across (0..68). Times are the picture's own seconds.
export const LENGTH = 105, WIDTH = 68;
const TRAIL = 0.4;                                    // seconds: how long the ball's way is seen after it has come
const CX = LENGTH / 12, CY = WIDTH / 9, DT = 0.2, ROOM = 2048, APART = 2.9, FAST = 8.2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), hyp = Math.hypot;
// He looks towards w (an angle): he turns there, no quicker than a man can.
const turned = (a, w, dt) => { const d = Math.atan2(Math.sin(w - a), Math.cos(w - a)); return a + clamp(d * (1 - Math.exp(-dt / 0.16)), -7 * dt, 7 * dt); };
// Where a man looks: where he runs to; standing, to the ball (ball: { x, y }), or with it at his feet to the goal he plays to. vx, vy: metres a second.
const facing = (id, x, y, vx, vy, ball) => {
  const dir = id < 20 ? 1 : -1, v = hyp(vx, vy), k = clamp((v - 0.8) / 2.5, 0, 1), bx = ball ? ball.x - x : dir, by = ball ? ball.y - y : 0, d = hyp(bx, by), still = ball && ball.who !== id && d > 0.5 ? [bx / d, by / d] : [dir, 0];
  return Math.atan2((v ? vy / v * k : 0) + still[1] * (1 - k), (v ? vx / v * k : 0) + still[0] * (1 - k));
};
const middle = (c) => [(c[1] + 0.5) * CX, (c[0] + 0.5) * CY];
const box = (c) => [c[1] * CX + 0.35, (c[1] + 1) * CX - 0.35, c[0] * CY + 0.35, (c[0] + 1) * CY - 0.35];
const spot = (x, y) => [x, x, y, y];

// What an event of the engine is (its id less 8000, the lines of the original's events file), as a letter:
// g, m a pass along the ground, c a chipped one, k a long ball or clearance, h a header, x, X a low and a high cross, s a shot, b a shot off
// a leg, T, C, F, K, P the taker of a throw-in, corner, free kick, goal kick, penalty, p he gets the ball, r he runs with it, t a tackle won,
// v a save, f a foul (who on other, the ball with the other), G a goal, R a red card, W, w, o, O past or over the goal (just, well), B the post or the bar, 1, 2, 3 out for a throw-in, corner, goal kick, 0, 4 a restart.
const KINDS = {
  r: '0 2 8-13 15 17-19 401-403 534 538-546 557 562-563 572-574 577-579 581-582 584 640 670', p: '3-4 6-7 16 29-33 168 462 467 510-511 527 548 558 583 651-652 667-668',
  t: '34-35 528 599', g: '39-44 46 50 225 282-309 366-372 522 524 526 590-591 636 676', h: '45 47 49 373-376 461 519 635 661', k: '48 338-365 500 535 549',
  x: '51 389-400', X: '377-388', c: '226-281', m: '310-337 592-594', 0: '52 495', 1: '54', 2: '53', 3: '55', 4: '56-58 430 432 674', T: '59-60', F: '61', K: '62', P: '63', C: '64',
  s: '66-67 70-126 565-566 585-588 596', b: '68-69 167 189-190 662 664', f: '169-180', w: '127 131 486', O: '128-130 132-133 485', W: '134', o: '135', B: '136-139 483-484', v: '162-166 463-466 482 513', G: '191', R: '181-184',
};
const KIND = new Map();
for (const [k, list] of Object.entries(KINDS)) for (const part of list.split(' ')) { const [a, b = a] = part.split('-').map(Number); for (let i = a; i <= b; i++) KIND.set(i, k); }
export const kindOf = (id) => KIND.get(id - 8000) ?? '-';

// The ball's speed by kind, metres a second, and how high it goes, as a part of the way.
const SPEED = { g: 17, m: 20, c: 16, h: 13, k: 19, x: 21, X: 17, s: 27, T: 13, C: 18, F: 19, K: 20, P: 25, l: 12, b: 16, v: 14, B: 16, 0: 14 };
const HIGH = { c: 0.16, h: 0.1, k: 0.16, X: 0.17, C: 0.17, K: 0.2, T: 0.12, F: 0.1, s: 0.03, v: 0.08, B: 0.1, b: 0.05 };

export class MatchPlay {
  // players: [{ id: side * 20 + place, keeper }]; a player who comes on is added by his first tick.
  constructor() {
    this.players = new Map();
    this.now = 0;                                       // what is drawn: nothing before it changes
    this.restart();
  }

  // A cut: the picture goes on from another moment. No path leads there.
  restart() {
    this.base = 0; this.end = 0; this.time = 0; this.now = 0; this.count = 0;
    this.touches = []; this.ticks = [];
    for (const P of this.players.values()) { P.pins = []; P.filled = -1; P.on = false; P.off = -1; P.a = undefined; P.loose = P.ox = P.oy = P.gx = P.gy = P.walk = 0; }
  }

  player(id) {
    let P = this.players.get(id);
    if (!P) { P = { id, X: new Float32Array(ROOM), Y: new Float32Array(ROOM), A: new Float32Array(ROOM), pins: [], filled: -1, on: false, role: null }; this.players.set(id, P); }
    return P;
  }

  // The first node that may still change: the curve drawn now runs through the two nodes after it (at).
  get free() { return Math.floor(this.now / DT) + 3; }

  random() { const v = Math.sin(++this.count * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }

  // The seconds of play that are known and not drawn yet.
  get ahead() { return this.time - this.now; }

  last(P) { return P.pins[P.pins.length - 1]; }

  // The first moment he can be in that box: from where he is drawn, or from his last pin.
  reach(P, b, speed) {
    const q = this.last(P);
    if (!q) return 0;
    let from = q.b, t = q.t;
    if (t < this.now + 0.6) { t = this.now + 0.6; const [x, y] = this.at(P, t); from = spot(x, y); }
    const dx = Math.max(0, from[0] - b[1], b[0] - from[1]), dy = Math.max(0, from[2] - b[3], b[2] - from[3]);
    return t + (hyp(dx, dy) + (dx || dy ? 1.6 : 0)) / speed;
  }

  // soft: the match waits for the picture (MatchPicture.steady), so nobody has to hurry. A tick needs only the men near the ball in their places; who has further to go is on his way then.
  soft = false;
  onWay(P, b, t) {
    const q = this.last(P);
    if (!q || this.reach(P, b, 7.4) <= t + 0.01) return null;
    let x = q.x, y = q.y, from = q.t;
    if (from < this.now + 0.6) { from = this.now + 0.6; [x, y] = this.at(P, from); }
    const dx = clamp(x, b[0], b[1]) - x, dy = clamp(y, b[2], b[3]) - y, d = hyp(dx, dy), k = d ? clamp(((t - from) * 7.4 - 1.6) / d, 0, 1) : 1;
    return spot(x + dx * k, y + dy * k);
  }
  // The way ahead is given up, all that is not under way yet: the match is somewhere else by now. What is drawn stays, and a ball that is kicked gets there.
  trim() {
    const T = this.touches, free = this.free;
    let i = T.length - 1;
    while (i > 0 && T[i].t > this.now) i--;
    const a = T[i];
    if (!a) return;
    if (T[i + 1] && !a.same && this.now >= a.t + a.w - 0.1) i++; else { a.same = false; a.w = a.f = 0; a.fly = ''; a.left = undefined; }
    T.length = i + 1; T[i].w = T[i].f = 0;
    for (const P of this.players.values()) {
      if (P.on && P.since > this.now) { P.on = false; P.off = -1; P.pins = []; P.filled = -1; continue; }
      if (!P.on && P.off > this.now && P.filled >= 0 && P.off < Infinity) { P.on = true; P.off = Infinity; }
      if (P.filled < 0) continue;
      P.filled = Math.min(P.filled, free); const k = P.filled - this.base; P.pins = P.pins.filter((q) => q.n < free);
      P.pins.push({ n: P.filled, t: P.filled * DT, b: spot(P.X[k], P.Y[k]), w: 0, x: P.X[k], y: P.Y[k] });
    }
    this.time = Math.max(this.now, T[i].t); this.lastTick = Math.min(this.lastTick, this.now); this.end = free; this.ticks = this.ticks.filter((x) => x.t <= this.now);
    if (!this.ticks.length) this.ticks.push({ t: this.now, K: this.now_ });
  }
  // Before a kick-off: the nearest man of the side that has it goes to the ball (in the net, or where it lay) and plays it to the middle.
  fetch(holder) {
    const a = this.tail();
    if (!a || a.who >= 0 || holder < 0) return;
    let by = null, least = Infinity;
    for (const P of this.players.values()) if (P.on && P.id !== holder && (P.id < 20) === (holder < 20) && P.filled >= 0) { const q = this.last(P), d = hyp(q.x - a.p[0], q.y - a.p[1]); if (d < least) { least = d; by = P; } }
    if (by) this.touch({ k: 'k', who: by.id, cell: a.cell, p: a.p, b: spot(clamp(a.p[0], 1, LENGTH - 1), clamp(a.p[1], 1, WIDTH - 1)) });
  }

  // P is in box b at time t. hard: a touch or a tick (it always holds); wish: where in the box.
  pin(P, t, b, w, wish) {
    const n = Math.max(Math.round(t / DT), this.free), old = P.pins.find((q) => q.n === n);
    if (old && old.w > w) return;
    const q = { n, t: n * DT, b, w, x: clamp(wish[0], b[0], b[1]), y: clamp(wish[1], b[2], b[3]) };
    if (old) Object.assign(old, q);
    else { let i = P.pins.length; while (i && P.pins[i - 1].n > n) i--; P.pins.splice(i, 0, q); }
    if (P.filled >= 0) this.hold(P, Math.min(n, this.free) - 1);
    const from = P.filled;
    if (from < 0) { for (let i = this.first(n); i <= n; i++) this.put(P, i, q.x, q.y); P.filled = n; } else if (n > from) {
      const x = P.X[from - this.base], y = P.Y[from - this.base];
      for (let i = from + 1; i <= n; i++) { const u = (i - from) / (n - from); this.put(P, i, x + (q.x - x) * u, y + (q.y - y) * u); }
      P.filled = n;
    }
    this.end = Math.max(this.end, n);
  }

  // He stays where his path ends, up to node n.
  hold(P, n) { while (P.filled < n) { const i = P.filled++ - this.base; this.put(P, P.filled, P.X[i], P.Y[i]); } }

  first(n) { return Math.max(this.base, Math.min(n, Math.floor(this.now / DT))); }
  put(P, n, x, y) { const i = n - this.base; if (i >= 0 && i < ROOM) { P.X[i] = x; P.Y[i] = y; } }

  // One tick: { stop, holder, ball: [x, y] or null, cells: Map(id -> [x, y]), keepers: Set(id) }, x 0..8, y 0..11.
  tick(K) {
    this.make();
    const cut = !this.ticks.length;
    let t = cut ? 1 : Math.max(this.lastTick + (this.soft ? 0.5 : 0.8), this.time, this.now + 0.4);
    const taker = {};
    if (K.stop && K.holder >= 0 && K.ball) {                                                 // a set piece: the taker at its spot
      const c = middle(K.ball), top = K.ball[0] < 4.5, left = K.ball[1] < 6;
      const s = K.stop === 8 ? [LENGTH / 2, WIDTH / 2] : K.stop === 2 ? [c[0], top ? 0.3 : WIDTH - 0.3] : K.stop === 3 ? [left ? 0.5 : LENGTH - 0.5, top ? 0.5 : WIDTH - 0.5]
        : K.stop === 4 ? [left ? 5 : LENGTH - 5, 34 + (this.random() - 0.5) * 5] : null;
      if (s) taker[K.holder] = s;
      if (!cut) t = Math.max(t, this.time + 0.6);
    }
    // The middle of each side, for where a man stands within it.
    const sum = [[0, 0, 0], [0, 0, 0]];
    for (const [id, c] of K.cells) if (!K.keepers.has(id)) { const m = middle(c), s = sum[id < 20 ? 0 : 1]; s[0] += m[0]; s[1] += m[1]; s[2]++; }
    const centre = sum.map((s) => [s[0] / (s[2] || 1), s[1] / (s[2] || 1)]);
    const where = K.ball && middle(K.ball), needs = (id, c) => !this.soft || K.stop === 8 || id === K.holder || (where && hyp(middle(c)[0] - where[0], middle(c)[1] - where[1]) < CLOSE);
    if (this.soft && K.stop === 8) this.fetch(K.holder);
    const most = this.soft ? Math.max(t, this.now + (K.stop === 8 ? 8 : 3)) : Infinity;
    for (const [id, c] of K.cells) if (!cut && needs(id, c)) { const P = this.players.get(id); if (P?.on) t = Math.max(t, Math.min(taker[id] ? Infinity : most, this.reach(P, taker[id] ? spot(...taker[id]) : box(c), 7.4))); }
    for (const [id, P] of this.players) if (P.on && !K.cells.has(id)) { P.on = false; P.off = t; }
    this.ball = K.ball ? middle(K.ball) : this.ball ?? [LENGTH / 2, WIDTH / 2];
    for (const [id, c] of K.cells) {
      const P = this.player(id), s = id < 20 ? 0 : 1, m = middle(c), b = taker[id] ? spot(...taker[id]) : (this.soft && !cut && P.on && this.onWay(P, box(c), t)) || box(c), keeper = K.keepers.has(id);
      const off = [m[0] - centre[s][0], m[1] - centre[s][1]];
      P.role = P.role ? [P.role[0] * 0.93 + off[0] * 0.07, P.role[1] * 0.93 + off[1] * 0.07] : off;
      if (!P.on) { P.on = true; P.since = cut ? -1 : t; P.filled = -1; P.pins = []; P.off = Infinity; }
      const q = this.last(P), here = q ? [clamp(q.x, b[0] + 1, b[1] - 1), clamp(q.y, b[2] + 1, b[3] - 1)] : m;
      const home = keeper ? [s ? LENGTH - 4.2 : 4.2, 34 + (this.ball[1] - 34) * 0.12] : [centre[s][0] + P.role[0], centre[s][1] + P.role[1]];
      // He moves no more than he must: from where he stands to the nearest place of his part, a little towards his place in the side.
      const k = keeper || !q ? 1 : 0.35, wide = b[1] - b[0] > 2;
      const wish = wide ? [here[0] + (clamp(home[0], b[0] + 1, b[1] - 1) - here[0]) * k, here[1] + (clamp(home[1], b[2] + 1, b[3] - 1) - here[1]) * k] : [b[0], b[2]];
      this.pin(P, t, b, taker[id] ? 3 : 1, wish);
    }
    this.lastTick = t; this.time = Math.max(this.time, t); this.now_ = K; this.taker = taker;
    this.ticks.push({ t, K }); if (this.ticks.length > 40) this.ticks.shift();
    const a = this.tail(), h = K.holder;
    if (h >= 0 && K.cells.has(h)) {
      if (!a || K.stop || a.who !== h || !K.ball || a.cell?.[0] !== K.ball[0] || a.cell?.[1] !== K.ball[1]) this.touch({ k: 'r', who: h, cell: K.ball, p: taker[h] ?? this.ball, b: taker[h] ? spot(...taker[h]) : box(K.cells.get(h)), set: taker[h], min: t, event: K.firstEvent - 1 });
    } else if (K.ball && !(this.soft && a) && (!a || a.cell?.[0] !== K.ball[0] || a.cell?.[1] !== K.ball[1])) {
      this.touch({ k: 'l', who: -1, cell: K.ball, p: [this.ball[0] + (this.random() - 0.5) * 4, this.ball[1] + (this.random() - 0.5) * 4], min: t, event: K.firstEvent - 1 });
    }
    this.settle(cut ? 40 : 10);
    if (cut) for (const P of this.players.values()) if (P.on) for (let i = 0; i < 3; i++) { P.X[i] = P.X[3]; P.Y[i] = P.Y[3]; }       // the first nodes: no man on another
    return t;
  }

  // The seconds the men need from here to that tick's places: many after a goal or a long stop. The picture is cut there.
  need(K) {
    let t = 0;
    for (const [id, c] of K.cells) { const P = this.players.get(id); if (P?.on) t = Math.max(t, this.reach(P, box(c), 7.4)); }
    return t - Math.max(this.time, this.now);
  }

  tail() { return this.touches[this.touches.length - 1]; }

  // A touch of the ball, or a place it gets to. The way from the touch before is worked out here: how long he keeps it and how long it flies.
  touch(o) {
    let a = this.tail();
    let t = Math.max(this.time, o.min ?? 0, a ? this.now + 0.05 : 0);
    // A loose ball does not go to a man by itself: he goes to it, where his part of the pitch is not far.
    if (this.soft && a && a.who < 0 && o.who >= 0 && !(o.set && hyp(a.p[0] - o.p[0], a.p[1] - o.p[1]) < 20)) {
      const x = clamp(a.p[0], 1, LENGTH - 1), y = clamp(a.p[1], 1, WIDTH - 1);
      if (hyp(Math.max(0, x - o.b[1], o.b[0] - x), Math.max(0, y - o.b[3], o.b[2] - y)) < 12 && !o.set) { o.p = a.p; o.b = spot(x, y); } else { this.fetch(o.who); a = this.tail(); }
    }
    if (a) {
      const same = a.who >= 0 && a.who === o.who, d = hyp(a.p[0] - o.p[0], a.p[1] - o.p[1]), fly = SPEED[a.k] ? a.k : 'l';
      const f = same ? (d < 1 ? 0.2 : d / 6.8) : Math.max(a.k === 's' ? 0.5 : 0.34, (d < 5 ? 5 : d) / SPEED[fly] + 0.08);
      const keep = Math.max(a.told ? 0.3 : 0.1, this.now + 0.05 - a.t);                       // the ball leaves no earlier than what is drawn
      t = Math.max(a.t + keep + f, o.who >= 0 && this.players.get(o.who)?.on ? this.reach(this.players.get(o.who), o.b, FAST) : 0, t);
      a.freed ??= this.now; a.f = f; a.same = same; a.fly = same ? '' : fly;
      let rest = 0;
      if (!same && (o.set || o.who < 0) && t - f - a.t > keep + 0.2) rest = t - f - a.t - keep;    // the ball is there first and waits
      a.w = t - f - a.t - rest;
      const P = a.who >= 0 ? this.players.get(a.who) : null;
      if (P?.on && a.b && a.w > 0.15 && a.t + a.w > this.now + 0.6) this.pin(P, a.t + a.w, a.b, 2, this.at(P, a.t + a.w));
    }
    Object.assign(o, { t, w: 0, f: 0, fly: '', same: false, n: ++this.made });
    this.touches.push(o);
    if (this.touches.length > 200) this.touches.splice(0, 100);
    if (o.who >= 0) { const P = this.player(o.who); if (P.on) { const c = o.b, q = this.last(P); this.pin(P, t, c, 3, c[1] - c[0] < 2 ? [c[0], c[2]] : [q.x, q.y]); } }
    this.time = t;
    return o;
  }
  made = 0; quick = 1;

  // An event the game has told, or that needs no telling (a newer tick is there): { id, who, other, ball: [x, y] or null, told }. Returns its touch.
  event(e) {
    const k = kindOf(e.id), z = this.tail(), told = Boolean(e.told);
    if (!z) return null;
    if (k === '-' || k === '0' || k === '4' || k === 'R') { if (told) z.told = true; return told ? z : null; }
    const cell = e.ball ?? z.cell, m = middle(cell), left = m[0] < LENGTH / 2, g = left ? 0 : LENGTH, out = left ? 1 : -1;
    if (k === 'r' && !told && z.who === e.who && z.cell?.[0] === cell[0] && z.cell?.[1] === cell[1]) return null;
    const up = this.random() < 0.5 ? -1 : 1, r = this.random(), base = { k, cell, told, id: e.id };
    const aim = { G: [g - out * 1.6, 34 + up * (1 + 2 * r)], W: [g - out * 2.5, 34 + up * 5], w: [g - out * 3.5, 34 + up * (9 + 4 * r)], o: [g - out * 3.5, 34 + up * 2], O: [g - out * 4.5, 34 + up * 6], B: [g, 34 + up * 3.6] }[k];
    if (aim) return this.touch({ ...base, who: -1, by: e.who, p: aim });
    if (k === '1') return this.touch({ ...base, who: -1, p: [clamp(m[0], 2, LENGTH - 2), cell[0] < 4.5 ? -0.8 : WIDTH + 0.8] });
    if (this.soft && '23'.includes(k) && 'wWoO'.includes(z.k)) { if (told) z.told = true; return z; }          // the shot went out there already
    if (k === '2' || k === '3') return this.touch({ ...base, who: -1, p: [g - out, 34 + up * (6 + 8 * r)] });
    const who = k === 'f' ? e.other : e.who;
    if (who < 0 || !this.players.get(who)?.on) return null;
    const at = k === 'P' ? [left ? 11 : LENGTH - 11, 34] : 'TCFK'.includes(k) ? this.taker[who] : null;
    const o = this.touch({ ...base, who, to: k === 'f' ? -1 : e.other, p: at ?? m, b: at ? spot(...at) : box(cell), set: at });
    this.settle(6);
    return o;
  }

  // The paths not drawn yet, a little calmer each time: least change of speed, no two men in one place, no one faster than he can run.
  settle(times) {
    const from = Math.max(this.base + 1, this.free), to = this.end, men = [...this.players.values()].filter((P) => P.on || P.off > this.now);
    if (to < from) return;
    for (const P of men) if (P.on) this.hold(P, to);
    const most = (this.soft ? RUN : FAST) * DT, B = this.base;
    for (let k = 0; k < times; k++) {
      for (const P of men) {
        const f = Math.max(from, Math.round((P.since ?? 0) / DT) + 1) - B, l = P.filled - B;
        for (const Z of [P.X, P.Y]) for (let i = f; i <= l; i++) {
          if (i === l) { Z[i] = Z[i] * 0.6 + Z[i - 1] * 0.4; continue; }
          const line = (Z[i - 1] + Z[i + 1]) / 2;                                          // the straight way, and the way without a jerk
          Z[i] = i > f && i < l - 1 ? line * 0.4 + (4 * (Z[i - 1] + Z[i + 1]) - Z[i - 2] - Z[i + 2]) / 6 * 0.6 : line;
        }
        for (const q of P.pins) { const i = q.n - B; if (i < f || i > l) continue; const pull = q.w > 1 ? 0 : 0.08; P.X[i] = clamp(P.X[i] + (q.x - P.X[i]) * pull, q.b[0], q.b[1]); P.Y[i] = clamp(P.Y[i] + (q.y - P.Y[i]) * pull, q.b[2], q.b[3]); }
      }
      this.part(men, from, to);
      for (const P of men) for (let pass = 0; pass < 2; pass++) this.slow(P, Math.max(from, Math.round((P.since ?? 0) / DT) + 1) - B, P.filled - B, most);
    }
    this.part(men, from, to);
  }

  slow(P, f, l, most) {
    for (let i = f; i <= l; i++) { const dx = P.X[i] - P.X[i - 1], dy = P.Y[i] - P.Y[i - 1], d = hyp(dx, dy); if (d > most) { const k = (d - most) / d; if (i > f) { P.X[i] -= dx * k / 2; P.Y[i] -= dy * k / 2; P.X[i - 1] += dx * k / 2; P.Y[i - 1] += dy * k / 2; } else { P.X[i] -= dx * k; P.Y[i] -= dy * k; } } }
  }

  part(men, from, to) {
    const B = this.base;
    for (let a = 0; a < men.length; a++) for (let b = a + 1; b < men.length; b++) {
      const P = men[a], Q = men[b], l = Math.min(to, P.filled, Q.filled) - B;
      for (let i = Math.max(from, Math.round(Math.max(P.since ?? 0, Q.since ?? 0) / DT)) - B; i <= l; i++) {
        let dx = P.X[i] - Q.X[i];
        if (dx > APART || dx < -APART) continue;
        let dy = P.Y[i] - Q.Y[i];
        if (dy > APART || dy < -APART) continue;
        let d = hyp(dx, dy);
        if (d >= APART) continue;
        if (d < 0.05) { dx = a & 1 ? 0.6 : -0.6; dy = 0.8; d = 1; }
        const f = (APART - Math.min(d, APART)) / 2 / d + (d === 1 ? 0.8 : 0);
        P.X[i] += dx * f; P.Y[i] += dy * f; Q.X[i] -= dx * f; Q.Y[i] -= dy * f;
      }
    }
  }

  // The picture goes on to time t (never back). The nodes long drawn are let go.
  go(t) {
    const dt = Math.max(0, t - this.now);
    this.now += dt;
    if (dt) this.turn(dt / Math.max(1, this.quick));                                        // quicker play turns no man quicker
    const n = Math.floor(this.now / DT);
    if (n - this.base > ROOM / 2) this.make();
  }

  make() {
    const keep = Math.floor(this.now / DT) - 20, by = keep - this.base;
    if (this.end - this.base < ROOM - 300 || by <= 0) return;
    for (const P of this.players.values()) { for (const Z of [P.X, P.Y]) Z.copyWithin(0, by); P.pins = P.pins.filter((q, i) => q.n >= keep || i === P.pins.length - 1); }
    this.base = keep;
  }

  // Where he is at time t: a smooth curve through the nodes.
  at(P, t) {
    const l = P.filled - this.base, u = clamp(t / DT - this.base, 0, Math.max(0, l - 0.001)), i = Math.floor(u), f = u - i, g = f * f, h = g * f;
    const one = (Z) => { const b = Z[i], c = i < l ? Z[i + 1] : b, a = i ? Z[i - 1] : b, d = i + 2 <= l ? Z[i + 2] : c; return (2 * h - 3 * g + 1) * b + (h - 2 * g + f) * (c - a) / 2 + (3 * g - 2 * h) * c + (h - g) * (d - b) / 2; };
    return [one(P.X), one(P.Y)];
  }

  // The way each man looks turns a little each moment (facing).
  turn(dt) {
    const ball = this.ballAt(this.now);
    for (const P of this.players.values()) {
      if (!P.on || P.filled < 0) continue;
      const [x, y] = this.at(P, this.now), [x2, y2] = this.at(P, this.now + 0.25), want = this.slides?.(P.id) ?? facing(P.id, x, y, (x2 - x) * 4, (y2 - y) * 4, ball);
      P.v = hyp(x2 - x, y2 - y) * 4;
      P.a = P.a === undefined ? want : turned(P.a, want, dt); P.fx = Math.cos(P.a); P.fy = Math.sin(P.a);
    }
  }

  // Nobody stands still, above all not while the play waits (at a line that is being read, or at a stop): a man whose way leads him nowhere now walks about his place, and never leaves the part of the
  // pitch the match has him in. At a free kick the taker steps back from the ball and runs up, and the nearest men of the other side go towards the line to their goal, as far
  // as their part lets them. The man on the ball moves little, the one it comes to not at all. Only for the eye: the paths stay. rate: how fast the play goes on.
  idle(dt, rate) {
    const waits = rate < 0.3;
    let i = this.touches.length - 1;
    while (i > 0 && this.touches[i].t > this.now) i--;
    const a = this.touches[i], to = this.touches[i + 1]?.who, K = this.now_, here = a && a.who >= 0 && (to === undefined || this.now <= a.t + a.w + 0.01), lies = waits && here, free = lies && (K?.stop === 6 || K?.stop === 7) && K.holder === a.who;
    const back = lies && (a.set || free) && a.who >= 0 ? a.who < 20 ? -1 : 1 : 0, wall = free ? this.wall(a) : null;
    for (const P of this.players.values()) {
      if (!P.on || P.filled < 0) continue;
      const [x, y] = this.at(P, this.now), has = here && P.id === a.who, next = P.id === to, still = next || (P.v ?? 0) * rate > 0.7;
      P.loose = (P.loose ?? 0) + ((still ? 0 : 1) - (P.loose ?? 0)) * (1 - Math.exp(-dt / (still ? next || has ? 0.22 : 0.5 : 0.6)));
      if (P.loose < 0.02) { P.ox = P.oy = P.walk = 0; continue; }
      P.walk = (P.walk ?? 0) + dt;
      const s = P.id * 2.4, far = has ? 0.5 : 2.1, one = 0.5 + P.id % 7 * 0.03, two = 0.42 + P.id % 5 * 0.04;
      let dx = far * Math.sin(P.walk * one) * Math.cos(s) + far * 0.5 * Math.sin(P.walk * two * 1.7) * Math.sin(s), dy = far * Math.sin(P.walk * two) * Math.sin(s + 0.8) + far * 0.5 * Math.sin(P.walk * one * 1.6) * Math.cos(s);
      if (has && back) { const k = 1 - Math.exp(-P.walk / 0.7); dx = back * 2.6 * k; dy = (P.id % 2 ? 1 : -1) * 1.1 * k; } else {
        const at = wall?.get(P.id), c = K?.cells.get(P.id);
        if (at) { const k = 1 - Math.exp(-P.walk / 1.1); dx = (at[0] - x) * k + dx * 0.1; dy = (at[1] - y) * k + dy * 0.1; }
        if (c) { const b = box(c); if (x >= b[0] - 1 && x <= b[1] + 1 && y >= b[2] - 1 && y <= b[3] + 1) { dx = clamp(x + dx, Math.min(x, b[0]), Math.max(x, b[1])) - x; dy = clamp(y + dy, Math.min(y, b[2]), Math.max(y, b[3])) - y; } }
      }
      const k = 1 - Math.exp(-dt / 0.25); P.gx = (P.gx ?? 0) + (dx - (P.gx ?? 0)) * k; P.gy = (P.gy ?? 0) + (dy - (P.gy ?? 0)) * k;
      P.ox = P.gx * P.loose; P.oy = P.gy * P.loose;
    }
  }
  // The places of a wall against a free kick within 32 metres of the goal, for the nearest four of the other side: 9.15 m from the ball, towards the goal.
  wall(a) {
    const home = a.who < 20, g = home ? LENGTH : 0, [x, y] = a.p, d = hyp(g - x, 34 - y);
    if (d > 32 || d < 11) return null;
    const ux = (g - x) / d, uy = (34 - y) / d, all = [];
    for (const P of this.players.values()) if (P.on && P.filled >= 0 && (P.id < 20) !== home && !this.now_.keepers.has(P.id)) { const [px, py] = this.at(P, this.now); all.push([hyp(px - x - ux * 9.15, py - y - uy * 9.15), P.id]); }
    return new Map(all.sort((p, q) => p[0] - q[0]).slice(0, 4).map(([, id], i) => [id, [x + ux * 9.15 - uy * (i - 1.5) * 1.9, y + uy * 9.15 + ux * (i - 1.5) * 1.9]]));
  }
  shift(P) { const [x, y] = this.at(P, this.now); return [x + (P.ox ?? 0), y + (P.oy ?? 0)]; }

  // Where the ball lies at his feet: ahead of him, so that it does not cover his number.
  foot(o, t) {
    const P = o.who >= 0 ? this.players.get(o.who) : null;
    if (!P || P.filled < 0 || (o.set && o.freed === undefined)) return o.p;                  // a set piece: it lies at its spot till it is played
    const [x0, y0] = this.at(P, t), x = x0 + (P.ox ?? 0), y = y0 + (P.oy ?? 0), d = Math.max(0.5, hyp(P.fx ?? 1, P.fy ?? 0)), f = [x + (P.fx ?? 1) / d * 2, y + (P.fy ?? 0) / d * 2], k = o.set ? clamp((t - Math.max(o.t + o.w, o.freed)) / 0.4, 0, 1) : clamp((t - o.t) / 0.25, 0, 1);
    const p = o.set ? o.p : f;
    return [p[0] + (f[0] - p[0]) * k, p[1] + (f[1] - p[1]) * k];
  }

  // The ball at time t: { x, y, z, who (-1 on its way), touch }.
  ballAt(t) {
    const T = this.touches;
    let i = T.length - 1;
    while (i > 0 && T[i].t > t) i--;
    const a = T[i], b = T[i + 1];
    if (!a) return null;
    if (!b || t <= a.t + a.w || a.same) { const [x, y] = b?.set && a.same ? b.p : this.foot(a, t); return { x, y, z: 0, who: a.who, touch: a }; }
    const from = a.t + a.w, u = clamp((t - from) / a.f, 0, 1), s = a.left ??= this.foot(a, from), e = b.set ? b.p : this.foot({ ...b, t: b.t - 1 }, b.t), d = hyp(e[0] - s[0], e[1] - s[1]);
    const along = 'gmsxlP'.includes(a.fly) ? u * (1.25 - 0.25 * u) : u, bend = 'XC'.includes(a.fly) ? Math.sin(u * Math.PI) * 0.08 : 0;
    const z = 4 * (HIGH[a.fly] ?? 0) * d * u * (1 - u) + ('oO'.includes(b.k) ? u * 3.4 : b.k === 'B' ? u * 1.5 : 0);
    return { x: s[0] + (e[0] - s[0]) * along - (e[1] - s[1]) * bend, y: s[1] + (e[1] - s[1]) * along + (e[0] - s[0]) * bend, z, who: -1, touch: a };
  }

  // The ball's way, along the ground, from the kick on: { past: the points from the kick to the ball, next: from the ball to where it goes, high, left (1, and after it
  // has come, down to 0) }. null: it is at a man's feet. next only when that touch is told (before event `told`), and of a shot never: it would tell how the shot ends.
  way(told) {
    const T = this.touches, t = this.now;
    let i = T.length - 1;
    while (i > 0 && T[i].t > t) i--;
    let a = T[i], b = T[i + 1], u = 1;
    if (!a) return null;
    if (b && t > a.t + a.w && !a.same) u = clamp((t - a.t - a.w) / a.f, 0, 1); else { b = a; a = T[i - 1]; if (!a || a.same || t - b.t > TRAIL) return null; }
    const s = a.left, e = u < 1 ? b.set ? b.p : this.foot({ ...b, t: b.t - 1 }, b.t) : a.to_ ?? b.p;
    if (!s || hyp(e[0] - s[0], e[1] - s[1]) < 4) return null;
    if (u < 1) a.to_ = e;
    const bent = 'XC'.includes(a.fly), at = (q) => { const k = bent ? Math.sin(q * Math.PI) * 0.08 : 0; return [s[0] + (e[0] - s[0]) * q - (e[1] - s[1]) * k, s[1] + (e[1] - s[1]) * q + (e[0] - s[0]) * k]; };
    const q = 'gmsxlP'.includes(a.fly) ? u * (1.25 - 0.25 * u) : u, line = (from, to) => { const n = bent ? 8 : 1; return Array.from({ length: n + 1 }, (_, k) => at(from + (to - from) * k / n)); };
    return { past: line(0, q), next: u < 1 && !'sP'.includes(a.k) && b.event < told ? line(q, 1) : null, high: 'cXhCkKFT'.includes(a.fly), left: u < 1 ? 1 : 1 - (t - b.t) / TRAIL };
  }
}

// Which moments are drawn, and how fast. The match runs on its own: many ticks pass in a second while it has nothing to say, and it
// waits at each line. It works out a whole attack before it tells the first line of it, and takes no further tick before the last one
// is told. So the picture knows what comes: the men already run to the next place, but the ball does not get there before its
// line is on the match screen (the gate). Then it is there within about a second, or the picture cuts to it.
//
// notes: { match, ticks, events, lines, tick(i), event(i), line(i) } as matchnotes.js reads them; i counts from the start of the match.
const FASTEST = 2.6, SOON = 0.6, LATE = 2.5, BEFORE = 0.9, BETWEEN = 1.6, KEPT = 240, NEAR = 5, FADE = 0.16;
const CLOSE = 12, BRIDGE = 5, RUN = 7.7, MAN = 8.9, BALL = 30, STEADY = 1.05;              // a match that waits for the picture: metres from the ball within which the men have to be there; seconds a way to the next line may take; how quick at most
const HALF = 495, TUNNEL = [LENGTH / 2, WIDTH], JOG = 6.5;    // the clock at which a first half ends, 45 minutes of eleven steps; where the men go at half time; metres a second
// The line is the one that tells a goal: the first of its event, which can have two or three.
export const scores = (n, i) => { const { event } = n.line(i); return event > 0 && kindOf(n.event(event - 1).id) === 'G' && !(i > 0 && n.line(i - 1).event === event); };
const QUICK = 0.6;                                         // the same where the match waits for a goal alone
const READ = 1.5;                                          // seconds that a goal's line stays at least where the match waits
const TELLS = 'GoOwWB';                                    // how a shot ended: the ball's way there is stopped too
// The main moments (brief): what starts one, what belongs to one; seconds of build-up, of after; how long one may be told before it is too old, but a goal or a red card never is.
const STARTS = 'sPBGR', PARTS = 'sPBGRvbwWoO', BUILD = 1.4, LEAST = 0.7, AFTER = 0.8, OLD = 1.6, DIM = 0.22;

// The notes as they came, copied once: the engine's place for them holds 256 ticks and 512 events, and at the fastest speed it writes over a goal that still waits to be drawn.
// Only what came and went while the page did not look is missing: first is the oldest tick that is here with all after it.
class Copy {
  constructor(notes) { this.from = notes; this.clear(); }
  clear() { this.match = this.from.match; this.T = []; this.E = []; this.first = this.ticks = this.events = this.firstEvent = 0; }
  read() {
    const n = this.from;
    if (n.match !== this.match || n.ticks < this.ticks) this.clear();
    if (n.ticks - this.ticks > KEPT) this.ticks = this.first = n.ticks - KEPT;
    if (n.events - this.events > 500) this.events = this.firstEvent = n.events - 500;
    for (; this.ticks < n.ticks; this.ticks++) this.T[this.ticks] = n.tick(this.ticks);
    for (; this.events < n.events; this.events++) this.E[this.events] = n.event(this.events);
  }
  get lines() { return this.from.lines; }
  get waits() { return this.from.waits; }
  get over() { return this.from.over; }
  tick(i) { return this.T[i]; }
  event(i) { return this.E[i]; }
  line(i) { return this.from.line(i); }
}

export class MatchPicture {
  constructor(notes) { this.notes = new Copy(notes); this.notes.read(); this.play = new MatchPlay(); this.match = 0; this.wall = 0; this.reset(); }

  reset() {
    const n = this.notes;
    this.match = n.match; this.next = Math.max(0, n.ticks - 1); this.nextEvent = n.ticks ? n.tick(this.next).firstEvent : 0;
    this.told = this.nextEvent; this.seen = n.lines; this.empty = 0;
    this.lines = [];                                       // told, and the picture is not there yet: { event, at, goal }
    this.marks = [];                                       // the events on the way ahead: { event, t, gate }
    this.rate = 1; this.leaving = 0; this.shade = 0; this.cuts = 0; this.glides = 0; this.from = null; this.lastCut = -9; this.cutAt = 0; this.to = null;
    this.due = []; this.said = n.lines; this.sayAt = -9; this.kept = null; this.reads = 0;
    this.goals = 0; this.waits = []; this.delays = []; this.skipped = 0; this.play.restart();
    this.moments = []; this.moment = null; this.scanned = n.events; this.dim = 0; this.men = new Map(); this.rest = new MatchPlay(); this.restAt = -9; this.calm = null; this.drawn = 0;
    if (this.standing) this.stand(this.standing);
  }

  // brief: the match runs too fast to be played out whole. Then only its main moments are, each from its build-up to its end, and between them the
  // men walk to where the match has them, the pitch darker, and the ball goes along to where it is by then: nothing is being played there.
  get brief() { return this.short ?? false; }
  set brief(on) {
    if (on === this.brief) return;
    // A goal that is told and not drawn yet goes over to the other way of drawing.
    const n = this.notes, goal = this.lines.find((l) => l.goal), left = this.lines.filter((l) => l.goal);
    this.skipped += this.lines.length - left.length; this.lines = left;
    if (on) { const b = n.ticks ? this.ball : null; this.calm = b && { x: b.x, y: b.y, z: 0, who: -1 }; this.men = new Map(this.places().map((m) => [m.id, m])); this.moments = []; this.moment = null; this.scanned = goal ? Math.max(0, goal.event - 3) : Math.min(this.told, n.events); this.leaving = 0; this.shade = 0; this.restAt = -9; }
    else if (n.ticks) { this.moment = null; this.dim = 0; this.leaving = FADE; this.calm = this.ball; this.to = { short: true, tick: Math.max(0, goal ? Math.max(n.first, n.event(goal.event).tick - 1) : n.ticks - 2) }; }
    this.short = on;
  }

  // Half time: all leave the pitch at a run for the tunnel, at the halfway line by the near touchline, when what was told is played, and the pitch stays empty. gone: at once (the player comes to
  // it in the middle of half time). The second half brings them back from there; the picture does not wait for them.
  leave(gone = false) { this.out ??= { since: this.wall }; if (gone) this.out.gone = true; }
  out = null;                                              // { since, at: when they began to run, men and ball: from where, gone }
  come = null;                                             // the way back: { at, takes, men: those who had not left yet }
  hasty = false;                                           // the match goes on before its moves are played (Fast and quicker, online): they come back sooner
  // One picture of half time; false: what was told is still being played.
  rests() {
    const o = this.out;
    if (o.gone) return true;
    if (o.at === undefined) {
      const due = this.notes.ticks && (this.due.length || this.lines.length || this.leaving || this.left || this.moment || this.owes || this.marks.some((m) => m.event < this.told));
      if (this.calmly) o.gone = true;
      if (o.gone || (due && this.wall - o.since < (this.patient ? 14 : 6))) return Boolean(o.gone);
      const b = this.ball, men = this.places(), by = b && men.length ? men.reduce((a, m) => (hyp(m.x - b.x, m.y - b.y) < hyp(a.x - b.x, a.y - b.y) ? m : a)) : null;
      Object.assign(o, { men, ball: by && { id: by.id, x: b.x - by.x, y: b.y - by.y }, at: this.wall });
    }
    this.shade = 0; this.dim = 0;
    if (!this.runners().length) o.gone = true;
    return true;
  }
  runners() {
    const t = this.wall - this.out.at, all = [];
    for (const m of this.out.men) {
      // Not all at once, and with a start as a man has it.
      const s = Math.max(0, t - (m.id * 7 % 20) / 16), way = JOG * (s < 1 ? s * s / 2 : s - 0.5), dx = TUNNEL[0] - m.x, dy = TUNNEL[1] - m.y, d = hyp(dx, dy);
      if (way >= d - 1) continue;
      const u = d > 1 ? way / d : 0, to = Math.atan2(dy, dx), turn = Math.atan2(Math.sin(to - m.a), Math.cos(to - m.a));
      all.push({ id: m.id, x: m.x + dx * u, y: m.y + dy * u, a: m.a + turn * Math.min(1, s * 2) });
    }
    return all;
  }
  // The first tick of the second half is here.
  restart() {
    const n = this.notes, o = this.out;
    let i = n.ticks - 1;
    while (i > n.first && n.tick(i - 1)?.end > HALF) i--;
    // Looked at again only now, three minutes into it or more: they are out there already.
    const late = n.tick(n.ticks - 1).clock - n.tick(i).clock > 33; if (late) i = n.ticks - 1;
    this.come = late ? null : { at: this.wall, takes: this.calmly ? 0 : this.hasty ? 1 : 1.8, men: new Map((o.gone ? [] : o.at === undefined ? this.places() : this.runners()).map((m) => [m.id, m])) };
    this.out = null; this.from = null; this.leaving = this.shade = this.dim = 0; this.to = null;
    this.told = Math.max(this.told, n.tick(i).firstEvent);
    if (!this.brief) { this.start(i); return; }
    const all = new Map(); this.rest.restart(); this.rest.tick(n.tick(i)); this.restAt = this.wall; this.moment = null; this.moments = this.moments.filter((m) => m.from >= n.tick(i).firstEvent);
    for (const p of this.rest.players.values()) if (p.on) { const [x, y] = this.rest.at(p, 1); all.set(p.id, { id: p.id, x, y, a: p.id < 20 ? 0 : Math.PI }); }
    this.men = all; const b = this.rest.ballAt(1); this.calm = b && { x: b.x, y: b.y, z: 0, who: -1 };
  }
  // The way from the tunnel: whoever is to be near the ball goes first.
  entering(all) {
    const c = this.come, t = c ? (this.wall - c.at) / c.takes : 1, b = this.ballThere;
    if (!(t < 1)) { this.come = null; return all; }
    const now = [];
    for (const m of all) {
      const q = c.men.get(m.id) ?? { x: TUNNEL[0] + (m.id % 5) - 2, y: TUNNEL[1] }, late = b ? 0.3 * Math.min(1, hyp(m.x - b.x, m.y - b.y) / 50) : 0, u = clamp((t - late) / (1 - late), 0, 1), k = 1 - u * u * (3 - 2 * u);
      now.push({ ...m, x: m.x + (q.x - m.x) * k, y: m.y + (q.y - m.y) * k, a: k > 0.1 ? Math.atan2(m.y - q.y, m.x - q.x) : m.a });
    }
    return now;
  }

  // From the main moments to a speed that plays everything: until it is dark they stay where they were drawn.
  get fades() { return Boolean(!this.short && this.leaving && this.to?.short && this.men.size && this.calm); }

  // Where each man is drawn now, and the ball (null: not drawn).
  places() { return this.out?.gone ? [] : this.out?.at !== undefined ? this.runners() : this.entering(this.standers()); }
  standers() {
    if (!this.notes.ticks) return this.standing ? [...this.rest.players.values()].filter((p) => p.on).map((p) => { const [x, y] = this.rest.at(p, 0); return { id: p.id, x, y, a: facing(p.id, x, y, 0, 0, this.ball) }; }) : [];
    if (this.brief || this.fades || (this.patient && this.men.size)) return [...this.men.values()];
    const P = this.play, now = P.now, all = [];
    for (const p of P.players.values()) { if (now < (p.since ?? 0) || (!p.on && now >= p.off) || p.filled < 0) continue; const [x, y] = P.shift(p); all.push({ id: p.id, x, y, a: p.a ?? (p.id < 20 ? 0 : Math.PI) }); }
    return this.glided(all);
  }
  get ball() {
    if (this.out?.gone) return null;
    if (this.out?.at !== undefined) { const o = this.out.ball, m = o && this.runners().find((p) => p.id === o.id); return m ? { x: m.x + clamp(o.x, -1.5, 1.5), y: m.y + clamp(o.y, -1.5, 1.5), z: 0, who: -1 } : null; }
    const b = this.ballThere, k = b && !this.brief ? this.left : 0, q = k ? this.from.ball : null;
    return q ? { ...b, x: b.x + (q.x - b.x) * k, y: b.y + (q.y - b.y) * k, z: b.z + (q.z - b.z) * k } : b;
  }
  get ballThere() { return !this.notes.ticks ? this.standing?.ball ? this.rest.ballAt(0) : null : (this.brief && !this.moment?.on) || this.fades || (this.patient && this.calm) ? this.calm : this.play.ballAt(this.play.now); }
  // The ball's way (MatchPlay.way), while it is played.
  get way() { return this.notes.ticks && !this.out && this.playing && !this.left ? this.play.way(this.told) : null; }
  // No tick is noted yet (the view was switched on, or the page opened, in a pause): the men stand where the engine has them, K as a tick of the notes.
  stand(K) { this.standing = K; this.rest.restart(); this.rest.tick(K); }
  standing = null;
  // A goal is told and not played out yet.
  get owes() { return this.brief ? this.moments.some((m) => m.sure && m.at && !m.done) : this.lines.some((l) => l.goal) || this.due.some((l) => l.goal); }
  // A goal (its event) that is told and not in the net yet; when it is there, or was told where nobody saw the pitch, the score has it (matchstats.js). Twenty seconds at most, so that the score is never held for good.
  flies(event) { return this.due.some((l) => l.event <= event) || this.lines.some((l) => l.goal && l.event <= event && this.wall - l.at < 20); }
  get playing() { return !this.brief || Boolean(this.moment?.on); }

  // The match went on: what of it may be drawn now.
  read() {
    const n = this.notes, stood = !n.ticks && this.standing ? { men: new Map(this.places().map((m) => [m.id, m])), ball: this.ball, at: this.wall, takes: 1.6 } : null; n.read();
    if (n.match !== this.match || n.ticks < this.next) this.reset();
    // The match goes on after a pause the men only stood in: it can be somewhere else at once (a corner), and they go there from where they stood.
    if (stood && n.ticks) { if (this.brief || this.patient) { this.men = stood.men; this.calm ??= stood.ball && { ...stood.ball, z: 0, who: -1 }; } else this.from = stood; }
    for (this.seen = Math.max(this.seen, n.lines - 30); this.seen < n.lines; this.seen++) {
      const l = n.line(this.seen);
      if (this.patient && l.event > n.firstEvent) { this.due.push({ event: l.event - 1, at: this.wall, line: this.seen, goal: scores(n, this.seen) }); continue; }
      if (!this.due.length && !this.kept && !this.reads) this.said = this.seen + 1;
      if (!l.event) continue;
      this.told = Math.max(this.told, l.event);
      if (this.brief && !this.moments.some((m) => l.event > m.from && l.event <= m.end + 1)) { this.scan(); if (!this.moments.some((m) => l.event > m.from && l.event <= m.end + 1)) { this.skipped++; continue; } }
      // An event can have several lines: when the picture is past it, the later ones wait for nothing.
      if (!this.brief && l.event - 1 < this.nextEvent && !this.mark(l.event - 1)) continue;
      if (l.event <= n.firstEvent) continue;
      const goal = scores(n, this.seen); this.lines.push({ event: l.event - 1, at: this.wall, goal });
      if (goal && this.holds && !this.patient && !this.kept) { this.kept = { line: this.seen, event: l.event - 1, at: this.wall }; this.said = this.seen; }
    }
    // No line waits (for three pictures: the last one is on the bar then): what has no line is over too, but for the newest events, those that can still get one (MatchNotes.over): an
    // important event brings lines for those before it. A further tick says nothing, the game works out an attack over several pictures of the page before it tells its first line.
    this.empty = n.waits ? 0 : this.empty + 1;
    if (this.empty > 2 && !this.due.length) this.told = Math.max(this.told, n.over);
  }

  // The match waits for the picture (Commentary Speed at Medium and slower, matchview.js): nothing is cut and nobody hurries. A line that comes is kept back (due) until the ball is where its move
  // begins; the way there is what the match did meanwhile, its ticks as the notes have them, some left out when they are many. Then the page shows the line (said) and the move is played.
  // The same for a goal alone, where the match does not wait for every move (holds: it can wait, so not online): its line (kept: { line, event, at }) comes with the ball in the net, and the match
  // waits until then, six seconds at most. Otherwise the bar would fall behind: at Very Fast there is a line every 0.2 s.
  // The game's own pause at a goal's line is not longer for that: its next line can be there before the ball is, and is the one that waits. The goal's comes first all the same (reads: until when it stays).
  holds = false; kept = null; reads = 0;
  keeps() {
    const k = this.kept;
    if (this.reads && (this.wall >= this.reads || !this.holds || this.patient)) { this.reads = 0; this.said = this.due.length ? this.said : this.seen; }
    if (!k || (this.holds && !this.patient && this.wall - k.at < 6 && this.lines.some((l) => l.event === k.event))) return;
    this.kept = null; this.sayAt = this.wall; this.least = this.holds && !this.patient ? QUICK : 0;
    this.reads = this.least && this.wall + QUICK; this.said = this.reads ? k.line + 1 : this.seen;
  }
  get patient() { return this.calmer ?? false; }
  set patient(on) {
    if (on === this.patient) return;
    // Whoever is drawn goes on from where he is: to a match that waits, by running; from it, by a short glide, or as the main moments have it (brief).
    const ticks = this.notes.ticks, short = on && this.leaving && this.to?.short, men = !ticks ? new Map() : short ? this.men : new Map(this.places().map((m) => [m.id, m])), ball = !ticks ? null : short ? this.calm : this.ball;
    this.calmer = on; this.play.soft = on;
    if (on) { this.men = men; this.calm = ball; this.from = null; this.leaving = this.shade = 0; if (short) this.start(this.to.tick); }
    else if (!this.brief) { this.men = new Map(); this.calm = null; this.from = ticks && men.size ? { men, ball, at: this.wall, takes: 0.7 } : null; }
    if (!on) while (this.due.length) this.say();
  }
  due = []; said = 0; sayAt = -9; least = 0.3;              // lines kept back: { event, at, line, goal }; how many lines the page may show; when the last came; how long it stays at least (a goal's: READ)
  // The next line kept back is told now.
  say() {
    const l = this.due.shift(), n = this.notes; l.kept = this.wall - l.at;
    this.said = l.line + 1; this.sayAt = this.wall; this.least = l.goal ? READ : 0.3; this.told = Math.max(this.told, l.event + 1);
    if (!this.due.length) this.said = this.seen;
    if (l.event >= this.nextEvent || this.mark(l.event)) this.lines.push({ event: l.event, at: this.wall, goal: l.goal });
  }
  steady(dt) {
    const P = this.play, n = this.notes;
    const old = this.lines.filter((l) => this.wall - l.at > 4); if (old.length) { this.skipped += old.length; this.lines = this.lines.filter((l) => !old.includes(l)); }
    if (this.next < n.first) { this.start(n.ticks - 1); this.cuts++; }
    const read = this.wall - this.sayAt >= this.least;          // the line on the bar is read first, a goal's for longer: after a long pause several are there at once
    while (this.wall - this.sayAt >= this.least && this.due.length && this.due[0].event < this.nextEvent && !this.mark(this.due[0].event)) this.say();
    if (this.due.length) this.told = Math.max(this.told, this.due[0].event);           // what came before it is over, line or not
    this.ways(this.due[0]);
    // A goal's line comes with the ball in the net (the owner, 2 January 2027): the shot flies there without a stop, and the line before stays on the bar.
    const stop = this.marks.find((m) => m.event >= this.told), net = Boolean(stop && this.due[0]?.goal && this.due[0].event === stop.event), gate = net ? stop.t : stop ? stop.gate : P.time;
    this.rate += (clamp((gate - P.now) / 0.3 + (net ? 1 : 0), 0.06, STEADY) - this.rate) * Math.min(1, dt * 8);
    P.quick = 1;
    P.go(Math.max(P.now, Math.min(P.now + dt * this.rate, stop ? gate : Infinity)));
    P.idle(dt, this.rate);
    if (P.end * 0.2 > P.now) P.settle(3);
    this.pass(true);
    this.follow(dt);
    const d = this.due[0], m = d && this.mark(d.event);
    if (d && read && ((m && stop === m && (net ? m.t - P.now < 0.03 && this.home(m.t) : m.gate - P.now < 0.12)) || this.wall - d.at > 12)) { this.say(); if (net) this.pass(true); }
  }
  // The ball that is drawn (follow) is where the way has it at time t.
  home(t) { const b = this.play.ballAt(t), q = this.calm; return !b || !q || hyp(b.x - q.x, b.y - q.y) < 1; }
  // What is drawn follows the way no quicker than a man runs and a ball flies, whatever the curve does between two nodes.
  follow(dt) {
    const P = this.play, was = this.men, b = P.ballAt(P.now), q = this.calm, now = new Map();
    for (const p of P.players.values()) {
      if (P.now < (p.since ?? 0) || (!p.on && P.now >= p.off) || p.filled < 0) continue;
      const [x, y] = P.shift(p), m = was.get(p.id) ?? { x, y }, d = hyp(x - m.x, y - m.y), k = d > MAN * dt ? MAN * dt / d : 1;
      now.set(p.id, { id: p.id, x: m.x + (x - m.x) * k, y: m.y + (y - m.y) * k, a: p.a ?? (p.id < 20 ? 0 : Math.PI) });
    }
    this.men = now;
    const d = b && q ? hyp(b.x - q.x, b.y - q.y) : 0, k = d > BALL * dt ? BALL * dt / d : 1;
    this.calm = b && { ...b, x: q ? q.x + (b.x - q.x) * k : b.x, y: q ? q.y + (b.y - q.y) * k : b.y };
  }
  // The way ahead: to the line that is due, or after the match while it says nothing.
  ways(due) {
    const n = this.notes, P = this.play;
    if (due && !due.planned && !this.lines.length) {
      due.planned = true; const at = n.event(due.event).tick;
      // The plan leads to where the match was before: given up, when the line is further on than that.
      if (!this.mark(due.event) && due.event >= this.nextEvent && P.ahead > 0.8) {
        P.trim(); const gone = this.marks.find((m) => m.t > P.time); this.marks = this.marks.filter((m) => m.t <= P.time);
        if (gone) this.nextEvent = Math.min(this.nextEvent, gone.event);
        let back = Math.max(n.first, at - 1); for (let i = this.next - 1; i > back; i--) if (n.tick(i).stop === 8) back = i;
        this.next = Math.min(this.next, back);
      }
    }
    for (let turns = 0; turns < 40; turns++) {
      const there = due && this.nextEvent > due.event, e = this.nextEvent < n.events ? n.event(this.nextEvent) : null;
      if (there ? P.ahead > 2.5 : !due && P.ahead > 2.5) break;
      if (!there) {
        // Too much to play all of it: on to a later tick. Never over a kick-off, nor over an event that can still get a line.
        const to = due ? n.event(due.event).tick - 1 : n.ticks - 1, far = to - this.next, can = due ? Math.max(0, Math.floor((BRIDGE - (this.wall - due.at) - P.ahead - 2.5) / 2)) : 5;
        let by = far > (due ? 1 : 8) ? Math.ceil(far / (can + 1)) : 0;
        for (let i = this.next; i < this.next + by; i++) if (n.tick(i).stop === 8 || (!due && n.tick(i + 1).firstEvent > this.told)) by = i - this.next;
        // Of the later half of them the one that is the shortest way from here, and no set piece: its taker would have to run to the ball only for the picture.
        if (by > 1) {
          const at = this.play.tail()?.p ?? [LENGTH / 2, WIDTH / 2]; let best = by, least = Infinity;
          for (let i = by; i > by / 2; i--) { const K = n.tick(this.next + i), c = K.ball && middle(K.ball), d = (c ? hyp(c[0] - at[0], c[1] - at[1]) : 30) + (K.stop ? 60 : 0) + (K.holder < 0 ? 15 : 0); if (d < least) { least = d; best = i; } }
          if (!due) by = best;
        }
        if (by > 0) { this.next += by; this.nextEvent = Math.max(this.nextEvent, n.tick(this.next).firstEvent); this.left_ = (this.left_ ?? 0) + by; P.tick(n.tick(this.next)); this.next++; continue; }
      }
      // What had no line is left out when there is a way to go already.
      if (due && !there && e && e.tick <= this.next && this.nextEvent < due.event && due.planned && P.time - P.now > 1) { this.nextEvent = Math.min(due.event, this.next < n.ticks ? Math.max(this.nextEvent + 1, n.tick(this.next).firstEvent) : due.event); continue; }
      if (e && e.tick <= this.next) this.place(e);
      // On the way to a line the ball goes straight to the man it names, not first to whoever had it just before.
      else if (this.next < n.ticks) { let K = n.tick(this.next++); if (due && !there && !K.stop && K.holder >= 0 && K.holder !== n.event(due.event).who) K = { ...K, holder: -1 }; P.tick(K); this.nextEvent = Math.max(this.nextEvent, K.firstEvent); } else break;
    }
  }

  // The player was on the usual screen or another tab of the match: what was told there, the first `lines` lines, is over and is not played again.
  // A goal told before, on the pitch, and not played out yet still is, unless that was long ago.
  back(lines, long = false) {
    const n = this.notes; n.read();
    if (n.match !== this.match) return;
    let told = this.told;
    for (let i = Math.max(this.seen, lines - 30); i < lines; i++) told = Math.max(told, n.line(i).event);
    this.kept = null; this.reads = 0; this.due = this.due.filter((d) => d.line >= lines); this.seen = Math.max(this.seen, lines); this.said = this.due.length ? Math.max(this.said, lines) : this.seen;          // kept back from the pitch, told there
    this.told = told; this.scanned = Math.max(this.scanned, told);
    const left = this.lines.filter((l) => l.event >= told || (l.goal && !long)); this.skipped += this.lines.length - left.length; this.lines = left;
    this.moments = this.moments.filter((m) => m.end >= told || (m.sure && !long && (m.at || left.some((l) => l.goal && l.event >= m.from && l.event <= m.end))));
    if (this.moment && !this.moments.includes(this.moment)) { this.moment = null; this.restAt = -9; if (n.ticks) this.start(n.ticks - 1); }
  }

  // Nothing was drawn for `gap` seconds (the page in another tab, a closed lid), and the match went on: what it told meanwhile is over, as on the usual screen, and the newest line is on the bar at once.
  // Nobody has seen the men go, so they are where the match has them, unless a goal is still to be played. One line more is only a late picture.
  missed(gap) {
    const n = this.notes; n.read();
    if (gap < 1 || n.match !== this.match || n.lines - this.seen < 2) return;
    if (gap <= 6) while (this.due.some((l) => l.goal)) this.say();          // the ball was on its way to the net: the goal is still played
    this.back(n.lines, gap > 6);
    if (this.patient && n.ticks && !this.lines.length) { this.men = new Map(); this.calm = null; this.start(n.ticks - 1); }
  }

  // How long the oldest line of the match screen waits for the picture, in seconds.
  // The picture still has something of the lines told to play: one it has not come to, or the way of the ball after it (the next touch is known, and the ball not near it yet). In the
  // main moments: a goal, a penalty or a red card that is told and not over.
  get plays() {
    if (this.out?.gone || this.out?.at !== undefined) return false;
    if (!this.patient && this.holds && (this.kept || this.wall - this.sayAt < this.least)) return true;
    if (this.holds && !this.patient && !this.brief) return false;
    if (this.brief) return Boolean(this.moment?.on && this.moment.sure && !this.moment.done && this.told > this.moment.from) || this.owes;
    const stop = this.marks.find((m) => m.event >= this.told);
    if (this.patient && (this.due.length || this.wall - this.sayAt < this.least)) return true;
    return this.lines.length > 0 || Boolean(stop && stop.gate - this.play.now > 0.8);
  }
  get behind() { return this.lines.length ? this.wall - this.lines[0].at : 0; }

  mark(event) { return this.marks.find((m) => m.event === event); }

  // The picture goes on from tick `tick`, or from time t of the way ahead.
  start(tick) { this.next = tick; this.nextEvent = this.notes.tick(tick).firstEvent; this.play.restart(); this.marks = []; this.cutAt = 0; this.drop(this.nextEvent); }
  skip(t) { this.play.go(t); this.pass(false); }
  drop(before) { const left = this.lines.filter((l) => l.event >= before); this.skipped += this.lines.length - left.length; this.lines = left; }

  // The next event on the way ahead, and where the ball waits for its line.
  place(e) {
    const P = this.play, o = P.event({ ...e, told: this.lines.some((l) => l.event === this.nextEvent) }), k = kindOf(e.id), t = o ? o.t : P.time, a = P.touches[P.touches.length - 2];
    if (o) o.event ??= this.nextEvent;
    this.marks.push({ event: this.nextEvent, t, goal: k === 'G', gate: o && a && TELLS.includes(k) ? t - a.f * 0.4 : t - 0.03 });
    this.nextEvent++;
  }

  // Until event `until` is on the way ahead, and some seconds of play.
  feed(until) {
    const n = this.notes, P = this.play;
    if (this.cutAt || this.next < n.first) return;
    for (let turns = 0; turns < 24 && (P.ahead < 3 || (this.nextEvent <= until && n.event(until).tick - this.next < NEAR)); turns++) {
      const e = this.nextEvent < n.events ? n.event(this.nextEvent) : null;
      if (e && e.tick <= this.next) {
        this.place(e);
      } else if (this.next < n.ticks) {
        const K = n.tick(this.next);
        if (P.ticks.length && P.need(K) > 3.4) { this.cutAt = P.time + 0.5; break; }
        this.next++;
        P.tick(K);
        this.nextEvent = Math.max(this.nextEvent, K.firstEvent);
      } else break;
    }
  }

  // The line the picture has to get to: a goal before all else, or the newest one.
  get aim() { return this.lines.find((l) => l.goal) ?? this.lines[this.lines.length - 1]; }

  // Whether the picture must cut to be there in time: { t } on the way ahead, or { tick }.
  late() {
    const n = this.notes, P = this.play, l = this.aim;
    if (this.next < n.first) return { tick: n.ticks - 2 };
    if (this.cutAt && ((P.now >= this.cutAt && !this.lines.some((x) => x.event < this.nextEvent)) || (l && l.event >= this.nextEvent))) return { tick: this.next };
    if (!l || (!l.goal && this.wall - this.lastCut < BETWEEN)) return null;
    const m = this.mark(l.event), way = m ? m.t - P.now : P.ahead + 1.2 * Math.max(1, n.event(l.event).tick - this.next);
    if (way <= BEFORE + 0.6 || this.wall - l.at + way / FASTEST < LATE) return null;
    return m ? { t: m.t - BEFORE } : { tick: Math.max(this.next, n.event(l.event).tick - 1) };
  }

  // A real break: the way there leads over a kick-off (after a goal, half time), or the notes of the way are gone.
  apart(to) {
    const n = this.notes;
    if (to.tick === undefined) return false;
    for (let i = this.next; i <= Math.min(to.tick, n.ticks - 1); i++) if (!n.tick(i) || n.tick(i).stop === 8) return true;
    return to.tick < n.first;
  }

  // From one moment to the next without a break: the match went on faster than men run, so they and the ball go quickly from where they are drawn to where the
  // picture goes on, with a soft start and end, while it goes on there already.
  glide(to) {
    const men = new Map(this.places().map((m) => [m.id, m])), ball = this.ball;
    this.cut(to); this.cuts--; this.glides++; this.from = null; this.feed(this.aim?.event ?? -1);
    let far = 0;
    const way = new Map();                                 // where each looks meanwhile: the way he goes
    for (const m of this.places()) { const q = men.get(m.id), d = q ? hyp(m.x - q.x, m.y - q.y) : 0, P = this.play.players.get(m.id); far = Math.max(far, d); if (q && P) P.a = q.a; if (d > 4) way.set(m.id, Math.atan2(m.y - q.y, m.x - q.x)); }
    this.play.slides = (id) => (this.left > 0.1 ? way.get(id) : undefined);
    this.from = { men, ball, at: this.wall, takes: clamp(far / 22, 0.7, 1.6) };
  }
  // How much of that way is still to go: 1 at its start, 0 at its end.
  get left() {
    const f = this.from, u = f ? (this.wall - f.at) / f.takes : 1;
    if (u >= 1) { this.from = null; return 0; }
    return 1 - u * u * u * (u * (u * 6 - 15) + 10);
  }
  glided(all) {
    const k = this.left;
    if (k) for (const m of all) {
      const q = this.from.men.get(m.id);
      if (!q) continue;
      m.x += (q.x - m.x) * k; m.y += (q.y - m.y) * k;
    }
    return all;
  }

  cut(to) {
    this.cuts++; this.rate = 1; this.lastCut = this.wall;
    if (to.t !== undefined) { this.skip(to.t); return; }
    this.start(Math.max(0, Math.min(to.tick, this.notes.ticks - 1)));
    const l = this.aim;
    if (!l) return;
    this.feed(l.event);
    const m = this.mark(l.event);
    if (m && m.t - BEFORE > this.play.now) this.skip(m.t - BEFORE);
  }

  // The lines the picture has come to. shown: it was drawn, not cut out.
  pass(shown) {
    const now = this.play.now;
    while (this.marks.length && this.marks[0].t <= now + 0.04 && this.marks[0].event < this.told) {
      const m = this.marks.shift();
      for (const l of this.lines) if (l.event === m.event) { if (shown) this.delays.push(this.wall - l.at); else this.skipped++; if (l.goal && shown) { this.goals++; this.waits.push(this.wall - l.at); } }
      this.lines = this.lines.filter((l) => l.event !== m.event);
    }
  }

  // The main moments among the events the engine has worked out: { from, end (events), first, last (kinds), sure: a goal, a red card or a penalty }.
  scan() {
    const n = this.notes;
    for (this.scanned = Math.max(this.scanned, n.firstEvent); this.scanned < n.events; this.scanned++) {
      const i = this.scanned, e = n.event(i), k = kindOf(e.id), m = this.moments[this.moments.length - 1];
      if (!PARTS.includes(k)) continue;
      const sure = 'GRP'.includes(k);
      // What still belongs to it: how the shot ended, and a rebound; what comes after the ball was out or held is a moment of its own.
      if (m && !m.done && (e.tick === m.tick || (e.tick - m.tick <= 2 && (m.last === 's' || m.last === 'P')))) { m.end = i; m.tick = e.tick; m.last = k; m.sure ||= sure; } else if (STARTS.includes(k)) this.moments.push({ from: i, end: i, tick: e.tick, last: k, sure, at: 0 });
    }
  }

  // The men walk to where they are to be: soon, for the next moment, or calmly.
  walk(to, dt, soon) {
    let far = 0;
    for (const [id, m] of this.men) if (!to.has(id)) this.men.delete(id);
    for (const [id, [x, y]] of to) {
      const m = this.men.get(id);
      if (!m) { this.men.set(id, { id, x, y }); continue; }
      const dx = x - m.x, dy = y - m.y, d = hyp(dx, dy), step = Math.min(d * (1 - Math.exp(-dt / (soon ? 0.09 : 0.9))), soon ? 50 * dt : (3 + d * 0.25) * dt);
      if (d > 0.01) { m.x += dx / d * step; m.y += dy / d * step; }
      far = Math.max(far, d - step);
    }
    return far;
  }

  shorten(dt) {
    const n = this.notes, P = this.play;
    // The picture stood still meanwhile (another screen of the game, a hidden tab) and the notes of its moment are written over: it is over.
    if (this.moment && this.nextEvent <= this.moment.end && this.next < n.first) { const m = this.moment; this.moment = null; this.moments = this.moments.filter((x) => x !== m); this.restAt = -9; this.start(n.ticks - 1); }
    this.scan();
    for (const m of this.moments) if (!m.at && this.told > m.end) m.at = this.wall;
    const sure = this.moments.find((m) => m.sure && m !== this.moment);
    if (sure && this.moment && !this.moment.on && !this.moment.sure && this.told >= sure.from - 12) this.moment = null;          // a goal before a shot that is not being played yet
    const M = this.moment;
    if (!M) {
      // The next one: a goal before all else (it is known before it is told), or the oldest that is not too old. It starts a few events before its first.
      const drop = (m) => { m.done = true; const left = this.lines.filter((l) => l.event < m.from || l.event > m.end); this.skipped += this.lines.length - left.length; this.lines = left; };
      this.moments = this.moments.filter((m) => { const old = !m.sure && (sure ? m !== sure : m.at && this.wall - m.at > OLD); if (old && (m.at || !sure)) { drop(m); return false; } return true; });
      const m = sure ?? this.moments[0];
      if (m && (m.from < n.firstEvent || n.event(m.from).tick < n.first)) { drop(m); this.moments = this.moments.filter((x) => x !== m); } else if (m && this.told >= m.from - 12) {
        const e = n.event(m.from);
        this.start(Math.max(n.first, e.tick - 4));
        for (let turns = 0; turns < 6 && !this.mark(m.from); turns++) { this.feed(m.from); if (this.cutAt) this.start(this.next); else if (this.next >= n.ticks) break; }
        const at = this.mark(m.from), before = clamp(BUILD - (m.at ? this.wall - m.at : 0), LEAST, BUILD);
        if (at) { if (at.t - before > P.now) this.skip(at.t - before); this.moment = m; m.start = this.wall; m.on = false; this.cuts++; } else drop(m), this.moments = this.moments.filter((x) => x !== m);
      }
    }
    const m = this.moment;
    if (m) {
      const all = new Map();
      if (!m.on) {
        for (const p of P.players.values()) if (p.on && p.filled >= 0) all.set(p.id, P.at(p, P.now));
        if (this.dim > DIM * 0.7) { m.dark ??= this.wall; if (this.walk(all, dt, true) < 0.4 || this.wall - m.dark > 0.9) { m.on = true; this.rate = 1; } }
      }
      if (m.on) {
        this.feed(m.end);
        // The men's next places are far off (a goal, a break): the moment is played to its end from where they are.
        while (this.cutAt && this.nextEvent <= m.end) this.place(n.event(this.nextEvent));
        // A long way to a goal that is told (from a corner, say): only its last seconds.
        const goal = this.marks.find((x) => x.goal && x.event < this.told);
        if (goal && goal.t - P.now > BUILD + 2) { this.skip(goal.t - BUILD); this.cuts++; m.on = false; m.dark = undefined; m.start = this.wall; }
      }
      if (m.on) {
        const stop = this.marks.find((x) => x.event >= this.told), gate = stop ? stop.gate : Infinity, far = stop ? gate - P.now : 9;
        this.rate += (clamp(far / 0.7, 0.05, (sure && !m.sure) || this.behind > 1.3 ? 1.6 : 1.15) - this.rate) * Math.min(1, dt * 8);
        P.go(Math.max(P.now, Math.min(P.now + dt * this.rate, gate)));
        if (P.end * 0.2 > P.now) P.settle(3);
        this.pass(true);
        for (const p of P.players.values()) if (p.filled >= 0 && P.now >= (p.since ?? 0) && (p.on || P.now < p.off)) all.set(p.id, P.at(p, P.now));
        for (const [id, [x, y]] of all) { const q = this.men.get(id) ?? { id, x, y }, k = 1 - Math.exp(-dt / 0.05); q.x += (x - q.x) * k; q.y += (y - q.y) * k; this.men.set(id, q); }
        for (const id of this.men.keys()) if (!all.has(id)) this.men.delete(id);
        // It is over some time after its last event was drawn; no further than where the picture would have to be cut.
        const over = this.told > m.end && this.nextEvent > m.end && !this.marks.some((x) => x.event <= m.end);
        if (over) m.over ??= this.wall;
        if ((over && (this.wall - m.over > (sure ? 0.35 : m.sure ? AFTER * 2 : AFTER) || (this.cutAt && P.now >= this.cutAt))) || this.wall - m.start > 14) {
          m.done = true; this.moment = null; this.drawn++; this.restAt = -9;
          this.moments = this.moments.filter((x) => x !== m); this.skipped += this.lines.filter((l) => l.event >= m.from && l.event <= m.end).length; this.lines = this.lines.filter((l) => l.event < m.from || l.event > m.end);
        }
      }
    }
    if (!this.moment) {
      if (this.wall - this.restAt > 0.7) {
        this.restAt = this.wall; const tick = Math.max(n.first, this.told < n.events ? n.event(this.told).tick - 1 : n.ticks - 1);
        this.rest.restart(); this.rest.tick(n.tick(Math.min(tick, n.ticks - 1)));
      }
      const all = new Map(); for (const p of this.rest.players.values()) if (p.on && p.filled >= 0) all.set(p.id, this.rest.at(p, 1));
      this.walk(all, dt, false);
    }
    // The ball between the moments: at the feet of the man who has it, or in its part of the pitch. Nobody's name: he is not playing it.
    const b = this.moment ? P.ballAt(P.now) : this.rest.ballAt(1), man = !this.moment && b && this.men.get(b.who), to = man ? { x: man.x + (man.id < 20 ? 2 : -2), y: man.y } : b;
    if (this.moment?.on || !this.calm) this.calm = to && { x: to.x, y: to.y, z: 0, who: -1 };
    else if (to) { const k = 1 - Math.exp(-dt / (this.moment ? 0.12 : 0.35)); this.calm.x += (to.x - this.calm.x) * k; this.calm.y += (to.y - this.calm.y) * k; }
    for (const m of this.men.values()) {
      const p = this.moment?.on && P.players.get(m.id), vx = (m.x - (m.px ?? m.x)) / (dt || 1), vy = (m.y - (m.py ?? m.y)) / (dt || 1), want = p?.a ?? facing(m.id, m.x, m.y, vx, vy, this.calm && { ...this.calm, who: man === m ? m.id : -1 });
      m.a = m.a === undefined ? want : turned(m.a, want, dt); m.px = m.x; m.py = m.y;
    }
    const dim = this.moment?.on ? 0 : DIM;
    this.dim += clamp(dim - this.dim, -dt * DIM / 0.25, dt * DIM / (this.moment ? 0.15 : 0.5));
  }

  frame(dt) {
    this.wall += dt;
    this.read();
    const n = this.notes;
    if (this.out && n.ticks && n.tick(n.ticks - 1).end > HALF) this.restart();
    if (this.out && this.rests()) return;
    if (!n.ticks) return;
    if (this.brief) { this.shorten(dt); this.keeps(); return; }
    if (this.patient) { this.keeps(); this.steady(dt); return; }
    const P = this.play;
    if (this.leaving) {
      this.leaving -= dt; this.shade = Math.min(1, this.shade + dt / FADE);
      if (this.leaving <= 0) { this.leaving = 0; this.cut(this.late(this.lastCut = -9) ?? this.to); }
    } else this.shade = Math.max(0, this.shade - dt / 0.25);
    if (!this.leaving) {
      this.feed(this.aim?.event ?? -1);
      if ((this.to = this.late())) { if (this.apart(this.to) || this.calmly) this.leaving = FADE; else this.glide(this.to); }
    }
    const stop = this.marks.find((m) => m.event >= this.told), gate = stop ? stop.gate : P.time, l = this.aim, m = l && this.mark(l.event), far = m ? m.t - P.now : 0;
    const want = far > 0.05 ? clamp(far / SOON, 1, FASTEST) : this.cutAt && !stop ? 1 : clamp((gate - P.now) / 0.45, 0.06, 1.4 + clamp(gate - P.now - 0.8, 0, 1) * 0.5);
    this.rate += (want - this.rate) * Math.min(1, dt * 8);
    P.quick = this.rate;
    P.go(Math.max(P.now, Math.min(P.now + dt * this.rate, stop ? gate : Infinity)));
    if (!this.calmly) P.idle(dt, this.rate);
    if (P.end * 0.2 > P.now) P.settle(3);
    this.pass(true); this.keeps();
  }
  calmly = false;                                          // the player wants less motion
}

// How often the pitch is drawn. Each picture costs a weak machine time that the match needs as well (a friend waits for a host's match): there ten a second do, and
// the men go on from where they were. Weak: three seconds in a row in which much of the time went on late frames. The full rate is tried again after half a minute,
// then after one, two and so on. Late is against the screen's own beat: 30 a second is a screen's or a battery's choice, not a weak machine.
export const FEWER = 100;
export class Pace {
  constructor() { this.gap = 0; this.bad = 0; this.rest = 30000; this.left = 0; this.seen = []; this.sum = 0; }
  // ms: how long since the last frame of the page, the pitch on screen in both.
  frame(ms) {
    if (!(ms > 0) || ms > 1000) return this.gap;
    if (this.gap) { if ((this.left -= ms) <= 0) { this.gap = 0; this.bad = 0; this.seen = []; this.sum = 0; } return this.gap; }
    this.seen.push(ms); this.sum += ms;
    if (this.sum < 1000) return 0;
    // The screen's own beat, by the quickest quarter: 30 a second is a beat too, and only what comes well after it is late (1.4: 50 ms is, on a 60 a second screen that gives 30). Slower is no screen's.
    const beat = [...this.seen].sort((a, b) => a - b)[this.seen.length >> 2], from = beat < 38 ? Math.max(25, beat * 1.4) : 25;
    this.bad = this.seen.filter((n) => n > from).reduce((a, n) => a + n, 0) / this.sum > 0.4 ? this.bad + 1 : 0;
    this.seen = []; this.sum = 0;
    if (this.bad >= 3) { this.gap = FEWER; this.left = this.rest; this.rest = Math.min(this.rest * 2, 960000); }
    return this.gap;
  }
}
