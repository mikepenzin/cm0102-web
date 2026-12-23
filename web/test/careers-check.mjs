// The Career diary on the page, in a real browser with the stand-in engine (early access 'career-diary'): the tab Careers
// of Saved games, its badge, a career, its seasons, notes and hall of fame, the picture; who sees the locked line; a real
// save read, its Season review, the career once the save is deleted; a phone that asks before the heavy read; forty careers
// and sixty seasons without sideways scrolling. careers-site.mjs has the page, diarybook-fake.mjs the made-up careers.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/careers-check.mjs
import { builtSave } from './career-fake.mjs';
import { chromium, cloudOf, devices, openCareer, openPage, openTab, startSite, toGame, writeSaves } from './careers-site.mjs';
import { long, madeUp } from './diarybook-fake.mjs';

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
// Wider than its window: the panel, or something in it that sticks out, once it has settled.
const sideways = async (p) => { let out = []; for (let i = 0; i < 10; i++) { out = await wider(p); if (!out.length) break; await p.waitForTimeout(100); } return out; };
const wider = (p) => p.evaluate(() => {
  const box = document.querySelector('#saves .dlg-body'), edge = box.getBoundingClientRect().right + 1;
  const out = [...document.querySelectorAll('#careers *')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`);
  return [...(box.scrollWidth > box.clientWidth + 1 ? [`the panel by ${box.scrollWidth - box.clientWidth}`] : []), ...out.slice(0, 4)];
});
const inPage = async (dev, opts, fn) => {
  const ctx = await browser.newContext(dev);
  try {
    const o = await openPage(site, ctx, opts);
    await fn({ ctx, ...o });
    check(`${opts.label}: no error on the page`, o.errors.length === 0 && !o.logs.some((l) => /a screen's error/.test(l)), [...o.errors, ...o.logs.filter((l) => /a screen's error/.test(l))].join('\n'));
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
  const nums = await text(p, 'cd-career .nums');
  check('its totals', /8\s*seasons\s*2\s*titles\s*4\s*cups\s*230\s*wins\s*78\s*draws\s*107\s*defeats/.test(nums), nums);
  const s = await text(p, '#careers .sea >> nth=2');
  check('a season: place, club, titles, results, scorer, signing', ['2006/07', '1st, English Premier Division · Leeds United', 'Champions · European Champions Cup', '38 won, 7 drawn, 11 lost', 'Top scorer: Luis Amaro, 24 league goals', 'Biggest signing: Rui Falcão, £18.0m'].every((x) => s.includes(x)), s);
  check('a year without a club is in its place', (await text(p, '#careers .gap')) === '2007/08: no season finished at a club.');

  // The tabs in the career are its own: the arrows don't leave Careers.
  await p.focus('#cd-tab-seasons');
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('cd-hall li');
  check('the arrows go between Seasons and Hall of fame, and Saved games stays on Careers', (await focused(p)) === 'cd-tab-hall' && (await p.getAttribute('#saves', 'data-tab')) === 'careers' && await p.locator('cd-hall').isVisible());
  const hall = await text(p, 'cd-hall');
  check('the hall of fame: games, goals and ratings', /Most league games\s*1?\s*Mats Ekberg\s*Leeds United\s*176/i.test(hall) && /Most league goals/i.test(hall) && /Best average rating/i.test(hall), hall.slice(0, 200));
  await p.keyboard.press('ArrowLeft');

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
  const post = await text(p, 'cd-picture .post');
  check('the picture is drawn, and its text has no note', drawn > 5 && /^🏆 2 titles and 4 cups in 8 seasons: Tom Hartley at Leeds United and Real Betis\./.test(post) && !/thought/.test(post), post);
  await p.click('cd-picture .back .link');
  check('back from the picture, the focus on Share', await until(p, () => document.activeElement?.id === 'cd-share'));
  await p.click('cd-career .back .link');
  check('back to the list, the focus on the career it was', await until(p, (id) => document.activeElement?.id === `cd-open-${id}`, made.tom.rec.id), await focused(p));

  // Two versions, a note of another device.
  await openCareer(p, made.again.rec.id);
  await p.click('cd-career .version button');
  await p.waitForSelector('[role=menuitemradio]');
  check('the versions of a career, the shown one marked', (await p.locator('[role=menuitemradio]').count()) === 2 && (await p.locator('[role=menuitemradio][aria-checked=true]').count()) === 1);
  await p.locator('[role=menuitemradio][aria-checked=false]').click();
  check('another version is chosen, and its unread signings say so', await until(p, () => /not certain/.test(document.querySelector('#cd-seasons')?.textContent)), await text(p, '#cd-seasons'));
  await p.click('cd-career .back .link');

  // Removing one.
  await p.locator('#careers .car').nth(1).locator('.dots').click();
  await p.click('.mat-mdc-menu-item');
  await p.waitForSelector('cm-ask #cm-ask-no');
  check('removing asks first', /Remove this career from the diary\?/.test(await text(p, 'cm-ask')));
  await p.click('#cm-ask-no');
  check('Keep it keeps it', (await p.locator('#careers .car').count()) === 3);
  await p.waitForSelector('cm-ask', { state: 'detached' });
  await p.locator('#careers .car').nth(1).locator('.dots').click();
  await p.click('.mat-mdc-menu-item');
  await p.click('#cm-ask-yes');
  check('Remove from the diary takes it off the list', await until(p, () => document.querySelectorAll('#careers .car').length === 2));
  check('and out of the account, but for its code', await until(p, () => true) && await (async () => { for (let i = 0; i < 40; i++) { const x = cloud.kept.get(made.anna.rec.id); if (x && !JSON.stringify(x).includes('Lindqvist')) return true; await p.waitForTimeout(100); } return false; })());
  await p.reload();
  await toGame(p);
  await writeSaves(p, made);
  await openTab(p);
  await p.waitForTimeout(500);
  check('it stays removed after a reload and a new look', (await p.locator('#careers .car').count()) === 2 && !(await text(p, '#careers')).includes('Lindqvist'));
}); };

const locked = (who, signIn) => inPage(LAPTOP, { label: `locked, ${who}`, who, made: madeUp(), saves: { 'Harbour 2003.sav': real } }, async ({ p, asked, logs }) => {
  await p.click('#saves-open');
  await p.click('#tab-careers');
  await p.waitForSelector('#careers .early-locked');
  const said = await text(p, '#careers');
  check(`${who}, below Club Legend: the locked line and what it is`, /Club Legends have it now/.test(said) && /titles and cups, your best players, your own notes/.test(said) && (await p.locator('#careers [data-early-signin]').count()) === (signIn ? 1 : 0), said);
  await p.waitForTimeout(800);
  check(`${who}: no career is shown, nothing is asked of the server, no save is read`, !/Hartley/.test(said) && asked.length === 0 && !logs.some((l) => /career diary/.test(l)), [...asked, ...logs.filter((l) => /career diary/.test(l))]);
});

const open = () => inPage(LAPTOP, { label: 'open to all', who: 'openOut', made: madeUp() }, async ({ p, asked }) => {
  await openTab(p);
  await p.waitForSelector('#careers .cd-box');
  check('open to all: the careers of a guest, no badge', (await p.locator('#careers .car').count()) === 3 && (await p.locator('#careers .early-badge').count()) === 0);
  check('a guest is told the diary is only in this browser, with Sign in', /only in this browser/.test(await text(p, '#careers .cd-box')) && await p.getByRole('button', { name: 'Sign in' }).last().isVisible());
  check('and nothing of a guest is asked of the server', asked.length === 0, asked);
});

const save = () => inPage(LAPTOP, { label: 'a real save', saves: { 'Harbour 2003.sav': real } }, async ({ p, logs }) => {
  await openTab(p);
  check('nothing yet, then the career of a save in the list', await until(p, () => document.querySelector('#careers')?.textContent.includes('Anna Testa')), await text(p, '#careers'));
  await openAnna(p);
  check('its seasons, read with their players', await until(p, () => document.querySelectorAll('#careers .sea').length === 3 && /Top scorer: \w/.test(document.querySelector('#careers')?.textContent)), `${await text(p, '#careers')} ${logs.filter((l) => /diary/.test(l)).join(' | ')}`);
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
  check('Delete of its save says the career stays', /Its career stays in Careers\./.test(asked), asked);
  await p.click('#tab-careers');
  check('and it does', await until(p, () => /Anna Testa[\s\S]*Its save is not on this device/.test(document.querySelector('#careers')?.innerText)), await text(p, '#careers'));
});

const openAnna = (p) => p.locator('#careers .car', { hasText: 'Anna Testa' }).locator('.act button').first().click();
const empty = () => inPage(PHONE, { label: 'nothing yet', cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  check('nothing yet: when a career comes in', await until(p, () => /No careers yet[\s\S]*when its first season ends/.test(document.querySelector('#careers')?.innerText)), await text(p, '#careers'));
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

// Forty careers with long names, sixty seasons, in the longest language too.
const many = (label, dev, lang) => { const made = madeUp({ many: 37 }), sixty = long(60); made.careers.push(sixty.rec); return inPage(dev, { label, made, lang, cloud: cloudOf() }, async ({ p }) => {
  await openTab(p);
  await until(p, () => document.querySelectorAll('#careers .car').length === 41);      // drawn a few at a time
  check(`${label}: forty careers and one, nothing sticks out`, (await p.locator('#careers .car').count()) === 41 && (await sideways(p)).length === 0, await sideways(p));
  const small = await p.$$eval('#careers .car button', (bs) => bs.map((b) => b.getBoundingClientRect()).filter((r) => r.height < 32 || r.width < 32).length);
  check(`${label}: its buttons are large enough`, small === 0, small);
  await openCareer(p, sixty.rec.id);
  check(`${label}: sixty seasons, nothing sticks out`, (await p.locator('#careers .sea').count()) === 60 && (await sideways(p)).length === 0, await sideways(p));
  await p.click('#cd-tab-hall');
  await p.waitForSelector('cd-hall li');
  check(`${label}: its hall of fame, nothing sticks out`, (await p.locator('cd-hall li').count()) > 3 && (await sideways(p)).length === 0, [await p.locator('cd-hall li').count(), ...await sideways(p)]);
  await p.click('#cd-share');
  await p.waitForSelector('cd-picture canvas');
  check(`${label}: its picture, nothing sticks out`, (await sideways(p)).length === 0, await sideways(p));
}); };

// Three at a time: each part has its own browser context.
const parts = [legend, save, phone, typing, () => locked('free', false), () => locked('out', true), open, empty, () => many('laptop', LAPTOP, 'en'), () => many('iPhone', PHONE, 'en'), () => many('iPhone, German', PHONE, 'de')];
await Promise.all([0, 1, 2].map(async () => { while (parts.length) await parts.shift()(); }));
await browser.close();
await site.close();
console.log(ok ? 'careers check: all ok' : 'careers check: FAILED');
process.exit(ok ? 0 : 1);
