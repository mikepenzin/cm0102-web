// "Your 2026 in CM" (Christmas 2026: christmas.js CHRISTMAS.card, 20 December to 6 January; the spec
// docs/superpowers/specs/2026-12-07-christmas-design.md; web/README.md, "Christmas 2026"). A card made in the browser
// from the player's own saves (the user folder: local saves and the cloud saves the page has brought here), and a PNG
// of it to share. Nothing goes to the server, and the saves are only read (career.js, as the Season review reads them).
// For every player, no early access: a gift. A first small piece of the Career diary (docs/features/ideas/career-diary).
//
// What it tells is only what the saves can tell truthfully: the careers, the finished seasons, the trophies won, the
// biggest signing and the best scorer of a season. Play time is not in a save, so it is left out.
import { openCareer, seasonText } from './career.js';
import { feeText, SITE } from './review.js';
import { listSaves } from './saves.js';
import { cardOn } from './christmas.js';
import { onLanguage, t, tn } from './i18n.js';

export const YEAR = 2026;
export const CARD = { width: 1080, height: 1350 };               // a portrait picture: whole in a phone's feed and stories
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const raw = (s) => `<span data-raw>${esc(s)}</span>`;
const SITE_URL = `https://${SITE}`;
// The line of a post (the share sheet's text, and the links below the card, which cannot carry the picture).
const postText = () => t('My {year} in Championship Manager 01/02, played in the browser:', { year: YEAR });
const POSTS = [
  ['X', (text, url) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`],
  ['Facebook', (text, url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`],
  ['WhatsApp', (text, url) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
  ['Reddit', (text, url) => `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(text)}`],
];

// The careers of the saves: [{ manager, first: 'year/club' of its first season, seasons: [review or { running }] }].
// careerOf(save): a career.js Career (or a stand-in in the tests). A career in two saves (a copy under another name) counts
// once: the one with the most seasons.
export function yearSummary(careers) {
  const byKey = new Map();
  for (const c of careers) {
    const key = `${c.manager}|${c.first}`;
    if (!byKey.has(key) || byKey.get(key).seasons.length < c.seasons.length) byKey.set(key, c);
  }
  const list = [...byKey.values()];
  const finished = list.flatMap((c) => c.seasons.filter((s) => !s.running));
  const trophies = finished.flatMap((s) => (s.trophies ?? []).filter((x) => x.won).map((x) => ({ compName: x.compName, clubName: s.clubName, year: s.year })));
  const clubs = [...new Set(list.flatMap((c) => c.seasons.map((s) => s.clubName)).filter(Boolean))];
  const best = (xs, by) => xs.reduce((a, x) => (!a || by(x) > by(a) ? x : a), null);
  const signing = best(finished.filter((s) => s.signing?.fee > 0).map((s) => ({ ...s.signing, clubName: s.clubName, year: s.year })), (x) => x.fee);
  const scorer = best(finished.filter((s) => s.topScorer?.goals > 0).map((s) => ({ ...s.topScorer, clubName: s.clubName, year: s.year })), (x) => x.goals);
  return { careers: list.length, seasons: finished.length, running: list.filter((c) => c.seasons.some((s) => s.running)).length, clubs, trophies, signing, scorer };
}

// One save's careers: each human manager with a season, its finished seasons reviewed (career.js review).
export function careersOf(career) {
  const out = [];
  for (const m of career.managers()) {
    const seasons = career.seasons(m.id);
    if (!seasons.length) continue;
    const reviewed = seasons.map((s) => {
      if (s.running) return { running: true, year: s.year, clubName: s.clubName };
      try { return career.review(m.id, s.year); } catch { return { year: s.year, clubName: s.clubName, trophies: [] }; }
    });
    const first = seasons.at(-1);
    out.push({ manager: m.name, first: `${first.year}/${first.clubName}`, seasons: reviewed });
  }
  return out;
}

// The card, drawn on a canvas of CARD's size in the page's language.
export function drawCard(canvas, s) {
  const W = CARD.width, H = CARD.height, X = 80;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  const font = (size, weight = 400) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const fit = (text, size, weight, max) => { let z = size; for (; z > 14; z -= 2) { c.font = font(z, weight); if (c.measureText(text).width <= max) break; } return z; };
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#123826'); g.addColorStop(0.55, '#0a1d15'); g.addColorStop(1, '#2a0d12');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // A few quiet flakes, fixed (the same card each time).
  c.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 46; i++) { const x = (i * 197) % W, y = (i * 331) % H, r = 2 + (i % 4); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#e3b341'; c.font = font(34, 700);
  c.fillText(t('Championship Manager 01/02').toUpperCase(), X, 130);
  const title = t('My {year} in CM', { year: YEAR });
  c.fillStyle = '#ffffff'; c.font = font(fit(title, 104, 800, W - 2 * X), 800); c.fillText(title, X, 250);
  // Three big numbers.
  const nums = [[s.seasons, tn(s.seasons, { one: 'season', other: 'seasons' })], [s.trophies.length, tn(s.trophies.length, { one: 'trophy', other: 'trophies' })],
    [s.clubs.length, tn(s.clubs.length, { one: 'club', other: 'clubs' })]];
  const col = (W - 2 * X) / 3;
  nums.forEach(([n, label], i) => {
    const x = X + i * col;
    c.fillStyle = '#ffffff'; c.font = font(120, 800); c.fillText(String(n), x, 450);
    c.fillStyle = '#b9c6bf'; c.font = font(fit(label.toUpperCase(), 32, 600, col - 20), 600); c.fillText(label.toUpperCase(), x, 500);
  });
  // The lines: trophies won, the biggest signing, the best scorer.
  let y = 620;
  const line = (k, v) => {
    c.fillStyle = '#e3b341'; c.font = font(28, 700); c.fillText(k.toUpperCase(), X, y);
    c.fillStyle = '#ffffff'; c.font = font(fit(v, 44, 700, W - 2 * X), 700); c.fillText(v, X, y + 56);
    y += 150;
  };
  if (s.trophies.length) {
    const names = [...new Set(s.trophies.map((x) => x.compName))];
    line(t('Trophies won'), names.slice(0, 3).join(' · ') + (names.length > 3 ? ` +${names.length - 3}` : ''));
  }
  if (s.signing) line(t('Biggest signing'), t('{name}, {fee}, to {club}', { name: s.signing.name, fee: feeText(s.signing.fee), club: s.signing.clubName }));
  if (s.scorer) line(t('Best scorer of a season'), tn(s.scorer.goals, { one: '{name}: {n} goal, {club} {season}', other: '{name}: {n} goals, {club} {season}' },
    { name: s.scorer.name, club: s.scorer.clubName, season: seasonText(s.scorer.year) }));
  if (!s.trophies.length && !s.signing && !s.scorer && s.clubs.length) line(t('Clubs managed'), s.clubs.slice(0, 3).join(' · '));
  c.fillStyle = '#a9bdb2'; c.font = font(30, 400); c.fillText(t('Merry Christmas!'), X, H - 90);
  c.fillStyle = '#35b673'; c.font = font(40, 700); c.textAlign = 'right'; c.fillText(SITE, W - X, H - 90); c.textAlign = 'left';
  return canvas;
}

// The dialog #yearcard (index.html). FS, readBlob(FS, path), dir: the saves (saves.js). Opened from Help (while the card
// is on) and from the note of 24 December in What's new.
export function mountYearCard({ FS, readBlob, dir, log = () => {}, toast = () => {} }) {
  const dialog = $('yearcard'), body = $('yearcard-body');
  let summary = null, busy = false, request = 0;
  $('yearcard-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => { request++; });

  function draw() {
    if (!summary) return;
    const s = summary;
    if (!s.careers) {
      hideActions();
      body.innerHTML = `<p>${esc(t('No career in your saved games yet: start a game, and your year shows here.'))}</p>`;
      return;
    }
    const facts = [
      `<li>${esc(tn(s.careers, { one: '{n} career in your saved games', other: '{n} careers in your saved games' }))}</li>`,
      `<li>${esc(tn(s.seasons, { one: '{n} season finished', other: '{n} seasons finished' }))}</li>`,
      s.trophies.length ? `<li>${esc(tn(s.trophies.length, { one: '{n} trophy won:', other: '{n} trophies won:' }))} ${raw([...new Set(s.trophies.map((x) => x.compName))].join(', '))}</li>` : '',
      s.signing ? `<li>${esc(t('Biggest signing'))}: ${raw(`${s.signing.name}, ${s.signing.clubName}`)} (${esc(feeText(s.signing.fee))})</li>` : '',
      s.scorer ? `<li>${esc(t('Best scorer of a season'))}: ${raw(`${s.scorer.name}, ${s.scorer.clubName}`)} (${esc(tn(s.scorer.goals, { one: '{n} goal', other: '{n} goals' }))}, ${esc(seasonText(s.scorer.year))})</li>` : '',
    ].join('');
    body.innerHTML = `<ul class="yc-facts small">${facts}</ul>
      <canvas id="yearcard-canvas" class="yc-canvas" role="img"></canvas>
      <p class="small yc-links">${esc(t('Post it with the picture:'))} ${POSTS.map(([name, url]) =>
        `<a href="${esc(url(postText(), SITE_URL))}" target="_blank" rel="noopener" data-raw>${name}</a>`).join(' · ')}</p>
      <p class="small">${esc(t('Made in your browser from your saved games: nothing is sent anywhere.'))}</p>`;
    const canvas = $('yearcard-canvas');
    drawCard(canvas, s);
    canvas.setAttribute('aria-label', t('My {year} in CM', { year: YEAR }));
    showActions(canvas);
  }

  // The footer's buttons (index.html #yearcard-actions), always in view beside Close: Share (the system's share sheet,
  // wherever it takes a file: phones, Safari and Chrome on a Mac, Windows), Copy image (where the clipboard takes a PNG)
  // and Download. Without a share sheet, Download is the main button.
  const actions = $('yearcard-actions');
  function showActions(canvas) {
    const probe = new File([new Uint8Array(1)], 'x.png', { type: 'image/png' });
    const canShare = typeof navigator.share === 'function' && Boolean(navigator.canShare?.({ files: [probe] }));
    const canCopy = typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function';
    actions.innerHTML = `${canShare ? `<button type="button" class="primary" id="yearcard-share">${esc(t('Share'))}</button>` : ''}
      ${canCopy ? `<button type="button" id="yearcard-copy">${esc(t('Copy image'))}</button>` : ''}
      <button type="button"${canShare ? '' : ' class="primary"'} id="yearcard-download">${esc(t('Download'))}</button>`;
    actions.hidden = false;
    const png = () => new Promise((res) => canvas.toBlob(res, 'image/png'));
    $('yearcard-share')?.addEventListener('click', () => share(png));
    $('yearcard-copy')?.addEventListener('click', () => copy(png));
    $('yearcard-download').onclick = () => download(png);
  }
  const hideActions = () => { actions.hidden = true; actions.innerHTML = ''; };
  onLanguage(() => { if (dialog.open) draw(); });

  const NAME = `my-${YEAR}-in-cm.png`;
  // Share: the system's share sheet with the PNG and a line with the site; if it refuses the file, a download.
  async function share(png) {
    const blob = await png();
    if (!blob) return;
    const file = new File([blob], NAME, { type: 'image/png' });
    try {
      await navigator.share({ files: [file], title: t('My {year} in CM', { year: YEAR }), text: `${postText()} ${SITE_URL}` });
      log('page: year card shared');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
      log(`page: year card: share: ${err?.message}; downloaded instead`);
    }
    await download(async () => blob);
  }
  // Copy image: the PNG to the clipboard, to paste into a post or a chat; a quiet "Copied".
  async function copy(png) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
      toast(t('Copied'), { ms: 2500 });
      log('page: year card copied');
    } catch (err) {
      log(`page: year card: copy: ${err?.message}`);
      toast(t('The browser did not copy the picture: use Download.'), { kind: 'bad' });
    }
  }
  async function download(png) {
    const blob = await png();
    if (!blob) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = NAME;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    log('page: year card saved as a picture');
  }

  async function open() {
    if (busy) return;
    busy = true;
    const mine = ++request;
    hideActions();
    body.innerHTML = `<p class="small">${esc(t('Reading your saved games…'))}</p>`;
    if (!dialog.open) dialog.showModal();
    try {
      const careers = [];
      for (const f of listSaves(FS).saves) {
        if (mine !== request) return;
        try { careers.push(...careersOf(await openCareer(await readBlob(FS, `${dir}/${f.name}`)))); }
        catch (err) { log(`page: year card: ${f.name} not read: ${err?.message}`); }
      }
      if (mine !== request) return;
      summary = yearSummary(careers);
      log(`page: year card: ${summary.careers} career(s), ${summary.seasons} season(s)`);
      draw();
    } finally { busy = false; }
  }
  return { open, get on() { return cardOn(); } };
}
