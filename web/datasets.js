// The data sets of the user folder (web/README.md, "Data sets"): folders of Databases with the 20 database files,
// which the game lists when a new game starts (src/recomp_rt/win/dbfolders.h). Here: the list, a zip of one to
// download, the upload of a zip (one or more data sets) or of the 20 files, Delete, the choice for the next new game,
// and the sync with the cloud for an account with Cloud Saves (the same rules as the saves, account.js).
import { DATA_SET_FILES, DataSet } from './dataset.js';
import { planSync } from './account.js';
import { writeZip, zipBlobEntries, zipBlobEntry, zipEntries, zipRead } from './zip.js';
import { isOtherDeviceName, isStored, otherDeviceName, readView, storedFirst } from './saves.js';
import { downDirect, request, upDirect } from './direct.js';
import { t } from './i18n.js';

export const FIRST_SEASON = 2001, LAST_SEASON = 2026;          // the seasons the game has (seasons_db.h; datasets.test.js holds them to it)
const META = '.web.json';                                       // the page's note in a folder: { season, library }
// The other Data files a data set may bring (an Update Team zip has its own player_setup.cfg, euro.cfg, weather.cfg
// and tactics): the game reads a Data file from the data set's folder when the folder has it (files.c data_dir_swap),
// pictures (.rgn) excepted, so a data set keeps these and leaves pictures out.
export const EXTRA = /\.(cfg|pct|lng)$/i;
const CHANGE = { 'x-cm': '1' };

export const seasonText = (y) => `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
const dirOf = (root, name) => `${root}/Databases/${name}`;
const lower = (list) => new Set(list.map((n) => n.toLowerCase()));

// A free folder name: base, or base (2), (3)...
export function uniqueName(base, taken) {
  const t = lower([...taken]);
  if (!t.has(base.toLowerCase())) return base;
  for (let i = 2; ; i++) if (!t.has(`${base} (${i})`.toLowerCase())) return `${base} (${i})`;
}

// A name the folder and the game's option can hold (season_screen.c folder_fault, dbfolders_path).
export function cleanName(raw) {
  const n = String(raw ?? '').replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 60).trim();
  return n || 'Data set';
}

function filesOf(FS, dir) {
  try { return FS.readdir(dir).filter((f) => f !== '.' && f !== '..'); } catch { return null; }
}

// The data sets: [{ name, size (bytes of the 20 files), mtime (the latest of them, ms), season (the page's note) }].
export function listDataSets(FS, root) {
  const names = filesOf(FS, `${root}/Databases`) ?? [];
  const out = [];
  for (const name of names) {
    const files = filesOf(FS, dirOf(root, name));
    if (!files) continue;
    const have = new Map(files.map((f) => [f.toLowerCase(), f]));
    if (!DATA_SET_FILES.every((f) => have.has(f))) continue;
    let size = 0, mtime = 0;
    for (const f of DATA_SET_FILES) {
      const st = FS.stat(`${dirOf(root, name)}/${have.get(f)}`);
      size += st.size;
      mtime = Math.max(mtime, +new Date(st.mtime));
    }
    const meta = readMeta(FS, root, name);
    out.push({ name, size, mtime, season: meta.season ?? null, library: meta.library ?? null });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Every file of the data set: the 20 and the extra Data files ({ name: bytes }).
// read(path): FS.readFile (a copy the caller may change), or fileView (saves.js) for a zip that only reads them.
export function readAllOfDataSet(FS, root, name, read = (p) => FS.readFile(p)) {
  const out = readDataSet(FS, root, name, read);
  for (const f of filesOf(FS, dirOf(root, name)) ?? []) if (EXTRA.test(f)) out[f] = read(`${dirOf(root, name)}/${f}`);
  return out;
}

export function readDataSet(FS, root, name, read = (p) => FS.readFile(p)) {
  const have = new Map(filesOf(FS, dirOf(root, name)).map((f) => [f.toLowerCase(), f]));
  return Object.fromEntries(DATA_SET_FILES.map((f) => [have.get(f), read(`${dirOf(root, name)}/${have.get(f)}`)]));
}

function readMeta(FS, root, name) {
  try { return JSON.parse(FS.readFile(`${dirOf(root, name)}/${META}`, { encoding: 'utf8' })) ?? {}; } catch { return {}; }
}
export function noteSeason(FS, root, name, season) {
  FS.writeFile(`${dirOf(root, name)}/${META}`, JSON.stringify({ ...readMeta(FS, root, name), season }));
}
// A data set from the database library (library.mjs, setspanel.js): its id there, and the time of its files then. One
// whose files have not changed since is the library's, not the player's: the cloud sync leaves it out (any device gets
// it from the library again, and it takes none of the player's places in the cloud); an edit makes it the player's.
export function markFromLibrary(FS, root, name, id) {
  const set = listDataSets(FS, root).find((x) => x.name === name);
  if (set) FS.writeFile(`${dirOf(root, name)}/${META}`, JSON.stringify({ ...readMeta(FS, root, name), library: { id, mtime: set.mtime } }));
}
// A database got when the game did not have its season yet has the game's last season of that day in its note (Get, in
// setspanel.js: October 2026 as 2025/26). The library's list says which season it is for: the note goes there once the
// game has it. Only the page writes that note, never a player's choice (Use puts that in the game's settings), so nothing
// a player chose changes. entries: the library's list. Returns the names put right.
export function catchUpSeasons(FS, root, entries) {
  const out = [];
  for (const s of listDataSets(FS, root)) {
    const e = s.library && entries.find((x) => x.id === s.library.id), season = e && Math.min(e.season, LAST_SEASON);
    if (!e || s.season === null || s.season >= season) continue;
    noteSeason(FS, root, s.name, season);
    out.push(s.name);
  }
  return out;
}
export const fromLibrary = (set) => Boolean(set?.library && set.library.mtime === set.mtime);

// A new folder with the files ({ name: bytes }); the files are checked as a data set first.
export function writeDataSet(FS, root, name, files, { season = null, time = null } = {}) {
  new DataSet(files);                                           // throws for files that are not a data set
  try { FS.mkdir(`${root}/Databases`); } catch { /* there already */ }
  try { FS.mkdir(dirOf(root, name)); } catch { /* replaced */ }
  for (const [f, b] of Object.entries(files)) {
    FS.writeFile(`${dirOf(root, name)}/${f}`, b);
    if (time) try { FS.utime(`${dirOf(root, name)}/${f}`, time, time); } catch { /* an older file system */ }
  }
  if (season) noteSeason(FS, root, name, season);
}

export function deleteDataSet(FS, root, name) {
  for (const f of filesOf(FS, dirOf(root, name)) ?? []) FS.unlink(`${dirOf(root, name)}/${f}`);
  FS.rmdir(dirOf(root, name));
}

// The zip to download: a folder of the data set's name with its 20 files, as the game's Databases folder takes it.
export async function dataSetZip(FS, root, name) {
  const dir = dirOf(root, name), list = filesOf(FS, dir) ?? [];
  const have = new Map(list.map((f) => [f.toLowerCase(), f]));
  const names = [...DATA_SET_FILES.map((f) => have.get(f)), ...list.filter((f) => EXTRA.test(f))];
  const entries = [];
  for (const f of names) entries.push({ name: `${name}/${f}`, data: await readView(FS, `${dir}/${f}`) });   // only read
  return writeZip(entries);
}

// The data sets in a zip: each folder (or the zip's top) that holds the 20 files. [{ name, files }]; name: the folder's,
// or fallback for files at the top. zip: its bytes, or a Blob (a file), of which only the data sets' entries are read: a zip
// of Download all holds the saves too.
export async function dataSetsInZip(zip, fallback) {
  const file = zip instanceof Blob;
  const entries = (file ? await zipBlobEntries(zip) : zipEntries(zip)).filter((e) => !e.name.endsWith('/') && !/(^|\/)__MACOSX\//.test(e.name) && !/(^|\/)\._/.test(e.name));
  const groups = new Map();
  for (const e of entries) {
    const i = e.name.lastIndexOf('/'), folder = i < 0 ? '' : e.name.slice(0, i), base = e.name.slice(i + 1);
    if (!DATA_SET_FILES.includes(base.toLowerCase()) && !EXTRA.test(base)) continue;
    if (!groups.has(folder)) groups.set(folder, new Map());
    groups.get(folder).set(DATA_SET_FILES.includes(base.toLowerCase()) ? base.toLowerCase() : base, e);
  }
  const out = [];
  for (const [folder, g] of groups) {
    if (!DATA_SET_FILES.every((f) => g.has(f))) continue;
    const files = {};
    for (const [f, e] of g) files[f] = file ? new Uint8Array(await (await zipBlobEntry(zip, e)).arrayBuffer()) : await zipRead(zip, e);
    // The folder's name; for a folder called Data (as a game folder has it), the folder above it.
    const parts = folder ? folder.split('/') : [];
    if (parts.length && parts[parts.length - 1].toLowerCase() === 'data') parts.pop();
    out.push({ name: cleanName(parts.length ? parts[parts.length - 1] : fallback), files });
  }
  if (!out.length) {
    const vars = { n: DATA_SET_FILES.length, files: DATA_SET_FILES.slice(0, 3).join(', ') };
    throw Object.assign(new Error(`no folder of the zip holds the ${vars.n} database files (${vars.files} and the others)`),
      { key: 'no folder of the zip holds the {n} database files ({files} and the others)', vars });
  }
  return out;
}

// The choice for the next new game: the runtime does what Choose Season does (season_screen.c,
// rt_web_choose_data_set): the options now, the game date at Start New Game. An engine built before that call: the settings file gets the two lines, and the choice
// counts from the next start of the page. Resolves to 'now' or 'next start', or rejects. With the vault on (vault.js) the
// engine's open is a Suspending import, which the browser takes only inside WebAssembly.promising: loader.js then makes
// the call promising (M.chooseAsync) and ccall waits for it. It never waits for anything in fact (season_screen.c).
export async function chooseForNextGame(M, FS, root, name, season) {
  if (typeof M?._rt_web_choose_data_set === 'function') {
    const args = ['rt_web_choose_data_set', 'number', ['string', 'number'], [name, season]];
    const r = M.chooseAsync ? await M.ccall(...args, { async: true }) : M.ccall(...args);
    if (r === 1) return 'now';
    throw Object.assign(new Error('the game did not take this data set'), { key: 'the game did not take this data set' });
  }
  const path = `${root}/settings.txt`;
  let text = '';
  try { text = FS.readFile(path, { encoding: 'utf8' }); } catch { /* none yet */ }
  if (typeof text !== 'string') text = new TextDecoder().decode(text);
  const set = (t, key, value) => (new RegExp(`^\\s*${key}\\s*=.*$`, 'm').test(t) ? t.replace(new RegExp(`^\\s*${key}\\s*=.*$`, 'm'), `${key} = ${value}`)
    : `${t}${t && !t.endsWith('\n') ? '\n' : ''}${key} = ${value}\n`);
  FS.writeFile(path, set(set(text, 'database', `folder:${name}`), 'season', seasonText(season)));
  return 'next start';
}

// ---- The cloud ----

const at = (name) => `/api/datasets/${encodeURIComponent(name)}`;
const STATE = '.cloud-sets.json';

// unstored (a set's state): the sync brought a version here, or sent one, while the browser's storage did not have all of
// its files yet (vault.js stores file by file, a little later, and not at all with no room). If the tab closes then, the
// next start has the version before, or some files of each, with nothing to tell them by: such a set once went up over the
// newer one in the cloud. The mark is written first and goes once every file is stored. It holds the times of the files:
//   was: { file: time } of the last version that was stored whole (state.whole; {}: none, or not known); last: { file: time } of the version that was not stored;
//   parts: { file: [times] } of all such versions, one after another with no room between;
//   at: the time the last one has in the cloud; sent: the cloud has had one of them for certain.
// At the next start the files here are looked at against it (lookOf), by their times alone: no clock is asked, so another
// device's may be wrong (review C501).
export function lookOf(now, mark) {
  let was = true, whole = true, mixed = false, edited = false;
  for (const f of new Set([...Object.keys(now), ...Object.keys(mark.was), ...Object.keys(mark.last)])) {
    if (now[f] !== mark.last[f]) whole = false;
    if (now[f] === mark.was[f]) continue;
    was = false;
    if (mark.parts[f]?.includes(now[f])) mixed = true; else edited = true;
  }
  if (whole) return 'whole';                                    // it was stored after all
  if (was) return 'was';                                        // the version before
  return edited ? (mixed ? 'mix, edited' : 'edited') : 'mix';   // edited: the player changed it since
}

export function createSetSync({ FS, root, sync, log, toast, account }) {
  let state = { account, sets: {} };
  try {
    const kept = JSON.parse(FS.readFile(`${root}/${STATE}`, { encoding: 'utf8' }));
    if (kept.account === account && kept.sets) state = kept;
  } catch { /* the first sync */ }
  let chain = Promise.resolve(), stopped = false, full = false, busy = new Set();
  const listeners = new Set();
  const changed = () => { for (const f of listeners) f(); };
  const keep = () => { FS.writeFile(`${root}/${STATE}`, JSON.stringify(state)); sync(); };
  const touched = new Set();                                    // the sets brought or sent in this visit
  const pathsOf = (name) => (filesOf(FS, dirOf(root, name)) ?? []).filter((f) => !f.startsWith('.')).map((f) => `${dirOf(root, name)}/${f}`);
  const fileOf = (path) => path.slice(path.lastIndexOf('/') + 1).toLowerCase();
  const timesOf = (name) => Object.fromEntries(pathsOf(name).map((p) => [fileOf(p), +new Date(FS.stat(p).mtime)]));
  // Stores the set's files now; whether all of them are in the browser's storage.
  async function setStored(name) {
    const files = pathsOf(name), waits = files.find((p) => !isStored(p));
    if (waits) await storedFirst(FS, waits);                    // a round of the vault: every file, not only this one
    if (!files.every((p) => isStored(p))) return false;
    state.whole = { ...state.whole, [name]: timesOf(name) };
    return true;
  }
  // The set as it is now: marked before anything of it is stored, for a tab closed in between leaves a mix (review C503);
  // then stored, and the mark goes. False: it is not all stored, and the mark stays.
  async function settled(name) {
    if (!pathsOf(name).every((p) => isStored(p))) markSet(name, timesOf(name), local().get(name).mtime, false);
    if (!(await setStored(name))) return false;
    dropMark(name);
    return true;
  }
  function dropMark(name) {
    if (!state.sets[name]?.unstored) return;
    delete state.sets[name].unstored;
    if (!Object.keys(state.sets[name]).length) delete state.sets[name];      // a set that the cloud never had
    keep();
  }
  // The mark for the version whose files have the times `last`. was and the versions before it stay from an earlier mark.
  function markSet(name, last, at, sent) {
    const before = state.sets[name]?.unstored, was = before?.was ?? state.whole?.[name] ?? {}, parts = structuredClone(before?.parts ?? {});
    for (const [f, time] of Object.entries(last)) if (!parts[f]?.includes(time)) (parts[f] ??= []).push(time);
    state.sets[name] = { ...state.sets[name], unstored: { at, sent: sent || Boolean(before?.sent), was, last, parts } };
    touched.add(name);
    keep();
  }
  const local = () => new Map(listDataSets(FS, root).filter((s) => !fromLibrary(s)).map((s) => [s.name, { size: s.size, mtime: s.mtime }]));

  async function up(name, base) {
    await settled(name);
    const l = local().get(name);
    const body = await dataSetZip(FS, root, name);
    // Straight to the store (direct.js), or through the server when that is off.
    const r = (await upDirect({ url: at(name), body, base, log, fields: { saved: l.mtime } }))
      ?? await request(at(name), { method: 'PUT', body, headers: { ...CHANGE, 'x-base-etag': base, 'x-save-time': String(l.mtime) } });
    if (r.status === 409) return { conflict: true };
    if (r.status === 507 || r.status === 413) { if (!full) toast((await r.json()).error, { kind: 'bad', ms: 8000 }); full = true; return {}; }
    if (r.status === 401 || r.status === 403) { stopped = true; return {}; }
    if (!r.ok) throw new Error(`${name} up: HTTP ${r.status}`);
    const j = await r.json();
    if (!j.etag) throw new Error(`${name} up: the answer does not say that it is in the cloud`);
    const mark = state.sets[name]?.unstored;
    state.sets[name] = { etag: j.etag, size: l.size, mtime: l.mtime, ...(mark ? { unstored: { ...mark, sent: true } } : {}) };
    touched.add(name);
    keep();                                                     // at once: the next job may take minutes
    log(`page: data set ${name} is in the cloud`);
    return { up: true };
  }

  // The cloud's version: { etag, saved, files }.
  async function fetched(name) {
    const link = await downDirect({ url: at(name), log });
    const r = link?.response ?? await request(at(name), { cache: 'no-store' });
    if (!r.ok) throw new Error(`${name} down: HTTP ${r.status}`);
    const etag = link?.etag ?? r.headers.get('etag'), saved = Number(link?.saved ?? r.headers.get('x-saved')) || Date.now();
    const [set] = await dataSetsInZip(new Uint8Array(await r.arrayBuffer()), name);
    return { etag, saved, files: set.files };
  }
  // Into the folder, as the set `as`.
  async function write(name, as, got) {
    markSet(as, Object.fromEntries(Object.keys(got.files).map((f) => [f.toLowerCase(), got.saved])), got.saved, true);
    writeDataSet(FS, root, as, got.files, { time: got.saved });
    log(`page: data set ${name} came from the cloud${as !== name ? ` as ${as}` : ''}`);
    state.sets[as] = { ...state.sets[as], ...local().get(as) };
  }
  async function down(name) {
    const got = await fetched(name);
    await write(name, name, got);
    const { size, mtime, unstored } = state.sets[name];
    state.sets[name] = { etag: got.etag, size, mtime, unstored };
  }
  // Whether the set here has these files, byte for byte.
  async function isSame(name, files) {
    const here = pathsOf(name).filter((p) => DATA_SET_FILES.includes(fileOf(p)) || EXTRA.test(p));
    const theirs = new Map(Object.entries(files).map(([f, b]) => [f.toLowerCase(), b]));
    if (here.length !== theirs.size) return false;
    for (const p of here) {
      const b = theirs.get(fileOf(p));
      if (!b || b.length !== FS.stat(p).size) return false;
      const a = await readView(FS, p);
      for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) return false;
    }
    return true;
  }

  // Changed here and in the cloud: the cloud's version is kept beside this one, which then goes up in its place. Nothing
  // in the cloud keeps a data set that is written over, whichever of the two is the later (review C502). A run that was
  // cut short (a tab closed) has nothing lost and is done again at the next one, with no second copy.
  async function keepBoth(name, cloud) {
    const got = await fetched(name);
    if (await isSame(name, got.files)) {                        // the same set on both sides: nothing to keep twice
      const whole = await setStored(name), l = local().get(name);
      state.sets[name] = { etag: got.etag, size: l.size, mtime: l.mtime };
      if (!whole) markSet(name, timesOf(name), l.mtime, true);
      log(`page: data set ${name}: the same here and in the cloud`);
      return;
    }
    let other = null;
    // Up there already, by this browser, which had no room for it: its state has the ETag and time (review C504).
    for (const [n, c] of cloud) if (isOtherDeviceName(`${n}.sav`, `${name}.sav`) && c.etag && state.sets[n]?.etag === c.etag && c.saved === got.saved && c.rawSize === cloud.get(name)?.rawSize) other = n;
    if (!other) for (const n of local().keys()) if (isOtherDeviceName(`${n}.sav`, `${name}.sav`) && await isSame(n, got.files)) { other = n; break; }
    if (!other) {
      other = otherDeviceName(`${name}.sav`, lower([...local().keys(), ...cloud.keys()].map((n) => `${n}.sav`))).slice(0, -4);
      await write(name, other, got);
      state.sets[other].etag = null;
    }
    got.files = null;                                           // up to a whole data set of memory, not needed for the uploads
    keep();
    // The cloud's version must be safe under its other name, stored here or up there, before anything goes over it (C500).
    const e = state.sets[other];
    let safe = Boolean(e?.etag) || await setStored(other);
    if (!e?.etag && !e?.removed && !full && (await up(other, 'none')).up) safe = true;
    if (!safe) { log(`page: data set ${name}: the cloud's version has no place yet as ${other}: the one here waits`); return; }
    dropMark(name);
    const mine = await up(name, got.etag);                      // over the version kept above only: a newer one is a conflict
    if (mine.up) toast(t('{name} was also changed on another device. That version is kept as {other}.', { name, other }), { ms: 9000 });
  }

  async function once() {
    if (stopped) return [];
    // Before the cloud is asked, for there may be no connection: an edit that is not stored yet gets its mark now.
    for (const n of local().keys()) if (!state.sets[n]?.unstored || touched.has(n)) await settled(n);
    const r = await request('/api/datasets', { cache: 'no-store' });
    if (r.status === 401 || r.status === 403) { stopped = true; changed(); return []; }
    if (!r.ok) throw new Error(`the cloud's data sets: HTTP ${r.status}`);
    const { sets, store } = await r.json();
    // Another store than the last sync's: the data sets go up to it again (account.js, the same for saves).
    if (store && state.store !== store) {
      if (state.store) log('page: data sets: the cloud store is another one: the data sets here go up to it again');
      state.sets = {};
      state.store = store;
    }
    const cloud = new Map(sets.map((s) => [s.name, { etag: s.etag, rawSize: s.rawSize, saved: s.saved }]));
    const here = local(), plan = planSync(here, cloud, state.sets, { replace: true });
    // The sets an earlier visit left with a mark: what is here, against what was not stored then.
    for (const [n, e] of Object.entries(state.sets)) {
      if (!e.unstored || touched.has(n) || !here.has(n) || !cloud.has(n)) continue;
      const look = lookOf(timesOf(n), e.unstored), sent = e.unstored.sent || cloud.get(n).saved === e.unstored.at;
      // Whole after all, or the version that was not stored never got to the cloud and none of its files are here: an
      // ordinary set again (review C299).
      if (look === 'whole' || (!sent && (look === 'was' || look === 'edited'))) { delete e.unstored; if (plan.settle[n]) delete plan.settle[n].unstored; continue; }
      const both = look.endsWith('edited') || !sent;
      plan.jobs = [...plan.jobs.filter((j) => j.name !== n), { do: both ? 'both' : 'down', name: n }];
      delete plan.settle[n];
      log(`page: data set ${n}: its last version did not reach the browser's storage (here: ${look}): ${both ? 'the one here and the cloud\'s are both kept' : 'it comes from the cloud again'}`);
    }
    Object.assign(state.sets, plan.settle);
    for (const n of plan.forget) { delete state.sets[n]; delete state.whole?.[n]; }
    for (const job of plan.jobs) {
      busy.add(job.name);
      changed();
      try {
        if (job.do === 'down') await down(job.name);
        else if (job.do === 'up' && !job.over) { if (!(full && job.base === 'none') && (await up(job.name, job.base)).conflict) await keepBoth(job.name, cloud); }
        else await keepBoth(job.name, cloud);
      } finally { busy.delete(job.name); keep(); changed(); }
      if (stopped) break;
    }
    keep();
    changed();
    for (const n of Object.keys(state.sets)) if (touched.has(n) && state.sets[n].unstored && await setStored(n)) dropMark(n);
    return plan.jobs;
  }

  function run() {
    const job = chain.then(once).catch((err) => { log(`page: cloud data sets: ${err.message ?? err}`); return null; });
    chain = job;
    return job;
  }

  return {
    run,
    stop() { stopped = true; changed(); },
    onChange(f) { listeners.add(f); },
    status(name) {
      if (busy.has(name)) return 'up';
      const e = state.sets[name], l = local().get(name);
      if (!e) return 'waiting';
      if (e.removed) return 'here';
      return l && e.etag && e.size === l.size && e.mtime === l.mtime ? 'cloud' : 'waiting';   // no etag: a kept copy not sent yet
    },
    async remove(name) {
      const l = local().get(name);                              // the version removed, as account.js remove
      const r = await request(at(name), { method: 'DELETE', headers: CHANGE });
      if (!r.ok && r.status !== 404) throw new Error(`${name}: HTTP ${r.status}`);
      if (l) state.sets[name] = { etag: null, ...l, removed: true }; else delete state.sets[name];
      full = false;
      keep();
      changed();
    },
    // A data set deleted here: out of the cloud too, so that it does not come back.
    async deleted(name) {
      if (state.sets[name] && !state.sets[name].removed) await request(at(name), { method: 'DELETE', headers: CHANGE }).catch(() => {});
      delete state.sets[name];
      delete state.whole?.[name];
      keep();
    },
  };
}
