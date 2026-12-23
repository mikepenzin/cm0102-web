// Season review (docs/superpowers/specs/2026-12-03-season-review-design.md): one finished season of a saved game's
// human manager on one page, and a picture of it to share. Read only: the save never changes. The facts come from
// career.js; this module draws them in the page's language. A feature in early access (features.js 'season-review'):
// a player who has it not yet sees the locked line (early.js) in place of the review.
//
// The dialog #review (index.html) has three views: the seasons (with the manager to choose when the save has more than
// one), a season's review, and its picture (a canvas of 1200 x 675, the size Reddit, Discord and X show whole).
import { openModal } from './modal.js';
import { hasSeasonReview, openCareer } from './career.js';
import { language, onLanguage, t, tn } from './i18n.js';
import { tips, tipsOf } from './tips.js';
import { createSharer, font, MARGIN, PICTURE, pictureFoot, pictureGround, pictureTrophies, SITE_URL } from './sharing.js';

// The drawings of the trophies, fetched when first needed, here and in Careers (web/app/src/careers/trophies.ts).
export const trophyArt = () => import('./trophyart.js');

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const raw = (s) => `<span data-raw>${esc(s)}</span>`;          // a save's own text: names of players, clubs, competitions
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
const ratingText = (r) => r.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// A match's day (year, day of the year from 0).
const dayText = (year, day) => new Date(Date.UTC(year, 0, 1 + day)).toLocaleDateString(loc(), { dateStyle: 'long', timeZone: 'UTC' });
// A season's name (career.js called): 2001/02, or 2002 for a league of one calendar year; a half of one (career.js: a league with two tables a season) with the month it ended in:
// 2001/02 (December 2001).
const monthOf = (s) => new Date(Date.UTC(s.endYear, 0, 1 + s.endDay)).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
const seasonName = (s) => (s.half ? `${s.called} (${monthOf(s)})` : s.called);
// After a player's figures on a half's picture and text: they are the whole season's.
const wholeSeason = (s) => (s.half ? ` (${s.called})` : '');
// A record, each count with its own plural: 24 won, 1 drawn, 4 lost.
const recordText = ({ w, d, l }) => [tn(w, { one: '{n} won', other: '{n} won' }), tn(d, { one: '{n} drawn', other: '{n} drawn' }),
  tn(l, { one: '{n} lost', other: '{n} lost' })].join(', ');
const score = (g) => `${g.us}–${g.them}`;
const matchText = (g) => (!g.opponent ? score(g) : g.home ? t('{score} v {club}', { score: score(g), club: g.opponent })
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
const finishText = (s) => t('{pos} in the {league}', { pos: ordinal(s.pos), league: s.compName });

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

// FS, readBlob(FS, path), dir: the saves (saves.js). access(): { state, badge, locked } (loader.js featureAccess).
// signIn(), joining(): early.js's links. onCareer(career): a career opened (the year ledger's facts, yearbook.js). Returns open(name, season) and known(file)/check(files, onLearn) for the Saved games
// button (dimmed when the save has no finished season).
export function mountReview({ FS, readBlob, dir, log, toast = () => {}, access, signIn = () => {}, joining = () => {}, onCareer = () => {} }) {
  const dialog = $('review'), body = $('review-body'), title = $('review-title');
  let career = null, file = null, version = '', manager = null, view = 'seasons', review = null, busy = false;

  const close = () => dialog.close();
  // The pictures of the trophies; until they are there, and without them, the names in words. A bubble has a picture's name.
  let art = null;
  tips(body);
  function trophiesHtml(r) {
    const one = (x) => { const league = x.comp === r.comp, trophy = art.trophyOf({ id: x.comp, name: x.compName }, league);
      return { rank: league ? -1 : trophy.rank, src: art.urlOf(trophy), name: league ? `${t('Champions')}: ${x.compName}` : x.compName }; };
    const won = r.trophies.filter((x) => x.won);
    return (art ? won.map(one).sort((a, b) => a.rank - b.rank).map((x) => `<button type="button" class="rv-cup" aria-label="${esc(x.name)}" data-tip="${esc(x.name)}" data-raw><img src="${esc(x.src)}" alt=""></button>`)
      : won.map((x) => `<span class="rv-trophy">${raw(x.compName)}</span>`)).join('')
      + r.trophies.filter((x) => !x.won).map((x) => `<span class="rv-trophy lost">${esc(t('Final lost: {comp}', { comp: x.compName }))}</span>`).join('');
  }
  function fetchArt() {
    if (!art) trophyArt().then((m) => {
      art = m;                                            // also for the next opening, when this one was closed meanwhile
      const at = body.querySelector('.rv-trophies');
      if (at && dialog.open && review && view === 'review') at.innerHTML = trophiesHtml(review);
    }, () => {});
  }

  $('review-close').onclick = close;
  dialog.addEventListener('close', () => { request++; career = null; review = null; });   // a read still under way is dropped

  function draw() {
    const a = access();
    title.innerHTML = `${esc(t('Season review'))}${a.badge ?? ''}`;
    if (a.state === 'locked') {
      body.innerHTML = `${a.locked}<p class="small">${esc(t('A review of each finished season of your career, with a picture to share.'))}</p>`;
      return;
    }
    if (!career) return;
    if (view === 'seasons') drawSeasons();
    else if (view === 'review') drawReview();
    else drawPictureView();
  }

  function drawSeasons() {
    const managers = career.managers().filter((m) => career.seasons(m.id).length);
    if (!managers.length) { body.innerHTML = `<p class="small">${esc(t('No finished season yet: the first review comes at the end of the season'))}</p>`; return; }
    // At first, the manager with the most finished seasons (a network game's other places may have none yet).
    const finished = (m) => career.seasons(m.id).filter((x) => !x.running).length;
    if (!managers.some((m) => m.id === manager)) manager = managers.reduce((a, m) => (finished(m) > finished(a) ? m : a)).id;
    const pick = managers.length > 1 ? `<label class="rv-manager">${esc(t('Manager'))} <select id="review-manager">${managers.map((m) =>
      `<option value="${m.id}"${m.id === manager ? ' selected' : ''} data-raw>${esc(m.clubName ? `${m.name}, ${m.clubName}` : m.name)}</option>`).join('')}</select></label>` : '';
    const seasons = career.seasons(manager);
    body.innerHTML = `<p class="small">${raw(file)}</p>${pick}<ul class="rv-seasons">${seasons.map((s) => {
      if (s.running) return `<li><span class="rv-year">${s.called}</span><span class="rv-what">${raw(s.clubName)} · ${esc(t('Running season'))}</span><span></span></li>`;
      const won = career.trophies(s.club, s).filter((x) => x.won);
      return `<li><span class="rv-year">${s.called}</span><span class="rv-what${won.length ? ' gold' : ''}">${raw(s.clubName)} · ${s.half ? `<span data-raw>${esc(monthOf(s))}</span> · ` : ''}${esc(finishText(s))}${won.length ? ` · ${raw(won.map((x) => x.compName).join(', '))}` : ''}</span>
        <button type="button" data-review-year="${s.year}" data-review-club="${s.club}" data-review-half="${s.half ?? 0}" data-review-n="${s.n ?? 1}">${esc(t('Review'))}</button></li>`;
    }).join('')}</ul>`;
    const sel = $('review-manager');
    if (sel) sel.onchange = () => { manager = Number(sel.value); draw(); };
  }

  function fact(k, v, s = '') {
    return `<div class="rv-fact"><div class="k">${esc(k)}</div><div class="v">${v}</div>${s ? `<div class="s">${s}</div>` : ''}</div>`;
  }

  function drawReview() {
    const r = review, rows = tableRows(r.table, r.club);
    const heads = [t('#'), t('Club'), t('P'), t('W'), t('D'), t('L'), t('GF'), t('GA'), t('Pts')];
    const table = r.table.length ? `<div class="rv-table"><table><thead><tr>${heads.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((x) => (x
      ? `<tr${x.club === r.club ? ' class="me"' : ''}><td>${x.pos}</td><td data-raw><span data-tip="">${esc(x.clubName)}</span></td><td>${x.games ?? x.p}</td><td>${x.w}</td><td>${x.d}</td><td>${x.l}</td><td>${x.gf}</td><td>${x.ga}</td><td>${x.pts}</td></tr>`
      : '<tr class="gap"><td colspan="9">…</td></tr>')).join('')}</tbody></table></div>` : '';
    const facts = [];
    if (r.topScorer) {
      facts.push(fact(t('Top scorer'), esc(tn(r.topScorer.goals, { one: '{name}, {n} goal', other: '{name}, {n} goals' }, { name: r.topScorer.name })),
        esc([tn(r.topScorer.apps, { one: '{n} league game', other: '{n} league games' }), r.topScorer.mom ? t('Man of the match: {n}', { n: r.topScorer.mom }) : ''].filter(Boolean).join(' · '))
          + (r.unsure?.scorer ? `<div data-unsure>${esc(t('Not certain: the players in the save have {found} league goals, the club scored {total}.', r.unsure))}</div>` : '')));
    }
    if (r.playerOfSeason) {
      facts.push(fact(t('Player of the season'), esc(`${r.playerOfSeason.name}, ${ratingText(r.playerOfSeason.rating)}`),
        r.runnerUp ? esc(t('Next: {name}, {rating}', { name: r.runnerUp.name, rating: ratingText(r.runnerUp.rating) })) : ''));
    }
    if (r.signing) facts.push(fact(t('Biggest signing'), esc(`${r.signing.name}, ${feeText(r.signing.fee)}`), r.signing.from ? esc(t('from {club}', { club: r.signing.from })) : ''));
    if (r.sale) facts.push(fact(t('Biggest sale'), esc(`${r.sale.name}, ${feeText(r.sale.fee)}`), r.sale.to ? esc(t('to {club}', { club: r.sale.to })) : ''));
    if (r.biggestWin) facts.push(fact(t('Biggest win'), esc(matchText(r.biggestWin)), esc(`${r.biggestWin.compName}, ${dayText(r.biggestWin.year, r.biggestWin.day)}`)));
    if (r.worstDefeat) facts.push(fact(t('Worst defeat'), esc(matchText(r.worstDefeat)), esc(`${r.worstDefeat.compName}, ${dayText(r.worstDefeat.year, r.worstDefeat.day)}`)));
    if (r.record.p) {
      facts.push(fact(t('All competitions'), esc(t('{games}: {record}', { games: tn(r.record.p, { one: '{n} game', other: '{n} games' }), record: recordText(r.record) })),
        esc(t('{gf} goals for, {ga} against', r.record))));
    }
    if (r.row) {
      const other = r.table.find((x) => x.pos === (r.pos === 1 ? 2 : 1));
      const gap = other ? Math.abs(r.row.pts - other.pts) : 0;
      facts.push(fact(t('League'), esc(`${ordinal(r.pos)}, ${tn(r.row.pts, { one: '{n} point', other: '{n} points' })}`),
        other ? esc(r.pos === 1 ? tn(gap, { one: '{n} point clear of {club}', other: '{n} points clear of {club}' }, { club: other.clubName })
          : tn(gap, { one: '{n} point behind {club}', other: '{n} points behind {club}' }, { club: other.clubName })) : ''));
    }
    body.innerHTML = `<div class="rv-head"><div><div class="small">${esc(r.manager)}</div><div class="rv-big" data-raw>${esc(`${r.clubName} ${seasonName(r)}`)}</div></div>
      <button type="button" class="link" data-review-back="seasons">${esc(t('← Seasons'))}</button></div>
      ${r.trophies.length ? `<div class="rv-trophies">${trophiesHtml(r)}</div>` : ''}${table}<div class="rv-facts">${facts.join('')}</div>
      ${r.unsure && (r.playerOfSeason || r.signing || r.sale) ? `<p class="small" data-unsure-players>${esc(t('Some players of this season may be gone from the save (the game removes retired players), so the player of the season and the biggest signing and sale are not certain.'))}</p>` : ''}
      ${r.half && (r.topScorer || r.playerOfSeason || r.signing || r.sale) ? `<p class="small" data-halves>${esc(t('This league has two tables a season. The facts about players, signings and sales are for the whole season, both halves.'))}</p>` : ''}
      ${r.shared && (r.topScorer || r.playerOfSeason || r.signing || r.sale) ? `<p class="small" data-leagues>${esc(t('This club played in two leagues that year. The facts about players, signings and sales are for the whole year, both leagues.'))}</p>` : ''}
      <div class="row"><button type="button" class="primary" data-review-picture>${esc(t('Make a picture to share'))}</button></div>`;
    // A club's name shows in full in a bubble while the table cuts it.
    for (const club of body.querySelectorAll('.rv-table [data-tip]')) tipsOf.set(club.parentElement, (name) => (name.scrollHeight > name.clientHeight + 1 ? name.textContent : ''));
  }

  let picture = null;
  function drawPictureView() {
    const r = review;
    picture = drawPicture(document.createElement('canvas'), r);
    body.innerHTML = `<div class="rv-head"><div class="rv-big" data-raw>${esc(`${r.clubName} ${seasonName(r)}`)}</div>
      <button type="button" class="link" data-review-back="review">${esc(t('← Review'))}</button></div>
      <div class="rv-picture"></div>
      <div class="row"><button type="button" class="primary" data-review-share>${esc(t('Share'))}</button><button type="button" data-review-save>${esc(t('Save picture'))}</button><button type="button" data-review-copy>${esc(t('Copy text'))}</button></div>
      <p class="small rv-text" id="review-text" data-raw>${esc(shareText(r))}</p>
      <p class="small">${esc(t('Signed in, Share makes a link to this picture that anyone with the link can open.'))}</p>`;
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', shareText(r));
    body.querySelector('.rv-picture').append(picture);
    share.made(shareItem(r))?.then((url) => showText(r, url), () => {});   // a link made before: its text
  }

  // Share and Save picture (sharing.js), a link for each season (a year at a club) of a save's version. Whether r is still the review in the
  // picture view: the dialog open, the same season.
  const share = createSharer({ log, toast, what: 'season review' });
  const current = (r) => dialog.open && review === r && view === 'picture';
  const showText = (r, url) => { const p = $('review-text'); if (p && current(r)) p.textContent = shareText(r, url); };
  const shareItem = (r) => ({ key: `${file}|${version}|${manager}|${r.year}|${r.club}|${r.half ?? 0}${r.n > 1 && !r.half ? `|${r.n}` : ''}`, label: r.year, canvas: () => picture, title: () => shareTitle(r), text: (url) => shareText(r, url),
    file: () => `${r.clubName} ${seasonName(r).replace('/', '-')}.png`, fileTitle: () => t('My season in Championship Manager 01/02'),
    still: () => current(r), onLink: (url) => showText(r, url) });

  // club: whose season, where a manager finished two in one year; half: 1 or 2 in a league with two tables a season. A save
  // from its first winter doesn't know yet that December's finish is a half: there it is the season with none.
  // n: which of the club's seasons of the year (career.js seasons); or comp: the league it was in (the diary's button).
  function showSeason(year, club, half = 0, n = null, comp = null) {
    busy = true;
    try {
      const of = comp === null ? { half, n } : career.seasons(manager).find((s) => s.year === year && s.club === club && s.comp === comp && !s.running && (!half || !s.half || s.half === half));
      review = { ...career.review(manager, year, club, of ? of.half ?? 0 : half, of ? of.n ?? 1 : -1), manager: career.managers().find((m) => m.id === manager)?.name ?? '' }; view = 'review'; draw(); body.scrollTop = 0; }
    catch (err) { log(`page: season review of ${file}: ${err.message}`); toast(t('This season cannot be reviewed: {why}', { why: t(err.key ?? err.message, err.vars) })); }
    busy = false;
  }
  body.addEventListener('click', async (e) => {
    const early = e.target.closest('[data-early-signin]');
    if (early) { close(); signIn(); return; }
    if (e.target.closest('.early-join')) { joining(); return; }
    const y = e.target.closest('[data-review-year]');
    if (y && !busy) { showSeason(Number(y.dataset.reviewYear), Number(y.dataset.reviewClub), Number(y.dataset.reviewHalf), Number(y.dataset.reviewN)); return; }
    const back = e.target.closest('[data-review-back]');
    if (back) { view = back.dataset.reviewBack; draw(); return; }
    if (e.target.closest('[data-review-picture]')) { view = 'picture'; draw(); log(`page: season review picture of ${file} ${review.year}`); return; }
    if (e.target.closest('[data-review-save]')) { await share.save(shareItem(review)); return; }
    if (e.target.closest('[data-review-share]')) { await share.send(shareItem(review)); return; }
    if (e.target.closest('[data-review-copy]')) {
      try { await navigator.clipboard.writeText($('review-text').textContent); toast(t('Copied')); }
      catch { const r = document.createRange(); r.selectNodeContents($('review-text')); getSelection().removeAllRanges(); getSelection().addRange(r); }
    }
  });

  // Each open is a request of its own: a slow read of an earlier save (or one whose dialog was closed) is dropped
  // when it ends, never drawn over the save open now.
  // season: { place, year, club, half, comp }: at once that season of the manager in that place of the game (the Careers tab); the list of
  // seasons is one step back, and is what shows when the season is not in the save after all.
  let request = 0;
  async function open(name, season = null) {
    const mine = ++request;
    file = name; career = null; review = null; view = 'seasons'; manager = null;
    // The save's version (its size and time): a save replaced under the same name gets links of its own.
    try { const st = FS.stat(`${dir}/${name}`); version = `${st.size}|${+new Date(st.mtime)}`; } catch { version = ''; }
    openModal(dialog);
    draw();
    if (access().state === 'locked') return;
    body.innerHTML = `<p class="small">${esc(t('Reading the saved game…'))}</p>`;
    fetchArt();
    const t0 = Date.now();
    try {
      const read = await openCareer(await readBlob(FS, `${dir}/${name}`));
      if (mine !== request) { log(`page: season review of ${name} read after it was left (${Date.now() - t0} ms)`); return; }
      career = read;
      log(`page: season review of ${name} opened in ${Date.now() - t0} ms`);
      if (season) manager = read.managerAt(season.place);
      draw();
      if (season) showSeason(season.year, season.club, season.half, null, season.comp);
      try { onCareer(read); } catch { /* the review first */ }
    } catch (err) {
      log(`page: season review of ${name}: ${err.message}`);
      if (mine !== request) return;
      body.innerHTML = `<p class="small bad">${esc(t('This saved game cannot be reviewed: {why}', { why: t(err.key ?? err.message, err.vars) }))}</p>`;
    }
  }
  onLanguage(() => { if (dialog.open) draw(); });

  // Which saves have a finished season, by name, size and time (a save written again is read again). Kept in this
  // browser, so Saved games dims a button at once the next time.
  const KEY = 'cm0102-review-known';
  let known = {};
  try { known = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { known = {}; }
  const sig = (f) => `${f.name}|${f.size}|${Math.floor(Number(f.mtime))}`;
  let checking = false;
  return {
    open,
    redraw() { if (dialog.open) draw(); },
    // true, false, or undefined while not known.
    known: (f) => known[sig(f)],
    // Reads, one at a time, the saves not known yet; onLearn(file) after each one learnt.
    async check(files, onLearn) {
      if (checking) return;
      checking = true;
      try {
        for (const f of files) {
          if (sig(f) in known) continue;
          known[sig(f)] = await hasSeasonReview(await readBlob(FS, f.path));
          const keep = Object.entries(known).slice(-100);
          known = Object.fromEntries(keep);
          try { localStorage.setItem(KEY, JSON.stringify(known)); } catch { /* not kept */ }
          onLearn(f);
        }
      } catch (err) { log(`page: season review check: ${err.message}`); }
      checking = false;
    },
  };
}
