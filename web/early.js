// Early access on the page (web/README.md, "Levels and early access"): a feature of features.js, or a library
// database, that is for Club Legends until its day. The server says what is early (/api/me's early, /api/library's
// early and locked); this turns that into one of three states and draws the two shared pieces: the badge a Club Legend
// sees, and the line everyone else sees with the day it opens to them.
// A feature not released yet (early.hidden) is locked with no line: whoever asks earlyState keeps it off, and what is
// around it (its tab, its heading, its line in Help) has data-gate="<key>", which applyGates takes off the page. An admin has it
// (early.unreleased), with the badge "Not released".
import { language, t } from './i18n.js';
import { FEATURES, NO_DAY, RELEASED_BEFORE } from './features.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => new Date().toISOString().slice(0, 10);

// The features that wait for their release at all: those the live site did not have before (features.js).
const WAITS = FEATURES.map((f) => f.key).filter((k) => !RELEASED_BEFORE.includes(k));
// Those of them this browser's player had at the last answer of the server: they stay while the server, or its store, does not
// answer (no connection, the page as an app), and only they do.
const HAD_KEY = 'cm0102-features-had';
let had = null;
function hadBefore(key) {
  if (!had) try { had = JSON.parse(globalThis.localStorage?.getItem(HAD_KEY) ?? '[]'); } catch { had = []; }
  return Array.isArray(had) && had.includes(key);
}
// me: an answer of /api/me (account.js), to keep what this player has now.
export function rememberFeatures(me) {
  if (!me?.early?.hidden || me.early.unknown) return;
  const now = WAITS.filter((k) => earlyState(me, k) !== 'locked' && !isUnreleased(me, k));
  if (JSON.stringify(now) === JSON.stringify(had)) return;
  had = now;
  try { globalThis.localStorage?.setItem(HAD_KEY, JSON.stringify(now)); } catch { /* not kept */ }
}
// An answer of /api/me as the page reads it: a feature with no day for everyone yet (early.noday) has NO_DAY. The day beside it in
// the answer is for a page of before, which does not know noday (early.mjs).
// And what waits of which the server says nothing is hidden (review C385), for the page can be newer than the server: a site of two
// machines in the middle of a deploy, or the browser's kept copy of the page after a way back. Two kinds of such a server:
// - One that knows no release (no early.hidden in the answer): all that waits is hidden, but for what this browser's player had, as when the
//   store does not answer.
// - One that knows releases, but not yet a feature that came after it: that one is hidden. What a server knows stands in its answer:
//   hidden (unreleased, for an admin), a day, or since, what this player has.
export function withNoDays(me) {
  const early = me?.early;
  if (!early) return me;
  if (!early.hidden) return { ...me, early: { ...early, hidden: WAITS, unknown: true } };
  const known = (k) => early.hidden.includes(k) || early.unreleased?.includes(k) || [early.features, early.opened, early.since].some((l) => l && k in l);
  const not = early.since || early.unknown ? WAITS.filter((k) => !known(k)) : [];
  if (!not.length && !early.noday) return me;
  return { ...me, early: { ...early, ...(not.length ? { hidden: [...early.hidden, ...not] } : {}),
    ...(early.noday ? { features: { ...early.features, ...Object.fromEntries(early.noday.map((k) => [k, NO_DAY])) } } : {}) } };
}
// Whether nothing of the feature shows to this player: not released. me: /api/me's answer, null while there is none.
export function isHidden(me, key) {
  if (!me) return WAITS.includes(key) && !hadBefore(key);
  return Boolean(me.early?.hidden?.includes(key)) && !(me.early.unknown && hadBefore(key));
}
// Not released, and shown to an admin.
export const isUnreleased = (me, key) => Boolean(me?.early?.unreleased?.includes(key));
export const hiddenKeys = (me) => FEATURES.map((f) => f.key).filter((k) => isHidden(me, k));

// Takes off the page every element whose data-gate names only features that are not released to this player ("a b": there while
// one of them is). A rule of its own, so it holds for what is drawn later too.
export function applyGates(me, doc = document) {
  let style = doc.getElementById('feature-gates');
  if (!style) { style = doc.createElement('style'); style.id = 'feature-gates'; doc.head.append(style); }
  const hidden = hiddenKeys(me), rule = hidden.length ? `[data-gate]${FEATURES.filter((f) => !hidden.includes(f.key)).map((f) => `:not([data-gate~="${f.key}"])`).join('')} { display: none !important; }` : '';
  if (style.textContent !== rule) style.textContent = rule;
}

// 'open' (not early), 'early' (still early, and this player is a Club Legend; or not released, and an admin) or 'locked'
// (still early, and not a Club Legend; or not released).
export function earlyState(me, key) {
  if (isHidden(me, key)) return 'locked';
  if (isUnreleased(me, key)) return 'early';
  const day = me?.early?.features?.[key];
  if (!day || day <= today()) return 'open';
  return me.early.legend ? 'early' : 'locked';
}
// A feature that is the Club Legends' for good (features.js legends: true, the preview): 'early' for a Club Legend (and
// an admin), else 'locked'. It never opens.
export const legendState = (me, key = 'preview') => (me?.early?.legend && !isHidden(me, key) ? 'early' : 'locked');
// The same for a library database (its entry from /api/library).
export const entryState = (e) => (e?.locked ? 'locked' : e?.early ? 'early' : 'open');

// The day in the player's language (a day is UTC: read as such, so it is the same day everywhere).
export const earlyDate = (day) => new Date(`${day}T00:00:00Z`).toLocaleDateString(language() === 'en' ? undefined : language(),
  { dateStyle: 'medium', timeZone: 'UTC' });

// me, key: whose feature it is; an admin sees "Not released" on one that waits.
export const badgeHtml = (me = null, key = null) => (isUnreleased(me, key)
  ? `<span class="early-badge unreleased">${esc(t('Not released'))}</span>` : `<span class="early-badge">${esc(t('Early access'))}</span>`);

// The locked line: who has it and from when, then Sign in (signed out: a Club Legend signs in to get it) and the link
// to the membership page (offer.url, as Membership's). A button [data-early-signin] is the caller's to wire. With no day (a
// feature not released) there is no line; NO_DAY: Club Legends have it, and no day for everyone is set.
export function lockedHtml(day, { signedIn = true, offer = null } = {}) {
  if (!day) return '';
  const links = [signedIn ? '' : `<button class="small" data-early-signin>${esc(t('Sign in'))}</button>`,
    offer?.url ? `<a class="early-join" href="${esc(offer.url)}" target="_blank" rel="noopener">${esc(t('Become a Club Legend'))}</a>` : ''].filter(Boolean).join(' ');
  return `<div class="early-locked small">${esc(day === NO_DAY ? t('Club Legends have it now · no day for everyone yet') : t('Club Legends have it now · everyone from {date}', { date: earlyDate(day) }))}${links ? ` <span class="early-links">${links}</span>` : ''}</div>`;
}
