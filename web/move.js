// The move to the new address (docs/specs/2026-11-29-move-to-cm0102-app-spec.md; web/README.md, "The move").
//
// A browser keeps a site's data per address, so the saves, data sets, tactics and choices of the page at the old address
// stay there until they are moved. Move my saves copies them, browser to browser, with nothing through the server: the
// old page opens the new address (?move=1), and the two pages talk with postMessage, each checking the other's
// address. The records go as the browser keeps them (the user folder's IndexedDB of IDBFS, the vault's store, and its
// parts: Blobs, which postMessage passes without reading them), one at a time, each answered, so a large save is never
// in the page's memory twice. Nothing is overwritten: a file there already the same is left, another one gets a name of
// its own (planMove). The old address keeps its copies.
//
// The dates (moveDates): from the day (CM_MOVE_DATE) both addresses run the game, and the old one shows the move card;
// after three months (CM_MOVE_STOPS_MONTHS) the old address no longer runs the game, only the card; after five
// (CM_MOVE_ENDS_MONTHS; none: never) it sends visitors on (server.mjs).
import { VAULT_DB, VAULT_VERSION, PART, openDB } from './vault.js';

export const IDBFS_DB = '/user', IDBFS_STORE = 'FILE_DATA', IDBFS_VERSION = 21;
const VAULT_STORE = 'files';
export const MOVED_KEY = 'cm0102-moved';            // the old address: the day this browser moved its saves
export const STOPS_MONTHS = 3, ENDS_MONTHS = 5;

// 'YYYY-MM-DD' plus n months; a day past the end of the month is its last day.
export function addMonths(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}
// The dates of a move: those it names (files.json gives the page the server's), else from its months (stopsMonths,
// endsMonths: moveFromEnv; null endsMonths: never sent on) or the defaults. ends null: the old address never sends
// visitors on.
export function moveDates(move) {
  const stops = move.stops ?? addMonths(move.start, move.stopsMonths ?? STOPS_MONTHS);
  const ends = move.ends !== undefined ? move.ends : move.endsMonths === null ? null : addMonths(move.start, move.endsMonths ?? ENDS_MONTHS);
  return { start: move.start, stops, ends: ends !== null && ends < stops ? stops : ends };
}

// The move of the server's settings (server.mjs), or null: CM_MOVE_DATE (YYYY-MM-DD) starts it; the new address is
// CM_MOVE_TO, else CM_PUBLIC_URL; the old ones CM_MOVE_OLD (comma separated), else the app's fly.dev address. The old
// address runs the game CM_MOVE_STOPS_MONTHS (default 3), then only the card, and sends visitors on after
// CM_MOVE_ENDS_MONTHS (default 5; none: never). Never on the preview (channel).
export function moveFromEnv(env, channel = null) {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(env.CM_MOVE_DATE ?? '') ? env.CM_MOVE_DATE : null;
  const to = (env.CM_MOVE_TO ?? env.CM_PUBLIC_URL ?? '').replace(/\/+$/, '');
  const from = (env.CM_MOVE_OLD ? env.CM_MOVE_OLD.split(',') : [env.FLY_APP_NAME && `https://${env.FLY_APP_NAME}.fly.dev`])
    .map((o) => String(o ?? '').trim().replace(/\/+$/, '')).filter((o) => o && o !== to);
  if (channel || !start || !to || !from.length) return null;
  const months = (v) => (/^\d{1,3}$/.test(String(v ?? '').trim()) && Number(v) > 0 ? Number(v) : undefined);
  const stopsMonths = months(env.CM_MOVE_STOPS_MONTHS);
  const endsMonths = String(env.CM_MOVE_ENDS_MONTHS ?? '').trim().toLowerCase() === 'none' ? null : months(env.CM_MOVE_ENDS_MONTHS);
  return { to, from, start, ...(stopsMonths !== undefined ? { stopsMonths } : {}), ...(endsMonths !== undefined ? { endsMonths } : {}) };
}

// This address's step: 'new' (the new address), 'notice' (the old one, both run the game), 'moveOnly' (the old one
// runs only the card), 'gone' (the old one sends visitors on), or null (no move, or not yet, or another address).
export function movePhase(move, origin, now = Date.now()) {
  if (!move?.to || !move.start || now < Date.parse(`${move.start}T00:00:00Z`)) return null;
  if (origin === move.to) return 'new';
  if (!(move.from ?? []).includes(origin)) return null;
  const { stops, ends } = moveDates(move);
  return ends && now >= Date.parse(`${ends}T00:00:00Z`) ? 'gone' : now >= Date.parse(`${stops}T00:00:00Z`) ? 'moveOnly' : 'notice';
}

// The page's choices that go with the saves (not its state: the tab's turn, the vault's marks, the cloud's notes).
const SETTINGS = ['cm0102-lang', 'cm0102-stats', 'cm0102-anon', 'cm0102-tour-seen', 'cm0102-news-seen', 'cm0102-news-seen-features', 'cm0102-attribute-colours', 'cm0102-bar-folded'];
export const movableSetting = (k) => SETTINGS.includes(k) || k.startsWith('cm0102-shortlist-manager:') || k.startsWith('cm0102-poll:');
// Whether a choice of the old address is written here. have: what this address has (null: nothing), which stays; only a poll
// answered at the old one (poll.js: 'sent') wins over one that was just seen here.
export const takesSetting = (k, v, have) => movableSetting(k) && (have === null || (k.startsWith('cm0102-poll:') && v === 'sent'));

const setOf = (key) => /^\/user\/Databases\/([^/]+)(\/|$)/.exec(key)?.[1] ?? null;
const SET_ROOT = '/user/Databases/';
const nameWith = (key, tag) => {
  const slash = key.lastIndexOf('/'), name = key.slice(slash + 1), dot = name.indexOf('.', 1);
  return dot > 0 ? `${key.slice(0, slash + 1)}${name.slice(0, dot)} (${tag})${name.slice(dot)}` : `${key} (${tag})`;
};
const tags = function* () { yield 'moved'; for (let i = 2; ; i++) yield `moved ${i}`; };

// incoming: [{ db: 'idbfs'|'vault', key, size, mtime, dir?, part? }]; existing: Map of `${db} ${key}` to { size, mtime, dir? }
// at the new address. Returns a Map of `${db} ${key}` to the key it is written under, or null: not written (there already).
// A file there already the same (size and time) is left; another one gets "(moved)" in its name, or "(moved 2)"...; a data
// set with any file that differs moves whole, its folder renamed; the game's own files at the top of the user folder
// (settings.txt, game.cfg) stay as the new address has them.
export function planMove(incoming, existing) {
  const at = (key) => existing.get(`idbfs ${key}`) ?? existing.get(`vault ${key}`) ?? null;
  const taken = new Set([...existing.keys()].map((k) => k.slice(k.indexOf(' ') + 1)));
  const same = (f, e) => e && !e.dir && e.size === f.size && e.mtime === f.mtime;
  const free = (key) => { for (const t of tags()) { const k = nameWith(key, t); if (!taken.has(k)) { taken.add(k); return k; } } };
  // The data sets that differ: each takes a folder of its own.
  const setTo = new Map();
  for (const f of incoming) {
    const s = setOf(f.key);
    if (!s || f.dir || setTo.has(s)) continue;
    const e = at(f.key);
    if (e && !same(f, e)) {
      for (const t of tags()) {
        const name = `${s} (${t})`;
        if (![...taken].some((k) => k === `${SET_ROOT}${name}` || k.startsWith(`${SET_ROOT}${name}/`))) { setTo.set(s, name); taken.add(`${SET_ROOT}${name}`); break; }
      }
    }
  }
  const plan = new Map();
  for (const f of incoming) {
    const id = `${f.db} ${f.key}`;
    if (f.part) { plan.set(id, existing.has(id) ? null : f.key); continue; }
    const s = setOf(f.key);
    if (s && setTo.has(s)) { plan.set(id, f.key.replace(`${SET_ROOT}${s}`, `${SET_ROOT}${setTo.get(s)}`)); continue; }
    const e = at(f.key);
    if (!e) { plan.set(id, f.key); taken.add(f.key); continue; }
    if (f.dir || same(f, e)) { plan.set(id, null); continue; }
    const top = /^\/user\/[^/]+$/.test(f.key) && !/\.sav$/i.test(f.key);
    plan.set(id, top ? null : free(f.key));
  }
  return plan;
}

// What a move brought, for the player: saves, older copies, data sets, tactics, other files. The game's own files at the
// top of the user folder (settings.txt, game.cfg) are not counted: they are no save of the player's.
export function moveSummary(keys) {
  const out = { saves: 0, older: 0, sets: 0, tactics: 0, other: 0 }, sets = new Set();
  for (const k of keys) {
    if (/^\/user\/[^/]+\.sav$/i.test(k)) out.saves++;
    else if (/^\/user\/[^/]+$/.test(k)) continue;
    else if (k.startsWith('/user/backups/')) out.older++;
    else if (setOf(k)) sets.add(setOf(k));
    else if (k.startsWith('/user/tactics/')) out.tactics++;
    else out.other++;
  }
  out.sets = sets.size;
  return out;
}

// ---- The browser's side ----

const done = (r) => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
const isDir = (mode) => (mode & 0o170000) === 0o040000;
function openStores(idb) {
  return Promise.all([
    openDB(idb, IDBFS_DB, IDBFS_VERSION, (d, t) => {           // as IDBFS opens it
      const s = d.objectStoreNames.contains(IDBFS_STORE) ? t.objectStore(IDBFS_STORE) : d.createObjectStore(IDBFS_STORE);
      if (!s.indexNames.contains('timestamp')) s.createIndex('timestamp', 'timestamp', { unique: false });
    }),
    openDB(idb, VAULT_DB, VAULT_VERSION, (d) => { if (!d.objectStoreNames.contains(VAULT_STORE)) d.createObjectStore(VAULT_STORE); }),
  ]).then(([idbfs, vault]) => ({ idbfs, vault, store: (db, mode) => (db === 'idbfs' ? idbfs.transaction([IDBFS_STORE], mode).objectStore(IDBFS_STORE) : vault.transaction([VAULT_STORE], mode).objectStore(VAULT_STORE)),
    close() { idbfs.close(); vault.close(); } }));
}
// Every record, as { db, key, size, mtime, dir?, part? }, read one at a time.
function listOf(stores, db) {
  return new Promise((ok, bad) => {
    const out = [], c = stores.store(db, 'readonly').openCursor();
    c.onsuccess = () => {
      const cur = c.result;
      if (!cur) { ok(out); return; }
      const v = cur.value, key = cur.key;
      if (typeof key === 'string') {
        if (db === 'vault') out.push(key.startsWith(PART) ? { db, key, part: true } : { db, key, size: v.size, mtime: v.mtime });
        else out.push(isDir(v.mode) ? { db, key, dir: true } : { db, key, size: v.contents?.length ?? 0, mtime: +new Date(v.timestamp), empty: !v.contents });
      }
      cur.continue();
    };
    c.onerror = () => bad(c.error);
  });
}

// What this browser keeps of the user folder, counted as a move would count it (moveSummary): the card asks only when
// there is something to move.
export async function inventory(idb = indexedDB) {
  const stores = await openStores(idb);
  try {
    const all = [...await listOf(stores, 'idbfs'), ...await listOf(stores, 'vault')].filter((f) => !f.dir && !f.part);
    return moveSummary(all.map((f) => f.key));
  } finally { stores.close(); }
}

// The player's files of this browser as [{ name, blob }] (name: the path in the user folder), for Download all on the move
// card when the game no longer runs here (its Saved games are not there): saves, older copies, data sets, tactics. A
// save kept in parts is one Blob of its parts (read from disk when the zip is written, not now). skip: names not wanted;
// lost: gets the names of those whose contents the storage no longer has; read false: the names alone, without Blobs.
export async function exportFiles(idb = indexedDB, { skip = new Set(), lost = [], read = true } = {}) {
  const stores = await openStores(idb);
  try {
    const out = [], have = new Set(skip), gone = new Set();
    const blobOf = async (f) => {
      const v = await done(stores.store(f.db, 'readonly').get(f.key));
      if (f.db === 'idbfs') return v?.contents ? new Blob([v.contents]) : null;
      if (v?.blob) return v.blob;
      if (!v?.partsId) return null;
      const parts = [];
      for (let i = 0; i < v.parts; i++) parts.push((await done(stores.store('vault', 'readonly').get(`${PART}${v.partsId}:${String(i).padStart(6, '0')}`)))?.blob);
      return parts.every(Boolean) ? new Blob(parts) : null;
    };
    // A file in both stores (the vault's came back into the user folder) goes once, the newer one.
    const files = [...await listOf(stores, 'idbfs'), ...await listOf(stores, 'vault')].filter((f) => !f.dir && !f.part);
    for (const f of files.sort((a, b) => (b.mtime || 0) - (a.mtime || 0))) {
      const name = f.key.replace(/^\/user\//, '');
      if ((!name.includes('/') && !/\.sav$/i.test(name)) || have.has(name)) continue;
      // The first byte is read: a record the browser can no longer read would end the whole zip.
      const blob = f.empty ? null : !read && f.db === 'idbfs' ? { size: f.size } : await blobOf(f).then(async (b) => { await b?.slice(0, 1).arrayBuffer(); return b; }).catch(() => null);
      if (!blob) { gone.add(name); continue; }
      have.add(name);
      out.push(read ? { name, blob, size: blob.size } : { name, size: blob.size });
    }
    lost.push(...[...gone].filter((n) => !have.has(n)));
    return out;
  } finally { stores.close(); }
}

// The old page: opens the new address and sends it everything. onProgress({ done, total, bytes }); confirmTo: the new
// address. Resolves to the new page's summary ({ saves, older, sets, other, failed: [keys] }).
export async function sendMove({ to, idb = indexedDB, storage = localStorage, win = window, onProgress = () => {}, timeoutMs = 90000 }) {
  const target = new URL('/?move=1', to);
  if (target.origin !== to) throw new Error('the new address is not an address');
  const stores = await openStores(idb);
  try {
    const items = [...await listOf(stores, 'idbfs'), ...await listOf(stores, 'vault')];
    // Parts before the files that name them, folders before their files.
    items.sort((a, b) => (b.part ? 1 : 0) - (a.part ? 1 : 0) || (b.dir ? 1 : 0) - (a.dir ? 1 : 0) || (a.key < b.key ? -1 : 1));
    const settings = {};
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (movableSetting(k)) settings[k] = storage.getItem(k); }
    const w = win.open(target.href, 'cm0102-move');
    if (!w) throw Object.assign(new Error('the browser blocked the new window'), { key: 'The browser blocked the new window: allow pop-ups for this site, then try again.' });
    const inbox = [];
    let wake = null;
    const listen = (e) => { if (e.origin === to && e.source === w) { inbox.push(e.data); wake?.(); } };
    win.addEventListener('message', listen);
    const next = async (type) => {
      const end = Date.now() + timeoutMs;
      for (;;) {
        const i = inbox.findIndex((m) => m?.t === type || m?.t === 'refused');
        if (i >= 0) { const m = inbox.splice(i, 1)[0]; if (m.t === 'refused') throw Object.assign(new Error(m.why), { key: m.why }); return m; }
        if (w.closed) throw Object.assign(new Error('the new address\'s tab was closed'), { key: 'The tab of the new address was closed before the move ended.' });
        if (Date.now() > end) throw Object.assign(new Error('the new address did not answer'), { key: 'The new address did not answer. Try again.' });
        await new Promise((r) => { wake = r; setTimeout(r, 500); });
      }
    };
    try {
      await next('ready');
      w.postMessage({ t: 'manifest', items, settings }, to);
      const { skip } = await next('plan');
      const skipped = new Set(skip);
      const send = items.filter((f) => !skipped.has(`${f.db} ${f.key}`));
      let bytes = 0;
      for (let i = 0; i < send.length; i++) {
        const f = send[i];
        const value = await done(stores.store(f.db, 'readonly').get(f.key));
        w.postMessage({ t: 'item', i, db: f.db, key: f.key, value }, to);
        await next('ack');
        bytes += f.size ?? value?.blob?.size ?? 0;
        onProgress({ done: i + 1, total: send.length, bytes });
      }
      w.postMessage({ t: 'end' }, to);
      const { summary } = await next('done');
      // Moved: only when every record came. After a partial move the old address keeps asking (no opening by itself).
      if (!summary.failed?.length) storage.setItem(MOVED_KEY, new Date().toISOString());
      return summary;
    } finally { win.removeEventListener('message', listen); }
  } finally { stores.close(); }
}

// The new page (?move=1): takes the old page's records. from: the old addresses; busy(): a tab here plays the game
// (its next save of the user folder would remove what came). Resolves to the summary, or throws.
export async function receiveMove({ from, idb = indexedDB, storage = localStorage, win = window, busy = async () => false, onProgress = () => {} }) {
  const opener = win.opener;
  if (!opener) throw Object.assign(new Error('no old page'), { key: 'Open Move my saves from the old address.' });
  const stores = await openStores(idb);
  try {
    return await new Promise((resolve, reject) => {
      let plan = null, total = 0, got = 0, origin = null;
      const written = [], failed = [];
      const say = (m) => opener.postMessage(m, origin);
      const listen = async (e) => {
        if (!from.includes(e.origin) || e.source !== opener) return;     // only the old address, only the page that opened this one
        origin = e.origin;
        const m = e.data;
        try {
          if (m?.t === 'manifest') {
            if (plan) return;
            if (await busy()) { say({ t: 'refused', why: 'The game runs in another tab of the new address: close it, then try again.' }); return; }
            const existing = new Map();
            for (const db of ['idbfs', 'vault']) for (const f of await listOf(stores, db)) existing.set(`${db} ${f.key}`, f);
            plan = planMove(m.items, existing);
            total = [...plan.values()].filter(Boolean).length;
            for (const [k, v] of Object.entries(m.settings ?? {})) if (takesSetting(k, v, storage.getItem(k))) storage.setItem(k, String(v));
            say({ t: 'plan', skip: [...plan].filter(([, to]) => !to).map(([id]) => id) });
          } else if (m?.t === 'item' && plan) {
            const to = plan.get(`${m.db} ${m.key}`);
            try {
              const v = m.value;
              if (!to || !v) throw new Error('not in the plan');
              if (m.db === 'vault' && v.blob && v.size !== undefined && v.blob.size !== v.size) throw new Error(`${v.blob.size} bytes of ${v.size}`);
              await done(stores.store(m.db, 'readwrite').put(v, to));
              if (!m.key.startsWith(PART) && !(m.db === 'idbfs' && isDir(v.mode))) written.push(to);
            } catch (err) { failed.push(m.key); }
            onProgress({ done: ++got, total });
            say({ t: 'ack', i: m.i });
          } else if (m?.t === 'end' && plan) {
            win.removeEventListener('message', listen);
            const summary = { ...moveSummary(written), failed };
            say({ t: 'done', summary });
            resolve(summary);
          }
        } catch (err) { win.removeEventListener('message', listen); reject(err); }
      };
      win.addEventListener('message', listen);
      for (const o of from) { try { opener.postMessage({ t: 'ready' }, o); } catch { /* another address */ } }
    });
  } finally { stores.close(); }
}
