// Settings (docs/superpowers/specs/2026-12-01-settings-screen-design.md): one screen for the account and the options.
// The Account dialog (#account) is the Settings dialog: its Account tab is account.js's as before, its Options tab
// holds the page's settings (Language, Colours, Statistics: moved from Help with their ids, so their own code runs
// them) and the game's options. The game's options are the rows of the game's options box
// (src/recomp_rt/win/options_screen.c), in its groups and order, with its words, less the rows a browser has no use
// for (Remember window, Save folder; Best attributes is the Colours row above) and Online play (not supported in the
// browser yet). They come from the engine each time
// the tab is drawn (rt_web_options) and a change goes to it (rt_web_option); the engine holds it and makes it the next
// time the game waits for the player (web_options.c), as a click in the game's box would. The game's options here are a
// feature in early access (features.js 'game-options'): a Club Legend sees them with the badge while it is early, any
// other player the locked line (early.js) in their place; the game's own Options box has them for everyone.
// The Patches tab holds the options this site added to the game (a feature key of their own, the fifth field of GROUPS;
// the game's Options box has them on its Squads tab); Options the game's others. A patch still in early access for
// this player is locked in the engine too (applyLocks, web_options.c): it runs at its default and the game's own Options
// box leaves its row out, so the box is no way round the lock.
// The rules of the game in play (features.js 'rules-this-game'): six rule options can change for a loaded game in the
// game's own Options box, Rules tab. The engine offers it only when the page opens it (rt_web_rules_this_game, sent at
// each applyLocks: a restarted engine starts locked); Options shows its row with the badge, or the locked line.
import { openModal } from './modal.js';
import { closeInfo, infoRedrawn, infoTag } from './info.js';
import { onLanguage, t } from './i18n.js';
import { DEFAULTS, PAGE_OPTIONS } from './gameoptions.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// [option, label, note, choices, feature, open, info, more]: choices null is On / Off; feature: the option's own key in features.js
// (every new option has one: it is Club Legends' first, as any new feature); open: for an option that gained choices,
// how many of them stay open while the feature is locked (the rest show the locked line under them); info: the lines
// of an ⓘ after the choice (info.js), in plain words; more: { feature, note, info } of an option whose choices from open on are a
// feature of their own (it needs the row's): while it waits the row is as before them (the engine's lock 2,
// options.h LOCK_NEW), and once it is there the row has this note and ⓘ. The labels and
// notes as the game's box has them.
const RULES_THIS_GAME = 'rules-this-game';
// Read by the engine at its start alone: after a choice their own note stays.
const AT_START = new Set(['display', 'text_size', 'sound']);
const GROUPS = () => [
  [t('Screen'), [
    ['display', t('Display mode'), t('When the page loads again'), [['widescreen', t('Widescreen')], ['classic', t('Classic')]]],
    // No key of its own: everyone has it in the game's box already (the orchestrator, 24 December 2026). Read at the
    // engine's start; Classic mode keeps its size (src/recomp_rt/win/text_size.c).
    ['text_size', t('Text size'), t('When the page loads again; in widescreen only'), [['normal', t('Normal')], ['large', t('Large')]]],
    ['sharp_picture', t('Sharp picture'), ''],
    ['sound', t('All sound'), t('When the page loads again')],
    ['attribute_colours', t('Attribute colours'), '', [['bosman', t('On')], ['classic', t('Classic')], ['off', t('Off')]]],
    ['condition_colours', t('Condition colours'), ''],
    ['foreign_colours', t('Foreign colours'), ''],
    ['match_columns', t('Match columns'), t('When the tactics or match screen opens next')],
    ['attribute_groups', t('Attribute groups'), t('When a profile opens next')],
    // These four, and the nine of Squads without a key, were in the game's box alone until 24 December 2026 (a player looked for Goal
    // difference here). Everyone has them there, so no early access (the orchestrator, 24 December 2026).
    ['side_bar_text', t('Side bar text'), t('In widescreen only; when a screen opens next'), [['normal', t('Normal')], ['large', t('Large')]]],
    ['rating_colours', t('Rating colours'), t('The match ratings, from red to green; when the match screen opens next')],
    ['card_icons', t('Card icons'), t('Yellow and red cards in Player Ratings; when the match screen opens next'), [['normal', t('Normal')], ['small', t('Small')]]],
    ['assist_icons', t('Assist icons'), t('An A for each assist in Player Ratings; when the match screen opens next')],
  ]],
  [t('Game'), [
    ['space_to_continue', t('Space to continue'), ''],
    ['shortcuts', t('Shortcut keys'), ''],
    ['clickable_names', t('Clickable names'), ''],
    ['squad_views', t('Team views'), ''],
    ['full_player_search', t('Full player search'), t('From the next game day')],
    ['faster_days', t('Faster holidays'), ''],
    ['save_backups', t('Save backups'), ''],
    ['changing_rules', t('Changing rules'), t('Default for a new game: Setup Game sets each game')],
    // Off and On were the game box's switch for everyone: they stay open under early access (the sixth field), and
    // only the two new levels wait (the engine's partial lock, options_lock_open).
    ['pause_minor_injury', t('Pause on injury'),
      t('At the next stop in play, your tactics open after a knock to one of your players.'),
      [['off', t('Off')], ['on', t("Game's own warnings")], ['knocks_20', t('Bigger knocks')], ['every_knock', t('Every knock')]],
      'pause-injury-levels', 2,
      // The info tag (the owner, 8 December 2026). How often: a 75-day holiday from start.sav, 1014 matches with a knock,
      // per side and match (bigger knocks: injure_player 0x6d0980 strength 20 and up, the player stays on).
      [t('Off: the match stops only when one of your players has to come off injured, as it always has.'),
        t("Game's own warnings: also when the game itself warns of a minor injury to one of your players. About once in ten matches."),
        t('Bigger knocks: also after a harder knock to one of your players, warned or not. About once a match.'),
        t('Every knock: after any knock to one of your players, even the lightest. About two or three times a match.'),
        t('The match stops at the next stop in play and your tactics open, so you can see who was hurt.')]],
    // The button of the match screen before kick off (0.8.0 slice 14, quick_result.c); off takes it away.
    ['quick_result_button', t('Quick Result button'), t('On the match screen before kick off; when it opens next'), null,
      'quick-result-button'],
    // The game's own Auto Save writes "<name> (auto).sav" (src/recomp_rt/win/auto_save.c); how often is set in the game.
    ['auto_save_own_file', t('Auto Save keeps its own file'), t('Auto Save writes a second file, and your own save stays as you saved it.'), null, 'auto-save-own-file', undefined,
      // A player asked what it is, and whether on or off is best (24 December 2026).
      [t("Auto Save is the game's own: it saves your career by itself, from every week to every year. It does nothing until you choose how often in the game: Game Options, Game Settings, Auto Save."),
        t('Off: Auto Save saves over your own save.'),
        t('On: Auto Save writes a second file, "<name> (auto)", and your own save stays as you saved it.'),
        t('On is the safer choice: you can always go back to your own save. The second file needs the room of one more save. It stays in this browser and does not go to your account.')]],
    // The match screen and a past match's screen (src/recomp_rt/win/scoreboard.c).
    ['middle_scores', t('Scores in the middle'), t('When a match screen opens next'), null, 'middle-scores'],
    // The page's own (gameoptions.js PAGE_OPTIONS, matchview.js): the engine has no such option, and it counts at once.
    ['match_view', t('2D match'), t('Your matches open on a pitch with numbered players. A button on the match screen goes to the usual screen and back.'), null, 'match-view'],
    // The tactics screen's View menu: the positions in every entry (src/recomp_rt/win/columns.c).
    ['tactics_positions', t('Positions in tactics'), t('In every view of the tactics screen; when it opens next'), null, 'tactics-positions'],
  ]],
  [t('Squads'), [
    ['goal_difference', t('Goal difference'), t('A GD column in the league tables; when a table opens next')],
    ['star_players', t('Star players'), t('A star beside the best three of a squad list')],
    ['squad_numbers_99', t('Squad numbers 1 to 99'), t('New numbers from now on; new games keep database numbers')],
    ['position_colours', t('Position colours'), t('In your squad list and on the names of Best XI')],
    ['key_attributes', t('Key attributes'), t("The attributes that matter most for the player's position, on his profile")],
    ['clean_sheets', t('Clean sheets'), t('In the statistics of goalkeepers; counts from now on')],
    ['scout_rating', t('Last scout rating'), t("The stars of the last scout report, on the player's profile; kept from now on")],
    // The manager's presets on his squad screen (src/recomp_rt/win/squad_presets.c). On from its first day.
    ['squad_selection_presets', t('Squad selection presets'), t('On the squad screen, between Sort By and Assistant'), null, 'squad-selection-presets', undefined,
      [t('Save keeps the selection on the screen under a name: the eleven, the bench, the captain, the takers and the tactic. Up to ten for each squad.'),
        t('Choose one in the list and it is in place at once. If somebody cannot play, the game puts another player in and says who and why.'),
        t('A * after the name: the selection is no longer the preset, and Save is live again. Rename, Delete and Undo are in the same list. Undo is there until you change the selection or the tactic, or the next day comes. Your presets are kept in your saved game.')]],
    ['plan_injured', t('Plan with injured'), t('Best XI counts injured players as fit')],
    ['hide_grey', t('Hide unavailable'), t('Best XI leaves out players who cannot play')],
    ['squad_columns', t('Squad columns'), t('In widescreen only; when a squad opens next'), [['two', t('Two')], ['three', t('Three')]]],
    ['uncapped_attributes', t('Attributes above 20'), t('When a profile opens next'), null, 'uncapped-attributes'],
    ['school_wonderkids', t('School: wonderkids only'), t('Find, Player: type School'), null, 'school-wonderkids'],
    // The same search's code No Club (src/recomp_rt/win/school_search.c).
    ['no_club_best', t('No Club: good players'), t('Find, Player: type No Club'), null, 'no-club-best'],
    ['any_club_finances', t("Any club's finances"), t('When a club screen opens next'), null, 'any-club-finances'],
    ['manager_attributes', t("Your manager's attributes"), t('When a profile opens next'), null, 'manager-attributes-own'],
    ['hidden_attributes', t('Hidden attributes column'), t('When a profile opens next'), null, 'hidden-attributes'],
    ['all_jobs_together', t('All jobs together'), t('When Job Information opens next'), null, 'all-jobs-together'],
    ['chairman_attributes', t("Chairmen's attributes"), t('When a profile opens next'), null, 'chairman-attributes'],
    // What the original keeps to your own club, and what it only says in words (src/recomp_rt/win/any_squad_status.c,
    // facilities_number.c; docs/research/2026-12-23-squad-status-and-facilities.md).
    ['any_squad_status', t('Squad status of every player'), t('Contract tab of a profile, at computer clubs too'), null, 'any-squad-status'],
    ['facilities_number', t('Training facilities as a number'), t("After the words on a club's General Info, as in (15/20)"), null, 'facilities-number'],
    ['history_appearances', t('History appearances'), t('Player History: 10 (10), 20, or league only'),
      [['split', t('Starts (subs)')], ['total', t('Total')], ['league', t('League only')]], 'history-appearances'],
    // Patches of the CM0102 Patcher community, made in our own code (docs/research/2026-12-22-patch-screens-1.md):
    // compare_ask.c, attr_display.c, future_line.c; More offer amounts below is bid_list.c.
    ['compare_without_asking', t('Compare without asking'), t("Compare Players in a player's Action menu sets him at once"), null, 'compare-without-asking'],
    ['attribute_display', t('Show attributes as'), t('When a screen opens next'),
      [['numbers', t('Numbers')], ['stars', t('Stars')], ['hidden', t('Hidden')]], 'attribute-display'],
    ['clear_future_line', t('Clear Future line'), t("A player's Transfer tab: the line that names a team mate"), null, 'clear-future-line'],
  ]],
  [t('Transfers'), [
    ['board_allows_any_fee', t('Board allows any fee'), t('Deals go through; board confidence still drops'), null, 'board-allows-any-fee'],
    // A player you are buying keeps Offer Contract until he answers your contract, and a squad status he turned down can
    // be changed (src/recomp_rt/win/contract_back.c).
    ['contract_back', t('Contract back'), t('Change a contract offer before the player answers, or the squad status he turned down'), null, 'contract-back'],
    ['more_offer_amounts', t('More offer amounts'), t('Bids up to 175m, and a longer list for an asking price'), null, 'more-offer-amounts'],
    // An unsettled player of a human's club no longer complains about an asking price far above his value
    // (src/recomp_rt/win/price_complaints.c).
    ['no_price_complaints', t('No price complaints'), t('Your players accept any asking price you set'), null, 'no-price-complaints'],
    // The original deletes a manager's note on a player he buys, not on one on loan (src/recomp_rt/win/keep_notes.c).
    ['keep_notes', t('Keep notes when a player joins'), t('Your notes on a player you buy; off deletes them, as the original'), null, 'keep-notes'],
    // While a player is out on loan no club, a computer's or a person's, may bid for him (src/recomp_rt/win/loan_bids.c).
    ['no_bids_on_loan', t('No bids for players on loan'), t('No club can bid until the loan ends; leaving free at the end of his contract stays possible'), null, 'no-bids-on-loan'],
    // A rule option of a new game (rules_list.h squad_size_limit; off is the original's 50): your club's squad may
    // hold more players (src/recomp_rt/win/squad_size.c).
    ['squad_size_limit', t('Squad size limit'), t('Your club only; a new game takes it and keeps it'),
      [['off', '50'], ['60', '60'], ['75', '75']], 'squad-size-limit'],
  ]],
  // Rule options (src/recomp_rt/win/rules_list.h): a new game takes them and keeps them.
  [t('Rules of a new game'), [
    // Every person of the database, also of the countries not chosen (src/recomp_rt/win/load_all.c). Everyone has it in the
    // game's Options box, Rules tab, so no early access. It stays with the device: such a game asks more of it.
    ['load_all_players', t('Load every player'), t("Also those of the countries you don't choose; larger saves, and a phone may not have the memory; a new game takes it and keeps it")],
    // The bench and the substitutes used, over the counts of the competition; it only adds (src/recomp_rt/win/substitutes_rule.c).
    ['substitutes', t('Substitutes'), t("Only adds to a competition's own numbers, 7 in every competition; a new game takes it and keeps it"),
      [['off', t('Off')], ['7', t('7 on the bench')], ['9_5', t('9 on the bench, 5 used')], ['9_5_not_england', t('9 and 5, not in England')], ['england', t('9 and 5 in England')], ['brazil', t('9 on the bench in Brazil')], ['italy', t('9 and 5 in Italy')], ['french_finals', t('9 and 5 in the French finals')], ['libertadores', t('9 in the Copa Libertadores')]], 'substitutes'],
    // A club registers 30 players for the three European club cups, not 25 (src/recomp_rt/win/european_squad.c).
    ['european_squad_30', t('30 players for European cups'), t('Off: 25, as the original; a new game takes it and keeps it'),
      null, 'european-squad-30'],
    // The most players of a national squad: 30, and 26 at a finals or for the B squad (src/recomp_rt/win/national_squads.c).
    ['bigger_national_squads', t('Bigger national squads'), t('30 players, 26 at a finals; a new game takes it and keeps it'),
      null, 'national-squads'],
    // Without the original's test at a bid of a Basque club (src/recomp_rt/win/basque_clubs.c).
    ['basque_clubs_any_player', t('Basque clubs sign any player'), t('Not only Basque players; a new game takes it and keeps it'),
      null, 'basque-any-player'],
    // The foreign limits of no country, of the EU, or of one country (src/recomp_rt/win/foreign_limits.c).
    ['no_foreign_limits_in', t('No foreign limits in'), t('The leagues of one country, or of the EU; a new game takes it and keeps it'),
      [['off', t('No country')], ['eu', t('The EU')], ['england', t('England')], ['poland', t('Poland')], ['portugal', t('Portugal')], ['turkey', t('Turkey')], ['usa', t('USA')]], 'foreign-limits-in'],
    // No nation's rules stop the end of a loan (src/recomp_rt/win/loans_end.c).
    ['loans_end_any_time', t('Loans can be ended at any time'), t('Off: France, Germany and three more have rules; a new game takes it and keeps it'),
      null, 'loans-end'],
    // On: the tactics screen without With Ball, Without Ball, Load and the presets (tools/recomp/restricted_tactics.py).
    // The third choice: no With Ball and Without Ball for anyone, and loading stays (src/recomp_rt/win/restricted_tactics.c).
    ['restricted_tactics', t('Restricted tactics'), t('No With Ball and Without Ball, no loaded tactics; a new game takes it and keeps it'),
      [['on', t('On')], ['off', t('Off')], ['positions_only', t('No positions for anyone')]], 'restricted-tactics', 2, null,
      { feature: 'tactics-positions-only', note: t('A new game takes it and keeps it'),
        info: [t('Off: tactics as they always were.'),
          t('On: you have no With Ball and Without Ball, and you cannot load tactics. Computer managers play as always.'),
          t('No positions for anyone: neither you nor computer managers have With Ball and Without Ball. You can still load your own tactics and the presets.'),
          t('Of a loaded tactic the formation, the arrows and the instructions count, its With Ball and Without Ball positions do not. Your file keeps them for other games.')] }],
    // The potential of a human manager at the first club (src/recomp_rt/win/manager_options.c).
    ['manager_potential_200', t("Your manager's potential is 200"), t('A better manager than the original normally gives you (up to 200, by chance); a new game takes it and keeps it'),
      null, 'manager-potential-200'],
    // The most that marking and positioning count in the match engine (src/recomp_rt/win/creativity_marking.c).
    ['marking_limit', t('Limit of marking and positioning'), t('In the match engine; a new game takes it and keeps it'),
      [['off', t('Off')], ['100', '100'], ['75', '75']], 'marking-limit'],
  ]],
];

// module(): the engine's Module; running(): the game runs (its options are read from settings.txt by then); log.
// onAccount(): the Account tab is chosen (account.js draws the account). access(): the early access of the game's options
// (loader.js featureAccess: { state, badge, locked }); joining(): a player who goes to become a Club Legend; onOption(name,
// value): a change the engine took, to keep for the player (gameoptions.js).
export function mountSettings({ module, running, log, onAccount = () => {}, access = () => ({ state: 'open', badge: '', locked: '' }),
  joining = () => {}, onOption = () => {}, onBackgrounds = () => {}, onPageKey = null, kept = () => ({}) }) {
  // kept(): the player's choices (gameoptions.js current), for the page's own options.
  // access(key): the early access of features.js key (the section's own without one).
  const OPEN = { state: 'open', badge: '', locked: '' };
  const accessOf = (key) => (key ? access(key) ?? OPEN : access());
  const dialog = $('account'), gameBox = $('settings-game'), patchBox = $('settings-patches');
  const boxes = [gameBox, patchBox];
  const held = new Set();                         // options changed here since the tab was last drawn
  const tabs = [...document.querySelectorAll('#settings-tabs [role="tab"]')];
  const visibleTabs = () => tabs.filter((b) => b.dataset.tab !== 'account' && getComputedStyle(b).display !== 'none');
  // Not released to this player (early.js isHidden): the row is not drawn; Patches goes with its last row, and the options of
  // the game with their own feature.
  const gone = (key) => Boolean(accessOf(key).hidden);
  const patchKeys = [...new Set(GROUPS().flatMap(([, rows]) => rows).map((r) => r[4]).filter(Boolean))];
  const patchTab = tabs.find((b) => b.dataset.tab === 'patches');
  function drawTabs() {
    patchTab.hidden = gone() || patchKeys.every(gone);
    if (patchTab.hidden && patchTab.getAttribute('aria-selected') === 'true') choose('options');
  }
  const show = (name) => {
    clearFind();
    choose(name);
    if (name === 'options' || name === 'patches') { held.clear(); drawGame(); } else { findRow.hidden = true; if (name === 'backgrounds') onBackgrounds(); else onAccount(); }
  };
  const choose = (name) => {
    dialog.dataset.view = name === 'account' ? 'account' : 'settings';
    dialog.setAttribute('aria-labelledby', name === 'account' ? 'account-title-account' : 'account-title');
    for (const b of tabs) {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      $(b.getAttribute('aria-controls')).hidden = !on;
      if (on) b.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });   // a phone: the chosen tab in view
    }
  };
  for (const b of tabs) b.onclick = () => show(b.dataset.tab);
  // Left and Right between the tabs: from a tab (it takes the focus) and from the dialog itself, which has the focus when it
  // opens (modal.js: no tab is outlined; it stays so). keyboard.js hands the keys of an open dialog to onPageKey.
  const tabKeys = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (dialog.dataset.view === 'account') return;                 // the Account view has no tabs
    const onDialog = e.target === dialog;
    if (!onDialog && !$('settings-tabs').contains(e.target)) return;
    const vt = visibleTabs(), i = vt.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const next = vt[(i + (e.key === 'ArrowRight' ? 1 : vt.length - 1)) % vt.length];
    e.preventDefault();
    show(next.dataset.tab);
    if (!onDialog) next.focus();
  };
  $('settings-tabs').addEventListener('keydown', tabKeys);
  dialog.addEventListener('keydown', (e) => { if (e.target === dialog) tabKeys(e); });
  onPageKey?.(tabKeys);

  const engine = () => {
    const M = module();
    return running() && typeof M?._rt_web_options === 'function' && typeof M.ccall === 'function' ? M : null;
  };
  function values(M) {
    const out = {};
    try {
      for (const line of String(M.ccall('rt_web_options', 'string', [], []) ?? '').split('\n')) {
        const k = line.indexOf('=');
        if (k > 0) out[line.slice(0, k)] = line.slice(k + 1);
      }
    } catch (e) { log(`page: settings: the game's options not read: ${e.message}`); }
    for (const id of PAGE_OPTIONS) out[id] = kept()[id] ?? DEFAULTS[id];
    return out;
  }
  // Each patch still in early access for this player is locked in the engine (rt_web_option_lock): at its default, out
  // of the game's own Options box; unlocked (a Club Legend now, or the period over), the player's value is back. The
  // engine makes the change when the game next waits for the player, as it does a change of an option.
  const lockedNow = new Map();
  function applyLocks() {
    const M = engine();
    if (M && typeof M._rt_web_rules_this_game === 'function') {
      const open = accessOf(RULES_THIS_GAME).state === 'locked' ? 0 : 1;
      try { M.ccall('rt_web_rules_this_game', 'number', ['number'], [open]); } catch (e) { log(`page: settings: ${e.message}`); }
    }
    if (!M || typeof M._rt_web_option_lock !== 'function') return;
    for (const [, rows] of GROUPS()) {
      for (const [id, , , , feature, , , more] of rows) {
        if (!feature || PAGE_OPTIONS.includes(id)) continue;
        const locked = accessOf(feature).state === 'locked' ? 1 : more && accessOf(more.feature).state === 'locked' ? 2 : 0;
        if (lockedNow.get(id) === locked) continue;
        let r = 0;
        try { r = M.ccall('rt_web_option_lock', 'number', ['string', 'number'], [id, locked]); } catch (e) { log(`page: settings: ${e.message}`); }
        if (r === 1) { lockedNow.set(id, locked); log(`page: settings: ${id} ${locked === 2 ? 'locked in part (early access)' : locked ? 'locked (early access)' : 'unlocked'}`); }
      }
    }
  }
  // Whether the game's Auto Save is off (Game Settings: Never): bit 0x2000 of the option word at 4 in game.cfg (read at 0x7616ae),
  // which the game writes on Ok of Game Settings (tried with the game: Every Week sets it, Never clears it). null: not known.
  function autoSaveOff() {
    try {
      const b = module().FS.readFile('/user/game.cfg');
      return b.length < 8 ? null : (b[5] & 0x20) === 0;
    } catch { return null; }
  }
  // The search over Options and Patches: every word in a row's label or note, or in the option's English name (the game's box
  // is in English in every language). For everyone from the start, no early access: it only finds what is there (the orchestrator,
  // 24 December 2026).
  const find = $('settings-find'), findRow = $('settings-find-row');
  const plain = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const asked = () => plain(find.value).split(/\s+/).filter(Boolean);
  const has = (text) => { const p = plain(text); return asked().every((w) => p.includes(w)); };
  let foundFrom = null;                            // the tab the search began on
  // The page's own settings (Language, Colours, Statistics …) are found as well; what a search leaves out is hidden by its class.
  const PAGE_ROWS = ['#settings-options > .lang-row', '#pinch-option', '#help-colours', '#snow-option', '#help-stats'].map((q) => document.querySelector(q)).filter(Boolean);
  function markPageRows() {
    const on = asked().length > 0;
    $('settings-options').classList.toggle('finding', on);
    for (const el of PAGE_ROWS) el.classList.toggle('found', on && has(el.querySelector('label, h3').textContent));
  }
  function clearFind() { find.value = ''; foundFrom = null; markPageRows(); }
  // Drawn again for the search: an open ⓘ closes, for its row may move, or go.
  function drawFound() { gameBox.innerHTML = patchBox.innerHTML = ''; infoRedrawn(); drawGame(); }
  find.addEventListener('input', () => {
    if (asked().length) {
      if (foundFrom === null) foundFrom = tabs.find((b) => b.getAttribute('aria-selected') === 'true')?.dataset.tab ?? 'options';
      if ($('settings-options').hidden) choose('options');
      markPageRows();
      drawFound();
    } else if (foundFrom !== null) { const back = foundFrom; clearFind(); choose(back); drawFound(); }
  });
  // Escape closes an open ⓘ first (info.js), then empties the search; the next one closes Settings, as ever.
  onPageKey?.((e) => {
    if (e.key !== 'Escape' || e.target !== find || !find.value) return;
    e.preventDefault();                            // the browser empties a search field by itself, with the bubble still open
    if (closeInfo()) return;
    find.value = '';
    find.dispatchEvent(new Event('input'));
  });
  // Options (the game's, in its groups) and Patches (the options this site added, one list), both from the engine.
  const drawGame = () => {
    drawTabs();
    applyLocks();
    findRow.hidden = !engine() || accessOf().state === 'locked';
    if (asked().length) { patchBox.innerHTML = ''; drawRows(gameBox, null); } else { drawRows(gameBox, false); drawRows(patchBox, true); }
    infoRedrawn();
  };
  // patches: the rows of Patches, those of Options, or null, the found ones of both.
  function drawRows(box, patches) {
    const a = accessOf();
    if (a.state === 'locked') { box.innerHTML = a.locked; return; }
    const badge = a.state === 'early' ? `<p class="small">${a.badge}</p>` : '';
    const M = engine();
    if (!M) {
      box.innerHTML = `${badge}<p class="small">${esc(t('Start the game to change its options. The game\'s own Options box has them too.'))}</p>`;
      return;
    }
    const v = values(M);
    // A redraw (a change, the language) replaces the rows: the focus goes back to the setting that had it.
    const had = box.contains(document.activeElement) ? document.activeElement.dataset.option : null;
    const finding = patches === null;
    const wanted = (r) => (finding ? has(`${r[1]} ${r[2]} ${r[0].replaceAll('_', ' ')}`) : Boolean(r[4]) === patches) && !(r[4] && (r[7] || !(r[5] > 0)) && gone(r[4]));
    const groups = GROUPS().map(([group, all]) => [group, all.filter((r) => r[0] in v && wanted(r))]).filter(([, rows]) => rows.length);
    if (finding && !groups.length && !PAGE_ROWS.some((el) => !el.hidden && el.classList.contains('found'))) {
      box.innerHTML = `<p class="small" role="status">${esc(t('No option found. Try one word of its name.'))}</p>`;
      return;
    }
    box.innerHTML = badge + groups.map(([group, rows]) => `${patches ? '' : `<h4>${esc(group)}</h4>`}${rows.map(([id, label, ownNote, choices, feature, open, ownInfo, more]) => {
      const own = feature ? accessOf(feature) : OPEN;
      const extra = more ? accessOf(more.feature) : own;
      const part = extra.state === 'locked' && open > 0 && (!more || own.state !== 'locked');   // the open choices, the locked line under them
      const note = more && !part ? more.note : ownNote, info = more && !part ? more.info : ownInfo;
      if (own.state === 'locked' && !part) return `<p class="row lang-row"><span>${esc(label)}</span></p>${own.locked}`;
      const opts = (choices ?? [['on', t('On')], ['off', t('Off')]]).slice(0, part ? open : undefined);
      // A value that waits (the player chose it as a Club Legend) runs as the last open one, here On for the pause and Off for
      // Restricted tactics (options_enum).
      const now = part && !opts.some(([w]) => w === v[id]) ? opts[opts.length - 1][0] : v[id];
      // A rule of a new game keeps its own note after a choice: it is the next new game that takes it.
      const rule = group === t('Rules of a new game') || id === 'squad_size_limit';
      const hint = held.has(id) && !rule && !AT_START.has(id) ? t('Applies when the game next waits for you') : note;
      const off = id === 'auto_save_own_file' && now === 'on' && autoSaveOff() === true
        ? `<p class="small" id="auto-save-off"><b>${esc(t("The game's Auto Save is off, so there is no second file yet. In the game: Game Options, Game Settings, Auto Save."))}</b></p>` : '';
      return `<p class="row lang-row"><label for="opt-${id}">${esc(label)}</label> <select id="opt-${id}" data-option="${id}">${opts.map(([w, text]) =>
        `<option value="${w}"${w === now ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>${info ? infoTag(id, t('What each choice does'), info) : ''}${own.badge || (part ? '' : extra.badge)}</p>${hint ? `<p class="small">${esc(hint)}</p>` : ''}${off}${part ? extra.locked : ''}`;
    }).join('')}`).join('');
    if (patches === false || (finding && has(`${t('Rules')} ${t('Rules of the game in play')} rules of the game in play`))) box.insertAdjacentHTML('beforeend', rulesRow());
    if (had) box.querySelector(`select[data-option="${had}"]`)?.focus();
  }
  // The rules of the game in play: where to change them, with the badge; the locked line in place of the words.
  function rulesRow() {
    const own = accessOf(RULES_THIS_GAME);
    const head = `<h4>${esc(t('Rules'))}</h4><p class="row lang-row" id="rules-this-game"><span>${esc(t('Rules of the game in play'))}</span>${own.state === 'locked' ? '' : own.badge}</p>`;
    if (own.hidden) return '';
    if (own.state === 'locked') return `<div data-feature="${RULES_THIS_GAME}">${head}${own.locked}</div>`;
    return `<div data-feature="${RULES_THIS_GAME}">${head}<p class="small">${esc(t("Six rules can change for the game you play, in the game's Options box, Rules tab."))}</p></div>`;
  }
  for (const box of boxes) box.addEventListener('click', (e) => {                // the locked line (early.js)
    if (e.target.closest('[data-early-signin]')) show('account');
    else if (e.target.closest('.early-join')) joining();
  });
  for (const box of boxes) box.addEventListener('change', (e) => {
    const s = e.target.closest('select[data-option]');
    const M = engine();
    if (!s || !M) return;
    if (PAGE_OPTIONS.includes(s.dataset.option)) { log(`page: settings: ${s.dataset.option} = ${s.value}`); onOption(s.dataset.option, s.value); drawGame(); return; }
    let taken = 0;
    try { taken = M.ccall('rt_web_option', 'number', ['string', 'string'], [s.dataset.option, s.value]); } catch (err) { log(`page: settings: ${err.message}`); }
    log(`page: settings: ${s.dataset.option} = ${s.value}${taken ? '' : ' not taken'}`);
    if (taken) { held.add(s.dataset.option); onOption(s.dataset.option, s.value); }   // kept for the player at once (gameoptions.js)
    drawGame();
  });
  onLanguage(() => { markPageRows(); if (dialog.open && (!$('settings-options').hidden || !$('settings-patches-panel').hidden)) drawGame(); });

  return {
    show,
    // An option's value in the running game ('hidden'); undefined while none runs.
    value(id) { const M = engine(); return M ? values(M)[id] : undefined; },
    // The game has started, or the account changed (signed in, a Club Legend now): the engine's locks and the open
    // tab of options follow.
    refresh() { drawTabs(); applyLocks(); if (dialog.open && (!$('settings-options').hidden || !$('settings-patches-panel').hidden)) drawGame(); },
    // Settings on a tab: 'options' (the gear), 'patches', 'backgrounds' or 'account' (account.js opens it so).
    open(tab = 'options') { show(tab); openModal(dialog); },
    // Settings, Options at one option's row (Help, Missing a player), with the focus; before the game runs it has no row.
    openOption(id) {
      this.open('options');
      const pick = document.getElementById(`opt-${id}`);
      pick?.scrollIntoView({ block: 'center' });
      pick?.focus({ preventScroll: true });
    },
    // Settings, Options at the Colours row (Help, Colours): the choice in view with the focus, or, while the colours
    // are someone else's early access, the access line (its first link, else the line itself).
    openColours() {
      this.open('options');
      const pick = $('help-colours-pick'), locked = $('help-colours-locked');
      let target = pick;
      if (pick.hidden) {
        target = locked.querySelector('a, button') ?? locked;
        if (target === locked) locked.tabIndex = -1;
      }
      $('help-colours').scrollIntoView({ block: 'center' });
      target.focus({ preventScroll: true });
    },
  };
}
