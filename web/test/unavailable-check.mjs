// The tab Injuries and bans of Squad Hub in a real browser with the stand-in engine (early access 'injuries-bans'): who
// can't play for the club and for its next opponent, with the badge; who sees the locked line; two managers and the one
// chosen in the Scout; the keyboard; a phone in English and German without sideways scrolling; a data set without the tab.
// unavailable-fake.mjs has the made-up save. Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/unavailable-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { appIn } from '../server.mjs';
import { startDemoSite } from './demo-site.mjs';
import { BURY, LEAGUE, LEEDS, YORK, unavailableSave } from './unavailable-fake.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check'), KEY = 'injuries-bans', shots = process.argv[2];
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
if (shots) mkdirSync(shots, { recursive: true });

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const LATER = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
const user = { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: true, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } };
const me = (u, day) => ({ auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, user: u,
  early: { hidden: [], legend: u?.level === 'legend', features: day ? { [KEY]: day } : {} } });
const ME = { legend: me(user, LATER), free: me({ ...user, level: 'free', cloud: false }, LATER), out: me(null, LATER), open: me({ ...user, level: 'free', cloud: false }, null) };
const LAPTOP = { viewport: { width: 1280, height: 800 } }, PHONE = devices['iPhone 15'];

const site = await startDemoSite({ appDir, features: FEATURES.filter((f) => f.key === KEY) }), browser = await chromium.launch();
const one = await unavailableSave(), two = await unavailableSave({
  managers: [{ first: 'Anna', second: 'Testa', club: YORK, finishes: [], jobs: [] }, { first: 'Ivo', second: 'Prova', club: BURY, finishes: [], jobs: [] }],
  matches: [[LEAGUE, BURY, LEEDS, -1, -1, 2001, 292]] });

const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/[ \u00a0]+/g, ' ');
const rows = (p, n) => p.locator(`#editor-planner cm-hub-unavailable cm-missing >> nth=${n} >> tbody tr`).evaluateAll((all) => all.map((r) => [...r.children].map((c) => c.textContent.replace(/\s+/g, ' ').trim()).join(' | ')));
const TAB = '#editor-tab-planner', VIEW = '#planner-view-unavailable';
const ready = (p) => p.waitForSelector('#editor-planner cm-hub-unavailable :is(h3, .early-locked)');
// The tab Planner, and its view Injuries and bans.
const board = async (p) => { await p.click(TAB); await p.click(VIEW); await ready(p); };
// Wider than its window: the dialog, or something of the tab that sticks out (the row of tabs itself scrolls sideways).
const wider = (p) => p.evaluate(() => {
  const body = document.querySelector('#editor .ed-body'), edge = body.getBoundingClientRect().right + 1;
  return [...document.querySelectorAll('#editor-planner *')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName}: ${e.textContent.slice(0, 40)}`)
    .concat(document.getElementById('editor').scrollWidth > document.getElementById('editor').clientWidth + 1 ? ['the dialog'] : []);
});

// Squad Hub with the save open, on its first tab.
async function visit(label, dev, { who = 'legend', lang = 'en', save = one } = {}, fn) {
  const ctx = await browser.newContext(dev), errors = [];
  try {
    ctx.setDefaultTimeout(15000);
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ME[who]) }));
    await ctx.addInitScript((l) => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1'], ['cm0102-lang', l]]) localStorage.setItem(k, v); } catch { /* none */ } }, lang);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
    if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
    await p.waitForSelector('#editor-open:not([hidden])', { state: 'attached' });
    await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent);
    await p.evaluate((b) => window.Module.FS.writeFile('/user/Career.sav', new Uint8Array(b)), [...save]);
    await p.evaluate(() => document.getElementById('editor-open').click());
    await p.click('#editor-home [data-open-save="Career.sav"]');
    await p.waitForSelector('#editor-results .ed-row');
    await fn(p);
    if (shots) await p.screenshot({ path: join(shots, `${label.replace(/\W+/g, '-')}.png`) });
    errors.push(...(await p.evaluate(() => document.getElementById('log')?.textContent ?? '')).split('\n').filter((l) => /a screen's error|did not load/.test(l)));
    check(`${label}: no error on the page`, errors.length === 0, errors.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, `${e.message.split('\n').slice(0, 6).join(' | ')} ${errors.join(' | ')}`); } finally { await ctx.close(); }
}

const legend = () => visit('Club Legend', LAPTOP, {}, async (p) => {
  const before = await p.locator(TAB).boundingBox();
  await p.click(TAB);
  await p.waitForSelector('#planner-view-squad');
  check('the Planner opens with the squad', await p.getAttribute('#planner-view-squad', 'aria-pressed') === 'true' && await p.locator('cm-hub-unavailable').count() === 0);
  await p.focus(VIEW);
  await p.keyboard.press('Enter');
  await ready(p);
  check('its second view opens from the keyboard, and says that it is chosen', await p.getAttribute(VIEW, 'aria-pressed') === 'true' && await p.locator('hub-planner').count() === 0);
  const after = await p.locator(TAB).boundingBox();
  check('Club Legend: the view with the badge', (await text(p, '#editor-planner cm-hub-unavailable .early-badge')) === 'Early access' && await p.getAttribute(TAB, 'aria-selected') === 'true');
  check('the tab stays under the pointer when it opens', Math.abs(before.x - after.x) < 4 && before.y === after.y, [before, after]);
  check('the club and its next opponent', (await text(p, '#editor-planner cm-hub-unavailable h3')) === 'York City\nLeeds United', await text(p, '#editor-planner cm-hub-unavailable h3'));
  const [own, other] = [await rows(p, 0), await rows(p, 1)];
  check('the injured, the soonest back first', own.length === 4 && /^Ben Barlow .*\| Cold back in light training \| a few days$/.test(own[0]) && /^Adam Ashdown .*\| Broken leg \| about 4 months$/.test(own[1]), own);
  check('the banned: why, how many matches, from when', /^Dean Dunn .*\| 1 red card \| 2 matches domestic matches$/.test(own[2]) && /^Eric Ellis .*\| 5 yellow cards \| 1 match all competitions starts on October 24, 2001$/.test(own[3]), own);
  check("the opponent's", /^Gary Gordon .*\| Pulled hamstring \| about ten days$/.test(other[0]) && /^Hugh Hughes .*\| Misconduct \| about a month domestic matches$/.test(other[1]), other);
  check('the next match', (await text(p, '#editor-planner cm-hub-unavailable .next')) === 'Next match · away · in 5 days · English FA Cup', await text(p, '#editor-planner cm-hub-unavailable .next'));
  check('nothing to save, and no form beside it', await p.isDisabled('#editor-save') && !(await p.isVisible('#editor-form')));
  // The keyboard: the arrows go through the tabs, and to this one and on from it.
  await p.focus(TAB);
  await p.keyboard.press('ArrowLeft');
  await p.waitForSelector('#editor-scout .cm-app');              // the Scout is a screen too, mostly there at once
  check('the arrows leave the tab, and its screen goes', await p.getAttribute('#editor-tab-scout', 'aria-selected') === 'true' && await p.locator('#editor-planner .cm-app').count() === 0);
  await p.keyboard.press('ArrowRight'); await ready(p);
  check('and come back to it, to the same view, the focus on the tab', await p.evaluate(() => document.activeElement.id) === 'editor-tab-planner' && (await rows(p, 0)).length === 4);
});

const managers = () => visit('Two managers', LAPTOP, { save: two }, async (p) => {
  await board(p);
  await p.locator('#editor-planner cm-hub-unavailable select').focus();
  await p.locator('#editor-planner cm-hub-unavailable select').selectOption({ label: 'Ivo Prova' });
  await p.waitForFunction(() => document.querySelector('#editor-planner cm-hub-unavailable h3')?.textContent === 'Bury');
  check('two managers: the choice shows the other club and its match', /^Next match · at home · today/.test(await text(p, '#editor-planner cm-hub-unavailable .next')), await text(p, '#editor-planner cm-hub-unavailable .next'));
  await p.click('#editor-tab-scout');
  await p.waitForSelector('[data-sl-manager]');
  check('and he is the one chosen in the Scout', await p.locator('[data-sl-manager]').evaluate((s) => s.selectedOptions[0].textContent) === 'Ivo Prova');
  await board(p);
  check('and here again', (await text(p, '#editor-planner cm-hub-unavailable h3 >> nth=0')) === 'Bury');
});

const locked = (who, label, more) => visit(label, LAPTOP, { who }, async (p) => {
  await board(p);
  check(`${label}: the locked line, and no list`, /Club Legends have it now/.test(await text(p, '#editor-planner cm-hub-unavailable .early-locked')) && await p.locator('#editor-planner cm-hub-unavailable :is(table, h3)').count() === 0, await text(p, '#editor-planner cm-hub-unavailable'));
  check(`${label}: ${more ? '' : 'no '}Sign in beside it`, await p.locator('#editor-planner cm-hub-unavailable').getByRole('button', { name: 'Sign in' }).count() === (more ? 1 : 0), await text(p, '#editor-planner cm-hub-unavailable'));
});

const open = () => visit('Open to everyone', LAPTOP, { who: 'open' }, async (p) => {
  await p.click(TAB); await ready(p);
  check('a Free player, who has not the squad: the Planner opens with the injuries and bans', await p.getAttribute(VIEW, 'aria-pressed') === 'true' && await p.locator('hub-planner').count() === 0);
  check('open to everyone: the lists, no badge', (await rows(p, 0)).length === 4 && await p.locator('#editor-planner cm-hub-unavailable .early-badge').count() === 0);
  await p.click('#planner-view-squad');
  await p.waitForSelector('#planner-invite');
  check('and Squad stays beside it, with the invitation of Membership', /^The Planner is part of Membership/.test((await text(p, '#editor-planner hub-planner')).trim()) && await p.isVisible(VIEW), await text(p, '#editor-planner'));
});

const phone = (lang) => visit(`Phone ${lang}`, PHONE, { lang, save: two }, async (p) => {
  await p.tap(TAB); await p.tap(VIEW); await ready(p);
  const out = await wider(p);
  check(`a phone, ${lang}: nothing sticks out`, out.length === 0, out);
  const low = await p.locator('#editor-tabs button:not([hidden]), .views button, #editor-planner cm-hub-unavailable select').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 36).map((e) => e.id || e.tagName));
  check(`a phone, ${lang}: tabs and choice are big enough for a finger`, low.length === 0, low);
  const last = p.locator('#editor-planner cm-hub-unavailable tbody tr >> nth=-1');
  await last.scrollIntoViewIfNeeded();
  check(`a phone, ${lang}: the last player can be reached`, await last.isVisible() && await last.evaluate((e) => { const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + 5, r.y + r.height / 2)?.closest('tr') === e; }));
  await p.locator('#editor-planner cm-hub-unavailable h3 >> nth=0').scrollIntoViewIfNeeded();
});

// A data set has no managers and no matches: no such tab.
const dataSet = () => visit('A data set', LAPTOP, {}, async (p) => {
  const shown = () => p.locator('#editor-tabs button:not([hidden])').evaluateAll((all) => all.map((b) => b.dataset.pane).join(' '));
  check('a saved game has the tab', (await shown()) === 'players scout planner managers clubs progress', await shown());
  await p.click('#editor-home-button');
  await p.fill('#editor-new-name', 'Test set');
  await p.click('#editor-new');
  await p.waitForFunction(() => document.getElementById('editor-tab-planner').hidden, null, { timeout: 8000 }).catch(() => {});
  check('a data set has not', !/planner/.test(await shown()), await shown());
});

try {
  await Promise.all([legend(), managers(), locked('free', 'Below Club Legend', false), locked('out', 'Signed out', true), open()]);
  await Promise.all([phone('en'), phone('de'), phone('fr'), dataSet()]);
} finally { await browser.close(); await site.close(); }
console.log(ok ? 'Injuries and bans check: all ok' : 'Injuries and bans check: FAILED');
process.exit(ok ? 0 : 1);
