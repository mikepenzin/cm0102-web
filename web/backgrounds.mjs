// The background pictures (docs/superpowers/specs/2026-12-03-own-backgrounds-design.md): sets of pictures that the admin
// offers to every player as the game's backgrounds (Settings, Backgrounds), and a Club Legend's own pictures,
// kept with their Cloud Saves. The server does not read a picture: the admin page and the page make the JPEGs in the
// browser (a canvas), and the server checks only that it is a JPEG of its size.
//
// The store holds:
//   backgrounds/index.json                          { sets: [{ id, name, published, added, pictures: [{ id, w, h, size }] }] }
//   backgrounds/sets/<set>/<pic>.jpg                a picture of a set, at most 2560 px wide
//   backgrounds/sets/<set>/<pic>.thumb.jpg          its thumbnail (240x150)
//   backgrounds/users/<sub>/<pic>.jpg               a Club Legend's own picture (no index: the folder is the list)
//   backgrounds/users/<sub>/deleted.json            { ids: [...] } the pictures they deleted, newest last (at most
//                                                   MAX_DELETED): another device's copy of one is deleted, not sent up again
// A player's download goes straight from the store where it can (?direct=get: a signed link), else through this server.
// The own pictures are Cloud Saves data: they go with the account (cloud.mjs dropCloudFiles) and at the end of Cloud
// Saves (cloudend.mjs).
import { randomBytes } from 'node:crypto';

export const MAX_SETS_PICTURE = 8 << 20;           // a picture of a set, as the admin page makes it (2560 px wide, JPEG 0.88)
export const MAX_THUMB = 200 << 10;
export const MAX_OWN_PICTURE = 2 << 20;            // a Club Legend's picture (the page crops it to 1600x1000 or less, ~300 KB)
export const MAX_OWN_PICTURES = 12;                // a Club Legend's pictures
export const MAX_SET_PICTURES = 40;                // the pictures of a set
const INDEX = 'backgrounds/index.json';
const setPrefix = (set) => `backgrounds/sets/${set}/`;
const picKey = (set, pic) => `${setPrefix(set)}${pic}.jpg`, thumbKey = (set, pic) => `${setPrefix(set)}${pic}.thumb.jpg`;
const userPrefix = (sub) => `backgrounds/users/${sub}/`;
const ownKey = (sub, pic) => `${userPrefix(sub)}${pic}.jpg`;
const deletedKey = (sub) => `${userPrefix(sub)}deleted.json`;
export const MAX_DELETED = 500;
const validId = (id) => typeof id === 'string' && /^[0-9a-f]{16}$/.test(id);
const isJpeg = (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(body === undefined ? '' : JSON.stringify(body));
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
const readJson = async (req) => { try { return JSON.parse((await readBody(req, 16 << 10)).toString() || '{}'); } catch (e) { if (e.status) throw e; return null; } };
// A JPEG of at most limit bytes from the request, or why not ({ status, error }).
async function readJpeg(req, limit, what) {
  const tooLarge = { status: 413, error: `${what} may be ${limit >= 1 << 20 ? `${limit >> 20} MB` : `${limit >> 10} KB`} at most` };
  if (Number(req.headers['content-length']) > limit) { req.resume(); return tooLarge; }
  let body;
  try { body = await readBody(req, limit); } catch (e) { if (e.status === 413) { req.resume(); return tooLarge; } throw e; }
  if (!isJpeg(body)) return { status: 400, error: `${what} must be a JPEG` };
  return { body };
}
// A set's name as the admin gives it: 1 to 60 letters, without control characters.
export function setName(v) {
  const name = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim() : '';
  return name.length >= 1 && name.length <= 60 ? name : null;
}
const size = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 4000 ? n : null; };

// presign(method, key, opts) and isDirect(): as library.mjs. userOf(req): the account signed in on the request, or null;
// levelOf(user): its level (levels.mjs); isAdmin(req): whether the request is the admin's (an admin account or the token),
// who sees the sets not yet published and has a Club Legend's pictures.
export function createBackgrounds({ s3, presign = (m, k, o) => s3.presign?.(m, k, o), isDirect = () => false, log = () => {},
  userOf = () => null, levelOf = async () => 'free', isAdmin = () => false }) {
  let cache = null, cachedAt = 0;
  async function index(fresh = false) {
    if (!fresh && cache && Date.now() - cachedAt < 30000) return cache;
    const buf = await s3.getBuffer(INDEX);
    cache = buf ? JSON.parse(buf.toString()) : { sets: [] };
    cachedAt = Date.now();
    return cache;
  }
  async function writeIndex(ix) {
    await s3.put(INDEX, Buffer.from(JSON.stringify(ix)), { type: 'application/json' });
    cache = ix;
    cachedAt = Date.now();
  }
  // The admin's changes of the index one after another (the admin page sends pictures one at a time, but two tabs may not).
  let queue = Promise.resolve();
  const changing = (fn) => { const run = queue.then(fn, fn); queue = run.catch(() => {}); return run; };
  const newest = (sets) => [...sets].sort((a, b) => String(b.added).localeCompare(String(a.added)));

  // A file of the store to the page: a signed link (?direct=get) or its bytes.
  async function sendFile(res, url, key, cacheControl) {
    if (url.searchParams.get('direct') === 'get') {
      send(res, 200, isDirect() ? { direct: true, url: presign('GET', key).url } : { direct: false });
      return;
    }
    const r = await s3.get(key);
    if (!r) { send(res, 404, { error: 'no such picture' }); return; }
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': r.headers['content-length'], 'Cache-Control': cacheControl });
    r.pipe(res);
  }

  // For everyone: GET /api/backgrounds, the published sets; GET /api/backgrounds/sets/<set>/<pic>.jpg (.thumb.jpg), a
  // picture. A Club Legend's own: /api/backgrounds/mine (GET the list), /api/backgrounds/mine/<pic> (GET, PUT, DELETE).
  async function handle(req, res, url) {
    const path = url.pathname, method = req.method;
    const parts = path.slice('/api/backgrounds'.length).split('/').filter(Boolean);
    if (parts[0] === 'mine') { await mine(req, res, url, parts[1]); return; }
    if (method !== 'GET' && method !== 'HEAD') { req.resume(); send(res, 405, { error: 'GET only' }); return; }
    if (!parts.length) {
      const sets = newest((await index()).sets).filter((s) => s.published && s.pictures.length);
      send(res, 200, { sets: sets.map((s) => ({ id: s.id, name: s.name, pictures: s.pictures.map(({ id, w, h }) => ({ id, w, h })) })) });
      return;
    }
    const m = parts.length === 3 && parts[0] === 'sets' ? /^([0-9a-f]{16})(\.thumb)?\.jpg$/.exec(parts[2]) : null;
    const set = m && validId(parts[1]) ? (await index()).sets.find((s) => s.id === parts[1]) : null;
    const admin = set && !set.published ? await isAdmin(req) : false;
    if (!set || (!set.published && !admin) || !set.pictures.some((p) => p.id === m[1])) { send(res, 404, { error: 'no such picture' }); return; }
    // A picture's id never changes its bytes (the admin page gives each upload a new one): a week in the browser's
    // cache; one of a set not yet published only in the admin's.
    await sendFile(res, url, m[2] ? thumbKey(set.id, m[1]) : picKey(set.id, m[1]), set.published ? 'public, max-age=604800' : 'private, max-age=604800');
  }

  // A Club Legend's own pictures: signed in (401), a Club Legend or the admin (403); a change only from this site's page.
  async function mine(req, res, url, pic) {
    const method = req.method;
    if (method !== 'GET' && method !== 'HEAD') {
      const from = req.headers.origin;
      if (req.headers['x-cm'] !== '1' || (from && new URL(from).host !== req.headers.host)) { req.resume(); send(res, 403, { error: 'not from this site' }); return; }
    }
    const user = await userOf(req);             // cloud.mjs liveUserOf: a deleted account's session is none
    if (!user) { req.resume(); send(res, 401, { error: 'not signed in' }); return; }
    // The account the page's round is for (X-CM-Account, its email): the browser's cookie is one for all its tabs, so
    // another tab may have signed in to another account since that round began. Then nothing is kept, sent or deleted
    // (docs/cm0102-web-re-review-2026-12-05.md, R7). A page of before this header names none.
    let named = req.headers['x-cm-account'];
    try { named = named ? decodeURIComponent(named) : named; } catch { /* as sent */ }
    if (named && named.toLowerCase() !== String(user.email ?? '').toLowerCase()) { req.resume(); send(res, 409, { error: 'another account is signed in now' }); return; }
    if (!await isAdmin(req) && await levelOf(user).catch(() => 'free') !== 'legend') { req.resume(); send(res, 403, { error: 'Club Legends only' }); return; }
    const own = async () => (await s3.list(userPrefix(user.sub))).filter((o) => /\/[0-9a-f]{16}\.jpg$/.test(o.key))
      .map((o) => ({ id: o.key.slice(-20, -4), size: o.size, added: o.modified })).sort((a, b) => String(a.added).localeCompare(String(b.added)));
    const deleted = async () => { try { const ids = JSON.parse((await s3.getBuffer(deletedKey(user.sub)))?.toString() || '{}').ids; return Array.isArray(ids) ? ids.filter(validId) : []; } catch { return []; } };
    if (pic === undefined) {
      if (method !== 'GET') { req.resume(); send(res, 405, { error: 'GET only' }); return; }
      send(res, 200, { pictures: await own(), deleted: await deleted() });
      return;
    }
    if (!validId(pic)) { req.resume(); send(res, 400, { error: 'a picture id: 16 hex digits' }); return; }
    if (method === 'GET' || method === 'HEAD') { await sendFile(res, url, ownKey(user.sub, pic), 'private, no-cache'); return; }
    if (method === 'PUT') {
      const { body, status, error } = await readJpeg(req, MAX_OWN_PICTURE, 'a picture');
      if (error) { send(res, status, { error }); return; }
      // A picture deleted on another device: gone (the page deletes its copy).
      if ((await deleted()).includes(pic)) { send(res, 410, { error: 'deleted' }); return; }
      const pictures = await own();
      if (!pictures.some((p) => p.id === pic) && pictures.length >= MAX_OWN_PICTURES) { send(res, 409, { error: `at most ${MAX_OWN_PICTURES} pictures` }); return; }
      await s3.put(ownKey(user.sub, pic), body, { type: 'image/jpeg' });
      send(res, 200, { id: pic, size: body.length });
      return;
    }
    if (method === 'DELETE') {
      req.resume();
      await changing(async () => {
        const ids = (await deleted()).filter((id) => id !== pic);
        await s3.put(deletedKey(user.sub), Buffer.from(JSON.stringify({ ids: [...ids, pic].slice(-MAX_DELETED) })), { type: 'application/json' });
      });
      await s3.delete(ownKey(user.sub, pic));
      send(res, 200, { deleted: true });
      return;
    }
    req.resume();
    send(res, 405, { error: 'GET, PUT or DELETE' });
  }

  // For the admin (server.mjs checks who asks): GET /api/admin/backgrounds, every set; POST { name } makes a set (not
  // published); PATCH /<set> { name, published }; DELETE /<set>; PUT /<set>/pictures/<pic>?w=&h= a picture, PUT
  // /<set>/pictures/<pic>/thumb its thumbnail; DELETE /<set>/pictures/<pic>.
  async function admin(req, res, url) {
    const parts = url.pathname.slice('/api/admin/backgrounds'.length).split('/').filter(Boolean);
    const [id, what, pic, thumb] = parts, method = req.method;
    if (!id) {
      if (method === 'GET') { const ix = await index(true); send(res, 200, { ...ix, sets: newest(ix.sets) }); return; }
      if (method !== 'POST') { req.resume(); send(res, 405, { error: 'GET or POST' }); return; }
      const name = setName((await readJson(req))?.name);
      if (!name) { send(res, 400, { error: 'a name of 1 to 60 letters' }); return; }
      const set = { id: randomBytes(8).toString('hex'), name, published: false, added: new Date().toISOString(), pictures: [] };
      await changing(async () => { const ix = await index(true); await writeIndex({ ...ix, sets: [...ix.sets, set] }); });
      log(`backgrounds: set ${name} made`);
      send(res, 201, set);
      return;
    }
    if (!validId(id)) { req.resume(); send(res, 400, { error: 'not a set id' }); return; }
    const find = async () => (await index(true)).sets.find((s) => s.id === id);
    if (!await find()) { req.resume(); send(res, 404, { error: 'no such set' }); return; }
    const change = (fn) => changing(async () => {
      const ix = await index(true), set = ix.sets.find((s) => s.id === id);
      if (!set) return null;
      const next = fn(set);
      await writeIndex({ ...ix, sets: ix.sets.map((s) => (s.id === id ? next : s)) });
      return next;
    });
    if (!what) {
      if (method === 'PATCH') {
        const body = await readJson(req);
        const name = body?.name === undefined ? undefined : setName(body.name);
        if (name === null) { send(res, 400, { error: 'a name of 1 to 60 letters' }); return; }
        if (body?.published !== undefined && typeof body.published !== 'boolean') { send(res, 400, { error: 'published: true or false' }); return; }
        const set = await change((s) => ({ ...s, ...(name ? { name } : {}), ...(body?.published !== undefined ? { published: body.published } : {}) }));
        if (body?.published !== undefined) log(`backgrounds: set ${set.name} ${set.published ? 'published' : 'no longer published'}`);
        send(res, 200, set);
        return;
      }
      if (method === 'DELETE') {
        req.resume();
        let gone = null;
        await changing(async () => {
          const ix = await index(true);
          gone = ix.sets.find((s) => s.id === id);
          await writeIndex({ ...ix, sets: ix.sets.filter((s) => s.id !== id) });
        });
        for (const o of await s3.list(setPrefix(id))) await s3.delete(o.key);
        if (gone) log(`backgrounds: set ${gone.name} removed`);
        send(res, 200, { deleted: true });
        return;
      }
      req.resume();
      send(res, 405, { error: 'PATCH or DELETE' });
      return;
    }
    if (what !== 'pictures' || !validId(pic) || (thumb !== undefined && (thumb !== 'thumb' || parts.length > 4))) { req.resume(); send(res, 404, { error: 'not found' }); return; }
    if (thumb && method === 'PUT') {
      if (!(await find()).pictures.some((p) => p.id === pic)) { req.resume(); send(res, 404, { error: 'no such picture in the set: send the picture first' }); return; }
      const { body, status, error } = await readJpeg(req, MAX_THUMB, 'a thumbnail');
      if (error) { send(res, status, { error }); return; }
      await s3.put(thumbKey(id, pic), body, { type: 'image/jpeg' });
      send(res, 200, { id: pic, size: body.length });
      return;
    }
    if (!thumb && method === 'PUT') {
      const w = size(url.searchParams.get('w')), h = size(url.searchParams.get('h'));
      if (!w || !h) { req.resume(); send(res, 400, { error: 'w and h: the picture\'s width and height, 1 to 4000' }); return; }
      const { body, status, error } = await readJpeg(req, MAX_SETS_PICTURE, 'a picture');
      if (error) { send(res, status, { error }); return; }
      const set = await find();
      if (!set.pictures.some((p) => p.id === pic) && set.pictures.length >= MAX_SET_PICTURES) { send(res, 409, { error: `at most ${MAX_SET_PICTURES} pictures in a set` }); return; }
      await s3.put(picKey(id, pic), body, { type: 'image/jpeg' });
      const entry = { id: pic, w, h, size: body.length };
      const after = await change((s) => {
        const had = s.pictures.some((p) => p.id === pic);
        return { ...s, pictures: had ? s.pictures.map((p) => (p.id === pic ? entry : p)) : [...s.pictures, entry] };
      });
      if (after.pictures.length > MAX_SET_PICTURES) {     // two uploads at once past the cap: this one goes again
        await change((s) => ({ ...s, pictures: s.pictures.filter((p) => p.id !== pic) }));
        await s3.delete(picKey(id, pic));
        send(res, 409, { error: `at most ${MAX_SET_PICTURES} pictures in a set` });
        return;
      }
      send(res, 200, entry);
      return;
    }
    if (!thumb && method === 'DELETE') {
      req.resume();
      await change((s) => ({ ...s, pictures: s.pictures.filter((p) => p.id !== pic) }));
      await s3.delete(picKey(id, pic));
      await s3.delete(thumbKey(id, pic));
      send(res, 200, { deleted: true });
      return;
    }
    req.resume();
    send(res, 405, { error: 'PUT or DELETE' });
  }

  return { handle, admin, index };
}
