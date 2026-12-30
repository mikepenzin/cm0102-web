// Add leagues to a career (features.js 'add-leagues'): what the page hands to its screen (web/app/src/leagues). The work itself, leaguesadd.js and the
// modules it needs, is fetched when it is first asked for.
import { WHY, whyNot } from './notkept.js';

export const KEY = 'add-leagues';

// On a phone (the owner's test, December 2026): the game's own engine beside the work is more than a phone's tab holds, so the page loads again with
// this window only (bigset.js askAlone), and the work takes two countries at a time. Behind a switch of the preview: ?leagues=phone in its
// address turns it on in this browser, ?leagues=off turns it off. Never on the main site.
export const PHONE_KEY = 'cm0102-leagues-phone', PHONE_MOST = 2;
export function phoneTest({ search, channel, storage }) {
  if (channel !== 'preview') return false;
  const said = new URLSearchParams(search).get('leagues');
  try { if (said === 'phone') storage.setItem(PHONE_KEY, '1'); else if (said === 'off') storage.removeItem(PHONE_KEY); return storage.getItem(PHONE_KEY) === '1'; } catch { return said === 'phone'; }
}

// What a phone is making (the tab's storage): off when the work ends in any way the page can tell of. Still there at the next load of the tab, the phone
// closed the page in the middle: { save, countries }, read once, and not after WORK_MS.
export const WORK_KEY = 'cm0102-leagues-work', WORK_MS = 30 * 60000;
export function takeWork(storage, now = Date.now()) {
  let w = null;
  try { w = JSON.parse(storage?.getItem(WORK_KEY) ?? 'null'); storage?.removeItem(WORK_KEY); } catch { /* none */ }
  return typeof w?.save === 'string' && Array.isArray(w.countries) && now - w.at >= 0 && now - w.at < WORK_MS ? { save: w.save, countries: w.countries } : null;
}

// The screen on while the work runs, asked again each time the page is back in view: the function that lets it go.
export function screenOn(log = () => {}, { wakeLock = globalThis.navigator?.wakeLock, doc = document } = {}) {
  let lock = null, over = false;
  const ask = () => { if (!doc.hidden && !over) wakeLock?.request('screen').then((l) => { if (over) l.release(); else lock = l; }, (e) => log(`page: leagues: the screen may go off (${e?.name ?? e})`)); };
  if (!wakeLock) log('page: leagues: this browser cannot keep the screen on');
  doc.addEventListener('visibilitychange', ask); ask();
  return () => { over = true; doc.removeEventListener('visibilitychange', ask); lock?.release().catch(() => {}); };
}

// The browsers it is open in: Chrome, Edge and Firefox on a computer. Firefox from the oldest it was tried in; the merge's module worker needs 114. Any other gets one line in the screen's place.
const FIREFOX_FROM = 115;
// phone: 'iPhone', 'iPad' or 'Android' with the test switch on.
export function fits(nav = navigator, phone = null) {
  if (phone) return true;
  const ua = nav.userAgent ?? '', computer = !/Android|iPhone|iPad|iPod|Mobile/.test(ua) && !(/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  return computer && (/\b(Chrome|Chromium|Edg)\//.test(ua) || Number(/\bFirefox\/(\d+)/.exec(ua)?.[1]) >= FIREFOX_FROM);
}

// Why the work stopped, where it is not the save's fault: the browser had no memory for a second engine, or a file did not come.
const REASONS = [
  [/memory|allocat|OOM|Array buffer/i, "This browser did not have enough memory for it. Close other tabs and programs, load this page again and try once more, with fewer countries if it happens again."],
  [/HTTP \d|failed to fetch|NetworkError|Load failed|did not start/i, "A part of the game did not come from the site. Check your connection and try again."],
];
// The phone closed the page in the middle, or stopped it while it was out of view.
export const CUT = { key: 'The work was interrupted: this page has to stay open, with the screen on, until the new save is ready. Try again, with one country if it happens again.', vars: {} };
export const reason = (err) => { const key = REASONS.find(([said]) => said.test(err?.message ?? ''))?.[1]; return key ? { key, vars: {} } : {}; };

// The name of the new save beside the old one: "Arsenal.sav" gives "Arsenal more leagues.sav", then "Arsenal more leagues 2.sav".
export function newName(name, taken) {
  const base = name.replace(/\.sav$/i, ''), used = new Set(taken.map((n) => n.toLowerCase()));
  for (let k = 1; ; k++) { const n = `${base} more leagues${k > 1 ? ` ${k}` : ''}.sav`; if (!used.has(n.toLowerCase())) return n; }
}

// saves(): the names of the saves, the newest first; read(name): a save as a Blob; data(file): the bytes of a file of the original's Data folder; engine():
// { info, chosen }; store(name, bytes): the new save into this browser under that name, or a free one like it: { name, why: null or why not }; playing(): a game is in play; show(): Saved games;
// phone, with the test switch on (else null): { alone: this visit is the window on its own, cut: takeWork's, storage: the tab's, open(): loads the page again for it, game(): back to the game, step(s): for the mark of the visit (null: the work has ended), awake(log) }.
// close(): the window; download(name, bytes): the new save as a download; said(err): its sentence in the page's language.
export function createLeagues({ saves, read, data, engine, store, playing, show, close, download, said, log, phone = null, load = () => import('./leaguesadd.js') }) {
  let database = null;
  const base = async ({ DATABASE_PARTS }) => (database ??= Object.fromEntries(await Promise.all(DATABASE_PARTS.map(async (n) => [n, await data(n)]))));
  const why = (err) => { for (const l of (err?.log ?? []).slice(-12)) log(`page: leagues: ${l}`); return err?.key ? err : Object.assign(err, reason(err)); };
  return {
    fits: fits(navigator, phone), phone: phone && { most: PHONE_MOST, ...phone }, playing, saves, show, close, said,
    newName: (name) => newName(name, saves()),
    async look(name) { const m = await load(); return m.careerIn(await read(name), await base(m)); },
    // The save with these nations' leagues beside it: its name. Throws; an error with key and vars is a sentence for the player.
    async add(name, names, { onStep, stop }) {
      const m = await load(), t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(1);
      log(`page: leagues: ${names.join(', ')} to ${name}`);
      let away = 0;
      const off = phone ? (phone.awake ?? screenOn)(log) : () => {}, hid = () => { if (document.hidden) away++; log(`page: leagues: the page ${document.hidden ? 'went out of view' : 'is back in view'}, after ${secs()} s`); };
      if (phone) { try { phone.storage.setItem(WORK_KEY, JSON.stringify({ save: name, countries: names, at: (phone.now ?? Date.now)() })); } catch { /* the next load cannot tell */ } globalThis.document?.addEventListener('visibilitychange', hid); }
      try {
        const { bytes, made, added } = await m.addTo({ blob: await read(name), names, database: await base(m), ...await engine(), stop,
          onStep: (s) => { log(`page: leagues: ${s}, after ${secs()} s`); phone?.step?.(s); onStep(s); } });
        if (stop?.aborted) throw new Error('stopped');
        const { name: to, why: no } = await store(newName(name, saves()), bytes).catch((err) => ({ name: newName(name, saves()), why: err }));
        if (no) throw Object.assign(new Error(no.message ?? String(no)), { key: no.key ?? WHY[whyNot(no)].key, vars: no.vars ?? {}, download: () => download(to, bytes) });
        log(`page: leagues: ${to} made in ${secs()} s: ${made.clubs} clubs, ${made.people} people`);
        return { name: to, added };
      } catch (err) { log(`page: leagues: ${stop?.aborted ? 'stopped' : `not made: ${err?.message ?? err}`}, after ${secs()} s`); const said = why(err); throw away && !said?.key ? Object.assign(said, CUT) : said; }
      finally { off(); if (phone) { phone.step?.(null); globalThis.document?.removeEventListener('visibilitychange', hid); try { phone.storage.removeItem(WORK_KEY); } catch { /* none */ } } }
    },
  };
}
