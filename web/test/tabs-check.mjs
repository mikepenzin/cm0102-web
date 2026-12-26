// The rows of tabs in a real browser: Squad Hub's, a player's form's, Saved games', Online's and Settings'. The chosen tab is
// bold, and no tab moves or changes its width when another one is chosen (each keeps the width of its bold text: index.html,
// [data-label]); the names stand level, none is cut, and none is out of the window but in a row that scrolls. On a laptop and a phone,
// in every language, and as in a browser without :has() (Firefox 115 to 120, which drop a whole rule for it), with a font of its own whose bold is a good deal wider: the machine's may have no true bold, and
// then nothing would move here that moves for the players.
// Squad Hub's row is wider than a phone: tabs.mjs, scrolled.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/tabs-check.mjs [screenshot folder]
import { join } from 'node:path';
import { appDir, seen, toGame } from './app-site.mjs';
import { chromium, devices } from './careers-site.mjs';
import { startDemoSite } from './demo-site.mjs';
import { squadSave } from './planner-fake.mjs';
import { look, scrolled, widerBold } from './tabs.mjs';

const shots = process.argv[2], LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite({ appDir, features: [] }), browser = await chromium.launch(), save = [...await squadSave()];
const ME = { auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, early: { hidden: [], legend: true, features: {} },
  user: { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } };
// The page as a browser that does not know :has() has it: every rule with it in its selector is gone, the rest of its list too.
const withoutHas = (p) => p.evaluate(() => {
  const drop = (all) => { let n = 0; for (let i = all.cssRules.length - 1; i >= 0; i--) { const r = all.cssRules[i]; if (r.selectorText?.includes(':has(')) { all.deleteRule(i); n++; } else if (r.cssRules?.length && !r.selectorText) n += drop(r); } return n; };
  return [...document.styleSheets].reduce((n, s) => n + drop(s), 0);
});

const ROWS = [
  ['Saved games', '#saves .tabs', 5, (p) => p.evaluate(() => { document.getElementById('saves-open').click(); for (const id of ['careers', 'tactics', 'sets', 'uf-training', 'uf-searches', 'uf-printouts']) document.getElementById(id).hidden = false; })],
  ['Online', '#online .tabs', 4, (p) => p.evaluate(() => document.getElementById('online').showModal())],
  ['Settings', '#settings-tabs', 3, (p) => p.evaluate(() => document.getElementById('settings-open').click())],
  ['Squad Hub', '#editor-tabs', 6, async (p) => {
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.click('#editor-home [data-open-save="Turin.sav"]');
    await p.waitForSelector('#editor-results .ed-row');
  }],
  ["a player's form", '#editor-form .ed-ftabs', 2, async (p) => { await p.locator('#editor-results .ed-row').first().click(); await p.waitForSelector('#editor-form .ed-ftabs'); }],
];
const visit = async (label, dev, lang, has = true, rows = ROWS) => {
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
    const wider = await widerBold(p);
    if (!wider) check(`${label}, ${lang}: the font of the check has a wider bold`, false);
    if (!has && !await withoutHas(p)) check(`${label}, ${lang}: there were rules with :has()`, false);
    const bad = [];
    for (const [name, row, least, open] of rows) {
      await open(p);
      const got = await look(p, row);
      if (got.tabs < least || got.moved.length || got.cut.length || got.uneven.length || !got.bold) bad.push(`${name}: ${JSON.stringify(got)}`);
      if (shots && ['en', 'de', 'pt'].includes(lang)) await p.screenshot({ path: join(shots, `tabs-${label}-${lang}-${name.replace(/\W+/g, '-')}.png`) });
      if (row === '#editor-tabs' && dev.isMobile) {
        const { over, wrong } = await scrolled(p, row);
        check(`${label}, ${lang}: Squad Hub's row scrolls, the tab beside the chosen one shows, and the side with more fades`, over > 0 && !wrong.length, `${over} px more\n  ${wrong.join('\n  ')}`);
        // The Scout's filters are as wide as the window, with the longest nation of the game in the list (the stand-in save has none so long).
        await p.click('#editor-tabs [data-pane="scout"]');
        await p.waitForSelector('#scout-filters [data-k="nation"]');
        await p.$eval('#scout-filters [data-k="nation"]', (e) => e.add(new Option('Democratic Republic of Congo')));
        const out = await p.$$eval('#scout-filters :is(select, input, button)', (all) => { const edge = document.getElementById('editor-scout').getBoundingClientRect().right; return all.filter((e) => e.getBoundingClientRect().right > edge + 0.5).map((e) => `${e.getAttribute('aria-label') ?? e.textContent}: ${Math.round(e.getBoundingClientRect().right - edge)} px out`); });
        check(`${label}, ${lang}: the Scout's filters are whole`, out.length === 0, out.join(', '));
        if (shots && ['en', 'de', 'pt'].includes(lang)) await p.screenshot({ path: join(shots, `tabs-${label}-${lang}-Scout.png`) });
        await p.click('#editor-tabs [data-pane="players"]');
      }
      if (row !== '#editor-tabs') await p.evaluate((r) => document.querySelector(r).closest('dialog').close(), row);
    }
    check(`${label}, ${lang}: the chosen tab is bold, no tab moves, no name is cut or out of line`, bad.length === 0, `\n  ${bad.join('\n  ')}`);
  } catch (e) { check(`${label}, ${lang}: ran to its end`, false, e.message.split('\n').slice(0, 5).join(' | ')); } finally { await ctx.close(); }
};
for (let i = 0; i < LANGS.length; i += 5) await Promise.all(LANGS.slice(i, i + 5).flatMap((l) => [visit('laptop', { viewport: { width: 1280, height: 800 } }, l), visit('phone', devices['iPhone 15'], l)]));
await Promise.all(['fr', 'es', 'en'].map((l) => visit('narrow phone', { ...devices['iPhone 15'], viewport: { width: 360, height: 640 } }, l, true, ROWS.filter(([name]) => name === 'Squad Hub'))));
await Promise.all(['pt', 'de'].flatMap((l) => [visit('laptop without :has()', { viewport: { width: 1280, height: 800 } }, l, false), visit('phone without :has()', devices['iPhone 15'], l, false)]));
await browser.close();
await site.close();
console.log(ok ? 'tabs check: all ok' : 'tabs check: FAILED');
process.exit(ok ? 0 : 1);
