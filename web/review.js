// Season review (docs/superpowers/specs/2026-12-03-season-review-design.md): one finished season of a saved game's
// human manager on one page, and a picture of it to share. Read only: the save never changes. The facts come from
// career.js. The window itself is an Angular screen, web/app/src/review/, in the dialog #review; here is what the page needs
// without it: which saves have a season to review, the texts and the picture that are shared (a canvas of 1200 x 675, the
// size Reddit, Discord and X show whole), and what the screen reads. A feature in early access (features.js 'season-review').
import { hasSeasonReview, openCareer } from './career.js';
import { language, onLanguage, t, tn } from './i18n.js';
import { createSharer, font, MARGIN, PICTURE, pictureFoot, pictureGround, pictureTrophies, SITE_URL } from './sharing.js';

// The drawings of the trophies, in Season review and in Careers (web/app/src/trophies.ts). artOnItsWay: at the press that opens
// one of them for this player, together with the screen's own files; whether it fails is the screen's to see.
// A try after a failure asks at another address: Safari never asks again for a script whose import failed, for as long as the
// page lives (appscreens.js), and CI's Chromium did not either. A connection that stalls gives neither an answer nor an error:
// after ART_MS it counts as failed, and what comes later is there for the next one that asks.
const ART_MS = 8000;
const fetchArt = (n) => (n ? import(/* @vite-ignore */ `./trophyart.js?try=${n}`) : import('./trophyart.js'));
/** @type {Promise<typeof import('./trophyart.js')> | null} */
let art = null;
let failures = 0;
/** @returns {Promise<typeof import('./trophyart.js')>} */
export function trophyArt(load = fetchArt, limit = ART_MS) {
  if (art) return art;
  const got = load(failures);
  got.then(() => { art = got; }, () => {});
  const mine = art = new Promise((there, not) => {
    const late = setTimeout(() => not(new Error(`no answer in ${limit} ms`)), limit);
    got.then(there, not).finally(() => clearTimeout(late));
  }).catch((err) => { if (art === mine) art = null; failures++; throw err; });      // not what an earlier try brought meanwhile
  return mine;
}
export const artOnItsWay = (access) => { if (access.state !== 'locked') trophyArt().catch(() => {}); };

const $ = (id) => document.getElementById(id);
export { PICTURE, SITE, SITE_URL } from './sharing.js';

const loc = () => (language() === 'en' ? 'en-GB' : language());
// A position as the language writes a place in a table: 1st, 1er, 1º, 1., 1e, 1:a.
export function ordinal(n, code = language()) {
  if (code === 'en') {
    const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' })[n % 10] ?? 'th';
    return `${n}${s}`;
  }
  if (code === 'fr') return n === 1 ? '1er' : `${n}e`;
  if (code === 'es' || code === 'it' || code === 'pt') return `${n}º`;
  if (code === 'nl') return `${n}e`;
  if (code === 'sv') return `${n}:${n % 10 === 1 || n % 10 === 2 ? 'a' : 'e'}`;
  return `${n}.`;
}
// A fee as the game's English shows it (£9.0m), the number in the page's language.
export const feeText = (fee) => new Intl.NumberFormat(loc(), { style: 'currency', currency: 'GBP', notation: 'compact',
  currencyDisplay: 'narrowSymbol', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(fee);
export const ratingText = (r) => r.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// A season's name (career.js called): 2001/02, or 2002 for a league of one calendar year; a half of one (career.js: a league with two tables a season) with the month it ended in:
// 2001/02 (December 2001).
export const monthOf = (s) => new Date(Date.UTC(s.endYear, 0, 1 + s.endDay)).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const seasonName = (s) => (s.half ? `${s.called} (${monthOf(s)})` : s.called);
// After a player's figures on a half's picture and text: they are the whole season's.
const wholeSeason = (s) => (s.half ? ` (${s.called})` : '');
// A record, each count with its own plural: 24 won, 1 drawn, 4 lost.
export const recordText = ({ w, d, l }) => [tn(w, { one: '{n} won', other: '{n} won' }), tn(d, { one: '{n} drawn', other: '{n} drawn' }),
  tn(l, { one: '{n} lost', other: '{n} lost' })].join(', ');
const score = (g) => `${g.us}–${g.them}`;
export const matchText = (g) => (!g.opponent ? score(g) : g.home ? t('{score} v {club}', { score: score(g), club: g.opponent })
  : t('{score} at {club}', { score: score(g), club: g.opponent }));

// The rows of a table to show: the top five, the club and its neighbours, the bottom three; null between rows apart.
export function tableRows(table, club) {
  const n = table.length, me = table.findIndex((r) => r.club === club), keep = new Set();
  for (let i = 0; i < Math.min(5, n); i++) keep.add(i);
  for (let i = Math.max(0, n - 3); i < n; i++) keep.add(i);
  if (me >= 0) for (let i = me - 1; i <= me + 1; i++) if (i >= 0 && i < n) keep.add(i);
  const out = [];
  [...keep].sort((a, b) => a - b).forEach((i, k, all) => { if (k && i !== all[k - 1] + 1) out.push(null); out.push(table[i]); });
  return out;
}

// The line of a season: its finish and its trophies.
export const finishText = (s) => t('{pos} in the {league}', { pos: ordinal(s.pos), league: s.compName });

// The season's shout, on the picture and first in the text: Champions!, the trophies, Runners-up!, or none.
export function headline(r) {
  const won = r.trophies.filter((x) => x.won);
  if (won.some((x) => x.comp === r.comp)) return t('Champions!');
  if (won.length === 1) return t('Trophy winners!');
  if (won.length) return t('{n} trophies!', { n: won.length });
  if (r.pos === 2) return t('Runners-up!');
  return '';
}

// The text that goes with the picture (a post on Discord, Reddit or X), in the page's language: the season's story in
// a few lines, the top scorer, the best night, and a challenge with a link: the season's share link (shares.mjs), whose
// preview in the app is the picture, or the site's address.
export function shareText(r, url = SITE_URL) {
  const won = r.trophies.filter((x) => x.won), others = won.filter((x) => x.comp !== r.comp).map((x) => x.compName);
  const season = seasonName(r), pts = r.row?.pts ?? 0;
  const leagueWon = won.some((x) => x.comp === r.comp);
  const story = leagueWon
    ? t('🏆 Champions! {club} won the {league} {season} with {pts} points.', { club: r.clubName, league: r.compName, season, pts })
    : others.length
      ? t('🏆 {club} won the {list} in {season}!', { club: r.clubName, list: others.join(', '), season })
      : t('{club} finished {pos} in the {league} {season} with {pts} points.', { club: r.clubName, pos: ordinal(r.pos), league: r.compName, season, pts });
  return [story,
    leagueWon && others.length ? t('And the {list} too!', { list: others.join(', ') }) : '',
    r.topScorer ? tn(r.topScorer.goals, { one: '⚽ {name} scored {n} goal.', other: '⚽ {name} scored {n} goals.' }, { name: r.topScorer.name }) + wholeSeason(r) : '',
    r.biggestWin?.opponent ? t('Best night: {match}.', { match: matchText(r.biggestWin) }) : '',
    t('Can you do better? Play Championship Manager 01/02 in your browser: {url}', { url })].filter(Boolean).join('\n');
}

// Why a save or a season can't be reviewed: career.js's and savedit.js's errors carry their English as key and vars.
export const reasonText = (err) => t(err?.key ?? err?.message ?? String(err), err?.vars);

// The title of a season's link (its preview in the app): the shout, the club and the season.
export const shareTitle = (r) => [headline(r), `${r.clubName} ${seasonName(r)}`].filter(Boolean).join(' ');

// The picture of a season, drawn on canvas (1200 x 675).
export function drawPicture(canvas, r) {
  const ground = pictureGround(canvas), { c, fit } = ground, W = PICTURE.width, X = MARGIN;
  c.fillStyle = '#b9c6bf'; c.font = font(28, 500);
  c.fillText(t('Season {season}', { season: seasonName(r) }).toUpperCase(), X, 80);
  c.textAlign = 'right'; c.fillText(r.manager.toUpperCase(), W - X, 80); c.textAlign = 'left';
  // The club, the finish and the record.
  // The shout of the season, in gold, over the club.
  const shout = headline(r).toUpperCase();
  if (shout) { c.fillStyle = '#e3b341'; c.font = font(fit(shout, 40, 800, W - 2 * X), 800); c.fillText(shout, X, 146); }
  const clubSize = fit(r.clubName, 88, 800, W - 2 * X);
  c.fillStyle = '#ffffff'; c.font = font(clubSize, 800); c.fillText(r.clubName, X, 230);
  const line = [finishText(r), r.row ? tn(r.row.pts, { one: '{n} point', other: '{n} points' }) : '',
    r.row ? recordText(r.row) : ''].filter(Boolean).join(' · ');
  c.fillStyle = '#d5e6dc'; c.font = font(fit(line, 40, 400, W - 2 * X), 400); c.fillText(line, X, 290);
  // The trophies won, in a gold pill.
  let y = 330;
  const won = r.trophies.filter((x) => x.won).map((x) => x.compName);
  if (won.length) y = pictureTrophies(ground, won.join(' · '), y).y;
  // Three numbers: the top scorer's goals, the player of the season's rating, the biggest win.
  const stats = [
    r.topScorer && [String(r.topScorer.goals), t('Goals: {name}', { name: r.topScorer.name }) + wholeSeason(r)],
    r.playerOfSeason && [ratingText(r.playerOfSeason.rating), t('Rating: {name}', { name: r.playerOfSeason.name }) + wholeSeason(r)],
    r.biggestWin && [score(r.biggestWin), !r.biggestWin.opponent ? t('Biggest win') : r.biggestWin.home ? t('v {club}', { club: r.biggestWin.opponent }) : t('at {club}', { club: r.biggestWin.opponent })],
  ].filter(Boolean);
  let sx = X;
  const top = Math.max(y + 100, 470);
  for (const [big, label] of stats) {
    c.fillStyle = '#ffffff'; c.font = font(62, 800); c.fillText(big, sx, top);
    const col = (W - 2 * X - 2 * 50) / 3;              // three columns at most, each label shrunk to fit its own
    c.fillStyle = '#a9bdb2'; c.font = font(fit(label.toUpperCase(), 24, 500, col), 500); c.fillText(label.toUpperCase(), sx, top + 40);
    sx += Math.min(col, Math.max(c.measureText(label.toUpperCase()).width, 160)) + 50;
  }
  pictureFoot(c);
  return canvas;
}

// What Share, Save picture and the link of a season take (sharing.js). at: { file, version, manager }, whose season it is; a
// link for each season (a year at a club) of a save's version. canvas(), still(), onLink(url): the screen's.
export const shareItem = (r, at, { canvas, still, onLink }) => ({ key: `${at.file}|${at.version}|${at.manager}|${r.year}|${r.club}|${r.half ?? 0}${r.n > 1 && !r.half ? `|${r.n}` : ''}`,
  label: r.year, canvas, title: () => shareTitle(r), text: (url) => shareText(r, url),
  file: () => `${r.clubName} ${seasonName(r).replace('/', '-')}.png`, fileTitle: () => t('My season in Championship Manager 01/02'), still, onLink });

// FS, readBlob(FS, path), dir: the saves (saves.js). screens: appscreens.js. access(): { state, badge, locked } (loader.js
// featureAccess). onCareer(career): a career opened (the year ledger's facts, yearbook.js). part: what the screen gets
// (web/app/src/review/types.ts). known(file) and check(files, onLearn): for the button of Saved games, dimmed when the save
// has no finished season.
export function mountReview({ FS, readBlob, dir, log, toast = () => {}, screens, access, account, onCareer = () => {} }) {
  const badge = () => { $('review-badge').innerHTML = access().badge ?? ''; };
  onLanguage(badge);
  $('review-close').onclick = () => $('review').close();

  // The way back at the review's top. from: { to: 'saves' | 'careers' | 'hub', go? }. Saved games closed for the review, so
  // saves.js gives go(), which opens it again. Careers and Squad Hub stay under it: back to them, at the button that opened
  // the review, or to Saved games if their window went meanwhile. The button pressed last is it: Safari gives a pressed
  // button no focus.
  let pressed = null;
  document.addEventListener('click', (e) => { pressed = e.target.closest?.('button') ?? pressed; }, true);
  const under = { careers: 'saves', hub: 'editor' };
  const wayBack = ({ to, go }) => {
    const opener = pressed;
    return { to, go() {
      $('review').close();
      if (go) go();
      else if (!$(under[to]).open) $('saves-open').click();
      else if (opener?.isConnected) opener.focus({ preventScroll: true });
    } };
  };

  const part = {
    // The save's version (its size and time): a save replaced under the same name gets links of its own.
    version(file) { try { const st = FS.stat(`${dir}/${file}`); return `${st.size}|${+new Date(st.mtime)}`; } catch { return ''; } },
    read: async (file) => openCareer(await readBlob(FS, `${dir}/${file}`)),
    opened(career) { try { onCareer(career); } catch { /* the review first */ } },
    share: createSharer({ log, toast, what: 'season review', account }),
  };

  // Which saves have a finished season, by name, size and time (a save written again is read again). Kept in this
  // browser, so Saved games dims a button at once the next time.
  const KEY = 'cm0102-review-known';
  let known = {};
  try { known = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { known = {}; }
  const sig = (f) => `${f.name}|${f.size}|${Math.floor(Number(f.mtime))}`;
  let checking = false;
  return {
    part,
    // season: { place, year, club, half, comp }: at once that season of the manager in that place of the game (Careers).
    open(file, season = null, from = null) { badge(); artOnItsWay(access()); return screens.open('review', { data: { file, season, from: from && wayBack(from) } }); },
    accountChanged: badge,
    // true, false, or undefined while not known.
    known: (f) => known[sig(f)],
    // Reads, one at a time, the saves not known yet; onLearn(file) after each one learnt.
    // One with a finished season among them: the review is got ready while the player looks at the list (appscreens.js ahead).
    async check(files, onLearn) {
      const near = () => { if (access().state !== 'locked' && files.some((f) => known[sig(f)])) screens.ahead?.('review'); };
      if (checking) return;
      checking = true;
      near();
      try {
        for (const f of files) {
          if (sig(f) in known) continue;
          known[sig(f)] = await hasSeasonReview(await readBlob(FS, f.path));
          const keep = Object.entries(known).slice(-100);
          known = Object.fromEntries(keep);
          try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* not kept */ }
          onLearn(f);
          near();
        }
      } catch (err) { log(`page: season review check: ${err.message}`); }
      checking = false;
    },
  };
}
