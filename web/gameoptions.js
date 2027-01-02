// The game's options a player chose, kept with the player rather than in one browser's files (web/README.md,
// "Settings"): in the account when signed in (cloud.mjs, POST /api/account/options; /api/me says user.options), else in
// this browser (localStorage). Before the game starts the page writes them into settings.txt (withOptions), so the engine
// reads them as it reads the file; a change in Settings or in the game's own Options box is kept again (loader.js).
// The server imports the pure parts (KEPT_OPTIONS, cleanOptions): no i18n, no DOM here.

// The rows of Settings, Options (settings.js GROUPS) that follow the player. Display mode and Text size stay with the device (a
// phone may want Classic or Large, a laptop Widescreen and Normal), so does Load every player (a far larger game than a phone may
// bear), as do Remember window and Save folder (not on the page).
export const KEPT_OPTIONS = ['sharp_picture', 'sound', 'attribute_colours', 'condition_colours', 'foreign_colours',
  'match_columns', 'attribute_groups', 'space_to_continue', 'shortcuts', 'clickable_names', 'squad_views',
  'full_player_search', 'faster_days', 'save_backups', 'changing_rules', 'squad_numbers_99', 'uncapped_attributes',
  'school_wonderkids', 'no_club_best', 'any_club_finances', 'manager_attributes', 'hidden_attributes',
  'all_jobs_together', 'chairman_attributes', 'board_allows_any_fee', 'contract_back', 'squad_size_limit', 'history_appearances', 'pause_minor_injury',
  'quick_result_button', 'auto_save_own_file', 'substitutes', 'european_squad_30', 'bigger_national_squads', 'basque_clubs_any_player', 'no_foreign_limits_in', 'loans_end_any_time', 'restricted_tactics', 'manager_potential_200', 'marking_limit', 'compare_without_asking', 'attribute_display', 'clear_future_line', 'more_offer_amounts', 'tactics_positions', 'middle_scores', 'no_price_complaints', 'keep_notes', 'no_bids_on_loan', 'any_squad_status', 'facilities_number',
  'side_bar_text', 'rating_colours', 'card_icons', 'assist_icons', 'star_players', 'position_colours', 'key_attributes', 'clean_sheets',
  'scout_rating', 'plan_injured', 'hide_grey', 'squad_columns', 'goal_difference', 'match_view', 'squad_selection_presets'];
// Of these, the page's own: the engine does not know them, so they are in no settings.txt (matchview.js reads match_view).
export const PAGE_OPTIONS = ['match_view'];
// The engine's defaults of these in the browser (options.c, rules_list.h: a rule is off). Every browser's settings.txt has a line for
// each option, which the game writes itself at its start: such a line is no choice of the player's.
const DEFAULT_ON = ['sharp_picture', 'sound', 'condition_colours', 'foreign_colours', 'match_columns', 'attribute_groups', 'space_to_continue', 'shortcuts', 'clickable_names', 'squad_views', 'faster_days', 'save_backups', 'changing_rules', 'quick_result_button', 'squad_selection_presets'];
export const DEFAULTS = Object.fromEntries(KEPT_OPTIONS.map((k) => [k, DEFAULT_ON.includes(k) ? 'on' : 'off']));
Object.assign(DEFAULTS, { attribute_colours: 'bosman', history_appearances: 'split', attribute_display: 'numbers', side_bar_text: 'normal', card_icons: 'normal', squad_columns: 'two' });
const VALUE = /^[a-z0-9_.]{1,20}$/;

// Only kept options, with values of the engine's words (on, off, …); anything else is dropped.
export function cleanOptions(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of KEPT_OPTIONS) if (typeof o[k] === 'string' && VALUE.test(o[k])) out[k] = o[k];
  return out;
}

// What the account record keeps at a write: also an option this server does not know. The main site and the preview share the accounts,
// and the preview's page may keep an option that the main site's server has not heard of yet; a write there must not lose it.
export function storedOptions(o) {
  const all = o && typeof o === 'object' ? Object.entries(o) : [];
  return Object.fromEntries(all.filter(([k, v]) => /^[a-z0-9_]{1,40}$/.test(k) && typeof v === 'string' && VALUE.test(v)).slice(0, 200));
}

// settings.txt with these options' lines set (the player's other lines and comments kept; a missing line added).
export function withOptions(text, options) {
  let out = typeof text === 'string' ? text : '';
  for (const [k, v] of Object.entries(cleanOptions(options))) {
    if (PAGE_OPTIONS.includes(k)) continue;
    const re = new RegExp(`^[ \\t]*${k}[ \\t]*=.*$`, 'm');
    out = re.test(out) ? out.replace(re, `${k} = ${v}`) : `${out}${out && !out.endsWith('\n') ? '\n' : ''}${k} = ${v}\n`;
  }
  return out;
}

// The settings file's own values of the kept options (the game's box writes them there).
export function optionsOfText(text) {
  const out = {};
  for (const line of String(text ?? '').split('\n')) {
    const m = /^[ \t]*([a-z0-9_]+)[ \t]*=[ \t]*([^#\s]*)/.exec(line);
    if (m && KEPT_OPTIONS.includes(m[1])) out[m[1]] = m[2];
  }
  return cleanOptions(out);
}

const LOCAL = 'cm0102-game-options';
const readJson = (key) => { try { return cleanOptions(JSON.parse(localStorage.getItem(key) ?? '{}')); } catch { return {}; } };
const writeJson = (key, o) => { try { localStorage.setItem(key, JSON.stringify(o)); return true; } catch { return false; } };
const readLocal = () => readJson(LOCAL);
// What the player changed in this tab while signed out: it goes to the account that signs in here, over an older value there.
const TAB = 'cm0102-game-options-tab';
const readTab = () => { try { return cleanOptions(JSON.parse(sessionStorage.getItem(TAB) ?? '{}')); } catch { return {}; } };
// The changes an account has not taken yet (the server did not answer): this account's own queue in this browser, so
// another account signed in here does not get them. Read at the start (current) and sent again (flush).
const pendingKey = (who) => `${LOCAL}-pending:${who}`;

// me(): the account as /api/me told it (account.js), which may be older than what another device wrote since; so only what the player
// changed here is sent as a change. save(changes, fill): the account's write of these changes only, merged on the server
// (account.js setOptions, cloud.mjs setOptions), true when the server took them; fill counts only where the account has nothing.
export function createOptionStore({ me, save, log = () => {} }) {
  const who = () => { const e = me()?.user?.email; return e ? String(e).toLowerCase() : null; };
  const ownOf = () => cleanOptions(me()?.user?.options);
  const told = {};                                 // Settings' changes that settings.txt does not have yet
  let chain = Promise.resolve();
  const store = {
    // The player's choices: signed out this browser's; signed in the account's (the browser's while it has none), with
    // the changes it has not taken yet over them.
    current() {
      const w = who();
      if (!w) return readLocal();
      const own = ownOf();
      return { ...(Object.keys(own).length ? own : readLocal()), ...readJson(pendingKey(w)) };
    },
    // Keep what the player chose (only what differs from the current choices), never a whole file: signed out here, signed in in the
    // account, through this account's queue.
    keep(changes) {
      const now = store.current(), chose = cleanOptions(changes), w = who();
      if (!w && Object.keys(chose).length) { try { sessionStorage.setItem(TAB, JSON.stringify({ ...readTab(), ...chose })); } catch { /* not kept */ } }
      const add = Object.fromEntries(Object.entries(chose).filter(([k, v]) => now[k] !== v));
      if (!Object.keys(add).length) return chain;
      if (!w) { writeJson(LOCAL, { ...readLocal(), ...add }); return chain; }
      writeJson(pendingKey(w), { ...readJson(pendingKey(w)), ...add });
      return store.flush();
    },
    // A row of Settings: kept at once. The engine writes settings.txt later, when the game next waits (changed): not sent again then,
    // over what another device may have chosen meanwhile.
    chosen(name, value) { told[name] = value; return store.keep({ [name]: value }); },
    // settings.txt changed from before to after while the game runs: the lines that differ are the player's changes. A line that was
    // not there counts against the engine's default, which the game writes itself.
    changed(before, after) {
      const had = { ...DEFAULTS, ...optionsOfText(before) };
      const made = Object.entries(optionsOfText(after)).filter(([k, v]) => had[k] !== v).filter(([k, v]) => { const same = told[k] === v; delete told[k]; return !same; });
      return store.keep(Object.fromEntries(made));
    },
    // At the start, before the engine reads settings.txt: what this browser's file has other than the engine's defaults, and is kept
    // nowhere yet, is taken over: from before these options were kept, or dropped from the account by an older server. In the account
    // only where it still has nothing. Not save_backups: the page itself turns it off once in every browser (saves.js backupsOffOnce).
    start(text) {
      if (!me()) return chain;                     // no answer of the server: signed in or out is not known (signed out is { user: null })
      store.signedIn();
      const now = store.current();
      const mine = Object.fromEntries(Object.entries(optionsOfText(text)).filter(([k, v]) => now[k] === undefined && DEFAULTS[k] !== v && k !== 'save_backups'));
      if (!who()) { if (Object.keys(mine).length) writeJson(LOCAL, { ...readLocal(), ...mine }); return chain; }
      return store.flush(mine);
    },
    // An account is signed in now: the changes of this tab while signed out go to it.
    signedIn() {
      const w = who(), made = readTab();
      if (!w || !Object.keys(made).length) return chain;
      try { sessionStorage.removeItem(TAB); } catch { return chain; }
      writeJson(pendingKey(w), { ...readJson(pendingKey(w)), ...made });
      return store.flush();
    },
    // Send this account's queue, one write at a time; what the server took leaves the queue (a newer change of the same
    // option made meanwhile stays). An account with none yet gets the browser's choices too, and fill (start) goes with it: both only where the
    // account has nothing, for another device may have written since /api/me.
    flush(fill = {}) {
      chain = chain.then(async () => {
        const w = who();
        if (!w) return;
        const queued = readJson(pendingKey(w));
        const first = { ...fill, ...(Object.keys(ownOf()).length ? {} : readLocal()) }, send = { ...first, ...queued };
        if (!Object.keys(send).length) return;
        if (!(await save(queued, first).catch(() => false))) { log(`page: game options: the account did not take ${Object.keys(send).join(', ')}; sent again at the next start`); return; }
        const left = readJson(pendingKey(w));
        for (const [k, v] of Object.entries(queued)) if (left[k] === v) delete left[k];
        writeJson(pendingKey(w), left);
        log(`page: game options kept in the account (${Object.keys(send).join(', ')})`);
      });
      return chain;
    },
  };
  return store;
}
