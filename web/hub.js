// What is open in Squad Hub, apart from how it is drawn (web/README.md, "Squad Hub's state"): the saved game or the data
// set, its changes not saved yet, the line under the head, the save's human managers with their Short Lists and scouts, and
// the writing; and the data sets of the user folder, which its home lists. editor.js has the window around it, and the tabs are
// Angular screens (page.hub, web/app/src/hub/). Neither owns it, and nothing here knows an element of the page.
//
// One file at a time. A read that ends after another file was opened, or after Squad Hub was closed, is dropped: its
// contents never stand under another file's name.
//
// on(fn) tells what changed: 'file' (another one is opened or none, or its reading ended), 'changes' (their number, or a
// value written), 'managers' (the one chosen, his name, his Short List, his scouts' requests), 'players' (one was written: the Scout has
// him anew), 'player' (whose form shows), 'clubs' (a data set's
// clubs have other names) and 'said' (the line). It gives back the call that ends it.
import { SaveGame, clubNationName, nonPlayers } from './savedit.js';
import { DATA_SET_FILES, DataSet, dateShift } from './dataset.js';
import { noteSeason } from './datasets.js';
import { keyClubNames } from './keyclubs.js';
import { copyFile, listSaves, readSave, readBytes, storeSave, whileWritten, writtenNow } from './saves.js';
import { scoutIndex, scoutUpdate } from './scout.js';
import { scoutManager } from './shortlist.js';
import { setPlayers } from './bigset.js';
import { t, tn } from './i18n.js';

const MB = (n) => `${(n / 1048576).toFixed(0)} MB`;
// An error in the page's language: the modules the server imports too give their English as key and vars.
export const reason = (e) => t(e.key ?? String(e.message), e.vars);
export const fold = (x) => x.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();   // as savedit.js's search
// A player's name from the data as it is; the data's own stand-in for none in the page's language.
export const playerName = (x) => (x.name === '(no name)' ? t('(no name)') : x.name);
const later = () => new Promise((r) => setTimeout(r, 30));          // a message shows before long work

// A press leaves the box typed in before it is a click: the value counts then, the message changes, Undo changes comes. What
// moves the page under the finger waits until the press has ended, or the click finds another place, and the tick or button that
// was pressed does nothing. (Tested by test/typed-check.mjs.)
let pressed = false;
const held = new Set();
if (typeof document !== 'undefined') {
  const end = () => { pressed = false; const all = [...held]; held.clear(); for (const f of all) f(); };
  document.addEventListener('mousedown', () => { pressed = true; }, true);
  addEventListener('click', end);                            // after the button's own work
  for (const e of ['mouseup', 'dragend']) document.addEventListener(e, () => setTimeout(end), true);     // no click came of it
  addEventListener('blur', end);
}
export function afterPress(f) { if (pressed) held.add(f); else f(); }

// A name for a data set folder: what dbfolders_path takes (no path part), and no month and year, which would make
// the game list it as a season.
export function dataSetNameProblem(name, taken) {
  const n = String(name ?? '').trim();
  if (!n) return t('Give the data set a name.');
  if (n.length > 60) return t('The name is too long: 60 letters at most.');
  if (/[\\/:*?"<>|]/.test(n) || n.startsWith('.')) return t('The name cannot have \\ / : * ? " < > | or start with a dot.');
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december|spring|autumn)\b.*\b\d{4}\b/i.test(n))
    return t('Leave the month and year out of the name: the game would take it for a season.');
  if (taken.has(n.toLowerCase())) return t('A data set of that name exists.');
  return null;
}

// FS, dir, sync, log, gameData: the user folder and the game's own data. onActivity(state): what Squad Hub is at, for the
// page's log of a visit. onSetChange(name, 'made' | 'saved' | 'deleted'). What the window does for a tab (editor.js): onOpen('save'
// or 'set', name), onShowPlayer(row, how), onClosePlayer(); openDatabases() goes to the tab Databases of Saved games, or is null;
// addLeagues() opens Add leagues (web/app/src/leagues).
export function createHub({ FS, dir, sync, log, gameData = '/game/Data', onActivity = () => {}, isRunning = () => false, onSetChange = () => {},
  onOpen = async () => {}, onShowPlayer = () => {}, onClosePlayer = () => {}, openDatabases = null, addLeagues = () => {}, storage = (() => { try { return localStorage; } catch { return null; } })() }) {
  const SETS = `${dir}/Databases`;
  const told = new Set();
  const tell = (what) => { for (const fn of [...told]) fn(what); };

  let kind = null, name = null, model = null, opening = 0;       // opening: of the file that counts
  let open = null, written = 0;                                  // file()'s answer, one object for each opening; how often it was saved
  let edited = new Set(), backedUp = false, count = 0;
  let clubs = null, nations = null;                              // a data set's, for its players' form
  let lists, manager = null, reading = null;                     // lists: undefined until read, null when the save has none
  let index = null, indexing = null, more = null;
  let form = null;                                               // the player's form that shows (web/app/src/hub/player-types.ts, PlayerForm)

  function begin(kind_, name_) {
    kind = kind_; name = name_; model = null; opening++;
    open = null; written = 0;
    edited = new Set(); since = null; backedUp = false; count = 0;
    clubs = nations = null;
    lists = kind === 'save' ? undefined : null; manager = null; reading = null;
    index = null; indexing = null; more = null; form = null;
    tell('file');
    return opening;
  }

  // ---- The line under the head. text: the message, or a function that gives it (said again in a new language). ----
  let said = null;
  function say(text, bad = false) { said = { text, bad }; tell('said'); }

  // ---- Changes: written into the model at once, and counted here by a key until the file is saved. ----
  // since: the keys touched while a save is being written, whose file does not have them: not saved yet when it is there.
  let since = null, writing = null;                              // writing: the model whose file is being written
  // With no file open there is nothing to change: a tab's late work after Close.
  function change(key) { if (!model) return; edited.add(key); since?.add(key); tell('changes'); }
  function unchange(key) { edited.delete(key); since?.add(key); tell('changes'); }
  // Asked before a value is changed; the answer is called once the value is back as it was. No change is left then, or one to
  // save: when there was one before, or the file was written meanwhile and has the other value. true: something to save.
  function undoOf(key) {
    const before = edited.has(key), at = written, m = model;
    return () => {
      if (model !== m) return false;
      const left = before || at !== written || since !== null;
      if (left) change(key); else unchange(key);
      return left;
    };
  }
  // A change that is taken back by doing it again (a star): back as it was, none.
  function flip(key) {
    for (const keys of [edited, since]) if (keys && !keys.delete(key)) keys.add(key);
    tell('changes');
  }

  // ---- Opening. true: open; false: it cannot be edited (the line says why); null: another file came in between. ----
  async function openSave(file) {
    const mine = begin('save', file), path = `${dir}/${file}`;
    // Closed while it was written: opened before that is done it would be the version without the last changes (its next
    // Save then took them out of the file).
    if (writtenNow(path)) {
      say(() => t('Writing the game file…'));
      await writtenNow(path);
      if (mine !== opening) return null;
    }
    say(isRunning() ? () => t('Loaded in the game now? Save here, then load it again in the game: saving in the game first would undo these changes.') : '');
    await later();
    try {
      // From a Blob: the header and the tables the editor uses are read, not the whole save (690 MB for some players).
      const read = await SaveGame.open(await readSave(FS, path));
      if (mine !== opening) return null;
      model = read;
      count = model.players().length;
      log(`page: ${file} opened in the editor: ${count} players`);
      onActivity({ phase: 'editor open', players: count });
    } catch (e) {
      if (mine !== opening) return null;
      model = null;
      say(() => t('This file cannot be edited: {why}', { why: reason(e) }), true);
    }
    tell('file');
    return model !== null;
  }

  // The game's own data (the 3.9.68 files at gameData), read once: what the shift of a data set is measured against.
  let baseData = null;
  async function ownData() {
    if (baseData) return baseData;
    const have = new Map(FS.readdir(gameData).map((f) => [f.toLowerCase(), f]));
    if (!DATA_SET_FILES.every((f) => have.has(f))) return null;
    const files = {};
    for (const f of DATA_SET_FILES) files[f] = await readBytes(FS, `${gameData}/${have.get(f)}`);
    baseData = new DataSet(files);
    return baseData;
  }

  // The players of a data set by its index.dat (bigset.js), before anything else of it is read; 0 if unknown.
  async function playersOf(set) {
    try {
      const f = FS.readdir(`${SETS}/${set}`).find((x) => x.toLowerCase() === 'index.dat');
      return f ? setPlayers(await readBytes(FS, `${SETS}/${set}/${f}`)) : 0;
    } catch { return 0; }
  }

  async function openSet(set) {
    const mine = begin('set', set);
    say('');
    await later();
    try {
      const have = new Map(FS.readdir(`${SETS}/${set}`).map((f) => [f.toLowerCase(), f])), files = {};
      for (const f of DATA_SET_FILES) files[have.get(f)] = await readBytes(FS, `${SETS}/${set}/${have.get(f)}`);
      const read = new DataSet(files);
      // The dates as the game uses them: an Update Team database keeps them years early (dataset.js, dateShift).
      try {
        const base = await ownData();
        if (base) read.shift = dateShift(read, base);
      } catch (e) { log(`page: the dates of ${set} were not measured: ${e.message}`); }
      if (mine !== opening) return null;
      model = read;
      clubs = model.clubs();
      nations = model.nations();
      count = model.players().length;
      onActivity({ phase: 'editor open', players: count });
      const season = `${model.season}/${String(model.season + 1).slice(2)}`, shift = model.shift;
      log(`page: data set ${set} opened in the editor: ${count} players${shift ? `, its dates ${shift} years early (the data of ${season})` : ''}`);
      if (shift) {
        say(() => tn(shift, {
          one: 'Dates are shown as the game uses them for {season}. This data keeps them {n} years earlier, as Update Team databases do; the editor turns them back when it saves.',
          other: 'Dates are shown as the game uses them for {season}. This data keeps them {n} years earlier, as Update Team databases do; the editor turns them back when it saves.',
        }, { season }));
      }
    } catch (e) {
      if (mine !== opening) return null;
      model = null;
      say(() => t('This data set cannot be edited: {why}', { why: reason(e) }), true);
    }
    tell('file');
    return model !== null;
  }

  // ---- The data sets of the user folder: a folder with every file of one, by name ----

  function sets() {
    let names = [];
    try { names = FS.readdir(SETS).filter((n) => n !== '.' && n !== '..'); } catch { return []; }
    return names.filter((n) => {
      try { const have = new Set(FS.readdir(`${SETS}/${n}`).map((f) => f.toLowerCase())); return DATA_SET_FILES.every((f) => have.has(f)); }
      catch { return false; }
    }).sort((a, b) => a.localeCompare(b));
  }

  // A new one, a copy of the game's own data, and it opens.
  async function makeSet(typed) {
    const set = typed.trim(), taken = new Set(sets().map((x) => x.toLowerCase()));
    if (dataSetNameProblem(set, taken)) { say(() => dataSetNameProblem(set, taken), true); return; }
    say(() => t('Copying the game\'s database…'));
    const was = opening;
    await later();
    try {
      const have = new Map(FS.readdir(gameData).map((f) => [f.toLowerCase(), f]));
      for (const f of DATA_SET_FILES) if (!have.has(f)) throw Object.assign(new Error(`the game's data has no ${f}`), { key: 'the game\'s data has no {file}', vars: { file: f } });
      try { FS.mkdir(SETS); } catch { /* there already */ }
      FS.mkdir(`${SETS}/${set}`);
      for (const f of DATA_SET_FILES) FS.writeFile(`${SETS}/${set}/${have.get(f)}`, await readBytes(FS, `${gameData}/${have.get(f)}`));
      noteSeason(FS, dir, set, 2001);                              // the game's own data is the 2001/02 data
      sync();
      log(`page: data set ${set} made from the game's data`);
      onSetChange(set, 'made');
      // The player opened another file meanwhile: it stays, with what they changed in it.
      if (opening !== was) { say(() => t('{name} is ready: open it from the start of Squad Hub.', { name: set })); return; }
      await onOpen('set', set);
      say(() => t('{name} is ready. Change players or add new ones, then save it.', { name: set }));
    } catch (e) {
      say(() => t('The data set was not made: {why}', { why: reason(e) }), true);
    }
  }

  function removeSet(set) {
    try {
      for (const f of FS.readdir(`${SETS}/${set}`)) if (f !== '.' && f !== '..') FS.unlink(`${SETS}/${set}/${f}`);
      FS.rmdir(`${SETS}/${set}`);
      sync();
      onSetChange(set, 'deleted');
      say(() => t('{name} is deleted.', { name: set }));
    } catch (e) { say(() => t('{name} was not deleted: {why}', { name: set, why: reason(e) }), true); }
  }

  // The names of the clubs the game looks for (keyclubs.js), read once from its program; null when it cannot be read.
  let keys = null;
  async function keyClubs() {
    try { return keys ??= keyClubNames(await readBytes(FS, `${gameData.replace(/\/[^/]*$/, '')}/cm0102.exe`)); }
    catch (e) { log(`page: Create club: the key clubs were not read (${e.message})`); return null; }
  }

  // ---- Saving ----

  // reopen(set): a data set is opened again once its files are written: the new rows are then the files' own.
  async function save({ reopen = openSet } = {}) {
    if (!model || writing === model) return;
    const m = model, file = name;
    writing = m;
    tell('changes');
    say(kind === 'set' ? () => t('Writing the data set…') : () => t('Writing the game file…'));
    await later();
    try {
      if (model !== m) return;                                     // left without saving meanwhile
      if (kind === 'set') await writeSet(m, file, reopen); else await whileWritten(`${dir}/${file}`, () => writeSave(m, file));
    } catch (e) {
      log(`page: ${file} was not written from the editor: ${e.message}`);
      if (model !== m) return;                                     // another file, or none: not its line
      since = null;
      onActivity({ phase: 'editor open', players: count });
      say(() => t('Nothing was written: {why}', { why: reason(e) }), true);
    } finally {
      if (writing === m) writing = null;
      tell('changes');
    }
  }

  async function writeSet(m, set, reopen) {
    onActivity({ phase: 'editor writing', players: count });
    const out = m.output(), bytes = Object.values(out).reduce((n, b) => n + b.length, 0), changed = edited.size;
    onActivity({ phase: 'editor writing', players: count, bytes });
    for (const [f, b] of Object.entries(out)) FS.writeFile(`${SETS}/${set}/${f}`, b);
    sync();
    log(`page: data set ${set}: ${changed} player(s) changed, ${Object.keys(out).length} files (${MB(bytes)}) written`);
    await reopen(set);
    if (model !== m && name === set && model?.club) model.placed = new Map(m.placed);     // the same rows: whom the player put where (dataset.js handPlaced)
    onSetChange(set, 'saved');
    say(() => tn(changed, {
      one: 'Saved: {n} player changed in {name}. To play with it: Saved games, Databases, Use, then start a new game.',
      other: 'Saved: {n} players changed in {name}. To play with it: Saved games, Databases, Use, then start a new game.',
    }, { name: set }));
  }

  // The save as it was is copied to the older copy (in the browser's storage, a copy of its record: nothing is read), and the
  // edited one is stored over it as a Blob of the members as they were and the changed tables. The save keeps its name all
  // the while: when it was renamed away first, a cloud sync in between found it missing and brought the cloud's version back
  // over the edit.
  async function writeSave(m, file) {
    const path = `${dir}/${file}`;
    if (!backedUp) {
      try { FS.mkdir(`${dir}/backups`); } catch { /* there already */ }
      await copyFile(FS, path, `${dir}/backups/${file.replace(/\.sav$/i, '')} (before edit).sav`);
      if (model !== m) return;
      backedUp = true;
    }
    const blob = m.toBlob(), changed = edited.size;
    since = new Set();
    onActivity({ phase: 'editor writing', players: count, bytes: blob.size });
    const why = await storeSave(FS, file, blob);
    if (why) throw new Error(why);
    sync();
    log(`page: ${file}: ${changed} player(s) edited`);
    if (model === m) {
      const running = isRunning();
      edited = since; since = null; written++;
      say(() => tn(changed, {
        one: 'Saved: {n} player changed in {name}. The file as it was is in Saved games, Older copies.',
        other: 'Saved: {n} players changed in {name}. The file as it was is in Saved games, Older copies.',
      }, { name: file }) + (running ? ` ${t('Load the save in the game to play with the changes.')}` : ''));
      onActivity({ phase: 'editor open', players: count });        // written: open again
    }
  }

  // ---- A saved game's human managers, their Short Lists and their clubs' scouts (shortlist.js) ----

  const CHOSEN = (file) => `cm0102-shortlist-manager:${file}`;     // the manager whose lists the buttons change, by save
  // Read when first needed; null for a data set, and for a save that has none.
  function readLists() {
    if (lists !== undefined || !model) return Promise.resolve(lists ?? null);
    const m = model;
    return reading ??= (async () => {
      let read = null;
      try {
        await m.file.load(['scout_manager.dat', 'general.dat']);
        read = scoutManager(m);
      } catch (e) { log(`page: ${name}: the shortlists not read (${e.message})`); }
      if (model !== m) return null;
      lists = read;
      if (lists) {
        let kept = null;
        try { kept = Number(storage?.getItem(CHOSEN(name))); } catch { /* none */ }
        manager = lists.managers.some((x) => x.id === kept) ? kept : lists.managers[0].id;
      }
      tell('managers');
      return lists;
    })();
  }
  function setManager(id) {
    if (!lists?.managers.some((x) => x.id === id)) return;
    manager = id;
    try { storage?.setItem(CHOSEN(name), String(id)); } catch { /* not kept */ }
    tell('managers');
  }
  const managerName = () => lists?.managers.find((x) => x.id === manager)?.name ?? '';
  const nameOf = (row) => { const x = model.players().find((p) => p.row === row); return x ? playerName(x) : ''; };
  const listed = (row) => Boolean(lists && lists.has(manager, row));
  const asked = (row) => Boolean(lists && lists.requested(manager, row));
  // A request already there can always be taken back (a player who has since joined the club included).
  const canAsk = (row) => Boolean(lists && (lists.canRequest(manager, row) || asked(row)));
  // The player goes on the manager's Short List, or comes off it.
  function toggleListed(row) {
    if (!lists) return;
    const was = listed(row), player = nameOf(row), who = managerName();
    if (!(was ? lists.remove(manager, row) : lists.add(manager, row))) return;
    flip(`sl:${manager}:${row}`);
    say(() => (was ? t('{player} is off the shortlist of {manager}. Save the game file to keep the changes.', { player, manager: who })
      : t('{player} is on the shortlist of {manager}. Save the game file to keep the changes.', { player, manager: who })));
    tell('managers');
  }
  // The manager's club asks its scouts to watch the player, or takes it back: the change is the club's (a club asks).
  function toggleAsked(row) {
    if (!canAsk(row)) return;
    const was = asked(row), player = nameOf(row), who = managerName();
    if (!(was ? lists.unrequest(manager, row) : lists.request(manager, row))) return;
    flip(`sr:${lists.clubOf(manager)}:${row}`);
    say(() => (was ? t('The scouts of {manager} will not watch {player}. Save the game file to keep the changes.', { player, manager: who })
      : t('The scouts of {manager} will watch {player}. Save the game file to keep the changes.', { player, manager: who })));
    tell('managers');
  }

  // ---- What more than one tab reads of the open save ----

  // The Scout's players (scout.js), read once; null when another file came in between.
  function players() {
    if (index || !model) return Promise.resolve(index);
    const m = model;
    return indexing ??= later().then(() => {
      if (model !== m) return null;
      index = scoutIndex(m);
      return index;
    });
  }
  // A player's row was written: the Scout reads him again, not the whole save.
  function playerWritten(row) { if (index) { scoutUpdate(index, model, row); tell('players'); } }

  // The members the player's and staff's forms need beyond the list's tables, read once (SaveGame.loadMore). now: read
  // already, or a file without them. A save whose tables do not come counts as read: the forms go without. true: they are there.
  function readMore() {
    if (kind !== 'save' || !model) return Promise.resolve(false);
    const m = model;
    more ??= { now: false, read: m.loadMore().then(() => true, (e) => { log(`page: the player details of the save were not read: ${e.message}`); return false; })
      .then((there) => { if (model === m) more.now = true; return there; }) };
    return more.read;
  }

  function people() {
    if (!model.people) model.people = new Map([...model.players().map((p) => [p.row, p]), ...nonPlayers(model).map((p) => [p.id, p])]);
    return model.people;
  }
  const personLabel = (id) => { const p = people().get(id); return p ? `${p.name}${p.club ? ` (${p.club})` : ''}` : ''; };
  const clubLabel = (id) => { const n = model.clubs.get(id), nat = n === undefined ? '' : clubNationName(model, id); return n === undefined ? '' : `${n}${nat ? ` (${nat})` : ''}`; };
  // The choices for a person's or a club's box: label → id, the first 20 that hold every word typed.
  function offers(what, text) {
    const words = fold(text).split(/\s+/).filter(Boolean), out = new Map();
    if (!words.length) return out;
    if (what === 'person') {
      for (const p of people().values()) {
        if (!words.every((w) => p.key.includes(w))) continue;
        out.set(personLabel(p.row ?? p.id), p.row ?? p.id);
        if (out.size >= 20) break;
      }
      return out;
    }
    for (const [id, n] of model.clubs) {
      if (!words.every((w) => fold(n).includes(w))) continue;
      out.set(clubLabel(id), id);
      if (out.size >= 20) break;
    }
    return out;
  }

  return {
    on(fn) { told.add(fn); return () => told.delete(fn); },
    // The open file, or null while there is none or it is still read. kind 'save': model is a SaveGame; 'set': a DataSet.
    file: () => (model ? open ??= { kind, name, model } : null),
    get kind() { return kind; }, get name() { return name; }, get model() { return model; },
    openSave, openSet, playersOf, save, sets, makeSet, removeSet, openDatabases, addLeagues, keyClubs,
    // Opens it in the window: what the page asks first, its name in the head, its tabs.
    show: (what, name_) => onOpen(what, name_),
    close() { begin(null, null); },
    // The clubs and nations of the open data set, for a player's form.
    get clubs() { return clubs; }, get nations() { return nations; },
    clubsChanged() { clubs = model.clubs(); tell('clubs'); },

    say, said: () => said && { text: typeof said.text === 'function' ? said.text() : said.text, bad: said.bad },
    changes: () => edited.size, get writing() { return writing !== null && writing === model; }, isChanged: (key) => edited.has(key), change, undoOf,

    readLists, get lists() { return lists ?? null; }, get listsRead() { return lists !== undefined; }, manager: () => manager, setManager, managerName,
    // The save's human managers: [{ id, name, club }], club its id or null.
    async managers() { const l = await readLists(); return l ? l.managers.map((x) => ({ id: x.id, name: x.name, club: l.clubOf(x.id) })) : []; },
    // A human manager has another name (savedit.js writeManagerName): the lists of managers here follow.
    managerRenamed(id, name) { const m = lists?.managers.find((x) => x.id === id); if (m) { m.name = name; tell('managers'); } },
    listed, toggleListed, asked, canAsk, toggleAsked,

    players, get index() { return index; }, playerWritten, more: readMore, get hasMore() { return kind !== 'save' || !model || Boolean(more?.now); },
    personLabel, clubLabel, offers,

    // Goes to the tab Players with that player's form. beside: his form in the panel beside the list of the tab shown. The rest of how
    // is the form's (web/app/src/hub/player-types.ts, PlayerForm). closePlayer: the panel empty again.
    showPlayer: (row, how = {}) => onShowPlayer(row, { beside: false, ...how }), closePlayer: () => onClosePlayer(),
    // The player's form that shows, null for none, and his row (null for a new one too). editor.js opens and closes it.
    form: () => form, player: () => form?.row ?? null,
    showForm(f) { if (form === f) return; form = f; tell('player'); },

    // The other saves of this browser and the older copies, the newest first in each: [{ name, path, size, mtime, older }].
    saves() {
      const { saves, backups } = listSaves(FS), one = (older) => (f) => ({ name: f.name, path: f.path, size: f.size, mtime: f.mtime, older });
      return [...saves.map(one(false)), ...backups.map(one(true))];
    },
    // Another save, opened beside this one, to read. It holds memory as long as something keeps it: one at a time.
    read: async (file) => SaveGame.open(await readSave(FS, file.path)),
  };
}
