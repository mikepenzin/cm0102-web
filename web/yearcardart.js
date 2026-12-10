// The art of "Your 2026 in CM" (yearcard.js on the page, yearlink.mjs on the server: one drawing for both), and the
// figures it is drawn from, as a link carries them (https://cm0102.app/y/2026?d=…). No import: the page passes its i18n,
// the server its tables; a Canvas 2D context from the browser or from @napi-rs/canvas.
//
// The figures (F): { y: 2026, l: language, s: seasons, t: trophies, c: clubs, tw: [trophy names, at most 3], tx: how
// many other trophy names,
// sg: { n: name, f: fee, c: club } | null, sc: { n: name, g: goals, c: club, y: season's year } | null,
// cl: [club names, at most 3] }. Only what the card shows: no save, no account, nothing else.
export const YEAR = 2026;
export const SITE = 'cm0102.app';
export const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
export const PORTRAIT = { width: 1080, height: 1350 };         // the picture to share: whole in a phone's feed and stories
export const WIDE = { width: 1200, height: 630 };              // the link preview (Facebook, X, WhatsApp)
export const MAX_D = 1200;                                     // the longest d a link may carry
const MAX_TEXT = 40, MAX_NUM = 9999, MAX_FEE = 2e9;

export const seasonText = (y) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;

// The figures of a summary (yearcard.js yearSummary).
export function cardFigures(s, lang = 'en') {
  const cut = (v) => String(v ?? '').slice(0, MAX_TEXT);
  return {
    y: YEAR, l: LANGS.includes(lang) ? lang : 'en', s: s.seasons, t: s.trophies.length, c: s.clubs.length,
    tw: [...new Set(s.trophies.map((x) => cut(x.compName)))].slice(0, 3),
    tx: Math.max(0, new Set(s.trophies.map((x) => x.compName)).size - 3),
    sg: s.signing ? { n: cut(s.signing.name), f: Math.round(s.signing.fee), c: cut(s.signing.clubName) } : null,
    sc: s.scorer ? { n: cut(s.scorer.name), g: s.scorer.goals, c: cut(s.scorer.clubName), y: s.scorer.year } : null,
    cl: s.clubs.slice(0, 3).map(cut),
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
    sc = { n: text(o.sc.n), g: int(o.sc.g, 999), c: text(o.sc.c), y: int(o.sc.y, 2200) };
    if (sc.n === null || sc.g === null || sc.c === null || sc.y === null || sc.y < 1900) return null;
  }
  const tx = int(o.tx ?? 0, MAX_NUM);
  if (tx === null) return null;
  return { y: YEAR, l: o.l, s, t, c, tw, tx, sg, sc, cl };
}

// Draws the card on canvas. f: the figures, or null for the plain card (no figures: the title and the site). i18n: {
// t, tn, fee(amount) }; font(size, weight): a CSS font; wide: the link preview's shape, else the portrait one.
export function drawCardArt(canvas, f, { t, tn, fee, font, wide = false }) {
  const { width: W, height: H } = wide ? WIDE : PORTRAIT;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const X = wide ? 64 : 80;
  const fit = (str, size, weight, max) => { let z = size; for (; z > 14; z -= 2) { c.font = font(z, weight); if (c.measureText(str).width <= max) break; } return z; };
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#123826'); g.addColorStop(0.55, '#0a1d15'); g.addColorStop(1, '#2a0d12');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // A few quiet flakes, fixed (the same card each time).
  c.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 46; i++) { const x = (i * 197) % W, y = (i * 331) % H, r = 2 + (i % 4); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  const title = t('My {year} in CM', { year: YEAR });
  const head = t('Championship Manager 01/02').toUpperCase();
  const numbers = f ? [[f.s, tn(f.s, { one: 'season', other: 'seasons' })], [f.t, tn(f.t, { one: 'trophy', other: 'trophies' })],
    [f.c, tn(f.c, { one: 'club', other: 'clubs' })]] : [];
  const lines = [];
  if (f?.tw.length) lines.push([t('Trophies won'), f.tw.join(' · ') + (f.tx ? ` +${f.tx}` : '')]);
  if (f?.sg) lines.push([t('Biggest signing'), t('{name}, {fee}, to {club}', { name: f.sg.n, fee: fee(f.sg.f), club: f.sg.c })]);
  if (f?.sc) lines.push([t('Best scorer of a season'), tn(f.sc.g, { one: '{name}: {n} goal, {club} {season}', other: '{name}: {n} goals, {club} {season}' },
    { name: f.sc.n, club: f.sc.c, season: seasonText(f.sc.y) })]);
  if (f && !lines.length && f.cl.length) lines.push([t('Clubs managed'), f.cl.join(' · ')]);
  const foot = () => {
    c.fillStyle = '#a9bdb2'; c.font = font(wide ? 26 : 30, 400); c.fillText(t('Merry Christmas!'), X, H - (wide ? 44 : 90));
    c.fillStyle = '#35b673'; c.font = font(wide ? 34 : 40, 700); c.textAlign = 'right'; c.fillText(SITE, W - X, H - (wide ? 44 : 90)); c.textAlign = 'left';
  };
  if (!wide) {
    c.fillStyle = '#e3b341'; c.font = font(34, 700); c.fillText(head, X, 130);
    c.fillStyle = '#ffffff'; c.font = font(fit(title, 104, 800, W - 2 * X), 800); c.fillText(title, X, 250);
    const col = (W - 2 * X) / 3;
    numbers.forEach(([n, label], i) => {
      const x = X + i * col;
      c.fillStyle = '#ffffff'; c.font = font(120, 800); c.fillText(String(n), x, 450);
      c.fillStyle = '#b9c6bf'; c.font = font(fit(label.toUpperCase(), 32, 600, col - 20), 600); c.fillText(label.toUpperCase(), x, 500);
    });
    let y = 620;
    for (const [k, v] of lines) {
      c.fillStyle = '#e3b341'; c.font = font(28, 700); c.fillText(k.toUpperCase(), X, y);
      c.fillStyle = '#ffffff'; c.font = font(fit(v, 44, 700, W - 2 * X), 700); c.fillText(v, X, y + 56);
      y += 150;
    }
    if (!f) { c.fillStyle = '#d5e6dc'; c.font = font(fit(t('Championship Manager 01/02, played in the browser'), 40, 400, W - 2 * X), 400);
      c.fillText(t('Championship Manager 01/02, played in the browser'), X, 400); }
    foot();
    return canvas;
  }
  // The link preview: the title and the numbers on the left, the lines on the right.
  const left = 470, right = X + left + 40, rightW = W - right - X;
  c.fillStyle = '#e3b341'; c.font = font(fit(head, 24, 700, left), 700); c.fillText(head, X, 92);
  c.fillStyle = '#ffffff'; c.font = font(fit(title, 76, 800, f ? left : W - 2 * X), 800); c.fillText(title, X, 180);
  if (!f) {
    const sub = t('Championship Manager 01/02, played in the browser');
    c.fillStyle = '#d5e6dc'; c.font = font(fit(sub, 36, 400, W - 2 * X), 400); c.fillText(sub, X, 280);
    foot();
    return canvas;
  }
  const col = left / 3;
  numbers.forEach(([n, label], i) => {
    const x = X + i * col;
    c.fillStyle = '#ffffff'; c.font = font(92, 800); c.fillText(String(n), x, 350);
    c.fillStyle = '#b9c6bf'; c.font = font(fit(label.toUpperCase(), 24, 600, col - 14), 600); c.fillText(label.toUpperCase(), x, 392);
  });
  let y = 110;
  for (const [k, v] of lines) {
    c.fillStyle = '#e3b341'; c.font = font(fit(k.toUpperCase(), 22, 700, rightW), 700); c.fillText(k.toUpperCase(), right, y);
    c.fillStyle = '#ffffff'; c.font = font(fit(v, 34, 700, rightW), 700); c.fillText(v, right, y + 44);
    y += 120;
  }
  foot();
  return canvas;
}
