// A local mirror of the live site for the online films (make-online-videos.mjs). Why: hosting needs a member's host
// pass from /api/online/host-pass, and the film makers have no account; a local relay (online.mjs) is the lobby the
// films play on, so the game code is ours and the game ends with the film. Everything else is the live site's: the
// page, the engine and the game files (kept on disk, so the second page and the next run do not download them again).
// Three answers are not the live site's: /api/me (a role from the video-role cookie: "host" is a Club Legend, who
// may host; "member" a Squad Player, Membership and no early access, for the Squad Hub film; anyone else is a free
// player), /api/online/host-pass (signed with this relay's secret) and /files.json (its "online" line is the local relay).
// The member is made up (member@example.com) and has no account on the live site: the mirror sends none of its account's
// calls there. Its Cloud Saves, and every other call of an account (/api/saves, tactics, data sets, the draw, the
// statistics), are refused here (401), as for a session that ended: the page stops its sync and shows nothing of it in
// Squad Hub. What Squad Hub gives a member (the full Scout, Staff, Clubs, a player's tabs) the page decides from /api/me
// alone (scout.js scoutAccess: user.cloud) and reads from the save in the browser, so nothing else is faked for it.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createOnline } from '../online.mjs';
import { signListPass, signPass, signPcPass } from '../onlinepass.mjs';

const SKIP = new Set(['content-encoding', 'content-length', 'transfer-encoding', 'connection', 'keep-alive']);

// pc: { address, arm } names a PC address for joining from the PC game by address (online-pc-address; the film online-pc-address),
// and the host pass then carries a PC pass. Left out, nothing of that is on (the other films).
// localFile(path) → { type, body } for a page file of this checkout that is not a script (index.html: the live site may be a release behind).
export async function startSite({ upstream, cacheDir, localJs = () => null, localFile = () => null, log = () => {}, pc = null }) {
  mkdirSync(cacheDir, { recursive: true });
  const SECRET = 'video-relay-secret';
  const site = http.createServer();
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${site.address().port}`;
  const relay = createOnline({ secret: SECRET, origins: [base], trustProxy: false, log, pc: pc ? { ...pc, proxyProto: false } : null });
  await new Promise((r) => relay.server.listen(0, '127.0.0.1', r));
  const relayBase = `http://127.0.0.1:${relay.server.address().port}`;

  const fetchUp = async (path) => {
    for (let n = 0; ; n++) {
      try { return await fetch(upstream + path, { redirect: 'manual' }); } catch (e) { if (n > 3) throw e; await new Promise((r) => setTimeout(r, 1000 * (n + 1))); }
    }
  };
  // The cache: a request with a query (the game's files and the engine carry their version in it: files.json `v`,
  // `version`) is kept in cacheDir for good; everything else (index.html, the page's scripts and styles, version.json) is
  // kept in a folder of the live site's release (/version.json), so a new release is fetched again and an old page
  // never meets new scripts (the films stopped on a black canvas when index.html was a few days old: 20 December 2026).
  let release = 'unknown';
  try { release = String((await (await fetchUp('/version.json')).json()).release ?? 'unknown').replace(/[^\w.-]/g, '_'); } catch (e) { log(`mirror: no /version.json: ${e.message}`); }
  // No release (the live site's /version.json failed): nothing unversioned is kept across runs, a folder of this run only.
  const unversioned = join(cacheDir, release === 'unknown' ? `run-${process.pid}-${Date.now()}` : `release-${release}`);
  mkdirSync(unversioned, { recursive: true });
  const send = (res, status, headers, body) => { res.writeHead(status, { ...headers, 'content-length': body.length }); res.end(body); };

  site.on('request', async (req, res) => {
    try {
      const url = new URL(req.url, base);
      const role = /(^|;\s*)video-role=(host|member)\b/.exec(req.headers.cookie ?? '')?.[2] ?? 'friend';
      // The member's calls of an account: not to the live site (the library's and the backgrounds' lists are public).
      if (role === 'member' && url.pathname.startsWith('/api/') && url.pathname !== '/api/me'
        && !(req.method === 'GET' && /^\/api\/(library|backgrounds)(\/|$)/.test(url.pathname))) {
        return send(res, 401, { 'content-type': 'application/json' }, Buffer.from(JSON.stringify({ error: 'not signed in (video mirror)' })));
      }
      if (url.pathname === '/api/online/host-pass') {
        return send(res, 200, { 'content-type': 'application/json' }, Buffer.from(JSON.stringify({ pass: signPass(SECRET, 'host'), listPass: signListPass(SECRET, 'host'), ...(pc ? { pcPass: signPcPass(SECRET, 'host') } : {}), expireSeconds: 3600 })));
      }
      if (url.pathname === '/api/me') {
        const up = await fetchUp('/api/me'); const me = await up.json();
        const out = role === 'host'
          ? { ...me, user: { email: 'host@example.com', level: 'legend', cloud: true }, early: { ...(me.early ?? {}), legend: true } }
          : role === 'member'
            ? { ...me, user: { email: 'member@example.com', level: 'squad', cloud: true }, early: { ...(me.early ?? {}), legend: false } }
            : me;
        return send(res, 200, { 'content-type': 'application/json' }, Buffer.from(JSON.stringify(out)));
      }
      if (url.pathname === '/files.json') {
        const up = await fetchUp('/files.json'); const files = await up.json();
        return send(res, 200, { 'content-type': 'application/json', 'cache-control': 'no-store' }, Buffer.from(JSON.stringify({ ...files, online: relayBase })));
      }
      const file = localFile(url.pathname);
      if (file) return send(res, 200, { 'content-type': file.type }, file.body);
      const mine = localJs(url.pathname);
      if (mine) return send(res, 200, { 'content-type': 'text/javascript' }, mine);
      if (url.pathname.startsWith('/api/')) {     // the live site's other answers (a mirror has no session)
        const up = await fetchUp(url.pathname + url.search);
        return send(res, up.status, { 'content-type': up.headers.get('content-type') ?? 'application/json' }, Buffer.from(await up.arrayBuffer()));
      }
      const key = createHash('sha1').update(url.pathname + url.search).digest('hex');
      const f = join(url.search ? cacheDir : unversioned, key);
      if (!existsSync(f + '.h')) {
        const up = await fetchUp(url.pathname + url.search);
        const body = Buffer.from(await up.arrayBuffer());
        if (up.status !== 200) return send(res, up.status, { 'content-type': up.headers.get('content-type') ?? 'text/plain' }, body);
        const headers = {}; up.headers.forEach((v, k) => { if (!SKIP.has(k) && k !== 'set-cookie') headers[k] = v; });
        writeFileSync(f, body); writeFileSync(f + '.h', JSON.stringify(headers));
      }
      const headers = JSON.parse(readFileSync(f + '.h', 'utf8'));
      const body = readFileSync(f);
      const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
      if (range) {
        const a = range[1] === '' ? Math.max(0, body.length - Number(range[2])) : Number(range[1]);
        const b = range[1] === '' || range[2] === '' ? body.length - 1 : Math.min(Number(range[2]), body.length - 1);
        return send(res, 206, { ...headers, 'content-range': `bytes ${a}-${b}/${body.length}` }, body.subarray(a, b + 1));
      }
      send(res, 200, headers, body);
    } catch (e) { log(`mirror: ${req.url}: ${e.message}`); res.writeHead(502); res.end(); }
  });

  return {
    base, relayBase, relay,
    // The open game's code in the local lobby ('' while there is none).
    code: () => { try { return JSON.parse(relay.dump())[0]?.code ?? ''; } catch { return ''; } },
    managers: () => { try { return JSON.parse(relay.dump())[0]?.managers?.length ?? 0; } catch { return 0; } },
    close: async () => { relay.pc?.close?.(); relay.server.close(); site.close(); relay.server.closeAllConnections?.(); site.closeAllConnections?.(); },
  };
}
