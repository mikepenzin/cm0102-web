// After the game stopped on the screen (web/README.md, "The newest save after a stop"): the next start says which save is the
// newest and from when, with a button that opens it as Play in Saved games does. A card over the game's start screen, one of
// cards.js, not a line of the start box: only then are the browser's saves and the cloud's read, and a returning player has no
// start box. features.js 'stop-save', Club Legends first. No cause is named: the page does not know it.
// Unlike the other features it has no locked line: who does not have it yet sees nothing, for that line would be an offer to
// join right after the game crashed.
import { SAVE_HEADER, saveProblem } from './saves.js';
import { language, onLanguage, t } from './i18n.js';

export const STOP_SAVE_KEY = 'stop-save';

// Whether the last visit (lastvisit.js takeLastStop) ended while the game ran on the screen, as its mark and its last note both
// say. Any doubt is no: a visit without a note, one that was away or closed, a start that had not come to the game.
export const stoppedInGame = (stop) => Boolean(stop?.game && stop.here && !stop.away && !stop.closed);

// The newest save that reads, or null: none, or an older one than another place has. there: the time of the newest save in
// the cloud or on its way there (account.js newest), 0 where there is no cloud, null when that is not known.
export async function newestSave({ saves, read, there }) {
  if (there === null) return null;
  for (const f of [...saves].sort((a, b) => b.mtime - a.mtime)) {
    if (there > +f.mtime + 2000) return null;           // as planSync: two times of one save agree within 2 s
    try {
      const blob = await read(f);
      if (!saveProblem(new Uint8Array(await blob.slice(0, SAVE_HEADER).arrayBuffer()), blob.size)) return f;
    } catch { /* not read: the one before it */ }
  }
  return null;
}

export function savedWhen(date, now = new Date(), locale = language() === 'en' ? undefined : language()) {
  const time = date.toLocaleTimeString(locale, { timeStyle: 'short' }), day = date.toDateString();
  if (day === now.toDateString()) return t('today {time}', { time });
  if (day === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return t('yesterday {time}', { time });
  return date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

// card: its element; saves(), read(f), there(): as newestSave; auto(f): made by the game's Auto Save; access(): the feature's
// state (loader.js featureAccess); over(): a game is in play, or none runs here any more; waits(): another message comes first;
// typing(): an entry of the game takes keys; play(name): Play, true when it is on its way. Returns { draw }, for a change of account.
export function mountStopSave({ card, saves, read, there, auto, access, over, waits, typing, play, onClose = () => {}, log = () => {} }) {
  let offer = null, of = null, closed = false, focused = false, timer = 0, drawn = '';
  const [text, open, close, badge] = ['[data-text]', '[data-open]', '[data-close]', '[data-badge]'].map((s) => card.querySelector(s));
  function draw() {
    const a = access(), on = !closed && Boolean(offer) && a.state !== 'locked' && !waits();
    if (on) {
      const vars = { name: offer.name, when: savedWhen(offer.mtime) };
      const says = auto(offer) ? t('The game stopped last time. Your newest save is the Auto Save {name}, from {when}.', vars)
        : t('The game stopped last time. Your newest save is {name}, from {when}.', vars);
      const now = JSON.stringify([says, a.badge]);
      if (now !== drawn) {                              // only a change: a screen reader reads the card again at each write
        drawn = now;
        text.textContent = says;
        badge.innerHTML = a.badge;
      }
    }
    if (card.hidden === on) card.hidden = !on;
  }
  function end() {
    if (closed) return;
    const had = card.contains(document.activeElement);
    closed = true;
    clearInterval(timer);
    draw();
    if (had) onClose();
  }
  // Each second until it is closed: a save that came, changed or went, or the cloud's answer, may make another one the newest.
  async function look() {
    if (over()) { end(); return; }
    // No read of a save for a player who does not get the card: on Chromium one soon after the start can end the tab (review C582).
    if (access().state === 'locked') { draw(); return; }
    const list = saves(), cloud = there(), now = `${cloud}|${list.map((f) => `${f.name}:${f.size}:${+f.mtime}`).join('|')}`;
    if (now !== of) {
      of = now;
      const found = await newestSave({ saves: list, read, there: cloud });
      if (of !== now || closed) return;
      if (found && !offer) log('page: the game stopped last time: the newest save is offered');
      offer = found;
    }
    draw();
    // Once, when it is on the screen and nobody types (review C583): Tab then goes to its buttons, and a screen reader reads it.
    if (!focused && card.getClientRects().length && !typing() && !document.activeElement?.closest('input, textarea') && !document.querySelector('dialog[open]')) { focused = true; card.focus({ preventScroll: true }); }
  }
  open.onclick = () => { if (offer && play(offer.name)) end(); };
  close.onclick = end;
  onLanguage(draw);
  timer = setInterval(look, 1000);
  look();
  return { draw };
}
