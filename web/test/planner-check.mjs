// The Squad planner on the page, in a real browser with the stand-in engine (early access 'squad-planner'): the tab Planner of
// Squad Hub with a made-up squad (planner-fake.mjs): its positions, signs and gaps, a player's form, a change not saved
// yet; who sees the locked line and who the invitation of Membership; the ability number away with the game's option; a
// manager without a club; the keyboard; a phone; no English left in another language, and the longest ones on a phone.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/planner-check.mjs [screenshot folder]
import { join } from 'node:path';
import { FEATURES } from '../features.js';
import { appDir, seen, toGame } from './app-site.mjs';
import { chromium, devices, LATER } from './careers-site.mjs';
import { startDemoSite } from './demo-site.mjs';
import { pagePlurals, pageStrings } from './i18n-strings.mjs';
import { squadSave } from './planner-fake.mjs';

const shots = process.argv[2];
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite({ appDir, features: FEATURES.filter((f) => f.key === 'squad-planner') }), browser = await chromium.launch();
// As base64: a list of 270,000 numbers for each page held node for seconds, and the other pages' waits ran out.
const b64 = (b) => Buffer.from(b).toString('base64');
const saves = { 'Turin.sav': b64(await squadSave()), 'Two.sav': b64(await squadSave({ second: true })) };
const LAPTOP = { viewport: { width: 1280, height: 800 } };

// /api/me: early: the day has not come; level: of the player signed in (null: signed out).
const OFFER = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const me = (level, early) => ({ auth: true, offer: OFFER, early: { legend: level === 'legend', features: early ? { 'squad-planner': LATER } : {} },
  user: level && { id: 'acc-1', name: 'Tom', email: 'player@example.com', level, cloud: level !== 'free', since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } });

const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/\s+/g, ' ').trim();
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 10000 }).then(() => true, () => false);
const there = (p, at) => p.waitForSelector(at, { timeout: 10000 }).then(() => true, () => false);
const openSave = async (p, name) => {
  await p.evaluate(() => document.getElementById('editor-open').click());
  await p.click(`#editor-home [data-open-save="${name}"]`);
  await p.click('#editor-tab-planner');
};
const visit = async (label, dev, who, fn, { file = 'Turin.sav', option = null, lang = 'en', table = null } = {}) => {
  const ctx = await browser.newContext(dev);
  ctx.setDefaultTimeout(15000);
  try {
    let now = who;
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(now) }));
    await ctx.addInitScript(seen);
    const p = await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    if (table) await ctx.route(`**/i18n-${lang}.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: `export default ${JSON.stringify(table)};` }));
    await p.goto(`${site.BASE}/?lang=${lang}`);
    await toGame(p);
    await p.waitForSelector('#editor-open:not([hidden])', { state: 'attached' });
    await p.evaluate((all) => { for (const [name, b] of Object.entries(all)) window.Module.FS.writeFile(`/user/${name}`, Uint8Array.from(atob(b), (c) => c.charCodeAt(0))); }, saves);
    if (option) await p.evaluate(([k, v]) => window.Module.ccall('rt_web_option', 'number', ['string', 'string'], [k, v]), option);     // as Settings sets it
    await openSave(p, file);
    const account = async (next) => { now = next; await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true })); };
    await fn(p, { account });
    const log = await p.evaluate(() => document.getElementById('log')?.textContent ?? '');
    const wrong = [...errors, ...log.split('\n').filter((l) => /a screen's error|was not read/.test(l))];
    check(`${label}: no error on the page`, wrong.length === 0, wrong.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await ctx.close(); }
};
const SQUAD = '#editor-planner hub-planner-squad .lines', group = (key) => `#editor-planner [data-group="${key}"]`;
const player = (p, name) => p.locator('#editor-planner .player', { hasText: name });

const legend = () => visit('Club Legend', LAPTOP, me('legend', true), async (p) => {
  await there(p, SQUAD);
  check('Club Legend: the tab Planner with the club and the badge', (await text(p, '#editor-planner h3')) === 'Juventus Early access' && await p.locator('#editor-planner .early-badge').count() === 1
    && await p.getAttribute('#editor-tab-planner', 'aria-selected') === 'true', await text(p, '#editor-planner h3'));
  check('the row of tabs is whole', await p.evaluate(() => document.getElementById('editor-tabs').getBoundingClientRect().height >= 34));
  const names = await p.locator(`${group('cb')} .player b`).allInnerTexts();
  check('a position has its players, the best first, and how many', names.join('|') === 'Max Centre|Leo Card|Kai Stone' && /^Centre backs 3 /.test(await text(p, group('cb'))), await text(p, group('cb')));
  const signs = { 'Max Centre': 'Max Centre 160 Age 25 Contract to 30 Jun 2004', 'Kai Stone': 'Kai Stone 131 Age 28 ▲Contract to 30 Jun 2002, this season', 'Leo Card': 'Leo Card 152 Age 22 △Contract to 30 Jun 2003, next season ■Banned: 2 matches',
    'Pau Hurt': 'Pau Hurt 133 Age 21 Contract to 30 Jun 2004 ✚Injured', 'Eli In': 'Eli In 129 Age 20 ←On loan from Italy to 30 Jun 2002', 'Alessandro Fury': 'Alessandro Fury 181 Age 32 Contract to 30 Jun 2004 ■Banned',
    'Dan Out': 'Dan Out 120 Age 33 △Contract to 30 Jun 2003, next season →On loan at Italy to 31 Dec 2001', 'Sid Hole': 'Sid Hole 137 Age 21 ▲Contract to 30 Jun 2002, this season ✚Back in training' };
  const wrong = [];
  for (const [name, want] of Object.entries(signs)) { const is = (await player(p, name).innerText()).replace(/\s+/g, ' '); if (is !== want) wrong.push(is); }
  check('contract, loan, injury and ban: a mark and words for each', wrong.length === 0, wrong);
  check('a player with two positions is cover in the other', /Cover: Vic Maker$/.test(await text(p, group('lm'))) && /Nobody plays here first/.test(await text(p, group('lm'))), await text(p, group('lm')));
  const gaps = await p.locator('#editor-planner [data-gap]').allInnerTexts();
  check('the gaps', gaps.join('|') === 'Left backs: only Nils Left|Right midfielders: nobody|Left midfielders: nobody first; Vic Maker can cover|Attacking midfielders: every contract or loan ends this season|Strikers: nobody under 30', gaps);
  if (shots) await p.screenshot({ path: join(shots, 'planner-laptop.png') });
  await p.click('[data-gap="lm"]');
  check('a gap goes to its position', await p.evaluate(() => document.activeElement?.id) === 'planner-lm');

  check('the reserves show on request', await player(p, 'Uwe Kid').count() === 0);
  await p.check('#planner-reserves');
  check('and say that they are', /Reserves$/.test((await player(p, 'Uwe Kid').innerText()).replace(/\s+/g, ' ')));

  // A player's form, a change in it that is not saved, and back.
  await player(p, 'Gus Goal').click();
  check('a player opens his form in Squad Hub', await there(p, '#editor-form [data-f="ca"]') && await p.inputValue('#editor-form [data-f="ca"]') === '147' && await p.getAttribute('#editor-tab-players', 'aria-selected') === 'true');
  await p.fill('#editor-form [data-f="ca"]', '148');
  await p.locator('#editor-form [data-f="ca"]').blur();
  await until(p, () => /\(1\b/.test(document.getElementById('editor-save').textContent));
  const way = await text(p, '#editor-form .ed-back');
  await p.click('#editor-form .ed-back');
  await there(p, SQUAD);
  check('Back in his form leads to the Planner', way === '← Planner' && await p.getAttribute('#editor-tab-planner', 'aria-selected') === 'true', way);
  check('back in the tab: a change not saved yet counts, the reserves still show, and he is in view', /148/.test(await player(p, 'Gus Goal').innerText()) && await p.isChecked('#planner-reserves')
    && await until(p, () => { const r = [...document.querySelectorAll('#editor-planner .player')].find((b) => /Gus Goal/.test(b.textContent)).getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }));

  // The keyboard alone: to the tab with the arrows, into it with Tab, a player with Enter.
  await p.focus('#editor-tab-planner');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('ArrowRight');
  await there(p, SQUAD);
  check('the arrows of the tabs come to it', await p.evaluate(() => document.activeElement?.id) === 'editor-tab-planner');
  await p.focus('[data-gap="cm"], [data-gap="rm"]');
  await p.keyboard.press('Enter');
  check('Enter on a gap goes to its position', await p.evaluate(() => document.activeElement?.id) === 'planner-rm');
  for (let i = 0; i < 3 && await p.evaluate(() => !document.activeElement?.matches('.player')); i++) await p.keyboard.press('Tab');
  const name = await p.evaluate(() => document.activeElement?.querySelector('b')?.textContent);
  await p.keyboard.press('Enter');
  check('Tab goes on to the players, Enter opens one', name === 'Tom Middle' && await there(p, '#editor-form [data-f="ca"]') && /Tom Middle/.test(await text(p, '#editor-form')), name);
});

// The first opening, picture by picture: the frame with its reading line, the gaps, the positions; nothing on screen moves.
// The row of tabs is Squad Hub's own: the chosen tab is bold, so where the font has a true bold its neighbours move a little.
const opening = (dev, label) => visit(label, dev, me('legend', false), async (p) => {
  await there(p, SQUAD);
  await p.click('#editor-tab-players');
  const { steps, moved } = await p.evaluate(() => new Promise((done) => {
    const steps = [], moved = [], el = document.getElementById('editor-planner');
    let left = 90;
    const at = (r) => [r.x, r.y, r.width, r.height].map((n) => Math.round(n * 10) / 10).join(' ');
    const name = (n) => { const e = n?.nodeType === 3 ? n.parentElement : n; return e ? `${e.nodeName.toLowerCase()}${e.id ? `#${e.id}` : ''} "${e.textContent.trim().slice(0, 30)}"` : 'gone'; };
    const tabs = document.getElementById('editor-tabs').getBoundingClientRect(), inTabs = (r) => r.top >= tabs.top - 1 && r.bottom <= tabs.bottom + 1;
    new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.sources.length || !e.sources.every((x) => inTabs(x.previousRect) && inTabs(x.currentRect))) moved.push(`${steps.at(-1) ?? 'before'}, ${e.value.toFixed(6)}: ${e.sources.map((x) => `${name(x.node)} from ${at(x.previousRect)} to ${at(x.currentRect)}`).join('; ')}`); }).observe({ type: 'layout-shift' });
    const look = () => {
      const now = el.querySelector('.player') ? 'positions' : el.querySelector('#planner-gaps') ? 'gaps' : el.querySelector('header') && el.querySelector('[role=status]') ? 'reading' : '';
      if (now && now !== steps.at(-1)) steps.push(now);
    };
    // What each picture shows: looked at after all the frame's own work (a ResizeObserver's first call), as the page may
    // draw a step in a frame callback that comes after this one, and have the next step there before the next frame.
    const frame = () => {
      new ResizeObserver((_, o) => { o.disconnect(); look(); }).observe(document.body);
      if (left--) requestAnimationFrame(frame); else done({ steps, moved });
    };
    document.getElementById('editor-tab-planner').click();
    requestAnimationFrame(frame);
  }));
  check(`${label}: the frame at once, then the gaps, then the positions`, steps.join() === 'reading,gaps,positions', steps);
  check(`${label}: nothing on screen moves`, moved.length === 0, moved);
});

const others = () => visit('before the day', LAPTOP, me('free', true), async (p, { account }) => {
  await p.click('#planner-view-squad');                       // without the squad the tab starts with Injuries and bans (unavailable-check.mjs)
  await there(p, '#editor-planner cm-locked .early-join');
  const line = await text(p, '#editor-planner hub-planner');
  check('signed in, no Club Legend: what it is and the locked line, no squad', /^Your club's squad by position and side/.test(line) && /Club Legends have it now/.test(line) && await p.locator(SQUAD).count() === 0 && !/Juventus|Max Centre/.test(line), line);
  await account(me(null, true));
  check('signed out: the locked line with Sign in', await there(p, '#editor-planner [data-early-signin]') && await p.locator(SQUAD).count() === 0);
  await account(me('legend', true));
  check('a Club Legend now: the squad at once', await there(p, SQUAD));
  await account(me('free', true));
  check('and gone with the level', await there(p, '#editor-planner cm-locked .early-join') && await p.locator(SQUAD).count() === 0);
});

const membership = () => visit('after the day', LAPTOP, me('free', false), async (p, { account }) => {
  await p.click('#planner-view-squad');                       // without the squad the tab starts with Injuries and bans (unavailable-check.mjs)
  await there(p, '#planner-invite');
  check('a Free player: the invitation of Membership, no squad', /^The Planner is part of Membership/.test(await text(p, '#editor-planner hub-planner')) && await text(p, '#planner-invite') === 'Become a member' && await p.locator(SQUAD).count() === 0, await text(p, '#editor-planner'));
  await account(me(null, false));
  check('signed out: Sign in', await until(p, () => document.getElementById('planner-invite')?.textContent === 'Sign in'));
  await p.click('#planner-invite');
  check('the button opens the account', await until(p, () => document.getElementById('account')?.open));
  await p.keyboard.press('Escape');
  await account(me('member', false));
  check('a member: the squad, no badge', await there(p, SQUAD) && await p.locator('#editor-planner .early-badge').count() === 0);
});

const hidden = () => visit('Show attributes as: Hidden', LAPTOP, me('member', false), async (p) => {
  await there(p, SQUAD);
  const names = await p.locator(`${group('cb')} .player b`).allInnerTexts(), all = await text(p, '#editor-planner');
  check('Show attributes as: Hidden: no ability number, and by name', await p.locator('#editor-planner .player i').count() === 0 && !/current ability|\b160\b/.test(all) && names.join('|') === 'Kai Stone|Leo Card|Max Centre', names);
}, { option: ['attribute_display', 'hidden'] });

const two = () => visit('two managers', LAPTOP, me('member', false), async (p) => {
  await there(p, SQUAD);
  await p.selectOption('#planner-manager', { label: 'Jo Free' });
  check('two managers: the one chosen; without a club it says so', await until(p, () => /has no club now/.test(document.getElementById('editor-planner').textContent)) && await p.locator(SQUAD).count() === 0);
  await p.selectOption('#planner-manager', { label: 'Klaus Kastelmann' });
  check('and back', await there(p, SQUAD));
}, { file: 'Two.sav' });

// Wider than its window: the tab, or something in it that sticks out.
const wider = (p) => p.evaluate(() => { const box = document.getElementById('editor-planner'), edge = box.getBoundingClientRect().right + 1;
  return [...(box.scrollWidth > box.clientWidth + 1 ? [`the tab by ${box.scrollWidth - box.clientWidth}`] : []), ...[...box.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName}.${e.className}`).slice(0, 4)]; });
const tabInView = (p) => p.evaluate(() => { const r = document.getElementById('editor-tab-planner').getBoundingClientRect(); return r.height > 40 && r.left >= 0 && r.right <= innerWidth + 1; });

// A stand-in German of marks around every text: what is outside them, and no player's or club's own (data-raw), is English.
const plurals = pagePlurals(), MARKED = Object.fromEntries([...pageStrings().keys()].map((x) => [x, plurals.has(x) ? { one: `DE:${x}:ED`, other: `DE:${plurals.get(x)}:ED` } : `DE:${x}:ED`]));
const english = (p) => p.evaluate(() => {
  const box = document.getElementById('editor-planner').cloneNode(true), out = [];
  for (const e of box.querySelectorAll('[title], [aria-label]')) for (const a of ['title', 'aria-label']) if (e.hasAttribute(a) && !e.getAttribute(a).startsWith('DE:')) out.push(`@${a}: ${e.getAttribute(a)}`);
  for (const e of box.querySelectorAll('[data-raw]')) e.remove();
  let s = box.textContent, was;
  do { was = s; s = s.replace(/DE:(?:(?!DE:|:ED)[\s\S])*:ED/g, ' '); } while (s !== was);
  if (/\S/.test(s)) out.push(s.replace(/\s+/g, ' ').trim().slice(0, 200));
  return out;
});
const marked = () => visit('another language', LAPTOP, me('legend', true), async (p, { account }) => {
  await there(p, SQUAD);
  await p.click('#planner-view-squad');
  await p.check('#planner-reserves');
  const squad = await english(p);
  await account(me('free', true));
  await there(p, '#editor-planner cm-locked .early-join');
  const locked = await english(p);
  await account(me('free', false));
  await there(p, '#planner-invite');
  const invited = await english(p);
  check('another language: no English left in the squad, the locked line and the invitation', ![...squad, ...locked, ...invited].length, { squad, locked, invited });
}, { lang: 'de', table: MARKED });
const inLanguage = (lang) => visit(lang, devices['iPhone 15'], me('legend', true), async (p) => {
  await there(p, SQUAD);
  check(`${lang}: a phone, nothing wider than the window, its tab in view`, (await wider(p)).length === 0 && await tabInView(p), await wider(p));
  if (shots) await p.screenshot({ path: join(shots, `planner-${lang}.png`) });
}, { lang });

const phone = () => visit('a phone', devices['iPhone 15'], me('legend', true), async (p) => {
  await there(p, SQUAD);
  check('a phone: nothing wider than the window', (await wider(p)).length === 0, await wider(p));
  check('its tab is in view in the row', await tabInView(p));
  if (shots) await p.screenshot({ path: join(shots, 'planner-phone.png') });
  const small = await p.evaluate(() => [...document.querySelectorAll('#editor-planner .player, #editor-planner .gaps button, #editor-planner .jumps button')].filter((b) => b.getBoundingClientRect().height < 40).map((b) => b.textContent.trim()));
  check('what a finger presses is 40 px high or more', small.length === 0, small);
  await p.tap('[data-jump="st"]');
  // The heading under the row of jumps, which stays on top.
  const seenAt = () => p.evaluate(() => { const h = document.getElementById('planner-st').getBoundingClientRect(), j = document.querySelector('.jumps').getBoundingClientRect(), box = document.getElementById('editor-planner').getBoundingClientRect(); return { head: Math.round(h.top), row: Math.round(j.bottom), top: Math.round(j.top - box.top), low: innerHeight }; });
  await p.waitForTimeout(300);
  const at = await seenAt();
  check('a jump goes to its position, under the row of jumps', at.head >= at.row - 1 && at.head < at.low && Math.abs(at.top) <= 1, at);
  if (shots) await p.screenshot({ path: join(shots, 'planner-phone-2.png') });
  await player(p, 'Alessandro Fury').tap();
  check('a tap opens his form', await there(p, '#editor-form [data-f="ca"]') && await p.isVisible('#editor-form'));
});

await Promise.all([legend(), others(), membership(), hidden(), two(), phone(), marked(), opening(LAPTOP, 'the first opening'), opening(devices['iPhone 15'], 'the first opening on a phone')]);
await Promise.all(['de', 'fr', 'es', 'nl'].map(inLanguage));
await browser.close();
await site.close();
console.log(ok ? 'planner check: all ok' : 'planner check: FAILED');
process.exit(ok ? 0 : 1);
