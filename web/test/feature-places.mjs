// Where each feature of features.js shows on the page, and how a player comes there: for the checks that nothing of a feature that is
// not released shows (release-check.mjs, each by itself with a played answer of /api/me; mainsite-check.mjs, the real server).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { DATA_SET_FILES } from '../dataset.js';
import { careerSave } from './career-fake.mjs';
import { fakeDataSet, fakeSaveGame } from './fakes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const KEYS = FEATURES.map((f) => f.key);

// ---- Where each key shows: the surface to open and what is there. ----
// The options of the game come from settings.js: every row of GROUPS with a feature key.
export const OPTIONS = {};
{
  const src = readFileSync(join(HERE, '..', 'settings.js'), 'utf8'), groups = src.slice(src.indexOf('const GROUPS'), src.indexOf('export function mountSettings'));
  for (const row of groups.split(/\n(?=    \[')/).slice(1)) {
    const id = /^\s*\['(\w+)'/.exec(row)[1];
    for (const m of row.matchAll(/'([a-z0-9-]+)'/g)) if (KEYS.includes(m[1])) OPTIONS[m[1]] = id;
  }
}
export const PLACES = {
  'add-leagues': ['home', '#editor-leagues-part'], nationality: ['players', '#editor-nation'], 'league-club': ['players', '#editor-league'], 'season-review': ['players', '#editor-review'],
  'attribute-colours': ['player', '#ed-colours'], 'player-details': ['player', '#editor-form [data-form-tab="details"]'],
  shortlist: ['scout', '#scout-results .sl-star'], 'scout-request': ['scout', '#scout-results .sr-eye'], 'value-for-money': ['scout', '#scout-filters [data-k="order"]'],
  'scout-export': ['scout', '#scout-export'], 'manager-attributes': ['players', '#editor-tab-managers'], 'club-finances': ['players', '#editor-tab-clubs'],
  'squad-progress': ['players', '#editor-tab-progress'], 'squad-planner': ['planner', '#planner-view-squad'], 'injuries-bans': ['planner', '#planner-view-unavailable'],
  'own-club': ['set', '#editor-tab-ownclub, #editor-tab-ownplayer'],
  'career-diary': ['saves', '#tab-careers'], 'career-timeline': ['review', '#review .stop'], 'user-files': ['saves', '#tab-training'], 'plain-pc-download': ['menu', '#saves-list [data-pc]'],
  'game-colours': ['options', '#help-colours'], 'game-options': ['options', '#settings-game [data-option="display"]'], 'rules-this-game': ['options', '#rules-this-game'],
  backgrounds: ['options', '#settings-tab-backgrounds'], preview: ['account', '#account-preview .preview-offer'],
  'my-reports': ['help', '#help-myreports'], 'install-app': ['help', '#help-install'], 'year-story': ['help', '#help-yearcard-row'], 'poll-online-worlds': ['help', '#help-poll-row'],
  'online-open-games': ['host', '#online-tab-games'], 'online-my-games': ['host', '#online-tab-mine'], 'online-plain-pc': ['host', '#online-plain'],
  'online-pc-address': ['host', '#online-pc-line'], 'online-reload-pause': ['host', '#online-reload-line'], 'online-play': ['host', '#online-host-steps'],
  'pinch-zoom': ['phone-options', '#pinch-option'], 'browser-tip': ['phone', '#browser-tip'], 'online-phone-host': ['phone-online', '#settings-online-body .online-experimental'],
  'year-invite': ['start', '#overlay .year-invite'], 'stop-save': ['stopped', '#stop-save'],
};
// The row of the option; of the pause on injury the first two levels are everyone's, so its two new ones; of Restricted tactics the
// third choice has a key of its own. The last: the engine's lock while the key alone waits (settings.js applyLocks).
const THIRD = ['pause-injury-levels', 'tactics-positions-only'];
for (const [key, id] of Object.entries(OPTIONS)) PLACES[key] = ['patches', `#settings-patches [data-option="${id}"]${THIRD.includes(key) ? ' option:nth-child(3)' : ''}`, id, key === 'tactics-positions-only' ? 2 : 1];
PLACES['match-view'].length = 2;                         // the page's own option (gameoptions.js PAGE_OPTIONS): no lock of the engine, so not among the engine's OPTIONS either
delete OPTIONS['match-view'];
// Its own lock is the page's (loader.js gameHas): with 2D match kept as "on" and a match on the screen, whether the engine is asked for the match's notes (matchview.js
// record). The checks' engine has no match, so this puts the match screen's two addresses into a memory of its own, and takes it away again.
export const asksForNotes = (p) => p.evaluate(async () => {
  const M = window.Module, asked = [], KEY = 'cm0102-game-options', me = await fetch('/api/me').then((r) => r.json()).catch(() => null), who = me?.user?.email;
  const keys = [KEY, ...(who ? [`${KEY}-pending:${String(who).toLowerCase()}`] : [])], had = keys.map((k) => localStorage.getItem(k));
  const own = ['_rt_web_in_game', '_rt_web_match_record'].map((k) => [k, M[k]]), memory = window.wasmMemory, v = new DataView(new ArrayBuffer(0x1000000));
  v.setUint32(0xb74c32, 0xf00000, true); v.setUint32(0xf00000, 0x718e90, true);
  for (const k of keys) localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), match_view: 'on' }));
  window.wasmMemory = { buffer: v.buffer }; M._rt_web_in_game = () => 1; M._rt_web_match_record = (on) => { asked.push(on); return 0; };
  await new Promise((r) => setTimeout(r, 1000));          // matchview.js looks each 300 ms
  const shown = !document.getElementById('matchview').hidden;
  for (const [k, f] of own) if (f) M[k] = f; else delete M[k];
  window.wasmMemory = memory; keys.forEach((k, i) => { if (had[i] === null) localStorage.removeItem(k); else localStorage.setItem(k, had[i]); });
  return asked.includes(1) || shown;
});

// ---- The player's files, and the start. ----
export const FILES = {
  'Scouting 2001-07-29.sav': await fakeSaveGame(['Aurelio', 'Benedikt', 'Cassiano', 'Dorotheus'].map((first, i) =>
    ({ first, second: 'Scoutson', ca: 120 + i, pa: 190 - i, gk: 1, born: [1981, 1, 1], club: 0, fill: 6 + i })), { contracts: true, prefs: true, managers: [{ first: 'Klaus', second: 'Kastelmann' }],
    finance: { balance: 59516431, wageBill: 889495, topWage: 65497 } }),
  'Career 2002-05-30.sav': await careerSave(),
};
export const giveFiles = (p) => p.evaluate(({ saves, set }) => {
  const { FS } = window.Module;
  window.__options.pause_minor_injury = 'every_knock';
  for (const [n, b] of saves) FS.writeFile(`/user/${n}`, new Uint8Array(b));
  for (const d of ['/user/Databases', '/user/Databases/10']) try { FS.mkdir(d); } catch { /* it is there */ }
  for (const [n, b] of set) FS.writeFile(`/user/Databases/10/${n}`, new Uint8Array(b));
}, { saves: Object.entries(FILES).map(([n, b]) => [n, [...b]]), set: Object.entries(fakeDataSet()).filter(([f]) => DATA_SET_FILES.includes(f)).map(([f, b]) => [f, [...b]]) });

export async function toGame(p) {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || document.getElementById('yi-start')?.offsetParent || window.__fake);
  for (const b of ['#yi-start', '#go']) if (await p.locator(b).isVisible().catch(() => false)) await p.click(b);
  await p.waitForFunction(() => window.__fake && window.Module?.FS);
}

// ---- The surfaces: how a player comes to each, from a page with no window open. ----
export const shut = (p) => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
export const hub = async (p, home, tab) => {
  await p.click('#editor-open');
  await p.waitForSelector('#editor[open]');
  if (await p.locator('#editor-home-button').isVisible()) await p.click('#editor-home-button');
  await p.click(home);
  await p.waitForSelector('#editor-results .ed-row');
  if (tab && await p.locator(tab).isVisible()) await p.click(tab);
};
export const SAVE = '#editor-home [data-open-save="Scouting 2001-07-29.sav"]';
export const SURFACES = {
  home: async (p) => { await p.click('#editor-open'); await p.waitForSelector('#editor[open]'); if (await p.locator('#editor-home-button').isVisible()) await p.click('#editor-home-button'); await p.waitForSelector('#editor-new'); },
  players: (p) => hub(p, SAVE),
  player: async (p) => { await hub(p, SAVE); await p.locator('#editor-results .ed-row').first().click(); await p.waitForSelector('#editor-form [data-cf="ca"], #editor-form [data-form-tab]');
    if (await p.locator('#editor-form [data-form-tab="attributes"]').count()) await p.click('#editor-form [data-form-tab="attributes"]'); },
  scout: async (p) => { await hub(p, SAVE, '#editor-tab-scout'); await p.waitForSelector('#scout-results .ed-row'); },
  planner: async (p) => { await hub(p, SAVE, '#editor-tab-planner'); await p.waitForTimeout(500); },
  set: (p) => hub(p, '#editor-home [data-open-set="10"]'),
  saves: (p) => p.click('#saves-open'),
  review: async (p) => { await p.click('#saves-open'); await p.locator('#saves-list tr:has-text("Career 2002-05-30.sav") button[data-review]').click(); await p.waitForSelector('#review rv-seasons li'); },
  // The list is drawn again for up to a second after the window opens, and each time closes the menu: opened until it has stayed open.
  menu: async (p) => { await p.click('#saves-open'); let open = 0;
    const stays = await wait(async () => { if (await seen(p, '#saves-list .more .menu')) return Date.now() - open > 700; await p.locator('#saves-list button[data-more]').first().click(); open = Date.now(); return false; }, 15000);
    if (!stays) throw new Error('the menu of a save does not stay open'); },
  options: async (p) => { await p.click('#settings-open'); await p.waitForTimeout(200); },
  patches: async (p) => { await p.click('#settings-open'); if (await p.locator('#settings-tab-patches').isVisible()) await p.click('#settings-tab-patches'); },
  account: (p) => p.click('#account-open'),
  help: (p) => p.click('#help-open'),
  host: async (p) => { await p.click('#online-open'); if (await p.locator('#online-tab-play').isVisible()) await p.click('#online-tab-play'); if (await p.locator('#online-plain').isVisible() && !await p.isChecked('#online-plain')) await p.check('#online-plain'); },
};
SURFACES.phone = async () => {}; SURFACES['phone-options'] = SURFACES.options; SURFACES['phone-online'] = SURFACES.host;
export const seen = (p, sel) => p.locator(sel).evaluateAll((list) => list.some((e) => { const r = e.getClientRects(); return (r.length > 0 && getComputedStyle(e).visibility !== 'hidden') || (e.matches('option') && !e.hidden); }));
export const wait = async (f, ms = 4000) => { for (const end = Date.now() + ms; ;) { if (await f()) return true; if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 40)); } };
// What a feature that is not released may not leave behind: a badge, a locked line, or a heading, tab, button or row of its name.
export const traces = (p, title) => p.evaluate((name) => {
  const shows = (e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden', said = (e) => e.textContent.replace(/\s+/g, ' ').trim();
  return [...[...document.querySelectorAll('.early-badge, .early-locked')].filter(shows).map((e) => `${e.className}: ${said(e).slice(0, 80)}`),
    ...(name ? [...document.querySelectorAll('h2,h3,h4,button,label,summary,span,b')].filter((e) => said(e) === name && shows(e)).map((e) => `${e.localName}#${e.id}: ${name}`) : [])];
}, title);
export const lockOf = (p, id) => p.evaluate((n) => window.__optionLocks.filter(([k]) => k === n).at(-1)?.[1], id);
