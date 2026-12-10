// The link of a shared "Your 2026 in CM" card (yearcard.js; web/README.md, "Christmas 2026"): Facebook, X and
// WhatsApp show the player's own card as the link's preview. The link carries only the card's figures
// (yearcardart.js, ?d=…); the server keeps nothing: it draws the picture from the link each time it is asked (with a
// small cache), with the page's own drawing (yearcardart.js drawCardArt) on @napi-rs/canvas and a bundled font.
//
//   GET /y/2026?d=…       a crawler (the apps' preview bots): a small page with the Open Graph and Twitter tags;
//                         a person: sent on to the site (302 /).
//   GET /y/2026.png?d=…   the card, 1200 x 630 PNG. A d that is missing, too long or not as the page writes it: the
//                         plain card (no figures). Over the rate (per address) or without the canvas module: the plain
//                         card from the file yearcard-default.png.
//   POST /api/yearcard/link  the page, as the card is drawn: its figures (JSON) → { url } with k, a keyed hash of d
//                         (the owner, 10 December 2026: only links the site made show names). Checked as /y/2026
//                         checks them; 20 a minute an address; nothing kept, the figures never logged.
// A d without its k, or with a wrong one, is the plain card. No outside fetch, no store, no account.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeFigures, drawCardArt, encodeFigures, LANGS, SITE, YEAR } from './yearcardart.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PNG = join(HERE, 'yearcard-default.png');
const FONT_FAMILY = 'CardSans';
// The bots that read a link's preview. Anything else is a person.
export const CRAWLER = /facebookexternalhit|facebookcatalog|Facebot|Twitterbot|WhatsApp|Slackbot|Discordbot|TelegramBot|LinkedInBot|Pinterest|redditbot|Applebot|SkypeUriPreview|vkShare|Embedly|Googlebot|bingbot|Iframely|MetaInspector|Mastodon/i;
// Bounds for a machine of 512 MB and one shared CPU (review C87): the cache by its bytes, one drawing at a time with at
// most 4 waiting, at most 120 drawings a minute in all (then the plain card), 30 an address (an IPv6 /64 is one), the
// addresses' counts kept 5000 at most, the oldest dropped first.
const CACHE_BYTES = 24 << 20, RATE = 30, RATE_MS = 60000, ALL_RATE = 120, WAITING = 4, ADDRESSES = 5000, LINKS = 20, MAX_BODY = 4096;
// An address's key: an IPv4 as it is (also in its IPv6 form), an IPv6 by its /64.
export function addressKey(a) {
  const s = String(a ?? '').trim().toLowerCase();
  const v4 = /^(?:::ffff:)?(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s);
  if (v4) return v4[1];
  if (!s.includes(':')) return s;
  const [head, tail = ''] = s.split('::');
  const h = head ? head.split(':') : [], tl = s.includes('::') && tail ? tail.split(':') : [];
  const groups = s.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - tl.length)).fill('0'), ...tl] : h;
  return `${groups.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16)).join(':')}::/64`;
}
// The tag of d: an HMAC with a key of its own, derived from the server's secret (CM_SESSION_SECRET), 22 url-safe
// characters (132 bits).
const keyOf = (secret) => createHmac('sha256', String(secret)).update('cm0102 year card link v1').digest();
export const linkTag = (secret, d) => createHmac('sha256', keyOf(secret)).update(String(d)).digest('base64url').slice(0, 22);
// The links' secret: CM_YEARCARD_SECRET, the same on the main site and the preview (a link made on one holds on the
// other), else CM_SESSION_SECRET (which differs between them), else none.
export const yearLinkSecret = (env = process.env) => env.CM_YEARCARD_SECRET || env.CM_SESSION_SECRET || null;
const sameTag = (a, b) => typeof a === 'string' && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// The page's translation tables (i18n-<code>.js), as the server's emails read them.
const tables = { en: {} };
const loaded = Promise.all(LANGS.filter((c) => c !== 'en').map(async (c) => { tables[c] = (await import(`./i18n-${c}.js`)).default ?? {}; }));
const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text);
export const tOf = (lang) => (en, vars) => { const s = (tables[lang] ?? {})[en]; return fill(typeof s === 'string' && s ? s : en, vars); };
export const tnOf = (lang) => (n, forms, vars = {}) => {
  const e = (tables[lang] ?? {})[forms.one];
  let cat = 'other';
  try { cat = new Intl.PluralRules(lang).select(n); } catch { /* other */ }
  const s = e && typeof e === 'object' ? (e[cat] ?? e.other) : (n === 1 ? forms.one : forms.other);
  return fill(s, { ...vars, n });
};
const locale = (lang) => (lang === 'en' ? 'en-GB' : lang);
const feeOf = (lang) => (fee) => new Intl.NumberFormat(locale(lang), { style: 'currency', currency: 'GBP', notation: 'compact',
  currencyDisplay: 'narrowSymbol', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(fee);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The canvas module, loaded once; null when it is not there (the server goes on; the picture is the default file).
let canvasLib;
async function canvas(log) {
  if (canvasLib !== undefined) return canvasLib;
  try {
    const m = await import('@napi-rs/canvas');
    m.GlobalFonts.registerFromPath(join(HERE, 'fonts/DejaVuSans.ttf'), FONT_FAMILY);
    m.GlobalFonts.registerFromPath(join(HERE, 'fonts/DejaVuSans-Bold.ttf'), FONT_FAMILY);
    canvasLib = m;
  } catch (err) {
    log(`yearlink: the canvas module did not load (${err.message}): the link previews show the plain card`);
    canvasLib = null;
  }
  return canvasLib;
}
const font = (size, weight = 400) => `${weight >= 600 ? 'bold' : 'normal'} ${size}px ${FONT_FAMILY}`;

// Draws the card of figures f (null: the plain card) as a PNG, or null without the canvas module.
export async function renderCard(f, { log = () => {}, wide = true } = {}) {
  const lib = await canvas(log);
  if (!lib) return null;
  await loaded;
  const lang = f?.l ?? 'en';
  const c = lib.createCanvas(10, 10);
  drawCardArt(c, f, { t: tOf(lang), tn: tnOf(lang), fee: feeOf(lang), font, wide });
  // encode, not toBuffer: the synchronous one left about 3 MB of native memory a drawing that V8 does not see (120
  // in a row took the process to about 480 MB; review C87).
  return Buffer.from(await c.encode('png'));
}

// The words of the preview (its title and description), in the card's language.
export function previewText(f) {
  const lang = f?.l ?? 'en', t = tOf(lang), tn = tnOf(lang);
  const title = t('My {year} in CM', { year: YEAR });
  if (!f) return { title, description: t('Championship Manager 01/02, played in the browser') };
  const parts = [tn(f.s, { one: '{n} season finished', other: '{n} seasons finished' }), tn(f.t, { one: '{n} trophy won:', other: '{n} trophies won:' }).replace(/\s*:$/, '')];
  return { title, description: `${parts.join(' · ')}. ${t('Championship Manager 01/02, played in the browser')}`, lang };
}

// site(): the site's address ('https://cm0102.app'), else the request's. now(): the clock (the tests'). render(f): the
// PNG of figures f, or null (renderCard; the tests give their own, as for a server without the canvas module).
// secret: the server's (CM_SESSION_SECRET); without one no link is signed, and every card is the plain one.
export function createYearLink({ site = () => '', secret = null, log = () => {}, now = () => Date.now(), defaultPng = null, render = (f) => renderCard(f, { log }) } = {}) {
  const cache = new Map();                          // d -> PNG, the most recent last
  let cacheBytes = 0, drawing = Promise.resolve(), waiting = 0, all = { from: -Infinity, n: 0 };
  const rates = new Map();                          // address -> { from, n }
  const linkRates = new Map();                      // address -> { from, n }, the signing route's
  let fallback = defaultPng;
  const plain = () => { try { fallback ??= readFileSync(DEFAULT_PNG); } catch { fallback = Buffer.alloc(0); } return fallback; };
  const addressOf = (req) => addressKey(req.headers['fly-client-ip'] ?? req.socket?.remoteAddress ?? '');
  // The oldest counts go first (a Map keeps the order of insertion; a count started again moves to the end).
  function prune(map) {
    const t = now();
    for (const [k, r] of map) { if (map.size <= ADDRESSES && t - r.from < RATE_MS) break; if (t - r.from >= RATE_MS || map.size > ADDRESSES) map.delete(k); }
  }
  function count(map, key, max) {
    const t = now();
    const r = map.get(key);
    if (!r || t - r.from >= RATE_MS) { map.delete(key); map.set(key, { from: t, n: 1 }); if (map.size > ADDRESSES) prune(map); return true; }
    return ++r.n <= max;
  }
  const allowed = (req, map = rates, max = RATE) => count(map, addressOf(req), max);
  function allowedAll() {
    const t = now();
    if (t - all.from >= RATE_MS) all = { from: t, n: 0 };
    return ++all.n <= ALL_RATE;
  }
  // One drawing at a time: the next waits for the one before (at most WAITING waiting, else null at once).
  function drawOne(f) {
    if (waiting >= WAITING) return Promise.resolve(null);
    waiting++;
    const run = drawing.then(() => render(f)).catch((err) => { log(`yearlink: the card not drawn: ${err.message}`); return null; })
      .finally(() => { waiting--; });
    drawing = run.catch(() => {});
    return run;
  }
  function keep(d, png) {
    cache.set(d, png);
    cacheBytes += png.length;
    while (cacheBytes > CACHE_BYTES && cache.size > 1) {
      const [k, b] = cache.entries().next().value;
      cache.delete(k);
      cacheBytes -= b.length;
    }
  }
  const json = (res, status, body) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  async function makeLink(req, res) {
    if (req.headers['x-cm'] !== '1') { req.resume(); json(res, 403, { error: 'not from this site' }); return; }
    if (!secret) { req.resume(); json(res, 503, { error: 'no links here' }); return; }
    const chunks = [];
    let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_BODY) { json(res, 413, { error: 'too big' }); return; } chunks.push(c); }
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString()); } catch { json(res, 400, { error: 'not JSON' }); return; }
    let f = null;
    try { f = decodeFigures(encodeFigures(body)); } catch { f = null; }
    if (!f) { json(res, 400, { error: 'not a card' }); return; }
    if (!allowed(req, linkRates, LINKS)) { json(res, 429, { error: 'too many: try again in a minute' }); return; }
    const d = encodeFigures(f);
    log('yearlink: a link made');
    json(res, 200, { url: `${origin(req).replace(/\/+$/, '')}/y/${YEAR}?d=${d}&k=${linkTag(secret, d)}` });
  }
  const origin = (req) => site() || `https://${req.headers.host ?? SITE}`;

  function sendPng(res, buf, cacheable) {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length,
      'Cache-Control': cacheable ? 'public, max-age=86400' : 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' });
    res.end(buf);
  }

  // true when the request was one of these routes.
  async function handle(req, res, url) {
    const path = url.pathname;
    if (path === '/api/yearcard/link') {
      if (req.method !== 'POST') { req.resume(); res.writeHead(405, { Allow: 'POST' }); res.end(); return true; }
      await makeLink(req, res);
      return true;
    }
    if (path !== `/y/${YEAR}` && path !== `/y/${YEAR}.png`) return false;
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); res.end(); return true; }
    const raw = url.searchParams.get('d') ?? '', k = url.searchParams.get('k') ?? '';
    const signedOk = Boolean(secret) && raw.length > 0 && sameTag(k, linkTag(secret, raw));
    const f = signedOk ? decodeFigures(raw) : null;
    const d = f ? raw : '';
    if (path.endsWith('.png')) {
      if (cache.has(d)) { const b = cache.get(d); cache.delete(d); cache.set(d, b); sendPng(res, b, true); return true; }
      if (!allowed(req) || !allowedAll()) { sendPng(res, plain(), false); return true; }
      const png = await drawOne(f);
      if (!png) { sendPng(res, plain(), false); return true; }
      if (!cache.has(d)) keep(d, png);
      sendPng(res, png, true);
      return true;
    }
    // The page: the preview's tags for a bot; a person goes on to the game.
    if (!CRAWLER.test(String(req.headers['user-agent'] ?? ''))) {
      res.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' });
      res.end();
      return true;
    }
    await loaded;
    const base = origin(req).replace(/\/+$/, '');
    const q = d ? `?d=${d}&k=${k}` : '';
    const { title, description } = previewText(f);
    const page = `${base}/y/${YEAR}${q}`, image = `${base}/y/${YEAR}.png${q}`;
    const html = `<!doctype html>
<html lang="${esc(f?.l ?? 'en')}">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CM 01/02">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(page)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
</head>
<body><a href="/">${esc(title)}</a></body>
</html>
`;
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : html);
    return true;
  }
  return { handle,
    // For the tests: the cache and the counts as they are; an address's key; a count noted for an address.
    stats: () => ({ cacheBytes, cacheEntries: cache.size, addresses: rates.size }), keyOf: addressKey, note: (a) => count(rates, addressKey(a), RATE) };
}
