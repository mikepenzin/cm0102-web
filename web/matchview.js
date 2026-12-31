// The match from above (features.js `match-view`): over the match screen, a pitch with both sides as numbered discs and the ball, drawn
// from what the match engine keeps (matchnotes.js reads it, matchplay.js makes the movement). The game goes on under it as ever and
// its side bar stays free: Kick Off, the tactics and the commentary speed are the game's own buttons. With the option
// Match from above on (Settings, Patches) a match opens so at kick-off; the button at the foot of the side bar goes to the usual screen and back.
// Until the engine has noted something of the match on the screen there is no pitch and no button: before kick-off, after a Quick Result,
// from a penalty shoot-out on, and at a friend's computer, whose match runs on the host's. With the option off there is none either, and the engine takes no notes. Design: web/README.md, "The match from above".
import { MatchNotes } from './matchnotes.js';
import { MatchPicture, LENGTH, WIDTH } from './matchplay.js';

// The screen that player slot 0 sees: the first word of the top screen is the function that builds it (managerstatus.js TOP).
// 0x718e90 build_match_screen. Its value 0, at +0x14, is the entry of the match (PARAM_GET 0x7ff010). cm0102.exe 3.9.68.
const TOP = 0xb74c32, MATCH_SCREEN = 0x718e90;
const SIDE_BAR = 0.1125;                                   // the side bar's part of the picture's width (widescreen)
const HOME = '#5ab4ff', AWAY = '#ffa63d', INK = '#0b0d10';
// Whether a menu of the game is open (the Commentary Speed one opens over the pitch): submenu.js has the address.
const menuOpen = (v) => { const d = v.getUint32(0xb74c4c, true); return d !== 0 && v.getUint32(d, true) === 1; };
export const MATCH_VIEW_KEY = 'match-view';

export function onMatchScreen(module, memory = globalThis.wasmMemory) {
  try {
    if (!module?._rt_web_in_game?.()) return false;
    const v = new DataView(memory.buffer), top = v.getUint32(TOP, true);
    return top !== 0 && v.getUint32(top, true) === MATCH_SCREEN;
  } catch { return false; }
}

// module(): the engine; stage: the element the game's canvas lies in; on(): the option; calm(): the player wants less motion.
export function mountMatchView({ module, stage, canvas, on, t, onLanguage = () => {}, log = () => {}, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches }) {
  const $ = (q) => stage.querySelector(q), button = $('#matchview-open'), box = $('#matchview'), pitch = $('#matchview-pitch');
  const clubs = [$('#matchview-home'), $('#matchview-away')], score = $('#matchview-score'), minute = $('#matchview-minute'), line = $('#matchview-line');
  const g = pitch.getContext('2d');
  let wanted = true, match = null, kicks = false, shown = false, there = false, notes = null, picture = null, frame = 0, was = 0, stillAt = 0, names = 0, players = [], drawnLine = null, place = '';

  const words = () => { button.textContent = shown ? t('Match screen') : t('Match from above'); button.setAttribute('aria-pressed', String(shown)); box.setAttribute('aria-label', t('Match from above')); };

  function record(on) {
    const at = module()?._rt_web_match_record?.(on ? 1 : 0);
    if (!on || !at) { notes = picture = null; return Boolean(at); }
    notes = new MatchNotes(() => globalThis.wasmMemory, at >>> 0);
    if (!notes.right) { log('page: the match notes are of another version'); notes = null; return false; }
    picture = new MatchPicture(notes); names = 0; players = [];
    return true;
  }

  // Over the game's picture, its side bar left free; the button is at the foot of that bar.
  function lay() {
    const c = canvas.getBoundingClientRect(), s = stage.getBoundingClientRect(), key = [c.left, c.top, c.width, c.height, s.width, s.height].map(Math.round).join();
    if (key === place) return;
    place = key;
    const left = c.left - s.left, top = c.top - s.top, bar = c.width * SIDE_BAR;
    Object.assign(box.style, { left: `${left + bar}px`, top: `${Math.max(0, top)}px`, width: `${Math.max(c.width - bar, s.width - left - bar)}px`, height: `${Math.min(c.height, s.height)}px` });
    Object.assign(button.style, { left: `${left + 4}px`, width: `${bar - 8}px`, fontSize: `${Math.max(7, Math.min(11, bar * 0.17))}px`, bottom: `${Math.max(0, s.height - top - c.height) + 4}px` });
  }

  // Which match the screen shows: its entry, and the game's date (visitend.js TODAY), for an entry's memory can be used again.
  const which = () => { const v = new DataView(globalThis.wasmMemory.buffer); return `${v.getUint32(v.getUint32(TOP, true) + 0x14, true)} ${v.getUint32(0xae2c90, true)}`; };

  // A penalty shoot-out (engine +0x8eb3, run_match_steps 0x6b9b0a; the engine at the entry's +0x57) takes about one step a kick, too few
  // to draw: from its start on the usual screen has the rest of the match.
  const shootOut = () => { const v = new DataView(globalThis.wasmMemory.buffer), e = v.getUint32(v.getUint32(v.getUint32(TOP, true) + 0x14, true) + 0x57, true); return e !== 0 && v.getUint8(e + 0x8eb3) !== 0; };

  function look() {
    const active = on() && typeof module()?._rt_web_match_record === 'function', now = active && onMatchScreen(module());
    if (!active && notes) record(false);
    if (now && match !== which()) { match = which(); wanted = true; kicks = false; record(false); }         // another match: from above again, and nothing of the last one
    if (now && !notes && !record(true)) return;
    kicks ||= now && notes.ticks > 0 && shootOut();
    const some = now && notes.ticks > 0 && !kicks;
    if (some !== there) { there = some; button.hidden = !some; }
    if (there) lay();
    const show = there && wanted;
    if (show === shown) return;
    shown = show;
    box.hidden = !shown;
    words();
    if (shown) { was = 0; frame ||= requestAnimationFrame(tick); }
  }

  button.addEventListener('click', () => {
    wanted = !wanted;
    look();
    canvas.focus({ preventScroll: true });                   // the keys stay the game's
  });
  onLanguage(words);
  words();
  setInterval(look, 300);

  function tick(now) {
    frame = 0;
    if (!shown || !picture) return;
    const dt = was ? Math.min(0.1, (now - was) / 1000) : 0;
    was = now;
    const under = menuOpen(new DataView(globalThis.wasmMemory.buffer)) ? 'hidden' : '';       // out of the way of the game's menu
    if (box.style.visibility !== under) box.style.visibility = under;
    picture.frame(dt);
    if (names !== picture.match) { names = picture.match; clubs.forEach((e, i) => { e.textContent = notes.club(i); }); players = []; drawnLine = null; }
    // Less motion: a still picture at each line, and every few seconds while the match says nothing.
    if (!calm() || picture.caption !== drawnLine || now > stillAt) { stillAt = now + 3000; draw(calm()); }
    tell();
    frame = requestAnimationFrame(tick);
  }

  function tell() {
    const s = picture.score, text = s ? `${s[0]} - ${s[1]}` : '', m = picture.clock ? `${Math.floor(picture.clock / 11)}'` : '';
    if (score.textContent !== text) score.textContent = text;
    if (minute.textContent !== m) minute.textContent = m;
    if (picture.caption !== drawnLine) { drawnLine = picture.caption; line.textContent = drawnLine?.text ?? ''; line.classList.toggle('goal', drawnLine?.kind === 'G'); }
    line.classList.toggle('past', Boolean(picture.caption?.past));
  }

  function size() {
    const r = pitch.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5), w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (pitch.width !== w || pitch.height !== h) { pitch.width = w; pitch.height = h; }
    g.setTransform(d, 0, 0, d, 0, 0);
    return [r.width, r.height];
  }

  function field(X, Y, k) {
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#1a3328' : '#172e24'; g.fillRect(X(i * 8.75), Y(0), 8.75 * k + 1, WIDTH * k); }
    g.strokeStyle = '#5d8270'; g.lineWidth = Math.max(1, k * 0.14);
    const R = (x, y, w, h) => g.strokeRect(X(x), Y(y), w * k, h * k), C = (x, y, r, s = 0, e = 7) => { g.beginPath(); g.arc(X(x), Y(y), r * k, s, e); g.stroke(); };
    R(0, 0, LENGTH, WIDTH); R(0, 0, LENGTH / 2, WIDTH); R(0, 13.85, 16.5, 40.3); R(88.5, 13.85, 16.5, 40.3); R(0, 24.85, 5.5, 18.3); R(99.5, 24.85, 5.5, 18.3);
    C(52.5, 34, 9.15); C(11, 34, 9.15, -0.925, 0.925); C(94, 34, 9.15, 2.217, 4.066); R(-2.2, 30.34, 2.2, 7.32); R(LENGTH, 30.34, 2.2, 7.32);
  }

  function draw() {
    const [w, h] = size(), k = Math.min(w / 111, h / 72), ox = (w - LENGTH * k) / 2, oy = (h - WIDTH * k) / 2, X = (v) => ox + v * k, Y = (v) => oy + v * k, P = picture.play, now = P.now;
    g.clearRect(0, 0, w, h);
    field(X, Y, k);
    const b = P.ballAt(now), r = Math.max(7.6, 1.5 * k), font = 'system-ui, sans-serif', men = [];
    for (const p of P.players.values()) {
      if (now < (p.since ?? 0) || (!p.on && now >= p.off)) continue;
      const [x, y] = P.at(p, now), info = players[p.id] ??= notes.player(p.id);
      men.push({ id: p.id, x: X(x), y: Y(y), info, has: b?.who === p.id });
    }
    men.sort((a, c) => a.has - c.has);
    g.globalAlpha = 1 - picture.shade; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const m of men) {
      const colour = m.id < 20 ? HOME : AWAY, dark = m.info.keeper, n = String(m.info.number || '');
      g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.fillStyle = dark ? INK : colour; g.fill(); g.lineWidth = dark ? 2 : 1.2; g.strokeStyle = dark ? colour : INK; g.stroke();
      if (m.has) { g.beginPath(); g.arc(m.x, m.y, r + 2.5, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
      g.fillStyle = dark ? colour : INK; g.font = `700 ${r * (n.length > 1 ? 1.1 : 1.3)}px ${font}`; g.fillText(n, m.x, m.y + r * 0.06);
    }
    const holder = men.find((m) => m.has);
    if (holder) name(holder, b && { x: X(b.x), y: Y(b.y) }, men, r, Math.max(11, 2 * k), w, h, font);
    if (b) {
      const x = X(b.x), y = Y(b.y), up = b.z * k * 0.75, s = Math.max(3, 0.62 * k) * (1 + Math.min(0.5, b.z * 0.06));
      g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.ellipse(x + up * 0.25, y + 1.5, s, s * 0.6, 0, 0, 7); g.fill();
      g.beginPath(); g.arc(x, y - up, s, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
    }
    g.globalAlpha = 1;
  }

  // The name of the man on the ball, on the side of him where it covers the fewest others and not the ball.
  function name(m, ball, men, r, px, w, h, font) {
    g.font = `650 ${px}px ${font}`;
    const half = g.measureText(m.info.name).width / 2 + 3, gap = r + px * 0.75 + 3;
    let best = null;
    for (const [x, y] of [[m.x, m.y - gap], [m.x, m.y + gap], [m.x + r + half + 4, m.y], [m.x - r - half - 4, m.y]]) {
      let bad = x - half < 0 || x + half > w || y - px / 2 < 0 || y + px / 2 > h ? 50 : 0;
      for (const o of men) if (o !== m && Math.abs(o.x - x) < half + r && Math.abs(o.y - y) < px / 2 + r) bad++;
      if (ball && Math.abs(ball.x - x) < half + 4 && Math.abs(ball.y - y) < px / 2 + 4) bad++;
      if (!best || bad < best.bad - (best.at === m.nameAt ? 0 : 0.5)) best = { x, y, bad };
    }
    g.lineWidth = 3.5; g.strokeStyle = INK; g.strokeText(m.info.name, best.x, best.y); g.fillStyle = '#fff'; g.fillText(m.info.name, best.x, best.y);
  }

  return { refresh: look, get picture() { return picture; }, get notes() { return notes; }, get shown() { return shown; } };
}
