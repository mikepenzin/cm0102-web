// Squad Hub's Create club tab (docs/features/ideas/create-your-own-club/README.md; features.js 'own-club', Club Legends
// first): on an open data set, the player picks a league and the club whose place a new club takes, chooses a style,
// makes the club (names, ground, kits, money) and gets a squad of made players, each of which can be made again or
// changed in the player editor. The writer is dataset.js (takeOver, addMade, dropMade), the squad clubgen.js, the key
// clubs keyclubs.js. Steps: club, style, details, squad (the owner's order, 7 December 2026). The data set changes only
// when the squad is made; Save writes it, as every edit of a data set.
import { ATTRIBUTES, cashLimit } from './dataset.js';
import { STYLES, clubDefaults, leagueProfile, makePlayer, makeSquad, mixedDivision } from './clubgen.js';
import { keyClubNames } from './keyclubs.js';
import { amountText, language, parseAmount, t } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const i32 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt32(o, true);
const i16 = (b, o) => new DataView(b.buffer, b.byteOffset, b.byteLength).getInt16(o, true);
const KIT = ['homeText', 'homeBack', 'awayText', 'awayBack', 'thirdText', 'thirdBack'];
const seedNow = () => Math.floor(Math.random() * 2 ** 31);
// The CA percentiles of each style's best 11 and rest (clubgen.js STYLE), for the style's line.
const BANDS = { pro: [75, 40], semi: [50, 20], amateur: [25, 10] };

// box: the tab's panel in the list column; form: the right-hand panel; body: .ed-body (its class detail shows the form
// on a phone). model(): the open DataSet or null. access(): { state, badge, locked } of 'own-club'. exe(): the bytes
// of cm0102.exe (a promise). say(text, bad): the editor's note. changed(key): a change for Save. clubsChanged(): the
// clubs' names changed (the player form's list). showPlayer(row): the player editor on a row. invite(), joining(): the
// locked line's links. log: the page's log.
export function mountOwnClub({ box, form, body, model, access, exe, say, changed, clubsChanged, showPlayer, invite = () => {}, joining = () => {}, log = () => {} }) {
  let keys = null, keysError = null, reading = null;
  let s = fresh();
  function fresh() {
    return { step: 'club', nation: null, division: null, club: null, style: 'pro', size: 22, details: null, squad: [], rows: [], made: false };
  }
  const money = (n) => amountText(n, language());

  // The key clubs, read once from cm0102.exe.
  async function readKeys() {
    if (keys || keysError) return;
    if (!reading) reading = (async () => {
      try { keys = keyClubNames(await exe()); } catch (e) { keysError = e; log(`page: Create club: the key clubs were not read (${e.message})`); }
    })();
    await reading;
  }

  // The clubs of the data set with a league, read from their rows: { id, name, nation, division, league, reputation }.
  let clubCache = null, cacheOf = null;
  function leagueClubs(ds) {
    if (clubCache && cacheOf === ds) return clubCache;
    const out = [], names = new Map();
    for (let i = 0; i < ds.count(0); i++) {
      const r = ds.row(0, i), div = i32(r, 0x57);
      if (div < 0) continue;
      if (!names.has(div)) names.set(div, ds.leagueOf(i));
      const league = names.get(div);
      if (!league) continue;
      const name = ds.clubName(i);
      if (name) out.push({ id: i, name, nation: i32(r, 0x53), division: div, league, reputation: i16(r, 0x80) });
    }
    out.sort((a, b) => a.name.localeCompare(b.name));
    clubCache = out; cacheOf = ds;
    return out;
  }

  // The step line: each step that can be reached is a link to it (the owner, 8 December 2026, C66: once the squad is
  // made, a computer reaches Details here; a phone has the back links too). Club always; Style and Details once a club
  // is picked; Squad once it is made. Going to a step only shows it: nothing changes before its button is pressed.
  const reachable = (k) => k === 'club' || (k === 'squad' ? s.made : s.club !== null);
  const step = (on) => `<p class="small oc-steps">${[['club', t('1 Club')], ['style', t('2 Style')], ['details', t('3 Details')], ['squad', t('4 Squad')]]
    .map(([k, l]) => (k === on ? `<b>${esc(l)}</b>` : reachable(k) ? `<button type="button" class="link" data-oc-step="${k}">${esc(l)}</button>` : esc(l)))
    .join(' <span aria-hidden="true">›</span> ')}</p>`;
  // The panel's head: its back link, title, badge and the step's button, always in the same place (the owner, 7 December): the action has its own column at the right end, so a title or badge that wraps
  // does not move it (a grid, not a spacer between wrapping items).
  const head = (back, title, button = '') => `<div class="ed-title">${back ? `<button class="link ed-back" type="button" data-oc-back="${back[0]}">${esc(back[1])}</button>` : ''}
    <div class="ed-name oc-head"><div class="oc-head-text"><h3>${esc(title)}</h3>${access().badge}</div>${button}</div></div>`;
  const primary = (id, label, off = false) => `<button class="primary" type="button" id="${id}"${off ? ' disabled' : ''}>${esc(label)}</button>`;

  // ---- The list column ----

  function drawList() {
    const ds = model();
    if (!ds) { box.innerHTML = ''; return; }
    const acc = access();
    if (acc.state === 'locked') { box.innerHTML = acc.locked; return; }
    if (s.made) { drawSquadList(ds); return; }
    // A layout the page does not know (dataset.js layoutProblem): one line in place of the clubs, nothing is written.
    const layout = ds.layoutProblem();
    if (layout) { box.innerHTML = `<p class="small" id="oc-layout">${esc(t(layout.key, layout.vars))}</p>`; return; }
    if (keysError) { box.innerHTML = `<p class="small bad">${esc(t('Create club cannot read the game\'s program (cm0102.exe), which names the clubs it must not replace.'))}</p>`; return; }
    if (!keys) { box.innerHTML = `<p class="small">${esc(t('Reading the clubs…'))}</p>`; readKeys().then(() => { if (model() === ds) { drawList(); drawForm(); } }); return; }
    const all = leagueClubs(ds);
    const nations = [...new Set(all.map((c) => c.nation))].map((id) => ({ id, name: ds.nationName(id) })).filter((n) => n.name).sort((a, b) => a.name.localeCompare(b.name));
    if (!nations.length) { box.innerHTML = `<p class="small">${esc(t('This data set has no club in a league.'))}</p>`; return; }
    if (!nations.some((n) => n.id === s.nation)) s.nation = (nations.find((n) => n.name === 'England') ?? nations[0]).id;
    const ofNation = all.filter((c) => c.nation === s.nation);
    const leagues = [...new Map(ofNation.map((c) => [c.division, c.league])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
    if (!leagues.some(([d]) => d === s.division)) s.division = leagues[0][0];
    const clubsHere = ofNation.filter((c) => c.division === s.division);
    box.innerHTML = `<div class="oc-pick"><select id="oc-nation" aria-label="${esc(t('Nation'))}">${nations.map((n) => `<option value="${n.id}"${n.id === s.nation ? ' selected' : ''} data-raw>${esc(n.name)}</option>`).join('')}</select>
      <select id="oc-league" aria-label="${esc(t('League'))}">${leagues.map(([d, l]) => `<option value="${d}"${d === s.division ? ' selected' : ''} data-raw>${esc(l)}</option>`).join('')}</select></div>
      <p class="small">${esc(t('Pick the club whose place your club takes.'))}</p>
      <div class="oc-list">${clubsHere.map((c) => {
        const p = ds.takeOverProblem(c.id, keys), key = p && p.key === '{club} is a club the game itself looks for: it cannot be replaced';
        const line = key ? t('The game itself looks for this club: it cannot be replaced')
          : p ? t(p.key, p.vars) : t('Reputation {reputation} · {n} players', { reputation: c.reputation.toLocaleString(language()), n: ds.club(c.id).squad.length });
        return `<button type="button" class="ed-row${c.id === s.club ? ' on' : ''}" data-oc-club="${c.id}"${p ? ' disabled' : ''}><b data-raw>${esc(c.name)}</b><span>${esc(line)}</span></button>`;
      }).join('')}</div>`;
    $$('oc-nation').onchange = (e) => { s.nation = Number(e.target.value); s.division = null; drawList(); };
    $$('oc-league').onchange = (e) => { s.division = Number(e.target.value); drawList(); };
  }

  function drawSquadList(ds) {
    const byRow = new Map(ds.players().map((p) => [p.row, p]));
    const club = ds.club(s.club);
    // A phone shows this list, not the panel, once the squad is made: its step line is here too (index.html shows it on a
    // phone only), so Details is reached there as on a computer.
    box.innerHTML = `${step('squad').replace('class="small oc-steps"', 'class="small oc-steps oc-steps-list"')}<div class="row oc-tools"><button type="button" id="oc-again-all">${esc(t('Make the whole squad again'))}</button></div>
      <p class="small"><span data-raw>${esc(club.name)}</span> · ${esc(styleName(s.style))} · ${esc(t('{n} players', { n: s.rows.length }))}. ${esc(t('Pick a player to change him, or ↻ to make him again.'))}</p>
      <div class="oc-list">${s.rows.map((r, k) => {
        const p = byRow.get(r);
        if (!p) return '';
        return `<div class="oc-squad-row"><button type="button" class="ed-row" data-row="${r}"><b data-raw>${esc(p.name)}</b>
          <span><span data-raw>${esc(p.pos)}</span> · ${esc(String(ageOf(ds, r)))} · <span data-raw>${esc(p.nation)}</span></span><i>${p.ca}/${p.pa}</i></button>
          <button type="button" class="oc-again" data-oc-again="${k}" title="${esc(t('Make him again'))}" aria-label="${esc(t('Make him again'))}">↻</button></div>`;
      }).join('')}</div>`;
  }

  const ageOf = (ds, row) => {
    const f = ds.read(row), y = ds.season;
    return f.born ? y - f.born.year - (f.born.month >= 7 ? 1 : 0) : '';
  };
  const styleName = (k) => ({ pro: t('Professional'), semi: t('Semi-professional'), amateur: t('Amateur'), youth: t('Youth-driven') })[k];

  // ---- The right-hand panel ----

  function drawForm() {
    const ds = model();
    if (!ds || access().state === 'locked') return;
    form.onchange = null; form.oninput = null;
    if (ds.layoutProblem()) { form.innerHTML = head(null, t('Create your own club')); return; }   // the line is in the list
    if (s.made && s.step === 'squad') { formSquad(ds); return; }
    if (s.step === 'style' && s.club !== null) { formStyle(ds); return; }
    if (s.step === 'details' && s.club !== null) { formDetails(ds); return; }
    formClub(ds);
  }

  function formClub(ds) {
    const c = s.club !== null ? ds.club(s.club) : null;
    form.innerHTML = `${head(['list', t('← Clubs')], t('Create your own club'), c ? primary('oc-next', t('Next: the style')) : '')}${step('club')}
      <section><p>${esc(t('Your club takes the place of a club of the league you choose: its place in the league, its nation and its fixtures. You choose a style, make the club (name, ground, kits), and the page makes a squad of new players for it. Save, then start a new game on this data set.'))}</p>
      ${c ? `<h4 data-raw>${esc(c.name)}</h4><p class="small"><span data-raw>${esc(c.league)}</span> · ${esc(t('Reputation {reputation} · {n} players', { reputation: c.reputation.toLocaleString(language()), n: c.squad.length }))}${c.stadium ? ` · <span data-raw>${esc(c.stadium.name)}</span> (${c.stadium.capacity.toLocaleString(language())})` : ''}</p>
        <p class="small">${esc(s.made ? t('{club} takes the place of {old} in this data set, with {n} new players.', { club: c.name, old: s.replaced, n: s.rows.length })
          : t('Its {n} players become free agents: other clubs can sign them. The game\'s own data stays as it is; only this data set changes.', { n: c.squad.length }))}</p>
        ${mixedDivision(ds, c.id) ? mixedLine(ds, c) : ''}` : `<p class="small">${esc(t('Pick a club in the list.'))}</p>`}
      <p class="small">${esc(t('Some clubs cannot be replaced: the game looks for them by name.'))}</p></section>`;
    if (c) body.classList.add('detail');
  }

  // A division of clubs of many nations: no league fixtures there, and what the squad is fitted to (leagueProfile's
  // basis: the nation's clubs in it, else the nation's clubs anywhere, else the whole division; code review C63). A set
  // is passed over when it has no club with players (C64: a club of that nation may be there with none).
  function mixedLine(ds, c) {
    const vars = { league: c.league, nation: ds.nationName(c.nation) }, basis = leagueProfile(ds, c.id, { exclude: c.id }).basis;
    const fit = basis === 'nation-in-division' ? t('Its squad is made to fit the clubs of {nation} in it.', vars)
      : basis === 'nation' ? t('{league} has no other club of {nation} with players: its squad is made to fit the clubs of {nation} in the game.', vars)
        : t('{nation} has no other club with players in the game: its squad is made to fit the whole of {league}.', vars);
    return `<p class="small bad">${esc(t('{league} gathers clubs of many nations and is not one of the game\'s leagues: a club made here plays in no league fixtures.', vars))} ${esc(fit)}</p>`;
  }

  function formStyle(ds) {
    const prof = leagueProfile(ds, s.club, { exclude: s.club }), P = (q) => prof.percentile('ca', q), league = ds.leagueOf(s.club);
    const line = (k) => {
      const d = clubDefaults(ds, s.club, k), rep = d.reputation.toLocaleString(language());
      if (k === 'youth') return t('Five or six experienced players, the rest 17 to 21: low ability now, high potential (PA). Reputation {reputation}.', { reputation: rep });
      const [a, b] = BANDS[k];
      return {
        pro: t('About the league\'s level: the best 11 near CA {best}, the rest near {rest}. Ages 18 to 34. Reputation {reputation}.', { best: P(a), rest: P(b), reputation: rep }),
        semi: t('Below the league\'s level: the best 11 near CA {best}, the rest near {rest}. Older, less growth. Reputation {reputation}.', { best: P(a), rest: P(b), reputation: rep }),
        amateur: t('Weak and older: the best 11 near CA {best}, the rest near {rest}. Ages 18 to 36. Reputation {reputation}.', { best: P(a), rest: P(b), reputation: rep }),
      }[k];
    };
    form.innerHTML = `${head(['club', t('← Club')], t('Club style'), primary('oc-next', t('Next: the details')))}${step('style')}
      <section><p class="small">${esc(t('Each style is measured against the players of {league} (current ability, CA).', { league }))}</p>
      <div class="oc-styles">${STYLES.map((k) => `<label class="ed-row oc-style${k === s.style ? ' on' : ''}"><input type="radio" name="oc-style" value="${k}"${k === s.style ? ' checked' : ''}>
        <span><b>${esc(styleName(k))}</b><span>${esc(line(k))}</span></span></label>`).join('')}</div></section>
      <section><div class="ed-grid"><label><span>${esc(t('Players in the squad'))}</span><input type="number" inputmode="numeric" min="16" max="30" id="oc-size" value="${s.size}"></label></div>
      <p class="small">${esc(t('16 to 30. Three goalkeepers in 22.'))}</p></section>`;
    form.onchange = (e) => {
      // Another style sets the Details' starting money until the club is made; a made club keeps the Details as typed
      // (the owner, 8 December 2026: Apply the details would otherwise write the style's defaults over them).
      if (e.target.name === 'oc-style') { s.style = e.target.value; if (!s.made) s.details = null; for (const l of form.querySelectorAll('.oc-style')) l.classList.toggle('on', l.querySelector('input').checked); }
      if (e.target.id === 'oc-size') s.size = Math.max(16, Math.min(30, Math.round(Number(e.target.value)) || 22));
    };
    body.classList.add('detail');
  }

  function defaults(ds) {
    const c = ds.club(s.club), d = clubDefaults(ds, s.club, s.style), n = ds.count(2);
    // The old club's kit, each colour kept when colour.dat has it, else none (-2, as the data has for none).
    const kit = Object.fromEntries(Object.entries(c.kit).map(([k, v]) => [k, v >= 0 && v < n ? v : -2]));
    return { name: '', short: '', stadium: '', capacity: c.stadium?.capacity || 5000, kit, reputation: d.reputation, cash: d.cash, status: d.status };
  }

  function formDetails(ds) {
    if (!s.details) s.details = defaults(ds);
    const d = s.details, colours = ds.colours();
    const text = (k, label, max) => `<label><span>${esc(label)}</span><input type="text" maxlength="${max}" data-oc="${k}" value="${esc(d[k])}" autocomplete="off" spellcheck="false"></label>`;
    const num = (k, label, min, max) => `<label class="big"><span>${esc(label)}</span><input type="number" inputmode="numeric" min="${min}" max="${max}" data-oc="${k}" value="${d[k]}"></label>`;
    const kit = (k, label) => `<label class="choice"><span>${esc(label)}</span><select data-oc-kit="${k}"><option value="-2">${esc(t('None'))}</option>${colours.map((c) => `<option value="${c.id}"${c.id === d.kit[k] ? ' selected' : ''} data-raw>${esc(c.name)}</option>`).join('')}</select></label>`;
    const status = [[1, t('Professional')], [2, t('Semi-Professional')], [3, t('Amateur')]];
    form.innerHTML = `${head(['style', t('← Style')], t('Your club'), primary('oc-make', s.made ? t('Apply the details') : t('Make the squad')))}${step('details')}
      <section><h4>${esc(t('Names'))}</h4><div class="ed-grid">${text('name', t('Name'), 50)}${text('short', t('Short name'), 25)}</div></section>
      <section><h4>${esc(t('Ground'))}</h4><div class="ed-grid">${text('stadium', t('Ground'), 50)}${num('capacity', t('Capacity'), 1, 250000)}</div></section>
      <section><h4>${esc(t('Kits'))}</h4><div class="ed-grid kits">${kit('homeText', t('Home text'))}${kit('homeBack', t('Home shirt'))}${kit('awayText', t('Away text'))}${kit('awayBack', t('Away shirt'))}${kit('thirdText', t('Third text'))}${kit('thirdBack', t('Third shirt'))}</div></section>
      <section><h4>${esc(t('Money and standing'))} <span class="small">${esc(t('from the style; change them as you like'))}</span></h4><div class="ed-grid">${num('reputation', t('Reputation'), 1, 10000)}
        <label class="big"><span>${esc(t('Cash'))}</span><input type="text" inputmode="numeric" data-money data-oc="cash" value="${esc(money(d.cash))}" autocomplete="off"></label>
        <label class="choice"><span>${esc(t('Professional status'))}</span><select data-oc="status">${status.map(([v, l]) => `<option value="${v}"${v === d.status ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label></div>
        <p class="small" id="oc-limit"></p></section>`;
    const limit = () => {
      const rep = Math.round(Number(d.reputation));
      $$('oc-limit').textContent = rep >= 1 && rep <= 10000
        ? t('At a reputation of {reputation} the game uses a cash of at most {limit}: above that it sets the money from the reputation. Raise the reputation for more.', { reputation: rep.toLocaleString(language()), limit: money(cashLimit(rep)) })
        : t('a reputation is 1 to 10,000');
    };
    limit();
    form.oninput = (e) => {
      const el = e.target;
      if (el.dataset.ocKit) d.kit[el.dataset.ocKit] = Number(el.value);
      else if (el.dataset.oc === 'cash') d.cash = parseAmount(el.value);
      else if (el.dataset.oc) d[el.dataset.oc] = ['capacity', 'reputation', 'status'].includes(el.dataset.oc) ? Number(el.value) : el.value;
      if (el.dataset.oc === 'reputation') limit();
    };
    form.onchange = form.oninput;
    body.classList.add('detail');
  }

  function formSquad(ds) {
    const c = ds.club(s.club);
    form.innerHTML = `${head(['details', t('← Details')], t('Your squad'))}${step('squad')}
      <section><p>${esc(t('{club} takes the place of {old} in this data set, with {n} new players.', { club: c.name, old: s.replaced, n: s.rows.length }))}</p>
      <p class="small">${esc(t('Pick a player to change him, or ↻ to make him again. Save the data set to keep the club, then Saved games, Databases, Use, and start a new game.'))}</p></section>`;
  }

  // ---- Actions ----

  function pickClub(id) { s.club = id; s.details = null; s.step = 'club'; drawList(); drawForm(); }

  // The squad: made (pure), then the club taken over and the players added; again: the old made players out first.
  function make() {
    const ds = model(), d = s.details;
    const f = { ...d, name: String(d.name).trim(), short: String(d.short).trim() || String(d.name).trim(), stadium: String(d.stadium).trim() };
    try {
      if (!s.made) {
        const squad = makeSquad(ds, s.club, { style: s.style, size: s.size, seed: seedNow(), attrs: ATTRIBUTES });
        s.replaced = ds.clubName(s.club);
        const { released } = ds.takeOver(s.club, f, keys);
        s.rows = squad.map((p) => ds.addMade(p));
        s.squad = squad;
        s.made = true;
        changed(`club:${s.club}`);
        for (const r of s.rows) changed(r);
        log(`page: Create club: ${f.name} in the place of ${s.replaced} (${s.style}, ${s.rows.length} players, ${released.length} released)`);
      } else {
        // The details again: the club's fields only; its squad stays, the made players and whoever joined it since.
        ds.takeOver(s.club, f, keys, { keepSquad: true });
        changed(`club:${s.club}`);
      }
      clubsChanged();
      s.step = 'squad';
      say(() => t('Made. Save the data set to keep the changes.'));
      drawList(); drawForm();
      body.classList.remove('detail');
      top();                                            // the squad from its top, not where the clubs' list was
    } catch (e) {
      say(() => { const why = t(e.key ?? String(e.message), e.vars); return why[0].toUpperCase() + why.slice(1); }, true);
    }
  }

  // The whole squad again: each made row written again in its place (a player made after the squad, with Create player
  // or Add a player, comes after these rows, so they cannot be taken out from the end; code review C62).
  function againAll() {
    const ds = model();
    try {
      const squad = makeSquad(ds, s.club, { style: s.style, size: s.rows.length, seed: seedNow(), attrs: ATTRIBUTES });
      s.rows.forEach((r, k) => ds.write(r, squad[k]));
      s.squad = squad;
      for (const r of s.rows) changed(r);
      say(() => t('A new squad. Save the data set to keep the changes.'));
    } catch (e) { say(() => t(e.key ?? String(e.message), e.vars), true); }
    drawList(); top(); s.step = 'squad'; drawForm();
  }

  function againOne(k, then) {
    const ds = model();
    const others = s.squad.filter((_, n) => n !== k);
    const p = makePlayer(ds, s.club, s.squad[k].slot, { style: s.style, seed: seedNow(), squad: others, attrs: ATTRIBUTES });
    ds.write(s.rows[k], p);
    s.squad[k] = p;
    changed(s.rows[k]);
    drawList();
    if (then) then(s.rows[k]);
  }

  // A made player in the player editor: his back link returns to the squad, with a line and Make him again.
  function openPlayer(row) {
    showPlayer(row);
    const back = form.querySelector('.ed-back');
    if (back) { back.textContent = t('← Squad'); back.onclick = () => { body.classList.remove('detail'); s.step = 'squad'; drawForm(); }; }
    const k = s.rows.indexOf(row), title = form.querySelector('.ed-title');
    if (title && k >= 0) {
      title.insertAdjacentHTML('afterend', `<p class="small oc-made">${esc(t('A made player of your club.'))}
        <button type="button" class="link" data-oc-again-open="${k}">${esc(t('Make him again'))}</button></p>`);
    }
  }

  box.addEventListener('click', (e) => {
    const to = e.target.closest('[data-oc-step]');
    if (to) { s.step = to.dataset.ocStep; drawForm(); if (s.step !== 'squad') body.classList.add('detail'); return; }
    const c = e.target.closest('[data-oc-club]');
    if (c && !c.disabled) { pickClub(Number(c.dataset.ocClub)); return; }
    if (e.target.closest('#oc-again-all')) { againAll(); return; }
    const a = e.target.closest('[data-oc-again]');
    if (a) { againOne(Number(a.dataset.ocAgain)); return; }
    const r = e.target.closest('[data-row]');
    if (r) { openPlayer(Number(r.dataset.row)); return; }
    if (e.target.closest('[data-early-signin]')) invite();
    else if (e.target.closest('.early-join')) joining();
  });
  form.addEventListener('click', (e) => {
    if (!model() || access().state === 'locked') return;
    const to = e.target.closest('[data-oc-step]');
    if (to) { s.step = to.dataset.ocStep; drawForm(); if (s.step === 'squad') body.classList.remove('detail'); return; }
    const back = e.target.closest('[data-oc-back]');
    if (back) {
      if (back.dataset.ocBack === 'list') { body.classList.remove('detail'); return; }      // a phone: the clubs' list again
      s.step = back.dataset.ocBack; drawForm(); return;
    }
    if (e.target.closest('#oc-next')) { s.step = s.step === 'club' ? 'style' : 'details'; drawForm(); return; }
    if (e.target.closest('#oc-make')) { make(); return; }
    const one = e.target.closest('[data-oc-again-open]');
    if (one) againOne(Number(one.dataset.ocAgainOpen), (row) => openPlayer(row));
  });

  // The list column at its top (a computer scrolls the panel, a phone the column).
  function top() { box.scrollTop = 0; box.firstElementChild?.scrollIntoView({ block: 'nearest' }); }

  function $$(id) { return box.querySelector(`#${id}`) ?? form.querySelector(`#${id}`); }

  return {
    // The tab shown: its list and panel.
    draw() { drawList(); if (s.made && s.step !== 'details') s.step = 'squad'; drawForm(); },
    drawList,
    // A data set opened (or saved and read again): a new start.
    reset() { s = fresh(); clubCache = null; },
    isMade: () => s.made,
  };
}


// Squad Hub's Create player tab (the spec's point 10; features.js 'own-club', the same key as Create club): a player
// made by hand in a data set, the player editor's own new-player form (names, birth, nation, positions, CA and PA up to
// 200, attributes, any club or none), written by DataSet.addMade as the made squad is (no name count moves). The list
// column says what it is
// and lists the players made here since the data set was opened; each opens in the player editor.
// showNew(): the new-player form; showPlayer(row): a player's form. model(): the open DataSet or null.
export function mountOwnPlayer({ box, form, body, model, access, showNew, showPlayer, invite = () => {}, joining = () => {} }) {
  let made = [];
  function drawList() {
    const ds = model();
    if (!ds) { box.innerHTML = ''; return; }
    const acc = access();
    if (acc.state === 'locked') { box.innerHTML = acc.locked; form.innerHTML = ''; return; }
    // A layout the page does not know (dataset.js layoutProblem): one line in place of the list and of the form.
    const layout = ds.layoutProblem();
    if (layout) { box.innerHTML = `<p class="small" id="op-layout">${esc(t(layout.key, layout.vars))}</p>`; return; }
    const byRow = new Map(ds.players().map((p) => [p.row, p]));
    box.innerHTML = `<div class="row oc-tools"><button type="button" id="op-new">${esc(t('A new player'))}</button></div>
      <p class="small">${esc(t('A player made by hand: you as a 16-year-old wonderkid, for example. He joins the club you choose: your made club or any club of the data set.'))}</p>
      ${made.length ? `<h4 class="small">${esc(t('Made here'))}</h4><div class="oc-list">${made.map((r) => byRow.get(r)).filter(Boolean).map((p) => `<button type="button" class="ed-row" data-row="${p.row}"><b data-raw>${esc(p.name)}</b>
        <span><span data-raw>${esc(p.pos)}</span> · <span data-raw>${esc(p.club || t('No club'))}</span></span><i>${p.ca}/${p.pa}</i></button>`).join('')}</div>` : ''}`;
  }
  // The new-player form as Create player: its title, the badge, its button and a line.
  function drawForm() {
    if (!model() || access().state === 'locked') return;
    if (model().layoutProblem()) { form.innerHTML = ''; return; }
    showNew();
    const h = form.querySelector('.ed-name h3');
    if (h) { h.textContent = t('Create player'); h.insertAdjacentHTML('afterend', access().badge); }
    const apply = form.querySelector('#editor-apply');
    if (apply) apply.textContent = t('Create the player');
    const name = form.querySelector('.ed-name');
    if (name) name.insertAdjacentHTML('afterend', `<p class="small">${esc(t('Current ability (CA) and potential (PA) up to 200. Club: your made club or any club; empty for a free agent.'))}</p>`);
    backToList();
  }
  // A phone: the back link of the form goes to this tab's list.
  function backToList() {
    const back = form.querySelector('.ed-back');
    if (back) { back.textContent = t('← Create player'); back.onclick = () => body.classList.remove('detail'); }
  }
  box.addEventListener('click', (e) => {
    if (e.target.closest('#op-new')) { drawForm(); return; }
    const r = e.target.closest('[data-row]');
    if (r) { showPlayer(Number(r.dataset.row)); backToList(); return; }
    if (e.target.closest('[data-early-signin]')) invite();
    else if (e.target.closest('.early-join')) joining();
  });
  return {
    draw() { drawList(); drawForm(); },
    drawList,
    // A player was made with the form: listed here, his form open.
    added(row) { if (!made.includes(row)) made.push(row); drawList(); backToList(); },
    reset() { made = []; },
  };
}
