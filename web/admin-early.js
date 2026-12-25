// The admin page's Early access tab (admin.html #early; web/README.md, "Levels and early access"): the owner releases each
// feature of features.js in two steps, to Club Legends and then to everyone. One list in three groups (Not released, Club
// Legends now, Open to everyone), two days a feature, several features at once for one wave, and what comes when in words.
// The server keeps the rules (early.mjs change); this file asks before it takes something away, or releases half a feature.
// On the preview the list is the main site's (data.readOnly). A feature that is not there yet (away) can be planned: its two days, one or several
// at once, never "now"; the others have no controls.
// The library's databases have their one day under them, as before. Everything here is English: the admin page's language.
const DAYS_BETWEEN = 14;                             // the day for everyone is filled in this many days after Club Legends'
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400e3).toISOString().slice(0, 10);
export const dayText = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const names = (list) => list.map((f) => f.name).join(', ');

// Whether these days give a feature to Club Legends, and to everyone, on a day.
export const reach = (f, { legends, everyone }, day) => ({ legends: Boolean(legends && legends <= day),
  everyone: Boolean(!f.only ? legends && everyone && everyone <= day : f.only === 'everyone' && legends && legends <= day) });
// Two days as they are sent: a day before today is today; a one-day feature has its one day.
export function daysOf(f, { legends = null, everyone = null }, today) {
  const from = legends || null;
  if (f.only) return { legends: from, everyone: f.only === 'everyone' ? from : null };
  return { legends: from, everyone: from && everyone ? everyone : null, ...(from && from < today && from !== f.legends ? { legends: today } : {}) };
}
// What is wrong with two days, in words, or ''.
export const wrong = (f, { legends, everyone }) => (!f.only && everyone && !legends ? 'Give a day for Club Legends first.'
  : !f.only && everyone && everyone < legends ? 'Everyone cannot have it before Club Legends.' : '');

// changes: Map key -> { legends, everyone }. The features that lose players with them.
export function losing(features, changes, today) {
  const out = { legends: [], everyone: [] };
  for (const f of features) {
    const to = changes.get(f.key);
    if (!to) continue;
    const was = reach(f, f, today), is = reach(f, to, today);
    if (was.legends && !is.legends) out.legends.push(f); else if (was.everyone && !is.everyone) out.everyone.push(f);
  }
  return out;
}
// Half features: a feature that would be out while one it needs is not, among those the changes touch. more: the changes with what is missing
// put right (what it needs comes with it; a feature taken back takes along what needs it).
export function halves(features, changes) {
  const byKey = new Map(features.map((f) => [f.key, f])), more = new Map(changes), follow = new Set(changes.keys()), list = [];
  const at = (f) => more.get(f.key) ?? f;
  const late = (a, b) => Boolean(a) && (!b || b > a);         // out from a, while what it needs is out from b, or never
  const everyoneOf = (f, d) => (f.only === 'everyone' ? d.legends : f.only === 'legends' ? null : d.everyone);
  for (let again = true, n = 0; again && n < features.length; n++) {
    again = false;
    for (const f of features) for (const key of f.needs ?? []) {
      const need = byKey.get(key);
      if (!need || (!more.has(f.key) && !more.has(key))) continue;
      const a = at(f), b = at(need), l = late(a.legends, b.legends), e = late(everyoneOf(f, a), everyoneOf(need, b)) && need.only !== 'legends';
      if (!l && !e) continue;
      if (!list.some((x) => x.f === f && x.need === need)) list.push({ f, need });
      again = true;
      if (follow.has(key) && !changes.has(f.key)) { follow.add(f.key); more.set(f.key, b.legends ? { legends: l ? b.legends : a.legends, everyone: b.everyone } : { legends: null, everyone: null }); } else {
        const legends = l ? a.legends : b.legends, wanted = e ? everyoneOf(f, a) : b.everyone;
        more.set(key, need.only ? { legends: e && need.only === 'everyone' ? wanted : legends, everyone: null } : { legends, everyone: wanted && wanted < legends ? legends : wanted });
      }
    }
  }
  return { list, more };
}
// What comes when: [{ day, legends: [features], everyone: [features] }], from the next day on, and the features with no day for everyone.
export function schedule(features, today) {
  const days = new Map(), on = (day) => days.get(day) ?? days.set(day, { day, legends: [], everyone: [] }).get(day);
  for (const f of features) {
    if (f.legends > today) (f.only === 'everyone' ? on(f.legends).everyone : on(f.legends).legends).push(f);
    if (!f.only && f.legends && f.everyone > today) on(f.everyone).everyone.push(f);
  }
  // Planned for a day that is here or gone, so it comes out with the new version itself: to Club Legends, or to everyone at once when that day has passed too.
  const due = features.filter((f) => f.away && reach(f, f, today).legends), toAll = (f) => reach(f, f, today).everyone;
  return { days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)), withLegends: due.filter((f) => !toAll(f)), withEveryone: due.filter(toAll), noDay: features.filter((f) => !f.only && f.legends && !f.everyone) };
}

const STYLE = `
  #view-early .ef { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; gap: 4px 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--line); }
  #view-early .ef:first-of-type { border-top: 0; }
  #view-early .ef.picked { background: var(--accent-dim); }
  #view-early .ef > label.pick { display: flex; justify-content: center; padding: 3px 0; min-height: 28px; cursor: pointer; }
  #view-early input[type="checkbox"] { min-height: 0; width: 18px; height: 18px; margin: 0; padding: 0; accent-color: var(--accent); }
  #view-early .ef .what b { font-weight: 600; } #view-early .ef .what { min-width: 0; overflow-wrap: anywhere; }
  #view-early .ef .days { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; justify-content: flex-end; }
  #view-early .day { display: grid; gap: 2px; font-size: 12px; color: var(--muted); }
  #view-early input[type="date"] { width: 150px; }
  #view-early .ef .acts { grid-column: 2 / -1; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: flex-end; }
  #view-early .ef .acts:empty { display: none; }
  #view-early details > summary { cursor: pointer; font-size: 13px; color: var(--muted); text-transform: uppercase; letter-spacing: .05em; font-weight: 600; }
  #view-early .plan { margin: 0; padding: 0; list-style: none; white-space: normal; } #view-early .plan li { padding: 6px 0; border-top: 1px solid var(--line); }
  #view-early .plan li:first-child { border-top: 0; }
  #early-wave { position: sticky; bottom: 0; z-index: 4; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin: 0 0 16px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); background: var(--raised);
    border: 1px solid var(--accent); border-radius: 12px; }
  #early-wave[hidden] { display: none; }
  #early-ask { width: min(520px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); overflow: auto; border: 1px solid var(--line2); border-radius: 14px; background: var(--panel); color: var(--text); padding: 16px; }
  #early-ask h3 { margin: 0 0 8px; font-size: 16px; } #early-ask .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  #early-said { margin: 0 0 12px; } #early-said:empty { display: none; }
  @media (max-width: 720px) {
    #view-early .ef { grid-template-columns: 28px minmax(0, 1fr); }
    #view-early .ef .days, #view-early .ef .acts { grid-column: 2; justify-content: flex-start; }
    #early-wave .day { flex: 1 1 130px; } #early-wave input[type="date"] { width: 100%; }
    #early-wave { margin: 0 -4px 12px; padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); }
  }
  @media (max-width: 720px), (pointer: coarse) {
    #view-early button, #early-wave button, #early-ask button { min-height: 44px; } #view-early input[type="date"] { min-height: 44px; font-size: 16px; }
    #view-early .ef > label.pick { min-height: 44px; padding: 10px 0; margin-top: -8px; }
  }`;

// el: #view-early; count: the tab's number; send(url, method, body): { ok, status, body }; setDatabase(id, day): its one day.
export function mountEarly({ el, count, send, setDatabase, doc = document }) {
  const style = doc.createElement('style');
  style.textContent = STYLE;
  doc.head.append(style);
  const box = doc.createElement('dialog');
  box.id = 'early-ask';
  doc.body.append(box);
  let data = null, databases = [], said = { text: '', bad: false }, busy = false;
  const picked = new Set(), typed = new Map(), open = new Set();   // typed: the days typed and not saved, kept over a refresh
  const wave = { legends: '', everyone: '', touched: false };
  const today = () => data.today;
  const feature = (key) => data.features.find((f) => f.key === key);
  const edits = (f) => !data.readOnly || Boolean(f.away);
  const now = (f) => typed.get(f.key) ?? { legends: f.legends, everyone: f.everyone };

  // A question with buttons: [[value, label, class]]. Escape or a click beside it is null.
  function ask(title, html, buttons) {
    box.innerHTML = `<h3>${esc(title)}</h3>${html}<div class="row">${buttons.map(([v, label, cls = '']) => `<button type="button" value="${esc(v)}" class="${cls}">${esc(label)}</button>`).join('')}</div>`;
    return new Promise((done) => {
      const end = (v) => { box.onclose = null; if (box.open) box.close(); done(v); };
      box.onclose = () => end(null);
      for (const b of box.querySelectorAll('button')) b.onclick = () => end(b.value === 'no' ? null : b.value);
      box.showModal();
    });
  }
  const list = (fs) => `<ul>${fs.map((f) => `<li>${esc(f.name)}</li>`).join('')}</ul>`;

  // One wave of changes (Map key -> { legends, everyone }): checked, asked about where players lose something or a feature
  // comes out by half, and sent in one go with the days this page showed (was).
  async function change(changes) {
    if (busy) return;
    for (const [key, to] of changes) {
      const f = feature(key), bad = wrong(f, to);
      if (bad) { tell(`${f.name}: ${bad}`, true); return; }
    }
    const half = halves(data.features, changes);
    if (half.list.length) {
      const extra = [...half.more.keys()].filter((k) => !changes.has(k)).map(feature);
      // On the preview, what the main site has already has its days there: it cannot come along from here.
      const fixed = [...half.more.keys()].map(feature).filter((f) => !edits(f));
      const answer = await ask('Half a feature', `<p>These work only together:</p><ul>${half.list.map(({ f, need }) => `<li><b>${esc(f.name)}</b> needs <b>${esc(need.name)}</b>, which would not be out with it</li>`).join('')}</ul>
        ${fixed.length ? `<p>The days of ${esc(names(fixed))} are changed on the main site's admin page.</p>` : extra.length ? `<p>Change ${esc(names(extra))} too, for the same days?</p>` : '<p>Put them on the same days?</p>'}`,
      [...(fixed.length ? [] : [['more', extra.length ? 'Change them together' : 'Use the same days', 'primary']]), ['as', 'Go on without'], ['no', 'Cancel']]);
      if (!answer) return;
      if (answer === 'more') changes = half.more;
    }
    const lost = data.readOnly ? { legends: [], everyone: [] } : losing(data.features, changes, today());      // a plan takes nothing from anyone
    if (lost.legends.length || lost.everyone.length) {
      const html = `${lost.legends.length ? `<p>Players who have these now <b>lose them</b> within about a minute, Club Legends too. What they set or stored stays, and is back with the feature:</p>${list(lost.legends)}` : ''}
        ${lost.everyone.length ? `<p>Everyone has these now. All players but Club Legends <b>lose them</b> until the new day:</p>${list(lost.everyone)}` : ''}`;
      if (!await ask('Take it back?', html, [['yes', 'Take it back', 'bad'], ['no', 'Cancel']])) return;
    }
    busy = true;
    draw();
    const r = await send('/api/admin/early', 'PUT', { changes: [...changes].map(([key, to]) => { const f = feature(key); return { key, legends: to.legends, everyone: f.only ? null : to.everyone, was: { legends: f.legends, everyone: f.everyone } }; }) });
    busy = false;
    if (r.ok) {
      for (const key of changes.keys()) { typed.delete(key); picked.delete(key); }
      data = r.body;
      tell(`Saved: ${names([...changes.keys()].map(feature))}. ${data.readOnly ? 'It counts on the main site once the new version is there' : 'Players see it within about a minute'}.`);
    } else if (r.status === 409 || r.status === 503) {      // another change meanwhile, or not known what the store has: the days as they are now
      const fresh = await send('/api/admin/early', 'GET');
      if (fresh.ok) data = fresh.body;
      tell(`${r.status === 409 ? 'Not saved' : 'Not sure it is saved'}: ${r.body?.error ?? 'the store did not answer'}. ${fresh.ok ? 'The days here are those in the store now' : 'The days could not be read again: press Refresh'}.`, true);
    } else tell(`Not saved: ${r.body?.error ?? (r.status ? `HTTP ${r.status}` : 'the server did not answer')}.`, true);
  }
  function tell(text, bad = false) { said = { text, bad }; draw(); el.querySelector('#early-said')?.scrollIntoView({ block: 'nearest' }); }

  const field = (name, label, value, min) => `<label class="day">${label}<input type="date" data-day="${name}" value="${esc(value ?? '')}"${min ? ` min="${esc(min)}"` : ''}></label>`;
  function row(f) {
    const t = now(f), ro = !edits(f), planned = f.state === 'hidden' && f.legends;
    const status = f.only === 'everyone' ? (f.state === 'hidden' || ro ? '' : `Everyone since ${esc(dayText(f.legends ?? today()))}. `) : '';
    const only = f.only === 'everyone' ? 'One day, for every player at once.' : f.only === 'legends' ? 'Club Legends for good: it never opens to everyone.' : '';
    const needs = (f.needs ?? []).map((k) => feature(k)?.name).filter(Boolean);
    const days = f.only ? field('legends', f.only === 'everyone' ? 'Everyone' : 'Club Legends', t.legends, f.state === 'hidden' ? today() : '')
      : `${field('legends', 'Club Legends', t.legends, f.state === 'hidden' ? today() : '')}${field('everyone', 'Everyone', t.everyone, t.legends ?? today())}`;
    // The preview, before the main site has the new version: when a feature of one day came out is in no file yet.
    const undated = ro && f.only && f.state !== 'hidden' && data.features.some((x) => x.away), who = f.only === 'everyone' ? 'Everyone' : 'Club Legends';
    const text = undated ? `${who} already` : ro ? [f.legends ? `${who} ${dayText(f.legends)}` : 'Not released', f.only ? '' : f.everyone ? `everyone ${dayText(f.everyone)}` : f.legends ? 'no day for everyone' : ''].filter(Boolean).join(' · ') : '';
    const dirty = typed.has(f.key);
    return `<div class="ef${picked.has(f.key) ? ' picked' : ''}" data-early-row="f:${esc(f.key)}" data-state="${f.state}">
      ${ro ? '<span></span>' : `<label class="pick"><input type="checkbox" data-pick aria-label="Select ${esc(f.name)}"${picked.has(f.key) ? ' checked' : ''}></label>`}
      <div class="what"><b>${esc(f.name)}</b>${planned ? ` <span class="tag warn">${f.away && f.legends <= today() ? `comes to ${reach(f, f, today()).everyone ? 'everyone' : 'Club Legends'} with the new version` : `${f.away ? 'planned for' : 'from'} ${esc(dayText(f.legends))}`}</span>` : ''}${f.state === 'legends' && !f.only && !f.everyone ? ' <span class="tag warn">no day for everyone</span>' : ''}${f.away ? ' <span class="tag">not on the main site yet</span>' : ''}
        ${f.line ? `<div class="small muted">${esc(f.line)}</div>` : ''}
        ${f.older ? `<div class="small warn">The older version of the site, while it was back, gave everyone the day ${esc(dayText(f.older))}. It is not taken over: ${f.state === 'hidden' ? 'this feature is not released' : 'everyone has this feature'}.</div>` : ''}
        ${status || only || needs.length ? `<div class="small muted">${status}${only}${needs.length ? ` Needs: ${esc(needs.join(', '))}.` : ''}</div>` : ''}</div>
      <div class="days">${ro ? `<span class="small muted">${esc(text)}</span>` : days}</div>
      ${ro ? '' : `<div class="acts">${dirty ? '<button type="button" class="small" data-undo>Undo</button><button type="button" class="small primary" data-save>Save the days</button>' : ''}
        ${f.state === 'hidden' && !f.away ? `<button type="button" class="small" data-release>${f.only === 'everyone' ? 'Release to everyone now' : 'Release to Club Legends now'}</button>` : ''}
        ${f.state === 'legends' && !f.only ? '<button type="button" class="small" data-open>Open to everyone now</button>' : ''}
        ${f.state !== 'hidden' || planned ? `<button type="button" class="small bad" data-back>${f.away ? 'Clear the days' : planned ? 'Do not release' : 'Take back'}</button>` : ''}</div>`}</div>`;
  }
  function dbRow(e, isOpen) {
    return `<div class="ef" data-early-row="db:${esc(e.id)}"${isOpen ? ' data-open-list' : ''}><span></span><div class="what"><b>${esc(e.name)}</b>${isOpen ? `<div class="small muted">Open since ${esc(dayText(e.early))}</div>` : ''}</div>
      ${isOpen ? '' : `<div class="days"><label class="day">Club Legends only until<input type="date" class="early-day" value="${esc(e.early)}" min="${esc(addDays(today(), 1))}"></label></div>
      <div class="acts"><button type="button" class="small" data-save-day>Save</button><button type="button" class="small" data-open-now>Open now</button></div>`}</div>`;
  }

  function draw() {
    if (!data) return;
    const all = data.features, of = (state) => all.filter((f) => f.state === state);
    for (const k of [...picked]) if (!feature(k) || !edits(feature(k))) picked.delete(k);
    count.textContent = of('hidden').length || '';
    count.title = 'Features not released';
    const ro = data.readOnly, away = all.filter((f) => f.away).length;
    const plan = schedule(all, today()), t = `<b class="small">`;
    const planHtml = plan.days.map((d) => `<li><b>${esc(dayText(d.day))}</b>${d.legends.length ? `<div>${t}Club Legends get:</b> ${esc(names(d.legends))}</div>` : ''}${d.everyone.length ? `<div>${t}Everyone gets:</b> ${esc(names(d.everyone))}</div>` : ''}</li>`).join('');
    // The one group a wave is made from has a box for all of it.
    const group = (id, title, features, note, empty, folded = false) => {
      const head = `${esc(title)} <span class="count">${features.length}</span>`;
      const body = `<p class="small muted" style="margin:0 0 6px">${note}</p>${features.length ? features.map(row).join('') : `<p class="empty">${empty}</p>`}`;
      return `<div class="panel" data-group="${id}">${folded ? `<details data-fold="${id}"${open.has(id) ? ' open' : ''}><summary>${head}</summary>${body}</details>`
        : `<h2>${head}<span class="spacer"></span>${features.length && features.every(edits) ? `<button type="button" class="small" data-all="${id}">${features.every((f) => picked.has(f.key)) ? 'Select none' : 'Select all'}</button>` : ''}</h2>${body}`}</div>`;
    };
    const dbs = databases.filter((e) => e.early), early = dbs.filter((e) => e.early > today()), opened = dbs.filter((e) => e.early <= today());
    const focus = doc.activeElement && el.contains(doc.activeElement) ? focusOf(doc.activeElement) : null;
    el.innerHTML = `${data.readOnly ? `<div class="panel" id="early-readonly"><p style="margin:0 0 6px"><b>This list is about the main site, not about this preview.</b> Whoever plays on the preview has every feature already, whatever stands here.</p>
        <p style="margin:0">${away ? `The main site does not have the new version yet. The ${away} features marked "not on the main site yet" come with it. You can plan their days here: a plan does nothing until the new version is on the main site, and counts from then on.
          A feature whose day has passed by then comes out together with the new version. If the day for everyone has passed too, it opens to all players at once, and Club Legends do not have it first. The features that the main site has already are changed on` : 'The days are changed on'}
        <a href="${esc(data.main ?? '')}">the main site's admin page</a>, not here.</p></div>` : ''}
      <p id="early-said" class="${said.bad ? 'bad' : 'good'}" role="status">${esc(said.text)}</p>
      <div class="panel" id="early-plan"><h2>What comes when${ro ? ' on the main site' : ''}</h2>
        <p style="margin:0 0 8px">${of('hidden').length} not released${away ? ` (${all.filter((f) => f.away && f.legends).length} of them planned)` : ''}, ${of('legends').length} with Club Legends, ${of('open').length} open to everyone.</p>
        ${planHtml ? `<ul class="plan">${planHtml}</ul>` : '<p class="muted" style="margin:0">Nothing has a day ahead.</p>'}
        ${plan.withLegends.length ? `<p style="margin:8px 0 0"><b class="small">With the new version, to Club Legends:</b> ${esc(names(plan.withLegends))}</p>` : ''}
        ${plan.withEveryone.length ? `<p style="margin:8px 0 0"><b class="small">With the new version, to everyone at once:</b> ${esc(names(plan.withEveryone))}. Club Legends do not have ${plan.withEveryone.length > 1 ? 'these' : 'this'} first.</p>` : ''}
        ${plan.noDay.length ? `<p style="margin:8px 0 0"><b class="small">No day for everyone yet:</b> ${esc(names(plan.noDay))}</p>` : ''}
        <p class="small muted" style="margin:8px 0 0">A day opens at 00:00 UTC.${ro ? '' : ' Players see a change within about a minute.'}${data.none ? ' <span class="warn">Early access needs the bucket.</span>' : ''}</p></div>
      ${group('hidden', 'Not released', of('hidden'), away ? 'Plan a day for one, or select several for one wave. With no day a feature stays hidden there, but for admins, until you release it.' : ro ? 'Not released on the main site. The newest may not be there yet: they come to its admin page with its next version.' : 'Admins only: no player sees anything of these. A new feature starts here and waits for you.', 'Everything is released.')}
      ${group('legends', 'Club Legends now', of('legends'), `${ro ? 'On the main site ' : ''}Club Legends have these. Everyone else sees them locked, with the day they open.`, 'Nothing is with Club Legends alone.')}
      ${group('open', 'Open to everyone', of('open'), ro ? 'On the main site every player has these.' : 'Every player has these.', 'Nothing yet.', true)}
      ${dbs.length ? `<div class="panel" data-group="databases"><h2>Library databases <span class="count">${early.length}</span></h2><p class="small muted" style="margin:0 0 6px">A database has one day, also in the library form: Club Legends only until.</p>
        ${early.map((e) => dbRow(e, false)).join('')}${opened.map((e) => dbRow(e, true)).join('')}</div>` : ''}
      <div id="early-wave" role="group" aria-label="The features selected"${picked.size ? '' : ' hidden'}></div>`;
    drawWave();
    wire();
    if (focus) el.querySelector(focus)?.focus({ preventScroll: true });
  }
  // The control that has the focus, as a selector, so a redraw gives it back.
  function focusOf(at) {
    const r = at.closest('[data-early-row]'), name = ['pick', 'day', 'save', 'release', 'open', 'back', 'undo', 'all', 'wave'].find((n) => at.hasAttribute(`data-${n}`));
    return name ? `${r ? `[data-early-row="${CSS.escape(r.dataset.earlyRow)}"] ` : ''}[data-${name}${at.getAttribute(`data-${name}`) ? `="${at.getAttribute(`data-${name}`)}"` : ''}]` : null;
  }

  // The wave: the days for all that is selected. A feature that Club Legends have already keeps their day.
  function drawWave() {
    const bar = el.querySelector('#early-wave');
    if (!bar || bar.hidden) return;
    const fs = [...picked].map(feature), fresh = fs.filter((f) => f.state === 'hidden');
    bar.innerHTML = `<b style="flex:1 1 100%">${fs.length} selected${fresh.length && fresh.length < fs.length ? `<span class="small muted"> · ${fs.length - fresh.length} released already: only the day for everyone changes</span>` : ''}</b>
      ${fresh.length ? `<label class="day">Club Legends<input type="date" data-wave="legends" value="${esc(wave.legends)}" min="${esc(today())}"></label>` : ''}
      ${fs.some((f) => !f.only) ? `<label class="day">Everyone (or no day)<input type="date" data-wave="everyone" value="${esc(wave.everyone)}" min="${esc(wave.legends || today())}"></label>` : ''}
      <button type="button" class="primary" data-wave="save"${busy ? ' disabled' : ''}>Save for all ${fs.length}</button>
      ${fresh.length && !data.readOnly ? `<button type="button" data-wave="now"${busy ? ' disabled' : ''}>Release now</button>` : ''}
      <button type="button" data-wave="clear">Clear</button>`;
    const day = (n) => bar.querySelector(`[data-wave="${n}"]`);
    day('legends')?.addEventListener('change', (e) => { wave.legends = e.target.value; if (!wave.touched) wave.everyone = wave.legends ? addDays(wave.legends, DAYS_BETWEEN) : ''; drawWave(); });
    day('everyone')?.addEventListener('change', (e) => { wave.everyone = e.target.value; wave.touched = true; });
    const changes = (legends, everyone) => new Map(fs.map((f) => [f.key, daysOf(f, { legends: f.state === 'hidden' ? legends : f.legends, everyone }, today())]));
    day('save').onclick = () => { if (fresh.length && !wave.legends) { tell(data.readOnly ? 'Choose the day for Club Legends.' : 'Choose the day for Club Legends, or press Release now.', true); return; } change(changes(wave.legends, wave.everyone)); };
    if (day('now')) day('now').onclick = () => change(changes(today(), wave.touched ? wave.everyone : addDays(today(), DAYS_BETWEEN)));
    day('clear').onclick = () => { picked.clear(); draw(); };
  }

  function wire() {
    for (const d of el.querySelectorAll('[data-fold]')) d.ontoggle = () => { if (d.open) open.add(d.dataset.fold); else open.delete(d.dataset.fold); };
    for (const b of el.querySelectorAll('[data-all]')) b.onclick = () => {
      const fs = data.features.filter((f) => f.state === b.dataset.all), on = !fs.every((f) => picked.has(f.key));
      for (const f of fs) if (on) picked.add(f.key); else picked.delete(f.key);
      firstWave(); draw();
    };
    for (const r of el.querySelectorAll('[data-early-row]')) {
      const id = r.dataset.earlyRow, key = id.slice(id.indexOf(':') + 1), on = (sel, fn) => { const x = r.querySelector(sel); if (x) x.onclick = fn; };
      if (id.startsWith('db:')) {
        on('[data-save-day]', () => { const v = r.querySelector('input').value; if (v) setDatabase(key, v); });
        on('[data-open-now]', () => { if (confirm(`Open ${r.querySelector('b').textContent} to everyone now?`)) setDatabase(key, null); });
        continue;
      }
      const f = feature(key);
      const pick = r.querySelector('[data-pick]');
      if (pick) pick.onchange = () => { if (pick.checked) picked.add(key); else picked.delete(key); firstWave(); draw(); };
      for (const x of r.querySelectorAll('[data-day]')) x.onchange = () => {
        const was = now(f), t = { ...was, [x.dataset.day]: x.value || null };
        // A first day for Club Legends fills in everyone's, 14 days later; it can be changed or emptied.
        if (x.dataset.day === 'legends' && !f.only && t.legends && !f.legends && (!was.everyone || was.everyone === (was.legends && addDays(was.legends, DAYS_BETWEEN)))) t.everyone = addDays(t.legends, DAYS_BETWEEN);
        if (t.legends === f.legends && t.everyone === f.everyone) typed.delete(key); else typed.set(key, t);
        draw();
      };
      const send1 = (to) => change(new Map([[key, daysOf(f, to, today())]]));
      on('[data-save]', () => send1(now(f)));
      on('[data-undo]', () => { typed.delete(key); draw(); });
      on('[data-release]', () => send1({ legends: today(), everyone: typed.get(key)?.everyone ?? (typed.has(key) ? null : f.everyone ?? addDays(today(), DAYS_BETWEEN)) }));
      on('[data-open]', async () => { if (await ask('Open to everyone?', `<p>Every player gets <b>${esc(f.name)}</b> now.</p>`, [['yes', 'Open to everyone', 'primary'], ['no', 'Cancel']])) send1({ legends: f.legends, everyone: today() }); });
      on('[data-back]', () => send1({ legends: null, everyone: null }));
    }
    if (busy) for (const b of el.querySelectorAll('button')) b.disabled = true;
  }
  function firstWave() { if (picked.size && !wave.legends && !data.readOnly) { wave.legends = today(); if (!wave.touched) wave.everyone = addDays(today(), DAYS_BETWEEN); } }

  return {
    // body: the answer of /api/admin/early; library: the databases of the library.
    // Each minute's refresh leaves a day that is being typed, a question and a change on their way alone: the next one draws.
    show(body, library) {
      if (busy || box.open || (doc.activeElement?.type === 'date' && el.contains(doc.activeElement))) return;
      const had = JSON.stringify([data, databases]);
      if (body) data = body;
      databases = library ?? databases;
      if (JSON.stringify([data, databases]) !== had) draw();
    },
  };
}
