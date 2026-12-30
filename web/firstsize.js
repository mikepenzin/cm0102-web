// The Database size of a player's first start, by the kind of device: the one place to change it. The game's own box of a
// first start (Game Settings) shows it, and the player can choose another there. A game.cfg of the player's goes over it
// (src/recomp_rt/win/first_database.c), so nobody who has started before notices a change here. Each value: 'minimum',
// 'normal' or 'maximum'. Why Normal, and what each costs: docs/research/2026-12-24-first-start-database.md.
// A change here changes a sentence of Help too ("Missing a player?", web/index.html).
export const FIRST_SIZE = {
  computer: 'normal',
  phone: 'normal',                                     // a phone or a tablet
  weak: 'normal',                                      // a computer with little memory, or one that refused the engine its memory
};
export const LITTLE_MEMORY_GB = 4;                     // navigator.deviceMemory (Chrome, Edge): this much or less

// The kind of device. apple: loader.js appleMobile (an iPad asks as a Mac with a touch screen), or null. refused: the
// browser refused this page the engine's memory, now or before.
export function deviceKind({ ua = '', apple = null, memory, refused = false } = {}) {
  if (apple || /Android|iPhone|iPad|iPod/.test(ua)) return 'phone';
  return refused || (typeof memory === 'number' && memory > 0 && memory <= LITTLE_MEMORY_GB) ? 'weak' : 'computer';
}
export const firstSize = (device, sizes = FIRST_SIZE) => sizes[deviceKind(device)];
