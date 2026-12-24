// Add leagues to a career (features.js 'add-leagues'): what the page hands to its screen (web/app/src/leagues). The work itself, leaguesadd.js and the
// modules it needs, is fetched when it is first asked for.
export const KEY = 'add-leagues';

// The browsers it was measured in: Chrome, Edge and Firefox on a computer. Any other gets one line in the screen's place.
export function fits(nav = navigator) {
  const ua = nav.userAgent ?? '', computer = !/Android|iPhone|iPad|iPod|Mobile/.test(ua) && !(/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  return computer && /\b(Chrome|Chromium|Edg|Firefox)\//.test(ua);
}

// The name of the new save beside the old one: "Arsenal.sav" gives "Arsenal more leagues.sav", then "Arsenal more leagues 2.sav".
export function newName(name, taken) {
  const base = name.replace(/\.sav$/i, ''), used = new Set(taken.map((n) => n.toLowerCase()));
  for (let k = 1; ; k++) { const n = `${base} more leagues${k > 1 ? ` ${k}` : ''}.sav`; if (!used.has(n.toLowerCase())) return n; }
}

// saves(): the names of the saves, the newest first; read(name): a save as a Blob; data(file): the bytes of a file of the original's Data folder; engine():
// { info, chosen }; store(name, bytes): the new save into this browser, null or why not; playing(): a game is in play; show(): Saved games;
// said(err): its sentence in the page's language.
export function createLeagues({ saves, read, data, engine, store, playing, show, said, log, load = () => import('./leaguesadd.js') }) {
  let database = null;
  const base = async ({ DATABASE_PARTS }) => (database ??= Object.fromEntries(await Promise.all(DATABASE_PARTS.map(async (n) => [n, await data(n)]))));
  const why = (err) => { for (const l of (err?.log ?? []).slice(-12)) log(`page: leagues: ${l}`); return err; };
  return {
    fits: fits(), playing, saves, show, said,
    newName: (name) => newName(name, saves()),
    async look(name) { const m = await load(); return m.careerIn(await read(name), await base(m)); },
    // The save with these nations' leagues beside it: its name. Throws; an error with key and vars is a sentence for the player.
    async add(name, names, { onStep, stop }) {
      const m = await load(), t0 = Date.now(), secs = () => ((Date.now() - t0) / 1000).toFixed(1);
      log(`page: leagues: ${names.join(', ')} to ${name}`);
      try {
        const { bytes, made } = await m.addTo({ blob: await read(name), names, database: await base(m), ...await engine(), stop,
          onStep: (s) => { log(`page: leagues: ${s}, after ${secs()} s`); onStep(s); } });
        if (stop?.aborted) throw new Error('stopped');
        const to = newName(name, saves()), no = await store(to, bytes);
        if (no) throw Object.assign(new Error(no.message), { key: no.key, vars: no.vars });
        log(`page: leagues: ${to} made in ${secs()} s: ${made.clubs} clubs, ${made.people} people`);
        return to;
      } catch (err) { log(`page: leagues: ${stop?.aborted ? 'stopped' : `not made: ${err?.message ?? err}`}, after ${secs()} s`); throw why(err); }
    },
  };
}
