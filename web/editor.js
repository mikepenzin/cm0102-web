// The editors on the page (web/README.md, "Edit a saved game", "Edit a data set"). One dialog: a home that lists the
// saved games and the data sets, then a search for a player, his fields, and Save.
// - A saved game (savedit.js): the file goes back to the user folder under its own name, the file as it was to
//   backups/ first, so Load Game lists the edited save and Saved games the old one.
// - A data set (dataset.js): a folder of Databases in the user folder with the 20 database files, which the game lists
//   under Database when a new game starts (src/recomp_rt/win/dbfolders.h). A new one is a copy of the game's own data.
// This file is the window: its head with Save, the row of tabs, the panel beside a tab's list, what is asked before unsaved changes
// go. What is open, its changes, the writing and the data sets are hub.js's. The home, the tabs (each button's data-screen) and a
// player's form are Angular screens (web/app/src/hub/), there for as long as they show and the file is open.
import { openModal } from './modal.js';
import { afterPress } from './hub.js';
import { onLanguage, t, tn } from './i18n.js';
import { waitingHtml } from './ui.js';
import { COLOURS_KEY, coloursChoice } from './gamecolours.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// hub: what is open (hub.js, createHub). screens: { open, close, ahead }, the Angular screens (appscreens.js).
// onPageKey: keyboard.js's, for the tabs' arrow keys (its guard keeps the page's keys from the elements' own listeners).
// review(name): the Season review of a save (review.js), from the button in the head while a save is open; or null.
// opensAlone({ name, players }): resolves true when the page takes a data set's opening over (bigset.js: a large one on
// an iPhone or iPad while the game runs: the player chose the editor on its own, or Cancel), false to open it here; backToGame(): the editor runs on its own (no game), and
// its head's Back to the game loads the game again; or null.
export function mountEditor({ hub, screens, opensAlone = () => false, backToGame = null, onActivity = () => {}, review = null, onPageKey = null,
  coloursAccess = () => ({ state: 'open', locked: '', badge: '' }), onColoursChange = () => {} }) {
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
  // The head changed by its own observer: it looks again in the next frame, or the browser reports a loop as an error of the page.
  if (typeof ResizeObserver === 'function') {
    const watch = () => { for (const el of [head, ...head.children]) sizes.observe(el); };
    const sizes = new ResizeObserver(() => {
      const was = head.classList.contains('one-line');
      nameBeside();
      if (head.classList.contains('one-line') !== was) { sizes.disconnect(); requestAnimationFrame(watch); }
    });
    watch();
  }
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
  hub.on((what) => {
    if (what === 'said') afterPress(drawSaid);
    else if (what === 'changes') afterPress(dirty);
    else if (what === 'file') dirty();
    else if (what === 'clubs') fillClubs();
  });
  // The clubs for the club field of a data set (13,000 names), once it is open.
  const clubLabel = (c) => { const nation = c.nation >= 0 ? hub.model.nationName(c.nation) : ''; return nation ? `${c.name} (${nation})` : c.name; };
  const fillClubs = () => { $('editor-club-names').innerHTML = hub.clubs ? hub.clubs.map((c) => `<option value="${esc(clubLabel(c))}">`).join('') : ''; };
  // ---- The home: what can be edited ----

  // The button pressed is gone with what it was in: the dialog has the keys then (modal.js), not the page behind it.
  function keepKeys() {
    const at = document.activeElement;
    if (dialog.open && (!at || at === document.body || !at.getClientRects().length)) dialog.focus({ preventScroll: true });
  }

  function showHome() {
    onActivity(null);
    closeScreen();
    hub.close();
    closeForm();
    title.textContent = t('Squad Hub');
    fileLabel.textContent = '';
    body.hidden = true;
    home.hidden = false;
    $('editor-home-button').hidden = true;            // the start itself: no way back to it
    $('editor-review').hidden = true;
    const there = openScreen('hub-home', home);
    keepKeys();
    return there;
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
    // A saved game's tabs: Players, Scout, Planner, Staff, Clubs, Progress; a data set's: Players, Create club and Create player.
    for (const b of tabs.querySelectorAll('[data-pane]')) b.hidden = ['ownclub', 'ownplayer'].includes(b.dataset.pane) !== (kind === 'set') && b.dataset.pane !== 'players';
    tabs.hidden = false;
    setPane('players', false);
    keepKeys();
  }

  async function openSave(file) {
    const opened = hub.openSave(file);
    openModal(dialog);
    screens?.ahead('hub-players');                    // while the file is read
    showEditing(file);
    opening(t('Opening the saved game…'));
    if (!await shown(opened)) return;
    screens?.ahead('hub-player', 'hub-scout', 'hub-staff', 'hub-clubs', 'hub-planner-tab');
    // The save's managers while the list is looked at: a player's form has what belongs to them from its first frame.
    (globalThis.requestIdleCallback ?? setTimeout)(() => { hub.managers(); });
  }
  async function openSet(n) {
    if (await opensAlone({ name: n, players: await hub.playersOf(n) })) return;
    const opened = hub.openSet(n);
    openModal(dialog);
    screens?.ahead('hub-players');
    showEditing(n);
    opening(t('Opening the data set…'));
    if (await shown(opened)) screens?.ahead('hub-player', 'hub-ownclub', 'hub-ownplayer');
  }
  // Said where the players will be.
  function opening(line) { panelOf('players').innerHTML = line && waitingHtml(esc(line)); }
  // The file is read: the tab chosen, which may be another one by now. Not read: hub.js has said why.
  async function shown(opened) {
    const ok = await opened;
    if (ok === null) return false;                    // another file is on its way
    if (ok) { fillClubs(); setPane(pane); } else opening('');
    return ok;
  }

  // ---- A player's form ----

  // In the right-hand panel, an Angular screen (web/app/src/hub/hub-player.ts): opened with the first player and kept from one to
  // the next. hub.js holds whose it is. row null: a new player, in a data set. how: web/app/src/hub/player-types.ts, PlayerForm.
  function show(row, how = {}) {
    const open = hub.form() !== null;
    hub.showForm({ row, back: { text: () => t('← Players'), go: closePlayer },
      toTab: false, creating: false, added: (r) => show(r), again: null, ...how });
    if (!open) screens.open('hub-player', { host: form });
    body.classList.add('detail');
    form.scrollTop = 0;
  }
  function closePlayer() { if (hub.form()) { body.classList.remove('detail'); closeForm(); } }
  // The panel empty again, whatever was in it.
  function closeForm() {
    screens.close(form);
    form.replaceChildren();
    hub.showForm(null);
  }

  // ---- The tabs ----

  // What is beside a tab's list while nobody of it is chosen (index.html, .ed-form:empty).
  const drawEmpty = () => {
    form.dataset.empty = pane === 'managers' ? t('Pick a member of staff from the list to change them.')
      : pane === 'clubs' ? t('Search for a club and pick it from the list to change it.') : t('Pick a player from the list to change him.');
  };
  // show: draw the pane now (false while a save is still opening).
  const buttonOf = (which) => tabs.querySelector(`[data-pane="${which}"]`);
  const panelOf = (which) => $(buttonOf(which).getAttribute('aria-controls'));
  let screenOn = null;                                // where an Angular screen is, a tab's or the home's
  function openScreen(name, host) { screenOn = host; return screens.open(name, { host }); }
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
    for (const b of tabs.querySelectorAll('[data-pane]')) panelOf(b.dataset.pane).hidden = b.dataset.pane !== pane;
    body.classList.toggle('wide', buttonOf(pane).dataset.beside === undefined);   // a tab has the whole width, or a panel beside its list
    if (!show || !hub.model) return;
    openScreen(buttonOf(pane).dataset.screen, panelOf(pane));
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
    const all = [...tabs.querySelectorAll('[data-pane]:not([hidden])')].filter((b) => getComputedStyle(b).display !== 'none'), at = all.findIndex((b) => b.dataset.pane === pane);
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
    closeForm();
    backToGame?.();
  };
  // Escape and the Close button alike: nothing stays open behind the dialog, its memory neither. The event comes late, when
  // another file may be open already.
  dialog.addEventListener('close', () => { if (dialog.open) return; onActivity(null); closeScreen(); hub.close(); say(''); closeForm(); });
  dialog.addEventListener('cancel', (e) => { if (hub.changes()) { e.preventDefault(); $('editor-close').click(); } });
  // A new language: the head and the line under it; the screens do it themselves.
  onLanguage(() => {
    if (!dialog.open) return;
    if (home.hidden) { dirty(); drawEmpty(); } else title.textContent = t('Squad Hub');
    drawSaid();
  });
  return {
    openSave,
    openSet,
    // The account changed (account.js): the colours are for who has them; the screens follow themselves.
    redraw: paintColours,
    // A player's form (null: a new one's, in a data set), in the tab Players or beside the list of the tab shown (hub.showPlayer).
    showPlayer(row, { beside = false, ...how } = {}) {
      if (!hub.model) return;
      const from = !beside && pane !== 'players' ? pane : null;
      if (!beside && pane !== 'players') setPane('players');
      show(row, { ...(from && row !== null ? { toTab: true, back: { text: () => `← ${buttonOf(from).textContent}`, go: () => setPane(from) } } : {}), ...how });
    },
    closePlayer,
    // The window comes with its start in it: until that is drawn it is not seen, for a tenth of a second at most (index.html).
    async open() {
      dialog.classList.add('opening');
      openModal(dialog);
      say('');
      const there = showHome();
      screens?.ahead('hub-players');                  // while the player chooses a file
      await there;
      dialog.classList.remove('opening');
    },
  };
}
