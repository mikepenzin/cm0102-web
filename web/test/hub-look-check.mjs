// How Squad Hub fits its words, in every language: on phones the head (the way back, Save and Close on one line, the file's name with
// its button on a second, no third; a short name beside the way back), what is beside a list with nobody chosen, a player's
// Fitness, and the labels of Create player.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/hub-look-check.mjs [screenshot folder]
import { join } from 'node:path';
import { appDir, seen, toGame } from './app-site.mjs';
import { chromium, devices } from './careers-site.mjs';
import { startDemoSite } from './demo-site.mjs';
import { fakeSaveGame } from './fakes.mjs';
import { squadSave } from './planner-fake.mjs';

const shots = process.argv[2], LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const only = process.env.LANGS?.split(',');
const site = await startDemoSite({ appDir, features: [] }), browser = await chromium.launch(), save = [...await squadSave()], rich = [...await fakeSaveGame(undefined, { managers: [], finance: { balance: 1000000, wageBill: 100000, topWage: 5000, thisYear: {}, lastYear: {} } })];
const ME = { auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, early: { hidden: [], legend: true, features: {} },
  user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } };
const LONG = 'Turin 2002-05-30 before the derby.sav';

// The head: its lines (what stands level is one), what is cut, its height, and the lines of the name in it: a long one may take three,
// as fonts differ from phone to phone.
const head = (p) => p.evaluate(async () => {
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));     // as it is painted, not between two frames
  const box = document.querySelector('#editor .ed-head'), r = box.getBoundingClientRect(), lines = [], cut = [];
  for (const el of box.children) {
    const q = el.getBoundingClientRect();
    if (!q.width || !el.textContent.trim()) continue;
    const mid = (q.top + q.bottom) / 2, line = lines.find((l) => Math.abs(l.mid - mid) < 14);
    if (line) line.has.push(el.id); else lines.push({ mid, has: [el.id] });
    if (q.left < r.left - 1 || q.right > r.right + 1 || el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') cut.push(el.id);
  }
  return { lines: lines.map((l) => l.has.map((x) => x.replace('editor-', '')).join(' ')), cut, height: Math.round(r.height), title: Math.round(document.getElementById('editor-title').getBoundingClientRect().height / parseFloat(getComputedStyle(document.getElementById('editor-title')).lineHeight) || 0) };
});
// Labels of a form whose words run into their box; and, but for the two columns of attributes, words broken in two.
const labels = (p, box) => p.evaluate((box) => [...document.querySelectorAll(`${box} label`)].flatMap((l) => {
  const s = l.querySelector('span'), f = l.querySelector('input, select');
  if (!s || !f || !f.offsetParent) return [];
  const range = document.createRange(); range.selectNodeContents(s);
  const w = range.getBoundingClientRect(), q = f.getBoundingClientRect(), beside = w.bottom > q.top + 1 && w.top < q.bottom - 1;
  const words = l.closest('.ed-attrs') ? [] : [...s.childNodes].filter((n) => n.nodeType === 3).flatMap((n) => [...n.data.matchAll(/\S+/g)].map((m) => ({ n, 0: m[0], index: m.index }))).filter((m) => { const { n } = m; range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length); return range.getClientRects().length > 1; });
  if (words.length) return words.map((m) => `${m[0]} is broken`);
  return beside && w.right > q.left - 8 ? [`${s.textContent} (${Math.round(q.left - w.right)} px)`] : [];
}), box);
// The words of a list that the box has no room for.
const cutChoices = (p, sel) => p.locator(sel).evaluate((el) => {
  const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(el);
  c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const room = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - (s.appearance === 'none' ? 0 : 20);
  return [...el.options].filter((o) => c.measureText(o.textContent).width > room).map((o) => `${o.textContent} (${Math.round(c.measureText(o.textContent).width - room)} px)`);
});
const page = async (dev, lang, level = 'legend') => {
  const ctx = await browser.newContext(dev);
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ...ME, early: { ...ME.early, legend: level === 'legend' }, user: { ...ME.user, level, cloud: level !== 'free' } }) }));
  await ctx.addInitScript(seen);
  await ctx.addInitScript(() => { window.__errors = []; addEventListener('error', (e) => window.__errors.push(e.message)); });
  const p = await ctx.newPage();
  await p.goto(`${site.BASE}/?lang=${lang}`);
  await toGame(p);
  await p.waitForSelector('#editor-open:not([hidden])', { state: 'attached' });
  await p.evaluate(([b, long]) => { for (const n of ['Turin.sav', long]) window.Module.FS.writeFile(`/user/${n}`, new Uint8Array(b)); }, [dev.isMobile ? save : rich, LONG]);
  await p.evaluate(() => document.getElementById('editor-open').click());
  return p;
};
const PHONES = [['phone', devices['iPhone 15']], ['narrow phone', { ...devices['iPhone 15'], viewport: { width: 360, height: 640 } }]];
const shot = async (p, name) => { if (shots) await p.screenshot({ path: join(shots, `${name}.png`) }); };
const onPhone = async ([label, dev], lang) => {
  const what = `${label}, ${lang}`;
  let p;
  try {
    p = await page(dev, lang);
    for (const name of ['Turin.sav', LONG]) {
      await p.click(`#editor-home [data-open-save="${name}"]`);
      await p.waitForSelector('#editor-results .ed-row');
      const h = await head(p);
      check(`${what}: ${name}: the head has two lines, nothing cut`, h.lines.length <= 2 && !h.cut.length && h.title <= (name === LONG ? 3 : 1), h);
      await shot(p, `${lang}-${dev.viewport.width}-head-${name === LONG ? 'long' : 'short'}`);
      if (name === LONG) {
        await p.locator('#editor-results .ed-row').first().click();
        await p.waitForSelector('#editor-form .ed-ftabs');
        const state = p.locator('#editor-form [data-cf="k:state"]');
        for (const b of await p.locator('#editor-form .ed-ftabs [role=tab]').all()) { if (await state.count() && await state.isVisible()) break; await b.click(); }
        const cut = await cutChoices(p, '#editor-form [data-cf="k:state"]');
        check(`${what}: Fitness has room for each of its words`, !cut.length, cut);
        await state.scrollIntoViewIfNeeded();
        await state.selectOption({ index: 2 });
        await shot(p, `${lang}-${dev.viewport.width}-fitness`);
        const changed = await head(p);
        check(`${what}: with a change to save: two lines, nothing cut`, changed.lines.length <= 2 && !changed.cut.length && changed.title <= 3, changed);
        await shot(p, `${lang}-${dev.viewport.width}-head-changed`);
      }
      p.once('dialog', (d) => d.accept());
      if (name !== LONG) await p.click('#editor-home-button');
    }
    // The observer of the head's size that changes the head (editor.js) is one the browser may complain of.
    const errors = await p.evaluate(() => window.__errors);
    check(`${what}: no error on the page`, !errors.length, errors);
  } catch (e) { check(`${what}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await p?.context().close(); }
  try {
    p = await page(dev, lang);
    await p.fill('#editor-new-name', 'Mine');
    await p.click('#editor-new');
    await p.waitForFunction(() => document.getElementById('editor-tab-ownplayer').offsetParent && document.querySelector('#editor-results .ed-row'));
    const h = await head(p);
    check(`${what}: a data set's short name stands beside the way back`, h.lines.length === 1 && !h.cut.length, h);
    await shot(p, `${lang}-${dev.viewport.width}-set`);
    await p.click('#editor-tab-ownplayer');
    await p.waitForSelector('#editor-form [data-cf="common"]');
    const bad = await labels(p, '#editor-form');
    check(`${what}: Create player: no label runs into its box`, !bad.length, bad);
    await shot(p, `${lang}-${dev.viewport.width}-create`);
  } catch (e) { check(`${what}, a data set: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await p?.context().close(); }
};
const beside = (p) => p.locator('#editor-form').evaluate((el) => { const s = getComputedStyle(el, '::before'); return s.display === 'none' || s.content === 'none' ? '' : s.content; });
// Without Membership Staff and Clubs show no list, so nothing asks for a pick from one.
const withoutList = async () => {
  let p;
  try {
    p = await page({ viewport: { width: 1280, height: 800 } }, 'en', 'free');
    await p.click('#editor-home [data-open-save="Turin.sav"]');
    await p.waitForSelector('#editor-results .ed-row');
    const said = {};
    for (const [pane, there] of [['managers', '#managers-invite'], ['clubs', '#clubs-invite'], ['scout', '#scout-filters'], ['players', '#editor-results .ed-row']]) {
      await p.click(`#editor-tab-${pane}`);
      await p.waitForSelector(there);
      said[pane] = await beside(p);
    }
    check('laptop, a free player: no words about a list where Staff and Clubs show none', !said.managers && !said.clubs && said.scout && said.players, said);
  } catch (e) { check('laptop, a free player: ran to its end', false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await p?.context().close(); }
};
const onLaptop = async (lang) => {
  let p;
  try {
    p = await page({ viewport: { width: 1280, height: 800 } }, lang);
    await p.click('#editor-home [data-open-save="Turin.sav"]');
    await p.waitForSelector('#editor-results .ed-row');
    const said = {};
    for (const pane of ['players', 'scout', 'managers', 'clubs']) {
      await p.click(`#editor-tab-${pane}`);
      await p.waitForSelector({ players: '#editor-results .ed-row', scout: '#scout-filters', managers: '#managers-search', clubs: '#clubs-search' }[pane]);
      said[pane] = await beside(p);
    }
    check(`laptop, ${lang}: nobody chosen: words of its own for players, staff and clubs`, new Set([said.players, said.managers, said.clubs]).size === 3 && said.scout === said.players && Object.values(said).every((x) => x.length > 10), said);
  } catch (e) { check(`laptop, ${lang}: ran to its end`, false, e.message.split('\n').slice(0, 4).join(' | ')); } finally { await p?.context().close(); }
};
for (let i = 0; i < LANGS.length; i += 3) await Promise.all(LANGS.filter((l) => !only || only.includes(l)).slice(i, i + 3).flatMap((l) => [...PHONES.map((d) => onPhone(d, l)), onLaptop(l)]));
await withoutList();
await browser.close();
await site.close();
console.log(ok ? 'hub look check: all ok' : 'hub look check: FAILED');
process.exit(ok ? 0 : 1);
