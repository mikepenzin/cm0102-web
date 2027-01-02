// Online play's page (docs/specs/2026-12-14-browser-online-play-spec.md, slice 3): the Online panel, the bar's Online
// button (the owner, 16 December 2026: players could not find others to play with). Four tabs:
// - Open games (features.js online-open-games, Club Legends first): the games hosts have listed, each a button that
//   joins it the way a code does (?join=<code>). A host lists its game on the other tab ("List my game in Open games",
//   on by default but for a career with other human managers; a limit of players, 2 by default; an optional nickname,
//   never an email). The lobby shows a listing while the host's heartbeat comes and
//   the game has a place free (online.mjs).
// - My games (features.js online-my-games, Club Legends first; docs/specs/2026-12-16-online-my-games.md): the careers
//   this browser hosted (code, link, Copy, Share, Host again) and the games it joined (Join again, whether the host is
//   online now), each with Remove. A career keeps its code, so friends open the same link next time.
// - Host a game and Join a game (docs/superpowers/specs/2026-12-20-online-tabs-design.md, the owner's of 20 December
//   2026): what was the Host and join tab (before that Settings, Online), split in two, each in numbered steps. Host a
//   game: 1 start a network game, 2 invite your friends, 3 how your friends join (the PC game by address among them).
//   Join a game: 1 the code, 2 this browser or the PC game on this PC, 3 in the PC game. The invite card of a link uses
//   Join a game's steps and words. Settings has no Online tab: the bar's Online button is the one place.
//
// Host a game (features.js online-play, Club Legends first): the host starts a network game in the game itself (Network
// Play, Start Network Game); this tab shows its invite link and code while the game is open online. Hosting is for
// members (Squad Player and higher) for good, and for a Club Legend while it is early: everyone else sees the locked
// line, and after the early days "Hosting is for members · joining is free" (review C131). The game's own Start Network
// Game is refused for them too (host/net_web.c), and the page says why.
// Friends on the PC game (features.js online-plain-pc, the same rules): the host lets friends who play the standard PC
// game join through CM01/02.app Link.
// With no download (features.js online-pc-address, Club Legends first; onlinepc.mjs): where the relay names its PC
// address (GET /v1/pc), a host that lets PC friends in offers this too, and its tab says what the friend does: open the
// link on that PC, click Join from the PC game (the invite card arms the PC's IPv4 address, with the game password),
// then type the address in Join Network Game. The invite card offers it first, Link after it. Tried and tested with the real 3.9.68 (the owner, 21 December 2026).
// Join a friend's game: free for everyone, signed in or not. The page loads again with ?join=<code>, and the game walks
// its own screens to the game (win/invite.c).
// On ?join=<code>, a card says how a friend on the standard PC game joins instead (CM01/02.app Link, Windows), with what
// Windows shows for an app that is not signed yet (SmartScreen: More info, then Run anyway).
// A friend whose host switched apps (a phone) sees "The host has paused the game" until the host is back.
// Hosting from a phone (features.js online-phone-host, Club Legends first, marked Experimental; phonehost.js): a phone
// hosts only where that key is on for the player too; everyone else on a phone sees its locked line in place of Host a
// game. While a phone hosts, the tab says to keep the page open, and, with no screen wake lock, to set Auto-Lock to Never.
import { language, onLanguage, t, tn } from './i18n.js';
import { badgeHtml, earlyDate, earlyState, isHidden, isUnreleased, lockedHtml } from './early.js';
import { KEY as PHONE_KEY, createPhoneHost } from './phonehost.js';
import { KEY as RELOAD_KEY, RESUME_MS, createReloadPause, restoreNetworkGame } from './reloadpause.js';
import { openModal } from './modal.js';
import { browserStorage } from './online.js';
import { managersToTakeBack, hostHasManager, friendScreen } from './managerstatus.js';
import { newestAuto, ownerOfAuto } from './saves.js';
import { waitingHtml, dropToast } from './ui.js';

export const KEY = 'online-play';
export const GAMES_KEY = 'online-open-games';
export const MINE_KEY = 'online-my-games';
const NICK_STORE = 'cm0102-online-nick', MAX_STORE = 'cm0102-online-max';
export const GAMES_REFRESH_MS = 20000;               // the finder asks the lobby again while it is in view
export const PLAIN_KEY = 'online-plain-pc';
export const PC_KEY = 'online-pc-address';
// The browser tip (features.js browser-tip, everyone from the first day: the owner's call of 16 December 2026): on a phone that is in a browser, not in the installed app.
const TIP_STORE = 'cm0102-browser-tip';
// CM01/02.app Link's installer, from the site's own address (linkdownload.mjs, the newest link-v release). The page asks
// it once (HEAD) and shows the download only when there is one.
export const LINK_DOWNLOAD = '/download/link-windows';
// The site cannot reach GitHub (502, or no answer): the download is GitHub's own newest release, never no link (C158).
export const LINK_GITHUB = 'https://github.com/mikepenzin/cm0102-web/releases/latest';
const CODE_RE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
const LEVELS = ['free', 'supporter', 'squad', 'legend'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const PLAIN_STORE = 'cm0102-online-plain-pc';
const RJ_HOST_AWAY = 6, RJ_FULL = 5;                 // online.js RJ.HOST_AWAY, RJ.FULL (win/relay.h)
// The arming's length when the relay does not say (onlinepc.mjs ARM_SECONDS).
const ARM_SECONDS_DEFAULT = 600;
const armSecs = (s) => (Number(s) > 0 ? Number(s) : ARM_SECONDS_DEFAULT);

// What Share sends: the link with a short note for a friend who has the game on their Home Screen (a link opens in the
// browser and never in that app, and its saves are not there). The link is in the text, not beside it: a share sheet
// that shows both would show the link twice.
export const inviteMessage = (code, url) => t('Join my CM01/02 game: {url}. Have CM01/02 on your Home Screen? Open it there, tap Network Play and enter the code {code}.', { url, code });

// The copy icon beside a value (the link, the code): two overlapping squares, a check mark for 2 s once it is copied
// (copyText below sets data-copied). The label is its aria-label and title; the text of the value stays beside it.
export const copyIconButton = (id, label) => `<button type="button" class="copy-icon" id="${id}" aria-label="${esc(label)}" title="${esc(label)}">
  <svg class="ci-copy" viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/></svg>
  <svg class="ci-done" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`;

// Whether the browser tip shows: a phone (phone: phonehost.js phoneKind's) that is not in the installed app, and the tip
// not closed. dismissed: what the player closed, '1' for the plain tip or the invite's code; a new invite shows it again.
export function browserTipWanted({ phone, standalone, dismissed = '', joinCode = '' }) {
  return Boolean(phone) && !standalone && dismissed !== (joinCode || '1');
}
const inApp = () => (globalThis.matchMedia?.('(display-mode: standalone)').matches || globalThis.matchMedia?.('(display-mode: fullscreen)').matches
  || globalThis.navigator?.standalone === true) === true;

// Whether this player may host, and why not: 'ok', 'locked' (early, not a Club Legend), or 'members' (after the early
// days, below Squad Player). The server's host pass makes the same check (onlinepass.mjs). phone: phonehost.js
// phoneKind's, for the page's own hosting: a phone also needs online-phone-host ('phone-locked' while it is early and
// the player is not a Club Legend). The server cannot tell a phone, so its pass does not check this one.
export function hostAccess(me, key = KEY, phone = null) {
  const state = earlyState(me, key);
  if (phone && key === KEY && state !== 'locked' && earlyState(me, PHONE_KEY) === 'locked') {
    const rest = hostAccess(me, key);
    return rest === 'ok' ? 'phone-locked' : rest;
  }
  if (state === 'locked') return 'locked';
  if (state === 'early') return 'ok';                     // a Club Legend (or an admin) while it is early
  return LEVELS.indexOf(me?.user?.level ?? 'free') >= LEVELS.indexOf('squad') ? 'ok' : 'members';
}

// online: online.js's (Module.cmOnline). account: account.js's. base(): the site's address for the invite link.
// restartTo(url): the page stores the saves, then loads url (loader.js).
// phone: phonehost.js phoneKind's (null on a PC). wakeLock: navigator.wakeLock (tests give their own).
export function mountOnlineUi({ online, account, install = null, joinCode = '', backTo = null, base = () => location.origin, restartTo = (url) => { location.href = url; },
  isRunning = () => false, confirmFn = (text) => globalThis.confirm(text),
  toast = () => {}, storage = browserStorage(), phone = null, wakeLock = globalThis.navigator?.wakeLock, log = () => {}, onSaved = () => {},
  fetchFn = (...a) => globalThis.fetch(...a), onPageKey = null }) {
  const $ = (id) => document.getElementById(id);
  const panel = $('settings-online-body');           // the Host a game tab of the Online panel
  const dialog = $('online'), gamesBody = $('online-games-body');
  const me = () => account.me;
  const access = () => hostAccess(me(), KEY, phone);
  const phoneHost = phone ? createPhoneHost({ online, kind: phone, wakeLock, toast, t, log, onChange: () => draw() }) : null;
  // A host's reload is a pause (reloadpause.js; features.js online-reload-pause, Club Legends first).
  const reloadState = () => earlyState(me(), RELOAD_KEY);
  const reloadPause = createReloadPause({ online, allowed: () => access() === 'ok' && reloadState() !== 'locked', storage, log, managersAway: () => managersToTakeBack(engine()) });
  let plainPc = false;
  try { plainPc = storage?.getItem(PLAIN_STORE) === '1'; } catch { /* no storage */ }

  const plainAllowed = () => hostAccess(me(), PLAIN_KEY) === 'ok';
  // Whether the site has a Link installer to give (no release yet: the download is not shown).
  // linkHref: the site's route, GitHub's newest release when the site cannot tell (C158), or null when there is no release.
  let linkHref = null;
  const link = { href: null, pc: null };             // what the site and the relay have; linkHref and pcInfo: what this player is shown
  // Not released to this player (early.js isHidden): nothing of it shows, not on a friend's side either.
  const gone = (key) => isHidden(me(), key);
  function released() { linkHref = gone(PLAIN_KEY) ? null : link.href; pcInfo = gone(PLAIN_KEY) || gone(PC_KEY) ? null : link.pc; }
  fetchFn(LINK_DOWNLOAD, { method: 'HEAD' }).then((r) => (r.ok ? LINK_DOWNLOAD : r.status === 404 ? null : LINK_GITHUB), () => LINK_GITHUB).then((href) => {
    link.href = href;
    released();
    if (!href) return;
    draw();
    drawJoinPc();
    const card = $('online-invite');
    if (card && !card.hidden) inviteCard({ again: true });
  });
  // The relay's PC address ({ address, arm }), or null where it names none: then nothing of it shows.
  let pcInfo = null;
  const pcState = () => earlyState(me(), PC_KEY);
  Promise.resolve(online.pcInfo?.()).then((i) => {
    link.pc = i ?? null;
    released();
    if (!pcInfo) return;
    apply();
    draw();
    drawJoinPc();
    const card = $('online-invite');
    if (card && !card.hidden) inviteCard({ again: true });
  }, () => {});
  const apply = () => online.configure({ plainPc: plainPc && plainAllowed(), pcAddress: Boolean(pcInfo) && plainPc && plainAllowed() && pcState() !== 'locked' });
  // A friend's join that found the host away (the owner's test of 15 December 2026: host and friend on one phone, in
  // two apps: switching apps pauses the host's page). The game's box says it in English; the toast in the player's language.
  online.configure({ onJoinRefused: (state, { open = false } = {}) => { if (state === RJ_FULL && open) toast(t('This game\'s places in Open games are taken: its host chose how many. A friend with the host\'s link can still join.'), { kind: 'bad', ms: 9000 });
    if (state === RJ_HOST_AWAY) toast(t('The host\'s game is paused: the host left the page or switched apps. Try again when they are back. Hosting and joining on one phone does not work: the host\'s page pauses when you switch apps.'), { kind: 'bad', ms: 12000 }); } });
  online.configure({ host: () => access() === 'ok', onHostRefused: () => toast(refusedText()), onSaved: (ok) => { phoneHost?.saved(ok); if (ok) onSaved(); },
    onOnlineSaved: (ok, files) => { reloadPause.saved(ok, files); if (ok) onSaved(); } });
  apply();

  function refusedText() {
    const a = access();
    if (gone(KEY) || (a === 'phone-locked' && gone(PHONE_KEY))) return t('Online games are not available now, try again later.');
    return a === 'members' ? t('Hosting is for members · joining is free')
      : a === 'phone-locked' ? t('Hosting from a phone is an experiment: Club Legends try it first.')
        : t('Club Legends host online games now; members later.');
  }
  const relayDownText = () => t('Your friends cannot reach your game now: this page cannot connect to the relay. It keeps trying; check your internet connection and keep this page open.');
  const offlineText = () => t('Your game is a network game, but Online play is off, so it is not online: turn Online play on in Bosman Edition Options, Network tab.');
  // Why a hosted game is not open online (online.js host states 3 to 5, and the host pass's refusals).
  function outcomeText(info) {
    if (info.state === 5) return t('Online games are not available right now. Your game tries again by itself every minute.');
    if (info.state === 4) return t('Online games are not available now, try again later.');
    if (info.refusal === 'sign_in') return t('Sign in to host a game online.');
    if (info.refusal === 'need_legend' && !gone(KEY)) return t('Club Legends host online games now; members later.');
    if (info.refusal === 'need_member') return t('Hosting is for members · joining is free');
    if (info.refusal === 'no_pass' || info.refusal === 'need_legend') return refusedText();
    return t('The online list did not take your game ({why}).', { why: info.refusal || '?' });
  }
  const lockedLine = (key) => (hostAccess(me(), key) === 'locked'
    ? lockedHtml(me()?.early?.features?.[key], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })
    : `<p class="small early-locked">${esc(t('Hosting is for members · joining is free'))}</p>`);

  function inviteUrl(code) { return `${base().replace(/\/+$/, '')}/?join=${code}`; }

  // A phone where online-phone-host is not on for this player: its locked line, under the heading.
  const phoneLocked = () => (gone(PHONE_KEY) ? `<h3>${esc(t('Host a game'))}</h3><p class="small">${esc(t('To host a game, open this page on a computer.'))}</p>` : `<h3>${esc(t('Host a game'))}</h3>
    <p class="small">${esc(t('Hosting from a phone is an experiment: Club Legends try it first.'))}</p>
    ${lockedHtml(me()?.early?.features?.[PHONE_KEY], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })}`);

  // While the game is open online: what a reload or a close of this page does. With online-reload-pause the game waits
  // RESUME_MS and saves itself as "<career> (online)"; without it, closing the page ends the game (C145), and a player
  // below Club Legend sees the locked line of the feature.
  function reloadHtml(info) {
    const keep = `<p class="small"><b>${esc(t('Keep this page open while your friends play: closing it ends the game for them.'))}</b></p>`;
    const rs = reloadState();
    if (gone(RELOAD_KEY)) return keep;
    if (rs === 'locked') {
      return `${keep}<p class="small">${esc(t('A reload of this page pauses the game for your friends, and the game saves itself while you host.'))}</p>
        ${lockedHtml(me()?.early?.features?.[RELOAD_KEY], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })}`;
    }
    const files = reloadPause.state.files;
    return `<p class="small" id="online-reload-line"><b>${esc(t('If this page reloads or closes, the game waits {minutes} minutes for you, and your friends join again when you are back.', { minutes: RESUME_MS / 60000 }))}</b>${rs === 'early' ? ` ${badgeHtml(me(), RELOAD_KEY)}` : ''}</p>
      <p class="small">${esc(files ? t('The game saves itself every 5 minutes as {name}, beside your own save, which it never changes.', { name: `${files.online}.sav` })
        : t('The game saves itself every 5 minutes, beside your own save, which it never changes.'))}</p>`;
  }

  // A numbered step (docs/superpowers/specs/2026-12-20-online-tabs-design.md, the owner's of 20 December 2026): Host a
  // game, Join a game and the friend's invite card. done: a check mark in place of its number; off: dimmed until the
  // step is reached (its controls still work: nothing a player could do before is held back).
  // Its state shows (the owner's "step should be visibly detectable", 21 December 2026): 'current' (the step to do now:
  // accent border, a filled number), 'done' (a check mark, calmer) or 'wait' (dimmed, with a line saying what it waits
  // for). Only the step's look is dimmed: its controls work in every state (List my game in Open games and the rest
  // may be set before the game is online). setStep changes a step drawn already, so a state follows at once.
  const STEP_CLASS = { current: 'current', done: 'done', wait: 'off' };
  const stepHtml = (id, n, title, body, { state = 'current', wait = '', waitId = '' } = {}) => `<li class="online-step ${STEP_CLASS[state]}" id="${id}" data-state="${state}" data-n="${n}">
    <h4><span class="online-step-n" aria-hidden="true">${state === 'done' ? '✓' : n}</span><span>${esc(title)}</span></h4>
    <p class="small online-step-wait"${waitId ? ` id="${waitId}"` : ''}${state === 'wait' && wait ? '' : ' hidden'}>${esc(wait)}</p>${body}</li>`;
  function setStep(li, state, wait = '') {
    if (!li) return;
    li.classList.remove('current', 'done', 'off');
    li.classList.add(STEP_CLASS[state]);
    li.dataset.state = state;
    li.querySelector('.online-step-n').textContent = state === 'done' ? '✓' : li.dataset.n;
    const w = li.querySelector('.online-step-wait');
    if (w) { w.hidden = !(state === 'wait' && wait); w.textContent = wait; }
  }
  // A sentence with the address the PC game types, the address drawn large (one text, one placeholder).
  const withAddress = (text, address) => esc(text).replace(esc(address), `<span class="online-address" data-raw>${esc(address)}</span>`);

  // Host a game, in three steps: 1 start a network game (ticked once it is online), 2 invite your friends, 3 how your
  // friends join (in a browser; on the PC game by address, or with CM01/02.app Link). Every line of the former Host and
  // join tab is in a step; the Kick line under them.
  // The invite counts as sent once Copy link, Copy code or Share was used for this hosting (online.js session): step 2
  // is done then, and step 3 (how your friends join) is the current one.
  let inviteSent = null;
  function hostSteps(info = online.hostInfo()) {
    const live = !info.offline && info.state === 2 && Boolean(info.code);
    const sent = live && inviteSent === info.session;
    const one = t('Waits for step 1: your game online.');
    return [[live ? 'done' : 'current'], live ? [sent ? 'done' : 'current'] : ['wait', one],
      live ? (sent ? ['current'] : ['wait', t('Waits for step 2: your invite sent (Copy or Share).')]) : ['wait', one]];
  }
  function applyHostSteps() { hostSteps().forEach(([st, w], i) => setStep($(`online-host-step-${i + 1}`), st, w)); }
  function hostHtml() {
    if (gone(KEY)) return '';
    const a = access();
    if (a === 'phone-locked') return phoneLocked();
    if (a !== 'ok') return lockedLine(KEY);
    const badged = [KEY, ...(phone ? [PHONE_KEY] : [])].filter((k) => earlyState(me(), k) === 'early');
    const early = badged.length ? ` ${badgeHtml(me(), badged.find((k) => isUnreleased(me(), k)) ?? badged[0])}` : '';
    const experimental = phone ? ` <span class="early-badge online-experimental">${esc(t('Experimental'))}</span>` : '';
    const phoneLines = (phoneHost?.lines() ?? []).map((l, i) => `<p class="small${i === 0 ? ' online-phone-note' : ''}">${i === 0 ? `<b>${esc(l)}</b>` : esc(l)}</p>`).join('');
    const info = online.hostInfo();
    const live = !info.offline && info.state === 2 && Boolean(info.code);
    const steps = hostSteps(info);
    let status = '';
    if (info.offline) status = `<p class="small bad">${esc(offlineText())}</p>`;
    else if (live) status = `<p class="small"><b>${esc(t('Your game is online.'))}</b></p>`;
    else if (info.state === 1) status = `<p class="small">${esc(t('Opening your game online…'))}</p>`;
    else if (info.state === 3 || info.state === 4 || info.state === 5) status = `<p class="small bad">${esc(outcomeText(info))}</p>`;
    const one = `${live ? '' : `<p class="small online-step-hint">${esc(t('In the game: on the start screen, click Network Play, then Start Network Game for a new career or Restore Network Game for a saved one.'))}</p>`}
      <p class="small">${esc(t('A game password is set in the game: Bosman Edition Options, Network tab.'))}</p>
      ${live ? '' : `<p class="small">${esc(t('A career you opened with Restore Saved Game is not hosted. To host it: Game Options, Save Game; then Game Options, Restart Game; then, on the start screen, Network Play, Restore Network Game.'))}</p>`}
      ${status}`;
    const invite = live ? `<p class="row small"><span id="online-host-code">${esc(t('Code: {code}', { code: info.code }))}</span> ${copyIconButton('online-host-copy-code', t('Copy code'))}</p>
        <p class="row"><span id="online-host-link" class="link-text" data-raw>${esc(inviteUrl(info.code))}</span>
        ${copyIconButton('online-host-copy', t('Copy link'))}
        <button type="button" class="primary" id="online-host-share">${esc(t('Share'))}</button></p>`
      : `<p class="small online-step-hint">${esc(t('Your invite link and code show here once your game is online.'))}</p>`;
    const plain = plainAllowed()
      ? `<p class="row"><label class="check"><input type="checkbox" id="online-plain"${plainPc ? ' checked' : ''}> <span>${esc(t('Friends on the PC game may join'))}</span></label>
          ${earlyState(me(), PLAIN_KEY) === 'early' ? badgeHtml(me(), PLAIN_KEY) : ''}</p>
         <div id="online-pc-extra">${pcExtraHtml()}</div>
         ${linkHref ? `<p class="small"><a id="online-link-download" href="${linkHref}"${linkHref === LINK_DOWNLOAD ? ' download' : ' target="_blank" rel="noopener"'}>${esc(t('Download CM01/02.app Link for Windows'))}</a></p>` : ''}`
      : '';
    const two = `${invite}${listHtml()}${plain}${live ? `${reloadHtml(info)}${phoneLines}` : ''}
      ${live && info.relayDown ? `<p class="small bad" id="online-relay-down">${esc(relayDownText())}</p>` : ''}`;
    const three = `<div class="online-box"><b>${esc(t('In a browser'))}</b><p class="small">${esc(t('Friends open the link and join free.'))}</p></div>
      <div id="online-pc-box">${pcBoxHtml()}</div>`;
    const phoneIntro = phone ? `<p class="small">${esc(t('Hosting from a phone is an experiment. Your friends play while this page stays open on your phone.'))}</p>` : '';
    return `<h3>${esc(t('Host a game'))}${early}${experimental}</h3>${phoneIntro}${live ? managersHtml() : ''}
      <ol class="online-steps" id="online-host-steps">
        ${stepHtml('online-host-step-1', 1, t('Start a network game'), one, { state: steps[0][0] })}
        ${stepHtml('online-host-step-2', 2, t('Invite your friends'), two, { state: steps[1][0], wait: steps[1][1] })}
        ${stepHtml('online-host-step-3', 3, t('How your friends join'), three, { state: steps[2][0], wait: steps[2][1] })}
      </ol>
      ${live ? `<p class="small">${esc(t('To remove a player from your game: Bosman Edition Options, Network tab, Kick.'))}</p>` : ''}`;
  }

  // A restored game waits at the game's Manager Status, where Finish is grey with no word why (managerstatus.js): what to do.
  // toldManagers: the hosting (online.js session) that had the message: once each, for the game's password box is another screen.
  // stillWaits: when it is said once more, with how many are missing (a player's report of 31 December 2026: every friend connected, none
  // had clicked their name). friendSaw: a friend's screen (friendScreen); friendTold: what this page said to the friend, once each.
  const STILL_WAITS_MS = 60000;
  // hostSaid, friendSaid: the message of each that may still stand; it goes when its moment has passed (review C396).
  let toTakeBack = 0, toldManagers = null, stillWaits = 0, hostSaid = null, friendSaw = '', friendMissed = 0, friendSaid = null;
  const friendTold = new Set();
  const missingText = () => tn(toTakeBack, { one: '{n} manager is still to take back.', other: '{n} managers are still to take back.' });
  const managersHtml = () => `<div class="online-box" id="online-managers" role="status"${toTakeBack ? '' : ' hidden'}><b>${esc(t('Your game waits for its managers'))}</b>
      <p class="small" id="online-managers-missing">${esc(missingText())}</p>
      <ol class="small"><li>${esc(t('Close this window. In the game, click your own name, and type your manager password if the game asks for it.'))}</li>
        <li>${esc(t('Your friends open your invite link. Connecting is not enough: each friend clicks their own name in their own game.'))}</li>
        <li>${esc(t('Finish works once every row says Playing.'))}</li></ol>
      <p class="small">${esc(t('A friend cannot come? Click their name yourself. If their manager has a password, you need it.'))}</p></div>`;
  function managersTick() {
    const info = hosted();
    toTakeBack = info ? managersToTakeBack(engine()) : 0;
    if ($('online-managers')) $('online-managers').hidden = !toTakeBack;
    if ($('online-managers-missing') && $('online-managers-missing').textContent !== missingText()) $('online-managers-missing').textContent = missingText();
    if (!info) friendTick();
    if (hostSaid && (!toTakeBack || (hostSaid.own ? hostHasManager() : hostSaid.n !== toTakeBack))) { dropToast(hostSaid.text); hostSaid = null; }
    if (!toTakeBack || document.querySelector('dialog[open]')) return;
    const first = toldManagers !== info.session;
    if (!first && (!stillWaits || Date.now() < stillWaits)) return;
    // The host's own manager is missing too: to click their name, first or again (review C397). Then the friends', once.
    const own = !hostHasManager();
    toldManagers = info.session, stillWaits = own || first ? Date.now() + STILL_WAITS_MS : 0;
    if (first && !own) return;                            // taken already, with the window open: the friends' in a minute
    log(`page: online: the game ${first ? 'waits at Manager Status' : 'still waits at Manager Status'} for ${toTakeBack} of its managers`);
    hostSaid = { own, n: toTakeBack, text: own ? t('Click your name to take your team back. Finish works once every row says Playing.')
      : tn(toTakeBack, { one: 'Finish waits for {n} more manager. Connecting is not enough: each friend clicks their own name in their own game.',
        other: 'Finish waits for {n} more managers. Connecting is not enough: each friend clicks their own name in their own game.' }) };
    toast(hostSaid.text, { ms: own ? 9000 : 12000 });
  }

  // A friend who joined a game that waits at Manager Status: click your own name; then the password box, whose field takes no typing
  // until it is clicked.
  function friendTick() {
    const was = friendSaw, now = online.joinedCode?.() ? friendScreen(globalThis.wasmMemory, was) : '';
    friendMissed = now ? 0 : friendMissed + 1;
    if (now || friendMissed > 2) friendSaw = now;         // a look between two screens sees neither: the last answer for two more
    if (friendSaid && friendSaid.at !== friendSaw) { dropToast(friendSaid.text); friendSaid = null; }
    if (!now || friendTold.has(now) || document.querySelector('dialog[open]')) return;
    friendTold.add(now);
    log(`page: online: a friend at the host's ${now === 'managers' ? 'Manager Status' : 'password box'}`);
    friendSaid = { at: now, text: now === 'managers' ? t('Click your own name in the list to take your team back.')
      : t('Click the dark box, type your manager password and press Enter. Then click Ok.') };
    toast(friendSaid.text, { ms: 12000 });
  }

  // Play on a network career (play.js): it opens for one player, unhosted. Known: the save's name of the online save, or a career of
  // My games. '' for any other save, and for a player who may not host.
  function networkNote(name) {
    if (access() !== 'ok' || gone(KEY)) return '';
    const stem = String(ownerOfAuto(name) ?? name).replace(/\.sav$/i, ''), career = stem.replace(/ \(online\)$/i, '').toLowerCase();
    const mine = (online.myGames?.().hosted ?? []).some((g) => g.career?.toLowerCase() === career);
    if (!mine && !/ \(online\)$/i.test(stem)) return '';
    return mine && mineState() !== 'locked' && !gone(MINE_KEY)
      ? t('{name} is a network game. Play opens it for you alone: your friends cannot join. To host it: Online, My games, Host again.', { name })
      : t('{name} is a network game. Play opens it for you alone: your friends cannot join. To host it: on the start screen, Network Play, Restore Network Game.', { name });
  }

  // The line under "Friends on the PC game may join": drawn again alone when the box changes (the rest of the panel,
  // the nickname and the Open games options included, stays as it is), with step 3's PC box.
  function pcExtraHtml() {
    return `<p class="small">${esc(pcInfo && pcState() !== 'locked' && plainPc ? t('For friends who play the standard PC game (3.9.68).')
      : t('For friends who play the standard PC game (3.9.68). They need CM01/02.app Link for Windows.'))}</p>`;
  }

  // Step 3's PC box: what a PC friend does with no download (online-pc-address) while "Friends on the PC game may join"
  // is ticked: open the link on that PC and click Join from the PC game; within the arming's minutes, Network Game, Join
  // Network Game; type the address (large) and Join. Its locked line where it is not open to this host yet (ticked or
  // not, as before); the Link route where the relay names no address.
  function pcBoxHtml() {
    if (!plainAllowed()) return '';
    const st = pcInfo ? pcState() : null;
    const title = `<b>${esc(t('On the PC game (3.9.68, Windows)'))}</b>`;
    const viaLink = `<p class="small">${esc(t('They join with CM01/02.app Link for Windows: the download is in step 2.'))}</p>`;
    if (st === 'locked') return `<div class="online-box">${title}${lockedHtml(me()?.early?.features?.[PC_KEY], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })}${plainPc ? viaLink : ''}</div>`;
    if (!plainPc) return '';
    if (!pcInfo) return `<div class="online-box">${title}${viaLink}</div>`;
    const code = online.hostInfo().code, n = Math.max(2, Math.floor(armSecs(pcInfo.armSeconds) / 60));
    return `<div class="online-box"><b>${esc(t('On the PC game (3.9.68, Windows), no download'))}</b>
      <div id="online-pc-line"><ol class="small">
        <li>${esc(code ? t('On that PC, they open your link (or type your code {code} in Online, Join a game) and click Join from the PC game.', { code })
          : t('On that PC, they open your link (or type your code in Online, Join a game) and click Join from the PC game.'))}</li>
        <li>${esc(t('Within {n} minutes, in the PC game: Network Game, then Join Network Game.', { n }))}</li>
        <li>${withAddress(t('They type {address} in Join Network Game and click Join.', { address: pcInfo.address }), pcInfo.address)}</li>
      </ol>${st === 'early' ? ` ${badgeHtml(me(), PC_KEY)}` : ''}</div>
      <p class="small">${esc(t('Each click lets in one try, only from that PC\'s internet connection: no VPN, phone or other network in between.'))}</p>
      <p class="small">${esc(t('Not working? They click Join from the PC game again, or use CM01/02.app Link for Windows: the download is in step 2.'))}</p></div>`;
  }

  // Open games, the host's half (the owner, 16 December 2026): "List my game in Open games", on by default (a career
  // with other human managers is not: their places stay theirs), its limit of players (2, one against one, by default)
  // and an optional nickname (never an email). While the game is online, it sits at the top of the hosting lines with
  // a plain line that says whether the game is listed. Not drawn while Open games is locked for this player.
  let nick = '', max = 2;
  try { nick = storage?.getItem(NICK_STORE) ?? ''; max = Number(storage?.getItem(MAX_STORE)) || 2; } catch { /* no storage */ }
  if (!(max >= 2 && max <= 16)) max = 2;
  const gamesState = () => earlyState(me(), GAMES_KEY);
  online.configure({ listDefault: (g) => gamesState() !== 'locked' && (g?.humanClubs?.length ?? 0) <= 1 });
  online.setListing?.({ nick, max });
  function listHtml() {
    if (gamesState() === 'locked') return '';
    const l = online.listingInfo?.() ?? { on: false };
    const options = Array.from({ length: 15 }, (_, i) => i + 2).map((n) => `<option value="${n}"${n === max ? ' selected' : ''}>${esc(n === 2 ? t('2 (one against one)') : String(n))}</option>`).join('');
    return `<p class="row"><label class="check"><input type="checkbox" id="online-list"${l.on ? ' checked' : ''}> <span>${esc(t('List my game in Open games'))}</span></label>
        ${gamesState() === 'early' ? badgeHtml(me(), GAMES_KEY) : ''}</p>
      <p class="small${l.on ? '' : ' bad'}" id="online-list-state"><b>${esc(listText())}</b></p>
      <p class="row" id="online-list-retry-row"${l.state === 'stuck' ? '' : ' hidden'}><button type="button" id="online-list-retry">${esc(t('Try again'))}</button></p>
      <p class="row"><label for="online-max" class="small">${esc(t('Players from Open games, you included'))}</label> <select id="online-max">${options}</select></p>
      <p class="row"><label for="online-nick" class="small">${esc(t('Your nickname there (optional)'))}</label>
        <input id="online-nick" maxlength="24" autocomplete="nickname" spellcheck="false" value="${esc(nick)}" placeholder="${esc(t('Not your email'))}" data-raw></p>`;
  }
  function listText() {
    const l = online.listingInfo?.() ?? { state: 'off' };
    if (l.state === 'off') return l.byDefault && l.reserved ? t('Not listed: this career keeps places for its human managers. Tick it to list the game anyway.')
      : l.wasListed ? t('Not listed now, but this game\'s code was in Open games: anyone who saw it can still join. For a private game, set a game password, or host again for a new code.')
        : t('Not listed: only friends with your link or code can join.');
    if (l.state === 'waiting') return t('Listed in Open games once your game is online.');
    if (l.state === 'sending') return t('Listing your game…');
    // Unticked: not "not listed" until the lobby says so (the owner's report of 16 December 2026).
    if (l.state === 'removing') return t('Removing your game from Open games…');
    if (l.state === 'stuck') return t('Still listed in Open games: removing it did not work. Try again.');
    if (l.state === 'on') return t('Listed in Open games: up to {max} players from there, you included. Friends with your link or code can always join. It leaves the list when its places are taken or you stop hosting.', { max: l.max });
    if (l.error === 'no_list_pass') return t('Listing in Open games is for Club Legends for now.');
    if (l.error === 'name_not_allowed') return t('That nickname is not allowed: no email address or rude words.');
    return t('Open games did not take your game ({why}).', { why: l.error || '?' });
  }
  function showListState() {
    const el = $('online-list-state');
    if (!el) return;
    const want = listText(), on = online.listingInfo?.().on;
    if (el.textContent !== want) el.innerHTML = `<b>${esc(want)}</b>`;
    const state = online.listingInfo?.().state;
    el.classList.toggle('bad', !on && state !== 'removing');
    if ($('online-list-retry-row')) $('online-list-retry-row').hidden = state !== 'stuck';
  }
  function setListed(on) {
    const n = String($('online-nick')?.value ?? nick).trim();
    if (n.includes('@')) {
      if ($('online-list-state')) $('online-list-state').textContent = t('A nickname cannot be an email address.');
      $('online-nick')?.focus();
      return;
    }
    nick = n;
    max = Number($('online-max')?.value) || max;
    try { storage?.setItem(NICK_STORE, n); storage?.setItem(MAX_STORE, String(max)); } catch { /* no storage */ }
    online.setListing({ ...(on === null ? {} : { on }), nick: n, max });
    showListState();
  }

  // Open games, the finder: everyone's while the key is open; a Club Legend's (with the badge) while it is early; the
  // locked line for everyone else. A row joins its game the way a code does.
  let games = null, gamesError = false, gamesTimer = null, gamesAsked = 0;
  function gameRow(g) {
    const seasonText = `${g.season}/${String((g.season + 1) % 100).padStart(2, '0')}`;
    const places = t('{players} of {max} players', { players: g.players, max: g.max });
    const pc = g.plainPc ? t('PC players can join') : t('Browser players only');
    return `<button type="button" class="online-game" data-code="${esc(g.code)}">
      <b data-raw>${esc(g.nick || (g.clubs ?? []).join(', '))}</b>${g.nick ? ` <span data-raw>${esc((g.clubs ?? []).join(', '))}</span>` : ''}
      <span>${esc(t('{database}, season {season}, {date}', { database: g.database, season: seasonText, date: earlyDate(g.day) }))}</span>
      <span>${esc(places)} · ${esc(pc)}${g.password ? ` · ${esc(t('Password needed'))}` : ''}</span></button>`;
  }
  function drawGames() {
    if (!gamesBody) return;
    if (gone(GAMES_KEY)) { gamesBody.innerHTML = ''; return; }
    const state = gamesState();
    const head = `<h3>${esc(t('Open games'))}${state === 'early' ? ` ${badgeHtml(me(), GAMES_KEY)}` : ''}</h3>`;
    if (state === 'locked') {
      gamesBody.innerHTML = `${head}<p class="small">${esc(t('Find a game other players have opened and join it.'))}</p>
        ${lockedHtml(me()?.early?.features?.[GAMES_KEY], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })}`;
      return;
    }
    const list = games === null ? waitingHtml(esc(t('Looking for open games…')), { row: true })
      : gamesError ? `<p class="small bad">${esc(t('Open games could not be loaded. Try again in a moment.'))}</p>`
        : games.length ? `<div id="online-games-list">${games.map(gameRow).join('')}</div>`
          : `<p class="small" id="online-games-empty">${esc(t('No open games right now. Host one and list it, or ask a friend for their code.'))}</p>`;
    gamesBody.innerHTML = `${head}<p class="small">${esc(t('Games other players have listed. Tap one to join it: joining is free.'))}</p>
      ${list}
      <p class="row"><button type="button" id="online-games-refresh">${esc(t('Refresh'))}</button></p>
      <p class="small">${esc(t('Your own game is listed here when you host it, unless you untick "List my game in Open games" on Host a game.'))} ${esc(t('A career with other human managers is listed only when you tick it.'))}</p>`;
    $('online-games-refresh').onclick = () => loadGames();
    for (const b of gamesBody.querySelectorAll('.online-game')) b.onclick = () => joinCodeNow(b.dataset.code, { open: true });
  }
  async function loadGames() {
    if (gamesState() === 'locked') { drawGames(); return; }
    const n = ++gamesAsked;
    const r = await online.openGames();
    if (n !== gamesAsked) return;
    games = r.games, gamesError = !r.ok;
    drawGames();
  }
  const gamesShown = () => dialog?.open && !$('online-games-panel')?.hidden;
  function gamesTick() {
    clearTimeout(gamesTimer);
    if (!gamesShown()) return;
    loadGames();
    gamesTimer = setTimeout(gamesTick, GAMES_REFRESH_MS);
  }

  // My games: the careers this browser hosted and the games it joined (online.js myGames), newest first.
  const mineBody = $('online-mine-body');
  const mineState = () => earlyState(me(), MINE_KEY);
  let hostOnline = {}, againOpen = '';         // the joined games' hosts now (code: state); the career whose Host again is open
  const playedText = (at) => (at ? t('Last played {date}', { date: new Date(at).toLocaleDateString(language() || 'en', { day: 'numeric', month: 'short', year: 'numeric' }) }) : '');
  const seasonLine = (g) => (g.season ? t('{database}, season {season}, {date}', { database: g.database,
    season: `${g.season}/${String((g.season + 1) % 100).padStart(2, '0')}`, date: earlyDate(g.day) }) : '');
  // Host again in one click (reloadpause.js restoreNetworkGame, the engine's Restore Network Game walk; the owner's D3 of
  // 16 December 2026): for a career whose save file name the online save gave (online.js keepCareer). A game in play is
  // closed first, as Play does (play.js): the player says yes, Restart Game, and the walk once the start screen is back
  // (AGAIN_KEY in sessionStorage over the restart, a few minutes at most). The restored game registers with the career's
  // stored code under C170's rule (online.js lobbyHost). Without the file name, or with an engine that has no walk, the
  // steps to click as before. againWalk[key]: { text, steps } of the last try (steps: also the steps to do it by hand).
  const AGAIN_KEY = 'cm0102-host-again', AGAIN_MS = 5 * 60000;
  const againWalk = {};
  const engine = () => globalThis.Module;
  const canWalk = (g) => Boolean(g?.career) && typeof engine()?._rt_web_play_network === 'function' && typeof engine()?.ccall === 'function';
  function againText(code, g) {
    if (code === 3) return t('{name} did not open: a game is in play: press Host again to close it first.', { name: g.name });
    if (code === 8) return t('{name} did not open: another save is opening.', { name: g.name });
    if (code === 9) return t('{name} did not open: neither {online} nor {career} is in your saves.', { name: g.name, online: `${g.career} (online).sav`, career: `${g.career}.sav` });
    return t('Your online game could not open by itself. On the start screen: Network Play, Restore Network Game.');
  }
  // The log names neither the online game nor its career: it goes with an automatic error report (redact.js), which could
  // not tell such a name from any other word.
  function walkAgain(g) {
    const said = (text, steps = false) => { againWalk[g.key] = { text, steps }; againOpen = g.key; drawMine(); };
    const code = restoreNetworkGame({ module: engine(), career: g.career, game: g.name, onEnd: (end) => {
      log(`page: online: host again: ${end ? `the walk stopped (${end})` : 'the game loads it'}`);
      if (end) { said(againText(end, g), end !== 3 && end !== 8); toast(againText(end, g), { kind: 'bad', ms: 9000 }); }
    } });
    log(`page: online: host again: ${code === -1 ? 'the game restores it' : `refused (${code})`}`);
    // The window closes so the player sees the game's screens go by; the row keeps what happened for the next look.
    if (code === -1) { reloadPause.clear(); said(t('Opening {name}…', { name: g.name })); toast(t('Opening {name}…', { name: g.name })); dialog?.close(); return; }
    if (code === -2) { delete againWalk[g.key]; againOpen = g.key; drawMine(); return; }        // no walk: the steps
    said(againText(code, g), code !== 3 && code !== 8);
  }
  function hostAgain(g) {
    if (againOpen === g.key && !canWalk(g)) { againOpen = ''; drawMine(); return; }       // the steps' toggle, as before
    delete againWalk[g.key];
    if (access() !== 'ok' || !canWalk(g)) { againOpen = g.key; drawMine(); return; }
    if (engine()._rt_web_in_game?.()) {
      // C181: a game this tab hosts online ends for its friends: the host is told so, and it ends as a real leave
      // (no reload pause and no Resume note for it: the host chose another career).
      const hosting = online.hostInfo().state === 2;
      if (!confirmFn(hosting ? t('Open {name}? Your online game ends for your friends, and the game in play closes: what you did since your last save is lost.', { name: g.name })
        : t('Open {name}? The game in play closes: what you did since your last save is lost.', { name: g.name }))) return;
      // The note must be stored (read back) before the game in play closes: the walk after the restart relies on it.
      try { const note = JSON.stringify({ key: g.key, at: Date.now() }); sessionStorage.setItem(AGAIN_KEY, note); if (sessionStorage.getItem(AGAIN_KEY) !== note) throw new Error('not stored'); } catch { try { sessionStorage.removeItem(AGAIN_KEY); } catch { /* none */ } againOpen = g.key; drawMine(); return; }
      log(`page: online: host again: the game in play closes first${hosting ? '; the hosted game ends for its friends' : ''}`);
      if (hosting) { reloadPause.clear(); online.stop(); }
      againWalk[g.key] = { text: t('Closing the game in play first…'), steps: false };
      againOpen = g.key;
      drawMine();
      engine().rtRestart?.();
      return;
    }
    walkAgain(g);
  }
  // A Host again waits for the restart (C181: no Resume box for another game meanwhile).
  const againPending = () => { try { return Boolean(sessionStorage.getItem(AGAIN_KEY)); } catch { return false; } };
  // After Restart Game for a Host again: the walk once the game runs again with no game in play.
  function againAfterRestart() {
    let w = null;
    try { w = JSON.parse(sessionStorage.getItem(AGAIN_KEY) ?? 'null'); } catch { return; }
    if (!w) return;
    if (!(Date.now() - w.at < AGAIN_MS)) { try { sessionStorage.removeItem(AGAIN_KEY); } catch { /* none */ } return; }
    if (!isRunning() || engine()?._rt_web_in_game?.()) return;
    try { sessionStorage.removeItem(AGAIN_KEY); } catch { /* none */ }
    const g = (online.myGames?.().hosted ?? []).find((x) => x.key === w.key);
    if (g && canWalk(g) && access() === 'ok' && mineState() !== 'locked') walkAgain(g);
  }
  function againHtml(g, i) {
    if (againOpen !== g.key) return '';
    if (access() !== 'ok') return `<p class="small bad">${esc(refusedText())}</p>`;
    const listOn = Boolean(online.listingInfo?.().on);
    const same = online.hostAgainCode?.(g.key, listOn) === 'same';
    const tried = canWalk(g) ? againWalk[g.key] : null;
    const steps = !tried || tried.steps;
    return `${tried ? `<p class="small${tried.steps ? ' bad' : ''}" id="mine-again-said-${i}">${esc(tried.text)}</p>` : ''}
      ${steps && !tried && isRunning() ? `<p class="small mine-steps">${esc(t('Save your game first: Game Options, Save Game; then Game Options, Restart Game.'))}</p>` : ''}
      ${steps ? `<p class="small mine-steps" id="mine-steps-${i}">${esc(t('On the start screen: Network Play, Restore Network Game, choose {name}, Next, Next, your latest save, Ok.', { name: g.name }))}</p>` : ''}
      <p class="small${same ? '' : ' bad'}">${esc(same ? t('Your friends\' link and code stay the same: they open it and type their manager passwords.')
        : t('This code was in Open games and your game is not listed now, so it gets a new code: send your friends the new link.'))}</p>`;
  }
  function hostedRow(g, i) {
    return `<div class="mine-game" data-key="${esc(g.key)}">
      <b data-raw>${esc(g.name || g.code)}</b>${g.live ? ` <span class="small mine-live">${esc(t('Online now'))}</span>` : ''}
      ${g.clubs.length ? `<p class="small" data-raw>${esc(g.clubs.join(', '))}</p>` : ''}
      <p class="small">${esc(seasonLine(g))}${g.at ? ` · ${esc(playedText(g.at))}` : ''}</p>
      <p class="row small"><span id="mine-code-${i}">${esc(t('Code: {code}', { code: g.code }))}</span> ${copyIconButton(`mine-copy-code-${i}`, t('Copy code'))}</p>
      <p class="row"><span id="mine-link-${i}" class="link-text" data-raw>${esc(inviteUrl(g.code))}</span>
        ${copyIconButton(`mine-copy-${i}`, t('Copy link'))}
        <button type="button" id="mine-share-${i}">${esc(t('Share'))}</button></p>
      ${g.listed ? `<p class="small">${esc(t('This code was in Open games. Host it unlisted and it gets a new code.'))}</p>` : ''}
      <p class="row">${g.live ? '' : `<button type="button" class="primary" id="mine-again-${i}" aria-expanded="${againOpen === g.key}">${esc(t('Host again'))}</button>`}
        <button type="button" id="mine-remove-${i}">${esc(t('Remove'))}</button></p>
      ${g.live ? '' : againHtml(g, i)}</div>`;
  }
  function onlineText(code) {
    const s = hostOnline[code];
    return s === 'connected' ? t('The host is online now.') : s === 'away' ? t('The host has paused the game.')
      : s === 'not_connected' || s === 'gone' ? t('The host is not online now.') : s === 'asking' ? t('Asking whether the host is online…') : '';
  }
  function joinedRow(g, i) {
    return `<div class="mine-game" data-code="${esc(g.code)}">
      <b data-raw>${esc(g.name || g.code)}</b>
      ${g.clubs.length ? `<p class="small" data-raw>${esc(g.clubs.join(', '))}</p>` : ''}
      <p class="small">${esc(t('Code: {code}', { code: g.code }))}${g.season ? ` · ${esc(seasonLine(g))}` : ''}${g.at ? ` · ${esc(playedText(g.at))}` : ''}</p>
      <p class="small" id="mine-host-${i}">${esc(onlineText(g.code))}</p>
      <p class="row"><button type="button" class="primary" id="mine-join-${i}">${esc(t('Join again'))}</button>
        <button type="button" id="mine-forget-${i}">${esc(t('Remove'))}</button></p></div>`;
  }
  function drawMine() {
    if (!mineBody) return;
    if (gone(MINE_KEY)) { mineBody.innerHTML = ''; return; }
    const state = mineState();
    const head = `<h3>${esc(t('My games'))}${state === 'early' ? ` ${badgeHtml(me(), MINE_KEY)}` : ''}</h3>`;
    if (state === 'locked') {
      mineBody.innerHTML = `${head}<p class="small">${esc(t('The online games you hosted and joined, to play them again with the same code.'))}</p>
        ${lockedHtml(me()?.early?.features?.[MINE_KEY], { signedIn: Boolean(me()?.user), offer: me()?.offer ?? null })}`;
      return;
    }
    const mine = online.myGames?.() ?? { hosted: [], joined: [] };
    mineBody.innerHTML = `${head}<p class="small">${esc(t('The online games you hosted and joined in this browser. A career keeps its code: host it again, and your friends open the same link and type their manager passwords.'))}</p>
      <h4>${esc(t('Games you host'))}</h4>
      ${mine.hosted.length ? `<div class="mine-list" id="mine-hosted">${mine.hosted.map(hostedRow).join('')}</div>`
        : `<p class="small" id="mine-hosted-empty">${esc(t('None yet. Host a game, and it shows here.'))}</p>`}
      <h4>${esc(t('Games you joined'))}</h4>
      ${mine.joined.length ? `<div class="mine-list" id="mine-joined">${mine.joined.map(joinedRow).join('')}</div>
        <p class="row"><button type="button" id="mine-refresh">${esc(t('Refresh'))}</button></p>`
        : `<p class="small" id="mine-joined-empty">${esc(t('None yet. Join a friend\'s game, and it shows here.'))}</p>`}`;
    mine.hosted.forEach((g, i) => {
      $(`mine-copy-${i}`).onclick = () => copyLink(inviteUrl(g.code), $(`mine-link-${i}`), $(`mine-copy-${i}`));
      $(`mine-copy-code-${i}`).onclick = () => copyCode(g.code, $(`mine-code-${i}`), $(`mine-copy-code-${i}`));
      $(`mine-share-${i}`).onclick = () => shareLink(g.code, inviteUrl(g.code), $(`mine-link-${i}`));
      if ($(`mine-again-${i}`)) $(`mine-again-${i}`).onclick = () => { hostAgain(g); $(`mine-again-${i}`)?.focus(); };
      $(`mine-remove-${i}`).onclick = () => { online.forgetGame('hosted', g.key); drawMine(); };
    });
    mine.joined.forEach((g, i) => {
      $(`mine-join-${i}`).onclick = () => joinCodeNow(g.code);
      $(`mine-forget-${i}`).onclick = () => { online.forgetGame('joined', g.code); drawMine(); };
    });
    if ($('mine-refresh')) $('mine-refresh').onclick = () => askOnline();
  }
  // Whether each joined game's host is online: one ask per game when the tab opens and on Refresh, no timer.
  function askOnline() {
    if (mineState() === 'locked') return;
    for (const g of online.myGames?.().joined ?? []) {
      hostOnline[g.code] = 'asking';
      online.hostOnline?.(g.code).then((s) => { hostOnline[g.code] = s; if (!$('online-mine-panel')?.hidden) drawMine(); });
    }
    drawMine();
  }

  // The panel's tabs (Open games, My games, Host a game, Join a game); it opens on Open games, on Host a game while
  // hosting, or on Host a game for a player for whom Open games is locked (as before the steps).
  const tabs = dialog ? [...dialog.querySelectorAll('.tabs [data-tab]')] : [];
  function showTab(name) {
    for (const b of tabs) {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      $(b.getAttribute('aria-controls')).hidden = !on;
    }
    if (name === 'games') { drawGames(); gamesTick(); } else {
      clearTimeout(gamesTimer);
      if (name === 'mine') { drawMine(); askOnline(); } else if (name === 'join') drawJoin(); else draw();
    }
  }
  for (const b of tabs) b.onclick = () => showTab(b.dataset.tab);
  // Left and Right between the tabs, from a tab or the dialog itself (keyboard.js hands an open dialog's keys to onPageKey).
  onPageKey?.((e) => {
    if (!dialog?.open || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    if (e.target !== dialog && !dialog.querySelector('.tabs').contains(e.target)) return;
    const there = tabs.filter((b) => getComputedStyle(b).display !== 'none');       // data-gate (early.js applyGates)
    const i = there.findIndex((b) => b.getAttribute('aria-selected') === 'true');
    const next = there[(i + (e.key === 'ArrowRight' ? 1 : there.length - 1)) % there.length];   // C179: as settings.js
    e.preventDefault();
    showTab(next.dataset.tab);
    if (e.target !== dialog) next.focus();
  });
  function openPanel(tab = null) {
    if (!dialog) return;
    showTab(tab ?? (gamesState() !== 'locked' ? 'games' : gone(KEY) ? 'join' : 'play'));
    if (!dialog.open) { dialog.showModal(); dialog.tabIndex = -1; dialog.focus({ preventScroll: true }); }
    if (!$('online-games-panel').hidden) gamesTick();
  }
  dialog?.addEventListener('close', () => clearTimeout(gamesTimer));
  if ($('online-close')) $('online-close').onclick = () => dialog.close();
  dialog?.addEventListener('click', (e) => {            // a locked line's links (early.js), in every tab
    if (e.target.closest('[data-early-signin]')) { dialog.close(); account.open(); }
    else if (e.target.closest('.early-join')) account.waitForLegend();
  });
  if ($('online-open')) { $('online-open').hidden = false; $('online-open').onclick = () => openPanel(hosted() ? 'play' : null); }

  function draw() {
    if (!panel) return;
    panel.innerHTML = hostHtml();
    // C176: each button reads the live code when pressed; a window left open (focus inside, so not drawn again) may show an older one.
    // Step 2 is done once the invite really went: a copy that worked or a share that was sent (not a closed share sheet,
    // not a failed copy), and only for the hosting the click started in (the owner, 21 December 2026).
    const sent = (i, went) => Promise.resolve(went).then((ok) => { if (ok && hosted()?.session === i.session) { inviteSent = i.session; applyHostSteps(); } });
    $('online-host-copy')?.addEventListener('click', () => { const i = hosted(); if (i) sent(i, copyLink(inviteUrl(i.code), $('online-host-link'), $('online-host-copy'))); });
    $('online-host-copy-code')?.addEventListener('click', () => { const i = hosted(); if (i) sent(i, copyCode(i.code, $('online-host-code'), $('online-host-copy-code'))); });
    $('online-host-share')?.addEventListener('click', () => { const i = hosted(); if (i) sent(i, shareLink(i.code, inviteUrl(i.code), $('online-host-link'))); });
    $('online-plain')?.addEventListener('change', (e) => {
      plainPc = e.target.checked;
      try { storage?.setItem(PLAIN_STORE, plainPc ? '1' : '0'); } catch { /* no storage */ }
      apply();
      const extra = $('online-pc-extra');
      if (extra) extra.innerHTML = pcExtraHtml();
      const box = $('online-pc-box');
      if (box) box.innerHTML = pcBoxHtml();
    });
    $('online-list')?.addEventListener('change', (e) => setListed(e.target.checked));
    $('online-nick')?.addEventListener('change', () => setListed(null));
    $('online-max')?.addEventListener('change', () => setListed(null));
    $('online-list-retry')?.addEventListener('click', () => { online.setListing({ on: false }); showListState(); });
  }

  // Join a game by its code (Join, or a game of Open games): the page loads again with the invite.
  // open: a game of Open games (?via=open): its join counts against the host's Open games limit (C169).
  function joinCodeNow(code, { open = false } = {}) {
    if (!CODE_RE.test(code)) return;
    // The page loads again: a running game loses what is not saved (review C152). The player says yes first.
    if (isRunning() && !confirmFn(t('Joining loads the page again: anything not saved since your last save is lost. Join now?'))) return;
    restartTo(`/?join=${code}${open ? '&via=open' : ''}`);
  }

  // Joining from the PC game by address (online-pc-address), on the friend's side: the Join a game tab's steps 2 and 3
  // and the invite card of a link use the same state and words. One state for one code at a time (pcJoin.code): another
  // code starts afresh, and an answer for an earlier attempt or another code is dropped (attempt), so a late reply cannot
  // change a newer attempt (the owner's external plan of 20 December 2026, P0 · B). The local states it shows:
  // 'ask' (the button), 'password' (the game has one), 'busy' (Requesting a place), 'armed' (Ready for one PC attempt,
  // what to type), over (Reservation expired), or error: the refusal, with what the friend does about it.
  // An arming lets one connection in, for its armSeconds (onlinepc.mjs): the armed card keeps the button, which arms again
  // with the same password (one click, one request: the button is off while it waits), and once the time is over the card
  // says so and asks again (the player report of 19 December 2026). pc_too_many keeps the button off for the relay's
  // Retry-After. Never an arming the player did not click for, and never two at once.
  const pcGames = new Map();                          // code -> the game's public view (pcAddress, password), or null
  const pcJoin = { code: CODE_RE.test(joinCode) ? joinCode : '', game: undefined, state: 'ask', error: '', address: '', password: '', over: false,
    timer: null, armSeconds: undefined, attempt: 0, coolUntil: 0, coolTimer: null, retryAfter: 0 };
  let cardArmedOnce = false;                          // the invite's game was armed: this page no longer joins it
  function pcSwitch(code) {
    clearTimeout(pcJoin.timer); clearTimeout(pcJoin.coolTimer);
    Object.assign(pcJoin, { code, game: pcGames.has(code) ? pcGames.get(code) : undefined, state: 'ask', error: '', address: '', password: '', over: false,
      timer: null, armSeconds: undefined, attempt: pcJoin.attempt + 1, coolUntil: 0, coolTimer: null, retryAfter: 0 });
  }
  const pcView = (code) => (pcJoin.code === code ? pcJoin : { state: 'ask', error: '', address: '', over: false, coolUntil: 0, game: pcGames.get(code) });
  // The arming's length, as the relay says it (armSeconds of /v1/pc and of the arming: the relay's
  // CM_ONLINE_PC_ARM_SECONDS, 120 to 1800, 600 by default): the card's timer and its texts follow it. The relay holds it
  // to 2 minutes at least, so the texts' "{n} minutes" is always a plural.
  const pcMinutes = () => Math.max(2, Math.floor(armSecs(pcJoin.armSeconds ?? pcInfo?.armSeconds) / 60));   // whole minutes, never more than it is
  // A refusal and the guest's way out (the plan's table): wait for the host, ask the host, wait out a cooldown, IPv4.
  const pcErrorText = (e, v = pcJoin) => ({
    wrong_password: t('Wrong password'), too_many_attempts: t('Too many wrong passwords, try again in a minute'),
    pc_ipv6: t('This connection reaches us by IPv6 only, and the PC game needs IPv4. Use CM01/02.app Link below.'),
    pc_busy: t('Someone at this internet address is joining from the PC game now. Try again in {n} minutes.', { n: pcMinutes() }),
    pc_too_many: t('Too many tries from this internet address. Try again in {n} minutes.', { n: Math.max(2, Math.ceil((v.retryAfter || 600) / 60)) }),
    host_not_connected: t('The host is not connected now. Try again when they are back.'),
    host_away: t('The host is not connected now. Try again when they are back.'),
    unknown_game: t('There is no open game with this code. Check the code, or ask your friend to open the game again.'),
    plain_not_allowed: t('This game does not take friends on the PC game now. Ask your friend to tick Friends on the PC game may join.'),
    host_gone: t('This game does not take friends on the PC game now. Ask your friend to tick Friends on the PC game may join.'),
  })[e] ?? (e === 'network' ? t('Online games are not available now, try again later.') : t('This game does not take friends on the PC game now.'));
  // Join a game's and the card's step states: 1 done once there is a code; 2 current then (done while an arming is asked
  // for or holds); 3 waits for Join from the PC game, current once it was clicked (its state line, a refusal included).
  function joinSteps(code) {
    const v = pcView(code), started = Boolean(code) && (v.state === 'busy' || v.state === 'armed' || Boolean(v.error) || v.over);
    return [[code ? 'done' : 'current'], code ? [v.state === 'busy' || v.state === 'armed' ? 'done' : 'current'] : ['wait', t('Waits for step 1: your friend\'s code.')],
      started ? ['current'] : ['wait', t('Waits for step 2: Join from the PC game.')]];
  }
  // Step 2's PC box: the button (and the game password where the game has one).
  function pcChoiceHtml(p, code) {
    const v = pcView(code);
    const off = !CODE_RE.test(code) || v.state === 'busy' || v.coolUntil > Date.now();   // no code yet: off (the owner, 21 December 2026)
    const pw = v.game?.password && (v.state === 'password' || (v.state === 'busy' && !v.address));
    return `<div class="online-box" id="${p}-box"><b>${esc(t('On the PC game, on this PC'))}</b>
      <p class="small">${esc(t('Playing the standard PC game (3.9.68) on this PC? No download needed:'))}</p>
      ${pw ? `<p class="row"><input type="password" id="${p}-password" maxlength="64" autocomplete="off" placeholder="${esc(t('Game password'))}"></p>` : ''}
      <p class="row"><button type="button" class="primary" id="${p}-go"${off ? ' disabled' : ''}>${esc(t('Join from the PC game'))}</button></p></div>`;
  }
  // Step 3: in the PC game, within the arming's minutes; its state line (Requesting a place, Ready for one PC attempt,
  // Reservation expired, a refusal). Dimmed until the click.
  function pcStepThreeHtml(p, code, { link = false } = {}) {
    const v = pcView(code), n = pcMinutes();
    const armed = v.state === 'armed' || (v.state === 'busy' && v.address);
    const state = v.state === 'busy' ? `<p class="small" id="${p}-state"><b>${esc(t('Requesting a place for your PC…'))}</b></p>`
      : v.state === 'armed' ? `<p class="small" id="${p}-state"><b>${esc(t('Ready for one PC attempt'))}</b></p>`
        : v.over ? `<p class="small" id="${p}-state"><b>${esc(t('Reservation expired'))}</b></p>` : '';
    const body = `${state}
      ${v.error ? `<p class="small bad" id="${p}-error">${esc(pcErrorText(v.error, v))}</p>` : ''}
      ${armed ? `<p class="small"><b>${withAddress(t('Now, within {n} minutes: start CM 01/02 on this PC in a window, click Network Game, then Join Network Game, type {address} and click Join.', { address: v.address, n }), v.address)}</b></p>
      <p class="small">${esc(t('Not connected? Click Join from the PC game again, then join within {n} minutes.', { n }))}</p>
      <p class="small" id="${p}-once">${esc(t('Each click lets in one try, and only from this internet connection: join on this PC, with no VPN, phone or other network in between.'))}</p>`
        : v.over ? `<p class="small" id="${p}-over">${esc(t('Not joined yet? The {n} minutes are over: click Join from the PC game again.', { n }))}</p>
      <p class="small">${esc(t('No connection from the PC game in time? Use this page and the game on the same PC and internet connection, and click Join from the PC game just before you join.'))}</p>`
          : `<p class="small online-step-hint">${esc(t('Click Join from the PC game first. Then, within {n} minutes, in the PC game: Network Game, Join Network Game, type the address shown here and click Join.', { n }))}</p>`}
      ${link && linkHref ? `<p class="small"><a id="${p}-download" href="${linkHref}"${linkHref === LINK_DOWNLOAD ? ' download' : ' target="_blank" rel="noopener"'}>${esc(t('Download CM01/02.app Link for Windows'))}</a></p>` : ''}`;
    const [st, w] = joinSteps(code)[2];
    return stepHtml(`${p}-step-3`, 3, t('In the PC game, within {n} minutes', { n }), body, { state: st, wait: w });
  }
  // Draws the PC parts again where they show: the card (unless the friend closed it: C207) and the Join a game tab.
  function pcRedraw() {
    const card = $('online-invite');
    if (card && !card.hidden && pcJoin.code === joinCode) inviteCard({ again: true });
    if (dialog?.open && !$('online-join-panel')?.hidden) drawJoinPc();
  }
  async function pcGo(p, code) {
    if (!pcInfo || !CODE_RE.test(code)) return;
    if (pcJoin.code !== code) pcSwitch(code);
    if (pcJoin.state === 'busy' || pcJoin.coolUntil > Date.now()) return;      // one request at a time; the cooldown
    if (!pcJoin.game?.pcAddress) {
      // The Join a game tab's code: whether its game takes the PC game by address, and has a password (the card has it).
      // Asked again on each click while the last answer said no (no game, or no PC game by address): the host may have
      // ticked Friends on the PC game may join since (the owner's find of 21 December 2026: a second click did nothing).
      const n = ++pcJoin.attempt;
      pcJoin.state = 'busy', pcJoin.error = '', pcJoin.over = false;
      pcRedraw();
      const g = await Promise.resolve(online.pcGame?.(code)).catch(() => null);
      if (n !== pcJoin.attempt || pcJoin.code !== code) return;
      pcJoin.game = g ?? null, pcJoin.state = 'ask';
      pcGames.set(code, pcJoin.game);
      if (!g?.pcAddress) { pcJoin.error = g ? 'plain_not_allowed' : 'unknown_game'; pcRedraw(); return; }
    }
    if (!pcJoin.game?.pcAddress) return;
    const armedNow = pcJoin.state === 'armed';
    if (!armedNow && pcJoin.game.password && pcJoin.state === 'ask') { pcJoin.state = 'password'; pcRedraw(); $(`${p}-password`)?.focus(); return; }
    const password = armedNow ? pcJoin.password : $(`${p}-password`)?.value ?? '';
    clearTimeout(pcJoin.timer);
    pcJoin.state = 'busy', pcJoin.error = '', pcJoin.over = false;
    if (!armedNow) pcJoin.address = '';
    const n = ++pcJoin.attempt;
    pcRedraw();
    const r = await online.armPc(pcInfo, code, password);
    if (n !== pcJoin.attempt || pcJoin.code !== code) return;   // a newer attempt, or another code: this answer is stale
    if (r.ok) {
      pcJoin.state = 'armed', pcJoin.address = r.address, pcJoin.password = password;
      if (code === joinCode) { cardArmedOnce = true; online.dropInvite?.(); }   // the friend plays on the PC game: this page does not join too
      log('page: online: armed for the PC game');
      const secs = armSecs(r.armSeconds ?? pcInfo?.armSeconds);
      pcJoin.armSeconds = secs;
      pcJoin.timer = setTimeout(() => {               // the arming is over: Reservation expired, ask again
        if (n !== pcJoin.attempt || pcJoin.state !== 'armed') return;
        pcJoin.state = pcJoin.game.password ? 'password' : 'ask', pcJoin.over = true, pcJoin.address = '';
        pcRedraw();                                   // a card closed by the friend stays closed (C207)
        if (pcJoin.game.password) for (const f of [$('online-invite-pc-password'), $('online-join-pc-password')]) if (f) f.value = pcJoin.password;
      }, secs * 1000);
    } else {
      pcJoin.state = pcJoin.game.password ? 'password' : 'ask', pcJoin.error = r.error, pcJoin.address = '';
      if (r.error === 'pc_too_many') {
        pcJoin.retryAfter = r.retryAfter || 600, pcJoin.coolUntil = Date.now() + pcJoin.retryAfter * 1000;
        pcJoin.coolTimer = setTimeout(() => { if (pcJoin.code === code) pcRedraw(); }, pcJoin.retryAfter * 1000 + 50);
      }
    }
    pcRedraw();                                       // closed while it waited: it stays closed (as C207)
    if (pcJoin.state === 'password' && pcJoin.password) { const f = $(`${p}-password`); if (f && !f.value) f.value = pcJoin.password; }
  }

  // Join a game (the friend's tab; free, no account): 1 type your friend's code; 2 choose where you play, here in this
  // browser (Join) or on the PC game on this PC (Join from the PC game, where the relay names a PC address); 3 in the PC
  // game, within the arming's minutes.
  const joinBody = $('online-join-body');
  // The field's code: spaces anywhere and small letters are taken as the code (a code read out or pasted in two halves).
  // From an invite link (?join=) the field starts with its code. Join and Join from the PC game stay off until the field
  // holds a code, with a muted line saying why; the red line only for something typed that cannot be a code (a sign
  // that is not in a code, or 8 characters or more that are not one), never for an empty or half-typed field (the
  // owner's iPhone test of 21 December 2026: both buttons looked active and the red line showed under the placeholder).
  const codeOf = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase();
  const notACode = (c) => c.length > 0 && !CODE_RE.test(c) && (c.length >= 8 || /[^23456789ABCDEFGHJKMNPQRSTUVWXYZ]/.test(c));
  let typedCode = CODE_RE.test(joinCode) ? joinCode : '';
  const codeError = () => t('That is not a game code: 8 letters and digits, as in the invite.');
  // Enter in the code field joins as Join does, only once the field holds a code (the owner, 21 December 2026: the gate
  // holds for Enter too; a half-typed code and Enter does nothing). keyboard.js stops a page field's keys at the window
  // before the field's own listener, so the key comes here (onPageKey), as the tabs' Left and Right do.
  onPageKey?.((e) => {
    if (e.key !== 'Enter' || e.target?.id !== 'online-code') return;
    e.preventDefault();
    const c = codeOf(e.target.value);
    if (CODE_RE.test(c)) joinCodeNow(c);
  });
  function drawJoin() {
    if (!joinBody) return;
    const code = CODE_RE.test(typedCode) ? typedCode : '';
    const bad = notACode(typedCode);
    const steps = joinSteps(code);
    joinBody.innerHTML = `<h3>${esc(t('Join a game'))}</h3>
      <p class="small">${esc(t('Free, no account needed. Type the code from your friend\'s invite.'))}</p>
      <ol class="online-steps" id="online-join-pc">
        ${stepHtml('online-join-step-1', 1, t('Type your friend\'s code'), `<p class="small online-step-hint">${esc(t('Or open the link your friend sent you.'))}</p>
          <p class="row"><input id="online-code" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(t('e.g. {code}', { code: 'K7M2Q9RT' }))}" value="${esc(typedCode)}" data-raw></p>
          <p class="small bad" id="online-join-error"${bad ? '' : ' hidden'}>${bad ? esc(codeError()) : ''}</p>`, { state: steps[0][0] })}
        ${stepHtml('online-join-step-2', 2, t('Choose where you play'), `<div class="online-box"><b>${esc(t('Here, in this browser'))}</b>
          <p class="row"><button type="button" class="primary" id="online-join"${code ? '' : ' disabled'}>${esc(t('Join'))}</button></p></div>
          <div id="online-join-pc-slot">${joinPcBoxHtml(code)}</div>`, { state: steps[1][0], wait: steps[1][1], waitId: 'online-join-need-code' })}
        <div id="online-join-step-3-slot">${pcInfo ? pcStepThreeHtml('online-join-pc', code, { link: true }) : ''}</div>
      </ol>`;
    const go = () => {
      const c = codeOf($('online-code').value);
      if (!CODE_RE.test(c)) {
        if (c) { $('online-join-error').hidden = false; $('online-join-error').textContent = codeError(); }
        return;
      }
      joinCodeNow(c);
    };
    $('online-join').addEventListener('click', go);
    $('online-code').addEventListener('input', () => {
      const before = CODE_RE.test(typedCode) ? typedCode : '';
      typedCode = codeOf($('online-code').value);
      const now = CODE_RE.test(typedCode) ? typedCode : '';
      $('online-join').disabled = !now;
      applyJoinSteps();
      const bad = notACode(typedCode);
      $('online-join-error').hidden = !bad;
      $('online-join-error').textContent = bad ? codeError() : '';
      if (now !== before) drawJoinPc();
    });
    wireJoinPc();
  }
  // Step 2's PC box in the tab: the arming where the relay names a PC address, else CM01/02.app Link.
  function joinPcBoxHtml(code) {
    if (pcInfo) return pcChoiceHtml('online-join-pc', code);
    return linkHref ? `<div class="online-box"><b>${esc(t('On the PC game, on this PC'))}</b>
      <p class="small">${esc(t('Playing the standard PC game (3.9.68) instead? Get CM01/02.app Link for Windows:'))}
      <a id="online-join-download" href="${linkHref}"${linkHref === LINK_DOWNLOAD ? ' download' : ' target="_blank" rel="noopener"'}>${esc(t('Download CM01/02.app Link'))}</a></p></div>` : '';
  }
  function applyJoinSteps() {
    const code = CODE_RE.test(typedCode) ? typedCode : '';
    joinSteps(code).slice(0, 2).forEach(([st, w], i) => setStep($(`online-join-step-${i + 1}`), st, w));
  }
  function drawJoinPc() {
    if (!$('online-join-pc-slot')) return;
    const code = CODE_RE.test(typedCode) ? typedCode : '';
    const field = $('online-join-pc-password'), pw = field?.value ?? '';
    $('online-join-pc-slot').innerHTML = joinPcBoxHtml(code);
    $('online-join-step-3-slot').innerHTML = pcInfo ? pcStepThreeHtml('online-join-pc', code, { link: true }) : '';
    if (pw && $('online-join-pc-password')) $('online-join-pc-password').value = pw;
    applyJoinSteps();
    wireJoinPc();
  }
  function wireJoinPc() {
    const goPc = () => {
      const c = codeOf($('online-code')?.value);
      if (!CODE_RE.test(c)) {
        if (c) { $('online-join-error').hidden = false; $('online-join-error').textContent = codeError(); }
        $('online-code').focus();
        return;
      }
      pcGo('online-join-pc', c);
    };
    $('online-join-pc-go')?.addEventListener('click', goPc);
    $('online-join-pc-password')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') goPc(); });
  }

  // The invite card of a friend's link (?join=): where the invited game's host offers the PC game by address, the same
  // three steps and words as Join a game: step 1 done (the link); step 2, this browser (the game goes to it by itself)
  // or the PC game on this PC; step 3, in the PC game. Otherwise the one line it always had (this browser is the only
  // way there): the card stays short, so on a phone it does not cover the start box's button. CM01/02.app Link under.
  // again: drawn anew (a change of language, the download found, a new state): its timer goes on as it was.
  function inviteCard({ again = false } = {}) {
    const card = $('online-invite');
    if (card && !CODE_RE.test(joinCode) && CODE_RE.test(backTo?.code ?? '')) { backCard(card); return; }
    if (!card || !CODE_RE.test(joinCode)) return;
    if (pcInfo && !inviteCard.asked) {
      inviteCard.asked = true;
      Promise.resolve(online.pcGame?.(joinCode)).then((g) => {
        pcGames.set(joinCode, g ?? null);
        if (pcJoin.code === joinCode && !pcJoin.error && pcJoin.state === 'ask') pcJoin.game = g ?? null;
        if (g?.pcAddress && !card.hidden) inviteCard({ again: true });
      }, () => {});
    }
    const byAddress = Boolean(pcInfo && pcGames.get(joinCode)?.pcAddress);
    const p = 'online-invite-pc';
    const pw = $(`${p}-password`)?.value ?? '';
    card.hidden = false;
    card.innerHTML = `<button type="button" class="x" id="online-invite-close" aria-label="${esc(t('Close'))}">×</button>
      <p><b>${esc(t('You are joining a friend\'s online game ({code}).', { code: joinCode }))}</b></p>
      ${byAddress ? `<ol class="online-steps" id="${p}">
        ${stepHtml('online-invite-step-1', 1, t('Type your friend\'s code'), `<p class="small">${esc(t('Code: {code}', { code: joinCode }))}</p>`, { state: 'done' })}
        ${stepHtml('online-invite-step-2', 2, t('Choose where you play'), `${cardArmedOnce ? '' : `<div class="online-box"><b>${esc(t('Here, in this browser'))}</b>
          <p class="small">${esc(t('The game goes to it by itself once it has started here.'))}</p></div>`}
          ${pcChoiceHtml(p, joinCode)}`, { state: joinSteps(joinCode)[1][0] })}
        ${pcStepThreeHtml(p, joinCode)}
      </ol>` : `<p class="small">${esc(t('The game goes to it by itself once it has started here.'))}</p>`}
      ${linkHref ? `<p class="small">${esc(byAddress ? t('Or get CM01/02.app Link for Windows:') : t('Playing the standard PC game (3.9.68) instead? Get CM01/02.app Link for Windows:'))}
        <a id="online-invite-download" href="${linkHref}"${linkHref === LINK_DOWNLOAD ? ' download' : ' target="_blank" rel="noopener"'}>${esc(t('Download CM01/02.app Link'))}</a></p>
      <p class="small">${esc(t('Windows may say "Windows protected your PC": click More info, then Run anyway.'))}</p>` : ''}`;
    if (pw && $(`${p}-password`)) $(`${p}-password`).value = pw;
    $('online-invite-close').onclick = () => { card.hidden = true; };
    $(`${p}-go`)?.addEventListener('click', () => { clearTimeout(inviteCard.timer); pcGo(p, joinCode); });
    $(`${p}-password`)?.addEventListener('keydown', (e) => { if (e.key === 'Enter') pcGo(p, joinCode); });
    // A friend reading it or using it keeps it.
    card.onpointerenter = () => clearTimeout(inviteCard.timer);
    card.onfocusin = () => clearTimeout(inviteCard.timer);
    // It sits over the game: it goes by itself after a while (the game goes to the friend's game on its own).
    if (again) return;
    clearTimeout(inviteCard.timer);
    inviteCard.timer = setTimeout(() => { card.hidden = true; }, 30000);
  }

  // The host's invite (the owner, 15 December 2026: the link was only in Settings, Online; 16 December: Invite and Online
  // are one region, so one window). The code and the link, with Copy and Share, are on Online, Host a game. The bar's
  // Online button opens that tab while the game is online, and wears a dot; the window also opens there once for each
  // hosted game (online.js session), not again at a reconnect or a resume, and not over another open dialog.
  const onlineBtn = $('online-open');
  let cardSession = 0;
  const hosted = () => { const i = online.hostInfo(); return i.state === 2 && i.code && access() === 'ok' ? i : null; };
  // One copy for the link and the code: the toast, and the icon button turns into a check mark on itself for 2 s (review
  // C162: the toast may wait behind another one); its label says "Copied" meanwhile. field: its input, selected where the
  // browser cannot copy.
  // Where the browser cannot copy: the text is selected for the player to copy by hand.
  const selectText = (el) => { if (!el) return; const r = document.createRange(); r.selectNodeContents(el); const g = getSelection(); g.removeAllRanges(); g.addRange(r); };
  // Resolves true once the text is on the clipboard, false where it could not be (the text is selected then).
  function copyText(text, { field = null, button = null, label, done }) {
    const ok = () => {
      toast(done);
      if (!button) return true;
      clearTimeout(button.copiedTimer);
      button.dataset.copied = '1';
      button.setAttribute('aria-label', t('Copied')); button.title = t('Copied');
      button.copiedTimer = setTimeout(() => { delete button.dataset.copied; button.setAttribute('aria-label', label); button.title = label; }, 2000);
      return true;
    };
    const failed = () => { selectText(field); return false; };
    try { if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text).then(ok, failed); } catch { /* no clipboard */ }
    return Promise.resolve(failed());
  }
  const copyLink = (url, field, button = null) => copyText(url, { field, button, label: t('Copy link'), done: t('Link copied') });
  const copyCode = (code, field, button = null) => copyText(code, { field, button, label: t('Copy code'), done: t('Code copied') });
  // Resolves true once the invite went: the share sheet sent it, or the copy it falls back to worked.
  async function shareLink(code, url, field) {
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ title: t('Join my CM 01/02 game'), text: inviteMessage(code, url) }); return true; }
      catch (e) { if (e?.name === 'AbortError') return false; }      // the player closed the share sheet
    }
    return copyLink(url, field);
  }
  // C224: where the browser cannot copy (or refuses to), Copy only selects the link or the code, and the host copies it
  // by hand: a copy whose selection is inside the hosting's link or code counts as the invite sent, for that hosting.
  document.addEventListener('copy', () => {
    const i = hosted(), sel = getSelection?.();
    if (!i || !sel || sel.isCollapsed || !String(sel).trim()) return;
    const inside = (node) => ['online-host-link', 'online-host-code'].some((id) => $(id)?.contains(node));
    if (inside(sel.anchorNode) && inside(sel.focusNode) && inviteSent !== i.session) { inviteSent = i.session; applyHostSteps(); }
  });
  function syncHostCard() {
    const info = hosted();
    onlineBtn?.classList.toggle('hosting', Boolean(info));
    if (!info) return;
    if (info.session !== cardSession) {
      cardSession = info.session;
      if (!document.querySelector('dialog[open]')) openPanel('play');
    } else if (dialog?.open && !$('online-play-panel')?.hidden && !panel.contains(document.activeElement) && !panel.querySelector('[data-copied]')
      && $('online-host-code')?.textContent !== t('Code: {code}', { code: info.code })) draw();   // a new code
  }


  // The browser tip (features.js browser-tip, for everyone): on a phone in a browser, a link never opens the Home Screen app, and that
  // app's saves are not in the browser. A short line, dismissible; from a ?join= link it also gives the code to enter in
  // Network Play there, with Copy code. Not on a computer, not inside the app.
  const tip = $('browser-tip');
  // The friend's and the host's cards sit under the tip (index.html), whatever its height in the player's language.
  const tipHeight = () => document.documentElement.style.setProperty('--tip-h', `${tip.hidden ? 0 : Math.ceil(tip.getBoundingClientRect().height)}px`);
  if (tip && typeof ResizeObserver === 'function') new ResizeObserver(tipHeight).observe(tip);
  const tipDismissed = () => { try { return storage?.getItem(TIP_STORE) ?? ''; } catch { return ''; } };
  function drawTip() {
    if (!tip) return;
    if (gone('browser-tip') || !browserTipWanted({ phone, standalone: inApp(), dismissed: tipDismissed(), joinCode: CODE_RE.test(joinCode) ? joinCode : '' })) { tip.hidden = true; return; }
    const code = CODE_RE.test(joinCode) ? joinCode : '';
    tip.innerHTML = `<button type="button" class="x" id="browser-tip-close" aria-label="${esc(t('Close'))}">×</button>
      <p class="small">${esc(t('You\'re in the browser. Have CM01/02 on your Home Screen? Open it there: full screen, with your saves.'))}</p>
      ${code ? `<p class="small">${esc(t('There, tap Network Play and enter the code {code}.', { code }))}
        ${copyIconButton('browser-tip-copy', t('Copy code'))}</p>` : ''}<div id="browser-tip-install" hidden></div>`;
    install?.drawInto($('browser-tip-install'));       // Install the game (install.js), for a player who has it; Help has the locked line
    tip.hidden = false;
    $('browser-tip-close').onclick = () => { tip.hidden = true; try { storage?.setItem(TIP_STORE, code || '1'); } catch { /* no storage */ } };
    $('browser-tip-copy')?.addEventListener('click', () => copyCode(code, null, $('browser-tip-copy')));
  }

  // The page loaded again while this tab was in a friend's online game (invitenote.js; the owner, 17 December 2026: "give
  // ability to select not online"). It does not walk back by itself: the card asks, with no countdown, so a window that
  // reopens while nobody looks stays on the player's own games. Back joins as the code does (asked first while a game
  // runs); Not now, or the ×, closes it, and no later load offers it again (the note went as this page started).
  function backCard(card) {
    const code = backTo.code;
    card.hidden = false;
    card.innerHTML = `<button type="button" class="x" id="online-back-close" aria-label="${esc(t('Close'))}">×</button>
      <p><b>${esc(t('You were in a friend\'s online game ({code}) when the page loaded again.', { code }))}</b></p>
      <div class="row"><button type="button" class="primary" id="online-back-go">${esc(t('Back to the online game ({code})', { code }))}</button>
      <button type="button" id="online-back-not">${esc(t('Not now: my own games'))}</button></div>`;
    const notNow = () => { card.hidden = true; log(`page: online: not back to ${code}: the player's own games`); };
    $('online-back-close').onclick = notNow;
    $('online-back-not').onclick = notNow;
    $('online-back-go').onclick = () => { log(`page: online: back to ${code}`); joinCodeNow(code, { open: Boolean(backTo.open) }); };
  }

  // A friend: the host switched apps (a phone) and comes back. A host's page that reloaded (online-reload-pause): the
  // game waits for it, and once the host is back this page joins again by itself (the invite link, the saves stored).
  let away = false, reloading = false, rejoining = false;
  setInterval(() => {
    const now = online.hostAway(), rl = online.hostReloading?.() ?? false;
    if (rl && !reloading) toast(t('The host\'s page reloaded or closed. The game waits up to {minutes} minutes for them.', { minutes: RESUME_MS / 60000 }), { ms: 9000 });
    else if (now !== away && !(now && rl)) toast(now ? t('The host has paused the game. It goes on when they are back.') : online.rejoinWaiting?.() ? t('The host is back: joining the game again…') : t('The host is back.'));
    away = now, reloading = rl;
    const again = rejoining ? null : online.takeRejoin?.();
    if (again) {
      rejoining = true;
      log(`page: online: the host is back: joining ${again.code} again`);
      toast(t('The host is back: joining the game again…'), { ms: 9000 });
      restartTo(`${base().replace(/\/+$/, '')}/?join=${again.code}${again.open ? '&via=open' : ''}`);
    }
  }, 1000);

  // The host's next page (reloadpause.js pending): "Resume your online game", once the game runs, for the player who
  // has the feature. Resume: the engine restores the career as a network game (win/play.c rt_web_play_network).
  let resumeAsked = false;
  function offerResume() {
    if (resumeAsked || !isRunning() || access() !== 'ok' || reloadState() === 'locked' || againPending()) return;
    const r = reloadPause.pending();
    const dlg = $('online-resume');
    if (!r || !dlg) return;
    resumeAsked = true;
    $('online-resume-badge').innerHTML = reloadState() === 'early' ? badgeHtml(me(), RELOAD_KEY) : '';
    const files = { online: `${r.career} (online).sav`, career: `${r.career}.sav` }, auto = newestAuto(globalThis.Module?.FS, files.career);
    $('online-resume-text').textContent = `${t('Your online game {game} waits for you: your friends join again when it is back.', { game: r.game })} ${
      auto ? t('The game opens the newest of {online}, {auto} and {career}.', { ...files, auto }) : t('The game opens the newest of {online} and {career}.', files)}`;
    $('online-resume-no').onclick = () => { reloadPause.clear(); dlg.close(); log('page: online: the host did not resume its online game'); };
    $('online-resume-go').onclick = () => {
      dlg.close();
      reloadPause.clear();
      const failed = () => toast(t('Your online game could not open by itself. On the start screen: Network Play, Restore Network Game.'), { kind: 'bad', ms: 9000 });
      const code = restoreNetworkGame({ module: globalThis.Module, career: r.career, game: r.game,
        onEnd: (end) => { log(`page: online: resume: ${end ? `the walk stopped (${end})` : 'the game loads it'}`); if (end) failed(); } });
      log(`page: online: resume: ${code === -1 ? 'the game restores it' : `refused (${code})`}`);
      if (code === -1) toast(t('Opening {name}…', { name: r.game }));
      else failed();
    };
    openModal(dlg);
  }

  // A host with an open game: closing the page ends it for the friends; the browser asks first.
  addEventListener('beforeunload', (e) => {
    if (online.hostInfo().state === 2) { e.preventDefault(); e.returnValue = ''; }
  });

  // Each outcome of hosting is also a toast, so the host learns it without opening Settings (the owner's report of 15
  // December 2026: no link and no reason). Registering again between tries (state 1) is no new outcome.
  let lastState = -1, lastOutcome = '', relayToast = false;
  setInterval(() => {
    phoneHost?.tick();
    reloadPause.tick();
    offerResume();
    againAfterRestart();
    syncHostCard();                                   // it may open the window: then the message waits until it is closed
    managersTick();
    const info = online.hostInfo();
    const key = `${info.state}:${info.refusal ?? ''}:${info.offline ? 1 : 0}:${info.relayDown ? 1 : 0}`;
    if (document.activeElement !== $('online-nick')) showListState();
    if ($('online-list') && $('online-list').checked !== Boolean(online.listingInfo?.().on)) $('online-list').checked = Boolean(online.listingInfo?.().on);
    if (info.relayDown && !relayToast) toast(relayDownText(), { kind: 'bad', ms: 9000 });
    relayToast = Boolean(info.relayDown);
    if (key !== lastState) { lastState = key; if (!panel?.closest('[hidden]')) draw(); if (dialog?.open && !$('online-mine-panel')?.hidden && !mineBody?.contains(document.activeElement)) drawMine(); }
    const outcome = info.offline ? 'offline' : info.state === 2 && info.code ? `open:${info.code}`
      : info.state >= 3 && info.state <= 5 ? `${info.state}:${info.refusal ?? ''}` : info.state === 6 || info.state === 0 ? '' : lastOutcome;
    if (outcome !== lastOutcome) {
      lastOutcome = outcome;
      if (outcome === 'offline') toast(offlineText(), { kind: 'bad', ms: 9000 });
      else if (outcome.startsWith('open:')) toast(t('Your game is open online: the Online button has the invite link.'), { ms: 6000 });
      else if (outcome) toast(outcomeText(info), { kind: 'bad', ms: 9000 });
    }
  }, 1000);
  account.onAccountChange?.(() => { released(); apply(); online.hostRetry?.(); draw(); drawJoin(); drawTip(); drawGames(); drawMine(); if (gamesState() === 'locked' && online.listingInfo?.().on) online.setListing({ on: false }); });
  // A change of language draws the cards again only when they are open: a closed one stays closed.
  onLanguage(() => { draw(); drawJoin(); drawTip(); drawGames(); drawMine(); if ($('online-invite') && !$('online-invite').hidden) inviteCard({ again: true }); });
  draw();
  drawJoin();
  drawTip();
  inviteCard();
  return { draw, hostAccess: access, phoneHost, reloadPause, networkNote, open: openPanel };
}
