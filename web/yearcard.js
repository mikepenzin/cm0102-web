// "Your 2026 in CM" (Christmas 2026: christmas.js CHRISTMAS.card, 20 December to 6 January; the spec
// docs/superpowers/specs/2026-12-07-christmas-design.md; web/README.md, "Christmas 2026"). A card made in the browser
// from the player's own saves (the user folder: local saves and the cloud saves the page has brought here), and a PNG
// of it to share. The saves never leave the browser and are only read (career.js, as the Season review reads them).
// When the card is drawn, its figures alone (yearcardart.js: the numbers and names on the card) go to the server, which
// keeps them 90 days under a short link (POST /api/yearcard/link, yearlink.mjs: /y/<id>), with no account and no
// address; then they are deleted.
// For every player, no early access: a gift. A first small piece of the Career diary (docs/features/ideas/career-diary).
//
// What it tells is only what the saves can tell truthfully: the careers, the finished seasons, the trophies won, the
// biggest signing and the best scorer of a season. Play time is not in a save, so it is left out.
import { openCareer, seasonText } from './career.js';
import { feeText, SITE } from './review.js';
import { listSaves } from './saves.js';
import { cardOn } from './christmas.js';
import { language, onLanguage, t, tn } from './i18n.js';
import { cardFigures, drawCardArt, PORTRAIT } from './yearcardart.js';
const PAGE_FONT = (size, weight = 400) => `${weight} ${size}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

export const YEAR = 2026;
export const CARD = PORTRAIT;                                      // a portrait picture: whole in a phone's feed and stories
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const raw = (s) => `<span data-raw>${esc(s)}</span>`;
const SITE_URL = `https://${SITE}`;
// The link of a share: the site's short page of this card (https://cm0102.app/y/<id>, yearlink.mjs), whose preview in
// Facebook, X and WhatsApp is the card itself, drawn by the server from the figures it keeps 90 days (the owner, 10
// December 2026: a short link). The page asks for it as soon as the card is drawn, so it is ready on a tap. Until it is back (or if it fails) a share carries the
// site's bare address; an icon tapped meanwhile opens its window at once and sends it on when the link comes.
let figures = null, signed = null, asking = null;
const cardLink = () => signed ?? SITE_URL;
function askLink(f, log) {
  signed = null;
  const mine = asking = fetch('/api/yearcard/link', { method: 'POST', headers: { 'x-cm': '1' }, body: JSON.stringify(f) })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (typeof j?.url === 'string' ? j.url : null)).catch(() => null)
    // Always the main site's address (a link made on the preview keeps its query: it holds on the main site when both
    // share the secret).
    // The short link (/y/<id>) on the address of the site that made it, this page's (review C90: a link made on the
    // preview names the preview, which serves it; after the promote the main site names itself).
    .then((url) => {
      let path = null;
      try { const u = new URL(url); if (/^\/y\/[A-Za-z0-9_-]{11}$/.test(u.pathname)) path = u.pathname; } catch { /* none */ }
      if (mine === asking) { signed = path ? `${location.origin}${path}` : null; if (!path) log('page: year card: no short link, the bare address'); }
      return signed;
    });
  return mine;
}
// The line of a post (the share sheet's text, and the links below the card, which cannot carry the picture).
const postText = () => t('My {year} in Championship Manager 01/02, played in the browser:', { year: YEAR });
// The sites' own share pages (a link: they cannot take the picture), with their marks drawn inline: no script of theirs.
// Each button is the brand's own (index.html): its colour, its mark in white (the owner, 10 December 2026).
const POSTS = [
  ['facebook', 'Facebook', (text, url) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    '<path fill="#fff" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12Z"/>'
    + '<path fill="#1877f2" d="m16.7 15.5.5-3.5h-3.4V9.8c0-1 .5-1.9 2-1.9h1.5v-3s-1.4-.2-2.7-.2c-2.7 0-4.5 1.7-4.5 4.7V12h-3v3.5h3v8.4a12 12 0 0 0 3.7 0v-8.4h2.9Z"/>'],
  ['x', 'X', (text, url) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
    '<path fill="currentColor" d="M17.8 2.3h3.3l-7.2 8.2 8.5 11.2h-6.6l-5.2-6.8-5.9 6.8H1.4l7.7-8.8L1 2.3h6.8l4.7 6.2 5.3-6.2Zm-1.2 17.4h1.8L6.6 4.2H4.6l12 15.5Z"/>'],
  ['whatsapp', 'WhatsApp', (text, url) => `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    '<path fill="#fff" d="M12 1.5A10.4 10.4 0 0 0 3 17.1L1.6 22.4l5.4-1.4A10.4 10.4 0 1 0 12 1.5Z"/>'
    + '<path fill="#25d366" d="M17.3 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1l-.9 1.1c-.2.2-.3.2-.6.1a7.4 7.4 0 0 1-3.6-3.2c-.3-.5.3-.4.8-1.4.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.8.4 3.5 3.5 0 0 0-1.1 2.6c0 1.5 1.1 3 1.3 3.2.2.2 2.2 3.3 5.2 4.6 1.9.8 2.7.9 3.6.7.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3Z"/>'],
];
const SHARE_ICON = '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0-12-4 4m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>';
const DOWNLOAD_ICON = '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14"/>';
const svg = (paths, size = 18) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false">${paths}</svg>`;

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
  return drawCardArt(canvas, cardFigures(s, language()), { t, tn, fee: feeText, font: PAGE_FONT });
}

// The dialog #yearcard (index.html). FS, readBlob(FS, path), dir: the saves (saves.js). Opened from Help (while the card
// is on) and from the note of 24 December in What's new.
export function mountYearCard({ FS, readBlob, dir, log = () => {}, toast = () => {} }) {
  const dialog = $('yearcard'), body = $('yearcard-body');
  let summary = null, busy = false, request = 0, opener = null, returnTo = null;
  // The X at the top right is the one close (the owner, 10 December 2026), with Escape and a tap on the backdrop (a
  // click on the dialog element itself that lands outside its box). On close, the focus goes back to what opened it,
  // or where that is gone (Help closes as the card opens) to returnTo (Help's button).
  // Only a press that began on the backdrop too: a text drag from the note out onto it keeps the card (review C93).
  $('yearcard-x').onclick = () => dialog.close();
  const onBackdrop = (e) => {
    if (e.target !== dialog) return false;
    const b = dialog.getBoundingClientRect();
    return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom;
  };
  let pressedOnBackdrop = false;
  dialog.addEventListener('pointerdown', (e) => { pressedOnBackdrop = onBackdrop(e); });
  dialog.addEventListener('click', (e) => {
    const close = pressedOnBackdrop && onBackdrop(e);
    pressedOnBackdrop = false;
    if (close) dialog.close();
  });
  const shown = (el) => el?.isConnected && (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null);
  dialog.addEventListener('close', () => {
    request++;
    const to = [opener, returnTo].find(shown);
    opener = returnTo = null;
    if (to) setTimeout(() => to.focus({ preventScroll: true }));
  });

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
      <p class="small yc-note">${esc(t('Made in your browser from your saved games, which the card only reads. To make the share links, the card\'s figures and names are kept on our server for 90 days.'))}</p>`;
    const canvas = $('yearcard-canvas');
    figures = cardFigures(s, language());
    drawCard(canvas, s);
    canvas.setAttribute('aria-label', t('My {year} in CM', { year: YEAR }));
    showActions(canvas);
  }

  // The footer's buttons (index.html #yearcard-actions), always in view, on one row where it fits: Share… (the
  // main one, the only one that carries the picture), Facebook, X and WhatsApp (their share pages, with a line and the
  // site's address), and Download as an icon (the owner, 10 December 2026: no Copy image button; Share… still copies
  // the picture where there is no share sheet).
  const actions = $('yearcard-actions');
  const canCopy = () => typeof ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function';
  function showActions(canvas) {
    actions.innerHTML = `<button type="button" class="primary yc-share" id="yearcard-share">${svg(SHARE_ICON)}<span>${esc(t('Share…'))}</span></button>
      ${POSTS.map(([key, name, url, icon]) => `<a class="button yc-social" data-post="${key}" href="${esc(url(postText(), cardLink()))}" target="_blank" rel="noopener"
        aria-label="${esc(name)}" title="${esc(name)}">${svg(icon, 22)}</a>`).join('')}
      <button type="button" class="yc-social" id="yearcard-download" aria-label="${esc(t('Download'))}" title="${esc(t('Download'))}">${svg(DOWNLOAD_ICON)}</button>`;
    actions.hidden = false;
    fitActions();
    const png = () => new Promise((res) => canvas.toBlob(res, 'image/png'));
    $('yearcard-share').onclick = () => share(png);
    $('yearcard-download').onclick = () => download(png);
    const posts = [...actions.querySelectorAll('[data-post]')];
    const hrefOf = (key) => POSTS.find((x) => x[0] === key)[2](postText(), cardLink());
    askLink(figures, log).then(() => { for (const a of posts) a.href = hrefOf(a.dataset.post); });
    for (const a of posts) a.addEventListener('click', (e) => {
      log(`page: year card: shared to ${a.dataset.post}`);
      if (signed || !asking) return;                         // the link is ready (or never coming): the href as it is
      // Not back yet: the window opens on the tap (a later one would be blocked), and goes on when the link comes.
      e.preventDefault();
      const w = window.open('about:blank', '_blank');
      if (w) w.opener = null;
      asking.then(() => { const href = hrefOf(a.dataset.post); if (w) w.location.href = href; else window.open(href, '_blank', 'noopener'); });
    });
  }
  const hideActions = () => { actions.hidden = true; actions.innerHTML = ''; };
  // One row where Share… and the four icons fit; else Share… the first row, the icons the second (index.html .yc-stack).
  function fitActions() {
    if (actions.hidden) return;
    actions.classList.remove('yc-stack');
    if (actions.scrollWidth > actions.clientWidth + 0.5) actions.classList.add('yc-stack');
  }
  let fitWidth = 0;                                   // only a change of width fits again (the stack changes the height)
  if (typeof ResizeObserver === 'function') new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w !== fitWidth) { fitWidth = w; fitActions(); } }).observe(dialog);
  document.fonts?.ready?.then(fitActions).catch(() => {});
  onLanguage(() => { if (dialog.open) draw(); });

  const NAME = `my-${YEAR}-in-cm.png`;
  // Share…: the system's share sheet with the PNG wherever it takes a file (phones, Safari and Chrome on a Mac); with
  // text and the link where it takes no file; with no share sheet at all, the picture (or the link) to the clipboard.
  async function share(png) {
    const blob = await png();
    if (!blob) return;
    const file = new File([blob], NAME, { type: 'image/png' }), title = t('My {year} in CM', { year: YEAR });
    if (typeof navigator.share === 'function') {
      const withFile = Boolean(navigator.canShare?.({ files: [file] }));
      try {
        await navigator.share(withFile ? { files: [file], title, text: `${postText()} ${cardLink()}` } : { title, text: postText(), url: cardLink() });
        log(`page: year card shared${withFile ? '' : ' (text and link)'}`);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
        log(`page: year card: share: ${err?.message}; copied instead`);
      }
    }
    if (canCopy()) { await copy(async () => blob); return; }
    try { await navigator.clipboard.writeText(`${postText()} ${cardLink()}`); toast(t('Copied'), { ms: 2500 }); }
    catch { toast(t('The browser did not copy the picture: use Download.'), { kind: 'bad' }); }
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

  async function open({ from = null } = {}) {
    if (busy) return;
    busy = true;
    if (!dialog.open) { opener = document.activeElement; returnTo = from; }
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
