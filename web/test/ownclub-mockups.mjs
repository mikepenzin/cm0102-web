// Mockups of Create your own club for the owner's approval (docs/features/ideas/create-your-own-club/mockups): the page
// with the stand-in engine, a data set open in Squad Hub, and each step's proposed content put into the tab's place
// (the page's own classes, so its own look). Not a check. Content: a JSON of the game's own data (mock.json: clubs of
// the English Third Division, a Professional squad made by clubgen.js for Exeter City).
// NODE_PATH=$(npm root -g) node web/test/ownclub-mockups.mjs <mock.json> <out folder>
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';
import { fakeDataSet } from './fakes.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const HERE = dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(readFileSync(resolve(process.argv[2]), 'utf8'));
const OUT = resolve(process.argv[3]);
mkdirSync(OUT, { recursive: true });

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-mock-'));
const game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const exe = Buffer.from('MZ the game');
writeFileSync(join(game, 'cm0102.exe'), exe);
const sha = (b) => createHash('sha256').update(b).digest('hex');
let manifest = `${sha(exe)}\t${exe.length}\tcm0102.exe\n`;
for (const [name, bytes] of Object.entries(fakeDataSet())) { writeFileSync(join(game, 'Data', name), bytes); manifest += `${sha(bytes)}\t${bytes.length}\tData/${name}\n`; }
writeFileSync(join(tmp, 'manifest.tsv'), manifest);
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir: new URL('../app/dist-check', import.meta.url).pathname });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => Number(n).toLocaleString('en-GB');
const badge = '<span class="early-badge">Early access</span>';
const steps = (on) => `<p class="small" style="margin:6px 0 10px">${['1 Club', '2 Details', '3 Style', '4 Squad'].map((s, k) => k + 1 === on ? `<b style="color:var(--text)">${s}</b>` : s).join(' &nbsp;›&nbsp; ')}</p>`;
const sel = (label, opts, on) => `<label class="choice"><span>${label}</span><select>${opts.map((o) => `<option${o === on ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
const txt = (label, v, cls = '') => `<label${cls ? ` class="${cls}"` : ''}><span>${label}</span><input type="text" value="${esc(v)}"></label>`;
const num = (label, v, cls = 'big') => `<label class="${cls}"><span>${label}</span><input type="number" value="${v}"></label>`;
const colours = M.colours.map((c) => c.name);
const kitSel = (label, on) => sel(label, colours, on);
const leagueName = M.club.league;

// The list pane of each step and the detail pane.
const pickList = `<div class="ed-filters" style="display:flex;gap:6px;max-width:100%"><select aria-label="Nation" style="flex:1;min-width:0"><option>England</option></select>
  <select aria-label="League" style="flex:2;min-width:0">${M.leagues.map((l) => `<option${l === leagueName ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
  <p class="small">Pick the club whose place your club takes.</p>
  <div style="display:grid;gap:4px;grid-template-columns:minmax(0,1fr)">${M.clubs.map((c) => `<button type="button" class="ed-row${c.name === 'Exeter City' ? ' on' : ''}"${c.key ? ' disabled style="opacity:.55"' : ''}><b>${esc(c.name)}</b>
    <span>${c.key ? 'The game itself looks for this club: it cannot be replaced' : `Reputation ${fmt(c.rep)} · ${c.n} players`}</span></button>`).join('')}</div>`;
const pickForm = `<div class="ed-title"><div class="ed-name"><h3>Create your own club</h3>${badge}</div></div>${steps(1)}
  <section><p>Your club takes the place of a club of the league you choose: its place in the league, its nation and its fixtures. You make the club (name, colours, ground), choose a style, and the page makes a squad of new players for it. Save, then start a new game on this data set.</p>
  <h4>Exeter City</h4><p class="small">English Third Division · reputation 3,000 · 26 players · St.James Park (9,036)</p>
  <p class="small">Its 26 players become free agents: other clubs can sign them. The game's own data stays as it is; only this data set changes.</p>
  <p class="small">Some clubs cannot be replaced: the game looks for them by name (Swansea City and Wrexham in this league).</p>
  <div class="row"><span class="spacer"></span><button class="primary">Replace Exeter City</button></div></section>`;
const detailsForm = `<div class="ed-title"><button class="link ed-back" type="button">← Club</button><div class="ed-name"><h3>Your club</h3>${badge}</div></div>${steps(2)}
  <section><h4>Names</h4><div class="ed-grid">${txt('Name', 'Harbour Rovers')}${txt('Short name', 'Harbour Rovers')}</div></section>
  <section><h4>Ground</h4><div class="ed-grid">${txt('Ground', 'The Quay')}${num('Capacity', 9000)}</div></section>
  <section><h4>Kits</h4><div class="ed-grid kits">${kitSel('Home text', 'White')}${kitSel('Home shirt', colours[5] ?? 'Navy')}${kitSel('Away text', colours[5] ?? 'Navy')}${kitSel('Away shirt', 'White')}${kitSel('Third text', 'White')}${kitSel('Third shirt', 'Black')}</div></section>
  <section><h4>Money and standing <span class="small">(from the style; change them as you like)</span></h4><div class="ed-grid">${num('Reputation', 3000)}<label class="big"><span>Cash</span><input type="text" data-money value="${fmt(M.styles.pro.cash)}"></label>
    ${sel('Professional status', ['Professional', 'Semi-Professional', 'Amateur'], 'Professional')}</div>
    <p class="small">At a reputation of 3,000 the game uses a cash of at most ${fmt(M.limit)}: above that it sets the money from the reputation. Raise the reputation for more.</p></section>
  <div class="row"><span class="spacer"></span><button class="primary">Next: the style</button></div>`;
const style = (k, name, line, on) => `<label class="ed-row${on ? ' on' : ''}" style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="radio" name="style"${on ? ' checked' : ''} style="margin-top:4px">
  <div><b>${name}</b><span style="display:block">${line}</span></div></label>`;
const B = M.bands;
const styleForm = `<div class="ed-title"><button class="link ed-back" type="button">← Details</button><div class="ed-name"><h3>Club style</h3>${badge}</div></div>${steps(3)}
  <section><p class="small">Each style is measured against ${esc(leagueName)}'s own players (current ability, CA).</p>
  <div style="display:grid;gap:8px;max-width:620px">
  ${style('pro', 'Professional', `About the league's level: the best 11 near CA ${B.p75}, the rest near ${B.p40}. Ages 18 to 34. Reputation 3,000, cash ${fmt(M.styles.pro.cash)}.`, true)}
  ${style('semi', 'Semi-professional', `Below the league's level: the best 11 near CA ${B.p50}, the rest near ${B.p20}. Older, less growth. Reputation 2,400.`)}
  ${style('amateur', 'Amateur', `Weak and older: the best 11 near CA ${B.p25}, the rest near ${B.p10}. Ages 18 to 36. Reputation 1,950.`)}
  ${style('youth', 'Youth-driven', `Five or six experienced players, the rest 17 to 21: low ability now, high potential (PA). Reputation 2,700.`)}
  </div></section>
  <section><div class="ed-grid">${num('Players in the squad', 22, '')}</div><p class="small">16 to 30. Three goalkeepers in 22.</p></section>
  <div class="row"><span class="spacer"></span><button class="primary">Make the squad</button></div>`;
const squadList = `<div class="row" style="gap:6px;flex-wrap:wrap"><button>Make the whole squad again</button><span class="spacer"></span></div>
  <p class="small">Harbour Rovers · Professional · 22 players. Pick a player to change him, or ↻ to make him again.</p>
  <div>${M.squad.map((p, k) => `<div style="display:flex;gap:4px;align-items:stretch;margin-bottom:4px"><button type="button" class="ed-row${k === 3 ? ' on' : ''}" style="flex:1;min-width:0"><b>${esc(p.name)}</b>
    <span>${esc(p.pos)} · ${p.age} · ${esc(p.nation)}</span><i>${p.ca} / ${p.pa}</i></button><button type="button" title="Make him again" aria-label="Make him again" style="width:44px;padding:0;display:grid;place-items:center;font-size:18px">↻</button></div>`).join('')}</div>`;
const made = M.squad[3];
const createPlayerList = `<p class="small">A player made by hand: you as a 16-year-old wonderkid, for example. He joins the club you choose: your made club or any club of the data set.</p>
  <h4 class="small" style="margin:10px 0 4px">Made in this data set</h4><div style="display:grid">${['Sam Taylor'].map((n) => `<button type="button" class="ed-row on"><b>${n}</b><span>F C · 16 · England · Harbour Rovers</span><i>60 / 200</i></button>`).join('')}</div>`;

async function setUp(p, viewport) {
  await p.goto(BASE);
  await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await p.click('#editor-open');
  await p.waitForSelector('#editor[open] #editor-new');
  await p.fill('#editor-new-name', 'My club');
  await p.click('#editor-new');
  await p.waitForSelector('#editor .ed-row', { timeout: 30000 });
}

// The tab bar: the Players tab and the two new tabs (the badge on Create club, which is early access).
async function tabs(p, on) {
  await p.evaluate(([on, badge]) => {
    const bar = document.getElementById('editor-tabs');
    bar.hidden = false;
    bar.innerHTML = [['players', 'Players'], ['club', 'Create club'], ['player', 'Create player']]
      .map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === on}">${l}</button>`).join('');
    for (const id of ['editor-results', 'editor-scout', 'editor-managers', 'editor-clubs']) document.getElementById(id).hidden = true;
    document.querySelector('.ed-search').hidden = true;
    document.querySelector('.ed-filters').hidden = true;
    let box = document.getElementById('mock-list');
    if (!box) { box = document.createElement('div'); box.id = 'mock-list'; box.style.overflow = 'auto'; box.style.minHeight = '0'; box.style.minWidth = '0'; box.style.maxWidth = '100%'; document.querySelector('.ed-list').style.minWidth = '0'; document.querySelector('.ed-list').append(box); }
    document.getElementById('editor-note').textContent = '';
  }, [on, badge]);
}
const fill = (p, list, form, detail) => p.evaluate(([list, form, detail]) => {
  if (list !== null) document.getElementById('mock-list').innerHTML = list;
  if (form !== null) document.getElementById('editor-form').innerHTML = form;
  document.querySelector('.ed-body').classList.toggle('detail', detail);
}, [list, form, detail]);

// The player editor as it is, on a made player: the page's own form, its fields set to his values, with the note.
async function playerForm(p, title, values, note, { add = false, from = '' } = {}) {
  await p.evaluate(() => { document.querySelector('.ed-body').classList.remove('detail'); document.querySelector('.ed-search').hidden = false; document.getElementById('editor-results').hidden = false; });
  await p.click(add ? '#editor-add' : '#editor-results .ed-row');
  await p.waitForSelector('#editor-form [data-cf="first"]');
  await p.evaluate(([title, values, note, badge, from, add]) => {
    const nat = document.querySelector('#editor-form [data-cf="nation"]');
    if (nat) { const o = document.createElement('option'); o.textContent = 'England'; o.value = '99'; nat.prepend(o); nat.value = '99'; }
    for (const [k, v] of Object.entries(values)) { const i = document.querySelector(`#editor-form [data-cf="${k}"]`); if (i) { i.value = v; if (i.dataset.band !== undefined) i.dataset.band = v >= 15 ? 'high' : v >= 10 ? 'mid' : 'low'; } }
    const h = document.querySelector('#editor-form .ed-title h3'); if (h) { h.textContent = title; h.insertAdjacentHTML('afterend', badge); }
    const sub = document.getElementById('editor-player-from'); if (sub && from) sub.textContent = from;
    const apply = document.getElementById('editor-apply'); if (apply) apply.textContent = 'Create the player';
    for (const x of document.querySelectorAll('#editor-form .ed-title + p.small')) if (add) x.remove();
    const n = document.createElement('p'); n.className = 'small'; n.innerHTML = note;
    document.querySelector('#editor-form .ed-title').after(n);
    document.querySelector('.ed-search').hidden = true; document.getElementById('editor-results').hidden = true;
  }, [title, values, note, badge, from, add]);
}

const browser = await chromium.launch();
try {
  for (const [label, viewport, touch] of [['desktop', { width: 1280, height: 820 }, false], ['phone', { width: 400, height: 820 }, true]]) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 });
    const p = await ctx.newPage();
    p.on('dialog', (d) => d.accept());
    await setUp(p, viewport);
    const shot = (name) => p.screenshot({ path: join(OUT, `${name}-${label}.png`) });
    const madeNote = 'A made player: in a data set his current ability (CA) sets his level, and the attributes set his shape. <a href="#">Make him again</a>';

    await tabs(p, 'club');
    await fill(p, pickList, pickForm, false); await shot('1-pick-club');
    if (touch) { await fill(p, null, null, true); await shot('1b-pick-club'); }
    await fill(p, null, detailsForm, true); await shot('2-club-details');
    await fill(p, null, styleForm, true); await shot('3-style');
    await fill(p, squadList, null, false);
    const iso = (d) => `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
    await playerForm(p, made.name, { first: made.name.split(' ')[0], second: made.name.split(' ').slice(1).join(' '), ca: made.ca, pa: made.pa, club: 'Harbour Rovers (England)',
      born: iso(made.born), contractEnd: iso(made.contractEnd), ...Object.fromEntries(made.positions.map((v, i) => [`pos${i}`, v])), ...made.attrs }, madeNote, { from: 'Harbour Rovers · England' });
    await tabs(p, 'club');
    await fill(p, squadList, null, touch);
    if (touch) { await fill(p, null, null, false); await shot('4-squad'); await fill(p, null, null, true); await shot('4b-squad-player'); }
    else await shot('4-squad');
    // Create player: the same form, empty but for the hand-made values; the club any club.
    await tabs(p, 'players');
    await playerForm(p, 'Create player', { first: 'Sam', second: 'Taylor', common: '', born: '1985-03-14', ca: 60, pa: 200, club: 'Harbour Rovers (England)', contractEnd: '2004-06-30',
      pos6: 20, pos10: 20, pos0: 1 },
      'A new player in this data set: you as a 16-year-old wonderkid, for example. Current ability (CA) and potential (PA) up to 200. Club: your made club or any club; empty for a free agent.', { add: true });
    await tabs(p, 'player');
    await fill(p, createPlayerList, null, touch);
    await shot('5-create-player');
    if (touch) { await fill(p, null, null, false); await shot('5b-create-player-list'); }
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log('mockups in', OUT);
