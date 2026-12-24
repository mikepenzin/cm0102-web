// Your reports, in Help (web/README.md, "Your reports"): what this player sent to the developer, and how each report stands.
// Early access: features.js my-reports. The server (GET /api/report/mine) gives the signed-in account's own reports, or,
// signed out, the ones of this browser's random id, which goes only when the statistics are allowed (who(), as the reports
// themselves). Asked each time Help opens, and at a change of account while it is open. The player's own text is shown as
// text, never as HTML; the developer's answer is in the list above (answers.js), so it is only named here.
import { language, onLanguage, t } from './i18n.js';
import { waitingHtml } from './ui.js';
import { onModal } from './modal.js';

// What a player reads for each state the server says (stats.mjs sentBy).
export const statusText = (status) => ({
  received: t('Received'),
  fixed: t('Fixed'),
  next: t('Fixed in the next update'),
  idea: t('Noted as an idea'),
  closed: t('Closed'),
}[status] ?? t('Received'));

// The server's answer as rows to draw; anything else in it is left out.
export function rowsOf(got, day = (at) => new Date(at).toLocaleDateString(language() === 'en' ? undefined : language(), { dateStyle: 'medium' })) {
  return (Array.isArray(got) ? got : []).filter((r) => !Number.isNaN(Date.parse(r?.at)))
    .map((r) => ({ when: day(r.at), text: typeof r.text === 'string' ? r.text.trim() : '', status: r.status, answered: Boolean(r.answered) }));
}

// box, badge, body: Help's section; help: the dialog; access(): loader.js featureAccess; who(): { anon } or {}; account(): the
// signed-in account, or null; signIn(), joining(): the locked line's links; onAnswered(): a report has an answer (the list above is asked
// again: it may have come during this visit).
export function mountMyReports({ box, badge, body, help, access, who = () => ({}), account = () => null, signIn = () => {}, joining = () => {}, onAnswered = () => {}, log = () => {} }) {
  // gen: of the request that counts: one of an earlier account, or of an earlier look, is dropped.
  let got = null, failed = false, gen = 0, shownFor = account();
  const line = (text) => { const p = document.createElement('p'); p.className = 'small muted'; p.textContent = text; return p; };

  function draw() {
    const a = access();
    badge.innerHTML = a.badge;
    if (a.state === 'locked') { box.hidden = false; body.innerHTML = a.locked; return; }
    // Nothing to ask with (signed out, without the statistics): what such a browser sent is no one's.
    box.hidden = !account() && !who()?.anon;
    if (failed) { body.replaceChildren(line(t('Your reports did not come: open Help again to try.'))); return; }
    if (!got) { body.innerHTML = waitingHtml(t('Loading…'), { row: true }); return; }
    const rows = rowsOf(got);
    if (!rows.length) { body.replaceChildren(line(t('Nothing sent lately.'))); return; }
    const ul = document.createElement('ul');
    ul.append(...rows.map((r) => {
      const li = document.createElement('li'), part = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
      const said = part('report-text', r.text || t('Sent without a note'));
      if (r.text) said.setAttribute('data-raw', '');                       // the player's own words
      li.append(part('small muted', r.when), said, part('small report-status', r.answered ? t('{status}, with an answer above', { status: statusText(r.status) }) : statusText(r.status)));
      return li;
    }));
    body.replaceChildren(ul);
  }

  async function ask() {
    const mine = ++gen, { anon } = who() ?? {}, from = account();
    draw();
    if (access().state === 'locked' || (!from && !anon)) return;
    try {
      const res = await fetch(`/api/report/mine${!from && anon ? `?anon=${encodeURIComponent(anon)}` : ''}`, { credentials: 'same-origin', headers: { 'x-cm': '1' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = (await res.json())?.reports;
      if (mine !== gen) return;
      got = list; failed = false;
      if (rowsOf(got).some((r) => r.answered)) onAnswered();
    } catch (e) {
      if (mine !== gen) return;
      failed = true;
      log(`page: your reports did not come: ${e.message}`);
    }
    draw();
  }

  body.addEventListener('click', (e) => {
    if (e.target.closest('[data-early-signin]')) signIn();
    else if (e.target.closest('.early-join')) joining();       // its link opens the membership page
  });
  onModal(help, ask);
  onLanguage(draw);
  draw();
  return {
    // Signed in, out, or another account: what was shown goes at once.
    accountChanged() {
      const now = account();
      if (now !== shownFor) { shownFor = now; got = null; failed = false; gen++; }
      if (help.open) ask(); else draw();
    },
  };
}
