// Progress between saves on the page, in a real browser with the stand-in engine (early access 'squad-progress'): the tab
// Progress of Squad Hub, its badge, the pair it opens with, the players who gained and lost, one opened by the keyboard and by
// a tap, another club, who joined and left; two games told apart; a career with one save; who sees the locked line; no save is
// written; nothing sticks out on a phone in four languages, and no English in another one. The saves are made here, in the game's own layout.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/progress-check.mjs
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { writeDate } from '../savedit.js';
import { appIn } from '../server.mjs';
import { SquadReader } from '../squadread.js';
import { startDemoSite } from './demo-site.mjs';
import { fakeSaveGame } from './fakes.mjs';
import { pagePlurals, pageStrings } from './i18n-strings.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const LATER = new Date(Date.now() + 9 * 86400000).toISOString().slice(0, 10);
const user = { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } };
const me = (u, legend, day) => ({ auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, user: u, early: { legend, features: day ? { 'squad-progress': day } : {} } });
const free = { ...user, level: 'free', cloud: false };
const ME = { legend: me(user, true, LATER), free: me(free, false, LATER), out: me(null, false, LATER), open: me(free, false, null) };

// ---- The saves: a season apart, another game, and a club of thirty players ----
const P = (first, second, fill, more = {}) => ({ first, second, ca: 100, pa: 150, gk: 1, born: [1980, 3, 4], club: 0, fill, ...more });
const boss = [{ first: 'Test', second: 'Boss', club: 0, shortlist: [3], removed: [] }];
const CREW = Array.from({ length: 30 }, (_, i) => P(`Crew${i}`, `Member${i}`, 10, { pa: 100 + i }));
async function saveOf(players, year, day) {
  const how = { managers: boss, contracts: true };
  const general = Buffer.from(await (await SquadReader.open(new Blob([await fakeSaveGame(players, how)]))).whole('general.dat'));
  writeDate(general, 0xf85, { year, month: 7, day });
  return [...await fakeSaveGame(players, { ...how, replace: { 'general.dat': general } })];
}
const squad = (a, b, c, d, more = {}) => [P('Up', 'Lad', a, more), P('Old', 'Man', b, more), P('In', 'Coming', 9, { club: c, ...more }), P('Gone', 'Now', 9, { club: d, ...more }), ...CREW.map((p) => ({ ...p, ...(more.pa ? { pa: p.pa + 40 } : {}) }))];
const THEN = 'Career 2001.sav', NOW = 'Career 2002.sav', OTHER = 'Another game.sav', ALONE = 'Alone.sav';
const files = { [THEN]: await saveOf(squad(10, 12, 1, 0), 2001, 14), [NOW]: await saveOf(squad(13, 11, 0, 1), 2002, 10), [OTHER]: await saveOf(squad(9, 9, 0, 0, { pa: 171 }), 2003, 9) };

const site = await startDemoSite({ appDir, features: FEATURES.filter((f) => f.key === 'squad-progress') }), browser = await chromium.launch();
// Several pages run at once: no snow over the picture, and a phone's layout without its three times as many pixels.
const LAPTOP = { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' }, PHONE = { ...devices['iPhone 15'], deviceScaleFactor: 1, reducedMotion: 'reduce' };
const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/[ \u00a0\n]+/g, ' ').trim();
const says = async (p, at, re) => { let x = ''; for (let i = 0; i < 100; i++) { x = await text(p, at); if (re.test(x)) break; await p.waitForTimeout(100); } return x; };
const names = async (p) => p.locator('pg-row .who b').allInnerTexts();
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 10000 }).then(() => true, () => false);
const sum = (p) => p.evaluate(() => { const { FS } = window.Module; return FS.readdir('/user').filter((n) => n.endsWith('.sav')).map((n) => { const s = FS.stat(`/user/${n}`), b = FS.readFile(`/user/${n}`); let h = 0; for (const x of b) h = (h * 31 + x) | 0; return `${n} ${s.size} ${s.mtime.getTime()} ${h}`; }).join('\n'); });

// The page, the saves in the user folder, and Squad Hub open on one of them.
async function openHub(ctx, { who = 'legend', saves = [THEN, NOW, OTHER], on = NOW, stored = false, options = {}, lang = 'en', table = null } = {}) {
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME[who]) }));
  await ctx.route('**/api/careers**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{"off":true}' }));
  await ctx.route('**/api/saves**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [], used: 0 }) }));
  // stored: the saves count as written to the browser's disk (vault.js), which the stand-in engine has not: a phone reads no other.
  if (stored) await ctx.route((u) => u.pathname === '/saves.js', async (r) => {
    const res = await r.fetch(), was = await res.text(), now = was.replace(/(export async function storedBlob\(FS, path\) \{)/, '$1 return new Blob([FS.readFile(path)]);');
    if (now === was) throw new Error('storedBlob is not in saves.js as this check knows it');
    await r.fulfill({ response: res, body: now });
  });
  if (table) await ctx.route(`**/i18n-${lang}.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(table)};` }));
  await ctx.addInitScript((l) => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1'], ['cm0102-lang', l]]) localStorage.setItem(k, v); } catch { /* none */ } }, lang);
  const p = await ctx.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(site.BASE);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 15000 });
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent, null, { timeout: 15000 });
  await p.evaluate(({ list, options: set }) => {
    const { FS } = window.Module;
    for (const n of FS.readdir('/user')) if (n.endsWith('.sav')) FS.unlink(`/user/${n}`);      // the stand-in's own save is no real one
    for (const [name, bytes] of list) FS.writeFile(`/user/${name}`, new Uint8Array(bytes));
    for (const [k, v] of Object.entries(set)) window.Module.ccall('rt_web_option', 'number', ['string', 'string'], [k, v]);      // as Settings sets it
  }, { list: saves.map((n) => [n, files[n === ALONE ? NOW : n]]), options });
  await p.click('#saves-open');
  const edit = p.locator(`#saves-list tr:has-text("${on}") button[data-edit]`);          // in the row's menu, which closes when the list is drawn again
  for (let i = 0; i < 10 && !await edit.click({ timeout: 1000 }).then(() => true, () => false); i++) await p.click(`#saves-list tr:has-text("${on}") button[data-more]`);
  await p.waitForSelector('#editor[open] .ed-row');
  return { p, errors };
}
const inPage = async (label, dev, opts, fn) => {
  const ctx = await browser.newContext(dev);
  try {
    const o = await openHub(ctx, opts);
    await fn(o.p);
    const wrong = [...o.errors, ...(await o.p.evaluate(() => document.getElementById('log')?.textContent ?? '')).split('\n').filter((l) => /a screen's error/.test(l))];
    check(`${label}: no error on the page`, wrong.length === 0, wrong.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await ctx.close(); }
};
const tab = async (p) => { await p.click('#editor-tab-progress'); await p.waitForSelector('#editor-progress .cm-app hub-progress > *'); };

const legend = () => inPage('Club Legend', LAPTOP, {}, async (p) => {
  const before = await sum(p);
  await tab(p);
  const tot = await says(p, '#editor-progress .tot', /joined/);
  check('Club Legend: the tab Progress with the badge', (await text(p, '#editor-progress .early-badge')) === 'Early access' && (await p.getAttribute('#editor-tab-progress', 'aria-selected')) === 'true');
  check('it opens on the save before, a season earlier, and says what changed', /^12 months · 32 players compared: 1 better, 1 worse · 1 joined, 1 left/.test(tot), tot);
  check('the save of another game is not the one it chose', (await p.inputValue('#pg-then')) === `/user/${THEN}` && (await p.inputValue('#pg-now')) === `/user/${NOW}`);
  check('the most gained first', (await names(p))[0] === 'Up Lad', await names(p));
  // By the keyboard: a player opens in place.
  await p.focus('pg-row .line >> nth=0');
  await p.keyboard.press('Enter');
  check('Enter opens a player in place', /10 → 13/.test(await says(p, 'pg-row .details', /→/)) && (await p.getAttribute('pg-row .line >> nth=0', 'aria-expanded')) === 'true');
  const out = await wider(p);
  check('every button is whole, no text on another', out.length === 0, out);
  check('no hidden attribute while the game does not show them', !/Hidden/.test(await text(p, 'pg-row .details')));
  await p.keyboard.press('Space');
  check('Space closes him', await until(p, () => !document.querySelector('pg-row .details')));
  await p.selectOption('#pg-sort', 'loss');
  check('sorted by the most lost', await until(p, () => document.querySelector('pg-row .who b')?.textContent.trim() === 'Old Man'), await names(p));
  await p.click('#pg-show-moves');
  const moves = await says(p, '#editor-progress .move', /Gone Now/);
  check('who joined and who left', /In Coming .*from Italy/.test(moves) && /Gone Now .*to Italy/.test(moves), moves);
  await p.selectOption('#pg-players', 'club');
  await p.fill('#pg-club', 'Italy');
  check('another club', /^12 months · 0 players compared: .* 1 joined, 1 left/.test(await says(p, '#editor-progress .tot', /0 players/)), await text(p, '#editor-progress .tot'));
  await p.selectOption('#pg-now', `/user/${OTHER}`);
  check('two games are told apart, in plain words', /These two saves are not of one career\./.test(await says(p, '#editor-progress .box', /career/)) && !(await p.locator('pg-row').count()), await text(p, '#editor-progress'));
  // Another tab and back; the tabs by the arrow keys.
  await p.focus('#editor-tab-progress');
  await p.keyboard.press('ArrowLeft');
  check('the arrow keys leave the tab, and its screen is gone', await until(p, () => document.getElementById('editor-progress').hidden && !document.querySelector('#editor-progress hub-progress')));
  await p.keyboard.press('ArrowRight');
  check('and come back to it', /32 players/.test(await says(p, '#editor-progress .tot', /32 players/)));
  check('no save was written', (await sum(p)) === before);
});
const hidden = () => inPage('the hidden attributes option', LAPTOP, { options: { hidden_attributes: 'on' } }, async (p) => {
  await tab(p);
  await p.click('pg-row .line >> nth=0');
  const more = await says(p, 'pg-row .details', /Consistency/);
  check('hidden attributes, marked, when the game shows them too', /Consistency\s*Hidden/i.test(more) && !/Current Ability|Potential|Loyalty/i.test(more), more);
});
const none = () => inPage('attributes hidden in the game', LAPTOP, { options: { attribute_display: 'hidden', hidden_attributes: 'on' } }, async (p) => {
  await tab(p);
  await p.click('pg-row .line >> nth=0');
  await says(p, 'pg-row .details', /Contract/);
  const all = await text(p, '#editor-progress');
  check('no attribute and no sum of them while the game hides them', /Your game options hide the attributes/.test(all) && !/better|worse|Pace|Consistency|10 →|[+−]\d/.test(all) && /£4\.0m/.test(all), all.slice(0, 500));
});
const alone = () => inPage('a career with one save', LAPTOP, { saves: [ALONE], on: ALONE }, async (p) => {
  await tab(p);
  check('a career with one save says what to do', /There is no second save of this career yet\./.test(await says(p, '#editor-progress .box', /second/)), await text(p, '#editor-progress'));
});
const locked = (who, name, button) => inPage(name, LAPTOP, { who }, async (p) => {
  await tab(p);
  const line = await says(p, '#editor-progress', /everyone from/);
  check(`${name}: the locked line, no list and no save read`, /Club Legends have it now/.test(line) && !(await p.locator('#editor-progress select, #editor-progress pg-row').count()), line);
  check(`${name}: what they can do`, button.test(line), line);
});
const open = () => inPage('open to everyone', LAPTOP, { who: 'open' }, async (p) => {
  await tab(p);
  check('open: the players, no badge', /32 players compared/.test(await says(p, '#editor-progress .tot', /32/)) && !(await p.locator('#editor-progress .early-badge').count()));
});
const phone = () => inPage('a phone', PHONE, { stored: true }, async (p) => {
  await p.tap('#editor-tab-progress');
  check('a phone: the players', /32 players compared/.test(await says(p, '#editor-progress .tot', /32/)), await text(p, '#editor-progress'));
  const fold = await text(p, '.fold');
  check('a phone: the pair in one line, the players in view', /^14 Jul 2001 to 10 Jul 2002 · My squad Choose others$/.test(fold) && await p.evaluate(() => document.querySelector('pg-row').getBoundingClientRect().bottom < innerHeight) && !(await p.isVisible('#pg-then')), fold);
  await p.tap('#pg-change');
  check('its button opens the choices, the first of them in focus', await until(p, () => document.activeElement?.id === 'pg-then') && await p.isVisible('#pg-players'));
  const wage = p.locator('pg-row .wage-line');
  check('the choices have their names for a screen reader', (await Promise.all(['Then', 'Now', 'Players', 'Sort by'].map((n) => p.locator('#editor-progress').getByRole('combobox', { name: n, exact: true }).count()))).every((n) => n === 1));
  await p.tap('pg-row .line >> nth=0');
  check('a tap opens a player', /10 → 13/.test(await says(p, 'pg-row .details', /→/)));
  const out = await wider(p);
  check('an opened player shows his wage on a phone', await wage.isVisible());
  check('nothing sticks out', out.length === 0, out);
  const low = await p.evaluate(() => [...document.querySelectorAll('#editor-progress button, #editor-progress select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height < 40; }).map((e) => `${e.id || e.className} ${Math.round(e.getBoundingClientRect().height)}`).slice(0, 5));
  check('what is tapped is tall enough', low.length === 0, low);
});
// What sticks out of the panel, is cut by a part of it that hides what it does not hold, or lies on its neighbour's text.
const wider = (p) => p.evaluate(() => {
  const box = document.getElementById('editor-progress'), edge = box.getBoundingClientRect().right + 1, at = (e) => e.getBoundingClientRect();
  const name = (e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`, all = [...box.querySelectorAll('*')].filter((e) => at(e).width);
  const cut = (e) => { for (let a = e.parentElement; a !== box; a = a.parentElement) if (getComputedStyle(a).overflowY !== 'visible' && (at(e).bottom > at(a).bottom + 1 || at(e).right > at(a).right + 1)) return true; return false; };
  const covers = (a, b) => Math.min(at(a).right, at(b).right) - Math.max(at(a).left, at(b).left) > 1 && Math.min(at(a).bottom, at(b).bottom) - Math.max(at(a).top, at(b).top) > 1;
  return [...(box.scrollWidth > box.clientWidth + 1 ? [`the panel by ${box.scrollWidth - box.clientWidth}`] : []), ...all.filter((e) => at(e).right > edge).map((e) => `out: ${name(e)}`).slice(0, 4),
    ...all.filter((e) => e.matches('button, select, input') && cut(e)).map((e) => `cut: ${name(e)}`).slice(0, 4),
    ...all.filter((e) => e.matches('li, .line, .move, .details') && [...e.children].some((a, k, list) => list.slice(k + 1).some((b) => covers(a, b)))).map((e) => `one on another: ${name(e)}`).slice(0, 4),
    ...all.filter((e) => e.matches('pg-row ul') && at(e).width < at(e.closest('pg-row')).width * 0.8).map(() => 'the list of attributes is squeezed')];
});
const fits = (lang) => () => inPage(`a phone in ${lang}`, PHONE, { stored: true, lang }, async (p) => {
  await p.tap('#editor-tab-progress');
  await says(p, '#editor-progress .tot', /32/);
  const fold = await wider(p);
  await p.tap('#pg-change');
  await p.waitForSelector('#pg-then');
  await p.tap('pg-row .line >> nth=0');
  await p.waitForSelector('pg-row .details');
  const list = [...fold, ...await wider(p)];
  await p.tap('#pg-show-moves');
  await p.waitForSelector('#editor-progress .move');
  const all = [...list, ...await wider(p)];
  check(`a phone in ${lang}: nothing sticks out`, all.length === 0, all);
});
// The sweep of i18n-check.mjs, for this tab: a German table that is the English between marks, so a text outside them is
// English that no table has.
const plurals = pagePlurals(), marked = Object.fromEntries([...pageStrings().keys()].map((s) => [s, plurals.has(s) ? { one: `DE:${s}:ED`, other: `DE:${plurals.get(s)}:ED` } : `DE:${s}:ED`]));
const english = (p) => p.evaluate(() => {
  const box = document.getElementById('editor-progress'), out = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const bare = (s) => s.replace(/DE:.*?:ED/gs, '').replace(/Mio\.|[\d\s.,:·+−→£]+/g, ' ').trim();
  for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('[data-raw]') && bare(n.textContent)) out.push(n.textContent.trim().slice(0, 60));
  for (const e of box.querySelectorAll('[aria-label],[placeholder],[title],optgroup')) for (const a of ['aria-label', 'placeholder', 'title', 'label']) if (bare(e.getAttribute(a) ?? '')) out.push(`@${a}: ${e.getAttribute(a)}`);
  return out;
});
const sweep = () => inPage('another language', LAPTOP, { lang: 'de', table: marked, options: { hidden_attributes: 'on' } }, async (p) => {
  await tab(p);
  await says(p, '#editor-progress .tot', /32/);
  await p.click('pg-row .line >> nth=0');
  await p.waitForSelector('pg-row .details');
  const seen = { list: await english(p) };
  await p.click('#pg-show-moves'); await p.waitForSelector('#editor-progress .move'); seen.moves = await english(p);
  await p.selectOption('#pg-players', 'club'); await p.waitForSelector('#pg-club'); seen.club = await english(p);
  await p.selectOption('#pg-players', { index: 0 });
  await p.selectOption('#pg-now', `/user/${OTHER}`); await p.waitForSelector('#editor-progress .box'); seen.other = await english(p);
  check('no English in another language', Object.values(seen).every((x) => !x.length), seen);
});
const notStored = () => inPage('a phone, a save not stored yet', PHONE, {}, async (p) => {
  await p.tap('#editor-tab-progress');
  check('a phone does not copy a save that is only in the game', /not here any more, or it is not stored yet/.test(await says(p, '#editor-progress [role="alert"]', /stored/)), await text(p, '#editor-progress'));
});

// --measure: how long the tab takes to open, by the budget of the Angular screens (app-measure.mjs; alone on the machine, not in CI):
// phone size, the processor slowed four times, five fresh visits; from the click to the frame that shows the tab.
if (process.argv[2] === '--measure') {
  const open = () => new Promise((done) => {
    let stop = 0, last = performance.now(), going = true, shown = 0;
    const beat = new MessageChannel(), from = last;
    beat.port1.onmessage = () => { const now = performance.now(); stop = Math.max(stop, now - last); last = now; if (going) beat.port2.postMessage(0); };
    beat.port2.postMessage(0);
    document.getElementById('editor-tab-progress').click();
    const look = () => {
      const here = (q) => document.querySelector(`#editor-progress ${q}`);
      if (!shown && here('.cm-app hub-progress > *')) { shown = -1; requestAnimationFrame(() => setTimeout(() => { shown = performance.now() - from; })); }
      if (shown > 0 && here('pg-row')) { const all = performance.now() - from; setTimeout(() => { going = false; document.getElementById('editor-tab-players').click(); setTimeout(() => done({ shown, all, stop }), 300); }, 50); } else requestAnimationFrame(look);
    };
    look();
  });
  const seen = [];
  for (let i = 0; i < 5; i++) await inPage('a visit', { ...devices['iPhone 15'], reducedMotion: 'reduce' }, { stored: true }, async (p) => {
    await p.waitForTimeout(1000);
    await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
    seen.push([await p.evaluate(open), await p.evaluate(open)]);
  });
  const said = (what, xs, limit) => { const [low, , mid, , top] = xs.map(Math.round).sort((a, b) => a - b); if (limit) check(`${what}: ${mid} ms (${low} to ${top}), limit ${limit}`, mid <= limit); else console.log(`     ${what}: ${mid} ms (${low} to ${top})`); };
  said('the tab, first opening', seen.map((x) => x[0].shown), 600);
  said('opening it again', seen.map((x) => x[1].shown), 200);
  said('the longest stop of the page at the first opening', seen.map((x) => x[0].stop), 400);
  said('the players compared (small test saves), first opening', seen.map((x) => x[0].all));
  await browser.close();
  await site.close?.();
  process.exit(ok ? 0 : 1);
}
const only = process.argv[2];                    // one part alone: its place, 0 to 4
const parts = [[legend, phone], [hidden, none, alone], [() => locked('free', 'a Free player', /Become a Club Legend/), () => locked('out', 'signed out', /Sign in/), open], [notStored, sweep], ['de', 'fr', 'nl'].map(fits)];
for (const [i, group] of parts.entries()) if (only === undefined || i === Number(only)) await Promise.all(group.map((f) => f()));
await browser.close();
await site.close?.();
console.log(ok ? 'progress check: all ok' : 'progress check: FAILED');
process.exit(ok ? 0 : 1);
