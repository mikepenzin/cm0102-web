// The colours of the attribute numbers, from Help: green for the best (the game's own) or red for the best (players
// asked for it turned round). One choice for the game and for Squad Hub (editor.js coloursHtml), kept in this browser
// under the key of Squad Hub's. The game gets it at each start and at each change (rt_web_attribute_scheme, columns.c:
// the running game only, no file written), and paints the numbers so from the next screen it opens. A feature in early
// access (features.js 'game-colours'), as the other features: a player who has it not yet sees the locked line (early.js:
// who has it and from when, Sign in and Become a Club Legend) in place of the choice, and the game keeps its green.
import { onLanguage } from './i18n.js';

const $ = (id) => document.getElementById(id);

export const COLOURS_KEY = 'cm0102-attribute-colours';
export const coloursChoice = () => { try { return localStorage.getItem(COLOURS_KEY) === 'red' ? 'red' : 'green'; } catch { return 'green'; } };

// module(): the engine's Module; access(): { state 'open' | 'early' | 'locked', badge, locked } (loader.js
// featureAccess); signIn(): the account's way in; joining(): a player who goes to become a Club Legend (the page then
// waits for the membership, account.waitForLegend).
export function mountGameColours({ module, access, log, signIn = () => {}, joining = () => {} }) {
  const box = $('help-colours'), select = $('help-colours-pick'), badge = $('help-colours-badge'), lockedBox = $('help-colours-locked');
  let given = null;
  const give = () => {
    const M = module();
    if (typeof M?._rt_web_attribute_scheme !== 'function' || typeof M.ccall !== 'function') return;
    const scheme = access().state === 'locked' ? 'green' : coloursChoice();
    if (scheme === given) return;
    if (M.ccall('rt_web_attribute_scheme', 'number', ['string'], [scheme]) === 1) given = scheme;
    else log(`page: the game did not take the attribute colours ${scheme}`);
  };
  const draw = () => {
    const a = access(), locked = a.state === 'locked';
    box.hidden = false;
    select.hidden = locked;
    select.value = coloursChoice();
    badge.innerHTML = locked ? '' : a.badge ?? '';
    lockedBox.hidden = !locked;
    lockedBox.innerHTML = locked ? a.locked ?? '' : '';
    give();
  };
  lockedBox.addEventListener('click', (e) => {
    if (e.target.closest('[data-early-signin]')) { box.closest('dialog')?.close(); signIn(); }
    else if (e.target.closest('.early-join')) joining();       // the link opens the membership page in a new tab
  });
  select.addEventListener('change', () => {
    try { localStorage.setItem(COLOURS_KEY, select.value === 'red' ? 'red' : 'green'); } catch { /* this visit only */ }
    give();
  });
  draw();
  onLanguage(draw);                                         // the locked line's words and date
  return { refresh: draw };
}
