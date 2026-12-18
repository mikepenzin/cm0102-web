// The other files a player's game writes, each in its own tab of Saved games beside Saves and Tactics (the owner, 18
// December 2026: "Similar to saves. Same for other save files like Training." and "Tab for each type"). features.js
// 'user-files', Club Legends first. Research: docs/specs/2026-12-18-tactic-import.md, section 4.
//
// Each human manager has four folders under the user folder (HUMAN_MANAGER::reset_human_record 0x5fb810, at
// 0x5fb8d3..0x5fb909): tactics (tactics.js), search, training and print. The game's file dialog (open_file_dialog
// 0x58f500) lists <folder>\*<extension> (file_dialog_build 0x58f7c0, 0x58faf1..0x58fb1b):
// - Training schedules, training\*.tsh (Load Training Schedule 0x8b856b, Save at 0x8b87c0 and 0x8b8c40). The game takes
//   a file whose 0x6A-byte header starts with the dword 0x200CB and the byte 1 (training_schedule_read_file_header
//   0x8b5820: 0x8b5907, 0x8b591f; TRAINING_SCHEDULE::load_from_file 0x8b5220 the same, 0x8b5281 and 0x8b529f), then
//   reads 5 + 12 + 1 + 2 + 17 bytes (save_to_file 0x8b53d0 writes 143 bytes in all): names and intensities, no people.
// - Searches and short lists, search\*.pls (Save Scout / Staff Search 0x813052 and search_screens 0x80eb00). The game
//   takes a file whose 0x16B-byte header starts with the dword 0x24A9E and the byte 1, byte 5 its kind (1 short list
//   at 0x7bd01f, 2 quick search at 0x7bd0df, 3 staff search at 0x7bd19f, 4 the search screens' player searches at
//   0x7bd25f, as PLAYER_SEARCH::PLAYER_SEARCH writes it at 0x7ae432; review C197) (player_search_read_file_header
//   0x7bcee0: 0x7bcfcb, 0x7bcfde, 0x7bcff0). At
//   +0x134 the file keeps the password of the manager who saved it (empty without one): the Load list compares it with
//   the manager's (HUMAN_MANAGER::get_password 0x5fde40, at 0x7bd04d..0x7bd083), so the game asks for it itself. A search
//   holds its results, people of the game it was made in; PLAYER_SEARCH::load_from_file 0x7b2bf0 drops the invalid ones
//   (purge_invalid_results 0x7b1520, at 0x7b361b).
// - Printouts and the Hall of Fame, print\*.txt (Save Printout 0x4676bc and 0x496937, Save Hall Of Fame 0x826992). The
//   game only writes them: Download and Delete.
//
// The folders are in the browser's storage with the rest of the user folder (loader.js mounts /user); Download all
// takes them (saves.js allFiles), and a zip's training/ and search/ come back through Upload a save (upload.js; print/
// does not: the game never reads a printout). No cloud sync:
// a later decision (the owner, 18 December 2026).
//
// No i18n.js here (upload.js imports this module, and the server imports upload.js): the panel gets the page's t.
import { zipBlobEntries, zipBlobEntry } from './zip.js';

export const USER_FILES_KEY = 'user-files';
const TRAINING_MAGIC = 0x200cb, TRAINING_SIZE = 0x6a + 5 + 12 + 1 + 2 + 17, SEARCH_MAGIC = 0x24a9e, SEARCH_HEADER = 0x16b;
const PASSWORD_AT = 0x134, PASSWORD_ROOM = SEARCH_HEADER - PASSWORD_AT;
const LARGEST = { training: 4096, searches: 4 << 20 };

const refusal = ({ key }) => ({ why: key, key });

// A training schedule to store: { bytes }, or { why, key }.
export function readyTraining(bytes) {
  if (bytes.length < TRAINING_SIZE) return refusal({ key: 'it is too short to be a training schedule of CM 01/02' });
  if (bytes.length > LARGEST.training) return refusal({ key: 'it is too large to be a training schedule of CM 01/02' });
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== TRAINING_MAGIC || bytes[4] !== 1) return refusal({ key: 'it is not a training schedule of CM 01/02' });
  return { bytes };
}

// A search or short list to store: { bytes, kind, password } (password: true when a manager's password locks it), or
// { why, key }.
export function readySearch(bytes) {
  if (bytes.length < SEARCH_HEADER) return refusal({ key: 'it is too short to be a search of CM 01/02' });
  if (bytes.length > LARGEST.searches) return refusal({ key: 'it is too large to be a search of CM 01/02' });
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dv.getUint32(0, true) !== SEARCH_MAGIC || bytes[4] !== 1 || bytes[5] < 1 || bytes[5] > 4) return refusal({ key: 'it is not a search of CM 01/02' });
  let password = false;
  for (let i = 0; i < PASSWORD_ROOM && bytes[PASSWORD_AT + i]; i++) password = true;
  return { bytes, kind: bytes[5], password };
}

export const KINDS = [
  { tab: 'training', noun: ['training schedule', 'training schedules'], dir: '/user/training', ext: '.tsh', ready: readyTraining, upload: { key: 'Upload a training schedule…' },
    empty: { key: 'No training schedules yet. On the training screen use Save Training Schedule, or upload one.' },
    uploaded: { key: 'Uploaded {names}. On the training screen use Load Training Schedule.' },
    intro: { key: 'The training schedules you saved on the training screen. Download one to keep it or to use it in the PC game; upload one, from the PC game or from a friend, then use Load Training Schedule on the training screen.' } },
  { tab: 'searches', noun: ['search', 'searches'], dir: '/user/search', ext: '.pls', ready: readySearch, upload: { key: 'Upload a search…' },
    empty: { key: 'No searches yet. Save a search or a short list in the game (Save Short List), or upload one.' },
    uploaded: { key: 'Uploaded {names}. Load it in the game: Load Short List, or on the search screen.' },
    intro: { key: 'The player and staff searches and short lists you saved in the game. Download one to keep it; upload one, then load it in the game. A search made in another game can list other people.' } },
  { tab: 'printouts', noun: ['printout', 'printouts'], dir: '/user/print', ext: '.txt', ready: null, upload: null,
    empty: { key: 'No printouts yet. In the game use Print, then Save Printout.' },
    intro: { key: 'The printouts you saved in the game (Save Printout, the Hall of Fame). Download one to read or keep it.' } },
];

// A log line about files of a kind: the action and the kind, never a file name (an automatic report can carry the log, and
// redact.js knows no name of these files): "userfiles: uploaded 1 training schedule". The player's own screen names the file.
export const fileLine = (action, kind, n = 1) => `userfiles: ${action} ${n} ${kind.noun[n === 1 ? 0 : 1]}`;

// The name a file gets in its folder: its own name with the kind's extension (a browser's ".txt" after it dropped).
export function userFileName(fileName, ext, taken) {
  let base = String(fileName).split(/[\\/]/).pop().replace(/[\u0000-\u001f:*?"<>|]/g, '_').trim();
  if (ext !== '.txt') base = base.replace(/\.txt$/i, '');
  if (base.toLowerCase().endsWith(ext)) base = base.slice(0, -ext.length);
  if (!base.trim()) base = 'file';
  let name = `${base}${ext}`;
  for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${base} (${i})${ext}`;
  return name;
}

// The files of a kind's folder, by name.
export function listUserFiles(FS, kind) {
  let names;
  try { names = FS.readdir(kind.dir); } catch { return []; }
  const out = [];
  for (const name of names) {
    if (!name.toLowerCase().endsWith(kind.ext)) continue;
    try {
      const st = FS.stat(`${kind.dir}/${name}`);
      if (FS.isFile(st.mode)) out.push({ name, path: `${kind.dir}/${name}`, size: st.size, mtime: new Date(st.mtime) });
    } catch { /* gone meanwhile */ }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true }));
}

const isZip = (b) => b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 3 || b[2] === 5);

// The files of one upload for a kind, judged by what each holds: [{ name, bytes, password? }] to store, or
// [{ name, why, key, vars? }] refused. A zip gives every file of the kind in it; its other files are left out quietly.
export async function userFilesOfUpload(file, kind) {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (isZip(head)) {
    let entries;
    try { entries = await zipBlobEntries(file); } catch (e) { return [{ name: file.name, why: e.message, key: e.key ?? e.message, vars: e.vars }]; }
    const out = [];
    for (const e of entries) {
      if (e.name.endsWith('/') || e.size > LARGEST[kind.tab]) continue;
      const r = kind.ready(new Uint8Array(await (await zipBlobEntry(file, e)).arrayBuffer()));
      if (!r.why) out.push({ ...r, name: e.name.split('/').pop() });
    }
    return out.length ? out : [{ name: file.name, ...refusal(kind.tab === 'training' ? { key: 'it holds no training schedule of CM 01/02' } : { key: 'it holds no search of CM 01/02' }) }];
  }
  if (file.size > LARGEST[kind.tab]) return [{ name: file.name, ...kind.ready(new Uint8Array(LARGEST[kind.tab] + 1)) }];
  const r = kind.ready(new Uint8Array(await file.arrayBuffer()));
  return [{ ...r, name: file.name }];
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const kb = (n) => `${Math.max(1, Math.round(n / 1024))} KB`;
const stem = (f, kind) => f.name.slice(0, -kind.ext.length);

const saveLink = (blob, name) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
};

// Wires the tabs Training, Searches and Printouts of Saved games (index.html, #uf-<tab>). access(): featureAccess of
// 'user-files' ({ state, badge, locked }); locked: the locked line in place of the tab's content, which does nothing.
// whenCell: the Saved column of the Saves list (saves.js). sync(): writes the user folder to the browser's storage.
// signIn(): the locked line's Sign in (Saved games closed first); joining(): its Become a Club Legend (the link opens
// the membership page itself).
export function mountUserFiles({ FS, sync, log, access, t, onLanguage, whenCell, signIn, joining }) {
  const panels = KINDS.map((kind) => {
    const sec = document.getElementById(`uf-${kind.tab}`);
    const $ = (part) => sec.querySelector(`.uf-${part}`);
    const say = (text, bad = false) => { $('note').textContent = text; $('note').className = `uf-note small${bad ? ' bad' : ''}`; };
    let shown = [];
    function render() {
      const a = access();
      $('lock').innerHTML = a.locked;
      $('lock').hidden = a.state !== 'locked';
      $('body').hidden = a.state === 'locked';
      $('intro').innerHTML = `${esc(t(kind.intro.key))}${a.badge}`;
      if (a.state === 'locked') { shown = []; $('list').innerHTML = ''; return; }
      shown = listUserFiles(FS, kind);
      $('list').innerHTML = shown.length
        ? `<table><tr><th>${esc(t('Name'))}</th><th class="num">${esc(t('Size'))}</th><th>${esc(t('Saved'))}</th><th></th></tr>${shown.map((f, i) => `<tr>
          <td data-raw>${esc(stem(f, kind))}</td><td class="num">${kb(f.size)}</td>${whenCell(f.mtime)}
          <td class="acts"><div class="btns"><button data-uf="${i}">${esc(t('Download'))}</button><button class="link danger" data-uf-delete="${i}">${esc(t('Delete'))}</button></div></td></tr>`).join('')}</table>`
        : `<p class="small">${esc(t(kind.empty.key))}</p>`;
      if (kind.upload) $('upload').textContent = t(kind.upload.key);
    }
    $('list').addEventListener('click', (e) => {
      if (access().state === 'locked') return;
      const del = e.target.closest('button[data-uf-delete]');
      if (del) {
        const f = shown[Number(del.dataset.ufDelete)];
        if (!confirm(t('Delete {name}? This cannot be undone; Download keeps a copy first.', { name: stem(f, kind) }))) return;
        try { FS.unlink(f.path); sync(); say(t('{name} is deleted.', { name: stem(f, kind) })); log(fileLine('deleted', kind)); }
        catch (err) { say(t('{name} was not deleted: {why}', { name: f.name, why: t(err.key ?? err.message, err.vars) }), true); }
        render();
        return;
      }
      const b = e.target.closest('button[data-uf]');
      if (!b) return;
      const f = shown[Number(b.dataset.uf)];
      try {
        saveLink(new Blob([FS.readFile(f.path)], { type: kind.ext === '.txt' ? 'text/plain' : 'application/octet-stream' }), f.name);
        say(t('Downloaded {name}.', { name: f.name }));
        log(fileLine('downloaded', kind));
      } catch (err) { say(t('{name} could not be read: {why}', { name: f.name, why: t(err.key ?? err.message, err.vars) }), true); }
    });
    if (kind.upload) {
      const input = $('file');
      $('upload').onclick = () => { if (access().state !== 'locked') input.click(); };
      input.onchange = async () => {
        const done = [], notes = [], refused = [];
        if (access().state === 'locked') { input.value = ''; return; }
        try { FS.mkdirTree(kind.dir); } catch { /* there already */ }
        for (const file of input.files) {
          for (const r of await userFilesOfUpload(file, kind)) {
            if (r.why) { refused.push(t('{file}: {why}', { file: file.name, why: t(r.key ?? r.why, r.vars) })); continue; }
            const name = userFileName(r.name, kind.ext, new Set(listUserFiles(FS, kind).map((f) => f.name.toLowerCase())));
            FS.writeFile(`${kind.dir}/${name}`, r.bytes);
            done.push(name.slice(0, -kind.ext.length));
            if (r.password) notes.push(t('{name} is locked with a manager\'s password: the game asks for it when you load it.', { name: name.slice(0, -kind.ext.length) }));
            log(`${fileLine('uploaded', kind)}${r.password ? ' (with a password)' : ''}`);
          }
        }
        input.value = '';
        if (done.length) sync();
        render();
        say([done.length ? t(kind.uploaded.key, { names: done.join(', ') }) : '', ...notes, ...refused].filter(Boolean).join('\n'),
          refused.length > 0 && done.length === 0);
      };
    }
    sec.addEventListener('click', (e) => {               // the locked line's Sign in and Become a Club Legend
      if (e.target.closest('[data-early-signin]')) signIn();
      else if (e.target.closest('.early-join')) joining();
    });
    sec.hidden = false;
    return { kind, render, say };
  });
  const renderAll = () => panels.forEach((p) => p.render());
  document.getElementById('saves-open').addEventListener('click', () => { panels.forEach((p) => p.say('')); renderAll(); });
  document.addEventListener('cm-user-files-changed', renderAll);      // a zip's training/ through Upload a save
  onLanguage(renderAll);
  renderAll();
  return { render: renderAll };
}
