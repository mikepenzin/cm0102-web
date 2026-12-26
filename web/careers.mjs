// The careers of the Career diary in the account (docs/superpowers/specs/2026-12-22-career-diary-design.md, "Where it is
// kept"; diarybook.js is the page's side, diary.js the record, careerfiles.mjs what an account's end does with them):
//   careers/<google id>/<career id>.json    one career, its record itself, so a note changes one small file
//   GET /api/careers          { account, since, careers: [{ id, etag, size }] }
//   GET /api/careers/<id>     { account, etag, career } the record as it is stored
//   PUT /api/careers/<id>     x-base-etag: the version it was made from, or none; → { etag }. 409 changed (another
//                             device wrote: read and merge again) or newer (a newer page's record is there, or was sent
//                             to an older server); 413 with why: career, careers or account; 400 for no career
// A removal is a PUT of what is left of the career, so there is no DELETE. For an account with Cloud Saves (cloud.mjs
// asks that), a Club Legend while the diary is early. since: when the account was made, so that a browser which knew an
// account of the same person before its deletion does not send its careers up again.
//
// The switch (on; server.mjs CM_DIARY_SYNC=on) is off unless set: all of these then answer 404 { off: true }, and the
// page keeps the diary in its browser. The preview and the live site share one store.
import { MAX_ACCOUNT, MAX_CAREER, MAX_CAREERS, MAX_REMOVED, VERSION, bytesOf, cleanCareer, isRemoved, validId } from './diary.js';
import { careersCount, careersPrefix } from './careerfiles.mjs';

const FEATURE = 'career-diary';
// The store's list writes an ETag as XML does, its other answers in quotes: one form for both, so the page can compare.
const etagOf = (e) => `"${String(e ?? '').replace(/&quot;|&#34;|"/g, '')}"`;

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

// idOf(sub): the account's id on the page; sinceOf(sub): its record's created; hasAccount(sub): whether it is there now,
// read fresh; levelOf(user): its level; isAdmin(user); isTester(user), a promise; early: early.mjs's, or null.
export function createCareers({ s3, on = false, idOf, sinceOf = async () => null, hasAccount = async () => true, levelOf = async () => 'free', isAdmin = () => false, isTester = async () => false,
  early = null, now = () => Date.now(), log = () => {} }) {
  const keyOf = (sub, id) => `${careersPrefix(sub)}${id}.json`;
  // An admin's and a tester's only until it is released, then a Club Legend's while it is early, also before the site knows the feature at
  // all (features.js).
  async function allowed(user) {
    const level = await levelOf(user).catch(() => 'free');
    return early ? early.allows(FEATURE, { level, admin: isAdmin(user), tester: await isTester(user) }) : level === 'legend';
  }

  async function put(req, res, user, id) {
    const no = (status, body) => { req.resume(); send(res, status, body); };
    if (req.headers['x-cm-account'] !== idOf(user.sub)) return no(403, { error: 'another account' });
    const base = req.headers['x-base-etag'];
    if (!base) return no(409, { error: 'changed' });
    if (Number(req.headers['content-length']) > MAX_CAREER) return no(413, { error: 'the career is too big', why: 'career' });   // before it is read: the connection stays
    let rec;
    try {
      const sent = JSON.parse((await readBody(req, MAX_CAREER)).toString());
      if (Number.isInteger(sent?.v) && sent.v > VERSION) return send(res, 409, { error: 'newer' });      // never cut to what is known here
      rec = cleanCareer(sent);
    } catch (e) { return e.status === 413 ? no(413, { error: 'the career is too big', why: 'career' }) : send(res, 400, { error: 'not a career' }); }
    if (rec.id !== id) return send(res, 400, { error: 'not this career' });
    const size = bytesOf(rec), key = keyOf(user.sub, id);
    if (size > MAX_CAREER) return send(res, 413, { error: 'the career is too big', why: 'career' });
    if (base !== 'none') {
      const there = await s3.getWithEtag(key);
      if (!there || etagOf(there.etag) !== etagOf(base)) return send(res, 409, { error: 'changed' });
      let v = 0;
      try { v = JSON.parse(there.body.toString()).v; } catch { /* damaged: written over */ }
      if (v > rec.v) return send(res, 409, { error: 'newer' });
    }
    // The limits: what is already kept can always shrink or be removed.
    const all = await s3.list(careersPrefix(user.sub)), was = all.find((o) => o.key === key);
    if (size > (was?.size ?? 0) && all.reduce((n, o) => n + o.size, size - (was?.size ?? 0)) > MAX_ACCOUNT) return send(res, 413, { error: 'the account\'s diary is full', why: 'account' });
    // Removed careers have a limit of their own; they are told apart (read) only once it matters.
    if (!was && (all.length >= MAX_CAREERS + MAX_REMOVED || (!isRemoved(rec) && all.length >= MAX_CAREERS && await careersCount(s3, user.sub) >= MAX_CAREERS))) {
      return send(res, 413, { error: `the account keeps ${MAX_CAREERS} careers at most`, why: 'careers' });
    }
    // Written by the store only over the version the page merged with, or only while there is none.
    const etag = await s3.put(key, Buffer.from(JSON.stringify(rec)), { type: 'application/json', ...(base === 'none' ? { ifAbsent: true } : { ifMatch: base }) });
    if (!etag) return send(res, 409, { error: 'changed' });
    // The account deleted while this was written: it goes too. A deletion after this check finds it in the list.
    if (!(await hasAccount(user.sub).catch(() => true))) {
      await s3.delete(key);
      log('careers: one dropped: its account was deleted meanwhile');
      return send(res, 401, { error: 'not signed in' });
    }
    send(res, 200, { etag: etagOf(etag) });
  }

  return {
    // /api/careers and /api/careers/<id> of a signed-in account with Cloud Saves (cloud.mjs).
    async handle(req, res, url, user) {
      const id = url.pathname === '/api/careers' ? null : url.pathname.slice('/api/careers/'.length);
      const no = (status, body) => { req.resume(); send(res, status, body); };
      // Of a diary not released yet nobody is told, but an admin and a tester.
      if (!isAdmin(user) && (await early?.hidden?.())?.includes(FEATURE) && !await isTester(user)) return no(403, { error: 'not possible' });
      if (!on) return no(404, { error: 'the diary is not kept in the account yet', off: true });
      if (id !== null && !validId(id)) return no(400, { error: 'not a career\'s id' });
      if (!(await allowed(user))) return no(403, { error: 'the Career diary is for Club Legends for now' });
      if (req.method === 'PUT' && id) return put(req, res, user, id);
      if (req.method !== 'GET') return no(405, { error: 'GET, or PUT of a career' });
      const account = idOf(user.sub);
      if (id) {
        const there = await s3.getWithEtag(keyOf(user.sub, id));
        let career = null;
        try { career = there && JSON.parse(there.body.toString()); } catch { log('careers: a stored one is no JSON'); }
        return send(res, there ? 200 : 404, there ? { account, etag: etagOf(there.etag), career } : { error: 'no such career' });
      }
      const careers = (await s3.list(careersPrefix(user.sub))).map((o) => ({ id: o.key.slice(careersPrefix(user.sub).length).replace(/\.json$/, ''), etag: etagOf(o.etag), size: o.size }));
      send(res, 200, { account, since: await sinceOf(user.sub), careers: careers.filter((c) => validId(c.id)) });
    },
  };
}
