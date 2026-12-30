// The Career diary on the page, in a real browser with the stand-in engine (early access 'career-diary'): the tab Careers
// of Saved games, its badge, a career, its seasons, notes and hall of fame, the picture; who sees the locked line; a real
// save read, its Season review, the career once the save is deleted; a phone that asks before the heavy read; forty careers
// and sixty seasons without sideways scrolling. careers-site.mjs has the page, diarybook-fake.mjs the made-up careers.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/careers-check.mjs
import { builtSave, halves } from './career-fake.mjs';
import { chromium, cloudOf, ME, devices, openCareer, openPage, openTab, startSite, toGame, writeSaves } from './careers-site.mjs';
import { long, madeUp, removed, winner } from './diarybook-fake.mjs';
import { look, widerBold } from './tabs.mjs';

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startSite(), browser = await chromium.launch();
// A save in the game's own layout: Anna Testa's three seasons at Harbour City, in the place before the last (Season review
// numbers managers another way), and Tom Hartley's at Bury.
const [HARBOUR, BURY, YORK] = [0, 1, 2], LEAGUE = 7;
const real = await builtSave({ date: [2004, 200], clubs: ['Harbour City', 'Bury', 'York City'], comps: [[LEAGUE, 'English Second Division']],
  managers: [{ first: 'Anna', second: 'Testa', club: HARBOUR, finishes: [[2002, 130, HARBOUR, LEAGUE, 3], [2003, 130, HARBOUR, LEAGUE, 1], [2004, 130, HARBOUR, LEAGUE, 2]] },
    { first: 'Tom', second: 'Hartley', club: BURY, finishes: [[2002, 130, BURY, LEAGUE, 1], [2003, 130, BURY, LEAGUE, 2], [2004, 130, BURY, LEAGUE, 1]] }],
  tables: [[HARBOUR, 3, 1, 2], [BURY, 1, 2, 1], [YORK, 2, 3, 3]].flatMap(([club, ...places]) => places.map((pos, i) => [2001 + i, LEAGUE, club, pos, 4, 4 - pos, 0, pos, 9 - pos, 4, 3 * (4 - pos)])),
  matches: [2001, 2002, 2003].flatMap((y) => [[LEAGUE, HARBOUR, BURY, 2, 1, y, 300], [LEAGUE, YORK, HARBOUR, 0, 0, y + 1, 60]]),
  players: [{ first: 'Per', second: 'Holm', records: [2001, 2002, 2003].map((y) => [y, HARBOUR, 0, 40, 8, 290, 3]) }] });
const LAPTOP = { viewport: { width: 1280, height: 800 } }, PHONE = devices['iPhone 15'];
const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/\u2060/g, '').replace(/[ \u00a0]+/g, ' ');
const focused = (p) => p.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 10000 }).then(() => true, () => false);
// The text at a place once it says what is expected, else what it says after ten seconds: a view is there a moment before its words.
// The open question (ask.ts), by the name a screen reader gives it: its words come some milliseconds after its buttons.
// '' once it is there, else what is there in its place.
const asked = async (p, name) => {
  try { await p.getByRole('alertdialog', { name, exact: true }).waitFor({ timeout: 10000 }); return ''; } catch { /* said below */ }
  const seen = await p.getByRole('alertdialog').evaluateAll((all) => all.map((e) => document.getElementById(e.getAttribute('aria-labelledby'))?.textContent ?? '(no name)'));
  return `the question's title: ${seen.length ? seen.map((x) => JSON.stringify(x)).join(', ') : 'no alertdialog is open'}`;
};
const says = async (p, at, re) => { let x = ''; for (let i = 0; i < 100; i++) { x = await text(p, at); if (re.test(x)) break; await p.waitForTimeout(100); } return x; };
// Wider than its window: the panel, or something in it that sticks out, once it has settled.
const sideways = async (p) => { let out = []; for (let i = 0; i < 10; i++) { out = await wider(p); if (!out.length) break; await p.waitForTimeout(100); } return out; };
const wider = (p) => p.evaluate(() => {
  const box = document.querySelector('#saves .dlg-body'), edge = box.getBoundingClientRect().right + 1;
  const out = [...document.querySelectorAll('#careers *')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`);
  return [...(box.scrollWidth > box.clientWidth + 1 ? [`the panel by ${box.scrollWidth - box.clientWidth}`] : []), ...out.slice(0, 4)];
});
const logOf = (p) => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
const inPage = async (dev, opts, fn) => {
  const ctx = await browser.newContext(dev);
  try {
    const o = await openPage(site, ctx, opts);
    await fn({ ctx, ...o });
    // The page's log is in #log (a report's), not on the console: a screen's own error is there.
    const wrong = [...o.errors, ...(await logOf(o.p)).split('\n').filter((l) => /a screen's error/.test(l))];
    check(`${opts.label}: no error on the page`, wrong.length === 0, wrong.join('\n'));
  } catch (e) { check(`${opts.label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await ctx.close(); }
};

const legend = () => { const made = madeUp(), cloud = cloudOf(); return inPage(LAPTOP, { label: 'Club Legend', made, cloud }, async ({ ctx, p }) => {
  const sent = [];
  ctx.on('request', (r) => { if (r.postData()) sent.push(r.postData()); });
  await openTab(p);
  check('Club Legend: the tab Careers with the badge', (await text(p, '#careers .early-badge')) === 'Early access' && (await p.getAttribute('#tab-careers', 'aria-selected')) === 'true');
  const names = await p.locator('#careers .who').allInnerTexts();
  check('the careers, the one played last first', names.join('|') === 'Tom Hartley|Anna Lindqvist|Tom Hartley', names);
  const row = await text(p, '#careers .car >> nth=0');
  check('a career in the list: clubs, seasons, trophies and its save', /Leeds United 2001–2007, Real Betis 2008–2010/.test(row) && /8 seasons · 2 titles · 4 cups/.test(row) && /Leeds 2010-07-02\.sav/.test(row), row);
  check('a career whose save is gone says so', /Its save is not on this device\. The diary keeps this career\./.test(await text(p, '#careers .car >> nth=1')));

  await openCareer(p, made.tom.rec.id);
  check('a career opens with the focus on its name', (await focused(p)) === 'big', await focused(p));
  await p.waitForSelector('cd-career .cab').catch(() => {});                 // the pictures of the trophies come a moment later
  const nums = await says(p, 'cd-career .nums', /defeats/);
  check('its totals', /8\s*seasons\s*2\s*titles\s*4\s*cups\s*▾\s*230\s*wins\s*78\s*draws\s*107\s*defeats/.test(nums), nums);
  const s = await text(p, '#careers .sea >> nth=2');
  check('a season: place, club, titles, results, scorer, signing', ['2006/07', '1st, English Premier Division · Leeds United', '38 won, 7 drawn, 11 lost', 'Top scorer: Luis Amaro, 24 league goals', 'Biggest signing: Rui Falcão, £18.0m'].every((x) => s.includes(x)), s);
  check('a year without a club is in its place', (await text(p, '#careers .gap')) === '2007/08: no season finished at a club.');

  // The trophies: pictures with their names for a screen reader, and in a bubble for the mouse, the keyboard and a tap.
  const names7 = () => p.locator('#careers .sea >> nth=2').locator('.won .cup').evaluateAll((bs) => bs.map((b) => `${b.getAttribute('aria-label')}${b.querySelector('img')?.naturalWidth ? '' : ' (no picture)'}`));
  check('a season\'s trophies are pictures, each with its name', await until(p, () => document.querySelectorAll('#careers .sea .won img').length === 6) && (await names7()).join('|') === 'Champions: English Premier Division|European Champions Cup', await names7());
  const places = await p.locator('cd-career cd-strip b').evaluateAll((bs) => bs.map((b) => (b.querySelector('img') ? 'trophy' : b.textContent)));
  check('the strip: the places, the league\'s trophy for champions', places.join(' ') === '5 3 4 2 trophy trophy – 9 4', places);
  const tops = await p.locator('cd-career .top').evaluateAll((bs) => bs.map((b) => `${b.getAttribute('aria-label')} ${b.textContent}`));
  check('on top the four most important trophies, each with how often', tops.join('|') === 'European Champions Cup, 1 time ×1|English Premier Division, 2 times ×2|Spanish Cup, 1 time ×1|English FA Cup, 1 time ×1', tops);
  const bubble = () => p.locator('.cd-tip').allInnerTexts().then((l) => l.join('|')), cup = p.locator('#careers .sea .won .cup').first();
  await p.locator('cd-career cd-strip b').nth(5).hover();
  check('the mouse over a box of the strip: season, league, place', (await bubble()) === '2006/07: English Premier Division, 1st', await bubble());
  await p.locator('cd-career .big').hover();
  check('and away from it: nothing', (await bubble()) === '');
  await cup.hover();
  check('the mouse over a trophy: its name', (await bubble()) === 'Spanish Cup', await bubble());
  await p.keyboard.press('Escape');
  check('Escape closes the bubble, not Saved games', (await bubble()) === '' && await p.evaluate(() => document.querySelector('#saves').open));
  await p.focus('#cd-tab-seasons');
  for (let i = 0; i < 12 && !(await bubble()); i++) await p.keyboard.press('Tab');
  check('the keyboard on a trophy: its name', (await bubble()) === 'Spanish Cup' && (await focused(p)) === 'cup', [await bubble(), await focused(p)]);
  await p.locator('cd-career .cab').click();
  await p.waitForSelector('#cd-cabinet').catch(() => {});
  const shelves = await p.locator('#cd-cabinet .cup').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')));
  check('the titles and cups open the trophy cabinet, the most important first', shelves.join('|') === 'European Champions Cup, 1 time|English Premier Division, 2 times|Spanish Cup, 1 time|English FA Cup, 1 time|English League Cup, 1 time', shelves);
  await p.locator('cd-career .cab').click();
  check('and close it', await until(p, () => !document.querySelector('#cd-cabinet')));

  // The tabs in the career are its own: the arrows don't leave Careers.
  await p.focus('#cd-tab-seasons');
  await p.keyboard.press('ArrowRight');
  check('the arrow goes to the Timeline', await until(p, () => document.activeElement.id === 'cd-tab-timeline'));
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('cd-hall li');
  check('the arrows go between Seasons, Timeline and Hall of fame, and Saved games stays on Careers', (await focused(p)) === 'cd-tab-hall' && (await p.getAttribute('#saves', 'data-tab')) === 'careers' && await p.locator('cd-hall').isVisible());
  const hall = await says(p, 'cd-hall', /\d/);
  check('the hall of fame: games, goals and ratings', /Most league games\s*1?\s*Mats Ekberg\s*Leeds United\s*176/i.test(hall) && /Most league goals/i.test(hall) && /Best average rating/i.test(hall), hall.slice(0, 200));
  await p.keyboard.press('Home');

  // A note: a draft while it is typed, kept by each way out, sent by none.
  const half = 'Half a thought about <b>Bury</b>', at = p.locator('#careers .sea').nth(0);
  await at.locator('cd-note .link').click();
  await until(p, () => document.activeElement?.tagName === 'TEXTAREA');
  await p.keyboard.type(half);
  for (let i = 0; i < 3; i++) await p.keyboard.press('Escape');
  check('three Escapes close Saved games', await until(p, () => !document.querySelector('#saves[open]')));
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  check('the half-written note is there again', (await at.locator('textarea').inputValue()) === half);
  await p.reload();
  await toGame(p);
  await writeSaves(p, made);
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  check('and after a reload', (await at.locator('textarea').inputValue()) === half && /Not saved yet\. Kept in this browser\./.test(await text(p, '#careers .sea >> nth=0')));
  check('no request held it', !sent.some((b) => b.includes('Half a thought')));
  await at.getByRole('button', { name: 'Save note' }).click();
  check('Save note keeps it, <b> as the text it is, the focus on Edit note', await until(p, () => document.querySelector('#careers .sea cd-note .text')?.textContent === 'Half a thought about <b>Bury</b>' && document.activeElement?.textContent === 'Edit note'));
  await p.waitForTimeout(300);
  await p.reload();
  await toGame(p);
  await writeSaves(p, made);
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  check('a saved note is there after a reload', (await at.locator('.text').innerText()) === half && (await at.locator('textarea').count()) === 0);

  // The picture.
  await p.click('#cd-share');
  await p.waitForSelector('cd-picture canvas');
  const drawn = await p.evaluate(() => { const c = document.querySelector('cd-picture canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; return new Set(Array.from({ length: 400 }, (_, i) => d[i * 7919 * 4 % d.length])).size; });
  const post = await says(p, 'cd-picture .post', /\S/);
  check('the picture is drawn, and its text has no note', drawn > 5 && /^🏆 2 titles and 4 cups in 8 seasons: Tom Hartley at Leeds United and Real Betis\./.test(post) && !/thought/.test(post), post);
  await p.click('cd-picture .back .link');
  check('back from the picture, the focus on Share', await until(p, () => document.activeElement?.id === 'cd-share'));
  await p.click('cd-career .back .link');
  check('back to the list, the focus on the career it was', await until(p, (id) => document.activeElement?.id === `cd-open-${id}`, made.tom.rec.id), await focused(p));

  // Two versions, a note of another device.
  await openCareer(p, made.again.rec.id);
  await p.click('cd-career .version button');
  await until(p, () => document.querySelectorAll('[role=menuitemradio]').length === 2);
  check('the versions of a career, the shown one marked', (await p.locator('[role=menuitemradio]').count()) === 2 && (await p.locator('[role=menuitemradio][aria-checked=true]').count()) === 1);
  await p.locator('[role=menuitemradio][aria-checked=false]').click();
  check('another version is chosen, and its unread signings say so', await until(p, () => /not certain/.test(document.querySelector('#cd-seasons')?.textContent)), await text(p, '#cd-seasons'));
  await p.click('cd-career .back .link');

  // Removing one.
  await p.locator('#careers .car').nth(1).locator('.dots').click();
  await p.click('.mat-mdc-menu-item');
  const question = await asked(p, 'Remove this career from the diary?');
  check('removing asks first', question === '', question);
  await p.click('#cm-ask-no');
  check('Keep it keeps it', (await p.locator('#careers .car').count()) === 3);
  await p.waitForSelector('cm-ask', { state: 'detached' });
  await p.locator('#careers .car').nth(1).locator('.dots').click();
  await p.click('.mat-mdc-menu-item');
  await p.click('#cm-ask-yes');
  check('Remove from the diary takes it off the list', await until(p, () => document.querySelectorAll('#careers .car').length === 2));
  check('and out of the account, but for its code', await (async () => { for (let i = 0; i < 40; i++) { const x = cloud.kept.get(made.anna.rec.id); if (x && !JSON.stringify(x).includes('Lindqvist')) return true; await p.waitForTimeout(100); } return false; })());
  await p.reload();
  await toGame(p);
  await writeSaves(p, made);
  await openTab(p);
  await p.waitForTimeout(500);
  check('it stays removed after a reload and a new look', (await p.locator('#careers .car').count()) === 2 && !(await text(p, '#careers')).includes('Lindqvist'));
}); };

const locked = (who, signIn) => inPage(LAPTOP, { label: `locked, ${who}`, who, made: madeUp(), saves: { 'Harbour 2003.sav': real } }, async ({ p, asked }) => {
  const had = await keysOf(p);
  await p.click('#saves-open');
  await p.click('#tab-careers');
  await p.waitForSelector('#careers .early-locked');
  const said = await says(p, '#careers', /your own notes/);
  check(`${who}, below Club Legend: the locked line and what it is`, /Club Legends have it now/.test(said) && /titles and cups, your best players, your own notes/.test(said) && (await p.locator('#careers [data-early-signin]').count()) === (signIn ? 1 : 0), said);
  await p.waitForTimeout(800);
  check(`${who}: no career is shown, nothing is asked of the server, no save is read`, !/Hartley/.test(said) && asked.length === 0 && had.length > 0 && (await keysOf(p)).join() === had.join(), [...asked, ...had, '->', ...await keysOf(p)]);
});

const open = () => inPage(LAPTOP, { label: 'open to all', who: 'openOut', made: madeUp() }, async ({ p, asked }) => {
  await openTab(p);
  await p.waitForSelector('#careers .cd-box');
  check('open to all: the careers of a guest, no badge', (await p.locator('#careers .car').count()) === 3 && (await p.locator('#careers .early-badge').count()) === 0);
  check('a guest is told the diary is only in this browser, with Sign in', /only in this browser/.test(await says(p, '#careers .cd-box', /only in this browser/)) && await p.getByRole('button', { name: 'Sign in' }).last().isVisible());
  check('and nothing of a guest is asked of the server', asked.length === 0, asked);
});

const save = () => inPage(LAPTOP, { label: 'a real save', saves: { 'Harbour 2003.sav': real } }, async ({ p }) => {
  await openTab(p);
  check('nothing yet, then the career of a save in the list', await until(p, () => document.querySelector('#careers')?.textContent.includes('Anna Testa')), await text(p, '#careers'));
  await openAnna(p);
  check('its seasons, read with their players', await until(p, () => document.querySelectorAll('#careers .sea').length === 3 && /Top scorer: \w/.test(document.querySelector('#careers')?.textContent)), `${await text(p, '#careers')} ${(await logOf(p)).split('\n').filter((l) => /diary/.test(l)).join(' | ')}`);
  const year = (await p.locator('#careers .year').nth(1).innerText()).trim(), club = (await p.locator('#careers .fin').nth(1).innerText()).split(' · ')[1];
  await p.locator('#careers .sea').nth(1).locator('.review').click();
  await p.waitForSelector('#review[open] .rv-big');
  check('Season review opens on that season', (await text(p, '#review .rv-big')) === `${club} ${year}` && /Anna Testa/.test(await text(p, '#review')), `${await text(p, '#review .rv-big')}, wanted ${club} ${year}`);
  await p.keyboard.press('Escape');
  check('and closes to the same career', await until(p, () => !document.querySelector('#review[open]')) && await p.locator('#careers .sea').count() === 3);
  let asked = '';
  p.on('dialog', (d) => { asked = d.message(); d.accept(); });
  await p.click('#tab-saves');
  check('another tab ends the screen', (await p.locator('#careers .cm-app').count()) === 0);
  await p.click('#saves-list tr:has-text("Harbour 2003.sav") button[data-more]');
  await p.click('#saves-list tr:has-text("Harbour 2003.sav") button[data-delete]');
  await until(p, () => !document.querySelector('#saves-list')?.textContent.includes('Harbour 2003.sav'));
  check('Delete of its save says the career stays', /Its career stays in Careers/.test(asked) && !/only a part|not read/.test(asked), asked);
  await p.click('#tab-careers');
  check('and it does', await until(p, () => /Anna Testa[\s\S]*Its save is not on this device/.test(document.querySelector('#careers')?.innerText)), await text(p, '#careers'));
});

const openAnna = (p) => p.locator('#careers .car', { hasText: 'Anna Testa' }).locator('.act button').first().click();
const empty = () => inPage(PHONE, { label: 'nothing yet', cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  check('nothing yet: when a career comes in', await until(p, () => /No careers yet[\s\S]*when its first season ends/.test(document.querySelector('#careers')?.innerText)), await text(p, '#careers'));
});

// Argentina in January: the season is over, but the game writes its final table only in May. Not in Careers yet, and both say so.
const january = await builtSave({ ...halves({ pos: [3] }), tables: [], date: [2002, 13] });
const waiting = () => inPage(PHONE, { label: 'a season without its final table', stored: true, saves: { 'January.sav': january } }, async ({ p }) => {
  let asked = '';
  p.on('dialog', (d) => { asked = d.message(); d.dismiss(); });
  await openTab(p);
  check('its career is not there yet: the empty screen says when it comes', await until(p, () => /No careers yet[\s\S]*the game has written the final table/.test(document.querySelector('#careers')?.innerText)), await text(p, '#careers'));
  await p.click('#tab-saves');
  await p.click('#saves-list tr:has-text("January.sav") button[data-more]');
  await p.click('#saves-list tr:has-text("January.sav") button[data-delete]');
  check('and Delete says which season goes with the save', await (async () => { for (let i = 0; i < 50 && !asked; i++) await p.waitForTimeout(100); return /final table of 2001\/02 yet.*goes with the save/.test(asked) && !/stays in Careers/.test(asked); })(), asked);
});

const phone = () => inPage(PHONE, { label: 'iPhone, a real save', stored: true, saves: { 'Harbour 2003.sav': real }, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await until(p, () => document.querySelector('#careers')?.textContent.includes('Anna Testa'));
  await openAnna(p);
  check('iPhone with the game running: asked before the heavy read', await until(p, () => /Read this career's results and players\?\s*Save your game first/.test(document.querySelector('#careers .cd-box')?.innerText)) && /not read yet/.test(await text(p, '#careers')), await text(p, '#careers'));
  await p.getByRole('button', { name: 'Read them' }).click();
  check('and read after the yes', await until(p, () => /Top scorer: \w/.test(document.querySelector('#careers')?.textContent) && !document.querySelector('#careers .cd-box')), await text(p, '#careers'));
});

// A phone: the whole panel scrolls, the tabs with it, and Close stays; with the on-screen keyboard open (made up here: the
// visible part gets smaller, the page does not) Save note is above it, for the last season too.
const typing = () => { const made = madeUp(); return inPage(PHONE, { label: 'iPhone, a note', made, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  const at = await p.evaluate(() => { const d = document.getElementById('saves'), y = (s) => d.querySelector(s).getBoundingClientRect(); d.scrollTo(0, 400);
    return { tabs: y('.tabs').bottom, name: y('cd-career .big').top, dialog: d.getBoundingClientRect().top, close: y('#saves-close').bottom, high: innerHeight }; });
  check('iPhone: the whole panel scrolls: the tabs go, the name and Close stay', at.tabs < 0 && at.name >= at.dialog && at.name < at.dialog + 60 && at.close < at.high, at);
  await p.locator('#careers cd-note').last().locator('.link').click();
  await p.waitForSelector('#careers textarea:focus');
  const keyboard = (px) => p.evaluate((k) => { Object.defineProperty(window.visualViewport, 'height', { get: () => innerHeight - k, configurable: true }); window.visualViewport.dispatchEvent(new Event('resize')); }, px);
  await keyboard(336);
  const save = await p.evaluate(() => { const r = document.querySelector('#careers cd-note .primary').getBoundingClientRect(), hit = document.elementFromPoint(r.left + 10, r.top + r.height / 2); return { bottom: r.bottom, keyboard: visualViewport.height, seen: hit?.closest('button')?.className }; });
  check('iPhone with the keyboard open: Save note is above it and in view', save.bottom <= save.keyboard && save.seen === 'primary', save);
  await p.locator('#careers textarea').fill('Typed on a phone.');
  await p.locator('#careers cd-note .primary').click();
  await keyboard(0);
  check('the note is saved, and the panel is its old size', await until(p, () => /Typed on a phone\./.test(document.querySelector('#careers').textContent) && !document.querySelector('#careers textarea') && !document.getElementById('saves').style.maxHeight), await text(p, '#careers'));
}); };

// A phone: a tap shows a trophy's name, the next one closes it; without the file of the pictures the names are there in words.
// The click of a tap says mouse, as in Safari and every browser on an iPhone (WebKit bug 282988).
const tapped = () => { const made = madeUp(); return inPage(PHONE, { label: 'iPhone, trophies', made, cloud: cloudOf() }, async ({ ctx, p }) => {
  const likeSafari = () => { const { get } = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerType'); Object.defineProperty(PointerEvent.prototype, 'pointerType', { configurable: true, get() { return this.type === 'click' ? 'mouse' : get.call(this); } }); };
  await ctx.addInitScript(likeSafari);
  await p.evaluate(likeSafari);
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  await p.waitForSelector('#careers .won .cup img');
  const cup = p.locator('#careers .won .cup').first(), box = await cup.boundingBox(), said = () => p.locator('.cd-tip').allInnerTexts().then((l) => l.join('|'));
  check('iPhone: a trophy is large enough for a finger', box.width >= 44 && box.height >= 44, box);
  await cup.tap();
  const at = await p.locator('.cd-tip').boundingBox(), panel = await p.locator('#saves').boundingBox();
  const under = await p.evaluate(() => { const w = document.querySelector('#careers .won:has(.cup)'), x = (e) => e.getBoundingClientRect().left; return x(w.querySelector('img')) - x(w.parentElement.querySelector('.fin')); });
  check('iPhone: the first trophy stands under the words above it', Math.abs(under) <= 3, under);
  check('iPhone: a tap shows its name, under it and inside the panel', (await said()) === 'Spanish Cup' && at.y >= box.y + box.height && at.x >= panel.x && at.x + at.width <= panel.x + panel.width, [await said(), at, panel]);
  await p.locator('#careers .won .cup').nth(1).tap();
  check('iPhone: a tap on another shows that one only', (await said()) !== 'Spanish Cup' && !(await said()).includes('|'), await said());
  await p.locator('#careers .fin').first().tap();
  check('iPhone: a tap beside it closes it', (await said()) === '', await said());
  await p.locator('cd-career cd-strip b').first().tap();
  check('iPhone: a tap on the strip', (await said()) === '2001/02: English Premier Division, 5th', await said());
  const picture = async () => { await p.click('#cd-share'); await p.waitForSelector('cd-picture canvas'); await p.waitForTimeout(1200); return p.evaluate(() => document.querySelector('cd-picture canvas').toDataURL()); };
  const withThem = await picture();
  await ctx.route('**/trophyart*.js*', (r) => r.abort());
  await p.reload();
  await toGame(p);
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  check('without the pictures: the names in words, the place in the strip', await until(p, () => /Champions · European Champions Cup/.test(document.querySelector('#cd-seasons')?.textContent)) && /1/.test(await p.locator('cd-career cd-strip').innerText()) && (await p.locator('#careers .cup').count()) === 0, await text(p, '#cd-seasons'));
  const without = await picture();
  check('the picture to share has the trophies, and is drawn without their file too', withThem.length > 50000 && without.length > 50000 && withThem !== without, [withThem.length, without.length]);
}); };

// A career that won everything, on the narrowest phone: its first four trophies in one row, whole, a finger's size, each with
// its name at a tap, on its edge too; no strip of the same picture sixty times. The same row in the list.
const winning = (width) => { const made = madeUp(), all = winner(60); made.careers = [all.rec]; return inPage({ ...PHONE, viewport: { width, height: 568 } }, { label: `${width} px, everything won`, made, cloud: cloudOf() }, async ({ p }) => {
  const row = (at) => p.locator(`${at} .top`).evaluateAll((bs) => { const x = document.querySelector('#careers').getBoundingClientRect(); return bs.map((b) => { const r = b.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, h: r.height, w: r.width, whole: b.scrollWidth <= b.clientWidth && r.left >= x.left && r.right <= x.right, text: b.textContent }; }); });
  const good = (l) => l.length === 4 && l.every((b, i) => b.whole && b.h >= 44 && b.w >= 44 && b.text === '×60' && b.top === l[0].top && (!i || b.left >= l[i - 1].right));
  await openTab(p);
  await p.waitForSelector('#careers .car .top img');
  await p.addStyleTag({ content: '.top b { letter-spacing: .12em; }' });      // another machine's letters are a little wider
  check(`${width} px, the list: four trophies with ×60 in one row`, good(await row('#careers .car')), await row('#careers .car'));
  await openCareer(p, all.rec.id);
  const l = await row('cd-career');
  check(`${width} px, the career: four trophies with ×60 in one row, no strip`, good(l) && (await p.locator('cd-career cd-strip').count()) === 0 && (await sideways(p)).length === 0, l);
  const said = [];
  for (const b of l) { await p.touchscreen.tap(b.left + 2, b.top + 2); said.push(await p.locator('.cd-tip').innerText().catch(() => '')); }
  check(`${width} px: a tap on the edge of each: its name and how often`, said.join('|') === 'European Champions Cup, 60 times|English Premier Division, 60 times|Intercontinental Cup, 60 times|English FA Cup, 60 times', said);
}); };

// Forty careers with long names, sixty seasons, in the longest language too.
const many = (label, dev, lang) => { const made = madeUp({ many: 37 }), sixty = long(60); made.careers.push(sixty.rec); return inPage(dev, { label, made, lang, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await until(p, () => document.querySelectorAll('#careers .car').length === 41);      // drawn a few at a time
  check(`${label}: forty careers and one, nothing sticks out`, (await p.locator('#careers .car').count()) === 41 && (await sideways(p)).length === 0, await sideways(p));
  const small = await p.$$eval('#careers .car button', (bs) => bs.map((b) => b.getBoundingClientRect()).filter((r) => r.height < 32 || r.width < 32).length);
  check(`${label}: its buttons are large enough`, small === 0, small);
  await openCareer(p, sixty.rec.id);
  const wide = await widerBold(p), row = await look(p, '#careers .cd-views .views');
  check(`${label}: Seasons, Timeline and Hall of fame: the chosen one is bold, neither moves, no name is cut`, wide && row.tabs === 3 && row.bold && !row.moved.length && !row.cut.length && !row.uneven.length, { wide, ...row });
  check(`${label}: sixty seasons, nothing sticks out`, (await p.locator('#careers .sea').count()) === 60 && (await sideways(p)).length === 0, await sideways(p));
  await p.click('#cd-tab-hall');
  await p.waitForSelector('cd-hall li');
  check(`${label}: its hall of fame, nothing sticks out`, (await p.locator('cd-hall li').count()) > 3 && (await sideways(p)).length === 0, [await p.locator('cd-hall li').count(), ...await sideways(p)]);
  await p.click('#cd-share');
  await p.waitForSelector('cd-picture canvas');
  check(`${label}: its picture, nothing sticks out`, (await sideways(p)).length === 0, await sideways(p));
}); };

// Delete of a save (C314): on a phone with the game running its career is not read by itself, and the question says so.
const phoneDelete = () => inPage(PHONE, { label: 'iPhone, Delete of a save', stored: true, saves: { 'Harbour 2003.sav': real }, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await until(p, () => document.querySelector('#careers')?.textContent.includes('Anna Testa'));
  check('iPhone: the list says that results and players are not kept yet', !/save is not on this device/.test(await text(p, '#careers')) && await until(p, () => /Open it once to keep its results and players too\./.test(document.querySelector('#careers').textContent)), await text(p, '#careers'));
  const ask = async () => { let asked = ''; p.once('dialog', (d) => { asked = d.message(); d.dismiss(); }); await p.click('#tab-saves'); await p.click('#saves-list tr:has-text("Harbour 2003.sav") button[data-more]');
    await p.click('#saves-list tr:has-text("Harbour 2003.sav") button[data-delete]'); for (let i = 0; i < 100 && !asked; i++) await p.waitForTimeout(100); return asked; };
  const before = await ask();
  check('iPhone: Delete says what goes with the save, and how to keep it', /only a part of its career: .* 6 seasons .*open the career in Careers first\./.test(before) && !/stays in Careers/.test(before), before);
  await p.click('#tab-careers');
  for (const who of ['Anna Testa', 'Tom Hartley']) {
    await p.locator('#careers .car', { hasText: who }).locator('.act button').first().click();
    await p.getByRole('button', { name: 'Read them' }).click();
    await until(p, () => !document.querySelector('#careers .cd-box') && !/not read yet/.test(document.querySelector('#careers')?.textContent));
    await p.click('cd-career .back .link');
  }
  const after = await ask();
  check('iPhone: once read, its career stays', /Its career stays in Careers/.test(after) && !/only a part/.test(after), after);
});

// A save that can't be read, and a browser with no room left (C315, C316).
const trouble = () => { const made = madeUp(); made.careers[0] = removed(made.tom.rec); return inPage(LAPTOP, { label: 'trouble', made, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await until(p, () => document.querySelectorAll('#careers .car').length === 2 && !document.querySelector('.cd-looking'));
  await p.getByRole('button', { name: 'Bring back a career…' }).click();
  await p.locator('.cd-gone button').first().click();
  check('bringing back from a save that can not be read says so', await until(p, () => /could not be read/.test(document.querySelector('.cd-back-again ~ .cd-warn')?.textContent ?? '')), await text(p, '#careers'));
  check('and leaves no nameless career, but the way to try again', (await p.locator('#careers .car').count()) === 2 && (await p.locator('.cd-gone').count()) === 1 && (await p.locator('#careers .who').allInnerTexts()).every((x) => x.trim()));
  await openCareer(p, made.anna.rec.id);
  await p.evaluate(() => { const was = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (window.__noRoom) throw new DOMException('full', 'QuotaExceededError'); return was.apply(this, a); }; window.__noRoom = true; });
  const sea = p.locator('#careers .sea').first();
  await sea.locator('cd-note .link').click();
  await sea.locator('textarea').fill('Nowhere to go');
  check('no room in the browser: the note is not said to be kept', await until(p, () => /storage is full, so this note is not kept/.test(document.querySelector('#careers .sea').textContent)) && !/Kept in this browser/.test(await text(p, '#careers .sea >> nth=0')), await text(p, '#careers .sea >> nth=0'));
  await sea.getByRole('button', { name: 'Save note' }).click();
  await p.waitForTimeout(300);
  check('Save note keeps the text in the box', (await sea.locator('textarea').inputValue()) === 'Nowhere to go');
  await p.evaluate(() => { window.__noRoom = false; });
  await sea.getByRole('button', { name: 'Save note' }).click();
  check('and it is saved once there is room', await until(p, () => document.querySelector('#careers .sea cd-note .text')?.textContent === 'Nowhere to go'));
}); };

// Delete account in every state of the page (C313): before the game's files are there, beside a tab that has the game, after
// a start that failed. Nothing of the account's diary stays in the browser, another player's does.
const keysOf = (p) => p.evaluate(() => new Promise((done) => { const r = indexedDB.open('cm0102-diary'); r.onsuccess = () => { const t = r.result.transaction(['careers', 'looked', 'drafts']), out = [];
  for (const s of ['careers', 'looked', 'drafts']) t.objectStore(s).getAllKeys().onsuccess = (e) => out.push(...e.target.result); t.oncomplete = () => { r.result.close(); done(out); }; }; }));
const deleteAccount = async (ctx, p) => {
  await ctx.unroute('**/api/me');
  let there = true;
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(there ? ME.legend : ME.out) }));
  await ctx.route('**/api/account', (r) => { there = false; return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.evaluate(() => document.getElementById('account-open').click());
  await p.evaluate(() => { document.getElementById('account-delete').click(); document.getElementById('delete-confirm').click(); });
  return until(p, () => /Your account and its cloud saves are deleted/.test(document.getElementById('account-note').textContent));
};
const deleted = (how) => { const made = madeUp(); return inPage(LAPTOP, { label: `Delete account, ${how}`, made, cloud: cloudOf(), drafts: { [`${made.tom.rec.id}/${made.tom.keys[0]}`]: { t: 'half', at: 1, base: 0 } } }, async ({ ctx, p }) => {
  await until(p, () => localStorage.getItem('cm0102-diary-who') === 'acc-1');
  const had = await keysOf(p);
  let q = p;
  if (how === 'the game in another tab') q = await ctx.newPage(); else await p.goto('about:blank');
  if (how === 'at the start box') await ctx.route('**/files.json', () => {});                  // the game's files never come
  if (how === 'a start that failed') await ctx.route('**/files.json', (r) => r.abort());
  await q.goto(site.BASE);
  await until(q, () => document.getElementById('account-open')?.hidden === false && document.getElementById('account-open').textContent.trim() !== 'Sign in');
  if (how === 'the game in another tab') await until(q, () => /open in another tab/i.test(document.body.innerText));
  check(`Delete account, ${how}: no diary on this page, one in the browser`, (await q.evaluate(() => !window.__fake)) && had.some((k) => k.startsWith('acc-1/')), had);
  check(`Delete account, ${how}: it says that it is done`, await deleteAccount(ctx, q), await text(q, '#account-note'));
  if (q !== p) { await writeSaves(p, null, { 'Harbour 2003.sav': real }).catch(() => {}); await p.evaluate(() => document.getElementById('saves-open').click()); await p.click('#tab-careers'); await p.waitForTimeout(1500); }
  const left = await keysOf(q);
  check(`Delete account, ${how}: nothing of its diary is left`, !left.some((k) => k === 'acc-1' || k.startsWith('acc-1/')) && !(await q.evaluate(() => Object.values({ ...localStorage }).includes('acc-1') || localStorage.getItem('cm0102-diary-gone'))), left);
}); };

// The same with the game running, in a browser that refuses to erase at that moment: tried again at the next visit (C318).
const refused = () => inPage(LAPTOP, { label: 'Delete account, the browser refuses', made: madeUp(), cloud: cloudOf() }, async ({ ctx, p }) => {
  await until(p, () => localStorage.getItem('cm0102-diary-who') === 'acc-1');
  await p.evaluate(() => { IDBObjectStore.prototype.delete = () => { throw new DOMException('refused', 'UnknownError'); }; });
  check('Delete account, the browser refuses: the game runs, and it says that it is done', (await p.evaluate(() => Boolean(window.__fake))) && await deleteAccount(ctx, p), await text(p, '#account-note'));
  check('Delete account, the browser refuses: noted for the next visit, and in the log', await until(p, () => /acc-1/.test(localStorage.getItem('cm0102-diary-gone'))) && (await keysOf(p)).some((k) => k.startsWith('acc-1/')) && await until(p, () => /deleted account's is not erased yet/.test(document.getElementById('log').textContent)), await keysOf(p));
  await p.goto(site.BASE);
  await until(p, () => !localStorage.getItem('cm0102-diary-gone'));
  const left = await keysOf(p);
  check('Delete account, the browser refuses: the next visit erases it', !left.some((k) => k === 'acc-1' || k.startsWith('acc-1/')) && !(await p.evaluate(() => localStorage.getItem('cm0102-diary-gone'))), left);
});

// Two finishes in one season, each at another club: two seasons, and each button opens its own club's.
const twoClubs = await builtSave({ date: [2003, 200], clubs: ['Harbour City', 'Bury', 'York City'], comps: [[LEAGUE, 'English Second Division'], [LEAGUE + 1, 'Spanish First Division']],
  managers: [{ first: 'Anna', second: 'Testa', club: BURY, finishes: [[2002, 125, HARBOUR, LEAGUE, 3], [2002, 131, BURY, LEAGUE + 1, 2], [2003, 130, BURY, LEAGUE + 1, 1]] }],
  tables: [[2001, LEAGUE, HARBOUR, 3, 2, 0, 1, 1, 1, 3, 1], [2001, LEAGUE + 1, BURY, 2, 2, 1, 1, 0, 3, 1, 4], [2002, LEAGUE + 1, BURY, 1, 2, 2, 0, 0, 4, 0, 6]],
  matches: [[LEAGUE, HARBOUR, YORK, 0, 2, 2001, 300], [LEAGUE + 1, BURY, YORK, 3, 1, 2001, 301], [LEAGUE + 1, BURY, YORK, 4, 0, 2002, 300]] });
const two = () => inPage(LAPTOP, { label: 'two clubs in one season', saves: { 'Two clubs.sav': twoClubs } }, async ({ p }) => {
  await openTab(p);
  await openAnna(p);
  await until(p, () => document.querySelectorAll('#careers .sea .review').length === 3);
  const rows = await p.locator('#careers .sea').evaluateAll((l) => l.map((s) => `${s.querySelector('.fin').textContent.split(' · ')[1].trim()} ${s.querySelector('.year').textContent.trim()}`)), opened = [];
  check('both seasons of one year are there', rows.length === 3 && rows.filter((r) => r.endsWith('2001/02')).length === 2, rows);
  for (let i = 0; i < rows.length; i++) {
    await p.locator('#careers .sea').nth(i).locator('.review').click();
    await p.waitForSelector('#review[open] .rv-big');
    opened.push((await text(p, '#review .rv-big')).trim());
    await p.keyboard.press('Escape');
    await until(p, () => !document.querySelector('#review[open]'));
  }
  check('and each button opens its own club\'s season', opened.length === 3 && opened.join() === rows.join(), { rows, opened, log: (await logOf(p)).split('\n').filter((l) => /review/.test(l)) });
  // The same from the save's own row: Season review's list.
  await p.click('#tab-saves');
  await p.click('#saves-list tr:has-text("Two clubs.sav") button[data-more]');
  await p.locator('#saves-list tr:has-text("Two clubs.sav") button', { hasText: 'Season review' }).click();
  await p.waitForSelector('#review[open] [data-review-year]');
  const clubs = [];
  for (let i = 0; i < 3; i++) {
    await p.locator('#review [data-review-year]').nth(i).click();
    await p.waitForSelector('#review .rv-big');
    clubs.push((await text(p, '#review .rv-big')).trim());
    await p.locator('#review [data-review-back]').first().click();
    await p.waitForSelector('#review [data-review-year]');
  }
  check('Season review\'s own list too', clubs.slice().sort().join() === rows.slice().sort().join(), clubs);
});

// Brazil: a state championship by May and the national league to November, both of one year (C279). Each button opens its own.
const STATE = 83, NATIONAL = 84;
const brazilian = await builtSave({ date: [2003, 200], clubs: [['Harbour City', 1], ['Bury', 1], ['York City', 1]], comps: [[STATE, 'Campeonato Paraense', 1], [NATIONAL, 'Campeonato Brasileiro', 1]], nations: ['England', 'Brazil'],
  managers: [{ first: 'Anna', second: 'Testa', club: HARBOUR, finishes: [[2002, 130, HARBOUR, STATE, 1], [2002, 311, HARBOUR, NATIONAL, 3], [2003, 130, HARBOUR, STATE, 2]] }],
  tables: [[2002, STATE, [1, 2, 3]], [2002, NATIONAL, [3, 1, 2]], [2003, STATE, [2, 1, 3]]].flatMap(([y, comp, places]) => places.map((pos, club) => [y, comp, club, pos, 4, 4 - pos, 0, pos, 9 - pos, 4, 3 * (4 - pos)])),
  matches: [[STATE, HARBOUR, BURY, 2, 0, 2002, 110], [NATIONAL, HARBOUR, YORK, 1, 0, 2002, 300], [STATE, HARBOUR, BURY, 3, 0, 2003, 110]] });
const twoLeagues = () => inPage(LAPTOP, { label: 'two leagues of one year', saves: { 'Brazil.sav': brazilian } }, async ({ p }) => {
  await openTab(p);
  await openAnna(p);
  await until(p, () => document.querySelectorAll('#careers .sea .review').length === 3);
  const rows = await p.locator('#careers .sea .fin').allInnerTexts(), opened = [];
  for (let i = 0; i < await p.locator('#careers .sea .review').count(); i++) {
    await p.locator('#careers .sea').nth(i).locator('.review').click();
    await p.waitForSelector('#review[open] .rv-big');
    opened.push(await text(p, '#review'));
    await p.keyboard.press('Escape');
    await until(p, () => !document.querySelector('#review[open]'));
  }
  const want = [['Campeonato Paraense', '3–0'], ['Campeonato Brasileiro', '1–0'], ['Campeonato Paraense', '2–0']];
  check('Brazil: both championships of a year have their button, and it opens that league\'s season', opened.length === 3
    && want.every(([comp, score], i) => rows[i].includes(comp) && opened[i].includes(comp) && opened[i].replace(/[-:]/g, '–').includes(score)), { rows, opened: opened.map((x) => x.slice(0, 300)) });
});

// A season has one name everywhere: "2002" where the league is of one calendar year, else "2001/02". Careers beside Season review,
// its list, its page and its picture, for each country.
const league = async (nation, finishes) => builtSave({ date: [2003, 200], clubs: [['Harbour City', 1], ['Bury', 1], ['York City', 1]], comps: [[NATIONAL, 'First League', 1]], nations: ['Wales', nation],
  managers: [{ first: 'Anna', second: 'Testa', club: HARBOUR, finishes: finishes.map(([year, day, pos]) => [year, day, HARBOUR, NATIONAL, pos]) }],
  tables: finishes.flatMap(([year, day, pos]) => [[pos, pos === 1 ? 2 : 1, 3]].flatMap((places) => places.map((x, club) => [day < 170 ? year - 1 : year, NATIONAL, club, x, 4, 4 - x, 0, x, 9 - x, 4, 3 * (4 - x)]))),
  matches: finishes.map(([year, day]) => [NATIONAL, HARBOUR, BURY, 2, 0, year, day - 20]) });
const names = async () => {
  for (const [country, save, want, running] of [['Brazil', brazilian, ['2003', '2002', '2002'], null], ['Sweden', await league('Sweden', [[2001, 313, 1], [2002, 314, 2]]), ['2002', '2001'], '2003'],
    ['England', await league('England', [[2002, 131, 1], [2003, 131, 2]]), ['2002/03', '2001/02'], '2003/04']]) {
    await inPage(LAPTOP, { label: `the names of the seasons, ${country}`, saves: { 'Names.sav': save } }, async ({ p }) => {
      await openTab(p);
      await openAnna(p);
      await until(p, (n) => document.querySelectorAll('#careers .sea .review').length === n, want.length);
      const careers = (await p.locator('#careers .sea .year').allInnerTexts()).map((x) => x.trim()), review = [], strip = await p.locator('#careers cd-strip').first().getAttribute('aria-label');
      for (let i = 0; i < want.length; i++) {
        await p.locator('#careers .sea').nth(i).locator('.review').click();
        await p.waitForSelector('#review[open] .rv-big');
        review.push((await text(p, '#review .rv-big')).trim());
        await p.keyboard.press('Escape');
        await until(p, () => !document.querySelector('#review[open]'));
      }
      check(`${country}: Careers and Season review call a season the same`, careers.join() === want.join() && review.join() === want.map((x) => `Harbour City ${x}`).join() && want.every((x) => strip.includes(`${x}:`)), { careers, review, strip });
      await p.click('#tab-saves');
      await p.click('#saves-list tr:has-text("Names.sav") button[data-more]');
      await p.locator('#saves-list tr:has-text("Names.sav") button', { hasText: 'Season review' }).click();
      await p.waitForSelector('#review[open] .stop');
      const list = (await p.locator('#review .stop:not(.gap) .year').allInnerTexts()).map((x) => x.trim());
      check(`${country}: and so does Season review's list, the running season too`, list.join() === [...(running ? [running] : []), ...want].join(), list);
    });
  }
};

// Argentina: two tables a season. Each half has its own Season review; half i (from 0) has a biggest win of 1 + i to 0.
const [late, early] = await Promise.all([[2, 1, 3, 2], [2]].map((pos) => builtSave(halves({ pos }))));
const twoHalves = () => inPage(LAPTOP, { label: 'two halves of a season', saves: { 'Late.sav': late, 'Early.sav': early } }, async ({ p }) => {
  p.on('dialog', (d) => d.accept().catch(() => {}));
  const review = async (i) => {
    await p.locator('#careers .sea').nth(i).locator('.review').click();
    await p.waitForSelector('#review[open] .rv-big');
    const seen = `${(await text(p, '#review .rv-big')).trim()}, ${/Biggest win\s*(\d+)/i.exec(await text(p, '#review .rv-facts'))?.[1]}`;
    await p.keyboard.press('Escape');
    await until(p, () => !document.querySelector('#review[open]'));
    return seen;
  };
  await openTab(p);
  await p.locator('#careers .car', { hasText: 'Mike Testa' }).locator('.act button').first().click();
  await until(p, () => document.querySelectorAll('#careers .sea').length === 4);
  const years = await p.locator('#careers .sea .year').allInnerTexts(), opened = [];
  check('a season for each half, by its name', years.map((y) => y.trim()).join(' | ') === '2002/03, second half | 2002/03, first half | 2001/02, second half | 2001/02, first half', years);
  check('each half has its button', await until(p, () => document.querySelectorAll('#careers .sea .review').length === 4), await p.locator('#careers .sea .review').count());   // they come once the saves here are read
  for (let i = 0; i < 4; i++) opened.push(await review(i));
  check('and it opens that half', opened.join(' | ') === 'Leeds 2002/03 (May 2003), 4 | Leeds 2002/03 (December 2002), 3 | Leeds 2001/02 (May 2002), 2 | Leeds 2001/02 (December 2001), 1', opened);
  // Only a save of the first winter is left: it doesn't know yet that December's finish is a half.
  await p.click('#tab-saves');
  await p.click('#saves-list tr:has-text("Late.sav") button[data-more]');
  await p.locator('#saves-list tr:has-text("Late.sav") button', { hasText: 'Delete' }).click();
  await until(p, () => !/Late\.sav/.test(document.getElementById('saves-list').textContent));
  await p.click('#tab-careers');
  await p.locator('#careers .car', { hasText: 'Mike Testa' }).locator('.act button').first().click();
  await until(p, () => document.querySelectorAll('#careers .sea .review').length === 1);
  check('a save of the first winter opens the same half as its season', await until(p, () => document.querySelectorAll('#careers .sea .review').length === 1) && (await review(3)) === 'Leeds 2001/02, 1', await text(p, '#careers'));
});

// Three at a time: each part has its own browser context.
const parts = [legend, save, two, twoLeagues, names, twoHalves, waiting, phone, phoneDelete, typing, tapped, () => winning(320), () => winning(430), trouble, () => deleted('at the start box'), () => deleted('the game in another tab'), () => deleted('a start that failed'), refused, () => locked('free', false), () => locked('out', true), open, empty, () => many('laptop', LAPTOP, 'en'), () => many('iPhone', PHONE, 'en'), () => many('iPhone, German', PHONE, 'de')];
await Promise.all([0, 1, 2].map(async () => { while (parts.length) await parts.shift()(); }));
await browser.close();
await site.close();
console.log(ok ? 'careers check: all ok' : 'careers check: FAILED');
process.exit(ok ? 0 : 1);
