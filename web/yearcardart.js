// The art of "Your 2026 in CM" (yearcard.js on the page, yearlink.mjs on the server: one drawing for both), and the
// figures it is drawn from, as a short link keeps them (yearlink.mjs). No import: the page passes its i18n, the server
// its tables; a Canvas 2D context from the browser or from @napi-rs/canvas. The look is the year story's final screen
// (docs/design/year-story/final.html, the owner's mockup of 10 December 2026).
//
// The figures (F): { y: 2026, l: language, s: seasons, t: trophies, c: clubs, tw: [trophy names, at most 3], tx: how
// many other trophy names, sg: { n: name, f: fee, c: club } | null, sc: { n: name, g: goals, c: club, y: season's year, k: 1 for a
// league of one calendar year }
// | null, cl: [club names, at most 3], and since the year story: w: wins, bw: { u: our goals, t: theirs, o: opponent |
// null, c: club, y, k: as sc's } | null, mt: the manager type (a key of MANAGER_TYPES) | null }. Only what the card shows: no
// save, no account, nothing else. A record kept before the story has no w, bw or mt: its card draws with what it has.
import { seasonName } from './seasonrules.js';
export const YEAR = 2026;
export const SITE = 'cm0102.app';
export const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
export const PORTRAIT = { width: 1080, height: 1350 };         // the picture to share: whole in a phone's feed and stories
export const WIDE = { width: 1200, height: 630 };              // the link preview (Facebook, X, WhatsApp)
export const STORY = { width: 1080, height: 1920 };            // a slide of the year story shared as a picture (9:16)
export const MAX_D = 1600;                                     // the longest d a link may carry (the story's figures, all 40 letters: 1202)
const MAX_TEXT = 40, MAX_NUM = 9999, MAX_FEE = 2e9, MAX_GOALS = 99;

// The manager types (yearcard.js managerType: the rules), and their names as the card and the story show them.
export const MANAGER_TYPES = ['winner', 'spender', 'attacker', 'builder'];
export const typeName = (key, t) => ({ winner: t('The Serial Winner'), spender: t('The Big Spender'), attacker: t('The Attacker'),
  builder: t('The Builder') })[key] ?? '';

export { seasonName };                     // seasonrules.js's: "2002/03", or "2002" for a league of one calendar year (k: 1)

// The figures of a summary (yearcard.js yearSummary).
export function cardFigures(s, lang = 'en') {
  const cut = (v) => String(v ?? '').slice(0, MAX_TEXT);
  const num = (v, max = MAX_NUM) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const bw = s.biggestWin;
  return {
    y: YEAR, l: LANGS.includes(lang) ? lang : 'en', s: num(s.seasons), t: num(s.trophies.length), c: num(s.clubs.length),
    tw: [...new Set(s.trophies.map((x) => cut(x.compName)))].slice(0, 3),
    tx: num(new Set(s.trophies.map((x) => x.compName)).size - 3),
    sg: s.signing ? { n: cut(s.signing.name), f: num(s.signing.fee, MAX_FEE), c: cut(s.signing.clubName) } : null,
    sc: s.scorer ? { n: cut(s.scorer.name), g: num(s.scorer.goals, 999), c: cut(s.scorer.clubName), y: s.scorer.year, ...(s.scorer.one ? { k: 1 } : {}) } : null,
    cl: s.clubs.slice(0, 3).map(cut),
    w: num(s.record?.w ?? 0),
    bw: bw ? { u: num(bw.us, MAX_GOALS), t: num(bw.them, MAX_GOALS), o: bw.opponent ? cut(bw.opponent) : null, c: cut(bw.clubName), y: bw.year, ...(bw.one ? { k: 1 } : {}) } : null,
    mt: MANAGER_TYPES.includes(s.type) ? s.type : null,
  };
}

// base64url of UTF-8, in the browser and in Node.
const toB64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (b64) => {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
};
export const encodeFigures = (f) => toB64(JSON.stringify(f));

// A name as a save holds it: letters (any script), digits, spaces and a few marks; at most 40.
const TEXT = /^[\p{L}\p{M}\p{N} .,'’&()\-/]{1,40}$/u;
const int = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
const text = (v) => (typeof v === 'string' && TEXT.test(v) ? v : null);
// The figures of a link's d, checked field by field, or null (the link then shows the plain card).
export function decodeFigures(d) {
  if (typeof d !== 'string' || !d || d.length > MAX_D || !/^[A-Za-z0-9_-]+$/.test(d)) return null;
  let o;
  try { o = JSON.parse(fromB64(d)); } catch { return null; }
  if (!o || typeof o !== 'object' || Array.isArray(o) || o.y !== YEAR || !LANGS.includes(o.l)) return null;
  const s = int(o.s, MAX_NUM), t = int(o.t, MAX_NUM), c = int(o.c, MAX_NUM);
  if (s === null || t === null || c === null) return null;
  const list = (v) => (Array.isArray(v) && v.length <= 3 && v.every((x) => text(x) !== null) ? v : null);
  const tw = list(o.tw ?? []), cl = list(o.cl ?? []);
  if (!tw || !cl) return null;
  let sg = null, sc = null;
  if (o.sg != null) {
    sg = { n: text(o.sg.n), f: int(o.sg.f, MAX_FEE), c: text(o.sg.c) };
    if (sg.n === null || sg.f === null || sg.c === null) return null;
  }
  if (o.sc != null) {
    sc = { n: text(o.sc.n), g: int(o.sc.g, 999), c: text(o.sc.c), y: int(o.sc.y, 2200), ...(o.sc.k === 1 ? { k: 1 } : {}) };
    if (sc.n === null || sc.g === null || sc.c === null || sc.y === null || sc.y < 1900) return null;
  }
  const tx = int(o.tx ?? 0, MAX_NUM);
  if (tx === null) return null;
  const f = { y: YEAR, l: o.l, s, t, c, tw, tx, sg, sc, cl };
  // The story's figures, each optional (an older record has none of them: its card draws without them).
  if ('w' in o) { f.w = int(o.w, MAX_NUM); if (f.w === null) return null; }
  if ('bw' in o) f.bw = null;
  if ('mt' in o) f.mt = null;
  if (o.bw != null) {
    const bw = { u: int(o.bw.u, MAX_GOALS), t: int(o.bw.t, MAX_GOALS), o: o.bw.o == null ? null : text(o.bw.o), c: text(o.bw.c), y: int(o.bw.y, 2200), ...(o.bw.k === 1 ? { k: 1 } : {}) };
    if (bw.u === null || bw.t === null || (o.bw.o != null && bw.o === null) || bw.c === null || bw.y === null || bw.y < 1900 || bw.u <= bw.t) return null;
    f.bw = bw;
  }
  if (o.mt != null) { if (!MANAGER_TYPES.includes(o.mt)) return null; f.mt = o.mt; }
  return f;
}


// The words of a link's preview (yearlink.mjs: its title and description), in the card's language.
export function previewWords(f, { t, tn }) {
  const title = t('My {year} in CM', { year: YEAR });
  if (!f) return { title, description: t('Championship Manager 01/02, played in the browser') };
  const parts = [tn(f.s, { one: '{n} season finished', other: '{n} seasons finished' }), tn(f.t, { one: '{n} trophy won:', other: '{n} trophies won:' }).replace(/\s*:$/, '')];
  return { title, description: `${parts.join(' · ')}. ${t('Championship Manager 01/02, played in the browser')}` };
}

// The story's colours (docs/design/year-story/story.html, final.html).
export const GOLD = '#f2c14e', GREEN = '#3ddc84', RED = '#e5484d', ORANGE = '#ff7a59';
// The backgrounds of the slides and the card, as the page's CSS draws them (index.html, .ys-bg-*), for the canvas:
// [base linear stops at 160°], then radial glows [x, y, radius (of the larger side), colour].
export const BACKS = {
  green: { lin: ['#10301f', '#0a140f', '#1d0a0e'], glows: [[0.15, 0, 0.9, '#2a7a4c'], [1, 1, 0.8, '#8a1426']] },
  blue: { lin: ['#0d2a4a', '#081321', '#1a0f2e'], glows: [] },
  teal: { lin: ['#0d3a44', '#071a1f', '#0f1a2e'], glows: [[0.8, 0.1, 0.8, '#13606b']] },
  red: { lin: ['#2a0a10', '#1a0609', '#12070a'], glows: [[0.8, 0.2, 1, '#7a1020']] },
  gold: { lin: ['#3b2a05', '#140e02', '#0b1d14'], glows: [] },
  purple: { lin: ['#1b0d38', '#0c0718', '#0c0718'], glows: [[0.5, 0, 1, '#24124a']] },
  money: { lin: ['#0f3b2a', '#06150e', '#1b2a05'], glows: [[0.2, 0.1, 0.8, '#1f6b45']] },
  cold: { lin: ['#1c2430', '#0d1118', '#0a0d12'], glows: [[0.3, 0, 0.9, '#2b3a4f']] },
};

function paintBack(c, W, H, back, snow) {
  const b = BACKS[back] ?? BACKS.green;
  const g = c.createLinearGradient(0, 0, W * 0.34, H);          // about 160°
  b.lin.forEach((col, i) => g.addColorStop(i / (b.lin.length - 1), col));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, r, col] of b.glows) {
    const R = Math.max(W, H) * r * 0.6, rg = c.createRadialGradient(x * W, y * H, 0, x * W, y * H, R);
    rg.addColorStop(0, col); rg.addColorStop(1, `${col}00`);
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
  }
  if (!snow) return;
  // A few quiet flakes, fixed (the same picture each time).
  c.fillStyle = 'rgba(255,255,255,0.3)';
  for (let i = 0; i < 18; i++) { const x = (i * 197 + 61) % W, y = (i * 331 + 17) % H, r = 1.5 + (i % 2); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
}
// Spaced capitals where the canvas can (Chrome, @napi-rs/canvas); plain elsewhere.
const spaced = (c, px) => { try { c.letterSpacing = `${px}px`; } catch { /* none */ } };
// The largest size of str (at most size) that fits max.
function fit(c, font, str, size, weight, max, min = 14) {
  let z = size;
  for (; z > min; z -= 2) { c.font = font(z, weight); if (c.measureText(str).width <= max) break; }
  c.font = font(z, weight);
  return z;
}
// Words into lines of at most max wide (a word longer than max is a line of its own, shrunk by the caller's fit).
function wrap(c, str, max) {
  const lines = [];
  for (const part of String(str).split('\n')) {
    let line = '';
    for (const w of part.split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (line && c.measureText(next).width > max) { lines.push(line); line = w; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}
function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
// The type's words in gold running to orange.
function typeText(c, str, x, y, size, font, max) {
  fit(c, font, str, size, 900, max);
  const w = c.measureText(str).width, g = c.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, GOLD); g.addColorStop(1, ORANGE);
  c.fillStyle = g; c.fillText(str, x, y);
}

// The card's facts in boxes: [[kicker, main line, small line]].
function cardBoxes(f, { t, tn, fee }) {
  const out = [];
  if (f.sc) out.push([t('Best scorer of a season'), tn(f.sc.g, { one: '{name} · {n} goal', other: '{name} · {n} goals' }, { name: f.sc.n }), `${f.sc.c}, ${seasonName(f.sc.y, f.sc.k)}`]);
  if (f.bw) out.push([t('Biggest win'), f.bw.o ? t('{score} v {club}', { score: `${f.bw.u}–${f.bw.t}`, club: f.bw.o }) : `${f.bw.u}–${f.bw.t}`, `${f.bw.c}, ${seasonName(f.bw.y, f.bw.k)}`]);
  if (out.length < 2 && f.sg) out.push([t('Biggest signing'), `${f.sg.n} · ${fee(f.sg.f)}`, f.sg.c]);
  if (out.length < 2 && f.tw.length) out.push([t('Trophies won'), f.tw.join(' · ') + (f.tx ? ` +${f.tx}` : ''), '']);
  if (!out.length && f.cl.length) out.push([t('Clubs managed'), f.cl.join(' · '), '']);
  return out.slice(0, 2);
}
// The card's three numbers: trophies (gold), seasons, and wins (a record from before the story: clubs).
const cardNumbers = (f, tn) => [[f.t, tn(f.t, { one: 'trophy', other: 'trophies' }), GOLD],
  [f.s, tn(f.s, { one: 'season', other: 'seasons' }), '#ffffff'],
  f.w != null ? [f.w, tn(f.w, { one: 'win', other: 'wins' }), '#ffffff'] : [f.c, tn(f.c, { one: 'club', other: 'clubs' }), '#ffffff']];

// Draws the card on canvas. f: the figures, or null for the plain card (no figures: the title and the site). i18n: {
// t, tn, fee(amount) }; font(size, weight): a CSS font; wide: the link preview's shape, else the portrait one.
export function drawCardArt(canvas, f, { t, tn, fee, font, wide = false }) {
  const { width: W, height: H } = wide ? WIDE : PORTRAIT;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  paintBack(c, W, H, 'green', true);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const X = wide ? 60 : 92;
  const title = t('My {year} in CM', { year: YEAR }), head = t('Championship Manager 01/02').toUpperCase();
  const kicker = (str, x, y, size, max) => { spaced(c, size * 0.14); c.fillStyle = GOLD; fit(c, font, str, size, 800, max); c.fillText(str, x, y); spaced(c, 0); };
  const foot = () => {
    const y = H - (wide ? 40 : 76);
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = font(wide ? 26 : 34, 400); c.fillText(t('Merry Christmas!'), X, y);
    c.fillStyle = GREEN; c.font = font(wide ? 32 : 40, 700); c.textAlign = 'right'; c.fillText(SITE, W - X, y); c.textAlign = 'left';
  };
  // The title over lines of at most max; returns the baseline of its last line.
  const titleAt = (y, size, max) => {
    c.font = font(size, 900);
    if (c.measureText(title).width * 0.8 <= max) {            // one line when it fits at four fifths of the size
      c.fillStyle = '#ffffff'; fit(c, font, title, size, 900, max); c.fillText(title, X, y); return y;
    }
    // Two lines as even as can be ("My 2026 / in CM", not "My 2026 in / CM").
    const words = title.split(' ');
    let lines = [title];
    for (let k = 1, best = Infinity; k < words.length; k++) {
      const two = [words.slice(0, k).join(' '), words.slice(k).join(' ')], w = Math.max(...two.map((l) => c.measureText(l).width));
      if (w < best) { best = w; lines = two; }
    }
    lines.slice(0, 2).forEach((l, i) => { c.fillStyle = '#ffffff'; fit(c, font, l, size, 900, max); c.fillText(l, X, y + i * size * 0.98); });
    return y + (Math.min(lines.length, 2) - 1) * size * 0.98;
  };
  if (!f) {
    kicker(head, X, wide ? 96 : 150, wide ? 24 : 32, W - 2 * X);
    const y = titleAt(wide ? 200 : 300, wide ? 84 : 120, W - 2 * X);
    const sub = t('Championship Manager 01/02, played in the browser');
    c.fillStyle = '#d5e6dc'; fit(c, font, sub, wide ? 34 : 40, 400, W - 2 * X); c.fillText(sub, X, y + (wide ? 90 : 120));
    foot();
    return canvas;
  }
  const nums = cardNumbers(f, tn), boxes = cardBoxes(f, { t, tn, fee });
  // The numbers: the first bigger and gold, the labels in spaced capitals under them.
  const numbers = (x0, base, big, small, label, max) => {
    const sizes = [big, small, small];
    let widths;
    for (let k = 1; k > 0.4; k -= 0.05) {
      widths = nums.map(([n, l], i) => { c.font = font(Math.round(sizes[i] * k), 900); const a = c.measureText(String(n)).width;
        c.font = font(label, 600); return Math.max(a, c.measureText(l.toUpperCase()).width); });
      if (widths.reduce((a, b) => a + b, 0) + (nums.length - 1) * small * 0.36 <= max) { sizes.forEach((z, i) => { sizes[i] = Math.round(z * k); }); break; }
    }
    let x = x0;
    nums.forEach(([n, l, col], i) => {
      c.fillStyle = col; c.font = font(sizes[i], 900); spaced(c, -sizes[i] * 0.03); c.fillText(String(n), x, base); spaced(c, 0);
      spaced(c, label * 0.1); c.fillStyle = 'rgba(255,255,255,0.75)'; c.font = font(label, 600); c.fillText(l.toUpperCase(), x, base + label * 1.6); spaced(c, 0);
      x += widths[i] + small * 0.36;
    });
  };
  const box = (x, y, w, h, [k, main, sub], s) => {
    roundRect(c, x, y, w, h, 34 * s);
    c.fillStyle = 'rgba(255,255,255,0.07)'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 2; c.stroke();
    const px = x + 36 * s;
    kicker(k.toUpperCase(), px, y + 52 * s, 26 * s, w - 72 * s);
    c.fillStyle = '#ffffff'; fit(c, font, main, 46 * s, 800, w - 72 * s); c.fillText(main, px, y + (sub ? 110 : 120) * s);
    if (sub) { c.fillStyle = 'rgba(255,255,255,0.7)'; fit(c, font, sub, 34 * s, 400, w - 72 * s); c.fillText(sub, px, y + 158 * s); }
  };
  const type = f.mt ? typeName(f.mt, t) : '';
  if (!wide) {
    kicker(head, X, 150, 30, W - 2 * X);
    const ty = titleAt(272, 112, 620);
    numbers(X, ty + 236, 210, 150, 28, W - 2 * X);
    let y = ty + 306;
    for (const b of boxes) { box(X, y, W - 2 * X, b[2] ? 184 : 150, b, 1); y += (b[2] ? 184 : 150) + 22; }
    if (type) typeText(c, type, X, Math.min(y + 100, H - 176), 88, font, W - 2 * X);
    foot();
    return canvas;
  }
  // The link preview: the title and the numbers on the left, the boxes and the type on the right.
  const left = 500, right = X + left + 40, rightW = W - right - X;
  kicker(head, X, 84, 22, left);
  const ty = titleAt(170, 76, left);
  numbers(X, Math.max(ty + 190, 410), 150, 104, 20, left);
  let y = 56;
  for (const b of boxes) { box(right, y, rightW, b[2] ? 140 : 116, b, 0.72); y += (b[2] ? 140 : 116) + 18; }
  if (type) typeText(c, type, right, Math.min(y + 70, H - 110), 60, font, rightW);
  foot();
  return canvas;
}

// A slide of the year story as a picture (9:16, STORY), from the model the page draws it with (yearcard.js
// slideView): { back, snow, kicker, head, big, tone, bigFirst, sub, score, teams, bar, stats, chips, more, type, line, foot }.
export function drawSlideArt(canvas, v, { t, font }) {
  const { width: W, height: H } = STORY;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  paintBack(c, W, H, v.back, v.snow);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  const X = 96, MAXW = W - 2 * X;
  let y = 230;
  const tone = (k) => ({ green: GREEN, gold: GOLD, red: RED }[k] ?? '#ffffff');
  const kick = (str) => { spaced(c, 5); c.fillStyle = GOLD; fit(c, font, str.toUpperCase(), 36, 700, MAXW); c.fillText(str.toUpperCase(), X, y); spaced(c, 0); y += 40; };
  const para = (str, size, weight, col, lh = 1.3) => {
    c.font = font(size, weight); c.fillStyle = col;
    for (const l of wrap(c, str, MAXW)) { y += size * lh; fit(c, font, l, size, weight, MAXW); c.fillText(l, X, y); }
  };
  const bigNum = (str, col) => { y += 300; c.fillStyle = col; fit(c, font, str, 340, 900, MAXW); spaced(c, -10); c.fillText(str, X, y); spaced(c, 0); y += 20; };
  if (v.kicker) kick(v.kicker);
  if (v.head && !v.bigFirst) { y += 30; para(v.head, 104, 800, '#ffffff', 1.08); }
  if (v.big != null) { y += 60; bigNum(String(v.big), tone(v.tone)); }
  if (v.head && v.bigFirst) para(v.head, 104, 800, '#ffffff', 1.08);
  if (v.score) {
    y += 260; c.fillStyle = '#ffffff'; c.font = font(260, 900);
    const a = String(v.score[0]), wa = c.measureText(a).width;
    c.fillText(a, X, y); c.globalAlpha = 0.5; c.font = font(110, 400); c.fillText('–', X + wa + 40, y - 70); c.globalAlpha = 1;
    c.font = font(260, 900); c.fillText(String(v.score[1]), X + wa + 150, y); y += 30;
  }
  if (v.teams) { y += 40; para(v.teams, 56, 700, '#ffffff'); }
  if (v.sub) { y += 30; para(v.sub, 50, 400, 'rgba(255,255,255,0.85)', 1.35); }
  if (v.bar && v.bar.p) {
    y += 70; const bw = MAXW, x0 = X;
    roundRect(c, x0, y, bw, 34, 17); c.save(); c.clip();
    c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x0, y, bw, 34);
    let x = x0;
    for (const [n, col] of [[v.bar.w, GREEN], [v.bar.d, '#99aaaa'], [v.bar.l, RED]]) { const w = (bw * n) / v.bar.p; c.fillStyle = col; c.fillRect(x, y, w, 34); x += w; }
    c.restore();
    y += 90; c.font = font(40, 400); c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillText(v.bar.labels[0], X, y); c.textAlign = 'center'; c.fillText(v.bar.labels[1], W / 2, y); c.textAlign = 'right'; c.fillText(v.bar.labels[2], W - X, y); c.textAlign = 'left';
  }
  // The stats in a row (a new row where one would run past the side).
  const stats = () => {
    y += 170; let x = X;
    for (const [n, label] of v.stats) {
      c.font = font(120, 900); const w1 = c.measureText(String(n)).width; spaced(c, 3); c.font = font(34, 400); const w2 = c.measureText(label.toUpperCase()).width; spaced(c, 0);
      const w = Math.max(w1, w2);
      if (x > X && x + w > W - X) { x = X; y += 190; }
      c.fillStyle = '#ffffff'; c.font = font(120, 900); c.fillText(String(n), x, y);
      spaced(c, 3); c.font = font(34, 400); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText(label.toUpperCase(), x, y + 56); spaced(c, 0);
      x += w + 70;
    }
    y += 60;
  };
  if (v.stats?.length && !v.type) stats();
  if (v.chips?.length) {
    y += 60; let x = X;
    for (const chip of [...v.chips, ...(v.more ? [v.more] : [])]) {
      c.font = font(40, 600); const w = c.measureText(chip).width + 64;
      if (x > X && x + w > W - X) { x = X; y += 92; }
      roundRect(c, x, y, Math.min(w, MAXW), 74, 37);
      c.fillStyle = 'rgba(242,193,78,0.14)'; c.fill(); c.strokeStyle = 'rgba(242,193,78,0.45)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#f7dc96'; fit(c, font, chip, 40, 600, MAXW - 64); c.fillText(chip, x + 32, y + 51);
      x += w + 18;
    }
    y += 74;
  }
  if (v.type) { y += 90; kick(t('You are')); y += 130; c.font = font(130, 900); for (const l of wrap(c, v.type, MAXW)) { typeText(c, l, X, y, 130, font, MAXW); y += 136; } }
  if (v.line) { y += 24; para(v.line, 50, 400, 'rgba(255,255,255,0.85)', 1.35); }
  if (v.stats?.length && v.type) { y += 40; stats(); }
  if (v.foot) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.font = font(42, 400); c.fillText(v.foot, X, H - 260); }
  // The picture's own foot: the story's title and the site.
  c.fillStyle = 'rgba(255,255,255,0.85)'; fit(c, font, t('My {year} in CM', { year: YEAR }), 40, 600, W / 2); c.fillText(t('My {year} in CM', { year: YEAR }), X, H - 110);
  c.fillStyle = GREEN; c.font = font(44, 700); c.textAlign = 'right'; c.fillText(SITE, W - X, H - 110); c.textAlign = 'left';
  return canvas;
}
