// What the page was doing, in Chrome's own crash report (docs/research/2026-12-26-stop-experiments.md, section 10, order 4): when a tab
// dies, Chrome sends the site a short report by itself (server.mjs /api/crash), and window.crashReport lets the page leave a word in it.
// Fixed words of this list only, with no id, no name and no save's name, for the report comes whatever the player answered about the
// statistics (privacy.html says so). A browser without window.crashReport: nothing happens. The server keeps these words and nothing else.
export const CRASH_WORDS = {
  open: 'the page was open, no game yet', files: 'getting the game\'s files', engine: 'starting the engine', stored: 'reading the stored saves at the start',
  cloud: 'sending or getting cloud saves', game: 'in the game', new: 'making a new game', load: 'opening a saved game', save: 'the game was saving',
  read: 'reading a stored save', hub: 'in Squad Hub', box: 'after an error box',
};
const own = (k) => typeof k === 'string' && Object.hasOwn(CRASH_WORDS, k);

// The word of a step of the visit (lastvisit.js), or null: it says nothing new. A step's text may hold a save's name; no part of it goes on.
export function wordOfStep(step) {
  const s = String(step);
  if (s === 'in the game') return 'game';
  if (/^(?:downloading|reading) the game files/.test(s)) return 'files';
  if (s === 'starting the engine') return 'engine';
  if (/^(?:Loading game data|Processing, Please Wait)/.test(s)) return 'load';
  if (/^(?:Initialising game data|Player Initialisation|Initialising Leagues|Creating Shortlists)/.test(s)) return 'new';
  if (/^getting .* from the cloud$|^sending saves to the cloud$/s.test(s)) return 'cloud';
  if (/^(?:in the editor on its own|adding leagues|Add leagues)/.test(s)) return 'hub';
  return null;
}
// The word of a phase of the start (loader.js dlNote) or of the memory breadcrumb (breadcrumb.js PHASES).
export const wordOfStart = (phase) => ({ 'vault open': 'stored', 'user folder read': 'stored', 'vault restore': 'stored', 'cloud saves': 'cloud' })[phase] ?? null;
export const wordOfPhase = (phase) => ({ saving: 'save', 'loading save': 'load', 'editor open': 'hub', 'editor writing': 'hub' })[phase] ?? null;

// api: window.crashReport. again: the page was loaded before in this tab.
export function createCrashWord({ api = globalThis.crashReport, again = false, after = (fn, ms) => setTimeout(fn, ms) } = {}) {
  let ready = false, base = 'open', phase = null, told = null;
  const jobs = [];                                   // { word } of what runs beside: two may overlap, and the end of one leaves the other's word
  const put = (key, value) => { try { api.set(key, value); } catch { /* it says nothing then */ } };
  const tell = () => {
    // A stored save being read goes before all. An upload can last minutes, so it is told only when the game does nothing else (review C580).
    const read = jobs.some((j) => j.word !== 'cloud'), idle = !phase && (base === 'open' || base === 'game');
    const word = read ? jobs.findLast((j) => j.word !== 'cloud').word : jobs.length && idle ? 'cloud' : phase ?? base;
    if (ready && word !== told) { told = word; put('doing', word); }
  };
  // Chrome takes words only once it has made room for them.
  if (typeof api?.initialize === 'function' && typeof api.set === 'function') {
    Promise.resolve().then(() => api.initialize(256)).then(() => { ready = true; put('load', again ? 'again' : 'first'); tell(); }, () => {});
  }
  const start = (word) => { const job = { word }; jobs.push(job); tell(); return () => { const i = jobs.indexOf(job); if (i >= 0) { jobs.splice(i, 1); tell(); } }; };
  return {
    say(word) { if (own(word)) { base = word; tell(); } },
    phase(word) { phase = own(word) ? word : null; tell(); },
    // While work (a promise) runs, and ms after it: a stored save comes as a Blob that is read a moment later.
    during(word, work, ms = 0) { const end = start(word), done = () => (ms ? after(end, ms) : end()); Promise.resolve(work).then(done, done); return work; },
  };
}

// Of a crash report's body, as Chrome sends it (crash_report_api): { doing?, load? }, each a word of the lists above, else left out.
export function crashWordsIn(body) {
  const w = body?.crash_report_api;
  if (!w || typeof w !== 'object') return {};
  return { ...(own(w.doing) ? { doing: w.doing } : {}), ...(w.load === 'first' || w.load === 'again' ? { load: w.load } : {}) };
}
// In words, for Admin: "opening a saved game, the page loaded again in the same tab".
export const crashWordText = ({ doing, load } = {}) => [own(doing) ? CRASH_WORDS[doing] : '', load === 'again' ? 'the page had been loaded again in the same tab' : ''].filter(Boolean).join(', ');
