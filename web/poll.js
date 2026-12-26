// The open poll on the page (polls.js has the questions; web/README.md, "Polls"): the card that asks once, the line in Help that
// leads to it while it is open, and what its window needs (#poll, an Angular screen: web/app/src/poll). For every player,
// signed in or not, once the owner has released its key (features.js) on the admin page.
// The card's moment is the game's first menu: the game runs, no career is loaded, and no other card, What's new, tour or window
// is there (cards.js). A career that starts takes it off the screen, so it never stands over play. Only for a returning player, and once: seen for
// SEEN_S seconds, closed or opened, it does not come by itself again in this browser. Without storage to note that it does not come.
// The note is all that says who answered: nothing of the player goes with the answers (polls.mjs).
import { earlyState } from './early.js';
import { language, onLanguage, t } from './i18n.js';
import { POLLS, askedOf, isOn } from './polls.js';

const KEY = 'cm0102-poll:';                          // + the poll's id: 'seen' (no card by itself any more) or 'sent'
const WAIT_MS = 3000, TICK_MS = 1000, SEEN_S = 10, SEND_MS = 20000;   // WAIT_MS: after the start, so that a first tour goes first
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The poll open to this player (me: /api/me's answer), or null.
export const openPoll = (me, polls = POLLS, day) => polls.find((p) => isOn(p, day) && earlyState(me, p.key) !== 'locked') ?? null;

// account: account.js's. access(key): loader.js featureAccess. open(): opens the window. calm(): the game runs, with no career in
// play, no window open and no tour still to come; playing(): whether a career is in play, or the game no longer runs.
export function mountPoll({ account, access, open, calm, playing, storage = null, doc = document, post = fetch, polls = POLLS }) {
  const card = doc.getElementById('poll-card'), row = doc.getElementById('help-poll-row'), dialog = doc.getElementById('poll');
  const changed = new Set(), sending = {}, drafts = {};            // drafts: poll id -> answers chosen and not sent, for this visit
  let on = false, timer = null, seen = 0;            // on: the server has polls (files.json)
  const poll = () => (on ? openPoll(account.me, polls) : null);
  const mine = new Map();                            // the notes of this visit, for a browser that keeps none
  const note = (p) => { try { return storage?.getItem(KEY + p.id) ?? mine.get(p.id) ?? null; } catch { return mine.get(p.id) ?? null; } };
  const keep = (p, v) => { mine.set(p.id, v); try { storage?.setItem(KEY + p.id, v); } catch { /* this visit only */ } };
  const canKeep = () => { try { storage.setItem(`${KEY}try`, '1'); storage.removeItem(`${KEY}try`); return true; } catch { return false; } };
  const markSeen = (p) => { if (!note(p)) keep(p, 'seen'); };

  function hideCard() { clearInterval(timer); timer = null; card.hidden = true; }
  function show() { hideCard(); const p = poll(); if (p) { markSeen(p); open(); } }
  function drawCard(p) {
    card.dataset.gate = p.key;
    card.innerHTML = `<p><b id="poll-card-title">${esc(t(p.title))}</b>${access(p.key).badge} ${esc(t(p.card))}</p>
      <div class="row"><button class="primary" id="poll-card-go">${esc(t('Answer'))}</button><button id="poll-card-no">${esc(t('No thanks'))}</button></div>
      <p class="small">${esc(t('It stays in Help while it is open.'))}</p>`;
    card.querySelector('#poll-card-go').onclick = show;
    card.querySelector('#poll-card-no').onclick = () => { markSeen(p); hideCard(); };
  }
  function draw() {
    const p = poll();
    row.hidden = !p;
    if (p) {
      row.dataset.gate = dialog.dataset.gate = p.key;
      row.innerHTML = `<button id="help-poll" class="link">${esc(t('Our poll'))}</button>${access(p.key).badge} · <span>${esc(t(p.card))}</span>`;
      row.querySelector('#help-poll').onclick = () => { doc.getElementById('help').close(); show(); };
      doc.getElementById('poll-title').textContent = t(p.title);
      doc.getElementById('poll-badge').innerHTML = access(p.key).badge;
      if (!card.hidden) drawCard(p);
    } else { hideCard(); if (dialog.open) dialog.close(); }
    for (const f of changed) f();
  }
  // Each second while the card waits for its moment or shows.
  function tick() {
    const p = poll();
    if (playing()) { hideCard(); return; }             // not seen long enough: at the next visit
    if (!p) return;
    if (card.hidden) {
      if (note(p)) { hideCard(); return; }
      if (calm()) { drawCard(p); card.hidden = false; }
    } else if (card.getClientRects().length && !doc.querySelector('dialog[open]') && doc.visibilityState !== 'hidden' && ++seen >= SEEN_S) markSeen(p);
  }
  account.onAccountChange(draw);
  account.ready?.then(draw).catch(() => {});
  onLanguage(draw);

  return {
    // files.json is read: whether this server has polls.
    start(has) { on = has; draw(); },
    // The game runs. returning: this browser played here before.
    gameRuns({ returning }) { if (on && returning && canKeep()) setTimeout(() => { timer = setInterval(tick, TICK_MS); }, WAIT_MS); },
    // For the window (web/app/src/poll/types.ts).
    part: {
      // The poll in the player's language, or null. from: it was sent from this browser.
      now() {
        const p = poll();
        return p && { id: p.id, intro: t(p.intro), sent: note(p) === 'sent',
          questions: p.questions.map((q) => ({ id: q.id, text: t(q.text), answers: q.answers.map((a) => ({ id: a.id, text: t(a.text) })) })) };
      },
      asked: (id, answers) => askedOf(polls.find((p) => p.id === id), answers).map((q) => q.id),
      draft: (id) => (drafts[id] ??= {}),
      onChange(f) { changed.add(f); return () => changed.delete(f); },
      // 'sent', 'closed' (meanwhile), 'many' (the limit of the network) or 'failed'.
      async send(id, answers) {
        const p = polls.find((x) => x.id === id);
        if (note(p) === 'sent') return 'sent';         // from another tab
        return sending[id] ??= (async () => {          // one at a time: the window may close and open again meanwhile
          const r = await post('/api/poll', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-cm': '1' },
            body: JSON.stringify({ poll: id, lang: language(), answers }), signal: AbortSignal.timeout?.(SEND_MS) }).catch(() => null);
          if (r?.ok) { keep(p, 'sent'); delete drafts[id]; return 'sent'; }
          return r?.status === 410 || r?.status === 404 ? 'closed' : r?.status === 429 ? 'many' : 'failed';
        })().finally(() => { delete sending[id]; });
      },
    },
  };
}
