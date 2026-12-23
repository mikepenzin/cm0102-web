// The rows of tabs in a real browser: Squad Hub's, a player's form's, Saved games', Online's and Settings'. The chosen tab is
// bold, and no tab moves or changes its width when another one is chosen (each keeps the width of its bold text: index.html,
// [data-label]); the names stand level, none is cut, and none is out of the window but in a row that scrolls. On a laptop and a phone,
// in every language, and as in a browser without :has() (Firefox 115 to 120, which drop a whole rule for it), with a font of its own whose bold is a good deal wider: the machine's may have no true bold, and
// then nothing would move here that moves for the players.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/tabs-check.mjs [screenshot folder]
import { join } from 'node:path';
import { appDir, seen, toGame } from './app-site.mjs';
import { chromium, devices } from './careers-site.mjs';
import { startDemoSite } from './demo-site.mjs';
import { squadSave } from './planner-fake.mjs';

const shots = process.argv[2], LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite({ appDir, features: [] }), browser = await chromium.launch(), save = [...await squadSave()];
const ME = { auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, early: { legend: true, features: {} },
  user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } };
const FACES = 'local("Inter"), local("Inter Regular"), local("Liberation Sans"), local("DejaVu Sans"), local("Arial")';
const FONT = `@font-face { font-family: Tabs; font-weight: 400; src: ${FACES}; } @font-face { font-family: Tabs; font-weight: 600; src: ${FACES}; size-adjust: 108%; }
  [role="tab"] { font-family: Tabs !important; transition: none !important; }`;

// The page as a browser that does not know :has() has it: every rule with it in its selector is gone, the rest of its list too.
const withoutHas = (p) => p.evaluate(() => {
  const drop = (all) => { let n = 0; for (let i = all.cssRules.length - 1; i >= 0; i--) { const r = all.cssRules[i]; if (r.selectorText?.includes(':has(')) { all.deleteRule(i); n++; } else if (r.cssRules?.length && !r.selectorText) n += drop(r); } return n; };
  return [...document.styleSheets].reduce((n, s) => n + drop(s), 0);
});

// Each tab of the row chosen in turn, as the page marks it: what moved, whose name is cut, who is out of the window.
const look = (p, row) => p.evaluate((row) => {
  const box = document.querySelector(row), tabs = [...box.querySelectorAll('[role=tab]')].filter((b) => b.offsetParent), was = tabs.map((b) => b.getAttribute('aria-selected'));
  const dlg = box.closest('dialog').getBoundingClientRect(), scrolls = /auto|scroll/.test(getComputedStyle(box).overflowX), range = document.createRange();
  const at = () => { const a = tabs[0].getBoundingClientRect(); return tabs.map((b) => { const r = b.getBoundingClientRect(); return [r.x - a.x, r.y - a.y, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(' '); }); };
  const moved = new Set(), cut = new Set(), bold = new Set();
  let first = null;
  tabs.forEach((on, i) => {
    tabs.forEach((b) => b.setAttribute('aria-selected', String(b === on)));
    const now = at();
    first ??= now;
    now.forEach((x, k) => { if (x !== first[k]) moved.add(`${tabs[k].textContent.trim()}: ${first[k]} -> ${x}`); });
    range.selectNodeContents(on);
    const words = range.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (words.left < r.left - 0.5 || words.right > r.right + 0.5 || words.top < r.top || words.bottom > r.bottom) cut.add(on.textContent.trim());
    if (!scrolls && (r.left < dlg.left - 1 || r.right > dlg.right + 1)) cut.add(`${on.textContent.trim()} is out of the window`);
    bold.add(Number(getComputedStyle(on).fontWeight) >= 600 || parseFloat(getComputedStyle(on).webkitTextStrokeWidth) > 0);       // an outline: Saved games on a phone
  });
  // The names of one line of the row stand level, by the middle of their text.
  const middles = tabs.map((b) => { range.selectNodeContents(b); const r = range.getBoundingClientRect(), y = b.getBoundingClientRect(); return [Math.round(y.top), (r.top + r.bottom) / 2, b.textContent.trim()]; });
  const uneven = middles.filter(([top, y]) => middles.some(([t, z]) => t === top && Math.abs(y - z) > 1.5)).map((x) => x[2]);
  tabs.forEach((b, i) => b.setAttribute('aria-selected', was[i]));
  return { tabs: tabs.length, moved: [...moved].slice(0, 4), cut: [...cut], uneven, bold: bold.size === 1 && bold.has(true) };
}, row);

const ROWS = [
  ['Saved games', '#saves .tabs', 5, (p) => p.evaluate(() => { document.getElementById('saves-open').click(); for (const id of ['careers', 'tactics', 'sets', 'uf-training', 'uf-searches', 'uf-printouts']) document.getElementById(id).hidden = false; })],
  ['Online', '#online .tabs', 4, (p) => p.evaluate(() => document.getElementById('online').showModal())],
  ['Settings', '#settings-tabs', 3, (p) => p.evaluate(() => document.getElementById('settings-open').click())],
  ['Squad Hub', '#editor-tabs', 5, async (p) => {
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.click('#editor-home [data-open-save="Turin.sav"]');
    await p.waitForSelector('#editor-results .ed-row');
  }],
  ["a player's form", '#editor-form .ed-ftabs', 2, async (p) => { await p.locator('#editor-results .ed-row').first().click(); await p.waitForSelector('#editor-form .ed-ftabs'); }],
];
const visit = async (label, dev, lang, has = true) => {
  const ctx = await browser.newContext(dev);
  ctx.setDefaultTimeout(15000);
  try {
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME) }));
    await ctx.addInitScript(seen);
    const p = await ctx.newPage();
    await p.goto(`${site.BASE}/?lang=${lang}`);
    await toGame(p);
    await p.waitForSelector('#editor-open:not([hidden])', { state: 'attached' });
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Turin.sav', new Uint8Array(b)), save);
    await p.addStyleTag({ content: FONT });
    const wider = await p.evaluate(async () => { await Promise.all([document.fonts.load('400 14px Tabs'), document.fonts.load('600 14px Tabs')]); const c = document.createElement('canvas').getContext('2d'); return ['400', '600'].map((w) => { c.font = `${w} 14px Tabs`; return c.measureText('Players').width; }); });
    if (!(wider[1] > wider[0] * 1.05)) check(`${label}, ${lang}: the font of the check has a wider bold`, false, wider);
    if (!has && !await withoutHas(p)) check(`${label}, ${lang}: there were rules with :has()`, false);
    const bad = [];
    for (const [name, row, least, open] of ROWS) {
      await open(p);
      const got = await look(p, row);
      if (got.tabs < least || got.moved.length || got.cut.length || got.uneven.length || !got.bold) bad.push(`${name}: ${JSON.stringify(got)}`);
      if (shots && ['en', 'de', 'pt'].includes(lang)) await p.screenshot({ path: join(shots, `tabs-${label}-${lang}-${name.replace(/\W+/g, '-')}.png`) });
      if (row !== '#editor-tabs') await p.evaluate((r) => document.querySelector(r).closest('dialog').close(), row);
    }
    check(`${label}, ${lang}: the chosen tab is bold, no tab moves, no name is cut or out of line`, bad.length === 0, `\n  ${bad.join('\n  ')}`);
  } catch (e) { check(`${label}, ${lang}: ran to its end`, false, e.message.split('\n').slice(0, 5).join(' | ')); } finally { await ctx.close(); }
};
for (let i = 0; i < LANGS.length; i += 5) await Promise.all(LANGS.slice(i, i + 5).flatMap((l) => [visit('laptop', { viewport: { width: 1280, height: 800 } }, l), visit('phone', devices['iPhone 15'], l)]));
await Promise.all(['pt', 'de'].flatMap((l) => [visit('laptop without :has()', { viewport: { width: 1280, height: 800 } }, l, false), visit('phone without :has()', devices['iPhone 15'], l, false)]));
await browser.close();
await site.close();
console.log(ok ? 'tabs check: all ok' : 'tabs check: FAILED');
process.exit(ok ? 0 : 1);
