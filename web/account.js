// The account and the cloud saves on the page (web/README.md, "Cloud saves"). The server (cloud.mjs) signs in with
// Google and keeps the saves of an account in its store; this file shows the account, and keeps the saves of the user
// folder and the cloud the same:
//
// - Before the game starts, the saves made on other devices come into the user folder, so Load Game lists them.
// - After each save, the new or changed save goes up.
// - A save changed on both sides since they were last the same (two devices at once) is kept twice, nothing is lost:
//   the other device's version under "<name> (other device).sav", this device's under its own name, in both places.
// - A save removed from the cloud (in Saved games) stays in this browser and does not go up again, unless it changes.
// - While the game runs, a save of the user folder is never replaced from the cloud: only new ones come in.
//
// What was last the same is kept in the user folder itself (.cloud-sync.json): per save, the cloud's ETag and the size
// and time of the local file at that moment, with its fingerprint (sha, the SHA-256 of its bytes) when known; and the
// fingerprints worked out for the local files (prints: name -> { size, mtime, sha }), so each version is read once.
import { PartsFile } from './partsfile.js';
import { openModal } from './modal.js';
import { SAVE_DIR, heldInCloud, isOtherDeviceName, listSaves, otherDeviceName, madeByAuto, ownerOfCopy, readBlobNow, removeOrphanCopies, saveName, storeSaveStream, storedFirst, dropSave, isStored, outOfRoom, comesIn, noteRoom } from './saves.js';
import { downDirect, request, upDirect, shortTag } from './direct.js';
import { fingerprint } from './sha256.js';
import { setPretend } from './christmas.js';
import { hiddenKeys, rememberFeatures, withNoDays } from './early.js';
import { isWebKit, packed, steady } from './disk.js';
import { pageRemoved, pageWrote } from './midsave.js';
import { writeZip } from './zip.js';
import { language, onLanguage, priceText, t, tn } from './i18n.js';
import { waitingHtml } from './ui.js';

const STATE = `${SAVE_DIR}/.cloud-sync.json`;
const CHANGE = { 'x-cm': '1' };                   // what the server wants on a change (cloud.mjs)
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const at = (name) => `/api/saves/${encodeURIComponent(name)}`;
// Dates in the page's language, or the browser's own format when the page is in English.
const dateLocale = () => (language() === 'en' ? undefined : language());
const when = (time) => new Date(time).toLocaleString(dateLocale(), { dateStyle: 'medium', timeStyle: 'short' });

// The account as the server sees it: { auth: false } (no accounts on this server), { auth: true, user: null } (signed
// out), or the user; null when the server could not be asked (no connection).
export async function fetchMe(timeoutMs = 8000) {
  try {
    const r = await fetch('/api/me', { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) });
    return r.ok ? withNoDays(await r.json()) : null;
  } catch {
    return null;
  }
}

const PAUSES = [3000, 10000];   // the pauses before a request of the cloud saves is tried again
const ROOM_PAUSES = [2000, 5000, 8000];            // downInstead
const ROOM_GREW = 16 * 1048576;                    // roomCame: less is the storage's own ups and downs
// A save packed for the cloud, and a cloud save unpacked: through a file on the browser's disk (disk.js), not whole in the
// page's memory. { blob, done, onDisk }; done() once the bytes are kept elsewhere.
const gzip = (blob) => packed(() => steady(blob).pipeThrough(new CompressionStream('gzip')));

// Cloud saves that this device does not bring down by itself: the tab closed during the last try (an iPhone, 18 November 2026:
// iOS closed it while a 446 MB save came at the start, and again at each start after). The next start leaves such a
// save in the cloud (loader.js, from the sudden-stop mark of lastvisit.js), and the Account dialog has it with "Get it
// here". { name: since (ms) } in localStorage, for this browser.
const KEPT_KEY = 'cm0102-cloud-kept';
// The names (lower case) the sync file of this browser knows as saves of the cloud, kept or lost from it: a visit of an
// account with no Cloud Saves runs no sync, but the older copies of those saves still stay (saves.js removeOrphanCopies).
export function syncedNames(FS) {
  try {
    const s = JSON.parse(FS.readFile(STATE, { encoding: 'utf8' }));
    return new Set([...Object.entries(s.saves ?? {}).filter(([, e]) => heldInCloud(e)).map(([n]) => n), ...Object.keys(s.lost ?? {})].map((n) => n.toLowerCase()));
  } catch { return new Set(); }
}
// The start's tidy-up of older copies (loader.js), after the cloud sync. A copy goes when its save is not here and the cloud
// does not keep it: neither held nor lost (syncedNames, cloud.keeps). A lost save's copies stay (a store wipe, a drop, an
// error never counts as a deletion), except those made before a marker of the player's own Delete of that save on another
// device (state.deleted, from the list's deleted; cloud.mjs markDeleted). A save the cloud holds keeps every copy. Never
// throws: an exception here would leave the game loading for ever; it is logged, and nothing more is removed. { n, bytes }.
export function tidyCopies(FS, { cloud = null, all = false, log = () => {} } = {}) {
  let gone = { n: 0, bytes: 0 };
  try {
    let s = {};
    try { s = JSON.parse(FS.readFile(STATE, { encoding: 'utf8' })) ?? {}; } catch { /* no sync file */ }
    const lower = (o, keep = () => true) => new Map(Object.entries(o ?? {}).filter(([, e]) => keep(e)).map(([n, e]) => [n.toLowerCase(), e]));
    const held = lower(s.saves, heldInCloud), lost = lower(s.lost), marks = lower(s.deleted);
    const keep = (name, f) => {
      const low = name.toLowerCase();
      if (held.has(low) || cloud?.holds?.(name)) return true;
      if (!lost.has(low) && !cloud?.keeps(name)) return false;
      const at = marks.get(low) ?? cloud?.deletedAt?.(name);
      return !(at > +f.mtime);                         // no marker, or the copy is newer than the removal: it stays
    };
    gone = removeOrphanCopies(FS, { inCloud: keep, log, all });
  } catch (e) { log(`page: older copies not tidied: ${e?.message ?? e}`); }
  try { cloud?.forgetLost(listSaves(FS).backups.map((f) => ownerOfCopy(f.name)).filter(Boolean)); }
  catch (e) { log(`page: cloud saves: the names of lost saves not tidied: ${e?.message ?? e}`); }
  return gone;
}

export function keptInCloud() { try { return JSON.parse(localStorage.getItem(KEPT_KEY) ?? '{}') ?? {}; } catch { return {}; } }
export function keepInCloud(name, on = true) {
  const k = keptInCloud();
  if (on) k[name] = Date.now(); else delete k[name];
  try { localStorage.setItem(KEPT_KEY, JSON.stringify(k)); } catch { /* not kept: it comes down as before */ }
}

// A cloud save downloaded as the .sav file the game reads, unpacked as it comes (file=1: a save this site holds, of a
// newer release or a withdrawn preview, goes too; review C29). Resolves to its size in bytes; throws on a failure.
export async function downloadCloudSave(name) {
  const r = await fetch(`/api/saves/${encodeURIComponent(name)}?file=1`, { cache: 'no-store', credentials: 'same-origin' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const blob = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  return blob.size;
}
// A name for the game played on the main site when the cloud holds a save of the same name from the preview (a newer
// release), free among the names taken (lower case).
export function mainSiteName(name, taken) {
  return saveName(`${name.slice(0, -4)} (main site).sav`, taken);
}

// A large save goes up at most every BIG_EVERY_MS, and when the tab is left (force): a player who saves a game of
// 690 MB every few game days would otherwise send it again at each save (about 300 MB packed, minutes on a home
// connection), and the sync of the others would wait behind it. Its first upload goes at once. Not on an iPhone, an
// iPad or an Android phone (hold: false): they stop a page seconds after it is left, before a large upload is done, so
// the save waited and the other device played the older copy (docs/research/2026-12-06-cloud-save-copies.md).
export const BIG_SAVE = 100 << 20;
export const BIG_EVERY_MS = 10 * 60000;
const recentlyRefused = (e, now = Date.now()) => Boolean(e?.refused) && now >= e.refused.at && now - e.refused.at < BIG_EVERY_MS;
const SMALL_SAVE = 20 << 20;      // goes up before anything comes down (planSync)

// v (a version of a save here) is the cloud's version c: by fingerprints when both have one, else the same length and the
// same save time to the millisecond (the upload names the file's own mtime as saved).
const isTheSame = (c, v) => {
  if (!v || !c) return false;
  if (v.sha && c.sha) return v.sha === c.sha;
  return c.rawSize === v.size && c.saved === v.mtime;
};

// The plan of one sync: what to do with each save, from the local files, the cloud's list and the state. A save changed
// both here and in the cloud: the one here goes up over the cloud's when it is the newer (its time against the cloud's
// saved); else both are kept, the cloud's as "… (other device)".
// local: Map name -> { size, mtime, sha }, cloud: Map name -> { etag, rawSize, saved, sha }, state: name -> { etag, size,
// mtime, sha, removed, upAt, sending, refused }. refused: the saves that the cloud refused over its own version a while ago ({ etag, at }), below. held: the large saves that wait (BIG_EVERY_MS). Each job has why, for the log.
//
// sha: the fingerprint of a save, the SHA-256 of its bytes (hex). The cloud keeps it with each save sent since
// December 2026 (metadata, beside raw-size and saved); here it is known for a version once worked out (fingerprints).
// Two versions with fingerprints are the same save exactly when the fingerprints are equal, whatever their times: a
// save sent again, or brought down and saved at another time, is never kept twice. Without a fingerprint on either side,
// the length and the save time decide, as before.
//
// A cloud copy that this device sent itself is not a change made elsewhere: an upload can go through after its tab
// closed (a save sent when the tab is left), and the page then never records its etag. The next start took the cloud's
// new etag for another device's save and brought it down as "… (other device)", at every reload (an iPhone, 21 November
// 2026). The copy is this device's when it is the file here, or the version this device was sending (state.sending,
// written before an upload starts).
//
// The cloud's version that is already here under another name (the "… (other device)" copy of an earlier sync that was
// cut before both versions went up) is not brought down again: the save here goes up over it (docs/research/
// 2026-12-06-cloud-save-copies.md: each cut sync made one more "(other device) (2)").
//
// older (state, and in its sending): the version this browser's storage still had when a newer one went up from the tab's
// memory (no room for both: vault.js persist). When that older one is the save here, the tab closed before the newer one
// was stored: it is no change, and the cloud's comes down over it (instead: the older one may go to make room), never the
// older one up over the cloud's. A save played on from the older one (no connection at the start, or no room for the
// cloud's) goes over the cloud's with the server keeping that one. sentNow: the names sent in this visit, whose newer versions
// follow the one that was sent.
//
// A cloud save of a newer release (newer: made on the Club Legends preview, preview.mjs) is never brought here and never
// sent over: the engine here would read it wrong. A save here of the same name that changed (the game played here) is
// set aside before the game starts (replace): renamed "<name> (main site).sav" and sent under that name ('aside'), so
// both games stay. While the game runs it waits. Once this site runs that release, the cloud's save is like any other.
// The order (web/README.md, "The order of a sync"), for what a lost connection, a stop or a full disk can cost:
// 1. up, the saves under SMALL_SAVE, small ones first: that version is only in this browser, and on a disk that is nearly full Chromium
//    deletes the site's whole storage after a write that found no room (a download, or a large save stored or packed; review C560);
// 2. down, what another device changed of the saves here: played on from the old one, that goes over the later one (review C561: a large
//    upload that never got through ended each sync before it);
// 3. both and aside; 4. up, the large saves; 5. down, what is new from elsewhere; 6. up, what the cloud has no place for.
// places: how many new saves the cloud still takes. With too few, those that another device's version needs come first (both, aside, and a
// copy that waits), then the first ones of local (the newest).
// beside (state, and the job): the copy "… (other device)" here that holds the cloud's version, while it is not in the cloud itself (overCopy).
// unreadable: the saves here that the browser can no longer read (vault.js, unreadable: name -> { size, mtime }). Not in
// local, but their records stay, and the failure may pass (review C45).
// knew (state): the ETags of the last ten versions that this device had of the save, or went over. A list that names one of them again, older than the one here,
// tells of the past (a store that is behind for one file: it may be what a player's save met, 27 December 2026): no change made elsewhere, and it does not
// come down over the save here. A later one is another device's, that sent the same bytes again (the same bytes have the same ETag).
// doubt (state): the store refused the version of this save that it names itself, at this device's last upload or download of it. Only then the clock speaks against an
// older version that this device never had: on a healthy store another device's clock may just be slow (review C624).
const KNOWS = 10;
const carried = (e, etag, over = null) => {
  const knew = [...new Set([over, e?.etag, ...(e?.knew ?? [])])].filter((x) => x && x !== 'none' && x !== etag).slice(0, KNOWS);
  return { ...(knew.length ? { knew } : {}), ...(e?.doubt ? { doubt: true } : {}) };
};
// The same version of a file ({ size, mtime, sha }): its fingerprints decide where both are known. A name says nothing: another career can have it by now.
const isVersion = (v, was) => Boolean(v && was) && v.size === was.size && v.mtime === was.mtime && !(v.sha && was.sha && v.sha !== was.sha);
export function planSync(local, cloud, state, { replace = true, now = Date.now(), force = false, hold = true, unreadable = new Map(), sentNow = new Set(), places = Infinity } = {}) {
  const jobs = [], settle = {}, forget = [], held = [], refused = [];
  const record = (etag, l, sha = l.sha) => (sha ? { etag, size: l.size, mtime: l.mtime, sha } : { etag, size: l.size, mtime: l.mtime });
  for (const name of new Set([...local.keys(), ...cloud.keys(), ...Object.keys(state)])) {
    const l = local.get(name), c = cloud.get(name), e = state[name];
    const isHere = (v) => Boolean(l && v) && v.size === l.size && v.mtime === l.mtime;
    const isCopyOf = (v) => isTheSame(c, v);
    const older = sentNow.has(name) ? null : e?.older, wentBack = isHere(older), localChanged = Boolean(l) && !isHere(e) && !wentBack;
    // The cloud's version already kept here as one of this save's "… (other device)" copies.
    const keptAs = () => [...local].find(([n, v]) => isOtherDeviceName(n, name) && isCopyOf(v))?.[0] ?? null;
    if (!l && !c) { forget.push(name); continue; }
    if (c?.newer) {                                               // made on the preview: it stays in the cloud
      if (l && (!e || localChanged) && replace) jobs.push({ do: 'aside', name, why: `the cloud's is of a newer release (${c.game}): the save here goes up as another save` });
      continue;
    }
    if (!c) {                                                     // only here
      // removed from the cloud: in Saved games (removed), on another device (it had a cloud copy: etag), or too large
      // for it. A save never sent (a kept copy whose first upload was cut: etag null) goes up.
      if (e && !localChanged && (e.removed || e.tooBig || e.etag)) { if (!e.removed) settle[name] = { ...e, removed: true }; continue; }
      jobs.push({ do: 'up', name, base: 'none', why: 'only here' });
      continue;
    }
    // A save here that the browser cannot read now: the cloud's replaces it only when the record is the version the cloud
    // has (the state's size and time); else the cloud's comes in beside it as "… (other device)" (copy), once, and the
    // record stays: it may read again, with play that did not go up.
    const u = !l ? unreadable.get(name) : null;
    if (u && !(e && e.size === u.size && e.mtime === u.mtime)) {
      if (!keptAs()) jobs.push({ do: 'copy', name, why: 'cannot be read here, and the one here may be newer than the cloud\'s: the cloud\'s comes in beside it' });
      continue;
    }
    if (!l) { jobs.push({ do: 'down', name, why: 'only in the cloud' }); continue; }        // a new save from elsewhere
    if (!e) {
      // Both, never synced here (the first sign-in on a device with a copy): the same save by fingerprints, else when its
      // length and time agree.
      const same = l.sha && c.sha ? l.sha === c.sha : c.rawSize === l.size && Math.abs((c.saved ?? 0) - l.mtime) < 2000;
      if (same) settle[name] = record(c.etag, l, l.sha ?? c.sha);
      else if (l.mtime > (c.saved ?? 0)) jobs.push({ do: 'up', name, base: c.etag, over: true, why: 'here and in the cloud, never synced on this device; the save here is the newer' });
      else if (keptAs()) jobs.push({ do: 'up', name, base: c.etag, beside: keptAs(), why: `here and in the cloud, never synced on this device; the cloud's is kept here already as ${keptAs()}` });
      else jobs.push({ do: 'both', name, cloud: c, why: 'here and in the cloud, never synced on this device; the cloud\'s is the newer' });
      continue;
    }
    // The cloud's etag changed but not its bytes (the same save sent again): not a change made elsewhere.
    const past = c.etag !== e.etag && Boolean(e.knew?.includes(c.etag)) && c.saved < e.mtime;
    const resent = c.etag !== e.etag && !past && Boolean(c.sha && e.sha) && c.sha === e.sha;
    if (resent) settle[name] = { ...e, etag: c.etag };
    const cloudChanged = c.etag !== e.etag && !resent && !past;
    if (cloudChanged && isCopyOf(l)) { settle[name] = record(c.etag, l, l.sha ?? c.sha); continue; }
    const sentOlder = !sentNow.has(name) && cloudChanged && isCopyOf(e.sending) ? e.sending.older : null;
    const behind = Boolean(older || sentOlder);
    if (wentBack || isHere(sentOlder)) {
      if (replace) jobs.push({ do: 'down', name, instead: true, why: 'this device sent it from memory, and its storage has the version before' });
      continue;
    }
    if (behind && localChanged) {                                 // played on from the version before: neither is the later
      jobs.push({ do: 'up', name, base: c.etag, over: true, why: 'played on from the version before the cloud\'s, which the server keeps 30 days' });
      continue;
    }
    if (cloudChanged && isCopyOf(e.sending)) {                    // this device's upload; the save here changed since
      jobs.push({ do: 'up', name, base: c.etag, why: 'changed here since this device sent the cloud\'s copy' });
      continue;
    }
    if (!localChanged && !cloudChanged) continue;
    if (!localChanged) {
      if (!replace) continue;
      // In doubt (above), and the one here is the later by its own time and in the cloud under no other name (keepBoth's two uploads leave it as "… (other
      // device)"): it may be in this browser only, and a download would end it. Both are kept.
      const elsewhere = () => [...cloud].some(([n, v]) => n !== name && isTheSame(v, l));
      if (e.doubt && l.mtime > (c.saved ?? Infinity) && !elsewhere()) jobs.push({ do: 'both', name, cloud: c, why: 'the store contradicts itself, and the cloud\'s is older than the save here, which is nowhere else' });
      else jobs.push({ do: 'down', name, why: 'changed in the cloud, not here' });
      continue;
    }
    if (!cloudChanged) {
      if (!force && hold && l.size >= BIG_SAVE && e.upAt && now >= e.upAt && now - e.upAt < BIG_EVERY_MS) { held.push(name); continue; }
      jobs.push({ do: 'up', name, base: c.etag, ...(!e.beside ? {} : isVersion(local.get(e.beside), e.besideAs) ? { beside: e.beside } : { over: true }), why: resent ? 'changed here (the cloud has the same bytes under a new etag)' : 'changed here' });
      continue;
    }
    // Changed on both sides: the newer save wins when it is the one here (it goes up over the cloud's: over; the server
    // keeps the cloud's 30 days, cloud.mjs keepReplaced). When the cloud's is the newer, both are kept, so the game played here is not lost;
    // unless the cloud's is here already as a kept copy.
    if (l.mtime > (c.saved ?? 0)) { jobs.push({ do: 'up', name, base: c.etag, over: true, why: 'changed here and in the cloud; the save here is the newer' }); continue; }
    const kept = keptAs();
    if (kept) { jobs.push({ do: 'up', name, base: c.etag, beside: kept, why: `changed here and in the cloud; the cloud's is kept here already as ${kept}` }); continue; }
    jobs.push({ do: 'both', name, cloud: c, why: 'changed here and in the cloud; the cloud\'s is the newer' });
  }
  // Refused over the very version that the cloud says it has (send): the whole file would go again at each sync, once a minute. It is tried again after
  // BIG_EVERY_MS, of any size, and when a computer's tab is left; on a phone (hold: false) that is each look at another app (review C623).
  for (const j of jobs.filter((x) => x.do === 'up')) {
    if ((force && hold) || state[j.name]?.refused?.etag !== j.base || !recentlyRefused(state[j.name], now)) continue;
    jobs.splice(jobs.indexOf(j), 1);
    refused.push(j.name);
  }
  const size = (j) => local.get(j.name).size, ups = jobs.filter((j) => j.do === 'up').sort((a, b) => size(a) - size(b)), copies = new Set(ups.map((j) => j.beside));
  const twice = jobs.filter((j) => j.do === 'both' || j.do === 'aside'), isNew = (j) => j.do === 'down' && !local.has(j.name);
  const fresh = jobs.filter((j) => j.do === 'up' && j.base === 'none').sort((a, b) => copies.has(b.name) - copies.has(a.name));
  const late = new Set(fresh.slice(Math.max(places - twice.length, 0))), going = ups.filter((j) => !late.has(j)), small = (j) => size(j) < SMALL_SAVE;
  return { jobs: [...going.filter(small), ...jobs.filter((j) => (j.do === 'down' && !isNew(j)) || j.do === 'copy'), ...twice, ...going.filter((j) => !small(j)), ...jobs.filter(isNew), ...ups.filter((j) => late.has(j))],
    settle, forget, held, refused };
}

// This device, as the account's other devices name it in a note of a save not in the cloud yet (leaveNotes): its kind and
// its browser from the user agent ("iPhone (Safari)", "Windows (Chrome)"). Proper names: not translated. touch: the
// screen's touch points (an iPad asks for the Mac's pages and says Macintosh).
export function deviceName(ua = '', touch = 0) {
  const kind = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? 'iPad' : /iPhone|iPod/.test(ua) ? 'iPhone'
    : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'Chromebook' : /Windows/.test(ua) ? 'Windows'
      : /Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg(A|iOS)?\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return kind && browser ? `${kind} (${browser})` : kind || browser || 'Browser';
}
// This browser's id among the account's devices (kept in its storage), and its name.
function thisDevice() {
  let id = null;
  try {
    id = localStorage.getItem('cm-device');
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(id ?? '')) { id = crypto.randomUUID().replace(/-/g, ''); localStorage.setItem('cm-device', id); }
  } catch { id ??= crypto.randomUUID?.().replace(/-/g, '') ?? null; }
  return { id, name: deviceName(globalThis.navigator?.userAgent, globalThis.navigator?.maxTouchPoints ?? 0) };
}

// game: the release of the engine this page loaded (files.json game, fixed for the tab's life). Each sync call names it
// (x-cm-game); a server of another release (a promote of the preview while this tab stayed open) answers 409 reload,
// and the sync pauses until the page is reloaded (paused): the saves here stay as they are, and play, save, load and
// Download go on; what is not in the cloud goes after the reload.
// onTry(name): a save that did not fit the last time (state.unfit) is coming while the game runs; onTry(null): that try is over. The start's own are in onStep.
// unreadable(): the saves here the browser can no longer read, name -> { size, mtime } (vault.js, unreadable).
export function createCloudSync({ FS, sync, log, toast, account, onWrote = () => {}, holdBig = true, device = thisDevice(), game = null, unreadable = () => new Map(),
  notKept = () => null, onTry = () => {} }) {
  let state = { account, saves: {} };
  try {
    const kept = JSON.parse(FS.readFile(STATE, { encoding: 'utf8' }));
    if (kept.account === account && kept.saves) state = kept;
    else if (kept.saves) {
      // Another account signs in here: its records go, but the older copies in this browser belong to the browser's files, not to
      // an account (review C121). The names its cloud held or had lost stay known as lost; each is cleared when the save is here
      // again, when the player removes it, or when no copy of it is left.
      const names = { ...(kept.lost ?? {}), ...Object.fromEntries(Object.entries(kept.saves).filter(([, e]) => heldInCloud(e)).map(([n]) => [n, Date.now()])) };
      // They are the other account's: a marker of this account never matches them (review C143), and its markers stay behind.
      if (Object.keys(names).length) { state.lost = names; state.inherited = Object.fromEntries(Object.keys(names).map((n) => [n, 1])); }
    }
  } catch { /* the first sync on this browser */ }
  let chain = Promise.resolve(), busy = new Set(), held = new Set(), saidRefused = new Set(), stopped = false, full = false, last = null, count = null, max = null;
  let limits = { packed: 0, raw: 0 };            // what the cloud takes of one save (the saves list), 0: not told
  let notes = [];                                 // the list's notes of saves not in the cloud yet (cloud.mjs, ?unsent)
  let replacedOnes = [];                          // the versions that a later save went over, kept 30 days: { name, at, saved }
  let newestThere = null;                         // the time of the newest save of the last list (newest)
  let newerSaves = [];                            // the list's saves of a newer release, made on the preview (planSync)
  // A file of the game's Auto Save that never was in the cloud: it stays in this browser (web/README.md, "Auto Save").
  const staysHere = (f) => !state.saves[f.name] && madeByAuto(FS, f);
  const sentNow = new Set();                      // the names sent in this visit (planSync)
  // The saves of the cloud that this browser's storage did not take: each waits, for a try fetches it again, up to the whole of it (31 December 2026: 270 MB once a
  // minute and at each look at another tab). Until the site uses so much less that it fits (roomCame), the player asks (tryRoom), or the next visit.
  // name -> { went: the bytes that did go in, usage: what the site used right before the try, rawSize }, null for a first failure that names no room: tried once more, and when
  // the storage does not work at all then (outOfRoom), { until }: no lack of room, and tried every BIG_EVERY_MS.
  // Chromium's free room says nothing (10 GB more than is used, however full the disk is), so only what the site itself uses is compared.
  const noRoom = new Map();
  // state.unfit: those of them that this device never had, by name, for the next visit: its start does not wait for them, and they are tried once while the game runs. One that
  // was here is tried at the start, each time: no file is replaced while the game runs, and the player would go on with the older one.
  const isNew = (j) => j.do === 'down' && !state.saves[j.name] && !isHere(j.name);
  let roomWaits = [];                             // those of them that the last sync would have fetched
  const cameRoom = (name, rawSize, room) => {
    const w = noRoom.get(name);
    if (!w || w.until) return !w || Date.now() >= w.until;
    if (rawSize && rawSize < w.rawSize && rawSize <= Math.max(w.went, w.rawSize / 2)) return true;        // a version that is much smaller; never the one that was tried (review C638)
    return (w.usage != null && room?.usage != null && w.usage - room.usage >= Math.max(ROOM_GREW, (rawSize || w.rawSize || Infinity) - w.went));
  };
  const noted = new Set(), noting = new Map();    // the notes the server took, and those on their way: '<name> <time>'
  const listeners = new Set();
  const changed = () => { for (const f of listeners) f(); };
  let paused = null;                               // { game: the server's release } once it asked for a reload
  let otherSite = null;                            // the site whose page changes the cloud, when the server refused this one
  const PAUSED = 'cloud sync paused until the page is reloaded';
  // fetch for the sync's own calls to this server: with the tab's release; a 409 reload pauses the sync for good.
  const call = async (url, opts = {}) => {
    if (paused) throw Object.assign(new Error(PAUSED), { paused: true, key: 'Cloud sync waits for a reload of the page.' });
    const own = typeof url === 'string' && url.startsWith('/');
    const r = await request(url, own && game ? { ...opts, headers: { ...(opts.headers ?? {}), 'x-cm-game': game } } : opts);
    if (own && r.status === 409) {
      const j = await r.clone().json().catch(() => null);
      if (j?.error === 'reload') {
        paused = { game: typeof j.game === 'string' ? j.game : null };
        log(`page: cloud saves: the site runs ${paused.game ?? 'another release'} now and this page ${game ?? 'an older one'}: the sync waits for a reload`);
        changed();
        throw Object.assign(new Error(PAUSED), { paused: true, key: 'Cloud sync waits for a reload of the page.' });
      }
    }
    // Refused as not from this site (cloud.mjs): the server names the site whose page changes the cloud; when that is
    // another address than this page's, the panel says to open the game there in place of "sign in again".
    if (own && r.status === 403 && !otherSite) {
      const j = await r.clone().json().catch(() => null);
      const site = typeof j?.site === 'string' && /^https?:\/\/[^/\s]+$/.test(j.site) ? j.site : null;
      if (j?.error === 'not from this site' && site && site !== (typeof location === 'undefined' ? '' : location.origin)) {
        otherSite = site;
        log(`page: cloud saves: refused here; they work at ${site}`);
        toast(t('Cloud Saves work at {site}: open the game there.', { site: new URL(site).host }), { kind: 'bad', ms: 10000 });
      }
    }
    return r;
  };
  const keep = () => { FS.writeFile(STATE, JSON.stringify(state)); sync(); };
  // The markers of removals (state.deleted), and the lost names inherited from another account (state.inherited), are kept
  // only while their name is lost.
  const pruneMarks = () => {
    for (const k of ['deleted', 'inherited']) {
      if (!state[k]) continue;
      for (const n of Object.keys(state[k])) if (!state.lost?.[n]) delete state[k][n];
      if (!Object.keys(state[k]).length) delete state[k];
    }
  };
  const inVault = (name) => { try { return Boolean(FS.lookupPath(`${SAVE_DIR}/${name}`).node?.vault); } catch { return false; } };
  const stat = (name) => {
    const st = FS.stat(`${SAVE_DIR}/${name}`);
    return { size: st.size, mtime: +new Date(st.mtime) };
  };
  // The fingerprint of a local file's version, when worked out before (prints), or of the version last the same in both
  // places (its state).
  const printOf = (name, v) => {
    const p = state.prints?.[name], e = state.saves[name];
    if (p && p.size === v.size && p.mtime === v.mtime) return p.sha;
    return e?.sha && e.size === v.size && e.mtime === v.mtime ? e.sha : undefined;
  };
  const remember = (name, v, sha) => { if (sha) (state.prints ??= {})[name] = { size: v.size, mtime: v.mtime, sha }; };
  // A local file's fingerprint, read from its stored copy in a worker (sha256.js); null when the file changed meanwhile.
  async function printFile(name) {
    await storedFirst(FS, `${SAVE_DIR}/${name}`);
    const before = stat(name);
    let bytes = readBlobNow(FS, `${SAVE_DIR}/${name}`);
    if (bytes instanceof Promise) bytes = await bytes;
    const sha = await fingerprint(bytes instanceof PartsFile ? bytes : new Blob([bytes]));
    bytes = null;
    const now = stat(name);
    if (!sha || now.size !== before.size || now.mtime !== before.mtime) return null;
    remember(name, before, sha);
    return sha;
  }
  // An answer of 500 and up (the server, or the cloud store behind it, did not take it) can be tried again.
  const fail = (what, r) => Object.assign(new Error(`${what}: HTTP ${r.status}`), { again: r.status >= 500 });

  // A request that the server or the store did not take, or that lost its connection, is tried twice more after a
  // pause; then the job waits for the next sync (each minute: loader.js).
  async function retrying(what, request, signal, pauses = PAUSES) {
    for (let i = 0; ; i++) {
      try {
        const r = await request();
        if (r?.status >= 500 && r.status !== 507 && i < pauses.length) throw fail(what, r);      // 507: no place left, which a second try does not change
        return r;
      } catch (err) {
        const again = err.again || err instanceof TypeError;    // TypeError: fetch lost the connection
        if (!again || i >= pauses.length || signal?.aborted) throw err;
        log(`page: cloud saves: ${err.message}; again in ${pauses[i] / 1000} s`);
        await new Promise((ok, no) => {
          const t = setTimeout(ok, pauses[i]);
          signal?.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }, { once: true });
        });
      }
    }
  }

  // A save the cloud does not take for its size: it stays here, the sync goes on with the others, and it is not sent
  // again until it changes (state: tooBig with its size and time; planSync then leaves it). A player's log had a 413
  // that stopped the whole sync, so the saves after it never went up, and the sync, failed as a whole, packed and sent
  // that save again each minute (15 November 2026).
  // why: the English, for the log; shown: the same in the page's language (a reason from the server stays as it came).
  function tooBig(name, before, why, shown = why) {
    const e = state.saves[name];
    if (!(e?.tooBig && e.size === before.size && e.mtime === before.mtime)) {
      // Not in this browser either (notkept.js): that line instead.
      toast(notKept() ?? t('{name} is too large for Cloud Saves ({why}): it stays in this browser. Download it in Saved games to keep a copy.', { name, why: shown }), { kind: 'bad', ms: 12000 });
      log(`page: cloud saves: ${name} is too large for the cloud (${why}): it stays here`);
    }
    state.saves[name] = { etag: e?.etag ?? null, size: before.size, mtime: before.mtime, tooBig: true, ...carried(e, e?.etag), ...(e?.beside ? { beside: e.beside, besideAs: e.besideAs } : {}) };
    return { tooBig: true };
  }

  async function up(name, base, signal, over = false, quiet = false) {
    const older = await storedFirst(FS, `${SAVE_DIR}/${name}`);   // a save just written: read the stored copy, not memory
    const its = older ? { older } : {}, before = { ...stat(name), ...its };   // older: the storage could not take this one (planSync)
    const known = printOf(name, before);                        // its fingerprint, when this version's is known
    let bytes = readBlobNow(FS, `${SAVE_DIR}/${name}`);       // with the stat above: the same version of the file
    // A placeholder: from the browser's storage. One that cannot be read there (the browser deleted it, gonesaves.js) does not hold up the
    // others (review C560).
    if (bytes instanceof Promise) bytes = await bytes.catch((e) => { throw Object.assign(new Error(e?.message ?? String(e), { cause: e }), { again: true, notPacked: true }); });
    const rawSize = bytes.size ?? bytes.length;
    const mb = (n) => `${(n / 1048576).toFixed(0)} MB`;
    if (limits.raw && rawSize > limits.raw) {
      return tooBig(name, before, `${mb(rawSize)}; the cloud takes ${mb(limits.raw)}`, t('{size}; the cloud takes {most}', { size: mb(rawSize), most: mb(limits.raw) }));
    }
    // The version going up, kept before it goes: if the tab closes after the store took it but before its answer came, the
    // next start knows the cloud's copy for this device's own (planSync), not another device's.
    state.saves[name] = { ...(state.saves[name] ?? {}), sending: { size: rawSize, mtime: before.mtime, ...its } };
    keep();
    // Its fingerprint in a worker while it is packed (the game does not wait for either); it goes with it as metadata.
    const blob = bytes instanceof PartsFile ? bytes : new Blob([bytes]);
    bytes = null;
    const printing = known ?? fingerprint(blob);
    const packed = await gzip(blob), body = packed.blob;        // a Blob: the same body for each try
    try {
      const sha = (await printing) ?? null;
      if (sha) {
        remember(name, before, sha);
        state.saves[name] = { ...state.saves[name], sending: { size: rawSize, mtime: before.mtime, sha, ...its } };
        keep();
      }
      return await send(name, base, signal, before, body, rawSize, sha, over, quiet);
    } finally { await packed.done(); }
  }
  async function send(name, base, signal, before, body, rawSize, sha, over, quiet) {
    const mb = (n) => `${(n / 1048576).toFixed(0)} MB`;
    if (limits.packed && body.size > limits.packed) {
      return tooBig(name, before, `${mb(body.size)} packed; the cloud takes ${mb(limits.packed)}`, t('{size} packed; the cloud takes {most}', { size: mb(body.size), most: mb(limits.packed) }));
    }
    // This version is in the cloud under etag.
    const settled = (etag, replaced, doubt = false) => {
      state.saves[name] = { etag, size: rawSize, mtime: before.mtime, upAt: Date.now(), ...carried({ ...state.saves[name], doubt }, etag, base), ...(sha ? { sha } : {}), ...(before.older ? { older: before.older } : {}) };
      sentNow.add(name);
      for (const e of Object.values(state.saves)) if (e.beside === name && isVersion(state.saves[name], e.besideAs)) delete e.beside;      // that version is in the cloud
      // The cloud's was another device's, and an earlier one: the server kept it (one of before says nothing, and no line then).
      if (replaced) {
        if (replaced.at) replacedOnes = [{ name, at: replaced.at, saved: replaced.saved }, ...replacedOnes];
        log(`page: cloud saves: ${name} went over another device's earlier save, which the server keeps 30 days`);
        if (!quiet) toast(t('{name} was also saved on another device, earlier. The later save, from this device, was kept. You can bring the other one back for 30 days: Saved games, ⋯ beside the save.', { name }), { ms: 15000 });
      }
    };
    // Straight to the store (direct.js), or through the server when that is off.
    // mine: the fingerprint of the version this device last had of the cloud, so that the server knows it by its bytes (cloud.mjs setAside).
    const mine = state.saves[name]?.sha ?? null;
    let way = 'through the server';                              // for the log: which way the file went
    const r = await retrying(`${name} up`, async () => {
      const d = await upDirect({ url: at(name), body, base, over, mine, signal, log, send: call, fields: { rawSize, saved: before.mtime, ...(sha ? { sha256: sha } : {}) } });
      way = d ? 'straight to the store' : 'through the server';
      return d ?? call(at(name), { method: 'PUT', body, signal, headers: { ...CHANGE, 'x-base-etag': base, 'x-save-time': String(before.mtime),
        ...(sha ? { 'x-save-sha256': sha } : {}), ...(over ? { 'x-over': '1' } : {}), ...(mine ? { 'x-mine-sha256': mine } : {}) } });
    }, signal);
    if (r.status === 409) {
      const j = await r.json();
      // The cloud's save is of a newer release (the preview's, preview.mjs): never sent over; the next sync sets this aside.
      if (j.error === 'newer') { log(`page: cloud saves: ${name}: the cloud's is of a newer release (${j.game}): not sent over it`); return { newer: j.game }; }
      // The cloud's is the very file sent here: this upload, whose answer was lost, and no other device's (review C424).
      if (!isTheSame(j.cloud, { size: rawSize, mtime: before.mtime, sha })) {
        if (j.refused === true) { state.saves[name] = { ...state.saves[name], doubt: true, refused: { etag: base, at: Date.now() } }; keep(); }
        return { conflict: j.cloud, refused: j.refused === true };
      }
      settled(j.cloud.etag, j.replaced);
      log(`page: cloud saves: ${name} is in the cloud: it had arrived before`);
      return { up: true };
    }
    if (r.status === 413 || r.status === 422) {                 // the server's own word on its size (an older page's limit)
      const why = (await r.json().catch(() => ({}))).error ?? `HTTP ${r.status}`;
      if (r.status === 413 || /larger than/.test(why)) return tooBig(name, before, why);
    }
    if (r.status === 507) {
      if (!full && !quiet) toast((await r.json()).error, { kind: 'bad', ms: 8000 });
      full = true;
      return { full: true };
    }
    if (r.status === 401 || r.status === 403) { stopped = true; return {}; }
    if (!r.ok) throw fail(`${name} up`, r);
    const j = await r.json();
    if (!j.etag) throw new Error(`${name} up: the answer does not say that it is in the cloud`);     // the next sync sends it
    log(`page: ${name} is in the cloud (${(j.size / 1048576).toFixed(1)} MB compressed, ${way})`);
    settled(j.etag, j.replaced, j.doubted === true);
    return { up: true };
  }

  // Whether the file is as it was ({ size, mtime }; null: there was none).
  const isStill = (file, was) => {
    let now = null;
    try { now = stat(file); } catch { /* none */ }
    return now ? Boolean(was) && now.size === was.size && now.mtime === was.mtime : !was;
  };
  // The cloud's save into the user folder as file (its own name, or another one). was: the file it goes over ({ size, mtime }),
  // null when there is none. With another one there by now (an upload, a save in the game) it does not come: that one stays,
  // and the next sync finds both.
  async function down(name, file, signal, was = null) {
    const other = () => (isStill(file, was) ? null : 'another save took its name here meanwhile');
    const done = comesIn(file), why = done ? other() : 'a save of that name is being stored here';
    try {
      if (why) { log(`page: ${name} from the cloud waits for the next sync: ${why}`); return null; }
      return await fetched(name, file, signal, other, was);
    } finally { done?.(); }
  }
  async function fetched(name, file, signal, refuse, was) {
    let link = null;                                            // the store's link, its ETag and time (direct.js)
    const r = await retrying(`${name} down`, async () => {
      link = await downDirect({ url: at(name), signal, log, send: call, here: was?.mtime });
      if (link?.older) return null;
      return link?.response ?? call(at(name), { cache: 'no-store', signal });
    }, signal);
    if (link?.older) { if (state.saves[name]) state.saves[name].doubt = true; log(`page: cloud saves: ${name}: the store refuses the version it names, which is older than the save here: the save here stays`); return null; }
    // The cloud's save is of a release this site holds (the preview sent it after the list, or its preview was
    // withdrawn): never into the user folder (review C30). The next list marks it, and planSync leaves it there.
    if (r.status === 409) {
      const j = await r.json().catch(() => ({}));
      if (j.error === 'newer') { log(`page: cloud saves: ${name} in the cloud is now of the release ${j.game}: not brought here`); return null; }
    }
    if (!r.ok) throw fail(`${name} down`, r);
    const etag = link?.etag ?? r.headers.get('etag'), saved = Number(link?.saved ?? r.headers.get('x-saved')) || Date.now();
    // The fingerprint of the version fetched, as the answer that brought it says (none when it has none), never the list's:
    // another device may have sent a newer version since the list (code review C17).
    const print = link?.response === r ? link.sha ?? null : r.headers.get('x-save-sha256') || null;
    // Unpacked as it comes and stored in parts (storeSaveStream, vault.adoptStream): never whole in the page's memory. An
    // iPhone kept the whole save in memory, and iOS closed the tab at each start (18 November 2026).
    let went = 0;
    const why = await storeSaveStream(FS, file, r.body.pipeThrough(new DecompressionStream('gzip')), { mtime: saved, refuse, onBytes: (n) => { went = n; } }).catch((err) => {
      if (err instanceof TypeError || err?.name === 'AbortError' || err?.name === 'TimeoutError') throw err;    // the connection, a stop
      throw Object.assign(new Error(`${file} down: the browser's storage did not take it (${err?.name ?? 'Error'}: ${err?.message ?? err})`), { notStored: true, cause: err, went });
    });
    if (why) { log(`page: ${name} from the cloud was not taken: ${why}`); return null; }
    log(`page: ${name} came from the cloud (${(stat(file).size / 1048576).toFixed(1)} MB, ${link?.response === r ? 'straight from the store' : 'through the server'}, ${inVault(file) ? 'into the browser\'s storage in parts' : 'unpacked whole'})`);
    onWrote();
    const got = stat(file);
    remember(file, got, print);
    return { etag, saved, ...got, ...(print ? { sha: print } : {}) };
  }

  // Changed on both sides: the cloud's version comes in under another name and goes up under it, then this device's
  // version goes up under the name.
  // The cloud's save in place of the version before it (planSync, instead). Where there is no room for both, the one here
  // goes first: the cloud has the later one. On any other failure of the storage it stays, and the next sync gets the cloud's.
  // The download is the try of the room the save needs; when its error does not say which it is, it runs a second time
  // (outOfRoom). A disk that was full gives the room back only a while after (Chromium: up to 13 s), so the save is asked for
  // again; if it still does not fit, or the tab closes, the next sync gets it.
  async function downInstead(name, signal, was) {
    const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
    for (let again = false; ; again = true) {
      try { return await down(name, name, signal, was); } catch (err) {
        if (!err.notStored) throw err;
        if (await outOfRoom(err.cause, again)) break;
        if (again || signal?.aborted) throw err;
      }
      await pause(ROOM_PAUSES[0]);
    }
    // The game may have saved during the download: that one is not the version before the cloud's (review C360).
    if (!isStill(name, was)) { log(`page: ${name} from the cloud waits for the next sync: no room, and another save took its name here meanwhile`); return null; }
    log(`page: cloud saves: no room for ${name} from the cloud beside the version before it: that one goes`);
    await dropSave(FS, `${SAVE_DIR}/${name}`);
    onWrote();
    for (let i = 0; ; i++) {
      try { return await down(name, name, signal); } catch (err) {
        if (!err.notStored || i >= ROOM_PAUSES.length || signal?.aborted) throw err;
        await pause(ROOM_PAUSES[i]);
      }
    }
  }
  // The names that a new save here must not take, in small letters: also of the saves that cannot be read now, whose records stay (review C565).
  const takenNames = (cloudNames) => new Set([...listSaves(FS).saves.map((f) => f.name), ...Object.keys(state.saves), ...cloudNames, ...unreadable().keys()].map((n) => n.toLowerCase()));
  const waits = (name) => Object.assign(new Error(`${name} up: the other device's version is not kept in the cloud yet, so nothing goes over it`), { again: true });
  // The copy of name's other version that is here as it came, and not in the cloud yet; null when there is none.
  const waitingCopy = (name) => {
    const { beside, besideAs } = state.saves[name] ?? {}, its = state.saves[beside];
    return beside && !its?.etag && !its?.removed && isHere(beside) && isStill(beside, besideAs) ? beside : null;
  };
  // state.outdated: a waiting copy that a later version of the other device came in beside, while a game ran here (keepBoth). It is not sent, and
  // goes at the next start (dropOutdated). One played on here since is a save like any other. later: that later version as it came, { name, size,
  // mtime, sha }. The copy goes only while that very version is here, whole, and the cloud has no other one of its name (which would take its place here):
  // the name can be another career's by now. Deleted, played on, renamed, not to be read, or a note that does not say it all (one of before 26 December 2026 has the name alone): the copy stays, and is sent.
  const isHere = (name) => listSaves(FS).saves.some((f) => f.name === name);
  const isOutdated = (name) => {
    const o = state.outdated?.[name];
    return Boolean(o?.later?.sha) && isStill(name, o) && isStill(o.later.name, o.later);
  };
  async function dropOutdated(replace, inCloud) {
    for (const n of Object.keys(state.outdated ?? {})) {
      const later = state.outdated[n].later, theirs = inCloud(later?.name);
      if (isOutdated(n) && (!theirs || theirs.sha === later.sha)) {
        if (!replace) continue;
        const sha = await printFile(later.name).catch(() => null);      // of the file itself, not a remembered one
        if (sha === later.sha && isOutdated(n)) {
          await dropSave(FS, `${SAVE_DIR}/${n}`);
          onWrote();
          log(`page: cloud saves: ${n} goes: a later version of the other device is kept as ${later.name}`);
        }
      }
      delete state.outdated[n];
      keep();
    }
  }
  async function keepBoth(name, cloudNow, cloudNames, signal, replace) {
    // Here already, and the server refused to write over it, as it could not keep it (up, over): the next sync tries again. When the other
    // device played on since, the later version takes the waiting copy's place at a start, not one more copy each time (review C563). One played
    // on here stays. While a game runs no file is replaced, for the game may have it open: the later version comes in beside it, so that the
    // save here can go up in this visit, and the copy of before goes at the next start. One such copy at the most: then the save waits.
    const waiting = waitingCopy(name), instead = replace ? waiting : null;
    if (state.saves[name]?.beside && state.saves[name].etag === cloudNow?.etag) throw waits(name);
    if (waiting && !instead && Object.keys(state.outdated ?? {}).some((n) => isOtherDeviceName(n, name) && isOutdated(n))) throw waits(name);
    const other = instead ?? otherDeviceName(name, takenNames(cloudNames));
    const theirs = await down(name, other, signal, instead ? state.saves[name].besideAs : null);
    if (!theirs) return;
    // The cloud's version is kept here now (as other): for this save it is no longer a change to bring in, so a sync cut
    // before both uploads are done does not bring it down again as "(other device) (2)" (each cut made one more:
    // docs/research/2026-12-06-cloud-save-copies.md). Its own size and time stay, so the save here still goes up. other
    // has no state until it is in the cloud: a cut first upload sends it at the next sync (not "removed from the cloud").
    if (waiting && !instead) (state.outdated ??= {})[waiting] = { ...state.saves[name].besideAs, later: { name: other, size: theirs.size, mtime: theirs.mtime, sha: theirs.sha } };
    const e = state.saves[name];
    state.saves[name] = { ...(e ?? {}), ...carried(e, theirs.etag ?? cloudNow?.etag), etag: theirs.etag ?? cloudNow?.etag ?? null, sha: theirs.sha, beside: other, besideAs: { size: theirs.size, mtime: theirs.mtime, ...(theirs.sha ? { sha: theirs.sha } : {}) } };
    delete state.saves[name].older; delete state.saves[name].sending;
    if (!e) state.saves[name].size = -1;                        // never synced here: the save here counts as changed
    if (!state.saves[name].sha) delete state.saves[name].sha;
    keep();
    const mine = await overCopy(name, other, theirs.etag ?? cloudNow?.etag ?? 'none', signal);
    if (mine.conflict) throw waits(name);
    log(`page: ${name} changed here and elsewhere: the other version is ${other}`);
  }
  // The save here goes over the cloud's version of another device, which is here as other. That copy goes up first; where it cannot
  // (the cloud has no place left), the server keeps the version itself for 30 days (over), or refuses. Never over the only one there is:
  // with a full cloud the other device's game was gone once this browser's storage was (26 December 2026). other can be deleted here, or
  // removed from the cloud, by the player, or played on, or its name can be another career's: then it is no copy of that version (as).
  async function overCopy(name, other, base, signal) {
    const its = state.saves[other], as = state.saves[name]?.beside === other ? state.saves[name].besideAs : null, here = isHere(other) && (!as || isStill(other, as));
    let o = !here || its?.removed ? {} : its?.etag ? { up: true } : full ? { full } : await up(other, 'none', signal, false, true);
    if (o.up && as && !isVersion(state.saves[other], as)) o = {};
    const mine = await up(name, base, signal, !o.up, o.full);
    if (mine.up && o.up) toast(t('{name} was also saved on another device. That version is kept as {other}.', { name, other }), { ms: 9000 });
    if (mine.up && o.full) toast(t('{name} was also saved on another device. That version is kept as {other}, but only in this browser: the cloud holds {n} saves at most. Remove one from the cloud, and it goes up.', { name, other, n: max }), { kind: 'bad', ms: 15000 });
    return mine;
  }

  // The cloud holds a save of this name from the preview (a newer release): the save here is renamed "<name> (main
  // site).sav" and goes up under that name, so neither game is lost; the cloud's stays as it is.
  async function setAside(name, cloudNow, signal) {
    const taken = takenNames(cloudNow.keys());
    const aside = mainSiteName(name, taken);
    FS.rename(`${SAVE_DIR}/${name}`, `${SAVE_DIR}/${aside}`);
    pageRemoved(`${SAVE_DIR}/${name}`);
    pageWrote(`${SAVE_DIR}/${aside}`);
    delete state.saves[name];
    keep();
    onWrote();
    const game = cloudNow.get(name)?.game;
    log(`page: cloud saves: ${name}: the cloud's was made on the preview (${game}); the save here is now ${aside}`);
    const u = await up(aside, 'none', signal);
    if (u.up) toast(t('{name} in the cloud was made on the preview ({release}). The game you played here is kept as {other}.', { name, release: game, other: aside }), { ms: 9000 });
  }

  // A change of a note of a save not in the cloud (leaveNotes, hideNote, deletedHere): no sync, so it goes while the sync is paused,
  // and it outlives the page.
  // limit: for the X and a note taken back; one left as the page closes has none.
  const sendNote = (name, how, body, limit) => fetch(`${at(name)}?unsent${how}`, { method: 'POST', keepalive: true, headers: { ...CHANGE, 'content-type': 'application/json' }, body: JSON.stringify(body),
    ...(limit ? { signal: AbortSignal.timeout(limit) } : {}) });
  // This device's notes of the saves deleted here (state.unnote: the name, how many deletes) go. Each by itself, and no sync waits for
  // one (review C365: a request with no answer held the start of the game). One that did not go is tried again with the next sync.
  const NOTE_WAIT = 15000, taking = new Set();
  async function takeNoteBack(name) {
    if (taking.has(name)) return;                                 // its own loop sees a delete made meanwhile
    taking.add(name);
    try {
      while (!stopped && state.unnote?.[name]) {
        const deletes = state.unnote[name], sent = [...noting].filter(([id]) => id.startsWith(`${name} `)).map(([, p]) => p);
        if (sent.length) await Promise.race([Promise.allSettled(sent), new Promise((ok) => setTimeout(ok, NOTE_WAIT))]);
        if (!listSaves(FS).saves.some((f) => f.name === name)) {    // made again meanwhile: its upload ends the note
          const r = await sendNote(name, '=gone', { device: device.id }, NOTE_WAIT).catch(() => null);
          if (!r || (!r.ok && r.status !== 400)) return;           // 400: a server that does not know this yet
        }
        if (stopped) return;                                      // the file is the next sync's, which asks again
        if (state.unnote?.[name] !== deletes) continue;           // deleted once more: that note goes too
        delete state.unnote[name];
        if (!Object.keys(state.unnote).length) delete state.unnote;
        keep();
      }
    } finally { taking.delete(name); }
  }
  const takeNotesBack = () => Promise.all(Object.keys(state.unnote ?? {}).map(takeNoteBack));

  async function once({ replace, signal, force = false, asked = false, onStep = () => {} }) {
    if (stopped || paused) return;
    const r = await call('/api/saves', { cache: 'no-store', signal });
    if (r.status === 401 || r.status === 403) { stopped = true; changed(); return; }
    if (!r.ok) throw fail('the cloud list', r);
    const { saves, maxSaves, store, maxPacked = 0, maxRaw = 0, unsent = [], deleted = [], replaced = [] } = await r.json();
    replacedOnes = Array.isArray(replaced) ? replaced : [];
    notes = Array.isArray(unsent) ? unsent : [];
    takeNotesBack().catch((err) => log(`page: cloud saves: a note not taken back: ${err.message}`));      // not awaited
    newerSaves = saves.filter((s) => s.newer).map((s) => ({ name: s.name, game: s.game, ...(s.withdrawn ? { withdrawn: true } : {}) }));
    newestThere = Math.max(0, ...[...saves, ...notes.filter((n) => n.device !== device.id)].map((s) => Number(s.saved) || 0));
    limits = { packed: maxPacked, raw: maxRaw };
    // Another store than the last sync's (its bucket changed): what went up before is not there, and it goes up again
    // rather than count as removed from the cloud ("Only here").
    // The names the old store held stay known as lost (an unknown or reset store never counts as a deletion on purpose),
    // so their older copies here stay.
    if (store && state.store !== store) {
      if (state.store) log('page: cloud saves: the cloud store is another one: the saves here go up to it again');
      for (const [n, e] of Object.entries(state.saves)) if (heldInCloud(e)) (state.lost ??= {})[n] = Date.now();
      state.saves = {};                         // each save as on a first sign-in: the same in both places, or up
      state.store = store;
    }
    count = saves.length;
    max = maxSaves;
    // A file of the game's Auto Save stays here: it would go up at every auto save. One the cloud has already is a save.
    await dropOutdated(replace, (n) => saves.find((c) => c.name === n));
    const local = new Map(listSaves(FS).saves.filter((f) => !isOutdated(f.name) && (!staysHere(f) || saves.some((c) => c.name === f.name))).map((f) => {
      const v = { size: f.size, mtime: +f.mtime }, sha = printOf(f.name, v);
      return [f.name, sha ? { ...v, sha } : v];
    }));
    const cloud = new Map(saves.map((s) => [s.name, s]));
    // Fingerprints of the local versions that a decision needs (the cloud's changed and has one, of the same length:
    // the same save, or another?), worked out now in a worker; most syncs need none.
    for (const [n, l] of local) {
      if (l.sha || signal?.aborted) continue;
      const needs = (cn, c) => c?.sha && c.rawSize === l.size && state.saves[cn]?.etag !== c.etag;
      const of = [...cloud].find(([cn, c]) => (cn === n || isOtherDeviceName(n, cn)) && needs(cn, c));
      if (!of) continue;
      const sha = await printFile(n).catch(() => null);
      if (sha) l.sha = sha;
    }
    // A version sent from memory that is in the browser's storage by now: the one before it is no more.
    for (const [n, l] of local) {
      const e = state.saves[n], v = e?.older ? e : e?.sending?.older ? e.sending : null;
      if (v && v.size === l.size && v.mtime === l.mtime && !(v.older.size === v.size && v.older.mtime === v.mtime) && isStored(`${SAVE_DIR}/${n}`)) delete v.older;
    }
    const plan = planSync(local, cloud, state.saves, { replace, force, hold: holdBig, unreadable: unreadable(), sentNow, places: maxSaves ? maxSaves - saves.length : Infinity });
    const brings = (j) => j.do === 'down' || j.do === 'copy' || j.do === 'both', saysJob = (job) => log(`page: cloud saves: ${job.name}: ${job.do === 'both' ? 'kept twice' : job.do} (${job.why})`);
    for (const n of Object.keys(plan.settle)) if (state.saves[n]?.etag !== plan.settle[n].etag && !plan.settle[n].removed) log(`page: cloud saves: ${n}: the cloud has this very file (sent from here), nothing to move`);
    held = new Set(plan.held);
    for (const n of plan.refused) if (!saidRefused.has(n)) log(`page: cloud saves: ${n}: the cloud refused it a while ago: it is tried again ${BIG_EVERY_MS / 60000} minutes after that`);
    saidRefused = new Set(plan.refused);
    for (const [n, v] of Object.entries(plan.settle)) state.saves[n] = { ...carried(state.saves[n], v.etag), ...v };
    // A save the cloud had, now in neither place (the account's cloud files were dropped, or another device removed it): its record
    // goes, but the name stays in state.lost, so its older copies here are not taken for the copies of a deleted save (a cloud
    // deletion never removes the browser's files). A name is cleared when the save is here again, when the player removes it in
    // Saved games, or when no copy of it is left (forgetLost); at most the names of the cloud's saves (30) at any time.
    for (const n of plan.forget) { if (heldInCloud(state.saves[n])) (state.lost ??= {})[n] = Date.now(); delete state.saves[n]; }
    const here = new Set([...local.keys()].map((n) => n.toLowerCase()));
    if (state.lost) for (const n of Object.keys(state.lost)) if (here.has(n.toLowerCase())) delete state.lost[n];
    // The player's own removals on another device (the list's markers): kept for the lost names only, the newest of each.
    const lostBy = new Map(Object.keys(state.lost ?? {}).filter((n) => !state.inherited?.[n]).map((n) => [n.toLowerCase(), n]));
    const marked = JSON.stringify(state.deleted ?? {});
    for (const d of Array.isArray(deleted) ? deleted : []) {
      const n = typeof d?.name === 'string' && lostBy.get(d.name.toLowerCase());
      if (n && Number.isFinite(d.at) && !(state.deleted?.[n] >= d.at)) (state.deleted ??= {})[n] = d.at;
    }
    pruneMarks();
    if (JSON.stringify(state.deleted ?? {}) !== marked) keep();
    for (const job of plan.jobs) if (!brings(job) || !noRoom.get(job.name)) saysJob(job);        // one that waits for room: once it is tried
    let i = 0;
    const failed = [...plan.refused], notStored = [], notSent = [], kept = [], keptHere = keptInCloud();
    // A waiting copy goes up with its save (overCopy), not by itself: a later version may take its place first (keepBoth).
    // asked: the player wants the saves that wait for room tried now, whatever the browser says of its room.
    const waited = new Set([...noRoom.keys()].filter((n) => noRoom.get(n))), noPlace = [], later = [];
    let room, came = true;                                        // what the browser says of its room: asked again before the next download once one came in; null: it does not say
    for (const n of Object.keys(state.unfit ?? {})) if (!cloud.has(n) || local.has(n)) delete state.unfit[n];
    const withTheirs = new Set(plan.jobs.map((j) => j.beside ?? (j.do === 'both' ? waitingCopy(j.name) : null)));
    for (const job of plan.jobs) {
      i++;
      if (brings(job) && !keptHere[job.name]) {
        const rawSize = cloud.get(job.name)?.rawSize;
        if (replace && state.unfit?.[job.name] && isNew(job)) {
          log(`page: cloud saves: ${job.name} did not fit here the last time: the start does not wait for it, it is tried while the game runs`);
          later.push(job.name);
          continue;
        }
        if (came && room !== null) room = await noteRoom();
        came = false;
        if (!asked && !cameRoom(job.name, rawSize, room)) {
          if (noRoom.get(job.name).until) { failed.push(job.name); notStored.push(job.name); } else noPlace.push(job.name);
          continue;
        }
        // The browser's own number says that it does not fit: not fetched. Not Safari's, which can give more once asked, nor for a version that takes the place of the one here (downInstead; its refusal is noted: older).
        if (!asked && (job.do !== 'down' || !local.has(job.name)) && room && rawSize > room.left && !isWebKit()) {
          log(`page: cloud saves: ${job.name} is not fetched: ${(rawSize / 1048576).toFixed(1)} MB, and the browser has ${(room.left / 1048576).toFixed(1)} MB left for this site: it waits for room`);
          noRoom.set(job.name, { went: room.left, usage: room.usage, rawSize });
          noPlace.push(job.name);
          if (isNew(job)) (state.unfit ??= {})[job.name] = 1;
          continue;
        }
        if (waited.has(job.name)) saysJob(job);
      }
      if (full && job.do === 'up' && job.base === 'none') continue;
      if (job.do === 'up' && job.base === 'none' && withTheirs.has(job.name)) continue;
      if (job.do !== 'up' && keptHere[job.name]) { kept.push(job.name); continue; }   // left in the cloud on this device
      busy.add(job.name);
      changed();
      const step = { name: job.name, i, n: plan.jobs.length }, again = !replace && job.do === 'down' && Boolean(state.unfit?.[job.name]);
      if (again) onTry(job.name);
      onStep(job.do === 'down' ? t('Getting {name} ({i} of {n})', step) : t('Saving {name} ({i} of {n})', step), job);
      try {
        if (job.do === 'down') {
          const got = job.instead ? await downInstead(job.name, signal, local.get(job.name)) : await down(job.name, job.name, signal, local.get(job.name));
          if (got) state.saves[job.name] = { ...carried({ ...state.saves[job.name], doubt: false }, got.etag), etag: got.etag, size: got.size, mtime: got.mtime, ...(got.sha ? { sha: got.sha } : {}) };
        } else if (job.do === 'aside') {
          await setAside(job.name, cloud, signal);
        } else if (job.do === 'copy') {
          const taken = takenNames(cloud.keys());
          const other = otherDeviceName(job.name, taken);
          if (await down(job.name, other, signal)) log(`page: cloud saves: ${job.name} cannot be read here: the cloud's copy is kept as ${other}, beside it`);
        } else if (job.do === 'up') {
          const u = job.beside ? await overCopy(job.name, job.beside, job.base, signal) : await up(job.name, job.base, signal, job.over);
          // Refused over the very version that the store says it has (cloud.mjs writeSave): no other device's change, but a store that contradicts itself (27 December 2026).
          // To keep both would fetch that version and make one more copy of it at each sync. The save here waits, and is sent again.
          if (u.conflict && u.refused) throw Object.assign(new Error(`the cloud refused ${job.name} over the very version it has (${shortTag(job.base)}): it is tried again in ${BIG_EVERY_MS / 60000} minutes`), { again: true, refused: true });
          if (u.conflict) await keepBoth(job.name, u.conflict, cloud.keys(), signal, replace);
        } else {
          await keepBoth(job.name, job.cloud, cloud.keys(), signal, replace);
        }
        noRoom.delete(job.name);
        if (brings(job)) { came = true; delete state.unfit?.[job.name]; }
      } catch (err) {
        // One save that did not go (the server or the store failed it, after the tries; or the browser's storage did not
        // take it: notStored): the others still go, and it waits for the next sync. A lost connection or a stop ends the sync.
        if (err.name === 'AbortError' || err.name === 'TimeoutError' || err instanceof TypeError || !(err.again || err.notStored)) throw err;
        const waitsRoom = err.notStored && await outOfRoom(err.cause, noRoom.has(job.name) || asked);
        if (err.notStored) noRoom.set(job.name, waitsRoom ? { went: err.went ?? 0, usage: room?.usage ?? null, rawSize: cloud.get(job.name)?.rawSize } : noRoom.has(job.name) ? { until: Date.now() + BIG_EVERY_MS } : null);
        log(`page: cloud saves: ${err.message}${err.refused ? '' : waitsRoom ? '; it waits: for more room, Try again in Saved games, or the next visit' : err.notStored && noRoom.get(job.name) ? `; it is tried again in ${BIG_EVERY_MS / 60000} minutes` : '; it goes at the next sync'}`);
        if (waitsRoom && isNew(job)) (state.unfit ??= {})[job.name] = 1;
        // One that only the start brings (over the save here) is not asked for again in this visit.
        if (waitsRoom && (job.do !== 'down' || !isHere(job.name))) noPlace.push(job.name);
        failed.push(job.name);
        if (err.notPacked) notSent.push(job.name);
        if (err.notStored) {
          notStored.push(job.name);
          // The cloud's found no room, so the one here is the version before it: a save played on from it is behind (planSync).
          const l = job.do === 'down' && local.get(job.name), e = state.saves[job.name];
          if (l && e && !e.older) e.older = { size: l.size, mtime: l.mtime };
        }
      } finally {
        if (again) onTry(null);
        busy.delete(job.name);
        keep();
        changed();
      }
      if (stopped) break;
    }
    if (plan.jobs.length || Object.keys(plan.settle).length || plan.forget.length) keep();
    roomWaits = noPlace;
    last = Date.now();
    if (plan.jobs.some((j) => j.do !== 'down')) count = null;     // the count changed; the next list tells it
    changed();
    // failed: the names that go at the next sync; notStored: those of them that the browser's storage did not take; notSent: those that could not be read or packed here; held: the large saves that wait their time (BIG_EVERY_MS); refused: those of failed that the cloud refused, which wait as long; kept: the
    // cloud saves left in the cloud on this device (keepInCloud); noRoom: those that wait for room here, of failed those that found none just now; later: those that did not fit the last time, which this start leaves for the next sync
    return Object.assign(plan.jobs.filter((j) => !kept.includes(j.name) && !later.includes(j.name) && (failed.includes(j.name) || !noPlace.includes(j.name))), { noRoom: noPlace, later, failed, notStored, notSent, held: plan.held, refused: failed.filter((n) => recentlyRefused(state.saves[n])), kept });
  }

  let noConnection = false;                                     // why the last sync that failed as a whole did
  // Runs one sync after the ones before it. Resolves to the jobs (with failed: the saves that wait for the next sync),
  // or null when it failed as a whole (no connection, or the cloud's list not read).
  function run(opts = {}) {
    const job = chain.then(() => once(opts)).then((jobs) => jobs ?? Object.assign([], { failed: [], held: [], kept: [], noRoom: [], later: [] })).catch((err) => {
      noConnection = err.name === 'AbortError' || err.name === 'TimeoutError' || err instanceof TypeError;    // TypeError: fetch lost it
      if (err.name === 'AbortError' || err.name === 'TimeoutError') return null;
      log(`page: cloud saves: ${err.message ?? err}`);
      return null;
    });
    chain = job;
    return job;
  }

  return {
    run,
    stop() { stopped = true; changed(); },
    get stopped() { return stopped; },
    // The address where Cloud Saves work, when this one was refused as not that site (the move: cloud.mjs).
    get otherSite() { return otherSite; },
    // { game } once the server asked for a reload (another release than this page's): the sync waits for it.
    get paused() { return paused; },
    // Whether the last run() that gave null had no connection (or was stopped); false: something else failed.
    get noConnection() { return noConnection; },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    info: () => ({ last, count, max, full }),
    // The cloud's saves that wait for room in this browser; whether one may have it now (no request); a try now, as the player asks.
    noRoom: () => (stopped ? [] : roomWaits),
    // Those of them that are here too, played on and not in the cloud: the cloud's is another device's version (both), or the one here cannot be read (copy).
    roomHere: () => (stopped ? [] : roomWaits.filter((n) => isHere(n) || unreadable().has(n))),
    async roomCame() {
      if (stopped || !roomWaits.length) return false;
      const room = await noteRoom();
      return roomWaits.some((n) => cameRoom(n, 0, room));
    },
    tryRoom(onStep) { return run({ replace: false, asked: true, onStep }); },
    // How a save of the user folder stands: 'cloud', 'up' (on its way), 'later' (a large save that waits its time),
    // 'here' (removed from the cloud), 'big' (too large for the cloud) or 'waiting'.
    status(name, file) {
      if (busy.has(name)) return 'up';
      if (held.has(name)) return 'later';
      if (isOutdated(name)) return 'goes';
      const e = state.saves[name];
      if (!e) return file && staysHere({ ...file, name }) ? 'here' : 'waiting';
      if (e.tooBig && e.size === file.size && e.mtime === +file.mtime) return 'big';
      if (e.removed) return 'here';
      return e.size === file.size && e.mtime === +file.mtime ? 'cloud' : 'waiting';
    },
    stays: (file) => staysHere(file),              // a file of the game's Auto Save, never sent
    // The saves of the user folder whose last version is not in the cloud yet (on its way, waiting its time, or waiting
    // for the next sync): the bar says so (loader.js), so a player does not go on with an older copy elsewhere.
    // With the cloud full, a save never in it cannot go (the page said so): only new versions of saves it holds count.
    behind() {
      if (stopped) return [];
      return listSaves(FS).saves.filter((f) => ['up', 'later', 'waiting'].includes(this.status(f.name, f))
        && !(full && !state.saves[f.name]?.etag)).map((f) => f.name);
    },
    // The tab closes (pagehide, or hidden) with saves not in the cloud yet: a note of each to the server, a keepalive
    // request that outlives the page (no save bytes: its name, the time of the version, this device). The account's
    // other devices see it (elsewhere) until that version or a newer one is in the cloud. Each version's note once: one
    // on its way is not sent again, and one the server did not take (an error, 503, 507, no connection) goes at the next
    // hide or close.
    leaveNotes() {
      if (stopped || !device.id) return Promise.resolve();
      const files = new Map(listSaves(FS).saves.map((f) => [f.name, f]));
      return Promise.all(this.behind().map((name) => {
        const saved = +files.get(name).mtime, id = `${name} ${saved}`;
        if (noted.has(id) || noting.has(id)) return null;
        const sent = sendNote(name, '', { device: device.id, deviceName: device.name, saved })
          .then((r) => {
            if (r.ok) noted.add(id);
            log(`page: cloud saves: ${name} is not in the cloud yet: ${r.ok ? 'a note of it left for the other devices' : `the note was not taken (HTTP ${r.status}); again at the next hide`}`);
          })
          .catch(() => {})
          .finally(() => noting.delete(id));
        noting.set(id, sent);
        return sent;
      }).filter(Boolean)).then(() => {});
    },
    // The notes of the account's other devices (the last list's): a save there that is not in the cloud yet,
    // { name, device, deviceName, saved }. A warning only (loader.js); the note goes once the cloud has that version.
    elsewhere() { return stopped ? [] : notes.filter((n) => n.device !== device.id && n.name && n.deviceName); },
    // The player's X on one of them: it is told no more, on every device of the account, until that device leaves one for a newer
    // version. No save is touched. Throws when the server did not take it.
    async hideNote({ name, device: from, saved }) {
      const r = await sendNote(name, '=hide', { device: from, saved }, NOTE_WAIT);
      if (!r.ok) throw fail(`${name} note`, r);
      notes = notes.filter((n) => !(n.name === name && n.device === from && n.saved <= saved));
      changed();
    },
    // The player deleted this save here: this device's own note of it goes. Another device's stays: it may still have the save.
    async deletedHere(name) {
      if (stopped || !device.id) return;
      for (const id of noted) if (id.startsWith(`${name} `)) noted.delete(id);
      state.unnote = { ...state.unnote, [name]: (state.unnote?.[name] ?? 0) + 1 };
      keep();
      await takeNotesBack();
    },
    // The time (ms) of the newest save in the cloud, or of another device that is not there yet; 0: none, null: not known (no
    // list yet, or stopped). stopsave.js.
    newest() { return stopped ? null : newestThere; },
    // The cloud's saves of a newer release (made on the preview), { name, game }: they stay in the cloud (planSync).
    newer() { return stopped ? [] : newerSaves; },
    // Whether the cloud keeps a save of this name (from this device or another): its older copies here stay.
    keeps(name) { return heldInCloud(state.saves[name]) || Boolean(state.lost?.[name]); },
    // Whether the cloud holds it (its record has a version there): every older copy stays.
    holds(name) { return heldInCloud(state.saves[name]); },
    // The time of the player's own removal of a lost save on another device (the list's marker), or undefined.
    deletedAt(name) {
      const low = name.toLowerCase();
      return Object.entries(state.deleted ?? {}).find(([n]) => n.toLowerCase() === low)?.[1];
    },
    // The names in state.lost that have no older copy left here (names compared without case) go: the set stays small.
    forgetLost(copyOwners) {
      if (!state.lost) return;
      const have = new Set([...copyOwners].map((n) => n.toLowerCase()));
      let n = 0;
      for (const name of Object.keys(state.lost)) if (!have.has(name.toLowerCase())) { delete state.lost[name]; n++; }
      pruneMarks();
      if (n) keep();
    },
    // deleted: the player deletes the save (Saved games' Delete), not only takes it out of the cloud: the server keeps a
    // marker, and the account's other browsers remove its older copies made before it (review C142).
    // The versions of a save that a later one went over and the server still keeps, the newest first (Saved games, ⋯).
    replaced(name) { return stopped ? [] : replacedOnes.filter((r) => r.name === name); },
    // One of them back, beside the save, in the cloud and in this browser. { name } its new name, { gone } when it is kept
    // no more, { full: n } when the cloud has no room (it stays kept); throws when the cloud was not reached.
    async bringBack(name, stamp) {
      const taken = listSaves(FS).saves.map((f) => f.name).filter((n) => isOtherDeviceName(n, name));
      const r = await call(`${at(name)}?back=${encodeURIComponent(stamp)}`, { method: 'POST', headers: { ...CHANGE, 'content-type': 'application/json' }, body: JSON.stringify({ taken }) });
      if (r.status === 507) return { full: (await r.json()).max };
      if (!r.ok && r.status !== 404) throw fail(`${name} back`, r);
      const got = r.ok ? await r.json() : null;
      replacedOnes = replacedOnes.filter((x) => !(x.name === name && x.at === stamp));
      changed();
      if (!got) return { gone: true };
      log(`page: cloud saves: the other device's ${name} is back as ${got.name}`);
      await this.run({ replace: false });
      return { name: got.name };
    },
    // The versions of a save that the server keeps from another device go, those this page knows; the save that the cloud may
    // have under that name stays (Delete of a save that is only in this browser, review C428).
    async forgetReplaced(name) {
      const stamps = replacedOnes.filter((x) => x.name === name).map((x) => x.at);
      if (!stamps.length) return;
      const r = await call(`${at(name)}?forget=1`, { method: 'POST', headers: { ...CHANGE, 'content-type': 'application/json' }, body: JSON.stringify({ at: stamps }) });
      if (!r.ok) throw fail(`${name} forget`, r);
      replacedOnes = replacedOnes.filter((x) => !(x.name === name && stamps.includes(x.at)));
      changed();
    },
    async remove(name, { deleted = false } = {}) {
      const f = listSaves(FS).saves.find((s) => s.name === name);   // the version removed: one saved while the cloud answers is another, and goes up
      const r = await call(`${at(name)}${deleted ? '?deleted=1' : ''}`, { method: 'DELETE', headers: CHANGE });
      if (!r.ok && r.status !== 404) throw fail(`${name} remove`, r);
      const had = Boolean(state.saves[name]?.etag);
      state.saves[name] = f ? { etag: null, size: f.size, mtime: +f.mtime, removed: true } : undefined;
      if (!f) delete state.saves[name];
      if (deleted) delete state.prints?.[name];                    // of the file that is no more: the next one of its name can have its size and time
      if (deleted) replacedOnes = replacedOnes.filter((x) => x.name !== name);   // its replaced versions went with it; Remove leaves them
      if (state.lost) for (const n of Object.keys(state.lost)) if (n.toLowerCase() === name.toLowerCase()) delete state.lost[n];   // the player's own removal: its older copies may go
      pruneMarks();
      full = false;
      if (had) count = count === null ? null : Math.max(0, count - 1);
      keep();
      changed();
    },
  };
}

// The two plans, side by side: what the page shows a player who has no Cloud Saves (account dialog, start box).
// The two plans. The free game is the one everybody has (the green border): players read a highlighted plan as the one
// they must take, and the $5 card looked like the only way in. Cloud Saves is marked an optional add-on.
// In the page's language (i18n.js), the price as the server gives it.
export function plansHtml(offer, maxSaves = 30) {
  return `<div class="plans">
    <div class="plan on"><span class="tag">${esc(t('Included · no account'))}</span><h4>${esc(t('The game'))}</h4><div class="price">${esc(t('Free'))}</div><ul>
      <li>${esc(t('The whole game, in your browser'))}</li><li>${esc(t('Your saves stay in this browser'))}</li><li>${esc(t('Download and upload saves as files'))}</li></ul></div>
    <div class="plan pro"><span class="tag">${esc(t('Optional add-on'))}</span><h4>${esc(t('Membership'))}</h4><div class="price">${esc(priceText(offer?.price))}</div><ul>
      <li>${esc(t('Cloud Saves: your saves on every computer and iPad, backed up right after each save, up to {n} in the cloud', { n: maxSaves }))}</li>
      <li>${esc(t('The Scout: find players by age, potential and attributes in your saved games'))}</li></ul></div>
  </div>`;
}
// The site's terms, by their English names (the pages are in English): LEGAL_LINKS as they are, legalLinks() with
// "(English)" after them in another language.
export const LEGAL_LINKS = ['pricing', 'terms', 'refunds', 'privacy'].map((p) =>
  `<a href="/${p}" target="_blank" rel="noopener">${p[0].toUpperCase()}${p.slice(1)}</a>`).join(' · ');
export const legalLinks = () => (language() === 'en' ? LEGAL_LINKS : `${LEGAL_LINKS} <span>${esc(t('(English)'))}</span>`);
const day = (time) => new Date(time).toLocaleDateString(dateLocale(), { dateStyle: 'medium' });
// The last day of a window that ends at until (1 January 24:00 is 2 January 00:00): "1 January".
const christmasDay = (until) => new Date(Date.parse(until) - 1).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long', timeZone: 'UTC' });

// The Account button and dialog: the plans, the sign-in, buying and managing Membership (Cloud Saves and the Scout). isRunning: whether a game
// runs (then the sign-in must not leave the page); leave(): the page is about to be left on purpose.
export function mountAccount({ log, toast, isRunning, isStandalone, leave, onDeleted = () => {}, onSignOut = () => {}, notKept = () => null }) {
  const dialog = $('account'), body = $('account-body'), note = $('account-note'), button = $('account-open');
  let me = null, cloud = null;
  const listeners = new Set();
  const say = (text, bad = false) => { note.textContent = text; note.className = bad ? 'small bad' : 'small'; };
  const buyable = () => Boolean(me?.offer?.coffee || me?.offer?.url);

  function render() {
    const u = me?.user, offer = me?.offer;
    button.hidden = !me?.auth;
    button.classList.toggle('on', Boolean(u?.cloud));
    button.querySelector('span').textContent = u ? (u.name || u.email).split(/[\s@]/)[0].slice(0, 14) : t('Sign in');
    button.setAttribute('aria-label', u ? t('Account: {email}', { email: u.email }) : t('Sign in'));
    if (!me?.auth) { body.innerHTML = ''; return; }
    const legal = `<p class="small legal">${legalLinks()}</p>`;
    if (!u) {
      body.innerHTML = `<p>${esc(t('Play for free, or become a member: Cloud Saves keep your saved games on all your devices, and the Scout finds players for your career.'))}</p>
        ${plansHtml(offer, me.maxSaves)}
        <p class="small">${esc(t('Membership needs a Google account: signing in is how your saves know they are yours, on any device. Signing in alone changes nothing else in the game.'))}</p>
        <p class="small">${esc(t('While you are signed in, your usage statistics (play time, how many saves and data sets you have, the browser\'s language) count for your account. You can turn them off any time in Settings, Options.'))}</p>
        <div class="row"><button class="primary" id="account-signin">${esc(t('Sign in with Google'))}</button></div>${legal}`;
      $('account-signin').onclick = signIn;
      return;
    }
    const signedIn = `<p>${u.cloud ? t('Signed in as <b>{email}</b> · Member', { email: esc(u.email) }) : t('Signed in as <b>{email}</b> · Free plan', { email: esc(u.email) })}</p>`;
    // The account's level (levels.mjs) and what it gives.
    // At Christmas (christmas.js) a level raised by it is named so, with its last day.
    // A paying player (u.paying: Membership by payment) gets the thank-you, never the gift's words about free saves.
    const levelText = u.tester ? t('You are a tester: you have everything a Club Legend has, and new features before their release. Thank you for testing.') : { legend: u.christmas?.until && u.paying
      ? t('Club Legend until {date}: early access to new seasons and features. A Christmas thank-you for your support.', { date: christmasDay(u.christmas.until) })
      : u.christmas?.until
      ? t('Christmas Club Legend until {date}: early access to new seasons and features, Cloud Saves and the full Scout. Our Christmas gift to you.', { date: christmasDay(u.christmas.until) })
      : t('Club Legend: early access to new seasons and features, Cloud Saves and the full Scout.'),
      squad: t('Squad Player: Cloud Saves and the full Scout.'), supporter: t('Supporter: thank you for the support.') }[u.level];
    const level = levelText ? `<p class="small"><b>${esc(levelText)}</b></p>` : '';
    const own = `<div class="row"><button id="account-signout">${esc(t('Sign out'))}</button><button id="account-delete">${esc(t('Delete account…'))}</button>
      ${u.admin ? `<button id="account-admin">${esc(t('Admin panel'))}</button>` : ''}</div>`;
    if (u.cloud) {
      const info = cloud?.info();
      const term = u.cloudFrom === 'membership'
        ? (u.cancelAt ? esc(t('Canceled: your membership ends on {date}.', { date: day(u.cancelAt) }))
          : u.until ? esc(t('Renews by itself; paid until {date}.', { date: day(u.until) })) : '')
        : u.cloudFrom === 'prize' && u.prize ? esc(t('Won in the monthly draw: Club Legend until {date}.', { date: day(u.prize.until) }))
        : u.cloudFrom === 'christmas' || u.cloudFrom === 'tester' ? ''
        : offer?.free ? '' : esc(t('Given to this account.'));
      // Saves left in the cloud on this device (keepInCloud): bringing one here closed the tab last time.
      const keptNames = Object.keys(keptInCloud());
      const kept = keptNames.length ? `<p class="small">${esc(keptNames.length > 1
        ? t('Left in the cloud on this device: the tab closed the last time they were on their way here. The game here runs without them.')
        : t('Left in the cloud on this device: the tab closed the last time it was on its way here. The game here runs without it.'))}</p>
        ${keptNames.map((n, i) => `<div class="row"><span class="small">${esc(n)}</span><button data-kept="${i}">${esc(t('Get it here'))}</button></div>`).join('')}` : '';
      const member = u.cloudFrom === 'membership' && offer?.url
        ? `<div class="row"><button id="account-member">${esc(t('Your membership'))}</button>
          <span class="small">${esc(t('on Buy Me a Coffee: change, pause or cancel it there'))}</span></div>` : '';
      body.innerHTML = `${signedIn}${level}<p class="small">${esc(info?.count != null
        ? t('Cloud Saves are on. Each save you make here goes to the cloud, and when the game starts, this browser gets the saves you made elsewhere. {count} of {max} saves are in the cloud.', { count: info.count, max: info.max })
        : t('Cloud Saves are on. Each save you make here goes to the cloud, and when the game starts, this browser gets the saves you made elsewhere.'))}</p>
        <p class="small">${term} ${cloud?.stopped && cloud.otherSite ? esc(t('Cloud Saves work at {site}: open the game there.', { site: new URL(cloud.otherSite).host }))
          : cloud?.stopped ? esc(t('Cloud saves stopped: sign in again.')) : info?.last ? esc(t('Last sync: {when}.', { when: when(info.last) })) : ''}</p>
        ${kept}${member}${own}${legal}`;
      for (const b of body.querySelectorAll('button[data-kept]')) b.onclick = () => {
        const name = keptNames[Number(b.dataset.kept)];
        if (!confirm(t('Bring {name} to this device? The tab closed during the last try; if it closes again, the game leaves it in the cloud once more.', { name }))) return;
        keepInCloud(name, false);
        log(`page: cloud saves: ${name}: brought here again, as asked`);
        render();
        cloud?.run?.({ replace: false });
      };
      if (member) $('account-member').onclick = () => window.open(offer.url, '_blank', 'noopener');
    } else {
      // Files left in the cloud after Cloud Saves ended (cloud.mjs keptOf): saves, tactics and data sets, read only;
      // download them before they go. Each save on its own (a .sav file, unpacked as it comes): no zip, so no limit of
      // size (a zip holds 4 GB); the tactics as one .zip, each data set as its own .zip (Saved games takes both back).
      // After Christmas (christmas.mjs): the prize's warm words in place of the plain line.
      const k = u.kept ?? {};
      const others = [
        k.tactics ? tn(k.tactics, { one: '{n} tactic is still in the cloud: download it to keep it.', other: '{n} tactics are still in the cloud: download them to keep them.' }) : '',
        k.sets ? tn(k.sets, { one: '{n} data set is still in the cloud: download it to keep it.', other: '{n} data sets are still in the cloud: download them to keep them.' }) : '',
        k.careers ? tn(k.careers, { one: '{n} career of your diary is still in the cloud: download it to keep it.', other: '{n} careers of your diary are still in the cloud: download them to keep them.' }) : '',
        !k.count && k.until && (k.tactics || k.sets || k.careers) ? t('They can be deleted from {date}: download them before then.', { date: day(k.until) }) : '',
      ].filter(Boolean).map((x) => `<b>${esc(x)}</b>`).join(' ');
      const how = `${k.count ? esc(t('Each one downloads on its own, as the .sav file the game reads (Saved games, Upload a save… takes it back).')) : ''}
        ${k.tactics ? esc(t('The tactics download as one .zip (Saved games, Upload a save… takes it back).')) : ''}
        ${k.sets ? esc(t('Each data set downloads as a .zip (Saved games, Databases, Upload a data set… takes it back).')) : ''}
        ${k.careers ? esc(t('The careers of your diary download in one file.')) : ''}`;
      const kept = k.count && k.christmas && k.until && !u.paying ? `<div class="kept" data-christmas-end><p class="small"><b>${esc(t('Hope you enjoyed Christmas as a Club Legend. Your cloud saves stay until {date}: download them, or keep them with a membership.', { date: new Date(k.until).toLocaleDateString(dateLocale(), { dateStyle: 'medium', timeZone: 'UTC' }) }))}</b>
        ${others} ${how}</p>
        <div id="account-kept-list" class="small">${waitingHtml(esc(t('Loading…')), { row: true })}</div></div>`
        : k.count || k.tactics || k.sets || k.careers ? `<div class="kept"><p class="small">${k.count ? `<b>${esc(k.until
        ? tn(k.count, { one: '{n} save is still in the cloud, until {date}: download it before then.', other: '{n} saves are still in the cloud, until {date}: download them before then.' }, { date: day(k.until) })
        : tn(k.count, { one: '{n} save is still in the cloud: download it to keep it.', other: '{n} saves are still in the cloud: download them to keep them.' }))}</b>` : ''}
        ${others} ${how}</p>
        <div id="account-kept-list" class="small">${waitingHtml(esc(t('Loading…')), { row: true })}</div></div>` : '';
      body.innerHTML = `${signedIn}${level}${kept}<p class="small">${esc(notKept() ?? t('Your saves stay in this browser, and Saved games downloads them as files.'))}</p>
        ${plansHtml(offer, me.maxSaves)}
        ${u.member && !u.member.on && u.member.level && offer?.coffee
          ? `<p class="small bad">${esc(t('Your Buy Me a Coffee membership ({level}) is not a level that gives Membership here: change its level on Buy Me a Coffee.', { level: u.member.level }))}</p>` : ''}
        ${!buyable() ? `<p class="small">${esc(t('Membership is not on sale yet.'))}</p>`
          : offer.coffee ? `<div class="row"><button class="primary" id="account-buy">${esc(t('Become a member · {price}', { price: priceText(offer.price) }))}</button></div>
          <p class="small">${t('You become a member on Buy Me a Coffee: join with this account\'s email, <b>{email}</b>, and Cloud Saves and the Scout turn on by themselves. Renews every month or year; cancel any time. A full refund within 14 days of any payment. Joined with another email? Send us a report (Help, Send to the developer) and we will link it.', { email: esc(u.email) })}</p>`
          : `<div class="row"><button class="primary" id="account-buy">${esc(t('Become a member · {price}', { price: priceText(offer.price) }))}</button></div>`}
        ${own}${legal}`;
      if (buyable()) $('account-buy').onclick = buy;
      if (kept) showKept();
    }
    $('account-signout').onclick = signOut;
    $('account-delete').onclick = deleteAccount;
    // The statistics in a tab of their own, so the game here goes on (CM_ADMIN_EMAILS lists the admins).
    if (u.admin) $('account-admin').onclick = () => window.open('/admin', '_blank', 'noopener');
  }

  // The files left in the cloud (read only, cloud.mjs): the saves listed with their size, each with its own Download;
  // the tactics as one .zip; each data set with its own Download; the careers in one file (?file=1: the player's export, never the sync).
  async function showKept() {
    const box = $('account-kept-list'), k = me?.user?.kept ?? {};
    const json = async (url) => { const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
    // Each list on its own: one that fails to load says so, with Retry, and the others stay listed and downloadable.
    const lists = [
      { kind: 'saves', on: Boolean(k.count || !(k.tactics || k.sets || k.careers)), load: () => json('/api/saves').then((j) => j.saves ?? []),
        failed: () => t('The saves in the cloud did not load.') },
      { kind: 'tactics', on: Boolean(k.tactics), load: () => json('/api/tactics?file=1').then((j) => j.tactics ?? []),
        failed: () => t('The tactics in the cloud did not load.') },
      { kind: 'sets', on: Boolean(k.sets), load: () => json('/api/datasets?file=1').then((j) => j.sets ?? []),
        failed: () => t('The data sets in the cloud did not load.') },
      // The careers of the Career diary (careerfiles.mjs), all in one file; a damaged one is in it as its text.
      { kind: 'careers', on: Boolean(k.careers), load: () => json('/api/careers?file=1').then((j) => ((j.careers?.length || j.damaged?.length) ? [j] : [])),
        failed: () => t('The careers in the cloud did not load.') },
    ].filter((l) => l.on);
    const load = async (l) => { try { l.list = await l.load(); l.why = null; } catch (e) { l.list = []; l.why = e.message ?? String(e); log(`page: the ${l.kind} left in the cloud did not load: ${l.why}`); } };
    await Promise.all(lists.map(load));
    const render = () => {
      if (!box?.isConnected) return;
      const listOf = (key) => lists.find((l) => l.kind === key)?.list ?? [];
      const list = listOf('saves'), tactics = listOf('tactics'), sets = listOf('sets'), careers = listOf('careers');
      // Every download of the box, in order: a save, the tactics' zip, a data set, the careers' file.
      const items = [...list.map((s) => ({ name: s.name, label: `${s.name} · ${(Math.max(s.rawSize ?? s.size, 1) / 1048576).toFixed(1)} MB`, get: () => savedFile(s.name) })),
        ...(tactics.length ? [{ name: TACTICS_ZIP, label: tn(tactics.length, { one: '{n} tactic, as one .zip', other: '{n} tactics, as one .zip' }), get: () => tacticsZip(tactics) }] : []),
        ...sets.map((s) => ({ name: `${s.name}.zip`, label: `${s.name} · ${(Math.max(s.size, 1) / 1048576).toFixed(1)} MB`, get: () => setFile(s.name) })),
        ...careers.map((j) => ({ name: CAREERS_FILE, label: tn((j.careers?.length ?? 0) + (j.damaged?.length ?? 0), { one: '{n} career, as one file', other: '{n} careers, as one file' }),
          get: async () => new Blob([JSON.stringify(j)], { type: 'application/json' }) }))];
      const onlySaves = lists.every((l) => l.kind === 'saves');
      const failed = lists.filter((l) => l.why);
      box.innerHTML = `${items.length > 1 ? `<div class="row"><button class="primary" id="account-kept-all">${esc(t('Download all'))}</button>
        <span>${esc(onlySaves ? t('one save after the other, each a file of its own (the browser may ask once to allow several downloads)')
          : t('one file after the other (the browser may ask once to allow several downloads)'))}</span></div>` : ''}
        ${items.map((x, i) => `<div class="row"><span>${esc(x.label)}</span>
        <button data-kept-save="${i}">${esc(t('Download'))}</button></div>`).join('')}
        ${failed.map((l) => `<div class="row"><span class="bad">${esc(l.failed())}</span>
        <button data-kept-retry="${l.kind}">${esc(t('Try again'))}</button></div>`).join('')}`;
      const buttons = [...box.querySelectorAll('[data-kept-save]')];
      for (const b of buttons) b.onclick = () => downloadKept(items[Number(b.dataset.keptSave)], b);
      for (const b of box.querySelectorAll('[data-kept-retry]')) b.onclick = async () => {
        const l = lists.find((x) => x.kind === b.dataset.keptRetry);
        b.disabled = true;
        await load(l);
        render();
      };
      // Download all: every file listed, one after the other (each finished before the next starts).
      const all = box.querySelector('#account-kept-all');
      if (all) all.onclick = async () => {
        all.disabled = true;
        let got = 0;
        for (const [i, x] of items.entries()) {
          say(t('Downloading {done} of {total}: {name}…', { done: i + 1, total: items.length, name: x.name }));
          if (await downloadKept(x, buttons[i], { quiet: true })) got++;
        }
        all.disabled = false;
        say(got === items.length ? (onlySaves ? t('All {n} saves downloaded.', { n: got }) : t('All {n} files downloaded.', { n: got }))
          : onlySaves ? t('{got} of {total} saves downloaded: press Download beside the others to try again.', { got, total: items.length })
          : t('{got} of {total} files downloaded: press Download beside the others to try again.', { got, total: items.length }), got !== items.length);
      };
    };
    render();
  }
  const TACTICS_ZIP = 'Tactics.zip', CAREERS_FILE = 'Careers.json';
  const fetchOk = async (url) => { const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r; };
  // A save: the .sav file the game reads, unpacked as it comes.
  const savedFile = async (name) => new Response((await fetchOk(`/api/saves/${encodeURIComponent(name)}`)).body.pipeThrough(new DecompressionStream('gzip'))).blob();
  // The tactics: their .tct files in one .zip (Saved games, Upload a save… puts each under Tactics).
  const tacticsZip = async (list) => new Blob([await writeZip(list.map((x) => ({ name: x.name, data: Uint8Array.from(atob(x.data), (c) => c.charCodeAt(0)) })))], { type: 'application/zip' });
  // A data set: its .zip as the cloud keeps it (Saved games, Databases, Upload a data set… takes it back).
  const setFile = async (name) => (await fetchOk(`/api/datasets/${encodeURIComponent(name)}?file=1`)).blob();
  // One file: true when it downloaded. quiet: Download all says the progress itself.
  async function downloadKept({ name, get }, btn, { quiet = false } = {}) {
    btn.disabled = true;
    if (!quiet) say(t('Downloading {name}…', { name }));
    try {
      const blob = await get();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 120000);
      if (!quiet) say(t('{name} downloaded.', { name }));
      log(`page: a file left in the cloud downloaded: ${name} (${blob.size} bytes)`);
      await new Promise((r) => setTimeout(r, 400));     // the browser takes each download before the next
      return true;
    } catch (e) {
      log(`page: a file left in the cloud not downloaded: ${name}: ${e.message}`);
      if (!quiet) say(t('{name} did not download: {why}. Try again.', { name, why: e.message }), true);
      return false;
    } finally { btn.disabled = false; }
  }

  function signIn() {
    if (!isRunning()) { leave(); location.href = `/auth/google/start?mode=page`; return; }
    const w = isStandalone() ? null : window.open(`/auth/google/start?mode=popup`, 'cm-sign-in', 'popup,width=500,height=680');
    if (w) { say(t('Finish the sign-in in the small window.')); return; }
    // An app on the home screen, or a blocked window: the sign-in leaves the page, so the game must be saved first.
    body.querySelector('.row').innerHTML = `<button class="primary" id="account-signin-leave">${esc(t('Saved: sign in now'))}</button>`;
    say(t('Signing in here leaves this page and starts it again. Save your game in the game first.'));
    $('account-signin-leave').onclick = () => { leave(); location.href = `/auth/google/start?mode=page`; };
  }

  // While the player joins on Buy Me a Coffee (another tab): Buy Me a Coffee tells the server, and the page asks every
  // few seconds for 20 minutes, and at once when the player comes back to this tab. legend: the player joins as a Club
  // Legend (an early thing's Become a Club Legend, early.js): the wait ends at that level, not at Membership.
  let memberWait = null;
  function waitForMember(legend = false) {
    if (memberWait) { if (legend) memberWait.legend = true; return; }
    const until = Date.now() + 20 * 60e3;
    const check = async () => {
      if (!memberWait) return;
      const had = Boolean(me?.user?.cloud);
      await refresh();
      if (memberWait.legend ? me?.user?.level === 'legend' : me?.user?.cloud) {
        stop();
        if (!had) toast(t('Thank you for joining! You are a member: Cloud Saves are on, and the Scout shows all its matches.'), { ms: 8000 });
        log(`page: ${me.user.level === 'legend' ? 'Club Legend' : 'Cloud Saves on'} after joining`);
      } else if (Date.now() > until) stop();
    };
    const seen = () => { if (document.visibilityState === 'visible') check(); };
    const timer = setInterval(check, 5000);
    const stop = () => { clearInterval(timer); document.removeEventListener('visibilitychange', seen); memberWait = null; };
    document.addEventListener('visibilitychange', seen);
    memberWait = { stop, legend };
  }

  async function buy() {
    const offer = me?.offer;
    if (offer?.coffee) {
      window.open(offer.url, '_blank', 'noopener');
      say(t('Join on Buy Me a Coffee with {email}. Your membership turns on here a moment after.', { email: me.user.email }));
      log('page: membership page opened');
      waitForMember();
      return;
    }
    if (offer?.url) window.open(offer.url, '_blank', 'noopener');
  }

  async function signOut() {
    await Promise.race([Promise.resolve(onSignOut()).catch(() => {}), new Promise((r) => { setTimeout(r, 5000); })]);   // what the server does not have yet of this account
    await fetch('/auth/logout', { method: 'POST', headers: CHANGE }).catch(() => {});
    cloud?.stop();
    await refresh();
    say(`${t('Signed out.')} ${notKept() ?? t('Your saves stay in this browser.')}`);
  }

  // Delete account. A member (Squad Player or Club Legend: paid, given or won) is told first what it ends, in the Account
  // tab, with Sign out as the main choice and Delete account the last one: a member deleted the account twice to switch
  // or start over, and lost what was given to it (7 December 2026). A paid membership that runs stays with its email
  // (cloud.mjs deleteAccount). Everyone else: the question as before.
  // Where the saves are: a save that is not in this browser's storage may have its only copy in the cloud (notkept.js).
  const savesHere = () => notKept() ?? t('The saves in this browser stay.');
  const deleteQuestion = () => `${t('Delete your account and every save of it in the cloud?')} ${savesHere()}`;
  function deleteAccount() {
    const level = { squad: 'Squad Player', legend: 'Club Legend' }[me?.user?.level];
    if (!level) { if (confirm(deleteQuestion())) reallyDelete(); return; }
    body.innerHTML = `<div class="delete-member" data-delete-member>
      <p><b>${esc(t('You are a {level}. Deleting your account deletes its cloud saves and the level given to it here; signing in again later starts a new account.', { level }))}</b></p>
      <p class="small">${esc(t('A membership paid on Buy Me a Coffee stays with your email and comes back when you sign in again.'))}</p>
      <p>${esc(t('To use another Google account, choose Sign out.'))}</p>
      <div class="row"><button class="primary" id="delete-signout">${esc(t('Sign out'))}</button><button id="delete-cancel">${esc(t('Cancel'))}</button>
        <span class="spacer"></span><button class="danger" id="delete-confirm">${esc(t('Delete account'))}</button></div></div>`;
    $('delete-signout').onclick = signOut;
    $('delete-cancel').onclick = render;
    $('delete-confirm').onclick = () => {
      if (confirm(deleteQuestion())) reallyDelete(); else render();
    };
  }
  async function reallyDelete() {
    const id = me?.user?.id;
    const r = await fetch('/api/account', { method: 'DELETE', headers: CHANGE }).catch(() => null);
    if (!r?.ok) { say((await r?.json().catch(() => null))?.error ?? t('The account was not deleted: try again.'), true); return; }
    cloud?.stop();
    await Promise.resolve(onDeleted(id)).catch(() => {});           // what this browser keeps under the account (the Career diary)
    await refresh();
    say(`${t('Your account and its cloud saves are deleted.')} ${savesHere()}`);
    log('page: account deleted');
  }

  // What the listeners follow: the account, Membership, and the level (a Squad Player who becomes a Club Legend keeps
  // Membership, and an early thing unlocks), and what is released to this player.
  const key = (m) => `${m?.user?.email ?? ''}|${Boolean(m?.user?.cloud)}|${m?.user?.level ?? ''}|${Boolean(m?.user?.tester)}|${Boolean(m?.early?.legend)}|${m?.user?.stats}|${hiddenKeys(m)}|${m?.early?.unreleased ?? ''}`;
  async function refresh() {
    const before = key(me);
    me = (await fetchMe()) ?? me;
    rememberFeatures(me);
    setPretend(me?.pretend ?? null);              // an admin's pretend day (Help, the preview): christmas.js's clock
    render();
    if (key(me) !== before) for (const f of listeners) f(me);
    return me;
  }

  // The Account tab of Settings (settings.js): this dialog with that tab chosen.
  const open = () => { say(''); render(); selectTab(); openModal(dialog); };
  const selectTab = () => {
    dialog.dataset.view = 'account';
    dialog.setAttribute('aria-labelledby', 'account-title-account');
    for (const b of document.querySelectorAll('#settings-tabs [role="tab"]')) {
      const on = b.dataset.tab === 'account';
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      const panel = $(b.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    }
  };
  onLanguage(() => render());                    // the button's label, and the dialog when it is open
  button.onclick = open;
  $('account-close').onclick = () => dialog.close();
  // The small sign-in window tells this page when it is done (cloud.mjs, popupPage).
  try {
    new BroadcastChannel('cm-account').onmessage = async (e) => {
      if (!e.data?.ok) { say(t('Not signed in: {why}', { why: e.data?.why ?? t('unknown') }), true); return; }
      await refresh();
      if (me?.user) toast(t('Signed in as {email}', { email: me.user.email }));
    };
  } catch { /* no BroadcastChannel: the dialog's next opening shows the account */ }
  // Back from the sign-in that left the page.
  const q = new URLSearchParams(location.search);
  if (q.has('account')) {
    const ok = q.get('account') === 'signed-in', why = q.get('why');
    history.replaceState(null, '', '/');
    if (!ok) setTimeout(() => toast(t('Not signed in: {why}', { why: why ?? t('unknown') }), { kind: 'bad', ms: 8000 }));
  }

  const ready = refresh();
  if (q.get('account') === 'signed-in') {
    ready.then((m) => {
      if (m?.user) toast(m.user.cloud ? t('Signed in as {email}. Cloud Saves are on.', { email: m.user.email }) : t('Signed in as {email}', { email: m.user.email }), { ms: 6000 });
    });
  }
  return {
    ready,                                       // resolves to the account, once asked
    get me() { return me; },
    open,
    refresh() { say(''); render(); },             // the Account tab chosen in Settings
    // A line for a player who could have Cloud Saves and has not (Saved games, after a save), or null.
    promo() {
      if (!me?.auth || me.user?.cloud || me.offer?.free === undefined) return null;
      return me.offer.free ? t('Sign in with Google to keep your saves on all your devices too, for free.')
        : t('Membership keeps your saves on all your devices too, and its Scout finds players: {price}.', { price: priceText(me.offer.price) });
    },
    setCloud(c) { cloud = c; c?.onChange(() => { if (dialog.open) render(); }); render(); },
    onAccountChange(f) { listeners.add(f); },
    // The account's answer about the statistics (cloud.mjs setStats): true when the server took it.
    // id: the account that is meant (me.user.id); the server refuses it when the cookie is another's by now, and the page then asks who is signed in.
    async setStats(on, id = '') {
      const r = await fetch('/api/account/stats', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-cm': '1', ...(id ? { 'x-cm-account': id } : {}) }, body: JSON.stringify({ on }), signal: AbortSignal.timeout(15000) }).catch(() => null);
      if (r?.status === 403) await refresh();
      if (!r?.ok) return false;
      await refresh();
      return true;
    },
    // Changes of the game's options (gameoptions.js), merged into the account's (cloud.mjs setOptions): true when taken. fill: only where
    // the account has nothing.
    async setOptions(changes, fill = {}) {
      const r = await fetch('/api/account/options', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify({ changes, fill }) }).catch(() => null);
      if (!r?.ok) return false;
      // The account's copy, in place: no account change for the rest of the page (Squad Hub would redraw).
      const kept = await r.json().catch(() => null);
      if (me?.user && kept?.options) me.user.options = kept.options;
      return true;
    },
    // What the account saw (whatsnew.js; cloud.mjs setShown): { news: release id }, { everyone, legends: the
    // moments of the newest features it was told of } and/or { tour: true }. Kept in place,
    // as the options: true when the server took it.
    async setShown(seen) {
      if (!me?.user) return false;
      const r = await fetch('/api/account/shown', { method: 'POST', credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify(seen) }).catch(() => null);
      if (!r?.ok) return false;
      const kept = await r.json().catch(() => null);
      if (me?.user && kept?.shown) me.user.shown = kept.shown;
      return true;
    },
    // The player opened Become a Club Legend (early.js): ask the server until the level comes.
    waitForLegend() { waitForMember(true); },
  };
}
