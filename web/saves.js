// The Saved games panel (web/README.md): the saves in the user folder, to download as files and to upload back.
//
// The saves stay where the game writes them: the user folder /user, which loader.js keeps in IndexedDB. localStorage
// is not a place for them: it holds a few MB of text per site, and a save holds the whole game world.
//
// The game writes *.sav files in the user folder (src/recomp_rt/win/files.c; the option save_folder can name another
// folder, which the browser build does not use). A save in progress is temp_save_file.sav, renamed when it is done;
// older copies are in backups/ (option save_backups).
import { openModal } from './modal.js';
import { ownable, pieceStream, storageCopiesFiles, toStoredBlob } from './disk.js';
import { zipOfBlobs } from './zip.js';
import { sortUpload } from './upload.js';
import { TACTICS_DIR, listTactics, tacticName } from './tactics.js';
import { KINDS, listUserFiles, userFileName } from './userfiles.js';
import { isAway } from './vault.js';
import { pageRemoved, pageWrites } from './midsave.js';
import { whyNot } from './notkept.js';
import { plainName, plainSave } from './pcsave.js';
import { infoRedrawn, infoTag } from './info.js';

export const SAVE_DIR = '/user';
const TEMP = 'temp_save_file.sav';
const HEADER = 0x416ec, ENTRY = 0x10c, MAX_ENTRIES = 1000;     // the save container (tools/save/savfile.py)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const mb = (n) => `${(n / 1048576).toFixed(n < 10485760 ? 1 : 0)} MB`;
const when = (d) => d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
// The date of a list's row: the day over the time, never broken (Saved games, Tactics, Data sets). In the page's
// language (the lang of the page, which i18n.js sets), or the browser's own format when the page is in English.
const dateLocale = () => {
  const l = typeof document === 'object' ? document.documentElement?.lang : '';
  return l && l !== 'en' ? l : undefined;
};
export const whenCell = (d) => {
  const t = new Date(d), locale = dateLocale();
  return `<td class="when">${esc(t.toLocaleDateString(locale, { dateStyle: 'medium' }))}<br><span class="small">${esc(t.toLocaleTimeString(locale, { timeStyle: 'short' }))}</span></td>`;
};
// A row's ⋯ menu (Saved games, Databases): the actions used less often, Delete last. items: the menu's buttons, each
// with the data attributes its list's click handler reads. wireMenus(root) opens and closes the menus of a list.
// Its answer, keep(draw), draws the list again with an open menu left open: at the same file (key, unique in the list: its path, as a
// save and an older copy can share a name), whose row may have moved. Every drawing of such a list goes through it: a cloud's answer comes when the player has a menu open.
export const moreHtml = (label, key, items) => `<span class="more"><button type="button" class="dots" data-more="${esc(key)}" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(label)}" title="${esc(label)}"><span aria-hidden="true" data-raw>⋯</span></button><span class="menu" role="menu" hidden>${items}</span></span>`;
export function wireMenus(root) {
  // Fixed to its button, so the list's scroll box never clips it: under it, or over it at the window's foot.
  const place = (m) => {
    const r = m.previousElementSibling.getBoundingClientRect(), h = m.offsetHeight, w = m.offsetWidth;
    m.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`;
    m.style.top = `${r.bottom + 4 + h > innerHeight - 8 ? Math.max(8, r.top - 4 - h) : r.bottom + 4}px`;
  };
  // The row of an open menu over the others: on a touch screen each row's buttons are a layer of their own (index.html).
  const raise = (m, on) => m.closest('td')?.classList.toggle('menu-open', on);
  const shut = (except = null) => root.querySelectorAll('.more .menu:not([hidden])').forEach((m) => {
    if (m === except) return;
    m.hidden = true;
    raise(m, false);
    m.previousElementSibling.setAttribute('aria-expanded', 'false');
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-more]');
    if (b) {
      const m = b.nextElementSibling, open = m.hidden;
      shut(m);
      m.hidden = !open;
      raise(m, open);
      b.setAttribute('aria-expanded', String(open));
      if (open) {
        place(m);
        m.querySelector('button')?.focus({ preventScroll: true });
      }
      return;
    }
    if (!e.target.closest('.menu')) shut();
    else queueMicrotask(() => shut());                 // an item: its handler runs, then the menu closes
  }, true);
  // A scroll of the list: the open menu follows its button, and closes once the button is out of the list's view. (A
  // scroll event comes a frame late: the scroll that brought the button into view arrives after the menu opened.)
  const follow = (m) => {
    const r = m.previousElementSibling.getBoundingClientRect(), box = root.getBoundingClientRect();
    if (r.bottom <= box.top || r.top >= box.bottom) shut(); else place(m);
  };
  root.addEventListener('scroll', () => root.querySelectorAll('.more .menu:not([hidden])').forEach(follow), true);
  // Escape closes an open menu, not its dialog (the dialog's cancel: keyboard.js stops the page's keys before a list's).
  const dlg = root.closest('dialog');
  dlg?.addEventListener('close', () => shut());
  dlg?.addEventListener('cancel', (e) => {
    const open = root.querySelector('.more .menu:not([hidden])');
    if (!open) return;
    e.preventDefault();
    shut();
    open.previousElementSibling.focus();
  });
  return (draw) => {
    const was = root.querySelector('.more .menu:not([hidden])');
    if (!was) { draw(); return; }
    const key = was.previousElementSibling.dataset.more, items = [...was.querySelectorAll('button')], at = items.indexOf(document.activeElement);
    draw();
    const b = [...root.querySelectorAll('button[data-more]')].find((x) => x.dataset.more === key);
    if (!b) return;                                    // the file is gone
    const m = b.nextElementSibling, now = m.querySelectorAll('button');
    b.closest('details')?.setAttribute('open', '');    // the older copies are drawn folded
    m.hidden = false;
    raise(m, true);
    b.setAttribute('aria-expanded', 'true');
    follow(m);
    // The keyboard's place in the menu; with other items now, the first (never Delete in place of another).
    if (at >= 0 && !m.hidden) (now.length === items.length ? now[at] : now[0])?.focus({ preventScroll: true });
  };
}
const size = (n) => (n >= 2 ** 30 ? `${(n / 2 ** 30).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 2 ** 20))} MB`);

// The text a player reads, in the page's language. This module never imports i18n.js (the server imports this one): the
// page passes its t and tn (loader.js); without them it is English. A text is { key, vars }: key is the English with
// {placeholders}, written key: '…' so the check of the tables finds it here (web/test/i18n-strings.mjs); a var may be a
// text too (a reason inside a sentence); { key, other, n, vars } is a count with its noun (tn's one and other forms).
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m));
const englishT = (s, v) => fill(s, v);
const englishTn = (n, forms, v = {}) => fill(n === 1 ? forms.one : forms.other, { ...v, n });
function textOf(m, t = englishT, tn = englishTn) {
  if (m === null || typeof m !== 'object') return String(m ?? '');
  const vars = m.vars && Object.fromEntries(Object.entries(m.vars).map(([k, v]) => [k, v && typeof v === 'object' && 'key' in v ? textOf(v, t, tn) : v]));
  return 'other' in m ? tn(m.n, { one: m.key, other: m.other }, vars) : t(m.key, vars);
}
// An error as a text: its key and vars (zip.js, upload.js, dataset.js), else its English message as it is. An error
// with an empty message (a DOMException of the browser's storage; the engine's FS.ErrnoError has none) gives its name
// and errno: an upload on Windows was refused with "it was not stored: " and nothing after it (24 November 2026).
export function errorDetail(e) {
  if (e === null || typeof e !== 'object') return String(e);
  const message = typeof e.message === 'string' ? e.message.trim() : '';
  const name = e.name && e.name !== 'Error' ? String(e.name) : '';
  const errno = Number.isInteger(e.errno) ? `errno ${e.errno}` : '';
  const text = [name, message, errno].filter(Boolean).join(': ');
  return text || e.constructor?.name || 'an error with no message';
}
const errText = (e) => quotaText(e) ?? ({ key: e?.key ?? (typeof e?.message === 'string' && e.message.trim() ? e.message : errorDetail(e)),
  vars: e?.vars });
// The browser's room for the site, kept from the last estimate (navigator.storage.estimate(), waited for 2 s at most:
// on iOS it can hang), so a refusal for room (QuotaExceededError) says how much was left. noteRoom() asks again.
let room = null;
export async function noteRoom() {
  try {
    let timer;
    const e = await Promise.race([globalThis.navigator?.storage?.estimate?.(), new Promise((ok) => { timer = setTimeout(() => ok(null), 2000); })]);
    clearTimeout(timer);
    room = e && e.quota > 0 ? { left: Math.max(0, e.quota - (e.usage ?? 0)), quota: e.quota, usage: e.usage ?? null } : null;
  } catch { room = null; }
  return room;
}
// QuotaExceededError (by name) as a text a player can act on, else null. The figures only where they agree with the refusal: Chrome
// names 10 GB more than the site uses, however full the disk is, so a player read "no room left: 10240 MB of the 10566 MB
// it gives the site" (23 December 2026). No file here is near ROOM_ENOUGH.
const ROOM_ENOUGH = 2 ** 30;
export function quotaText(e) {
  if (e?.name !== 'QuotaExceededError') return null;
  return room && room.left < ROOM_ENOUGH
    ? { key: 'The browser has no room left for this site: {left} of the {quota} it gives the site. Free some space on the disk, or leave a private window.', vars: { left: mb(room.left), quota: mb(room.quota) } }
    : { key: 'The browser has no room left for this site. Free some space on the disk, or leave a private window.' };
}
// A reason a file is refused: its English (message), key and vars.
const reason = (m) => ({ message: textOf(m), key: m.key, vars: m.vars });

// Download all in parts. A zip holds 4 GB (zip.js), and six saves of 690 MB pass that: one zip was refused, with no way
// to take fewer. The files in their order, in groups of at most limit bytes; a file larger than that goes alone.
export const PART_LIMIT = 3.5 * 2 ** 30;
export function zipParts(files, limit = PART_LIMIT) {
  const parts = [];
  let sum = 0;
  for (const f of files) {
    if (!parts.length || sum + f.size > limit) { parts.push([]); sum = 0; }
    parts.at(-1).push(f);
    sum += f.size;
  }
  return parts;
}

// What the saves take and the room left. estimate: navigator.storage.estimate()'s answer ({ usage, quota }: what the
// browser allows this site, which a nearly full disk can still refuse), or null when the browser does not tell.
const roomLeft = (estimate) => (estimate && estimate.quota > 0 ? Math.max(0, estimate.quota - (estimate.usage ?? 0)) : null);
// t, tn: the page's translation (i18n.js), else English.
export function spaceText(estimate, bytes, count, t = englishT, tn = englishTn) {
  const head = { key: '{n} save, {size}', other: '{n} saves, {size}', n: count, vars: { size: size(bytes) } }, room = roomLeft(estimate);
  return textOf(room === null ? head : { key: '{saves} · this browser allows about {room} more', vars: { saves: head, room: size(room) } }, t, tn);
}
// The browser's two numbers for the log, once and then when the room changed by 250 MB or more; else null. said: the room of the last line.
// Players' reports: the room on an iPhone went from 39 to 23 GB while it held 242 MB of saves (28 December 2026).
export function roomNote(estimate, said = null) {
  const room = roomLeft(estimate);
  if (room === null || (said !== null && Math.abs(room - said) < 250 * 2 ** 20)) return null;
  return { room, line: `the browser counts ${size(estimate.usage ?? 0)} used of the ${size(estimate.quota)} it allows this site` };
}
// Low: less room than two saves of the largest size (a save is written beside the one it replaces), or than 300 MB.
export function lowOnSpace(estimate, biggest) {
  const room = roomLeft(estimate);
  return room !== null && room < Math.max(2 * biggest, 300 * 2 ** 20);
}
// The saves and older copies of the user folder against the browser's room: { count, bytes, biggest, estimate, low }.
// The browser's estimate is waited for at most ms (2 s): on iOS it can hang, and a timeout is "not told".
export async function spaceState(FS, ms = 2000) {
  const { saves, backups } = listSaves(FS), all = [...saves, ...backups];
  let estimate = null, timer;
  try {
    estimate = await Promise.race([navigator.storage.estimate(), new Promise((ok) => { timer = setTimeout(() => ok(null), ms); })]);
  } catch { /* not told */ } finally { clearTimeout(timer); }
  const biggest = Math.max(0, ...all.map((f) => f.size));
  return { count: saves.length, bytes: all.reduce((a, f) => a + f.size, 0), biggest, estimate, low: lowOnSpace(estimate, biggest) };
}

function files(FS, dir) {
  let names;
  try { names = FS.readdir(dir); } catch { return []; }
  const out = [];
  for (const name of names) {
    if (!/\.sav$/i.test(name) || name.toLowerCase() === TEMP) continue;
    try {
      const st = FS.stat(`${dir}/${name}`);
      if (FS.isFile(st.mode)) out.push({ name, path: `${dir}/${name}`, size: st.size, mtime: new Date(st.mtime) });
    } catch { /* gone meanwhile */ }
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}

export function listSaves(FS) { return { saves: files(FS, SAVE_DIR), backups: files(FS, `${SAVE_DIR}/backups`) }; }

// Older copies are off in the browser (save_backups of the engine's settings.txt, on by default for the Bosman Edition
// on a PC): three copies of each save took gigabytes of the browser's storage, and players keep their own copies
// (Download, Cloud Saves). The page turns the option off once, and a marker line says it did: a player who turns
// "Save backups" on again in the game's Options keeps it on. text: settings.txt, or null when there is none yet (the
// engine then adds its other lines to this one). { text, changed }.
// Whether settings.txt has Save backups on: its line says on (yes, true), or there is no line (the engine's default).
export function backupsOn(text) {
  const m = /^[ \t]*save_backups[ \t]*=[ \t]*(\S*)/mi.exec(text ?? '');
  return !m || /^(on|yes|true)$/i.test(m[1]);
}
export const BACKUPS_OFF_MARK = '# The browser turned save_backups off once (older copies took the browser\'s storage).';
export function backupsOffOnce(text) {
  if (text !== null && text.includes(BACKUPS_OFF_MARK)) return { text, changed: false };
  const line = 'save_backups = off', mark = `${BACKUPS_OFF_MARK}\n`;
  if (text === null) return { text: `${mark}${line}\n`, changed: true };
  const re = /^[ \t]*save_backups[ \t]*=.*$/m;
  const body = re.test(text) ? text.replace(re, line) : `${text}${text.endsWith('\n') || !text ? '' : '\n'}${line}\n`;
  return { text: `${body}${body.endsWith('\n') ? '' : '\n'}${mark}`, changed: true };
}

// The save an older copy belongs to: the engine names its copies <save>.1.sav to .3.sav (option save_backups,
// save_backup in src/recomp_rt/win/files.c), the save editor <save> (before edit).sav (editor.js). null for a name of
// neither kind (a copy the player put there, say), which nothing here ever removes.
export function ownerOfCopy(name) {
  const m = /^(.+?)(?:\.\d| \(before edit\))\.sav$/i.exec(name);
  return m ? `${m[1]}.sav` : null;
}

// The save that a file of the game's Auto Save belongs to: with the option auto_save_own_file it is "<save> (auto).sav",
// or "<save> (auto 2).sav" when a save of the player's has that name (src/recomp_rt/win/leave_save.c, auto_save_path). null for any other name.
export function ownerOfAuto(name) {
  const m = /^(.+) \(auto(?: \d+)?\)\.sav$/i.exec(name);
  return m ? `${m[1]}.sav` : null;
}

// Which of them the game's Auto Save wrote: the engine lists them, a line each, "<size> <time in seconds> <name>"
// (auto_save.c, leave_save.h). A player may have given a save of their own such a name, or saved over the game's: that one
// is a save like any other, here and for the Auto Save.
export const AUTO_LIST = `${SAVE_DIR}/auto_saves.txt`;
export function madeByAuto(FS, f) {
  if (!ownerOfAuto(f.name)) return false;
  try { return String(FS.readFile(AUTO_LIST, { encoding: 'utf8' })).split('\n').includes(`${f.size} ${Math.floor(+f.mtime / 1000)} ${f.name}`); } catch { return false; }
}

// The newest of them for a career's save, or null: Resume your online game names it (play.c opens the newest of all).
export function newestAuto(FS, save) {
  if (!FS) return null;
  return listSaves(FS).saves.filter((f) => ownerOfAuto(f.name)?.toLowerCase() === save.toLowerCase() && madeByAuto(FS, f)).sort((a, b) => b.mtime - a.mtime)[0]?.name ?? null;
}

// What Saved games says under such a file: whether it is newer than the player's own save, which a player looks for
// after a crash. own: that save of the folder, or undefined.
export function autoNote(f, own) {
  if (!own) return { key: 'Made by the game\'s Auto Save.' };
  return +f.mtime > +own.mtime
    ? { key: 'Made by the game\'s Auto Save, after your own save {name} ({when}): this one is the newer.', newer: true }
    : { key: 'Made by the game\'s Auto Save, before your own save {name} ({when}): that one is the newer.' };
}

// The older copies of one save (names compared without case, as the engine finds files).
export function copiesOf(FS, save) {
  const want = save.toLowerCase();
  return listSaves(FS).backups.filter((f) => ownerOfCopy(f.name)?.toLowerCase() === want);
}

// Whether the cloud holds a save, from the cloud sync's record of it (account.js): only when the cloud got a version of
// it (an etag). A save too big for the cloud, removed from it, or still on its way is not there.
export const heldInCloud = (e) => Boolean(e && !e.removed && e.etag);

// Removes the older copies whose save is gone (deleted here, in the game or on another device), at the start: they took
// gigabytes nobody used (a player had 18 copies, 1.3 GB, of saves he had deleted). Kept: the copies of a save of the
// folder or of the cloud (inCloud(owner, copy): a save another device keeps, not here yet), and every copy while a save is in
// progress (temp_save_file.sav: the game has moved the old save to backups/ and not yet named the new one). { n, bytes }.
// all: Save backups is off (backupsOn), so every older copy goes, of a save that is here too: the browser makes no
// more of them, and the ones of earlier visits only took room.
export function removeOrphanCopies(FS, { inCloud = () => false, log = () => {}, all = false } = {}) {
  try { FS.stat(`${SAVE_DIR}/temp_save_file.sav`); return { n: 0, bytes: 0 }; } catch { /* no save in progress */ }
  const { saves, backups } = listSaves(FS), here = new Set(saves.map((f) => f.name.toLowerCase()));
  let n = 0, bytes = 0;
  for (const f of backups) {
    const owner = ownerOfCopy(f.name);
    if (!owner || (!all && (here.has(owner.toLowerCase()) || inCloud(owner, f)))) continue;
    try { FS.unlink(f.path); pageRemoved(f.path); n++; bytes += f.size; } catch (err) { log(`page: ${f.path} was not removed: ${err.message}`); }
  }
  return { n, bytes };
}

// The game's working files: the parts of the game in play (*.tmp, written at a load and at each save, tens of MB in a
// big game) live only while the game runs, and a save packs them into its .sav. IDBFS would copy each changed one into
// IndexedDB at every sync, all of them in one transaction that holds the copies in memory until it ends. That also
// ran during a load, while the game wrote them. A path of the user folder that the sync leaves out:
export const isWorkFile = (path) => /\.tmp$/i.test(path);

// Makes IDBFS (Emscripten's IndexedDB file system) leave the working files out: a sync to IndexedDB does not store
// them and removes the ones an earlier page stored; a read from IndexedDB does not bring them back. The rest is
// IDBFS.syncfs as Emscripten has it (getLocalSet, getRemoteSet, reconcile). An IDBFS without those parts is left as it
// is. Returns true when the sync was changed.
// skip(path): more paths to leave out (the vault's files, vault.js); called at each sync. holds(path, here): a sync to
// IndexedDB keeps what is stored of this path (midsave.js); here: the folder has the file.
export function skipWorkFiles(IDBFS, skip = () => false, holds = () => false) {
  if (!IDBFS || typeof IDBFS.getLocalSet !== 'function' || typeof IDBFS.getRemoteSet !== 'function'
    || typeof IDBFS.reconcile !== 'function') return false;
  const drop = (set) => { for (const path of Object.keys(set.entries)) if (isWorkFile(path) || skip(path)) delete set.entries[path]; };
  IDBFS.syncfs = (mount, populate, callback) => {
    // The stored files first, for that takes time: the folder is then listed, compared and read in one go, so no save of
    // the game begins or ends between its list and the write.
    IDBFS.getRemoteSet(mount, (err, remote) => {
      if (err) return callback(err);
      IDBFS.getLocalSet(mount, (err2, local) => {
        if (err2) return callback(err2);
        if (!populate) {
          const both = new Set([...Object.keys(local.entries), ...Object.keys(remote.entries)]);
          for (const path of both) if (holds(path, path in local.entries)) { delete local.entries[path]; delete remote.entries[path]; }
        }
        drop(local);                    // never stored, never removed here
        if (populate) drop(remote);     // not read back; a sync to IndexedDB removes them there (not in the local set)
        IDBFS.reconcile(populate ? remote : local, populate ? local : remote, callback);
      });
    });
  };
  return true;
}

// A short text that changes whenever a save file is added, changed or removed (the watcher of loader.js).
export function savesSignature(FS) {
  const { saves, backups } = listSaves(FS);
  return [...saves, ...backups].map((f) => `${f.path}:${f.size}:${+f.mtime}`).join('|');
}

// null when bytes look like a saved game of CM 01/02 (its container header), else why not. bytes may be only the start
// of the file (at least its header, SAVE_HEADER bytes) when total gives the whole length: the server checks so.
export const SAVE_HEADER = HEADER;
// A file too short says its size: an empty one (0 bytes) is a copy that never got the save, such as a Download of a
// save whose stored copy another tab of the game had removed (vault.js).
// saveProblem: the same as { message (the English), key, vars }, for the page's translation; checkSave: the English.
export function saveProblem(bytes, total = bytes.length) {
  if (total === 0) return reason({ key: 'the file is empty (0 bytes): the copy or download that made it did not get the saved game' });
  if (total < HEADER || bytes.length < HEADER) {
    return reason({ key: 'it is too short to be a saved game of CM 01/02: {size} KB, where a saved game has at least {least} KB (most have tens of MB)',
      vars: { size: Math.max(1, Math.round(total / 1024)), least: Math.round(HEADER / 1024) } });
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = dv.getInt32(0, true), count = dv.getInt32(8, true);
  if (![1, 2, 3, 4].includes(version) || count < 1 || count > MAX_ENTRIES) return reason({ key: 'it is not a saved game of CM 01/02' });
  for (let k = 0; k < count; k++)
    if (dv.getUint32(12 + k * ENTRY, true) > total) return reason({ key: 'the saved game is damaged: a part starts after its end' });
  return null;
}
export function checkSave(bytes, total = bytes.length) { return saveProblem(bytes, total)?.message ?? null; }

// A save from outside (an uploaded File, a cloud download: a Blob) into the save folder under name. It is checked by its
// header alone. With the vault it goes to the browser's storage and is never whole in the page's memory: the page once
// read the whole file and copied it into the user folder, 3.4 GB in the tab for a save of 690 MB (15 November 2026).
// Where the storage copies a file's bytes it gets the Blob as it is; where it keeps only a reference to the file
// (Chromium, WebKit: disk.js storageCopiesFiles) it gets the bytes in parts of 4 MB as they are read (vault.adoptStream),
// not a copy of the whole Blob: WebKit made that copy (disk.js ownable, new Response(…).blob()) in the tab's memory, and
// two iPhones closed the tab at the upload of a 646 MB save (15 December 2026; web/test/upload-memory-check.mjs: 3.1 GB
// more in the tab). Without the vault it is a file in memory, as before. Resolves to null, or to why it is not a save
// (storeSaveProblem: as saveProblem gives it, for the page's translation). onWay(way): the way it took, for the log;
// onBytes(n): the bytes stored so far, in parts.
export async function storeSave(FS, name, blob, opts) { return (await storeSaveProblem(FS, name, blob, opts))?.message ?? null; }
export async function storeSaveProblem(FS, name, blob, { mtime = Date.now(), owned = false, onWay = () => {}, onBytes = () => {} } = {}) {
  const why = saveProblem(new Uint8Array(await blob.slice(0, HEADER).arrayBuffer()), blob.size);
  if (why) return why;
  const path = `${SAVE_DIR}/${name}`;
  if (vaultRef?.active) {
    // The vault keeps the Blob's bytes, not a reference to a file they came from (disk.js: an uploaded save, in
    // Chromium, was a reference to the player's file, and broke when that file was deleted). owned: made for it already.
    if (vaultRef.inParts) {
      onWay('in parts of 4 MB as it is read');
      return vaultRef.adoptStream(path, pieceStream(blob), mtime, (head, size) => saveProblem(head.subarray(0, Math.min(head.length, HEADER)), size), onBytes);
    } else if (owned || await storageCopiesFiles()) {
      onWay(owned ? 'as it is (made for the storage)' : 'as it is (the browser\'s storage copies files)');
      await vaultRef.adopt(path, blob, mtime);
    } else if (typeof vaultRef.adoptStream === 'function') {
      onWay('in parts of 4 MB as it is read (the browser\'s storage keeps references to files)');
      return vaultRef.adoptStream(path, pieceStream(blob), mtime, (head, size) => saveProblem(head.subarray(0, Math.min(head.length, HEADER)), size), onBytes);
    } else {
      onWay('a copy the browser makes');
      await vaultRef.adopt(path, await ownable(blob), mtime);
    }
  } else {
    onWay('into the user folder, in memory (no vault)');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    pageWrites(path, () => FS.writeFile(path, bytes, { canOwn: true }));              // the file system takes the array, no copy
    try { FS.utime(path, mtime, mtime); } catch { /* an older file system: the time of the copy */ }
  }
  return null;
}

// One save of an upload (upload.js sortUpload: { name, size, blob(), stream?(), from? }) into the save folder under
// name, with a line in the log for each step (its size, the way, how far it got, stored or not), so a report of a tab
// that closed during an upload shows where it stopped. A save in a zip or a gzip comes as a stream where the vault takes
// parts: unpacked as it is read, never whole in the page's memory. Resolves to null, or to why it is not a save (as
// saveProblem gives it); throws when it could not be stored (the log says so first).
export async function storeUploadedSave(FS, name, one, { log = () => {} } = {}) {
  const say = (line) => log(`page: upload: ${name}: ${line}`);
  const start = Date.now(), secs = () => `${((Date.now() - start) / 1000).toFixed(1)} s`;
  let next = 128 << 20;
  const onBytes = (n) => { if (n >= next) { say(`${mb(n)} stored so far, ${secs()}`); next += 128 << 20; } };
  const onWay = (way) => say(`${mb(one.size)}${one.from ? ` (in a ${one.from})` : ''}, the way: ${way}`);
  let why;
  try {
    if (one.stream && vaultRef?.active && typeof vaultRef.adoptStream === 'function') {
      onWay('in parts of 4 MB as it is unpacked');
      why = await vaultRef.adoptStream(`${SAVE_DIR}/${name}`, await one.stream(), Date.now(),
        (head, size) => saveProblem(head.subarray(0, Math.min(head.length, HEADER)), size), onBytes);
    } else why = await storeSaveProblem(FS, name, await one.blob(), { onWay, onBytes });
  } catch (err) {
    say(`failed after ${secs()}: ${errorDetail(err)}`);
    throw err;
  }
  say(why ? `refused after ${secs()}: ${why.message}` : `stored in ${secs()}`);
  return why;
}

// A save that comes as a stream (a cloud download, unpacked as it comes) into the save folder under name. With the
// vault it goes in parts as it comes (vault.adoptStream): never whole in the page's memory, which an iPhone could not
// hold for a 446 MB save (18 November 2026). Without it, as storeSave. Resolves to why it was refused, or null.
// refuse(): asked once the stream has ended, before the save takes its name: why it may not, or null.
export async function storeSaveStream(FS, name, stream, { mtime = Date.now(), refuse = () => null, onBytes } = {}) {
  const path = `${SAVE_DIR}/${name}`;
  if (vaultRef?.active && typeof vaultRef.adoptStream === 'function')
    return vaultRef.adoptStream(path, stream, mtime, (head, size) => checkSave(head.subarray(0, Math.min(head.length, HEADER)), size) ?? refuse(), onBytes);
  const kept = await toStoredBlob(stream);
  try { return refuse() ?? await storeSave(FS, name, kept.blob, { mtime, owned: kept.owned }); } finally { await kept.done(); }
}

// A copy of a file of the user folder under another name (the save editor's older copy). A file of the vault is copied
// there as a record (vault.copy: the browser copies it, not the page); any other is read and written. The file keeps its
// name all the while.
export async function copyFile(FS, from, to) {
  if (vaultRef?.active && await vaultRef.copy(from, to)) return;
  const bytes = await readBytes(FS, from);
  pageWrites(to, () => FS.writeFile(to, bytes));
}

// The name an uploaded file gets in the save folder, or null when it is not a .sav file.
export function saveName(fileName, taken) {
  let base = String(fileName).split(/[\\/]/).pop().replace(/[\u0000-\u001f:*?"<>|]/g, '_').trim();
  if (!/\.sav$/i.test(base) || base.length <= 4) return null;
  if (base.toLowerCase() === TEMP) base = 'uploaded save.sav';
  if (!taken.has(base.toLowerCase())) return base;
  const stem = base.slice(0, -4);
  for (let i = 2; ; i++) if (!taken.has(`${stem} (${i}).sav`.toLowerCase())) return `${stem} (${i}).sav`;
}

// The save of the folder that is this very file: under its name, or the free one it once got ("Career (2).sav"), the same size
// and the same bytes, read in parts. Its name, or null.
export async function sameSaveHere(FS, fileName, blob, saves = listSaves(FS).saves) {
  const own = saveName(fileName, new Set());
  if (!own) return null;
  const stem = own.slice(0, -4).toLowerCase(), PART = 4 << 20;
  const mine = (n) => n === `${stem}.sav` || (n.startsWith(`${stem} (`) && /^\d+\)\.sav$/.test(n.slice(stem.length + 2)));
  for (const f of saves.filter((s) => s.size === blob.size && mine(s.name.toLowerCase()))) {
    const here = await readBlobNow(FS, f.path);             // the save of this moment, not the copy stored before it
    let same = here.size === blob.size;
    for (let at = 0; same && at < blob.size; at += PART) {
      const [a, b] = (await Promise.all([here, blob].map((x) => x.slice(at, at + PART).arrayBuffer()))).map((x) => new Uint8Array(x));
      same = a.length === b.length && a.every((v, i) => v === b[i]);
    }
    if (same) return f.name;
  }
  return null;
}

// A name for the other device's version of name, free among the names taken (lower case): "Career (other device).sav"; of a
// save that has such a name itself, "Career (other device 2).sav" and on.
const COPY_NAME = / \(other device(?: (\d+))?\)(?: \(\d+\))?$/i;
export function otherDeviceName(name, taken) {
  const stem = name.slice(0, -4), m = COPY_NAME.exec(stem);
  if (!m) return saveName(`${stem} (other device).sav`, taken);
  for (let i = Number(m[1] ?? 1) + 1; ; i++) {
    const next = `${stem.slice(0, m.index)} (other device ${i}).sav`;
    if (!taken.has(next.toLowerCase())) return next;
  }
}
// Whether other may be such a copy of name, by its name alone.
export function isOtherDeviceName(other, name) {
  const stem = name.slice(0, -4).toLowerCase(), n = other.toLowerCase(), m = COPY_NAME.exec(stem);
  return n.startsWith(`${stem} (other device)`) || (Boolean(m) && n !== name.toLowerCase() && n.startsWith(`${stem.slice(0, m.index)} (other device `));
}

// The bytes of a file of the engine's file system without a copy: a view of the array where the memory file system keeps
// the file (it can be larger than the file). FS.readFile would first make a copy of the whole file, 75 MB for a big save,
// at a time when the page's memory can be short. Use the view at once (new Blob copies it); a later write can change
// it. A file system without such an array gives FS.readFile's copy.
export function fileView(FS, path) {
  try {
    const node = FS.lookupPath(path).node, c = node?.contents;
    if (c instanceof Uint8Array) return c.subarray(0, node.usedBytes ?? c.length);
  } catch { /* below */ }
  return FS.readFile(path);
}
// The same under a free name: { name, why }.
export async function uploadSave(FS, one, { log } = {}) {
  const name = saveName(one.name, new Set([...listSaves(FS).saves.map((f) => f.name.toLowerCase()), ...comingIn]));
  const done = comesIn(name);
  try { return { name, why: await storeUploadedSave(FS, name, one, { log }) }; } finally { done?.(); }
}
// The names (in small letters) of the saves on their way in, an upload or a cloud download: not in the list yet, and taken.
const comingIn = new Set();
// null: another one has the name. Else the call that says it is in, or did not come.
export function comesIn(name) {
  const key = name?.toLowerCase();
  if (!key || comingIn.has(key)) return null;
  comingIn.add(key);
  return () => { comingIn.delete(key); };
}


// The vault (vault.js) when it is on: saves, older copies and data sets are then placeholders in the user folder, and
// the page reads them with these. Without it they read from the engine's memory, as before.
let vaultRef = null;
export function useVault(vault) { vaultRef = vault; lostRef = vault ?? lostRef; }
// The vault for its unreadable records (unreadable, forget): also when its files came back into the user folder
// (materialize, an engine without JSPI), which leaves such records in the browser's storage.
let lostRef = null;
export function useLost(vault) { lostRef = vault; }
// The file's bytes, a copy that the caller may change (the editors).
export async function readBytes(FS, path) { return vaultRef ? vaultRef.bytes(path) : FS.readFile(path); }
// The file's bytes for reading only (a zip): no copy of a file in memory.
export async function readView(FS, path) { return vaultRef ? vaultRef.view(path) : fileView(FS, path); }
// The file as a Blob, for a download or an upload: a placeholder's comes from the browser's storage, not memory.
// A kept file to read only (size, slice, arrayBuffer, stream; SaveFile.open): never for new Blob, a link or a zip, which take
// readBlob. In Chromium no Blob is made from the stored ones (partsfile.js).
export async function readSave(FS, path) { return vaultRef?.file ? vaultRef.file(path) : readBlob(FS, path); }
export async function readBlob(FS, path) { return vaultRef ? vaultRef.blob(path) : new Blob([fileView(FS, path)]); }
// The same at once for a file in memory (a Blob made now, so it matches a stat taken just before), a promise only for a
// placeholder, whose contents do not change while it waits.
// A save the game has just written (in memory, not yet in the vault): the vault stores it now, and the reader then
// takes the stored copy. The cloud upload once read it at once, while the vault was storing it: a Blob of the whole
// file made from memory, a third copy of the save in the tab beside the file and the vault's (an iPhone closed the tab
// after a save, 21 November 2026). Without the vault, or when the store fails, the reader takes it from memory as before;
// then gives { size, mtime } of the version before, when the storage still has that one (vault.js older), else null.
export async function storedFirst(FS, path) {
  if (!vaultRef?.active) return null;
  let node = null;
  try { node = FS.lookupPath(path).node; } catch { return null; }
  if (isAway(node)) return null;
  try { await vaultRef.persist({ force: true }); } catch { /* it stays in memory: read from there */ }
  return (await vaultRef.older?.(path).catch(() => null)) ?? null;
}

// The files that Squad Hub is writing (hub.js), by path: a big save takes seconds, and until then a reader gets the version
// from before the change. writtenNow(path): a promise of the write's end (it never fails), or null when none is on.
const beingWritten = new Map();
export const writtenNow = (path) => beingWritten.get(path) ?? null;
export function whileWritten(path, work) {
  const done = work(), end = done.catch(() => {}).then(() => { beingWritten.delete(path); });
  beingWritten.set(path, end);
  return done;
}
// Whether the file as it is now is in the browser's storage; without the vault the folder's own write says so later: true.
export const isStored = (path) => !vaultRef?.active || vaultRef.stores(path);
// Whether the browser's storage had no room for a file, after it refused it with err. again: it was the second time in a row. An
// error that names room is enough, and so is what Chromium says of a Blob on a full disk. One that names nothing (Safari's,
// notkept.js) counts the second time, in a storage that works otherwise. No second time for Chromium's: each write more on a disk
// that is full to the last KB can cost its whole storage (test/smalldisk-check.cjs: 14 of 112 runs with it, 10 of 140 without).
export async function outOfRoom(err, again) {
  if (whyNot(err) === 'full' || /Failed to write blobs \(IOError\)/.test(err?.message)) return true;
  return Boolean(again && vaultRef?.active && await vaultRef.canBeRoom?.().catch(() => false));
}
// A save taken out of the folder and the browser's storage, for the later one of the cloud (account.js downInstead).
export async function dropSave(FS, path) {
  FS.unlink(path);
  pageRemoved(path);
  vaultRef?.dropped?.(path);
  if (vaultRef?.active) await vaultRef.persist().catch(() => {});
}

// The save's stored copy, a Blob read from the browser's disk (one still in the engine's memory is stored first), or null:
// it is in memory only, and a read of it would copy it whole (diarybook.js).
export async function storedBlob(FS, path) {
  await storedFirst(FS, path);
  let node = null;
  try { node = FS.lookupPath(path).node; } catch { return null; }
  return vaultRef && isAway(node) ? (vaultRef.file ?? vaultRef.blob)(path) : null;
}

// The file of this moment, to read only (as readSave).
export function readBlobNow(FS, path) {
  let node = null;
  try { node = FS.lookupPath(path).node; } catch { /* not this FS */ }
  return vaultRef && isAway(node) ? (vaultRef.file ?? vaultRef.blob)(path) : new Blob([fileView(FS, path)]);
}

// Every file to keep, as the save folder holds them: the saves, backups/ (older copies), tactics/ (the game's tactics,
// tactics.js), training/, search/ and print/ (the game's other files, userfiles.js; for every player: they are the
// player's own files, kept in the zip as on a PC) and Databases/ (data sets).
export function allFiles(FS) {
  const out = [];
  const walk = (dir, rel) => {
    let names = [];
    try { names = FS.readdir(dir).filter((n) => n !== '.' && n !== '..'); } catch { return; }
    for (const n of names) {
      const p = `${dir}/${n}`, r = rel ? `${rel}/${n}` : n;
      let st;
      try { st = FS.stat(p); } catch { continue; }
      if (FS.isDir(st.mode)) walk(p, r);
      else out.push({ path: p, name: r, size: st.size });
    }
  };
  for (const f of listSaves(FS).saves) out.push({ path: f.path, name: f.name, size: f.size });
  walk(`${SAVE_DIR}/backups`, 'backups');
  walk(`${SAVE_DIR}/tactics`, 'tactics');
  for (const k of KINDS) walk(k.dir, k.dir.slice(SAVE_DIR.length + 1));
  walk(`${SAVE_DIR}/Databases`, 'Databases');
  return out;
}

// Those files as Blobs for a zip: { entries: [{ name, blob, size }], lost: [names] }. The first byte of each is read: a file
// that the browser's storage no longer has stays out and is named, and the others still go in the zip.
export async function blobsOf(FS, files, log = () => {}) {
  const entries = [], lost = [];
  for (const f of files) {
    try {
      const blob = await readBlob(FS, f.path);
      await blob.slice(0, 1).arrayBuffer();
      entries.push({ name: f.name, blob, size: f.size });
    } catch (err) { lost.push(f.name); log(`page: download all: a file left out: ${err.message}`); }
  }
  return { entries, lost };
}

export const saveLink = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
};

// The first byte is read before the link is made: a save the browser can no longer read (vault.js, unreadable) says so
// here, rather than giving the player an empty or broken file.
export async function download(FS, f) {
  const blob = await readBlob(FS, f.path);
  await blob.slice(0, 1).arrayBuffer();
  saveLink(new Blob([blob], { type: 'application/octet-stream' }), f.name);
}

// The saves the browser can no longer read (vault.js, unreadable): no placeholder, so not in listSaves. Saved games
// names them, and the player uploads a copy or removes them.
const unreadableSaves = () => (lostRef?.unreadable?.() ?? []).filter((x) => /^\/user\/[^/]+\.sav$/i.test(x.key))
  .map((x) => ({ key: x.key, name: x.key.slice(x.key.lastIndexOf('/') + 1), size: x.size, mtime: new Date(x.mtime) }));

// Beside Remove, and after it, when the server keeps a version of the save from another device (account.js replaced).
const STILL_KEPT = { key: 'What is kept from another device can still be brought back for the rest of its 30 days: ⋯ beside the save.' };
const CLOUD = { cloud: { key: 'In the cloud' }, up: { key: 'Saving…' }, later: { key: 'Goes up soon' }, here: { key: 'Only here' }, goes: { key: 'Only here' },
  waiting: { key: 'Not yet' }, big: { key: 'Too large for the cloud' } };

// What the browser may do to the saves on its own, for Help. kept: the answer of navigator.storage.persist (loader.js): 'kept'
// when the browser agreed to keep the site's storage when the disk runs low. It still deletes it when the player
// clears browsing data, when a private window closes, and Safari (iPhone, iPad, Mac) deletes a site's storage after 7
// days without a visit, unless the page is on the home screen. t: the page's translation (i18n.js), else English.
let storageKept = 'unknown';
export function setStorageKept(kept) { storageKept = kept; }
export function storageWarning(t = englishT) {
  if (storageKept === 'kept') {
    return textOf({ key: 'This browser agreed to keep these saves when the disk runs low, but it still deletes them by itself, without asking, when browsing data is cleared, when a private window closes, and in Safari (iPhone, iPad, Mac) after 7 days without a visit, unless the page is on the home screen. Download the saves you want to keep, or use Cloud Saves.' }, t);
  }
  return textOf({ key: 'The browser can delete these saves by itself, without asking: when the disk runs low, when browsing data is cleared, when a private window closes, and in Safari (iPhone, iPad, Mac) after 7 days without a visit, unless the page is on the home screen. Download the saves you want to keep, or use Cloud Saves.' }, t);
}

// Saved games: one short line above the list (savesRisk), and the rest of it behind the ⓘ beside the title (savesInfo), each line only
// when it is true for this player now. cloud: Cloud Saves are on; notInCloud: how many saves are not there; kept: the browser agreed (above);
// safari: this is WebKit, with its 7 days; refused: nothing is stored here at all; tip: how to get the browser's promise
// (gonesaves.js keepTip, in the player's language), or null; autos: files of the game's Auto Save, autosHere: none of them is in
// the cloud; older: older copies.
export function savesRisk({ cloud, notInCloud, kept, safari }) {
  if (cloud) return notInCloud ? { key: 'The browser can delete the saves that are not marked In the cloud. Download the ones you want to keep.' } : null;
  if (kept && !safari) return { key: 'Clearing your browsing data deletes these saves.' };
  return { key: 'The browser can delete these saves by itself. Download the ones you want to keep.' };
}
export function savesInfo({ cloud, kept, safari, refused, tip, autos, autosHere, older }) {
  return [
    cloud ? { key: 'Your saves are in this browser and in your account\'s cloud. Saves, tactics and your own databases go to the cloud by themselves; older copies, training schedules, searches and printouts stay only in this browser.' }
      : refused ? null : { key: 'Your saves are only in this browser, on this device.' },
    kept ? { key: 'This browser agreed to keep these saves when the disk runs low. It still deletes them by itself, without asking, when browsing data is cleared and when a private window closes.' }
      : { key: 'The browser can delete these saves by itself, without asking: when the disk runs low, when browsing data is cleared and when a private window closes.' },
    safari ? { key: 'Safari (iPhone, iPad, Mac) also deletes them after 7 days without a visit, unless the page is on the home screen.' } : null,
    cloud ? { key: 'The saves marked In the cloud come back at the next start.' } : null,
    tip,
    cloud ? { key: 'Download all makes one zip of everything here, to keep on your device.' }
      : { key: 'Download all makes one zip of everything here, to keep on your device. Cloud Saves keep your saves on all your devices.' },
    !autos ? null : autosHere ? { key: 'The game\'s Auto Save makes the files with (auto) in the name; your own save stays as you saved it. Those files stay only in this browser.' }
      : { key: 'The game\'s Auto Save makes the files with (auto) in the name; your own save stays as you saved it.' },
    older ? { key: 'Older copies are earlier versions of your saves, from the game\'s Save backups or from before a change in Squad Hub. You can remove them to free room.' } : null,
  ].filter(Boolean);
}
// What a mark of the Cloud column means, where it does not say it itself, or null. auto: a file of the game's Auto Save, never sent.
// noRoom: its name, when another device's version of it found no room here (account.js roomHere): it does not go up by itself then.
export function markInfo(mark, { auto = false, noRoom = null } = {}) {
  switch (mark) {
    case 'here': return auto ? { key: 'The files of the game\'s Auto Save stay only in this browser.' }
      : { key: 'This save was removed from the cloud. It goes there again after you save it in the game.' };
    case 'goes': return { key: 'A later version of this save is kept beside it. This one is removed at the next start, unless you save it again in the game.' };
    case 'waiting': return noRoom ? { key: 'The {name} of your other device did not fit in this browser. The one here is not in the cloud: do not delete it, and download it to be safe. Free some space on the disk, then press Try again in Saved games.', vars: { name: noRoom } } : { key: 'This version of the save is not in the cloud yet. It goes there by itself while the page is open and the cloud has room.' };
    case 'later': return { key: 'A large save goes to the cloud at most every 10 minutes, and when you leave the page. The cloud still has the version before.' };
    default: return null;
  }
}

// Wires the panel of index.html to the engine's file system. sync() writes the user folder to IndexedDB now. cloud():
// the cloud sync of account.js, or null when the account has no cloud saves.
// promo(): a line about Cloud Saves for a player without them, or null; openPromo() shows them. edit(name): opens the
// save editor (editor.js) on a save of the folder.
// report(): Send to the developer (report.js), or null: a message of the panel that says something went wrong offers it,
// with the files of an upload that were refused. play: Play (play.js), or null for an engine that cannot open a save
// from the page.
// t, tn, onLanguage: the page's translation (i18n.js; this module does not import it, the server imports this one).
// Without them the panel is English. The report and the log get the English.
// A row's button on a phone (index.html, max-width 640px) shows its short label: the four buttons stay on one line
// under the name in every language (Spanish "Resumen de temporada" and German "Herunterladen" took a second line).
// Its aria-label keeps the whole words.
const twoLabels = (long, short) => `<span class="lbl-long">${long}</span><span class="lbl-short" aria-hidden="true">${short}</span>`;
const DOWN_ICON = '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10"/></svg>';

// review: the Season review (review.js), or null: { known(f) true, false or undefined, check(files, onLearn), open(name) };
// a save with no finished season shows its button dimmed.
// pc: Download for the PC game (pcsave.js), or null: { access() (loader.js featureAccess('plain-pc-download')),
// signIn(), joining() }. An item of a save's ⋯ menu; while it is early and the player not a Club Legend, the locked line (early.js)
// in its place. browser(): { safari, refused, tip } of savesInfo above. where(): a line in place of "Your saves stay in this browser", while that is not so (loader.js), or null.
// Returns redraw(): the list again (a change of account).
// What Delete's question says of the save's career: { state, n, seasons, waits } of diarybook.js keepWhole; null says nothing.
export function careerGoes({ state, n, seasons } = {}) {
  switch (state) {
    case 'whole': return { key: 'Its career stays in Careers.' };
    case 'early': return { key: 'Its career stays in Careers, but without its players of {season}: the game adds them to the save only in the summer.', vars: { season: seasons.join(', ') } };
    case 'part': return { key: 'Careers has only a part of its career: the results or players of {n} season are not read yet and go with the save. To keep them, open the career in Careers first.',
      other: 'Careers has only a part of its career: the results or players of {n} seasons are not read yet and go with the save. To keep them, open the career in Careers first.', n };
    case 'unread': return { key: 'Careers has not read this save since it last changed. To keep its career, open Careers first.' };
    case 'bad': return { key: 'Careers could not read this save. What Careers does not show of its career goes with it.' };
    case 'full': return { key: 'Your diary in Careers is full, so a part of its career goes with the save.' };
    default: return null;
  }
}

// The seasons that go with it, as the game has not written their final table yet (Argentina from December to May).
export const careerWaits = ({ waits = [] } = {}) => (waits.length ? { key: 'The game has not written the final table of {season} yet, so that season is not in Careers and goes with the save.', vars: { season: waits.join(', ') } } : null);

// Delete's question for a save that has files of the game's Auto Save: the browser's own box has no tick. texts: its
// sentences; offers: [{ text, note }], each a tick, off. The ticked ones, or null when the player does not delete.
function askDelete(texts, offers) {
  const box = document.getElementById('delete-save'), body = document.getElementById('delete-save-body');
  body.innerHTML = texts.filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join('') + offers.map((o, i) =>
    `<label class="check"><input type="checkbox" data-i="${i}"> <span>${esc(o.text)}<span class="small auto-note">${esc(o.note)}</span></span></label>`).join('');
  return new Promise((done) => {
    let answer = null;
    document.getElementById('delete-save-no').onclick = () => box.close();
    document.getElementById('delete-save-go').onclick = () => { answer = offers.filter((_, i) => body.querySelector(`[data-i="${i}"]`).checked); box.close(); };
    box.addEventListener('close', () => done(answer), { once: true });
    openModal(box);
  });
}

export function mountSavesPanel({ FS, sync, log, cloud = () => null, promo = () => null, openPromo = () => {}, edit = null, report = () => null, play = null,
  review = null, pc = null, t = englishT, tn = englishTn, onLanguage = () => {}, userFiles = () => false, keepCareer = () => null,
  where = () => null, whole = () => true, none = () => null, browser = () => ({}) }) {
  const dialog = document.getElementById('saves'), list = document.getElementById('saves-list');
  const note = document.getElementById('saves-note'), input = document.getElementById('saves-file');
  const tx = (m) => textOf(m, t, tn);
  const lines = (m) => (Array.isArray(m) ? m : [m]).filter(Boolean);
  // m: a text ({ key, vars }), or a list of them, one a line. Shown in the page's language; the report gets the English.
  let said = null;
  const say = (m, bad = false, files = []) => {
    said = { m, bad, files };
    note.textContent = lines(m).map(tx).join('\n');
    note.className = bad ? 'small bad' : 'small';
    const r = bad || files.length ? report() : null;
    if (!r) return;
    const b = document.createElement('button');
    b.className = 'link';
    b.id = 'saves-report';
    b.textContent = tx({ key: 'Send to the developer' });
    b.onclick = () => { dialog.close(); r.open({ message: lines(m).map((x) => textOf(x)).join('\n'), where: 'Saved games', files }); };
    note.append(' ', b);
  };
  let shown = { saves: [], backups: [] }, lost = [], watched = null;
  // Play and Delete of a save that Squad Hub is still writing: once it is written. false: Saved games was closed meanwhile, also
  // when it is open again (opening counts them). One press at a time: another during the wait does nothing.
  let opening = 0, waitsIn = -1;
  dialog.addEventListener('close', () => { opening++; });
  const afterWrite = async (path) => {
    const end = writtenNow(path), mine = opening;
    if (!end) return true;
    if (waitsIn === mine) return false;
    waitsIn = mine;
    say({ key: 'Writing the game file…' });
    await end;
    if (waitsIn === mine) {
      waitsIn = -1;
      if (said?.m?.key === 'Writing the game file…') say('');
    }
    if (dialog.open) render();
    return dialog.open && mine === opening;
  };
  const going = new Set();                                 // the saves whose Delete was answered and is not done yet

  const keepMenu = wireMenus(list);
  const render = () => keepMenu(draw);
  function draw() {
    shown = listSaves(FS);
    const c = cloud();
    document.getElementById('saves-where').textContent = where() ?? tx(c ? { key: 'Your saves are in this browser and in the cloud.' } : { key: 'Your saves stay in this browser.' });
    drawRisk(c);
    const p = promo(), box = document.getElementById('saves-promo');
    box.hidden = !p;
    if (p) { box.firstChild.textContent = `${p} `; box.querySelector('button').onclick = openPromo; }
    const markTag = (st, f) => {
      const means = markInfo(st, { auto: madeByAuto(FS, f) && (c.stays?.(f) ?? true), noRoom: c.roomHere?.().includes(f.name) ? f.name : null });
      return means ? infoTag(`mark ${f.name}`, tx({ key: 'What “{mark}” means', vars: { mark: tx(CLOUD[st]) } }), [tx(means)]) : '';
    };
    const state = (f) => {
      const st = c.status(f.name, f);
      return `<td class="cloud ${st}">${esc(tx(CLOUD[st]))}${markTag(st, f)}${st === 'cloud' ? ` <button class="link" data-remove="${esc(f.name)}" title="${esc(tx({ key: 'Remove from the cloud; it stays here' }) + (c.replaced?.(f.name)?.length ? `. ${tx(STILL_KEPT)}` : ''))}">${esc(tx({ key: 'Remove' }))}</button>` : ''}</td>`;
    };
    // A file of the game's Auto Save: what it is, and whether it is the newer one.
    const auto = (f) => {
      if (!madeByAuto(FS, f)) return '';
      const owner = ownerOfAuto(f.name);
      const own = shown.saves.find((x) => x.name.toLowerCase() === owner.toLowerCase()), note = autoNote(f, own);
      return `<div class="small${note.newer ? ' auto-newer' : ''}">${esc(tx({ key: note.key, vars: { name: own?.name, when: own?.mtime.toLocaleString(dateLocale(), { dateStyle: 'medium', timeStyle: 'short' }) } }))}</div>`;
    };
    const row = (f, i, kind) => `<tr><td>${esc(f.name)}${kind === 'save' ? auto(f) : ''}</td><td class="num">${mb(f.size)}</td>${whenCell(f.mtime)}
      ${c ? (kind === 'save' ? state(f) : '<td></td>') : ''}<td class="acts"><div class="btns">${play?.can() && kind === 'save' ? `<button class="primary" data-play="${i}" title="${esc(tx({ key: 'Load this save in the game' }))}">${esc(tx({ key: 'Play' }))}</button>` : ''}${review && kind === 'save' ? reviewButton(f, i) : ''}<button data-kind="${kind}" data-i="${i}" aria-label="${esc(tx({ key: 'Download' }))}">${twoLabels(esc(tx({ key: 'Download' })), DOWN_ICON)}</button>${moreHtml(tx({ key: 'More for {name}', vars: { name: f.name } }), f.path,
        `${edit && kind === 'save' ? `<button type="button" role="menuitem" data-edit="${i}">${esc(tx({ key: 'Edit in Squad Hub' }))}</button>` : ''}${pc && kind === 'save' ? pcItem(i) : ''}${kind === 'save' ? backItems(f, i) : ''}<button type="button" role="menuitem" class="danger" data-delete="${kind}" data-i="${i}">${esc(tx({ key: 'Delete' }))}</button>`)}</div></td></tr>`;
    // The versions of another device that a later save went over, while the cloud keeps them (account.js replaced).
    // The latest first, by the time that the other device saved it (else the time it was gone over).
    const savedAt = (r) => r.saved ?? Date.parse(r.at.replace(/T(\d\d)-(\d\d)-(\d\d)-/, 'T$1:$2:$3.'));
    const backItems = (f, i) => [...(c?.replaced?.(f.name) ?? [])].sort((x, y) => savedAt(y) - savedAt(x)).map((r) => {
      const d = new Date(savedAt(r)), locale = dateLocale();
      return `<button type="button" role="menuitem" data-back="${esc(r.at)}" data-i="${i}">${esc(tx({ key: 'Bring back the other device\'s version ({date}, {time})',
        vars: { date: d.toLocaleDateString(locale, { dateStyle: 'medium' }), time: d.toLocaleTimeString(locale, { timeStyle: 'short' }) } }))}</button>`;
    }).join('');
    // Download for the PC game: the item, with the Early access badge for a Club Legend; locked: its name dimmed and the
    // locked line, no button (it does nothing).
    const pcItem = (i) => {
      const a = pc.access();
      if (a.hidden) return '';                       // not released (early.js)
      const label = esc(tx({ key: 'Download for the PC game (without the Bosman Edition)' }));
      return a.state === 'locked' ? `<span class="pc-locked" role="none"><span class="dim">${label}</span>${a.locked}</span>`
        : `<button type="button" role="menuitem" data-pc="${i}">${label}${a.badge ?? ''}</button>`;
    };
    // Season review: dimmed (aria-disabled, still focusable: a press says why) for a save with no finished season.
    const reviewButton = (f, i) => (review.known(f) === false
      ? `<button class="dim" data-gate="season-review" aria-disabled="true" data-review="${i}" aria-label="${esc(tx({ key: 'Season review' }))}" title="${esc(tx({ key: 'No finished season yet: the first review comes at the end of the season' }))}">${reviewLabel()}</button>`
      : `<button data-gate="season-review" data-review="${i}" aria-label="${esc(tx({ key: 'Season review' }))}">${reviewLabel()}</button>`);
    function reviewLabel() { return twoLabels(esc(tx({ key: 'Season review' })), esc(tx({ key: 'Review' }))); }
    // A save the browser can no longer read: marked, with what to do, and Remove (nothing goes by itself).
    lost = unreadableSaves().filter((x) => !shown.saves.some((f) => f.name === x.name));   // a copy uploaded since: that one
    const lostRow = (f, i) => `<tr class="unreadable"><td>${esc(f.name)}</td><td class="num">${mb(f.size)}</td>${whenCell(f.mtime)}
      <td colspan="${c ? 2 : 1}"><span class="bad">${esc(tx({ key: 'This browser can no longer read {name}. Upload a copy of it, or remove it.', vars: { name: f.name } }))}</span>
      <button class="link danger" data-forget="${i}" title="${esc(tx({ key: 'Remove {name} from this browser', vars: { name: f.name } }))}">${esc(tx({ key: 'Remove' }))}</button></td></tr>`;
    list.innerHTML = shown.saves.length || lost.length
      ? `<table><tr><th>${esc(tx({ key: 'Save' }))}</th><th class="num">${esc(tx({ key: 'Size' }))}</th><th>${esc(tx({ key: 'Saved' }))}</th>${c ? `<th>${esc(tx({ key: 'Cloud' }))}</th>` : ''}<th></th></tr>${lost.map(lostRow).join('')}${shown.saves.map((f, i) => row(f, i, 'save')).join('')}</table>`
      : none() ? `<p class="small warn">${esc(tx(none()))}</p>` : `<p class="small">${esc(tx({ key: 'No saved games yet. Save in the game (Game Options, Save Game), or upload one.' }))}</p>`;
    // The older copies with what they take: the game keeps three of each save, 2 GB for one save of 690 MB.
    if (shown.backups.length) list.innerHTML += `<details><summary>${esc(tx({ key: 'Older copies ({n}, {size})', vars: { n: shown.backups.length, size: size(shown.backups.reduce((a, f) => a + f.size, 0)) } }))}</summary>
      <p class="small">${esc(tx({ key: 'Copies of earlier saves, kept while Save backups was on. The game makes no new ones unless you turn Save backups on in its Options.' }))}
      <button class="link" id="backups-remove">${esc(tx({ key: 'Remove all older copies' }))}</button></p><table>
      ${shown.backups.map((f, i) => row(f, i, 'backup')).join('')}</table></details>`;
    spaceState(FS).then((sp) => {
      const el = document.getElementById('saves-space');
      // A save of the cloud found no room, whatever number the browser names: not that number then (it once stood under the refusal, 31 December 2026).
      const space = spaceText(!sp.low && cloud()?.noRoom?.().length ? null : sp.estimate, sp.bytes, sp.count, t, tn);
      el.textContent = sp.count || sp.bytes ? (sp.low
        ? tx({ key: '{space}. That is little: a save may not fit. Download the saves you want to keep, then delete some here or remove the older copies.', vars: { space } })
        : space) : '';
      el.className = sp.low ? 'small warn' : 'small';
    });
    if (c && c !== watched) { watched = c; c.onChange(() => { if (dialog.open) render(); }); }
    review?.check(shown.saves, dimReview);
    infoRedrawn();
  }
  // The line above the list and the ⓘ beside the title.
  function drawRisk(c) {
    const autos = shown.saves.filter((f) => madeByAuto(FS, f)), notInCloud = c ? shown.saves.filter((f) => c.status(f.name, f) !== 'cloud').length : 0;
    const now = { cloud: Boolean(c), kept: storageKept === 'kept', older: shown.backups.length, autos: autos.length,
      autosHere: !c || autos.every((f) => c.status(f.name, f) === 'here'), notInCloud, ...browser() };
    const risk = savesRisk(now), line = document.getElementById('saves-risk');
    line.textContent = risk ? tx(risk) : '';
    line.hidden = !risk;
    document.getElementById('saves-info').innerHTML = infoTag('saves', tx({ key: 'About your saved games' }), savesInfo(now).map((l) => (l.key ? tx(l) : l)));
  }
  // A save the Season review has just read: only its button changes (a redraw of the list would close an open ⋯ menu
  // and drop the keyboard's focus). The save is looked for in the list as it is now (it may have been drawn again).
  function dimReview(f) {
    const i = shown.saves.findIndex((x) => x.path === f.path && +x.mtime === +f.mtime && x.size === f.size);
    const b = i < 0 ? null : list.querySelector(`button[data-review="${i}"]`);
    if (!b) return;
    const none = review.known(f) === false;
    b.classList.toggle('dim', none);
    if (none) {
      b.setAttribute('aria-disabled', 'true');
      b.title = tx({ key: 'No finished season yet: the first review comes at the end of the season' });
    } else { b.removeAttribute('aria-disabled'); b.removeAttribute('title'); }
  }

  document.getElementById('saves-open').onclick = () => { say(''); render(); openModal(dialog); };
  // The way back from a save's Season review: Saved games again, scrolled as it was, the focus on that save's button.
  function comeBack(name) {
    const boxes = [dialog, dialog.querySelector('.dlg-body'), list], tops = boxes.map((e) => e.scrollTop);
    return () => {
      document.getElementById('saves-open').click();
      boxes.forEach((e, i) => { e.scrollTop = tops[i]; });
      const b = list.querySelector(`button[data-review="${shown.saves.findIndex((f) => f.name === name)}"]`);
      b?.focus({ preventScroll: true });
      b?.scrollIntoView({ block: 'nearest' });
    };
  }
  document.getElementById('saves-close').onclick = () => dialog.close();
  document.getElementById('saves-upload').onclick = () => input.click();
  // One zip of everything (zipOfBlobs: the files of the vault go from disk, not through memory).
  // More than a zip holds: a part at each press (zipParts), the button says which is next.
  let nextPart = 0, partsNow = 1;
  const allButton = document.getElementById('saves-all');
  const allLabel = () => { allButton.textContent = tx(nextPart ? { key: 'Download part {part} of {parts}', vars: { part: nextPart + 1, parts: partsNow } } : { key: 'Download all' }); };
  allButton.onclick = async (e) => {
    const b = e.currentTarget;
    const everything = allFiles(FS), have = new Set(everything.map((f) => f.name));
    // The saves that the browser could no longer read at the start are not in the folder: named too, not passed over.
    const gone = unreadableSaves().map((x) => x.name).filter((n) => !have.has(n));
    // whole(): false when files that the browser keeps did not get into the folder at the start: Saved games lacks them too.
    const missing = whole() ? null : { key: 'The browser\'s storage did not answer: saves that are only there may be missing from the zip.' };
    if (!everything.length && !gone.length) { say([{ key: 'There is nothing to download yet.' }, missing], Boolean(missing)); return; }
    const parts = zipParts(everything), part = Math.min(nextPart, parts.length - 1), of = parts.length > 1 ? ` (${part + 1} of ${parts.length})` : '';
    let files = parts[part] ?? [];
    b.disabled = true;
    let done = 0, shown = -1;
    try {
      const { entries, lost } = await blobsOf(FS, files, log);
      lost.push(...gone);
      if (!entries.length) {
        throw Object.assign(new Error(`the browser's storage no longer has ${lost.join(', ')}`), { key: 'the browser\'s storage no longer has {names}', vars: { names: lost.join(', ') } });
      }
      files = entries;
      const total = files.reduce((a, f) => a + f.size, 0);
      const zip = await zipOfBlobs(entries, { onBytes: (n) => {
        done += n;
        const pct = Math.floor((done / total) * 100);
        if (pct !== shown) { shown = pct; say({ key: 'Packing {n} files ({size}): {pct}%', vars: { n: files.length, size: mb(total), pct } }); }
      } });
      const day = new Date().toISOString().slice(0, 10);
      saveLink(zip, `CM 01-02 saves ${day}${of}.zip`);
      nextPart = part + 1 < parts.length ? part + 1 : 0;
      partsNow = parts.length;
      const counts = { n: files.length, size: mb(total), part: part + 1, parts: parts.length };
      say([parts.length > 1
        ? { key: 'Downloaded {n} files ({size}) as part {part} of {parts}: the saves, the older copies (backups), the tactics and the data sets (Databases), as the save folder holds them.', vars: counts }
        : { key: 'Downloaded {n} files ({size}) as one zip: the saves, the older copies (backups), the tactics and the data sets (Databases), as the save folder holds them.', vars: counts },
      nextPart ? { key: 'A zip holds 4 GB: press Download part {part} of {parts} for the next one.', vars: { part: nextPart + 1, parts: parts.length } } : null,
      lost.length ? { key: 'Left out, because the browser\'s storage no longer has them: {names}.', vars: { names: lost.join(', ') } } : null, missing], lost.length > 0 || Boolean(missing));
      log(`page: downloaded all${of}: ${files.length} files, ${mb(total)}`);
    } catch (err) { say({ key: 'The zip was not made: {why}', vars: { why: errText(err) } }, true); }
    allLabel();
    b.disabled = false;
  };
  list.addEventListener('click', async (e) => {
    const gone = e.target.closest('button[data-forget]');
    if (gone) {
      const f = lost[Number(gone.dataset.forget)];
      if (!f) return;
      gone.disabled = true;
      // Read again first (review C46: a failure can pass): a save that reads now is not removed. Else the player says yes.
      const back = () => say(vaultRef === lostRef && vaultRef?.active ? { key: '{name} can be read again. It is back in the list.', vars: { name: f.name } }
        : { key: '{name} can be read again: reload the page to see it.', vars: { name: f.name } });
      try {
        if (await lostRef.retry(f.key)) { back(); sync(); }
        else if (confirm(tx({ key: 'Remove {name} for good? This browser cannot read it, and this cannot be undone.', vars: { name: f.name } }))) {
          if (await lostRef.forget(f.key)) { say({ key: '{name} is removed from this browser.', vars: { name: f.name } }); log(`page: removed the unreadable save ${f.name}`); }
          else back();
        }
      } catch (err) { say({ key: '{name} was not removed: {why}', vars: { name: f.name, why: errText(err) } }, true); }
      render();
      return;
    }
    if (e.target.closest('#backups-remove')) {
      const old = shown.backups, bytes = old.reduce((a, f) => a + f.size, 0);
      if (!confirm(tx({ key: 'Remove all {n} older copies ({size})? The saves themselves stay. This cannot be undone.', vars: { n: old.length, size: size(bytes) } }))) return;
      let gone = 0;
      for (const f of old) { try { FS.unlink(f.path); pageRemoved(f.path); gone++; } catch (err) { log(`page: ${f.path} was not removed: ${err.message}`); } }
      sync();
      say({ key: 'Removed {n} older copies: {size} free again.', vars: { n: gone, size: size(bytes) } });
      log(`page: removed ${gone} older copies (${size(bytes)})`);
      render();
      return;
    }
    const pl = e.target.closest('button[data-play]');
    if (pl && play) {
      const f = shown.saves[Number(pl.dataset.play)];
      if (f && await afterWrite(f.path) && play.play(f.name)) dialog.close();
      return;
    }
    const rv = e.target.closest('button[data-review]');
    if (rv && review) {
      const f = shown.saves[Number(rv.dataset.review)];
      if (rv.getAttribute('aria-disabled') === 'true') { say({ key: 'No finished season yet: the first review comes at the end of the season' }); return; }
      const go = comeBack(f.name);
      dialog.close();
      review.open(f.name, null, { to: 'saves', go });
      return;
    }
    if (pc && e.target.closest('.pc-locked [data-early-signin]')) { dialog.close(); pc.signIn(); return; }
    if (pc && e.target.closest('.pc-locked .early-join')) { pc.joining(); return; }        // its link opens the membership page
    const pcb = e.target.closest('button[data-pc]');
    if (pcb && pc) {
      const f = shown.saves[Number(pcb.dataset.pc)];
      if (!f || pc.access().state === 'locked') return;
      pcb.disabled = true;
      try {
        const out = await plainSave(await readBlob(FS, f.path)), name = plainName(f.name);
        saveLink(new Blob([out.blob], { type: 'application/octet-stream' }), name);
        say({ key: 'Downloaded {name} for the PC game without the Bosman Edition (CM 01/02 3.9.68). Put it in the game\'s saves folder.', vars: { name } });
        log(`page: downloaded ${f.name} for the PC game as ${name}: ${out.parts} merged parts split into ${out.files} files`);
      } catch (err) {
        say({ key: '{name} could not be made for the PC game: {why}', vars: { name: f.name, why: errText(err) } }, true);
        log(`page: ${f.name} for the PC game: ${err.message}`);
      }
      pcb.disabled = false;
      return;
    }
    const ed = e.target.closest('button[data-edit]');
    if (ed && edit) { dialog.close(); edit(shown.saves[Number(ed.dataset.edit)].name); return; }
    const r = e.target.closest('button[data-remove]');
    // The cloud sync waits for a reload (account.js paused: the site runs another release): a change in the cloud waits
    // too. The save here is left as it is, nothing half done (review C41); Reload is above (#saves-reload).
    const pausedSay = (name, del) => say(del ? { key: 'Reload the page to delete {name}: it is in the cloud, and cloud sync waits for a reload (Reload, above).', vars: { name } }
      : { key: 'Reload the page to remove {name} from the cloud: cloud sync waits for a reload (Reload, above).', vars: { name } }, true);
    if (r && cloud()) {
      const name = r.dataset.remove;
      if (cloud().paused) { pausedSay(name, false); return; }
      r.disabled = true;
      try { await cloud().remove(name); say([{ key: '{name} is no longer in the cloud. It stays in this browser.', vars: { name } }, cloud()?.replaced?.(name)?.length ? STILL_KEPT : null]); log(`page: ${name} removed from the cloud`); }
      catch (err) { if (err?.paused) pausedSay(name, false); else say({ key: '{name} was not removed: {why}', vars: { name, why: errText(err) } }, true); }
      render();
      return;
    }
    const bk = e.target.closest('button[data-back]');
    if (bk && cloud()) {
      const name = shown.saves[Number(bk.dataset.i)]?.name;
      if (!name) return;
      bk.disabled = true;
      say({ key: 'Bringing back the other device\'s version of {name}…', vars: { name } });
      try {
        const got = await cloud().bringBack(name, bk.dataset.back);
        if (got.name) say({ key: '{name} of the other device is back as {other}, beside the later save.', vars: { name, other: got.name } });
        else if (got.full) say({ key: 'The cloud holds {n} saves at most, so the other device\'s version of {name} was not brought back. It stays kept for now: remove a save from the cloud, then try again.', vars: { n: got.full, name } }, true);
        else say({ key: 'The other device\'s version of {name} is not kept any more: it was brought back already, or its 30 days are over.', vars: { name } });
      } catch (err) {
        log(`page: the other device's ${name} was not brought back: ${err.message}`);
        say(err?.paused ? { key: 'Reload the page to bring back the other device\'s version of {name}: cloud sync waits for a reload (Reload, above).', vars: { name } }
          : { key: 'The cloud was not reached, so the other device\'s version of {name} was not brought back. It stays kept: try again when you are online.', vars: { name } }, true);
      }
      render();
      return;
    }
    const d = e.target.closest('button[data-delete]');
    if (d) {
      const backup = d.dataset.delete === 'backup', row = (backup ? shown.backups : shown.saves)[Number(d.dataset.i)];
      if (going.has(row.path)) return;                           // its delete waits for the cloud
      const waits = Boolean(writtenNow(row.path));
      if (!await afterWrite(row.path)) return;
      const f = (waits && listSaves(FS).saves.find((x) => x.path === row.path)) || row;   // as it is written now
      // In the cloud: any version of it, also when the last one has not gone up (it would come back, review C456).
      const inCloud = !backup && Boolean(cloud()?.holds(f.name));
      // The versions of it from another device that the cloud keeps (30 days) go with it, also when the save itself is only here.
      const others = !backup && Boolean(cloud()?.replaced?.(f.name)?.length);
      if ((inCloud || others) && cloud().paused) { pausedSay(f.name, true); return; }
      // A save goes with its older copies: nothing else would ever use them.
      const copies = backup ? [] : copiesOf(FS, f.name), n = copies.length;
      const ask = backup ? { key: 'Delete this older copy of {name}? This cannot be undone; Download keeps a copy first.', vars: { name: f.name } }
        : inCloud && n ? { key: 'Delete {name} here and in the cloud, with its older copies ({n})? This cannot be undone; Download keeps a copy first.', vars: { name: f.name, n } }
          : inCloud ? { key: 'Delete {name} here and in the cloud? This cannot be undone; Download keeps a copy first.', vars: { name: f.name } }
            : n ? { key: 'Delete {name} with its older copies ({n})? This cannot be undone; Download keeps a copy first.', vars: { name: f.name, n } }
              : { key: 'Delete {name}? This cannot be undone; Download keeps a copy first.', vars: { name: f.name } };
      // The files of the game's Auto Save of this career: offered with it, never gone unasked.
      const autos = backup ? [] : shown.saves.filter((x) => x !== f && ownerOfAuto(x.name)?.toLowerCase() === f.name.toLowerCase() && madeByAuto(FS, x));
      const about = (x) => ({ x, inCloud: Boolean(cloud()?.holds(x.name)), others: Boolean(cloud()?.replaced?.(x.name)?.length) });
      // keepCareer(name): the Career diary reads the save's career whole first, and says what would still go (diarybook.js
      // keepWhole); null without a diary. false: closed meanwhile, so no question out of nowhere.
      const careerOf = async (x) => {
        const kept = keepCareer(x.name);
        if (!kept) return [];
        let career = [];
        d.disabled = true;
        const slow = setTimeout(() => say({ key: 'Reading the career of {name} into Careers first…', vars: { name: x.name } }), 300);
        try { const c = await kept; career = [careerGoes(c), careerWaits(c)].filter(Boolean); } catch (err) { log(`page: the career of ${x.name} before its delete: ${err.message}`); }
        clearTimeout(slow);
        d.disabled = false;
        if (said?.m?.key === 'Reading the career of {name} into Careers first…') say('');
        if (document.activeElement === document.body) d.focus();
        return dialog.open ? career : false;
      };
      // The save as it is at the click: one that the game writes under its name after it is a newer one, and stays (review C455).
      const nowOf = (x) => listSaves(FS).saves.find((s) => s.path === x.path);
      const seen = new Map(backup ? [] : [f, ...autos].map((x) => [x, nowOf(x)]));
      const still = (x) => {
        const was = seen.get(x), cur = was && nowOf(x);
        if (cur && (cur.size !== was.size || +cur.mtime !== +was.mtime)) throw Object.assign(new Error('it was saved again meanwhile'), { key: 'it was saved again meanwhile', newer: true });
      };
      const linesOf = (kept, career) => [kept ? { key: 'What is kept from another device goes too.' } : null, ...career].filter(Boolean).map(tx).join(' ');
      const career = backup ? [] : await careerOf(f);
      if (!career) return;
      const more = linesOf(others, career);
      let also = [];
      if (autos.length) {
        const offers = [];
        for (const x of autos) {
          const one = about(x), its = await careerOf(x);
          if (!its) return;
          const note = autoNote(x, f), lines = linesOf(one.others, its);
          offers.push({ ...one, text: tx(one.inCloud ? { key: 'Delete {name} too, here and in the cloud', vars: { name: x.name } } : { key: 'Delete {name} too', vars: { name: x.name } }),
            note: `${tx({ key: note.key, vars: { name: f.name, when: f.mtime.toLocaleString(dateLocale(), { dateStyle: 'medium', timeStyle: 'short' }) } })}${lines ? ` ${lines}` : ''}` });
        }
        also = await askDelete([tx(ask), more], offers);
        if (!also) return;
      } else if (!confirm(tx(ask) + (more ? `\n\n${more}` : ''))) return;
      const remove = async (x, copies) => {
        // On its way to the cloud (also begun behind the question): once it is there it goes from both. Deleted only here it
        // would come back with the next sync (review C451).
        const upNow = () => !backup && cloud()?.status(x.name, x) === 'up';
        if (upNow()) {
          say({ key: '{name} is on its way to the cloud: it is deleted as soon as it is there.', vars: { name: x.name } });
          while (upNow()) await new Promise((r) => setTimeout(r, 200));
        }
        await writtenNow(x.path);                               // an Auto Save file in Squad Hub: still() then keeps it
        still(x);
        const { inCloud, others } = backup ? {} : about(x);
        if (inCloud) await cloud().remove(x.name, { deleted: true });   // a deletion on purpose: the other browsers tidy its copies
        else if (others) await cloud().forgetReplaced(x.name);            // only here: another device's save under that name stays in the cloud (review C428)
        still(x);                                              // the cloud's answer took its time
        FS.unlink(x.path);
        pageRemoved(x.path);
        vaultRef?.dropped?.(x.path);                           // it goes, whatever the game is doing (vault.js)
        if (!backup) void cloud()?.deletedHere?.(x.name);      // the other devices are not told to open the game here for it
        for (const c of copies) { try { FS.unlink(c.path); pageRemoved(c.path); } catch (err) { log(`page: ${c.path} was not removed: ${err.message}`); } }
        log(`page: deleted the ${backup ? 'older copy' : 'save'} ${x.name}`);
      };
      let now = f;
      going.add(f.path);
      try {
        await remove(f, copies);
        for (const one of also) { now = one.x; await remove(one.x, copiesOf(FS, one.x.name)); }
        sync();
        say(backup ? { key: 'The older copy of {name} is deleted.', vars: { name: f.name } } : also.length ? { key: 'Deleted: {names}.', vars: { names: [f, ...also.map((o) => o.x)].map((x) => x.name).join(', ') } }
          : { key: '{name} is deleted.', vars: { name: f.name } });
      } catch (err) {
        if (now !== f) sync();                                 // the save itself went
        if (err?.paused) pausedSay(now.name, true);
        else say({ key: '{name} was not deleted: {why}', vars: { name: now.name, why: errText(err) } }, !err?.newer);
      } finally { going.delete(f.path); }
      render();
      return;
    }
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const f = (b.dataset.kind === 'backup' ? shown.backups : shown.saves)[Number(b.dataset.i)];
    try { await download(FS, f); say({ key: 'Downloaded {name}.', vars: { name: f.name } }); log(`page: downloaded the save ${f.name}`); }
    catch (err) { say({ key: '{name} could not be read: {why}', vars: { name: f.name, why: errText(err) } }, true); }
  });
  let storing = null;                                      // the file that is being stored now, as a text
  // Each file by what it is (upload.js): its saves, its tactics, or why neither, with what to do.
  // app: opened with the installed app: the same file again adds nothing (a double click means "open this one", review C349).
  const takeNow = async (files, { app = false } = {}) => {
    const done = [], there = [], tacticsDone = [], trainingDone = [], searchesDone = [], notes = [], refused = [], refusedFiles = [];
    for (const file of files) {
      storing = { key: 'Storing {name} ({size})…', vars: { name: file.name, size: mb(file.size) } };
      let sorted;
      try { sorted = await sortUpload(file); } catch (err) { sorted = { saves: [], tactics: [], notes: [], noteKeys: [], why: err.message, whyKey: err.key, whyVars: err.vars }; }
      notes.push(...sorted.notes.map((n, i) => sorted.noteKeys?.[i] ?? { key: n }));
      if (sorted.why) {
        refused.push({ key: '{file}: {why}', vars: { file: file.name, why: { key: sorted.whyKey ?? sorted.why, vars: sorted.whyVars } } });
        refusedFiles.push(file);
        continue;
      }
      for (const one of sorted.saves) {
        const here = app && one.blob ? await sameSaveHere(FS, one.name, await one.blob()).catch(() => null) : null;
        if (here) { there.push(here); log(`page: ${one.name}, opened with the app, is here already as ${here}`); continue; }
        const label = one.name === file.name ? file.name : { key: '{name} (in {zip})', vars: { name: one.name, zip: file.name } };
        storing = { key: 'Storing {name} ({size})…', vars: { name: label, size: mb(one.size) } };
        if (one.size > 50 << 20) say(storing);
        let why, name;
        try { ({ name, why } = await uploadSave(FS, one, { log })); } catch (err) {
          if (err?.name === 'QuotaExceededError') await noteRoom();
          why = { key: 'it was not stored: {why}', vars: { why: errText(err) } };
          log(`page: the upload of ${one.name} (${mb(one.size)}) was not stored: ${errorDetail(err)}${room && err?.name === 'QuotaExceededError' ? ` (the browser's room: ${mb(room.left)} left of ${mb(room.quota)})` : ''}`);
        }
        if (why) { refused.push({ key: '{file}: {why}', vars: { file: label, why } }); refusedFiles.push(file); continue; }
        done.push(name);
        log(`page: uploaded the save ${name} (${mb(one.size)})${one.name === file.name ? '' : ' from a zip'}`);
      }
      for (const tc of sorted.tactics) {
        try { FS.mkdirTree(TACTICS_DIR); } catch { /* there */ }
        const name = tacticName(tc.name, new Set(listTactics(FS).map((f) => f.name.toLowerCase())));
        FS.writeFile(`${TACTICS_DIR}/${name}`, tc.bytes);
        tacticsDone.push(name.slice(0, -4));
        log('zip import: 1 tactic restored');
      }
      // A zip's training schedules and searches (Download all's training/ and search/): to Training and Searches, for a
      // player who has those tabs (userFiles(), features.js 'user-files'). For anyone else they are left out, with a
      // note that says why (review C198: a zip of only these was refused before, and must not now go unanswered).
      const restored = {};
      const extra = { training: sorted.training ?? [], searches: sorted.searches ?? [] };
      if (!userFiles() && (extra.training.length || extra.searches.length)) {
        notes.push(userFiles.hidden?.() ? { key: '{file} holds training schedules or searches, which cannot be uploaded here.', vars: { file: file.name } }
          : { key: '{file} holds training schedules or searches: their tabs in Saved games are for Club Legends for now.', vars: { file: file.name } });
      }
      for (const [tab, list, out] of [['training', extra.training, trainingDone], ['searches', extra.searches, searchesDone]]) {
        const kind = KINDS.find((k) => k.tab === tab);
        for (const one of userFiles() ? list : []) {
          try { FS.mkdirTree(kind.dir); } catch { /* there */ }
          const name = userFileName(one.name, kind.ext, new Set(listUserFiles(FS, kind).map((f) => f.name.toLowerCase())));
          FS.writeFile(`${kind.dir}/${name}`, one.bytes);
          out.push(name.slice(0, -kind.ext.length));
          restored[tab] = (restored[tab] ?? 0) + 1;
        }
      }
      const parts = KINDS.filter((k) => restored[k.tab]).map((k) => `${restored[k.tab]} ${k.noun[restored[k.tab] === 1 ? 0 : 1]}`);
      if (parts.length) log(`zip import: ${parts.join(', ')} restored`);
    }
    if (done.length || tacticsDone.length || trainingDone.length || searchesDone.length) sync();
    render();
    if (tacticsDone.length) document.dispatchEvent(new CustomEvent('cm-tactics-changed'));   // tactics.js: the list, the cloud
    if (trainingDone.length || searchesDone.length) document.dispatchEvent(new CustomEvent('cm-user-files-changed'));   // userfiles.js: the lists
    say([...there.map((name) => ({ key: '{name} is in Saved games already, so nothing was added.', vars: { name } })), done.length ? (play?.can() ? { key: 'Uploaded {names}. Press Play to open it in the game.', vars: { names: done.join(', ') } }
      : { key: 'Uploaded {names}. Open Restore Saved Game in the game to play it.', vars: { names: done.join(', ') } }) : null,
    tacticsDone.length ? { key: '{names} is a tactic: it is under Tactics now (on the tactics screen: Tactics, Load).',
      other: '{names} are tactics: they are under Tactics now (on the tactics screen: Tactics, Load).', n: tacticsDone.length, vars: { names: tacticsDone.join(', ') } } : null,
    trainingDone.length ? { key: '{names} is a training schedule: it is under Training now.',
      other: '{names} are training schedules: they are under Training now.', n: trainingDone.length, vars: { names: trainingDone.join(', ') } } : null,
    searchesDone.length ? { key: '{names} is a search: it is under Searches now.',
      other: '{names} are searches: they are under Searches now.', n: searchesDone.length, vars: { names: searchesDone.join(', ') } } : null,
    ...notes, ...refused],
    refused.length > 0 && there.length === 0 && done.length === 0 && tacticsDone.length === 0 && trainingDone.length === 0 && searchesDone.length === 0, refusedFiles);
  };
  // One after the other (Upload pressed twice, a save opened with the app meanwhile): a name is free until its save is stored,
  // so two at once took the same one, and one save replaced the other. The later one says which it waits for (storing).
  let taking = Promise.resolve();
  const takeFiles = (files, opts) => {
    if (storing) say(storing);
    return (taking = taking.catch(() => {}).then(() => takeNow(files, opts)).finally(() => { storing = null; }));
  };
  input.onchange = async () => { await takeFiles([...input.files]); input.value = ''; };
  // Another language: what is shown again in it.
  onLanguage(() => {
    allLabel();
    if (said) say(said.m, said.bad, said.files);
    if (dialog.open) render();
  });
  document.getElementById('saves-open').hidden = false;
  // take(files): files that came another way than Upload (loader.js, a save opened with the installed app); what it said.
  return { redraw: () => { if (dialog.open) render(); }, take: async (files) => { await takeFiles(files, { app: true }); return note.textContent; } };
}
