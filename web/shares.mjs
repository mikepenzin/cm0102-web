// The share links of the Season review (review.js, docs/superpowers/specs/2026-12-03-season-review-design.md, "Share"),
// and of a career in the Career diary (diarycard.js, 2026-12-22-career-diary-design.md, section 7):
// as a song shared from Spotify, a season goes out as a few lines of text and a link, and the app it goes to (WhatsApp,
// X, Discord, iMessage, Reddit) draws the season's picture from that link. The page makes the picture (a canvas, JPEG)
// and sends it with its title and text; anyone with the link sees it.
//
// The store holds:
//   shares/<id>.jpg              the picture (1200x675, as review.js draws it)
//   shares/<id>.json             { title, text, lang, at, sub }
//   shares/users/<sub>/<ms>-<id> an account's share (ms: its time, 13 digits, so a list is oldest first; empty for a
//                                season, the word "career" for a career: the list's size tells them apart). One
//                                object per share, never a shared index: two shares at once cannot lose each other, and
//                                the account's deletion finds them all. At most MAX_KEPT of a kind: its oldest go.
//   shares/users/<sub>.json      { ids: [{ id, at }] } the first days' index (read, never written; gone with the account)
// POST /api/shares?title=&text=&lang=[&kind=career]  the JPEG as the body, a signed-in account (a Club Legend while
//                                      Season review, or for a career the Career diary, is early) → { id, url }
// GET  /s/<id>                         the page of the link: the picture, the text, a button to the game, and the tags
//                                      (Open Graph, Twitter) the apps read for the preview
// GET  /s/<id>.jpg                     the picture (cached 5 minutes, as the page: a deleted share is gone soon after)
// The shares are an account's: they go with it (forget, cloud.mjs onAccountDeleted).
import { randomBytes } from 'node:crypto';

export const MAX_PICTURE = 600 << 10;             // the picture: 1200x675 at JPEG 0.9 is about 150 KB
export const MAX_KEPT = 100;                      // an account's shares of a kind kept; a newer one removes the oldest
export const MAX_A_DAY = 30;                      // an account's new shares in 24 hours, both kinds together
const SEASON = { feature: 'season-review', name: 'Season review' }, CAREER = { feature: 'career-diary', name: 'The career diary', word: 'career' };
const validId = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);
const isJpeg = (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
const legacyKey = (sub) => `shares/users/${sub}.json`;
const ownerPrefix = (sub) => `shares/users/${sub}/`;
const ownerKey = (sub, ms, id) => `${ownerPrefix(sub)}${String(ms).padStart(13, '0')}-${id}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// A line of text as the page gives it: control characters out (a line break stays in the text), at most max letters.
const clean = (v, max, lines = false) => {
  const s = String(v ?? '').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, '').trim();
  return s.length >= 1 && s.length <= max ? s : null;
};

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readBody(req, limit) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > limit) throw Object.assign(new Error('too large'), { status: 413 });
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

// The page of a link: the apps read its tags; a person sees the picture and the way to the game.
export function sharePage({ id, title, text, lang }, site) {
  const image = `${site}/s/${id}.jpg`, url = `${site}/s/${id}`;
  const description = text.split('\n')[0];
  return `<!doctype html>
<html lang="${esc(lang || 'en')}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="CM 01/02">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<style>
  :root { color-scheme: dark; }
  body { margin: 0; background: #0d1117; color: #e6edf3; font: 16px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 760px; margin: 0 auto; padding: 24px 16px 40px; }
  img { width: 100%; height: auto; border-radius: 12px; display: block; }
  p { white-space: pre-line; margin: 16px 0; }
  a.play { display: inline-block; background: #2ea043; color: #fff; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 8px; }
</style>
</head>
<body>
<main>
<img src="/s/${id}.jpg" width="1200" height="675" alt="${esc(title)}">
<p>${esc(text)}</p>
<a class="play" href="/">Play Championship Manager 01/02 in your browser</a>
</main>
</body>
</html>
`;
}

// userOf(req): the account signed in on the request, or null (cloud.mjs liveUserOf: only while the account is there; a
// promise or not); hasAccount(sub): whether the account is there now, read fresh; levelOf(user): its level (levels.mjs);
// early: early.mjs's (the day of Season review), or null; site(): the site's address for the links
// ('https://cm0102.app'), else the request's.
export function createShares({ s3, userOf = () => null, hasAccount = async () => true, levelOf = async () => 'free', isAdmin = () => false, isTester = async () => false, early = null,
  site = () => '', log = () => {}, now = () => Date.now() }) {
  const siteOf = (req) => (site() || `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers.host}`).replace(/\/+$/, '');
  // An account's shares, oldest first: [{ id, ms, career, key }] (key: its own object; null for one of the first days' index).
  async function listOf(sub) {
    const out = [];
    for (const o of await s3.list(ownerPrefix(sub))) {
      const m = /\/(\d{13})-([0-9a-f]{16})$/.exec(o.key);
      if (m) out.push({ id: m[2], ms: Number(m[1]), career: o.size > 0, key: o.key });
    }
    const buf = await s3.getBuffer(legacyKey(sub));
    try { for (const x of buf ? JSON.parse(buf.toString()).ids ?? [] : []) if (validId(x.id)) out.push({ id: x.id, ms: Date.parse(x.at) || 0, career: false, key: null }); } catch { /* none */ }
    return out.sort((a, b) => a.ms - b.ms);
  }
  // One account's turns, one after another (R2): fn runs once the one before has ended, whatever its end.
  const turns = new Map();
  function inTurn(sub, fn) {
    const run = (turns.get(sub) ?? Promise.resolve()).then(fn, fn);
    const tail = run.catch(() => {});
    turns.set(sub, tail);
    tail.then(() => { if (turns.get(sub) === tail) turns.delete(sub); });
    return run;
  }
  async function drop(share) {
    await s3.delete(`shares/${share.id}.jpg`);
    await s3.delete(`shares/${share.id}.json`);
    if (share.key) await s3.delete(share.key);
  }
  async function allowed(user, { feature, name }) {
    if (!user) return { status: 401, error: 'sign in to share a link' };
    // A career is a Club Legend's also while this server's features.js does not know the diary yet.
    const level = await levelOf(user).catch(() => 'free');
    if (early?.features?.some((f) => f.key === feature) ? await early.allows(feature, { level, admin: isAdmin(user), tester: await isTester(user) }) : feature !== CAREER.feature || level === 'legend') return null;
    // Of a feature not released yet nobody is told.
    return (await early?.hidden())?.includes(feature) ? { status: 403, error: 'not possible' } : { status: 403, error: `${name} is for Club Legends for now` };
  }

  async function create(req, res, url) {
    // A change from this site's page only (as cloud.mjs): its header, and the Origin of this site when the browser names one.
    const from = req.headers.origin;
    let fromHost = null;
    try { fromHost = from ? new URL(from).host : null; } catch { fromHost = 'bad'; }
    if (req.headers['x-cm'] !== '1' || (from && fromHost !== req.headers.host)) { req.resume(); send(res, 403, { error: 'not from this site' }); return; }
    const user = await userOf(req), kind = url.searchParams.get('kind') === 'career' ? CAREER : SEASON;
    const no = await allowed(user, kind);
    if (no) { req.resume(); send(res, no.status, { error: no.error }); return; }
    const title = clean(url.searchParams.get('title'), 120), text = clean(url.searchParams.get('text'), 600, true);
    const lang = /^[a-z]{2}$/.test(url.searchParams.get('lang') ?? '') ? url.searchParams.get('lang') : 'en';
    if (!title || !text) { req.resume(); send(res, 400, { error: 'title (1 to 120 letters) and text (1 to 600) are needed' }); return; }
    if (Number(req.headers['content-length']) > MAX_PICTURE) { req.resume(); send(res, 413, { error: `the picture may be ${MAX_PICTURE >> 10} KB at most` }); return; }
    let body;
    try { body = await readBody(req, MAX_PICTURE); } catch (e) {
      if (e.status === 413) { req.resume(); send(res, 413, { error: `the picture may be ${MAX_PICTURE >> 10} KB at most` }); return; }
      throw e;
    }
    if (!isJpeg(body)) { send(res, 400, { error: 'the picture must be a JPEG' }); return; }
    // The count of the day and the owner's object, one share of an account at a time on this server: the next one
    // counts this one (docs/cm0102-web-re-review-2026-12-05.md, R2). The owner's object first: a share is never in the
    // store without it, so the account's deletion always finds it.
    const id = randomBytes(8).toString('hex');
    let ms, mine;
    const full = await inTurn(user.sub, async () => {
      mine = await listOf(user.sub);
      if (mine.filter((x) => now() - x.ms < 86400e3).length >= MAX_A_DAY) return true;
      ms = now();
      await s3.put(ownerKey(user.sub, ms, id), Buffer.from(kind.word ?? ''), { type: 'application/octet-stream' });
      return false;
    });
    if (full) {
      send(res, 429, { error: `at most ${MAX_A_DAY} shares a day: try again tomorrow` });
      return;
    }
    const at = new Date(ms).toISOString();
    await s3.put(`shares/${id}.jpg`, body, { type: 'image/jpeg' });
    await s3.put(`shares/${id}.json`, Buffer.from(JSON.stringify({ title, text, lang, at, sub: user.sub })), { type: 'application/json' });
    // The account deleted while these were written (its forget may have run before the picture was there): the share
    // goes too. A deletion after this check finds the owner's object, written first, and takes the share with it.
    if (!(await hasAccount(user.sub).catch(() => true))) {
      await drop({ id, key: ownerKey(user.sub, ms, id) });
      log(`shares: ${id} dropped: its account ${user.sub} was deleted meanwhile`);
      send(res, 401, { error: 'not signed in' });
      return;
    }
    const same = mine.filter((x) => x.career === (kind === CAREER));
    for (const old of same.slice(0, Math.max(0, same.length + 1 - MAX_KEPT))) await drop(old);
    log(`shares: ${id} by ${user.sub}`);
    send(res, 200, { id, url: `${siteOf(req)}/s/${id}` });
  }

  return {
    // /api/shares (POST) and /s/<id>, /s/<id>.jpg (GET, HEAD); true when the request was this module's.
    async handle(req, res, url) {
      if (url.pathname === '/api/shares') {
        if (req.method !== 'POST') { req.resume(); send(res, 405, { error: 'POST a picture' }); return true; }
        await create(req, res, url);
        return true;
      }
      const m = /^\/s\/([0-9a-f]{16})(\.jpg)?$/.exec(url.pathname);
      if (!m || !validId(m[1])) return false;
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return true; }
      if (m[2]) {
        const pic = await s3.getBuffer(`shares/${m[1]}.jpg`);
        if (!pic) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('no such picture'); return true; }
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': pic.length, 'Cache-Control': 'public, max-age=300' });   // short: a deleted share goes soon
        res.end(req.method === 'HEAD' ? undefined : pic);
        return true;
      }
      const buf = await s3.getBuffer(`shares/${m[1]}.json`);
      if (!buf) {
        res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<!doctype html><meta charset="utf-8"><title>CM 01/02</title><p>This share is no longer there. <a href="/">Play CM 01/02</a></p>');
        return true;
      }
      const page = sharePage({ id: m[1], ...JSON.parse(buf.toString()) }, siteOf(req));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' });
      res.end(req.method === 'HEAD' ? undefined : page);
      return true;
    },
    // An account deleted (cloud.mjs onAccountDeleted): its shares go with it.
    async forget(sub) {
      for (const x of await listOf(sub)) await drop(x);
      await s3.delete(legacyKey(sub));
    },
  };
}
