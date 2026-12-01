// The game's options a player chose, kept with the player rather than in one browser's files (web/README.md,
// "Settings"): in the account when signed in (cloud.mjs, POST /api/account/options; /api/me says user.options), else in
// this browser (localStorage). Before the game starts the page writes them into settings.txt (withOptions), so the engine
// reads them as it reads the file; a change in Settings or in the game's own Options box is kept again (loader.js).
// The server imports the pure parts (KEPT_OPTIONS, cleanOptions): no i18n, no DOM here.

// The rows of Settings, Options (settings.js GROUPS) that follow the player. Display mode stays with the device (a phone
// may want Classic, a laptop Widescreen), as do Remember window and Save folder (not on the page).
export const KEPT_OPTIONS = ['sharp_picture', 'sound', 'attribute_colours', 'condition_colours', 'foreign_colours',
  'match_columns', 'attribute_groups', 'space_to_continue', 'shortcuts', 'clickable_names', 'squad_views',
  'full_player_search', 'faster_days', 'save_backups', 'changing_rules', 'squad_numbers_99', 'uncapped_attributes',
  'school_wonderkids'];
const VALUE = /^[a-z0-9_.]{1,20}$/;

// Only kept options, with values of the engine's words (on, off, …); anything else is dropped.
export function cleanOptions(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of KEPT_OPTIONS) if (typeof o[k] === 'string' && VALUE.test(o[k])) out[k] = o[k];
  return out;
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
const readLocal = () => { try { return cleanOptions(JSON.parse(localStorage.getItem(LOCAL) ?? '{}')); } catch { return {}; } };
const writeLocal = (o) => { try { localStorage.setItem(LOCAL, JSON.stringify(o)); return true; } catch { return false; } };

// me(): the account as /api/me told it (account.js); save(options): the account's write (account.js setOptions), true
// when the server took it.
export function createOptionStore({ me, save, log = () => {} }) {
  const signedIn = () => Boolean(me()?.user);
  return {
    // The player's choices: the account's when signed in (the browser's, the first time, until it has some).
    current() {
      if (!signedIn()) return readLocal();
      const own = cleanOptions(me().user.options);
      return Object.keys(own).length ? own : readLocal();
    },
    // Keep these choices: in the account when signed in (its first choices start from the browser's), else here.
    async keep(changes) {
      const add = cleanOptions(changes), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      if (signedIn()) {
        const own = cleanOptions(me().user.options), next = { ...(Object.keys(own).length ? own : readLocal()), ...add };
        if (Object.keys(own).length && same(next, own)) return;
        if (await save(next)) { log(`page: game options kept in the account (${Object.keys(add).join(', ')})`); return; }
        log('page: game options: the account did not take them; kept in this browser');
      }
      const local = readLocal(), next = { ...local, ...add };
      if (!same(next, local)) writeLocal(next);
    },
  };
}
