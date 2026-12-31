// What's new (web/README.md, "What's new"): one panel for a returning player, before the start box and before the game starts, when
// there is something new to THIS player: a release of the site not seen (news.js: its game update, fixes and note), or features that
// opened to them since they last saw it (the owner releases them on Admin, Early access: to Club Legends first, on a later day to
// everyone). All of it at once, new things only, and once: "Got it" closes it. Nothing new: no panel. A brand-new player sees none:
// everything already out counts as seen. Help's "What's new" opens it at any time, there also with what comes soon; a "New" mark and
// a dot on Help show while something is new.
// What was seen, per account on the server when signed in (cloud.mjs setShown) and per browser (localStorage) otherwise:
//   the release: the id of the latest one (NEWS_KEY);
//   the features: the moment of the newest one that had opened to every player, and of the newest released to Club Legends, which counts
//   only while the player is one (early.mjs since); in the browser also their keys, which the moments cannot always tell apart
//   (FEATURES_KEY: { everyone, legends, keys }).
// For every player, not early access (the owner's decision, 7 December 2026).
import { openModal } from './modal.js';
import { onLanguage, t } from './i18n.js';
import { badgeHtml, earlyDate, isHidden } from './early.js';
import { FEATURES, NO_DAY, RELEASED_BEFORE } from './features.js';
import { NEWS } from './news.js';
import { createSha256 } from './sha256.js';
import { cardOn, christmasLevel, pageDay } from './christmas.js';

export const NEWS_KEY = 'cm0102-news-seen';
export const FEATURES_KEY = 'cm0102-news-seen-features';          // begins as NEWS_KEY: the replay of the start clears both (loader.js)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const today = () => pageDay();
// The releases out on day (news.js: from its date, until its until).
export const outOn = (news, day = today()) => news.filter((r) => r.date <= day && (!r.until || day < r.until));
const later = (a, b) => (!a ? b ?? null : !b ? a : a > b ? a : b);

// The releases a player who saw `seen` has not seen (newest first); a player who saw none: the latest only.
export function unseen(news, seen) {
  if (!news.length) return [];
  if (!seen) return [news[0]];
  return news.filter((r) => r.id > seen);
}

// The panel of Help: its content for a player (me: /api/me) who saw `seen`, or, with seen at the latest (Help), the latest
// release's. since: features that opened after it are new. Sections left empty are left out by the drawing.
// What's new lists a feature that opens to every player and has its words and place (title, line, where). A Club
// Legends' "for good" (legends: true, features.js) never opens to everyone, and is not on the list.
export const listed = (f) => !f.legends && Boolean(f.title && f.line && f.where);

export function panelContent(me, { news = NEWS, features = FEATURES, seen = null, day = today() } = {}) {
  features = features.filter((f) => listed(f) && !isHidden(me, f.key));
  const shown = seen && news.length && seen >= news[0].id ? [news[0]] : unseen(news, seen);
  if (!shown.length) return null;
  const oldest = shown.at(-1), before = news[news.indexOf(oldest) + 1];
  const seenRelease = seen && seen < news[0].id ? news.find((r) => r.id === seen) : null;
  const since = seenRelease?.date ?? (seen && seen < news[0].id ? seen.slice(0, 10) : before?.date ?? '');
  // released: the day each came to Club Legends (early.mjs page), which is not the day of the site's release.
  const released = me?.early?.released ?? null;
  const early = me?.early?.features ?? {}, opened = me?.early?.opened ?? {}, legend = Boolean(me?.early?.legend);
  const fresh = features.filter((f) => {
    const open = opened[f.key];
    if (open && open <= day && open > since) return true;              // opened to everyone since
    return legend && early[f.key] > day && (!released || released[f.key] > since);   // a Club Legend's early access
  }).map((f) => ({ ...f, early: Boolean(early[f.key] && early[f.key] > day) }));
  const soon = legend ? [] : features.filter((f) => early[f.key] && early[f.key] > day).map((f) => ({ ...f, day: early[f.key] }))
    .sort((a, b) => a.day.localeCompare(b.day));
  return {
    id: news[0].id, date: news[0].date,
    game: shown.map((r) => r.game).filter(Boolean),
    fresh,
    fixed: shown.flatMap((r) => r.fixed ?? []),
    notes: notesOf(me, shown),
    get note() { return this.notes.map((n) => n.text); },
    soon,
    join: !legend && soon.length && me?.offer?.url ? me.offer.url : null,
  };
}

// The panel that opens by itself: the releases not seen (newest first), and of the features the new ones (keys, newTo). Null: nothing new.
export function startContent(me, { releases = [], features = FEATURES, keys = [] } = {}) {
  const since = me?.early?.since ?? {}, early = me?.early?.features ?? {};
  const fresh = features.filter((f) => keys.includes(f.key) && f.title && f.line && f.where).map((f) => ({ ...f, early: Boolean(early[f.key]) }));
  const days = fresh.map((f) => openedTo(since[f.key], me.early.legend)?.slice(0, 10)).filter(Boolean).sort();
  const c = { id: releases[0]?.id ?? null, date: releases[0]?.date ?? days.at(-1) ?? null, game: releases.map((r) => r.game).filter(Boolean), fresh,
    fixed: releases.flatMap((r) => r.fixed ?? []), notes: notesOf(me, releases), soon: [], join: null };
  return c.game.length || c.fresh.length || c.fixed.length || c.notes.length ? c : null;
}
const notesOf = (me, releases) => releases.filter((r) => r.note).map((r) => ({ title: r.title ?? 'A word from us', show: r.show ?? null,
  text: me?.user?.paying && r.notePaying ? r.notePaying : r.note }));

// ---- Which features a player has seen. since: /api/me's early.since, { <key>: { legends, everyone } }, what this player has now and the
// moment each opened to Club Legends and to every player. mine: what this browser keeps of them, { everyone, legends, keys }.
const openedTo = (s, legend) => (legend ? s?.legends ?? s?.everyone : s?.everyone) ?? null;
const reaches = (a, b) => !b || Boolean(a && a >= b);
// The keys that are new. account: the moments the server keeps for the account, or null. Where this browser is not behind the account, its
// keys say exactly what was seen. Where it is (another device saw more), or keeps nothing yet, what opened up to those moments was seen too:
// as a Club Legend's from the day of the Club Legends, as everyone's from the day for everyone.
export function newTo(since, mine, account = null) {
  const exact = reaches(mine.everyone, account?.everyone) && reaches(mine.legends, account?.legends);
  const seen = (s) => (s.legends && account?.legends && s.legends <= account.legends) || (s.everyone && account?.everyone && s.everyone <= account.everyone);
  return Object.keys(since).filter((k) => !mine.keys.includes(k) && (exact || !seen(since[k])));
}
// mine once everything the player has now was seen.
export function seenAll(since, legend, mine = NOTHING) {
  const last = (who, had) => Object.values(since).reduce((a, s) => later(a, s[who]), had);
  return { everyone: last('everyone', mine.everyone), legends: legend ? last('legends', mine.legends) : mine.legends, keys: [...new Set([...mine.keys, ...Object.keys(since)])] };
}
const NOTHING = { everyone: null, legends: null, keys: [] };
// A player from before the features had a marker of their own: what they saw, by the release they saw last (id). The page of then knew
// RELEASED_BEFORE alone, and told of them in the panel of a release. They saw that panel on some day before the next release came, so those
// that opened from that day on are new; of the others none is told again. In the week when every account was a Club Legend they
// had all of these. No release seen: as in the panel of a release, what opened after the release before the latest is new.
export function seenBefore(since, id, { legend = false, signedIn = false, news = NEWS, day = today() } = {}) {
  if (!id) {
    const before = outOn(news, day)[1]?.date ?? '';
    return { ...NOTHING, keys: Object.keys(since).filter((k) => { const at = openedTo(since[k], legend); return at && at.slice(0, 10) <= before; }) };
  }
  const next = news.filter((r) => r.id > id && r.date <= day).at(-1)?.date ?? null;
  const week = signedIn && christmasLevel(Date.parse(`${id.slice(0, 10)}T12:00:00Z`));
  return { everyone: null, legends: week ? id.slice(0, 10) : null, keys: RELEASED_BEFORE.filter((k) => {
    if (!since[k]) return week;
    const at = openedTo(since[k], legend || week);
    return !next || !at || at < next;
  }) };
}

// A signed-in account's tag in this browser's keys: a hash of its email, not the email itself.
export function accountTag(email) {
  const h = createSha256();
  h.update(new TextEncoder().encode(String(email ?? '').toLowerCase()));
  return h.hex().slice(0, 16);
}
// The icons of where a feature lives, as the bar's own buttons draw them (index.html).
const ICON = {
  'squad-hub': '<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14 8 2 2"/>',
  saves: '<path d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5M5 17v1.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  careers: '<path d="M6 4h12v16l-6-3.5L6 20V4Z"/><path d="M9.5 9h5M9.5 12.5h5"/>',
  options: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  patches: '<path d="M5 7h14M5 12h14M5 17h9"/><circle cx="17.5" cy="17" r="2"/>',
  colours: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><circle cx="12" cy="16" r="3"/>',
  backgrounds: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m3.5 16 5-5 4 4 3-3 5 5"/>',
  online: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z"/>',
  'online-mine': '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
  'online-games': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3Z"/>',
  'my-reports': '<path d="M6 3.5h9l3 3V20.5H6z"/><path d="M9 10h6M9 13.5h6M9 17h3.5"/>',
  install: '<path d="M12 4v9m0 0-3.2-3.2M12 13l3.2-3.2"/><rect x="4.5" y="16" width="15" height="4" rx="1.5"/>',
  match: '<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.5"/>',
  pinch: '<path d="M9 14V6.5a1.5 1.5 0 0 1 3 0V12m0-1.5a1.5 1.5 0 0 1 3 0V12m0-.5a1.5 1.5 0 0 1 3 0V15a5 5 0 0 1-5 5h-1.2a5 5 0 0 1-4-2L5 15.2a1.5 1.5 0 0 1 2.3-1.9L9 15"/>',
};
const icon = (where) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[where] ?? ICON.options}</svg>`;

// account: account.js's (ready, me, setShown, onAccountChange). showMe(where): takes the player to a feature (loader.js);
// canShow(): whether it can now (the game runs), else it waits for gameRuns(). onChange(): the panel opened or closed
// (the cards wait for it). storage: localStorage or null.
// replay(): 'returning' or 'new' while an admin replays the start on the preview (loader.js, Help): the account's server
// marker reads as the release before the latest ('returning') or none ('new'), with no feature of its own, and nothing goes up to the
// server. On an admin's pretend day (me.pretend) nothing is kept at all: its days are still to come.
export function mountWhatsNew({ account, showMe = () => {}, canShow = () => true, onChange = () => {}, storage = null, log = () => {},
  news: allNews = NEWS, features = FEATURES, doc = document, replay = () => null, onPageKey = null } = {}) {
  const dialog = doc.getElementById('whatsnew'), body = doc.getElementById('whatsnew-body');
  const helpOpen = doc.getElementById('help-open'), helpNew = doc.getElementById('help-news-new');
  // The panel opens with the focus on itself, not on its OK button (the owner, 12 December 2026): Enter, which pressed that
  // button, still closes it (keyboard.js keeps the page's keys from the game while a dialog is open).
  // Closed, the focus is back where it was, on Help's What's new for one: this Enter would press that too, so it ends here.
  onPageKey?.((e) => { if (dialog?.open && e.key === 'Enter' && e.target === dialog) { e.preventDefault(); doc.getElementById('whatsnew-ok')?.click(); } });
  // The releases out today, on the page's clock (an admin's pretend day reads at each use, so a reload is not needed).
  const out = () => outOn(allNews);
  let news = out(), latest = news[0]?.id ?? null;
  const update = () => { news = out(); latest = news[0]?.id ?? null; };
  let pending = null, closed = null, content = null;
  // Whose marker: a signed-in account has its own in this browser (NEWS_KEY:<a hash of its email>) beside its server's,
  // and a guest (signed out) the plain NEWS_KEY. One never becomes another's: a dismissal by Alice, or by a guest, does
  // not mark Bob's account when Bob signs in on the same browser (we cannot tell the guest was Bob).
  const get = (k) => { try { return storage?.getItem(k) ?? null; } catch { return null; } };
  const put = (k, v) => { try { storage?.setItem(k, v); } catch { /* not kept: the account's, or once more */ } };
  const user = () => account.me?.user ?? null;
  const key = () => (user() ? `${NEWS_KEY}:${accountTag(user().email)}` : NEWS_KEY);
  const local = () => get(key());
  const server = () => (replay() === 'returning' ? news[1]?.id ?? null : replay() === 'new' ? null : user()?.shown?.news ?? null);
  const seen = () => (user() ? later(local(), server()) : local());

  const who = () => key().slice(NEWS_KEY.length);
  const pretending = () => Boolean(account.me?.pretend);
  function mine() {
    try {
      const m = JSON.parse(get(FEATURES_KEY + who()) ?? 'null');
      return m && Array.isArray(m.keys) ? { everyone: m.everyone ?? null, legends: m.legends ?? null, keys: m.keys } : null;
    } catch { return null; }
  }
  const moments = () => { const s = replay() ? null : user()?.shown; return s?.everyone || s?.legends ? s : null; };
  // The features as this player stands now: { since, legend, had (what they saw), keys (the new ones) }, or null: the server has not said.
  function standing() {
    const { since, legend = false } = account.me?.early ?? {};
    if (!since) return null;
    const had = mine() ?? (moments() ? NOTHING : seenBefore(since, seen(), { legend, signedIn: Boolean(user()), news: allNews }));
    const words = new Set(features.filter((f) => f.title && f.line && f.where).map((f) => f.key));
    return { since, legend, had, keys: newTo(since, had, moments()).filter((k) => words.has(k)) };
  }

  // What is kept here for this account and is further than the account's own goes up to it (only forward, as the server keeps it).
  function send() {
    if (!user() || replay() || pretending()) return;
    const m = mine(), s = user().shown, up = {};
    if (local() && !reaches(s?.news, local())) up.news = local();
    for (const k of ['everyone', 'legends']) if (m?.[k] && !reaches(s?.[k], m[k])) up[k] = m[k];
    if (Object.keys(up).length) account.setShown(up).then((ok) => { if (!ok) log('page: what\'s new: the account did not keep it'); });
  }
  // Seen up to release id, and the features of at (standing()), by whoever is signed in (or the guest): here, and on that account.
  function markSeen(id = latest, at = standing()) {
    if (!pretending()) {
      if (id && !reaches(local(), id)) put(key(), id);
      if (at) put(FEATURES_KEY + who(), JSON.stringify(seenAll(at.since, at.legend, at.had)));
      send();
    }
    mark();
  }
  // The New mark in Help and the dot on Help's button, while a release or a feature is new.
  function mark() {
    const fresh = (Boolean(latest) && !reaches(seen(), latest)) || Boolean(standing()?.keys.length);
    helpOpen?.classList.toggle('on', fresh);
    if (helpNew) helpNew.hidden = !fresh;
  }

  function draw() {
    if (!content) return;
    const c = content;
    const section = (cls, title, html) => (html ? `<section class="wn-part-${cls}"><h3>${esc(title)}</h3>${html}</section>` : '');
    const soonDays = [...new Set(c.soon.map((f) => f.day))];
    const BUTTON = { yearcard: () => (cardOn() && !isHidden(account.me, 'year-story') ? t('Your 2026 in CM') : ''), online: () => t('Open Online') };
    const notes = c.notes.map((n) => {
      const label = n.show && BUTTON[n.show]?.();
      const button = label ? `<div class="row"><button type="button" class="wn-show primary" data-where="${esc(n.show)}">${esc(label)}</button></div>` : '';
      return section('note', t(n.title), `<p class="wn-box">${esc(t(n.text))}</p>${button}`);
    }).join('');
    body.innerHTML = `${c.date ? `<p class="small wn-date">${esc(t('Updated {date}', { date: earlyDate(c.date) }))}</p>` : ''}
      ${notes}
      ${section('game', t('Game update'), c.game.map((g) => `<p class="wn-box">${esc(t(g))}</p>`).join(''))}
      ${section('fresh', t('New for you'), c.fresh.length ? `<ul class="wn-list">${c.fresh.map((f) => `<li>
        <span class="wn-icon">${icon(f.where)}</span>
        <span class="wn-what"><b>${esc(t(f.title))}</b>${f.early ? badgeHtml(account.me, f.key) : ''}<span class="small">${esc(t(f.line))}</span></span>
        <button type="button" class="wn-show" data-where="${esc(f.where)}">${esc(t('Show me'))}</button></li>`).join('')}</ul>` : '')}
      ${section('fixed', t('Fixed'), c.fixed.length ? `<ul class="small wn-fixed">${c.fixed.map((l) => `<li>${esc(t(l))}</li>`).join('')}</ul>` : '')}
      ${section('soon', t('Coming soon'), soonDays.length ? `<ul class="small wn-soon">${soonDays.map((d) => `<li><span class="wn-day">${esc(d === NO_DAY ? t('No day yet') : earlyDate(d))}</span> ${
        esc(c.soon.filter((f) => f.day === d).map((f) => t(f.title)).join(' · '))}</li>`).join('')}</ul>${
        c.join ? `<p class="small">${esc(t('Club Legends have them now.'))} <a class="early-join" id="wn-join" href="${esc(c.join)}" target="_blank" rel="noopener">${esc(t('Become a Club Legend'))}</a></p>` : ''}` : '')}`;
    for (const b of body.querySelectorAll('.wn-show')) b.onclick = () => { pending = b.dataset.where; dialog.close(); };
    body.querySelector('#wn-join')?.addEventListener('click', () => account.waitForLegend?.());
  }
  onLanguage(() => { if (dialog?.open) draw(); });

  // Opens the panel with content c; resolves when it closes. at: the features it tells of, whose: the player it is for; both as it opened,
  // for the account or its level can change under it.
  function open(c, at) {
    content = { ...c, at, whose: who() };
    draw();
    openModal(dialog);
    onChange();
    // The browser tells of a closing only with its next picture. Opened again before that, the one who waited for the first panel (the
    // start of the game) is told too.
    const waits = closed;
    return new Promise((r) => { closed = () => { waits?.(); r(); }; });
  }
  dialog?.addEventListener('close', () => {
    if (content?.whose === who()) markSeen(content.id, content.at);
    onChange();
    const go = pending;
    pending = null;
    if (go) { if (canShow()) showMe(go); else pending = go; }
    closed?.();
    closed = null;
  });
  doc.getElementById('whatsnew-ok')?.addEventListener('click', () => dialog.close());

  // The account changed: the signed-in account's own marker here follows its server's, and its own marker of this
  // browser (kept while the server could not be reached) goes up. Nothing of the guest's or of another account's.
  account.onAccountChange?.(() => {
    update();                                      // an admin's pretend day came with the account (/api/me pretend)
    if (user() && !pretending()) {
      const s = server();
      if (s && !reaches(local(), s)) put(key(), s);
      send();
    }
    mark();
  });
  mark();

  return {
    // The start of a visit, before the start box: the panel for a returning player to whom something is new.
    // returning: this browser played here before (game files kept, the tour seen).
    async atStart({ returning = false } = {}) {
      update();
      if (!dialog) return false;
      // A browser that has not played here (no game files, no tour seen): no panel. Everything out counts as seen,
      // kept at once for the guest (a reload a moment later is not a return); the account signed in on it takes it only
      // when that account has seen no release anywhere (a new account): one that saw an older release on another device
      // keeps it, so that device still shows the news.
      if (!returning) {
        if (latest && !get(NEWS_KEY)) { log('page: what\'s new: a new player, everything out counts as seen'); put(NEWS_KEY, latest); }
        mark();
        account.ready?.then(() => {
          const early = account.me?.early;
          // The guest's own: what is open to every player. (Whoever has an older marker keeps it.)
          if (early?.since && !pretending() && get(NEWS_KEY) === latest && !get(FEATURES_KEY)) {
            put(FEATURES_KEY, JSON.stringify(seenAll(Object.fromEntries(Object.entries(early.since).filter(([k]) => !early.features?.[k])), false)));
          }
          if (user() && !server() && !local() && !moments() && !mine()) markSeen(latest);
          mark();
        }).catch(() => {});
        return false;
      }
      // Who is playing comes from the server (/api/me). One slower than 3 s: no panel this visit, and no marker read or
      // written, since the guest's is not an account's (a later visit decides).
      const answered = await Promise.race([Promise.resolve(account.ready).then(() => true, () => true),
        new Promise((r) => setTimeout(() => r(false), 3000))]);
      if (!answered) { log('page: what\'s new: the account did not answer within 3 s; decided at a later visit'); return false; }
      update();                                    // the account (and an admin's pretend day) has answered now
      const s = seen(), at = standing(), id = later(s, latest);
      const c = startContent(account.me, { releases: latest && !reaches(s, latest) ? unseen(news, s) : [], features, keys: at?.keys });
      if (!c) { markSeen(id, at); return false; }
      log(`page: what's new: ${c.id ?? 'no release'} (seen ${s ?? 'none'}), features: ${c.fresh.map((f) => f.key).join(' ') || 'none'}`);
      await open({ ...c, id }, at);
      return true;
    },
    // Help's "What's new": the latest release's panel, and with it what is new to this player.
    openFromHelp() {
      update();
      const c = panelContent(account.me, { news, features, seen: latest });
      if (!c) return;
      const at = standing(), more = startContent(account.me, { features, keys: at?.keys })?.fresh ?? [];
      open({ ...c, fresh: [...more.filter((f) => !c.fresh.some((x) => x.key === f.key)), ...c.fresh] }, at);
    },
    // The game runs: a Show me chosen before it goes now.
    gameRuns() { if (pending && !dialog.open) { const go = pending; pending = null; showMe(go); } },
    get open() { return Boolean(dialog?.open); },
    get seen() { return seen(); },
  };
}
