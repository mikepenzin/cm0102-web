// The admin page's Polls tab (admin.html #polls; web/README.md, "Polls"): each poll of polls.js with its counts (polls.mjs). Under
// each question the answers with their number and share, then the same by language, level and device; the answers of two questions
// together; the answers of each day. The tests (the preview, an admin before the release) stand apart. English: the admin page's language.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Number(n ?? 0).toLocaleString('en-GB');
const sum = (list) => list.reduce((a, b) => a + b, 0);
export const share = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '–');
const LANG = { en: 'English', es: 'Spanish', pt: 'Portuguese', it: 'Italian', fr: 'French', de: 'German', nl: 'Dutch', da: 'Danish', no: 'Norwegian', sv: 'Swedish' };
const NAMES = { lang: LANG, level: { out: 'Signed out', free: 'Free', supporter: 'Supporter', squad: 'Squad Player', legend: 'Club Legend', unread: 'Signed in, level not read' }, device: { computer: 'Computer', phone: 'Phone or tablet' } };
const DIM = { lang: 'By language', level: 'By level', device: 'By device' };

// One question of a count: { of (how many answered it), rows: [{ id, text, n }] }.
export function tally(q, count) {
  const rows = q.answers.map((a) => ({ id: a.id, text: a.text, n: count.questions[q.id]?.[a.id]?.n ?? 0 }));
  return { of: sum(rows.map((r) => r.n)), rows };
}
// Two questions together: a row for each answer of the first, a column for each of the second. Rows nobody of whom answered both stay, with 0.
export function crossing(poll, [a, b], count) {
  const at = count.cross[`${a}*${b}`] ?? {}, qa = poll.questions.find((q) => q.id === a), qb = poll.questions.find((q) => q.id === b);
  return { qa, qb, rows: qa.answers.filter((x) => !x.last).map((x) => { const n = qb.answers.map((y) => at[`${x.id}*${y.id}`] ?? 0); return { text: x.text, n, of: sum(n) }; }) };
}

const cell = (n, of) => `<td class="num">${num(n)} <span class="muted small">${share(n, of)}</span></td>`;
const table = (caption, head, rows) => `<div class="poll-wide"><table><caption class="small muted">${esc(caption)}</caption><thead><tr>${head.map((h, i) => `<th scope="col"${i ? ' class="num"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
function question(q, count) {
  const { of, rows } = tally(q, count);
  const by = Object.entries(DIM).map(([d, title]) => {
    const keys = Object.keys(NAMES[d]).filter((k) => count.by[d][k]), at = (id, k) => count.questions[q.id]?.[id]?.[d]?.[k] ?? 0;
    return table(title, ['Answer', ...keys.map((k) => NAMES[d][k])], rows.map((r) => `<tr><th scope="row">${esc(r.text)}</th>${keys.map((k) => cell(at(r.id, k), sum(rows.map((x) => at(x.id, k))))).join('')}</tr>`));
  }).join('');
  return `<h3>${esc(q.text)} <span class="muted small">${num(of)} answered</span></h3>
    ${table('All', ['Answer', 'Number', 'Share'], rows.map((r) => `<tr><th scope="row">${esc(r.text)}<span class="poll-bar" style="width:${of ? Math.round((100 * r.n) / of) : 0}%"></span></th><td class="num">${num(r.n)}</td><td class="num">${share(r.n, of)}</td></tr>`))}
    ${of ? `<details data-keep="${esc(q.id)}"><summary>By language, level and device</summary>${by}</details>` : ''}`;
}
export function countHtml(poll, count) {
  if (!count.total) return '<p class="empty">No answers yet.</p>';
  const cross = poll.cross.map((pair) => {
    const { qa, qb, rows } = crossing(poll, pair, count);
    return `<h3>${esc(qa.text)} × ${esc(qb.text)}</h3>${table(`Those who answered both: ${num(sum(rows.map((r) => r.of)))}. The share is of the row.`, [qa.text, ...qb.answers.map((a) => a.text)], rows.map((r) => `<tr><th scope="row">${esc(r.text)}</th>${r.n.map((n) => cell(n, r.of)).join('')}</tr>`))}`;
  }).join('');
  const days = Object.entries(count.days).sort(([a], [b]) => b.localeCompare(a));
  return `<p><b class="poll-total">${num(count.total)}</b> ${count.total === 1 ? 'answer' : 'answers'} sent</p>${poll.questions.map((q) => question(q, count)).join('')}${cross}
    <h3>By day</h3>${table('UTC', ['Day', 'Answers'], days.map(([d, n]) => `<tr><th scope="row">${esc(d)}</th><td class="num">${num(n)}</td></tr>`))}`;
}
const STATE = { open: '<span class="good">Open</span>', closed: '<span class="muted">Closed</span>', hidden: '<span class="warn">Not open to players</span>' };

const STYLE = `
  #view-polls h3 { margin: 18px 0 4px; font-size: 14px; } #view-polls table { width: 100%; border-collapse: collapse; } #view-polls caption { text-align: left; padding: 4px 0; }
  #view-polls th[scope="row"] { font-weight: 400; color: var(--text); text-align: left; min-width: 150px; white-space: normal; } #view-polls .num { text-align: right; } #view-polls thead th { white-space: normal; vertical-align: bottom; } #view-polls td { white-space: nowrap; }
  #view-polls .poll-wide { overflow-x: auto; margin: 0 0 10px; } #view-polls .poll-bar { display: block; height: 4px; margin-top: 4px; border-radius: 2px; background: var(--accent); }
  #view-polls .poll-total { font-size: 22px; } #view-polls summary { cursor: pointer; padding: 6px 0; color: var(--muted); }`;

// el: #view-polls; count: the tab's number.
export function mountPolls({ el, count, doc = document }) {
  const style = doc.createElement('style');
  style.textContent = STYLE;
  doc.head.append(style);
  return {
    // data: GET /api/admin/polls, or null: not read. status: of the answer.
    show(data, status = 0) {
      if (!data) { el.innerHTML = `<div class="panel"><p class="empty">${status === 404 ? 'No polls on this server (they need the bucket).' : `The result could not be read${status ? ` (HTTP ${status})` : ''}. Press Refresh.`}</p></div>`; return; }
      const open = new Set([...el.querySelectorAll('details[open]')].map((d) => d.dataset.keep));
      count.textContent = data.polls.find((p) => p.state === 'open')?.main.total || '';
      el.innerHTML = data.polls.map((p) => `<div class="panel" data-poll="${esc(p.id)}"><h2>${esc(p.title)} ${STATE[p.state]}</h2>
        <p class="small muted">Players see it from the day its feature has on the tab <a href="#early">Early access</a>; Take back there closes it.${p.until ? ` It closes by itself on ${esc(p.until)}, 00:00 UTC.` : ''}
          Counts only, with no list of who answered: a person can answer again in another browser, on another device, in a private window or after clearing the site's data, signed in or not.</p>
        ${countHtml(p, p.main)}</div>
        ${p.test.total ? `<div class="panel" data-poll-tests="${esc(p.id)}"><details data-keep="tests"><summary>Tests, not in the result above: ${num(p.test.total)} from the preview, or from an admin before the release</summary>${countHtml(p, p.test)}</details></div>` : ''}`).join('');
      for (const d of el.querySelectorAll('details')) d.open = open.has(d.dataset.keep);
    },
  };
}
