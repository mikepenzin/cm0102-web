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
  'school_wonderkids', 'any_club_finances', 'manager_attributes', 'hidden_attributes',
  'all_jobs_together', 'chairman_attributes', 'board_allows_any_fee', 'contract_back', 'squad_size_limit', 'history_appearances', 'pause_minor_injury',
  'quick_result_button', 'auto_save_own_file', 'substitutes', 'european_squad_30', 'bigger_national_squads', 'basque_clubs_any_player', 'no_foreign_limits_in', 'loans_end_any_time', 'restricted_tactics', 'manager_potential_200', 'marking_limit', 'compare_without_asking', 'attribute_display', 'clear_future_line', 'more_offer_amounts', 'tactics_positions', 'middle_scores', 'no_price_complaints', 'any_squad_status', 'facilities_number',
  'side_bar_text', 'rating_colours', 'card_icons', 'assist_icons', 'star_players', 'position_colours', 'key_attributes', 'clean_sheets',
  'scout_rating', 'plan_injured', 'hide_grey', 'squad_columns', 'goal_difference'];
// Options that players had in the game's own box alone until 24 December 2026, with the engine's default in the browser
// (options.c). Every browser's settings.txt has a line for each, and most of those are only the default. So a default is no choice of
// the player's while nothing is kept: it is not sent, or the first device to start would turn off what the player has on elsewhere.
export const BOX_DEFAULTS = { side_bar_text: 'normal', rating_colours: 'off', card_icons: 'normal', assist_icons: 'off', star_players: 'off',
  position_colours: 'off', key_attributes: 'off', clean_sheets: 'off', scout_rating: 'off', plan_injured: 'off', hide_grey: 'off',
  squad_columns: 'two', goal_difference: 'off' };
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

// me(): the account as /api/me told it (account.js); save(changes): the account's write of these changes only, merged
// on the server (account.js setOptions, cloud.mjs setOptions), true when the server took them.
export function createOptionStore({ me, save, log = () => {} }) {
  const who = () => { const e = me()?.user?.email; return e ? String(e).toLowerCase() : null; };
  const ownOf = () => cleanOptions(me()?.user?.options);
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
    // Keep these choices (only those that differ from the current ones): signed out here, signed in in the account,
    // through this account's queue.
    keep(changes) {
      const now = store.current();
      const add = Object.fromEntries(Object.entries(cleanOptions(changes)).filter(([k, v]) => now[k] !== v && !(now[k] === undefined && BOX_DEFAULTS[k] === v)));
      if (!Object.keys(add).length) return chain;
      const w = who();
      if (!w) { writeJson(LOCAL, { ...readLocal(), ...add }); return chain; }
      writeJson(pendingKey(w), { ...readJson(pendingKey(w)), ...add });
      return store.flush();
    },
    // At the start, before the engine reads settings.txt: what this browser's file has of BOX_DEFAULTS' options and is kept
    // nowhere yet is taken over, so it stays and follows the player from now on.
    start(text) {
      store.signedIn();
      const file = optionsOfText(text), now = store.current();
      return store.keep(Object.fromEntries(Object.entries(file).filter(([k]) => k in BOX_DEFAULTS && now[k] === undefined)));
    },
    // settings.txt changed from before to after while the game runs (its own box, or Settings).
    changed(before, after) {
      const had = optionsOfText(before), has = optionsOfText(after);
      const made = Object.entries(has).filter(([k, v]) => had[k] !== undefined && had[k] !== v);
      if (!who() && made.length) { try { sessionStorage.setItem(TAB, JSON.stringify({ ...readTab(), ...Object.fromEntries(made) })); } catch { /* not kept */ } }
      return store.keep(has);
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
    // option made meanwhile stays). An account with none yet gets the browser's choices with it.
    flush() {
      chain = chain.then(async () => {
        const w = who();
        if (!w) return;
        const queued = readJson(pendingKey(w));
        const send = { ...(Object.keys(ownOf()).length ? {} : readLocal()), ...queued };
        if (!Object.keys(send).length) return;
        if (!(await save(send).catch(() => false))) { log(`page: game options: the account did not take ${Object.keys(queued).join(', ')}; sent again at the next start`); return; }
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
