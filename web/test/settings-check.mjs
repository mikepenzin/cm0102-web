// The Settings screen in a browser (settings.js; docs/superpowers/specs/2026-12-01-settings-screen-design.md): the gear
// opens Settings on Options, the Account button on Account; Language, Colours and Statistics are in Options and gone
// from Help; before the start the game's options wait for the game; once it runs, its options show the engine's values
// and a change goes to the engine (rt_web_option), held until the game waits for the player. Early access: the game's
// options ('game-options') and each new option (its own key) show the locked line to a player who has them not yet.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/settings-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `settings-${name}.png`) }); } };
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };

const GUIDES = process.env.CM_YOUTUBE_URL = 'https://www.youtube.com/@CM0102inBrowser';
const site = await startDemoSite({ adminToken: 'an-admin-token-of-16-chars-x' });
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 820 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(site.BASE);
  await p.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
  await p.reload();
  await p.waitForSelector('#settings-open');
  // Help is help only.
  check('Help has no Language, Colours or Statistics any more', await p.locator('#help #help-lang, #help #help-colours, #help #help-stats').count() === 0);
  check('Help points to Settings', await p.locator('#help #help-settings').count() === 1);
  await p.waitForSelector('#help-videos:not([hidden])', { state: 'attached' });
  check('Help has the video guides, with their link', (await p.$eval('#help-videos', (e) => e.textContent.replace(/\s+/g, ' ').trim())) === 'New here? Watch our video guides on YouTube.'
    && await p.getAttribute('#help-videos a', 'href') === GUIDES);
  // Before the game starts.
  await p.click('#settings-open');
  await p.waitForSelector('#account[open]');
  const tab = (pg = p) => pg.evaluate(() => document.querySelector('#settings-tabs [aria-selected="true"]')?.dataset.tab);
  check('the gear opens Settings on Options', await tab() === 'options' && await p.isVisible('#settings-options') && await p.isHidden('#account-panel'));
  check('Options has Language (and Colours and Statistics, when they apply)', await p.locator('#settings-options #help-lang').count() === 1
    && await p.locator('#settings-options #help-colours').count() === 1 && await p.locator('#settings-options #help-stats').count() === 1);
  check('before the start: the game\'s options wait for the game', /Start the game to change its options/.test(await p.textContent('#settings-game'))
    && await p.locator('#settings-game select').count() === 0, await p.textContent('#settings-game'));
  await shot(p, 'before-start');
  // One way in to each (the owner, 16 December 2026): the gear's Settings has no Account tab; the bar's Account is the account.
  check('Settings (the gear) has no Account tab', await p.isHidden('#settings-tab-account') && await p.isVisible('#account-title') && await p.isHidden('#account-title-account'));
  await p.click('#account-close');
  await p.click('#account-open');
  await p.waitForSelector('#account[open]');
  check('the bar\'s Account opens the account: titled Account, no tabs', await tab() === 'account' && await p.isVisible('#account-panel') && await p.isHidden('#settings-options')
    && await p.isHidden('#settings-tabs') && await p.isVisible('#account-title-account') && await p.isHidden('#account-title'));
  await p.keyboard.press('ArrowRight');
  check('the arrow keys do not leave the Account view', await tab() === 'account');
  await shot(p, 'account-view');
  await p.click('#account-close');
  // The game runs.
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  // The Database size of a first start (firstsize.js), which the engine takes when there is no game.cfg.
  check('a first start on a computer: the page tells the engine Database Normal', await p.evaluate(() => window.__fake.env.RECOMP_FIRST_DATABASE) === 'normal'
    && /a first start here has Database normal \((computer|weak)\)/.test(await p.textContent('#log')));
  // The kind of each device: a phone, a tablet, and a computer whose browser refused the engine its memory before.
  for (const [what, options, refused, kind] of [['an iPhone', devices['iPhone 15'], false, 'phone'], ['an Android tablet', devices['Galaxy Tab S9'], false, 'phone'],
    ['a computer that refused the memory', { viewport: { width: 1200, height: 820 } }, true, 'weak']]) {
    const c = await browser.newContext(options);
    await c.addInitScript((r) => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); if (r) localStorage.setItem('cm0102-memory-refused', '1'); }, refused);
    const q = await c.newPage();
    await q.goto(site.BASE);
    for (const end = Date.now() + 40000; Date.now() < end && !await q.evaluate(() => Boolean(window.__fake));) {
      if (await q.locator('#go').isVisible()) await q.locator('#go').click({ timeout: 1000 }).catch(() => {});
      await q.waitForTimeout(300);
    }
    const said = /a first start here has Database (\w+) \((\w+)\)/.exec(await q.textContent('#log'));
    check(`a first start on ${what}: counted as ${kind}, Database Normal`, said?.[2] === kind && said?.[1] === 'normal'
      && await q.evaluate(() => window.__fake?.env.RECOMP_FIRST_DATABASE) === 'normal', said?.[0]);
    await c.close();
  }
  await p.evaluate(() => { window.__options.uncapped_attributes = 'off'; });
  await p.click('#settings-open');
  await p.waitForSelector('#settings-game select[data-option="faster_days"]', { timeout: 10000 }).catch(() => {});
  const game = await p.textContent('#settings-game');
  check('the game\'s options, in the game box\'s groups and words', /Screen/.test(game) && /Squads/.test(game) && /Squad numbers 1 to 99/.test(game)
    && /Faster holidays/.test(game) && !/Attributes above 20/.test(game) && !/School: wonderkids only/.test(game), game.slice(0, 300));
  // Text size: the engine's own option, which the game's Options box has for everyone; no early access, not kept in the account.
  const size = '#settings-game select[data-option="text_size"]';
  check('Text size: the engine\'s value, Normal or Large, and when it counts', await p.locator(size).count() === 1 && await p.$eval(size, (s) => `${s.value}: ${[...s.options].map((o) => o.textContent)}`) === 'normal: Normal,Large'
    && /Text size NormalLarge ?When the page loads again; in widescreen only/.test(game.replace(/\s+/g, ' ')), game.replace(/\s+/g, ' ').slice(0, 300));
  if (await p.locator(size).count()) {
    await p.selectOption(size, 'large');
    await p.waitForTimeout(300);
    check('Text size: Large goes to the engine, and stays with this device', JSON.stringify(await p.evaluate(() => window.__optionCalls.splice(0))) === JSON.stringify([['text_size', 'large']])
      && !/text_size/.test(await p.evaluate(() => localStorage.getItem('cm0102-game-options') ?? '')));
    // Read at the engine's start alone (C347): their own note stays after a choice, not "when the game next waits".
    for (const [id, to] of [['display', 'classic'], ['sound', 'off']]) { await p.selectOption(`#settings-game select[data-option="${id}"]`, to); await p.waitForTimeout(100); }
    const after = (await p.textContent('#settings-game')).replace(/\s+/g, ' ');
    check('Display mode, Text size and All sound: after a choice each still says that it counts when the page loads again',
      (after.match(/When the page loads again/g) ?? []).length === 3 && !/next waits for you/.test(after), after.slice(0, 300));
    await p.evaluate(() => { Object.assign(window.__options, { display: 'widescreen', sound: 'on', text_size: 'normal' }); window.__optionCalls.length = 0; });
  }
  // Load every player: the game's own rule, for everyone; a player who misses one finds it from Help.
  const everyone = '#settings-game select[data-option="load_all_players"]';
  check('Load every player: a rule of a new game, off, open to everyone', await p.locator(everyone).count() === 1 && await p.$eval(everyone, (s) => s.value) === 'off'
    && /Rules of a new game ?Load every player OnOff ?Also those of the countries you don't choose; larger saves, and a phone may not have the memory;/.test(game.replace(/\s+/g, ' ')), game.replace(/\s+/g, ' ').slice(-400));
  await p.click('#account-close');
  await p.click('#help-open');
  const missing = await p.textContent('#help');
  check('Help: Missing a player? says why and where', /Missing a player\?/.test(missing) && /The first time the game starts here, Database is at Normal; a size you already have stays\. .*set Database to Maximum before you start a new game: the days then take about twice as long, and the saves are larger\. For every player of the database, turn on Load every player in Settings/.test(missing.replace(/\s+/g, ' ')));
  if (await p.locator('#help-everyone').count()) {
    await shot(p, 'missing-help', '#help-everyone');
    await p.click('#help-everyone');
    check('Help: its Open Settings goes to the row, with the focus', await p.evaluate(() => document.activeElement?.dataset?.option) === 'load_all_players' && await p.locator('#help[open]').count() === 0);
    await p.selectOption(everyone, 'on');
    await p.waitForTimeout(300);
    const now = (await p.textContent('#settings-game')).replace(/\s+/g, ' ');
    check('Load every player: On goes to the engine, the note still says that a new game takes it, and it stays with this device',
      JSON.stringify(await p.evaluate(() => window.__optionCalls.splice(0))) === JSON.stringify([['load_all_players', 'on']]) && !/next waits for you/.test(now) && /a new game takes it and keeps it/.test(now)
      && !/load_all/.test(await p.evaluate(() => localStorage.getItem('cm0102-game-options') ?? '')), now.slice(-300));
    await p.evaluate(() => { window.__options.load_all_players = 'off'; });
  } else await p.click('#settings-open');
  await p.click('#settings-tab-patches');
  await p.waitForSelector('#settings-patches select[data-option="uncapped_attributes"]', { timeout: 10000 }).catch(() => {});
  const patches = await p.textContent('#settings-patches');
  check('Patches: the options this site added to the game', ['Attributes above 20', 'School: wonderkids only', "Any club's finances",
    "Your manager's attributes", 'Hidden attributes column', 'All jobs together', "Chairmen's attributes", 'Squad status of every player', 'Training facilities as a number', 'History appearances', 'Compare without asking', 'Show attributes as', 'Clear Future line', 'More offer amounts', 'No price complaints', 'Keep notes when a player joins', 'No bids for players on loan', 'Board allows any fee', 'Contract back', 'Squad size limit', 'Quick Result button', 'Auto Save keeps its own file', 'Substitutes', '30 players for European cups', 'Bigger national squads', 'Basque clubs sign any player', 'No foreign limits in', 'Loans can be ended at any time', 'Restricted tactics', "Your manager's potential is 200", 'Limit of marking and positioning', 'Scores in the middle', 'Positions in tactics'].every((w) => patches.includes(w)) && !/Faster holidays/.test(patches) && await p.isHidden('#settings-options'), patches.slice(0, 300));
  await shot(p, 'patches');
  check('rows that do nothing in a browser are left out', await p.locator('#settings-game [data-option="remember_window"], #settings-game [data-option="save_folder"]').count() === 0);
  check('a row shows the engine\'s value', await p.$eval('#settings-game select[data-option="faster_days"]', (s) => s.value) === 'on');
  await p.focus('#settings-patches select[data-option="uncapped_attributes"]');
  await p.selectOption('#settings-patches select[data-option="uncapped_attributes"]', 'on');
  await p.waitForTimeout(300);
  const focused = () => p.evaluate(() => document.activeElement?.dataset?.option ?? document.activeElement?.tagName);
  check('the focus stays on the setting just changed', await focused() === 'uncapped_attributes', await focused());
  await p.keyboard.press('Tab');
  check('and Tab goes on to the next setting', await focused() === 'school_wonderkids', await focused());
  check('a change goes to the engine', JSON.stringify(await p.evaluate(() => window.__optionCalls)) === JSON.stringify([['uncapped_attributes', 'on']]),
    JSON.stringify(await p.evaluate(() => window.__optionCalls)));
  check('and the row says when it applies', /Applies when the game next waits for you/.test(await p.textContent('#settings-patches')));
  // Match from above (matchview.js): the page's own option, not the engine's.
  const above = '#settings-patches select[data-option="match_view"]', kept = () => p.evaluate(() => JSON.parse(localStorage.getItem('cm0102-game-options') ?? '{}').match_view), was = await p.$eval(above, (s) => s.value);
  const calls = await p.evaluate(() => window.__optionCalls.length);
  await p.selectOption(above, 'on');
  const onNow = [await p.$eval(above, (s) => s.value), await kept()];
  await p.selectOption(above, 'off');
  check('Match from above: off at first, on and off again at once, kept, and nothing goes to the engine', was === 'off' && onNow.join() === 'on,on' && await p.$eval(above, (s) => s.value) === 'off' && await kept() === 'off'
    && await p.evaluate(() => window.__optionCalls.length) === calls && await p.evaluate(() => !window.__optionLocks.some(([n]) => n === 'match_view')), `${was}; ${onNow}; ${await kept()}`);
  await shot(p, 'game-options');
  await p.click('#account-close');
  await p.click('#settings-open');
  await p.click('#settings-tab-patches');
  check('opened again, the row shows the value the engine has', await p.$eval('#settings-patches select[data-option="uncapped_attributes"]', (s) => s.value) === 'on');
  await p.click('#settings-tab-options');
  // Language from Settings.
  await p.selectOption('#help-lang', 'de');
  await p.waitForFunction(() => document.documentElement.lang === 'de', null, { timeout: 5000 }).catch(() => {});
  check('Language from Settings changes the page\'s language', await p.evaluate(() => document.documentElement.lang) === 'de');
  await p.selectOption('#help-lang', 'en');
  // Early access (features.js): the game's options here are a feature ('game-options'), and each new option has its own key.
  const soon = new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10);
  const member = (legend, features) => ({ auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'm@example.com', cloud: true }, offer: { free: false }, maxSaves: 30,
    early: { hidden: [], legend, features } });
  for (const [what, me] of [['game options early, no Club Legend', member(false, { 'game-options': soon })],
    ['game options early, a Club Legend', member(true, { 'game-options': soon })],
    ['one new option early, no Club Legend', member(false, { 'uncapped-attributes': soon })]]) {
    const c = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    // The start box shows while game files are to be fetched; a later visit of the same browser starts at once.
    await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
    await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await q.waitForTimeout(600);                            // /api/me answered
    await q.click('#settings-open');
    await q.waitForSelector('#account[open]');
    const rows = await q.locator('#settings-game select[data-option]').count();
    const lockedLines = await q.locator('#settings-game .early-locked').count();
    if (what.startsWith('game options early, no')) {
      check(`${what}: the locked line in place of the game's options`, rows === 0 && lockedLines === 1, `${rows} rows, ${lockedLines} lines`);
      check(`${what}: Language stays`, await q.isVisible('#help-lang'));
    } else if (what.startsWith('game options early, a')) {
      check(`${what}: the options with the Early access badge`, rows > 10 && await q.locator('#settings-game .early-badge').count() >= 1 && lockedLines === 0,
        `${rows} rows`);
    } else {
      const patchLocked = await q.locator('#settings-patches .early-locked').count();
      check(`${what}: its row on Patches has the locked line, the other options stay`, lockedLines === 0 && patchLocked === 1
        && await q.locator('#settings-patches select[data-option="uncapped_attributes"]').count() === 0
        && await q.locator('#settings-patches select[data-option="school_wonderkids"]').count() === 1 && rows > 10, `${rows} rows, ${patchLocked} lines`);
      // The engine has the lock too (rt_web_option_lock), so the game's own Options box is no way round it.
      const last = async () => Object.fromEntries(await q.evaluate(() => window.__optionLocks));
      const locks = await last();
      check(`${what}: the engine has that option locked, the other patches not`, locks.uncapped_attributes === 1
        && Object.entries(locks).every(([n, l]) => n === 'uncapped_attributes' || l === 0) && 'school_wonderkids' in locks, JSON.stringify(locks));
      // A Club Legend now (the account changed): the engine unlocks it, and the row is back.
      await c.unroute('**/api/me');
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(member(true, { 'uncapped-attributes': soon })) }));
      await q.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
      await q.waitForFunction(() => window.__optionLocks.at(-1)?.[0] === 'uncapped_attributes' && window.__optionLocks.at(-1)?.[1] === 0, null, { timeout: 10000 }).catch(() => {});
      check(`${what}: a Club Legend now, the engine unlocks it and its row is back`, (await last()).uncapped_attributes === 0
        && await q.locator('#settings-patches select[data-option="uncapped_attributes"]').count() === 1, JSON.stringify(await q.evaluate(() => window.__optionLocks)));
    }
    await shot(q, `early-${what.replace(/[^a-z]+/g, '-')}`);
    await c.close();
  }
  // Pause on injury's levels (features.js 'pause-injury-levels'): Off and On were a switch for everyone, so a locked
  // player keeps those two with the locked line under them; a value that waits (Every knock, chosen as a Club Legend)
  // shows as On, as the engine runs it. A Club Legend has all four and the badge; open (no key), all four, no badge.
  const pauseOut = { auth: true, user: null, offer: { free: false }, maxSaves: 0, early: { hidden: [], legend: false, features: { 'pause-injury-levels': soon } } };
  for (const [what, me] of [['pause levels, a Club Legend', member(true, { 'pause-injury-levels': soon })],
    ['pause levels, no Club Legend', member(false, { 'pause-injury-levels': soon })],
    ['pause levels, signed out', pauseOut], ['pause levels, open', member(false, {})]]) {
    const c = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
    await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await q.evaluate(() => { window.__options.pause_minor_injury = 'every_knock'; });
    await q.waitForTimeout(600);
    await q.evaluate(() => document.getElementById('settings-open').click());
    await q.waitForSelector('#account[open]');
    await q.evaluate(() => document.getElementById('settings-tab-patches')?.click());
    const sel = q.locator('#settings-patches select[data-option="pause_minor_injury"]');
    const values = await sel.locator('option').evaluateAll((o) => o.map((x) => x.value)).catch(() => []);
    const chosen = await sel.inputValue().catch(() => '');
    const row = q.locator('#settings-patches select[data-option="pause_minor_injury"]').locator('xpath=ancestor::p[1]');
    const badge = await row.locator('.early-badge').count().catch(() => 0);
    const after = q.locator('#settings-patches select[data-option="pause_minor_injury"]').locator('xpath=ancestor::p[1]/following-sibling::*[position()<=3][contains(@class,"early-locked")]');
    const lockedLine = await after.count().catch(() => 0);
    const signIn = await after.locator('[data-early-signin]').count().catch(() => 0);
    const locks = Object.fromEntries(await q.evaluate(() => window.__optionLocks));
    const all = 'off,on,knocks_20,every_knock';
    // The info tag (the owner, 8 December 2026: "20+ says nothing to a player"; no number at all): beside the row, it opens (info.js) a text that says
    // what each level pauses for and what a knock's strength of 20 is.
    const names = await sel.locator('option').evaluateAll((o) => o.map((x) => x.textContent)).catch(() => []);
    const tag = q.locator('#settings-patches button.info-tag[data-info="pause_minor_injury"]');
    const tagThere = await tag.count();
    let infoText = '', infoShut = null;
    if (tagThere) {
      infoShut = !(await q.locator('#info-bubble').isVisible());
      await tag.click();
      infoText = await q.locator('#info-bubble').innerText({ timeout: 3000 }).catch(() => '');
    }
    // No number a player must decode (the owner: the threshold stays inside the code); how often each level pauses.
    const infoOk = tagThere === 1 && infoShut === true && ["Game's own warnings", 'Bigger knocks', 'Every knock', 'About two or three times a match']
      .every((w) => infoText.includes(w)) && !/20/.test(infoText + names.join('')) && await tag.getAttribute('aria-expanded') === 'true';
    check(`${what}: the info tag opens what each level pauses for`, infoOk, `${tagThere} ${infoShut} ${infoText.slice(0, 120)}`);
    if (what.endsWith('a Club Legend')) {
      check(`${what}: the levels in plain words, the stored values as before`, names.join('|') === "Off|Game's own warnings|Bigger knocks|Every knock", names.join('|'));
      check(`${what}: four levels and the Early access badge`, values.join() === all && chosen === 'every_knock' && badge === 1 && lockedLine === 0 && locks.pause_minor_injury === 0,
        `${values} ${chosen} badge ${badge} ${JSON.stringify(locks)}`);
    } else if (what.endsWith('open')) {
      check(`${what}: four levels, no badge`, values.join() === all && badge === 0 && lockedLine === 0, `${values} badge ${badge}`);
    } else {
      check(`${what}: Off and On stay, as On, with the locked line under them${what.endsWith('out') ? ' and Sign in' : ''}`,
        values.join() === 'off,on' && chosen === 'on' && badge === 0 && lockedLine === 1 && (what.endsWith('out') ? signIn === 1 : signIn === 0)
        && locks.pause_minor_injury === 1, `${values} ${chosen} line ${lockedLine} signin ${signIn} ${JSON.stringify(locks)}`);
      // Off is still the player's to choose; a new level is not on offer, so no call can ask for one.
      await sel.selectOption('off');
      await q.waitForFunction(() => window.__optionCalls.some(([n, v]) => n === 'pause_minor_injury' && v === 'off'), null, { timeout: 5000 }).catch(() => {});
      const calls = await q.evaluate(() => window.__optionCalls.filter(([n]) => n === 'pause_minor_injury'));
      check(`${what}: Off still goes to the engine`, calls.length === 1 && calls[0][1] === 'off', JSON.stringify(calls));
    }
    await shot(q, `early-${what.replace(/[^a-z]+/g, '-')}`);
    await c.close();
  }
  // Restricted tactics: the row has its key, its third choice one more ('tactics-positions-only'). While only that waits the row is
  // as before it, with the locked line under it (none when it is not released), and the engine locks that value alone (2).
  const [TACTICS, THIRD] = ['restricted-tactics', 'tactics-positions-only'];
  for (const [what, me, want] of [
    ['a Club Legend', member(true, { [TACTICS]: soon, [THIRD]: soon }), { values: 'on,off,positions_only', chosen: 'positions_only', badge: 1, line: 0, info: 1, lock: 0 }],
    ['a Club Legend, On and Off open to everyone', member(true, { [THIRD]: soon }), { values: 'on,off,positions_only', chosen: 'positions_only', badge: 1, line: 0, info: 1, lock: 0 }],
    ['no Club Legend, On and Off open to everyone', member(false, { [THIRD]: soon }), { values: 'on,off', chosen: 'off', badge: 0, line: 1, info: 0, lock: 2 }],
    ['no Club Legend', member(false, { [TACTICS]: soon, [THIRD]: soon }), { values: '', chosen: '', badge: 0, line: 1, info: 0, lock: 1 }],
    ['signed out, On and Off open to everyone', { auth: true, user: null, offer: { free: false }, maxSaves: 0, early: { hidden: [], legend: false, features: { [THIRD]: soon } } },
      { values: 'on,off', chosen: 'off', badge: 0, line: 1, info: 0, lock: 2, signIn: 1 }],
    ['the third choice not released', { ...member(true, { [TACTICS]: soon }), early: { hidden: [THIRD], legend: true, features: { [TACTICS]: soon } } }, { values: 'on,off', chosen: 'off', badge: 1, line: 0, info: 0, lock: 2 }],
    ['open', member(false, {}), { values: 'on,off,positions_only', chosen: 'positions_only', badge: 0, line: 0, info: 1, lock: 0 }]]) {
    const c = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
    await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await q.evaluate(() => { window.__options.restricted_tactics = 'positions_only'; });
    await q.waitForTimeout(600);
    await q.evaluate(() => document.getElementById('settings-open').click());
    await q.waitForSelector('#account[open]');
    await q.evaluate(() => document.getElementById('settings-tab-patches')?.click());
    // The row, and what stands under it before the next one.
    const got = await q.evaluate(() => {
      const row = [...document.querySelectorAll('#settings-patches p.row')].find((e) => /^Restricted tactics/.test(e.textContent.trim()));
      if (!row) return null;
      const under = []; for (let e = row.nextElementSibling; e && !e.matches('p.row, h4'); e = e.nextElementSibling) under.push(e);
      const sel = row.querySelector('select[data-option="restricted_tactics"]');
      return { values: sel ? [...sel.options].map((o) => o.value).join() : '', chosen: sel?.value ?? '', badge: row.querySelectorAll('.early-badge').length,
        line: under.filter((e) => e.matches('.early-locked')).length, info: row.querySelectorAll('button.info-tag').length, lock: Object.fromEntries(window.__optionLocks).restricted_tactics,
        signIn: under.flatMap((e) => [...e.querySelectorAll('[data-early-signin]')]).length, words: under.map((e) => e.textContent).join(' ') };
    });
    const { words = '', ...is } = got ?? {};
    check(`Restricted tactics, ${what}: its choices, badge or locked line, and the engine's lock`, JSON.stringify(is) === JSON.stringify({ ...want, signIn: want.signIn ?? 0 }), JSON.stringify(is));
    if (want.values) check(`Restricted tactics, ${what}: the note is that of its choices`, /no loaded tactics/.test(words) === !want.info && /a new game takes it and keeps it/i.test(words)
      && (want.info || !/for anyone/i.test(await q.textContent('#settings-patches'))), words);
    if (want.info) {
      const tag = q.locator('#settings-patches button.info-tag[data-info="restricted_tactics"]');
      await tag.click();
      const said = await q.locator('#info-bubble').innerText({ timeout: 3000 }).catch(() => '');
      check(`Restricted tactics, ${what}: the ⓘ says what each choice does`, ['Off: tactics as they always were', 'you cannot load tactics', 'neither you nor computer managers', 'Your file keeps them'].every((w) => said.includes(w)), said.slice(0, 200));
      await shot(q, `restricted-tactics-${what.replace(/[^a-z]+/gi, '-')}`);
      await q.keyboard.press('Escape');
    } else await shot(q, `restricted-tactics-${what.replace(/[^a-z]+/gi, '-')}`);
    if (what === 'open') {
      await q.locator('#settings-patches select[data-option="restricted_tactics"]').selectOption('off');
      await q.locator('#settings-patches select[data-option="restricted_tactics"]').selectOption('positions_only');
      const calls = await q.evaluate(() => window.__optionCalls.filter(([n]) => n === 'restricted_tactics').map(([, v]) => v).join());
      check('Restricted tactics, open: the third choice goes to the engine and is kept for the player', calls === 'off,positions_only'
        && await q.evaluate(() => JSON.stringify([localStorage.getItem('cm0102-game-options'), window.__options.restricted_tactics])).then((x) => /positions_only/.test(x)), calls);
    }
    await c.close();
  }
  // The rules of the game in play (features.js 'rules-this-game'): Settings, Options has its row (where to change them)
  // with the badge for a Club Legend, the locked line in its place below Club Legend and signed out, no badge when open;
  // the engine gets the page's word (rt_web_rules_this_game: 1 open, 0 locked), so the game's Rules tab follows it.
  const rulesOut = { auth: true, user: null, offer: { free: false }, maxSaves: 0, early: { hidden: [], legend: false, features: { 'rules-this-game': soon } } };
  for (const [what, me] of [['rules of this game, a Club Legend', member(true, { 'rules-this-game': soon })],
    ['rules of this game, no Club Legend', member(false, { 'rules-this-game': soon })],
    ['rules of this game, signed out', rulesOut], ['rules of this game, open', member(false, {})]]) {
    const c = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
    await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await q.waitForTimeout(600);
    await q.evaluate(() => document.getElementById('settings-open').click());
    await q.waitForSelector('#account[open]');
    const block = q.locator('#settings-game [data-feature="rules-this-game"]');
    const there = await block.count();
    const text = there ? await block.innerText() : '';
    const badge = await block.locator('.early-badge').count();
    const locked = await block.locator('.early-locked').count();
    const signIn = await block.locator('[data-early-signin]').count();
    const words = await q.evaluate(() => window.__rulesThisGame);
    const last = words.at(-1);
    const where = /Rules of the game in play/.test(text) && /Rules tab/.test(text);
    if (what.endsWith('a Club Legend')) {
      check(`${what}: the row, where to change them, and the Early access badge; the engine has it open`,
        there === 1 && where && badge === 1 && locked === 0 && last === 1, `${there} ${text.slice(0, 120)} badge ${badge} ${JSON.stringify(words)}`);
    } else if (what.endsWith('open')) {
      check(`${what}: the row, no badge; the engine has it open`, there === 1 && where && badge === 0 && locked === 0 && last === 1,
        `${there} badge ${badge} ${JSON.stringify(words)}`);
    } else {
      check(`${what}: the locked line in place of the words${what.endsWith('out') ? ', with Sign in' : ''}; the engine has it locked`,
        there === 1 && /Rules of the game in play/.test(text) && !/Rules tab/.test(text) && badge === 0 && locked === 1
        && (what.endsWith('out') ? signIn === 1 : signIn === 0) && last === 0 && !words.includes(1),
        `${there} ${text.slice(0, 120)} line ${locked} signin ${signIn} ${JSON.stringify(words)}`);
    }
    await shot(q, `early-${what.replace(/[^a-z]+/g, '-')}`);
    await c.close();
  }
  // Help, Colours: a shortcut to the one Colours row of Settings, Options, on a narrow phone (the supporter email
  // names that path). The row shows once the game runs (as before), the shortcut with it. The row open: the choice in view and focused; in early access for someone else: its locked line.
  for (const [what, me] of [['open', null],
    ['locked', { auth: true, user: { shown: { news: '9999-12-31', tour: true }, email: 'm@example.com', cloud: true }, offer: { free: false }, maxSaves: 30,
      early: { hidden: [], legend: false, features: { 'game-colours': new Date(Date.now() + 5 * 86400e3).toISOString().slice(0, 10) } } }]]) {
    const phone = await browser.newContext({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    if (me) await phone.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
    const q = await phone.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    await q.waitForSelector('#help-open');
    check(`${what}: before the game runs, no Colours row and no shortcut`, await q.isHidden('#help-colours-go'));
    // The start box shows while game files are to be fetched; a later visit of the same browser starts at once.
    await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
    await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    if (me) await q.waitForFunction(() => !document.getElementById('help-colours-locked').hidden, null, { timeout: 10000 }).catch(() => {});
    await q.click('#help-open');
    await q.waitForSelector('#help[open]');
    check(`${what}: Help has Colours`, await q.isVisible('#help #help-colours-go') && /Colours/.test(await q.textContent('#help-colours-go')));
    await q.click('#help-colours-go');
    await q.waitForSelector('#account[open]');
    await q.waitForTimeout(400);
    const target = what === 'open' ? '#help-colours-pick' : '#help-colours-locked';
    const inView = await q.$eval(target, (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; });
    check(`${what}: Help, Colours lands on Settings, Options, the ${what === 'open' ? 'choice' : 'access line'} in view`,
      !(await q.evaluate(() => document.getElementById('help').open)) && await tab(q) === 'options' && inView, String(inView));
    const focus = await q.evaluate(() => document.activeElement?.closest('#help-colours') !== null);
    check(`${what}: and the focus on it`, focus, await q.evaluate(() => document.activeElement?.outerHTML.slice(0, 80)));
    check(`${what}: one colour control`, await q.locator('#help-colours-pick').count() === 1 && await q.locator('select:has(option[value="red"])').count() === 1);
    if (what === 'locked') check('locked: no choice shown', await q.isHidden('#help-colours-pick'));
    await shot(q, `phone-colours-${what}`);
    await phone.close();
  }
  // The game's options follow the player (gameoptions.js): signed out in this browser, signed in in the account; before
  // the game starts the page writes them into settings.txt, so a reload (or another device) starts with them.
  {
    const startIn = async (q) => {
      await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
      if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
      await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    };
    const fileLine = (q) => q.evaluate(() => { try { return String(window.Module.FS.readFile('/user/settings.txt')).split('\n').find((l) => /^school_wonderkids/.test(l)) ?? ''; } catch { return 'none'; } });
    const changeSchool = async (q) => {
      await q.click('#settings-open');
      await q.click('#settings-tab-patches');
      await q.waitForSelector('#settings-patches select[data-option="school_wonderkids"]', { timeout: 10000 });
      await q.selectOption('#settings-patches select[data-option="school_wonderkids"]', 'on');
      await q.waitForTimeout(400);
      await q.click('#account-close');
    };
    const out = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    const q = await out.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.goto(site.BASE);
    await q.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await q.reload();
    await startIn(q);
    await changeSchool(q);
    check('signed out: the choice is kept in this browser', /"school_wonderkids":"on"/.test(await q.evaluate(() => localStorage.getItem('cm0102-game-options') ?? '')),
      await q.evaluate(() => localStorage.getItem('cm0102-game-options')));
    await q.reload();
    await startIn(q);
    check('signed out: after a reload the game starts with it (settings.txt)', await fileLine(q) === 'school_wonderkids = on', await fileLine(q));
    await out.close();
    const inside = await browser.newContext({ viewport: { width: 1200, height: 820 } });
    let kept = { uncapped_attributes: 'on' };
    const posted = [];
    const me = () => ({ auth: true, offer: { free: false }, maxSaves: 30, early: { hidden: [], legend: true, features: {} },
      user: { shown: { news: '9999-12-31', tour: true }, email: 'm@example.com', level: 'legend', cloud: false, stats: 'on', options: kept } });
    await inside.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me()) }));
    let serverUp = true;
    await inside.route('**/api/account/options', (r) => {
      const { changes: c, fill = {} } = JSON.parse(r.request().postData());
      posted.push(c);
      if (!serverUp) { r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return; }
      kept = { ...fill, ...kept, ...c };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ options: kept }) });
    });
    const w = await inside.newPage();
    w.on('pageerror', (e) => errors.push(e.message));
    await w.goto(site.BASE);
    await w.evaluate(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await w.reload();
    await startIn(w);
    check('signed in: the game starts with the account\'s options (another device chose them)',
      await w.evaluate(() => /^uncapped_attributes = on$/m.test(String(window.Module.FS.readFile('/user/settings.txt')))));
    await changeSchool(w);
    check('signed in: only the change goes to the account, which keeps the ones it had', JSON.stringify(posted.at(-1)) === JSON.stringify({ school_wonderkids: 'on' })
      && JSON.stringify(kept) === JSON.stringify({ uncapped_attributes: 'on', school_wonderkids: 'on' }), `${JSON.stringify(posted)} ${JSON.stringify(kept)}`);
    check('signed in: not kept in the browser instead', !(await w.evaluate(() => localStorage.getItem('cm0102-game-options'))));
    // Pause on injury follows the account too (it was left out of KEPT_OPTIONS; 8 December 2026).
    await w.click('#settings-open');
    await w.click('#settings-tab-patches');
    await w.waitForSelector('#settings-patches select[data-option="pause_minor_injury"]', { timeout: 10000 });
    await w.selectOption('#settings-patches select[data-option="pause_minor_injury"]', 'every_knock');
    await w.waitForTimeout(400);
    await w.click('#account-close');
    check('signed in: the pause level goes to the account', JSON.stringify(posted.at(-1)) === JSON.stringify({ pause_minor_injury: 'every_knock' })
      && kept.pause_minor_injury === 'every_knock', `${JSON.stringify(posted)} ${JSON.stringify(kept)}`);
    // Another device turned Goal difference on since; this game's file still says off. A change of another option here, in the game's box
    // (the page sees the whole file), sends that one alone.
    const boxLine = (from, to) => w.evaluate(([a, b]) => { const { FS } = window.Module, f = '/user/settings.txt'; const t = String(FS.readFile(f, { encoding: 'utf8' }));
      FS.writeFile(f, a && t.includes(a) ? t.replace(a, b) : `${t}${b}`); FS.utime(f, new Date(), new Date()); }, [from, to]);
    await boxLine('', 'goal_difference = off\nassist_icons = off\n');
    await w.waitForTimeout(2600);
    kept = { ...kept, goal_difference: 'on' };
    await w.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
    await w.waitForTimeout(600);
    await boxLine('assist_icons = off', 'assist_icons = on');
    await w.waitForTimeout(2800);
    check('another device\'s newer Goal difference stays when this one changes another option in the game\'s box', JSON.stringify(posted.at(-1)) === '{"assist_icons":"on"}'
      && kept.goal_difference === 'on', `${JSON.stringify(posted)} ${JSON.stringify(kept)}`);
    // The server does not answer: the change waits in this account's queue; the reload starts with it and sends it again.
    serverUp = false;
    await w.click('#settings-open');
    await w.waitForSelector('#settings-game select[data-option="faster_days"]', { timeout: 10000 });
    await w.selectOption('#settings-game select[data-option="faster_days"]', 'off');
    await w.waitForTimeout(400);
    await w.click('#account-close');
    check('the account did not take it: kept nowhere on the server', !('faster_days' in kept), JSON.stringify(kept));
    serverUp = true;
    const sentBefore = posted.length;
    await w.reload();
    await startIn(w);
    await w.waitForTimeout(500);
    check('the reload starts the game with it', await w.evaluate(() => /^faster_days = off$/m.test(String(window.Module.FS.readFile('/user/settings.txt')))));
    check('and with the Goal difference of the other device', await w.evaluate(() => /^goal_difference = on$/m.test(String(window.Module.FS.readFile('/user/settings.txt')))));
    check('and with the account\'s pause level', await w.evaluate(() => /^pause_minor_injury = every_knock$/m.test(String(window.Module.FS.readFile('/user/settings.txt')))));
    check('and sends it to the account again, which takes it now', posted.length > sentBefore && kept.faster_days === 'off'
      && kept.school_wonderkids === 'on', JSON.stringify(posted.slice(sentBefore)));
    await inside.close();
  }
  // The options that were in the game's own box alone (a player looked for the goal difference, 24 December 2026), the search over
  // Options and Patches, and what Auto Save's own file is: on a computer and on a phone.
  for (const [what, options] of [['a computer', { viewport: { width: 1200, height: 820 } }], ['a phone', { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }]]) {
    const c = await browser.newContext(options);
    const q = await c.newPage();
    q.on('pageerror', (e) => errors.push(e.message));
    await q.addInitScript(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    const start = async () => {
      await q.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
      if (await q.locator('#go').isVisible().catch(() => false)) await q.click('#go');
      await q.waitForFunction(() => window.__fake, null, { timeout: 30000 });
      await q.waitForTimeout(600);
    };
    await q.goto(site.BASE);
    await start();
    // The engine's settings.txt, as the game's own box writes it: the line of an option changes.
    const box = (name, value) => q.evaluate(([n, v]) => { const { FS } = window.Module; let t = ''; try { t = String(FS.readFile('/user/settings.txt', { encoding: 'utf8' })); } catch { /* none */ }
      t = new RegExp(`^${n} =`, 'm').test(t) ? t.replace(new RegExp(`^${n} =.*$`, 'm'), `${n} = ${v}`) : `${t}${n} = ${v}\n`;
      window.__options[n] = v; FS.writeFile('/user/settings.txt', t); FS.utime('/user/settings.txt', new Date(), new Date()); }, [name, value]);
    const kept = () => q.evaluate(() => JSON.parse(localStorage.getItem('cm0102-game-options') ?? '{}'));
    const gd = '#settings-game select[data-option="goal_difference"]';
    const open = async () => { await q.evaluate(() => document.getElementById('settings-open').click()); await q.waitForSelector('#settings-game select'); };
    const shut = () => q.evaluate(() => document.getElementById('account-close').click());
    await open();
    const text = (await q.textContent('#settings-game')).replace(/\s+/g, ' ');
    check(`${what}: Settings has what the game's box alone had, with no early access`, ['Side bar text', 'Rating colours', 'Card icons', 'Assist icons', 'Goal difference', 'Star players', 'Position colours', 'Key attributes',
      'Clean sheets', 'Last scout rating', 'Plan with injured', 'Hide unavailable', 'Squad columns'].every((l) => text.includes(l)) && await q.locator('#settings-game .early-badge, #settings-game .early-locked').count() === 0, text.slice(0, 400));
    await shut();
    await box('goal_difference', 'on');
    await q.waitForTimeout(2600);
    await open();
    check(`${what}: Goal difference turned on in the game's box shows in Settings, and is kept`, await q.inputValue(gd) === 'on' && (await kept()).goal_difference === 'on', JSON.stringify(await kept()));
    await q.selectOption(gd, 'off');
    await q.waitForTimeout(200);
    check(`${what}: turned off in Settings, it goes to the engine and is kept`, JSON.stringify(await q.evaluate(() => window.__optionCalls.at(-1))) === '["goal_difference","off"]' && (await kept()).goal_difference === 'off');
    await q.selectOption(gd, 'on');
    // The search: one field over both tabs.
    const labels = () => q.$$eval('#settings-game .lang-row > label, #settings-game .lang-row > span:first-child', (l) => l.map((x) => x.textContent));
    const wide = () => q.evaluate(() => { const d = document.querySelector('#account'), b = d.querySelector('.dlg-body'); return d.scrollWidth > d.clientWidth + 1 || b.scrollWidth > b.clientWidth + 1; });
    await q.click('#settings-tab-patches');
    await q.fill('#settings-find', 'league table');
    check(`${what}: "league table" finds Goal difference, from the Patches tab too`, (await labels()).join() === 'Goal difference' && await q.isHidden('#help-lang') && !(await wide()), (await labels()).join());
    if (SHOTS) await shot(q, `find-${what.replace(/\W/g, '-')}`);
    await q.fill('#settings-find', 'attributes');
    const both = await labels();
    check(`${what}: a word finds the rows of Options and of Patches`, both.includes('Key attributes') && both.includes('Attributes above 20'), both.join());
    await q.fill('#settings-find', 'langu');
    check(`${what}: the page's own settings are found as well`, await q.isVisible('#help-lang') && (await labels()).length === 0, await q.textContent('#settings-game'));
    await q.fill('#settings-find', 'zzz');
    check(`${what}: nothing found says so`, /No option found/.test(await q.textContent('#settings-game')));
    await q.focus('#settings-find');
    await q.keyboard.press('Escape');
    check(`${what}: Escape empties the search and goes back to the tab, with Settings open`, await q.inputValue('#settings-find') === '' && await q.locator('#account[open]').count() === 1
      && await q.isVisible('#settings-patches select[data-option="auto_save_own_file"]'));
    // C364: a space is no word: the rows stay, with it and after it is deleted.
    const rows = () => q.locator('#settings-game select[data-option], #settings-patches select[data-option]').count(), all = [await rows()];
    await q.focus('#settings-find');
    await q.keyboard.press('Space');
    all.push(await rows());
    await q.keyboard.press('Backspace');
    all.push(await rows());
    check(`${what}: a space in the search, and its deletion, leave every option where it is`, all[0] > 20 && all[1] === all[0] && all[2] === all[0], all.join(' '));
    // Auto Save's own file: the note, the info tag, and the game's Auto Save off (game.cfg: bit 0x2000 of the word at 4).
    const cfg = (on) => q.evaluate((o) => { const b = new Uint8Array(1024); b[5] = 0x52 & ~0x20 | (o ? 0x20 : 0); window.Module.FS.writeFile('/user/game.cfg', b); }, on);
    const own = '#settings-patches select[data-option="auto_save_own_file"]', warn = () => q.locator('#auto-save-off').count();
    await cfg(false);
    const before = await warn();
    await q.selectOption(own, 'on');
    check(`${what}: on while the game's Auto Save is off: the row says so`, before === 0 && await warn() === 1 && /The game's Auto Save is off/.test(await q.textContent('#auto-save-off')));
    await q.click('button[data-info="auto_save_own_file"]');
    const info = (await q.locator('#info-bubble').innerText({ timeout: 3000 }).catch(() => '')).replace(/\s+/g, ' ');
    check(`${what}: the info tag says what Auto Save is, off, on, and where the file stays`, ['It does nothing until you choose how often', 'Off: Auto Save saves over your own save', '"<name> (auto)"', 'does not go to your account'].every((x) => info.includes(x)) && !(await wide()), info);
    if (SHOTS) { await q.locator(own).scrollIntoViewIfNeeded(); await shot(q, `auto-save-info-${what.replace(/\W/g, '-')}`); }
    // The same bubble at a row that the search found, in one box for both tabs; it closes when the search draws again, also with the row still
    // there and when nothing is found, and Escape closes it before the search and Settings.
    const bubble = () => q.locator('#info-bubble').isVisible(), tagged = '#settings-game button[data-info="auto_save_own_file"]';
    const away = () => q.mouse.move(2, 2);          // a mouse left where the new row's ⓘ comes opens it again, as it should
    await away();
    await q.fill('#settings-find', 'auto save');
    check(`${what}: the search draws again: the open bubble closes`, !(await bubble()));
    for (const [then, why] of [['auto save keeps', 'the row still found'], ['zzz', 'nothing found']]) {
      await q.fill('#settings-find', 'auto save');
      await q.click(tagged);
      const opened = await bubble() && /On is the safer choice/.test(await q.innerText('#info-bubble')) && await q.locator('#auto-save-off').isVisible();
      await away();
      await q.evaluate((v) => { const f = document.querySelector('#settings-find'); f.value = v; f.dispatchEvent(new Event('input')); }, then);      // no press outside, which closes it too
      check(`${what}: a found row has the bubble and its line; it closes with the next search (${why})`, opened && !(await bubble()));
    }
    await q.fill('#settings-find', 'auto save');
    await q.click(tagged);
    await q.keyboard.press('Escape');
    const first = [await bubble(), await q.inputValue('#settings-find'), await q.locator('#account[open]').count()];
    await q.focus('#settings-find');
    await q.keyboard.press('Escape');
    check(`${what}: Escape closes the bubble, then empties the search, with Settings open`, JSON.stringify(first) === '[false,"auto save",1]' && await q.inputValue('#settings-find') === '' && await q.locator('#account[open]').count() === 1, JSON.stringify(first));
    // The same with the bubble opened by a mouse over the ⓘ while the search has the focus.
    await q.fill('#settings-find', 'auto save');
    await q.hover(tagged);
    const over = [await bubble()];
    await q.keyboard.press('Escape');
    over.push(await bubble(), await q.inputValue('#settings-find'));
    await q.keyboard.press('Escape');
    over.push(await q.inputValue('#settings-find'), await q.locator('#account[open]').count());
    check(`${what}: Escape in the search closes a bubble under the mouse first, then empties the search`, JSON.stringify(over) === '[true,false,"auto save","",1]', JSON.stringify(over));
    await away();
    await cfg(true);
    await q.click('#settings-tab-options');
    await q.click('#settings-tab-patches');
    check(`${what}: with the game's Auto Save on, no such line`, await warn() === 0);
    await shut();
    // The next start in this browser.
    await q.reload();
    await start();
    check(`${what}: the next start has Goal difference on (settings.txt)`, await q.evaluate(() => /^goal_difference = on$/m.test(String(window.Module.FS.readFile('/user/settings.txt', { encoding: 'utf8' })))));
    // C519: the server does not answer at the start: the file counts, and nothing of it is taken for a signed-out player's.
    await q.evaluate(() => localStorage.removeItem('cm0102-game-options'));
    await q.addInitScript(() => { window.__seedSettings = 'goal_difference = on\n'; });
    await q.route('**/api/me', (r) => r.abort());
    await q.reload();
    await start();
    check(`${what}: a start with no answer of the server keeps the file's Goal difference and copies nothing into the browser`, await q.evaluate(() => /^goal_difference = on$/m.test(String(window.Module.FS.readFile('/user/settings.txt', { encoding: 'utf8' }))))
      && await q.evaluate(() => localStorage.getItem('cm0102-game-options')) === null, String(await q.evaluate(() => localStorage.getItem('cm0102-game-options'))));
    await c.close();
  }
  // The Auto Save's own file (option auto_save_own_file) in Saved games: which of the two is newer, and when, on a phone.
  {
    const hand = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
    const s = await hand.newPage();
    s.on('pageerror', (e) => errors.push(e.message));
    await s.addInitScript(() => { localStorage.setItem('cm0102-tour-seen', '1'); localStorage.setItem('cm0102-news-seen', '9999-12-31'); });
    await s.goto(site.BASE);
    await s.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
    if (await s.locator('#go').isVisible().catch(() => false)) await s.tap('#go');
    await s.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    const list = (own, auto, wrote = true) => s.evaluate(async ([own, auto, wrote]) => {
      const { FS } = window.Module;
      for (const [name, at] of [['Leeds.sav', own], ['Leeds (auto).sav', auto]]) { FS.writeFile(`/user/${name}`, new Uint8Array(1 << 20)); FS.utime(`/user/${name}`, new Date(at), new Date(at)); }
      FS.writeFile('/user/auto_saves.txt', wrote ? `${1 << 20} ${Math.floor(+new Date(auto) / 1000)} Leeds (auto).sav\n` : '');
      document.getElementById('saves-close').click();
      document.getElementById('saves-open').click();
      const row = [...document.querySelectorAll('#saves-list tr')].find((r) => r.textContent.includes('Leeds (auto).sav')), note = row?.querySelector('td:first-child .small');
      return { note: note?.textContent, newer: note?.classList.contains('auto-newer'),
        names: [...document.querySelectorAll('#saves-list td:first-child')].map((c) => c.firstChild.textContent).filter((n) => n.startsWith('Leeds')).join(),
        wide: document.querySelector('#saves-list').scrollWidth > document.querySelector('#saves-list').clientWidth + 1 };
    }, [own, auto, wrote]);
    const later = await list('2026-12-20T18:05:00', '2026-12-22T21:40:00');
    check('Saved games: the Auto Save\'s file says that it is the newer one, and when the own save was made', later.note?.replace(/\s/g, ' ') === "Made by the game's Auto Save, after your own save Leeds.sav (Dec 20, 2026, 6:05 PM): this one is the newer."
      && later.newer && later.names === 'Leeds (auto).sav,Leeds.sav' && !later.wide, JSON.stringify(later));
    if (SHOTS) await shot(s, 'auto-save-phone');
    const earlier = await list('2026-12-22T21:40:00', '2026-12-20T18:05:00');
    check('Saved games: an older one says that the own save is newer', /before your own save Leeds\.sav \(Dec 22, 2026, 9:40 PM\): that one is the newer\.$/.test(earlier.note.replace(/\s/g, ' ')) && !earlier.newer, JSON.stringify(earlier));
    const named = await list('2026-12-22T21:40:00', '2026-12-21T10:00:00', false);
    check('Saved games: a save that the player named so is not called the Auto Save\'s', named.names.includes('Leeds (auto).sav') && !named.note, JSON.stringify(named));
    // Delete of the career's save names the file of the game's Auto Save and offers it: a tick, off by default.
    const said = [];
    s.on('dialog', (d) => { said.push(d.message()); d.dismiss(); });
    const del = async () => { await s.locator('#saves-list tr', { hasText: 'Leeds.sav' }).filter({ hasNotText: '(auto).sav' }).locator('button[data-more]').click();
      await s.locator('#saves-list tr', { hasText: 'Leeds.sav' }).filter({ hasNotText: '(auto).sav' }).locator('button[data-delete]').click(); await s.waitForTimeout(400); };
    const left = () => s.evaluate(() => window.Module.FS.readdir('/user').filter((n) => /^Leeds.*sav$/.test(n)).sort().join());
    await del();
    check('Delete: a save the player named so is not offered with it (the browser\'s own question)', said.length === 1 && !/auto/.test(said[0]) && !(await s.locator('#delete-save[open]').count()) && await left() === 'Leeds (auto).sav,Leeds.sav', said.join(' | '));
    await list('2026-12-20T18:05:00', '2026-12-22T21:40:00');
    await del();
    const q = (await s.locator('#delete-save[open]').innerText().catch(() => '')).replace(/\s+/g, ' ');
    check('Delete: the question names the Auto Save\'s file, with a tick that is off', /Delete Leeds\.sav\? This cannot be undone/.test(q) && /Delete Leeds \(auto\)\.sav too/.test(q) && /this one is the newer/.test(q)
      && !(await s.locator('#delete-save input').isChecked().catch(() => true)) && said.length === 1, q);
    if (await s.locator('#delete-save[open]').count()) {
      if (SHOTS) await shot(s, 'delete-auto-phone');
      await s.keyboard.press('Escape'); await s.waitForTimeout(200);
      check('Delete: Escape deletes nothing', await left() === 'Leeds (auto).sav,Leeds.sav' && await s.locator('#saves[open]').count() === 1, await left());
      await del(); await s.click('#delete-save-go'); await s.waitForTimeout(400);
      check('Delete without the tick: the Auto Save\'s file stays', await left() === 'Leeds (auto).sav', await left());
      await list('2026-12-20T18:05:00', '2026-12-22T21:40:00');
      await del(); await s.locator('#delete-save input').check(); await s.click('#delete-save-go'); await s.waitForTimeout(400);
      check('Delete with the tick: both go, and the panel says so', await left() === '' && /Deleted: Leeds\.sav, Leeds \(auto\)\.sav\./.test(await s.locator('#saves').innerText()), await left());
    }
    await hand.close();
  }
  check('no page errors', errors.length === 0, errors.join('; '));
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'settings check: all ok' : 'settings check: FAILED');
process.exit(ok ? 0 : 1);
