// The editors on the page (web/README.md, "Edit a saved game", "Edit a data set"). One dialog: a home that lists the
// saved games and the data sets, then a search for a player, his fields, and Save.
// - A saved game (savedit.js): the file goes back to the user folder under its own name, the file as it was to
//   backups/ first, so Load Game lists the edited save and Saved games the old one.
// - A data set (dataset.js): a folder of Databases in the user folder with the 20 database files, which the game lists
//   under Database when a new game starts (src/recomp_rt/win/dbfolders.h). A new one is a copy of the game's own data.
// What is open, its changes and the writing are hub.js's; this file draws them. A tab whose button has data-screen is an
// Angular screen of that name (web/app/src/hub/), in its panel, for as long as the tab is shown and the file is open.
import { openModal } from './modal.js';
import { DATA_SET_FILES } from './dataset.js';
import { listSaves, readBytes } from './saves.js';
import { afterPress, reason } from './hub.js';
import { noteSeason } from './datasets.js';
import { onLanguage, t, tn } from './i18n.js';
import { COLOURS_KEY, coloursChoice } from './gamecolours.js';
import { mountOwnClub, mountOwnPlayer } from './ownclub.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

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

// hub: what is open (hub.js, createHub). screens: { open, close }, the Angular screens (appscreens.js).
// onSetChange(name, 'made' | 'deleted'): a data set came or went (the cloud sync of datasets.js follows; hub.js tells of a saved one).
// invite: opens the Account dialog.
// onPageKey: keyboard.js's, for the tabs' arrow keys (its guard keeps the page's keys from the elements' own listeners).
// review(name): the Season review of a save (review.js), from the button in the head while a save is open; or null.
// opensAlone({ name, players }): resolves true when the page takes a data set's opening over (bigset.js: a large one on
// an iPhone or iPad while the game runs: the player chose the editor on its own, or Cancel), false to open it here; backToGame(): the editor runs on its own (no game), and
// its head's Back to the game loads the game again; or null.
export function mountEditor({ openDatabases = null, opensAlone = () => false, backToGame = null, hub, screens = null, FS, sync, log, dir, onActivity = () => {}, gameData = '/game/Data', onSetChange = () => {}, review = null,
  invite = () => {}, onPageKey = null,
  ownClubAccess = () => ({ state: 'open', locked: '', badge: '' }),
  coloursAccess = () => ({ state: 'open', locked: '', badge: '' }), onColoursChange = () => {},
  joining = () => {} }) {
  const dialog = $('editor'), form = $('editor-form'), note = $('editor-note');
  // The colours of the 1-20 values (features.js 'attribute-colours'): green for the best (the page's own), or red for
  // the best with the low end grey (a player asked: too much green). The viewer's choice, kept in this browser.
  // The same choice colours the game's numbers (gamecolours.js, Help: Colours): onColoursChange tells it.
  const coloursNow = coloursChoice;
  const paintColours = () => dialog.classList.toggle('bands-red', coloursAccess().state !== 'locked' && coloursNow() === 'red');
  form.addEventListener('change', (e) => {
    if (e.target.id !== 'ed-colours') return;
    e.stopImmediatePropagation();
    try { localStorage.setItem(COLOURS_KEY, e.target.value); } catch { /* this visit only */ }
    paintColours();
    onColoursChange();
  }, true);
  paintColours();
  const saveButton = $('editor-save'), body = dialog.querySelector('.ed-body');
  const home = $('editor-home'), title = $('editor-title'), fileLabel = $('editor-file');
  const tabs = $('editor-tabs');
  // On a phone the row of tabs is wider than the window: which side has more, for its fade (index.html). A tab that comes, goes or
  // changes its width (a language, a font) counts too.
  const moreTabs = () => { const from = tabs.scrollLeft, to = tabs.scrollWidth - tabs.clientWidth - from; tabs.dataset.more = [from > 1 && 'start', to > 1 && 'end'].filter(Boolean).join(' '); };
  tabs.addEventListener('scroll', moreTabs, { passive: true });
  if (typeof ResizeObserver === 'function') { const sizes = new ResizeObserver(moreTabs); for (const el of [tabs, ...tabs.children]) sizes.observe(el); }
  // On a phone upright the file's name has a line of its own under the buttons (index.html); one that fits stands beside them, when
  // no button of the second line shows. The buttons come and go, and change their words with the language and the changes.
  const head = dialog.querySelector('.ed-head');
  const nameBeside = () => {
    const width = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
    const shown = [...head.children].filter((el) => el.offsetWidth && el !== title && !el.matches('.spacer'));
    let one = false;
    if (!shown.some((el) => el.matches('#editor-review, #editor-back-game'))) {
      const line = title.style.whiteSpace, gap = parseFloat(getComputedStyle(head).columnGap) || 0;
      title.style.whiteSpace = 'nowrap';
      one = shown.reduce((n, el) => n + el.offsetWidth + gap, Math.ceil(width(title)) + gap) <= head.clientWidth;
      title.style.whiteSpace = line;
    }
    head.classList.toggle('one-line', one);
  };
  if (typeof ResizeObserver === 'function') { const sizes = new ResizeObserver(nameBeside); for (const el of [head, ...head.children]) sizes.observe(el); }
  const DB_DIR = `${dir}/Databases`;
  let pane = 'players';                               // the tab shown ('players', 'scout' and so on: the tabs' data-pane)
  const say = hub.say;
  const drawSaid = () => {
    const said = hub.said();
    note.textContent = said?.text ?? '';
    note.className = said?.bad ? 'small bad' : 'small';
  };
  // The Save button follows the changes.
  const dirty = () => {
    const n = hub.changes();
    saveButton.hidden = !hub.model || n === 0;             // shown once there is a change to save
    saveButton.disabled = n === 0 || hub.writing;
    const full = hub.kind === 'set' ? (n ? tn(n, { one: 'Save the data set ({n} changed)', other: 'Save the data set ({n} changed)' }) : t('Save the data set'))
      : (n ? tn(n, { one: 'Save the game file ({n} changed)', other: 'Save the game file ({n} changed)' }) : t('Save the game file'));
    // A phone's head has room for a short label only: "Save (23)", so Close stays in view (the owner, 7 December 2026).
    saveButton.textContent = narrow.matches && n ? tn(n, { one: 'Save ({n})', other: 'Save ({n})' }) : full;
    saveButton.title = full;
    saveButton.setAttribute('aria-label', full);
  };
  // A press by hand leaves the box typed in, and its value counts, before the button does its work. A screen reader's press leaves
  // the focus where it is: the box is left here then, or what is typed would be lost with the form.
  dialog.addEventListener('click', (e) => { const box = document.activeElement; if (box !== e.target && form.contains(box) && box.matches('input')) box.blur(); }, true);
  // The phone layout of the head (index.html, max-width 760px): its Save label follows the width.
  const narrow = window.matchMedia('(max-width: 760px)');
  narrow.addEventListener?.('change', () => dirty());
  const drawChanges = () => { dirty(); if (hub.form()) redrawList(); };
  hub.on((what) => { if (what === 'said') afterPress(drawSaid); else if (what === 'file') dirty(); else if (what === 'changes') afterPress(drawChanges); });
  // The clubs for the club field of a data set (13,000 names), once it is open.
  const clubLabel = (c) => { const nation = c.nation >= 0 ? hub.model.nationName(c.nation) : ''; return nation ? `${c.name} (${nation})` : c.name; };
  const fillClubs = () => { $('editor-club-names').innerHTML = hub.clubs ? hub.clubs.map((c) => `<option value="${esc(clubLabel(c))}">`).join('') : ''; };
  const later = () => new Promise((r) => setTimeout(r, 30));          // a message shows before long work

  // ---- The data sets in the user folder ----

  function dataSets() {
    let names = [];
    try { names = FS.readdir(DB_DIR).filter((n) => n !== '.' && n !== '..'); } catch { return []; }
    return names.filter((n) => {
      try { const have = new Set(FS.readdir(`${DB_DIR}/${n}`).map((f) => f.toLowerCase())); return DATA_SET_FILES.every((f) => have.has(f)); }
      catch { return false; }
    }).sort((a, b) => a.localeCompare(b));
  }

  function gameFiles() {
    const out = {};
    const have = new Map(FS.readdir(gameData).map((f) => [f.toLowerCase(), f]));
    for (const f of DATA_SET_FILES) {
      if (!have.has(f)) throw Object.assign(new Error(`the game's data has no ${f}`), { key: 'the game\'s data has no {file}', vars: { file: f } });
      out[have.get(f)] = `${gameData}/${have.get(f)}`;
    }
    return out;
  }

  // ---- The home: what can be edited ----

  // The file closed: what the plain tabs hold of it goes too, or the save stays in memory beside the game. So does the line
  // under the head, made from it (say('') where it is not to stay).
  function letGo() {
    closeForm();
  }
  function showHome() {
    onActivity(null);
    closeScreen();
    hub.close();
    letGo();
    title.textContent = t('Squad Hub');
    fileLabel.textContent = '';
    body.hidden = true;
    home.hidden = false;
    $('editor-home-button').hidden = true;            // the start itself: no way back to it
    $('editor-review').hidden = true;
    const saves = listSaves(FS).saves, sets = dataSets();
    const edit = esc(t('Edit'));
    home.innerHTML = `<section><h4>${esc(t('A saved game'))}</h4><p class="small">${esc(t('Change the players of a career: ability, attributes, positions, age. Load the save in the game afterwards.'))}</p>
      ${saves.length ? `<div class="ed-files">${saves.map((f) => `<div class="ed-file"><span>${esc(f.name)}</span>
        <button data-open-save="${esc(f.name)}">${edit}</button></div>`).join('')}</div>` : `<p class="small">${esc(t('No saved games yet.'))}</p>`}</section>
      <section><h4>${esc(t('A data set, for new games'))}</h4><p class="small">${esc(t('Your own copy of the game\'s database: change players or add new ones. To play with one: Saved games, Databases, Use, then start a new game (or choose it under Database on the game\'s new-game screen). Each data set takes about 60 MB of this browser\'s storage.'))}</p>
      ${sets.length ? `<div class="ed-files">${sets.map((n) => `<div class="ed-file"><span>${esc(n)}</span>
        <button data-open-set="${esc(n)}">${edit}</button>${openDatabases ? '' : `<button class="link danger" data-delete-set="${esc(n)}">${esc(t('Delete'))}</button>`}</div>`).join('')}</div>` : ''}
      <div class="row"><input id="editor-new-name" type="text" placeholder="${esc(t('Name, for example My data set'))}" aria-label="${esc(t('Name of the new data set'))}" maxlength="60" autocomplete="off">
        <button class="primary" id="editor-new">${esc(t('New data set'))}</button></div>
        ${openDatabases ? `<p class="small">${esc(t('Use, download, upload, delete: Saved games, Databases.'))} <button class="link" id="editor-databases">${esc(t('Open Databases'))}</button></p>` : ''}</section>`;
    $('editor-databases')?.addEventListener('click', openDatabases);
    $('editor-new').onclick = () => createSet($('editor-new-name').value);
  }

  async function createSet(raw) {
    const n = String(raw ?? '').trim();
    const taken = new Set(dataSets().map((x) => x.toLowerCase()));
    if (dataSetNameProblem(n, taken)) { say(() => dataSetNameProblem(n, taken), true); return; }
    say(() => t('Copying the game\'s database…'));
    await later();
    try {
      const files = gameFiles();
      try { FS.mkdir(DB_DIR); } catch { /* there already */ }
      FS.mkdir(`${DB_DIR}/${n}`);
      for (const [f, path] of Object.entries(files)) FS.writeFile(`${DB_DIR}/${n}/${f}`, await readBytes(FS, path));
      noteSeason(FS, dir, n, 2001);                   // the game's own data is the 2001/02 data
      sync();
      log(`page: data set ${n} made from the game's data`);
      onSetChange(n, 'made');
      await openSet(n);
      say(() => t('{name} is ready. Change players or add new ones, then save it.', { name: n }));
    } catch (e) {
      say(() => t('The data set was not made: {why}', { why: reason(e) }), true);
    }
  }


  function deleteSet(n) {
    if (!confirm(t('Delete the data set {name}? Games started with it keep running; their saves hold their own data.', { name: n }))) return;
    try {
      for (const f of FS.readdir(`${DB_DIR}/${n}`)) if (f !== '.' && f !== '..') FS.unlink(`${DB_DIR}/${n}/${f}`);
      FS.rmdir(`${DB_DIR}/${n}`);
      sync();
      onSetChange(n, 'deleted');
      say(() => t('{name} is deleted.', { name: n }));
    } catch (e) { say(() => t('{name} was not deleted: {why}', { name: n, why: reason(e) }), true); }
    showHome();
  }

  // ---- Opening ----

  // A save or a data set open: its own name is the title.
  function showEditing(label) {
    const { kind } = hub;
    closeForm();
    home.hidden = true;
    $('editor-review').hidden = !(review && kind === 'save');
    $('editor-home-button').hidden = false;
    body.hidden = false;
    body.classList.remove('detail');
    title.textContent = label;
    fileLabel.textContent = '';
    // A saved game's tabs: Players, Scout, Staff, Clubs; a data set's: Players and Create club (ownclub.js).
    for (const b of tabs.querySelectorAll('[data-pane]')) b.hidden = ['ownclub', 'ownplayer'].includes(b.dataset.pane) !== (kind === 'set') && b.dataset.pane !== 'players';
    tabs.hidden = false;
    setPane('players', false);
  }

  async function openSave(file) {
    const opened = hub.openSave(file);
    openModal(dialog);
    showEditing(file);
    opening(t('Opening the saved game…'));
    await shown(opened);
  }
  async function openSet(n) {
    if (await opensAlone({ name: n, players: await hub.playersOf(n) })) return;
    ownClub.reset(); ownPlayer.reset();
    const opened = hub.openSet(n);
    openModal(dialog);
    showEditing(n);
    opening(t('Opening the data set…'));
    await shown(opened);
  }
  // Said where the players will be.
  function opening(line) { panelOf('players').innerHTML = line && `<p class="small">${esc(line)}</p>`; }
  // The file is read: the tab chosen, which may be another one by now. Not read: hub.js has said why.
  async function shown(opened) {
    const ok = await opened;
    if (ok === null) return;                          // another file is on its way
    if (ok) { fillClubs(); setPane(pane); } else opening('');
  }

  // The list of the tab shown.
  const redrawList = () => {
    if (!hub.model || screenOf(pane)) return;
    (pane === 'ownclub' ? ownClub : ownPlayer).drawList();
  };
  // The list, and the panel of a tab that has its own.
  const drawPane = () => (pane === 'ownclub' ? ownClub.draw() : pane === 'ownplayer' ? ownPlayer.draw() : redrawList());

  // Create club (ownclub.js; features.js 'own-club'): a data set's tab.
  const ownBox = $('editor-ownclub');
  const ownClub = mountOwnClub({ box: ownBox, form, body, model: () => (hub.kind === 'set' ? hub.model : null), access: ownClubAccess,
    exe: () => readBytes(FS, `${gameData.replace(/\/[^/]*$/, '')}/cm0102.exe`), say, log, invite, joining,
    changed: hub.change,
    clubsChanged: () => { hub.clubsChanged(); fillClubs(); },
    closeForm, showPlayer: (row, how) => show(row, how) });
  // Create player (ownclub.js; the same key): a data set's tab, the new-player form.
  const playerBox = $('editor-ownplayer');
  const ownPlayer = mountOwnPlayer({ box: playerBox, form, body, model: () => (hub.kind === 'set' ? hub.model : null), access: ownClubAccess,
    closeForm, showPlayer: (row, how) => show(row, how), invite, joining });
  // ---- A player's form ----

  // In the right-hand panel, an Angular screen (web/app/src/hub/hub-player.ts): opened with the first player and kept from one to
  // the next. hub.js holds whose it is. row null: a new player, in a data set. how: web/app/src/hub/player-types.ts, PlayerForm.
  function show(row, how = {}) {
    form.onchange = form.oninput = null;              // Create club's steps set them
    const open = hub.form() !== null;
    hub.showForm({ row, back: { text: () => t('← Players'), go: () => { body.classList.remove('detail'); closeForm(); } },
      toTab: false, creating: false, added: (r) => show(r), again: null, ...how });
    if (!open) screens.open('hub-player', { host: form });
    body.classList.add('detail');
    form.scrollTop = 0;
    redrawList();
  }
  // The panel empty again, whatever was in it.
  function closeForm() {
    form.onchange = form.oninput = null;
    screens?.close(form);
    form.replaceChildren();
    hub.showForm(null);
  }

  // ---- The tabs ----

  // What is beside a tab's list while nobody of it is chosen (index.html, .ed-form:empty).
  const drawEmpty = () => {
    form.dataset.empty = pane === 'managers' ? t('Pick a member of staff from the list to change him.')
      : pane === 'clubs' ? t('Search for a club and pick it from the list to change it.') : t('Pick a player from the list to change him.');
  };
  // show: draw the pane now (false while a save is still opening).
  const buttonOf = (which) => tabs.querySelector(`[data-pane="${which}"]`);
  const screenOf = (which) => buttonOf(which)?.dataset.screen ?? null;       // the Angular screen of a tab; null: drawn here
  const panelOf = (which) => $(buttonOf(which).getAttribute('aria-controls'));
  let screenOn = null;                                // the panel with an Angular screen in it
  function closeScreen() { if (screenOn) screens.close(screenOn); screenOn = null; }
  function setPane(which, show = true) {
    closeScreen();
    // Another tab: the right-hand panel is emptied (what the tab left showed is not shown under
    // another), and on a phone the list shows.
    if (which !== pane) {
      closeForm();
      body.classList.remove('detail');
    }
    pane = which;
    drawEmpty();
    for (const b of tabs.querySelectorAll('[data-pane]')) { b.setAttribute('aria-selected', String(b.dataset.pane === pane)); b.tabIndex = b.dataset.pane === pane ? 0 : -1; }
    buttonOf(pane).scrollIntoView({ block: 'nearest', inline: 'nearest' });   // on a phone the row scrolls
    const screen = screenOf(pane);
    for (const b of tabs.querySelectorAll('[data-pane]')) panelOf(b.dataset.pane).hidden = b.dataset.pane !== pane;
    body.classList.toggle('wide', Boolean(screen) && buttonOf(pane).dataset.beside === undefined);   // an Angular tab has the whole width, or a panel beside its list
    if (!show || !hub.model) return;
    if (screen) { screenOn = panelOf(pane); screens.open(screen, { host: screenOn }); return; }
    drawPane();
  }

  // ---- Saving (hub.js) ----

  async function save() {
    await hub.save({ reopen: openSet });
  }

  // ---- Wiring ----

  tabs.onclick = (e) => { const b = e.target.closest('[data-pane]'); if (b && b.dataset.pane !== pane) setPane(b.dataset.pane); };
  const tabKey = (e) => {
    const onDialog = e.target === dialog;             // the dialog itself has the focus when it opens (modal.js): no tab is outlined
    if (!(e.target instanceof Node) || !(onDialog || tabs.contains(e.target))) return;
    const all = [...tabs.querySelectorAll('[data-pane]:not([hidden])')], at = all.findIndex((b) => b.dataset.pane === pane);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const b = all[(to + all.length) % all.length];
    if (b.dataset.pane !== pane) setPane(b.dataset.pane);
    if (!onDialog) b.focus();
  };
  // A letter typed while the dialog itself has the focus goes to the search (a computer: on a phone a focused field opens
  // the keyboard, and nothing opens it by itself).
  const typeKey = (e) => {
    if (e.target !== dialog || !hub.model || pane !== 'players' || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
    const search = $('editor-search');
    if (matchMedia?.('(pointer: coarse)').matches || !search?.offsetParent) return;
    search.focus();
  };
  const dialogKey = (e) => { tabKey(e); typeKey(e); };
  dialog.addEventListener('keydown', dialogKey);
  if (onPageKey) onPageKey((e) => { if (!tabs.contains(e.target) && e.target !== dialog) return; tabKey(e); typeKey(e); }); else tabs.addEventListener('keydown', tabKey);
  home.onclick = (e) => {
    const s = e.target.closest('[data-open-save]'), d = e.target.closest('[data-open-set]'), x = e.target.closest('[data-delete-set]');
    if (s) openSave(s.dataset.openSave);
    else if (d) openSet(d.dataset.openSet);
    else if (x) deleteSet(x.dataset.deleteSet);
  };
  $('editor-review').onclick = () => { if (review && hub.kind === 'save' && hub.name) review(hub.name); };
  $('editor-home-button').onclick = () => {
    if (hub.changes() && !confirm(tn(hub.changes(), { one: '{n} player changed and not saved. Leave without saving?', other: '{n} players changed and not saved. Leave without saving?' }))) return;
    say('');
    showHome();
  };
  saveButton.onclick = save;
  $('editor-close').onclick = () => {
    if (hub.changes() && !confirm(tn(hub.changes(), { one: '{n} player changed and not saved. Close without saving?', other: '{n} players changed and not saved. Close without saving?' }))) return;
    dialog.close();
  };
  // The editor on its own (bigset.js): back to the game, the changes not saved asked about first.
  $('editor-back-game').hidden = !backToGame;
  $('editor-back-game').onclick = () => {
    if (hub.changes() && !confirm(tn(hub.changes(), { one: '{n} player changed and not saved. Close without saving?', other: '{n} players changed and not saved. Close without saving?' }))) return;
    closeScreen();
    hub.close();
    say('');
    letGo();
    backToGame?.();
  };
  // Escape and the Close button alike: nothing stays open behind the dialog, its memory neither. The event comes late, when
  // another file may be open already.
  dialog.addEventListener('close', () => { if (dialog.open) return; onActivity(null); closeScreen(); hub.close(); say(''); letGo(); });
  dialog.addEventListener('cancel', (e) => { if (hub.changes()) { e.preventDefault(); $('editor-close').click(); } });
  // A new language: what the open editor shows, drawn again. An Angular tab does it itself.
  onLanguage(() => {
    if (!dialog.open) return;
    if (!home.hidden) {
      const typed = $('editor-new-name')?.value ?? '';
      showHome();
      $('editor-new-name').value = typed;
    } else {
      dirty();
      drawEmpty();
      if (hub.model && !screenOf(pane)) { if (hub.form() || !body.classList.contains('detail')) redrawList(); else drawPane(); }    // a player's form is a screen
    }
    drawSaid();
  });
  return {
    openSave,
    openSet,
    // The account changed (account.js): the tab for the account as it is now.
    redraw() { paintColours(); if (dialog.open && hub.model && !screenOf(pane)) drawPane(); },
    // A player's form (null: a new one's, in a data set), in the tab Players or beside the list of the tab shown (hub.showPlayer).
    showPlayer(row, { beside = false } = {}) {
      if (!hub.model) return;
      const from = !beside && pane !== 'players' && screenOf(pane) ? pane : null;
      if (!beside && pane !== 'players') setPane('players');
      show(row, from && row !== null ? { toTab: true, back: { text: () => `← ${buttonOf(from).textContent}`, go: () => setPane(from) } } : {});
    },
    open() { openModal(dialog); say(''); showHome(); },
  };
}
