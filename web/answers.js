// The developer's answers to this player's reports (web/README.md, "Answers to reports"). At the start and at each change
// of account the page asks the server for them (GET /api/report/answers): the signed-in account's by its session, and
// this browser's by its id, which goes only when the statistics are allowed (who(), as the reports); with neither,
// nothing is asked. An answer not seen
// yet: a toast once a visit, and the dot on Help's button; Help lists the answers, and opening it marks them seen.
// The answer is the developer's text as written (English), shown as text, never as HTML.
import { onLanguage, t } from './i18n.js';
import { onModal } from './modal.js';

const CHANGE = { 'content-type': 'application/json', 'x-cm': '1' };

// box: Help's section; list: its list; helpOpen: Help's button (its dot); help: the Help dialog; who(): { anon } or {};
// toast(text, opts); log(line).
// signedIn(): an account is signed in (its answers come by its session). With none and no browser id, nothing is asked.
export function mountAnswers({ box, list, helpOpen, help, who = () => ({}), signedIn = () => false, toast = () => {}, log = () => {} }) {
  // gen: the account the page asks for now; an answer to a request of an earlier one (signed out, another account
  // since) is dropped, so one account's answers never show for another.
  let answers = [], told = false, asking = null, gen = 0;
  let mail = false;                                          // the site says that an answer can come by email too

  async function ask(mine) {
    const { anon } = who() ?? {};
    if (!anon && !signedIn()) return;                        // no id to ask with: a guest without the statistics
    try {
      const res = await fetch(`/api/report/answers${anon ? `?anon=${encodeURIComponent(anon)}` : ''}`, { credentials: 'same-origin', headers: { 'x-cm': '1' } });
      if (mine !== gen || !res.ok) return;                   // another account since; no statistics here (404), or not now
      const body = await res.json(), got = body?.answers;
      if (mine !== gen) return;
      mail = body.mail === true;
      answers = Array.isArray(got) ? got.filter((a) => typeof a?.text === 'string' && typeof a?.key === 'string') : [];
    } catch { return; }
    draw();
    const fresh = answers.filter((a) => !a.seen).length;
    if (fresh) log(`page: ${fresh} answer${fresh > 1 ? 's' : ''} of the developer not seen yet`);
    if (fresh && !told) { told = true; toast(answers.some((a) => !a.seen && !a.site) ? t('The developer answered your report: open Help to read it.') : t('Your report has an answer: open Help to read it.'), { ms: 9000 }); }
    if (help?.open) seen();
  }

  function draw() {
    if (!box || !list) return;
    box.hidden = !answers.length;
    // "The developer read what you sent and answered": not over an answer that is not the developer's.
    const lead = box.querySelector('#help-answers-lead');
    if (lead) lead.hidden = answers.some((a) => a.site);
    list.replaceChildren(...answers.map((a) => {
      const li = document.createElement('li');
      if (!a.seen) li.className = 'unseen';
      const when = document.createElement('div');
      when.className = 'small muted';
      const day = new Date(a.at);
      when.textContent = Number.isNaN(day.getTime()) ? '' : day.toLocaleDateString();
      const text = document.createElement('div');
      text.className = 'answer-text';
      text.setAttribute('data-raw', '');                     // the developer's text as written: no translation
      text.textContent = a.text;
      li.append(when, text);
      // site: not the developer's own words (the support token's, stats.mjs answersOf); ai: and the site says so (CM_SUPPORT_AI).
      if (a.site) {
        const head = document.createElement('b');
        head.className = 'answer-by small';
        head.textContent = t('Answer from CM 01/02 Web');
        text.before(head);
      }
      if (a.site && a.ai) {
        const ai = document.createElement('div');
        ai.className = 'answer-ai small muted';
        ai.textContent = t('This answer was written with an AI assistant.');
        li.append(ai);
      }
      return li;
    }));
    helpOpen?.classList.toggle('answer', answers.some((a) => !a.seen));
  }

  // Help shows them: seen, here and on the server.
  function seen() {
    const fresh = answers.filter((a) => !a.seen);
    if (!fresh.length) return;
    const { anon } = who() ?? {};
    fetch('/api/report/answers/seen', { method: 'POST', credentials: 'same-origin', headers: CHANGE, body: JSON.stringify({ ...(anon ? { anon } : {}), keys: fresh.map((a) => a.key) }) })
      .then((res) => { if (!res.ok) log(`page: the answers were not marked seen: HTTP ${res.status}`); }, () => log('page: the answers were not marked seen: no connection'));
    for (const a of fresh) a.seen = true;
    // The mark of the unseen ones stays in the list while Help is open; the dot goes.
    helpOpen?.classList.remove('answer');
  }

  if (help) onModal(help, seen, draw);
  onLanguage(draw);
  // refresh(): again, for the same account (one request at a time). accountChanged(): signed in, out, or another
  // account: what was shown goes at once (the list, the dot; the toast may come again), and a new request is made.
  const refresh = () => {
    if (asking) return asking;
    const mine = gen;
    const run = ask(mine).finally(() => { if (asking === run) asking = null; });
    asking = run;
    return run;
  };
  return {
    refresh,
    accountChanged() {
      gen++;
      answers = []; told = false; asking = null; mail = false;
      draw();
      return refresh();
    },
    get answers() { return answers; },
    get mail() { return mail; },
  };
}
