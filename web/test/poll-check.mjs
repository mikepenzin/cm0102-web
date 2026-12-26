// The site's poll in a browser (polls.js, poll.js, polls.mjs, web/app/src/poll, admin-polls.js; web/README.md, "Polls"), against the
// real server and store of the stand-in site: when the card comes and when it does not, that it comes once, the way in from
// Help, the questions left out, the answer that arrives on the admin page, what is said when it cannot be sent, who sees it
// before the release, phones, keys and names for a screen reader.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/poll-check.mjs [folder for pictures]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { POLLS } from '../polls.js';
import { appIn } from '../server.mjs';
import { crashTab } from './crash-tab.mjs';
import { startDemoSite } from './demo-site.mjs';
import { fakeSaveBytes } from './fakes.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const appDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check');
if (!appIn(appDir).main) { console.error('build it: node web/build-app.mjs --check'); process.exit(1); }
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };

const POLL = POLLS.at(-1), NOTE = `cm0102-poll:${POLL.id}`, TOKEN = 'an-admin-token-of-16-chars-x', auth = { authorization: `Bearer ${TOKEN}` };
const features = FEATURES.filter((f) => f.key === POLL.key), WAIT = 6000;       // the card comes 3 to 4 s after the game's start
const LAPTOP = { viewport: { width: 1280, height: 800 } }, PHONE = devices['iPhone 13'], SIDEWAYS = devices['iPhone 13 landscape'];
const site = await startDemoSite({ appDir, polls: true, adminToken: TOKEN, features });
const before = await startDemoSite({ appDir, polls: true, adminToken: TOKEN, features, hold: [POLL.key], admins: ['boss@example.com'] });
const asking = await startDemoSite({ appDir, polls: true, features, statsMode: 'optin' });      // with the statistics' question
const browser = await chromium.launch();
const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/\s+/g, ' ').trim();
const until = (p, fn, arg, timeout = 8000) => p.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const shown = (p, id = 'poll-card') => p.evaluate((x) => document.getElementById(x).getClientRects().length > 0, id);
const cardComes = (p) => until(p, () => document.getElementById('poll-card').getClientRects().length > 0);
const noteOf = (p) => p.evaluate((k) => localStorage.getItem(k), NOTE);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };
const results = async (s = site) => (await (await fetch(`${s.BASE}/api/admin/polls`, { headers: auth })).json()).polls[0];

// A player's page, the game at its first menu. local: what this browser has kept; returning: it was here before (the tour seen);
// cfg: the game's settings are there (game.cfg), so the game does not open its Game Settings box at the start.
async function player(dev, { s = site, returning = true, local = {}, path = '/', cookie = null, init = null, news = '9999-12-31', start = true, cfg = true } = {}) {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', ...dev, ...(SHOTS && !dev.deviceScaleFactor ? { deviceScaleFactor: 2 } : {}) });
  ctx.setDefaultTimeout(10000);
  if (cookie) await ctx.addCookies([{ name: 'cm_session', value: cookie, url: s.BASE }]);
  // Only what is not there yet: a second page of this browser keeps its own notes.
  await ctx.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); },
    { 'cm0102-draw-seen': '1', ...(returning ? { 'cm0102-tour-seen': '1', ...(news ? { 'cm0102-news-seen': news } : {}) } : {}), ...local });
  if (cfg) await ctx.addInitScript(() => { window.__gameCfg = true; });
  if (init) await ctx.addInitScript(init);
  // The next visit: the tab before it is closed first, as one tab at a time runs the game.
  const errors = [], open = async (to = path) => {
    for (const x of ctx.pages()) await x.close();
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(s.BASE + to);
    if (start) await toGame(p);
    return p;
  };
  return { ctx, errors, open, p: await open() };
}
async function toGame(p) {
  const ready = () => p.waitForFunction(() => document.getElementById('whatsnew').open || document.getElementById('go')?.offsetParent || window.__fake);
  await ready();
  if (await p.evaluate(() => document.getElementById('whatsnew').open)) { await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('whatsnew').open); await ready(); }
  if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
  await p.waitForFunction(() => window.__fake && document.getElementById('help-open').offsetParent);
}
const openHelp = async (p) => { await p.click('#help-open'); await p.waitForSelector('#help[open]'); };
const fromHelp = async (p) => { await openHelp(p); await p.click('#help-poll'); await p.waitForSelector('#poll[open] fieldset, #poll[open] #poll-done'); };
const questions = (p) => p.locator('#poll legend').allInnerTexts();
const drawn = (p) => p.evaluate(() => new Promise((r) => { requestAnimationFrame(() => setTimeout(r, 30)); }));      // the screen draws after the press
const pick = async (p, q, a) => { await p.locator(`#poll [data-question="${q}"] input[value="${a}"]`).check(); await drawn(p); };
// Nothing sticks out sideways, and every answer and button is big enough for a finger.
const fits = (p) => p.evaluate(() => {
  const d = document.getElementById('poll'), edge = d.getBoundingClientRect();
  const wide = [...d.querySelectorAll('*')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > edge.right + 1 || r.left < edge.left - 1); });
  const low = [...d.querySelectorAll('label, #poll-send, #poll-close')].filter((e) => e.getBoundingClientRect().height < 32);
  return { inWindow: edge.left >= 0 && edge.right <= innerWidth && edge.top >= 0 && edge.bottom <= innerHeight, wide: wide.map((e) => e.tagName), low: low.map((e) => e.textContent) };
});
const fitsWell = (f) => f.inWindow && !f.wide.length && !f.low.length;
async function signIn(s, sub, email) {
  s.google.user = { sub, email, email_verified: true, name: 'Boss' };
  const start = await fetch(`${s.BASE}/auth/google/start`, { redirect: 'manual' }), at = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(at.headers.get('location'), { redirect: 'manual', headers: { cookie: start.headers.getSetCookie()[0].split(';')[0] } });
  return back.headers.getSetCookie().find((c) => c.startsWith('cm_session=')).split(';')[0].slice('cm_session='.length);
}

const scene = (label, fn) => (async () => {
  const open = [];
  try {
    await fn(async (...a) => { const o = await player(...a); open.push(o); return o; });
    const errors = open.flatMap((o) => o.errors);
    check(`${label}: no error on the page`, !errors.length, errors);
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 5).join(' | ')); } finally { for (const o of open) await o.ctx.close(); }
})();

const scenes = [
  // The one that answers in full, counted on the admin page after the others are done (their sends are played).
  () => scene('a player who answers', async (page) => {
    const { p, open } = await page(LAPTOP);
    check('the card at the first menu: the title, one line, Answer and No thanks', await cardComes(p) && /One world, many managers/.test(await text(p, '#poll-card')) && await p.locator('#poll-card button').count() === 2, await text(p, '#poll-card'));
    check('the card is there with nothing kept yet', await noteOf(p) === null, await noteOf(p));
    await shot(p, 'card-laptop');
    await p.click('#poll-card-go');
    await p.waitForSelector('#poll[open] fieldset');
    check('Answer: the window, and the card is gone', !await shown(p) && (await questions(p)).length === 3, await questions(p));
    check('the window has its name, the questions theirs, the answers theirs', await p.getByRole('dialog', { name: POLL.title }).count() === 1
      && await p.getByRole('group', { name: 'What pace suits you?' }).count() === 1 && await p.getByRole('radio', { name: 'One match day a week' }).count() === 1);
    await shot(p, 'window-laptop');
    await pick(p, 'pace', 'weekly');
    await pick(p, 'join', 'alone');
    check('"No, I prefer to play alone": the other two questions go', (await questions(p)).length === 1, await questions(p));
    await pick(p, 'join', 'friends');
    check('another answer: they are back, with what was chosen', (await questions(p)).length === 3 && await p.locator('#poll input[value="weekly"]').isChecked());
    await p.click('#poll-close');
    await fromHelp(p);
    check('Help leads to the poll, with what was chosen before', await p.locator('#poll input[value="friends"]').isChecked());
    const [req] = await Promise.all([p.waitForRequest('**/api/poll'), p.click('#poll-send')]);
    check('what goes to the server: the poll, the language, the two answers, no more', JSON.stringify(JSON.parse(req.postData())) === JSON.stringify({ poll: POLL.id, lang: 'en', answers: { join: 'friends', pace: 'weekly' } })
      || JSON.stringify(JSON.parse(req.postData())) === JSON.stringify({ poll: POLL.id, lang: 'en', answers: { pace: 'weekly', join: 'friends' } }), req.postData());
    await p.waitForSelector('#poll-done');
    check('the thank-you has the focus, and no numbers', await until(p, () => document.activeElement?.id === 'poll-done') && !/\d|%/.test(await text(p, '#poll-body')), await text(p, '#poll-body'));
    await shot(p, 'thanks-laptop');
    const q = await open();
    await q.waitForTimeout(WAIT);
    check('the next visit: no card, and Help shows the thank-you', !await shown(q) && await noteOf(q) === 'sent');
    await fromHelp(q);
    check('no second answer from this browser', await q.locator('#poll-done').count() === 1 && await q.locator('#poll fieldset').count() === 0);
  }),
  () => scene('No thanks', async (page) => {
    const { p, open } = await page(LAPTOP);
    await cardComes(p);
    await p.click('#poll-card-no');
    check('No thanks: the card goes, and that is kept', !await shown(p) && await noteOf(p) === 'seen');
    const q = await open();
    await q.waitForTimeout(WAIT);
    check('closed: it does not come back by itself, Help still has it', !await shown(q));
    await openHelp(q);
    check('Help: Our poll', /^Our poll/.test(await text(q, '#help-poll-row')), await text(q, '#help-poll-row'));
    await shot(q, 'help-laptop');
  }),
  () => scene('a career', async (page) => {
    const { p, open } = await page(LAPTOP);
    await cardComes(p);
    await p.evaluate(() => { window.__inGame = true; });
    check('a career starts: the card goes at once', await until(p, () => !document.getElementById('poll-card').getClientRects().length, null, 3000));
    check('seen for a moment only: it may come at the next visit', await noteOf(p) === null, await noteOf(p));
    let q = await open();
    await q.evaluate(() => { window.__inGame = true; });
    await q.waitForTimeout(WAIT);
    check('a career in play: no card', !await shown(q));
    q = await open();
    check('the next visit, at the first menu: the card again', await cardComes(q));
    check('ten seconds in view: seen, and it stays until it is closed', await until(q, (k) => localStorage.getItem(k) === 'seen', NOTE, 14000) && await shown(q));
  }),
  () => scene('a window open', async (page) => {
    const { p } = await page(LAPTOP);
    await openHelp(p);
    await p.waitForTimeout(WAIT);
    check('Help open: no card over it', !await shown(p));
    await p.click('#help-close');
    check('Help closed: the card', await cardComes(p));
  }),
  () => scene('the game\'s settings gone', async (page) => {
    const { p } = await page(LAPTOP, { cfg: false });
    await p.waitForTimeout(WAIT);
    check('the game\'s Game Settings box of a first start is up: no card over its buttons', !await shown(p) && await p.evaluate(() => document.getElementById('poll-card').hidden));
    await p.evaluate(() => window.Module.FS.writeFile('/user/game.cfg', new Uint8Array(1024)));
    check('Ok or Cancel there (both write game.cfg): the card', await cardComes(p));
  }),
  () => scene('a new player', async (page) => {
    const { p } = await page(LAPTOP, { returning: false });
    await p.waitForTimeout(WAIT + 2000);
    check('a new player: no card, the tour has the page', !await shown(p) && await noteOf(p) === null);
  }),
  // It has the game files, but left before the tour: the tour waits for the statistics' question, and the card for the tour (C588).
  () => scene('a tour still to come', async (page) => {
    const { p, open } = await page(LAPTOP, { s: asking, returning: false });
    await p.waitForTimeout(500);
    const q = await open();
    const up = await until(q, () => document.getElementById('consent').getClientRects().length > 0);
    await q.waitForTimeout(WAIT);
    check('the statistics\' question open, no tour seen: no poll in the row behind it', up && await q.evaluate(() => document.getElementById('poll-card').hidden));
    await q.locator('#consent button').first().click();
    check('the question answered: the tour comes, not the card', await until(q, () => document.getElementById('tour')) && !await shown(q));
    await q.click('#tour-skip');
    check('after the tour, at the first menu: the card', await cardComes(q));
    await q.evaluate(() => { window.__inGame = true; });
    await q.waitForTimeout(2500);
    check('a career starts: the card goes, and no tour opens over it', !await shown(q) && await q.evaluate(() => !document.getElementById('tour')));
  }),
  // The game stopped on the screen last time: that start has the newest save (stopsave.js), and no poll, with the card or without.
  ...[['a stop, a Club Legend', true], ['a stop, signed out', false]].map(([label, legend]) => () => scene(label, async (page) => {
    const { p, ctx, open } = await page(LAPTOP, { start: false, init: () => { window.__noOwnSave = true; } });
    await ctx.route('**/api/me', (r) => r.fulfill({ json: { auth: true, offer: { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' }, maxSaves: 30,
      user: legend ? { id: 'a', name: 'Tom', email: 'player@example.com', level: 'legend', cloud: false, admin: false, since: '2026-11-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } : null,
      early: { legend, features: { 'stop-save': new Date(Date.now() + 9 * 86400e3).toISOString().slice(0, 10) }, hidden: [] } } }));
    await p.reload();
    await toGame(p);
    // Its last note is in the browser's storage (lastvisit.js): without it the next start is not sure of the stop.
    await p.waitForFunction(() => new Promise((done) => { const o = indexedDB.open('cm0102-lastnote'); o.onsuccess = () => { const r = o.result.transaction('s').objectStore('s').get('last');
      r.onsuccess = () => { o.result.close(); done(r.result?.how === 'here' && r.result.id === JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.id); }; }; }), null, { polling: 100 });
    await crashTab(ctx, p);
    let q = await open();
    await q.waitForFunction(() => window.Module?.FS && JSON.parse(localStorage.getItem('cm0102-visit') ?? 'null')?.game);
    await q.evaluate((b) => window.Module.FS.writeFile('/user/My Career.sav', new Uint8Array(b)), [...fakeSaveBytes(1)]);
    if (legend) check(`${label}: the newest save is offered`, await until(q, () => /My Career\.sav/.test(document.getElementById('stop-save').innerText)));
    await q.waitForTimeout(WAIT);
    check(`${label}: no poll beside it or behind it`, await q.evaluate(() => document.getElementById('poll-card').hidden) && await shown(q, 'stop-save') === legend);
    if (legend) await q.click('#stop-save [data-close]');
    await q.waitForTimeout(2500);
    check(`${label}: nor in its place once it is closed`, await q.evaluate(() => document.getElementById('poll-card').hidden) && await noteOf(q) === null);
    q = await open();
    check(`${label}: the next start, after a visit that ended well: the card`, await cardComes(q));
  })),
  () => scene('a send without an answer', async (page) => {
    const { p, ctx } = await page(LAPTOP, { local: { [NOTE]: 'seen' } });
    let sent = 0, answer;
    const held = new Promise((r) => { answer = r; });
    await ctx.route('**/api/poll', async (r) => { sent++; await held; await r.fulfill({ status: 204 }); });
    await fromHelp(p);
    await pick(p, 'join', 'maybe');
    await p.click('#poll-send');
    await p.click('#poll-close');
    await fromHelp(p);
    await p.click('#poll-send');
    await p.waitForTimeout(500);
    check('closed and opened while it is on its way: Send again sends nothing more', sent === 1, String(sent));
    answer();
    check('and the thank-you comes with the first one\'s answer', await until(p, () => document.getElementById('poll-done')) && sent === 1);
  }),
  () => scene('a friend\'s link', async (page) => {
    const { p } = await page(LAPTOP, { path: '/?join=ABCDEF', start: false });
    await p.waitForTimeout(WAIT);
    check('a visit through a friend\'s link: no card', !await shown(p));
  }),
  () => scene('What\'s new', async (page) => {
    const { p } = await page(LAPTOP, { news: '2000-01-01', start: false });
    await p.waitForFunction(() => document.getElementById('whatsnew').open);
    check('What\'s new open: no card', !await shown(p));
    await p.keyboard.press('Escape');
    await toGame(p);
    check('after it, at the first menu: the card', await cardComes(p));
  }),
  () => scene('site data blocked', async (page) => {
    const { p } = await page(LAPTOP, { init: () => { const { setItem } = Storage.prototype; Storage.prototype.setItem = function (k, v) { if (String(k).startsWith('cm0102-poll')) throw new DOMException('full', 'QuotaExceededError'); return setItem.call(this, k, v); }; } });
    await p.waitForTimeout(WAIT);
    check('nothing can be kept: no card, as it would come each time', !await shown(p));
    await fromHelp(p);
    check('and the poll is in Help', await p.locator('#poll fieldset').count() === 3);
  }),
  () => scene('what the server says', async (page) => {
    const { p, ctx } = await page(LAPTOP, { local: { [NOTE]: 'seen' } });
    let status = 429, sent = 0;
    await ctx.route('**/api/poll', (r) => { sent++; return status ? r.fulfill({ status, body: '{}' }) : r.abort(); });
    await fromHelp(p);
    await p.click('#poll-send');
    await drawn(p);
    check('Send with nothing chosen: said, nothing sent', await text(p, '#poll-problem') === 'Choose an answer first.' && !sent);
    await pick(p, 'seasons', 'three');
    check('a choice takes the message away', await text(p, '#poll-problem') === '');
    for (const [st, says] of [[429, /Many answers came from your network/], [503, /Not sent/], [0, /Not sent/]]) {
      status = st;
      await p.click('#poll-send');
      check(`the server says ${st || 'nothing'}: said in the window, the answer still there`, await until(p, (w) => new RegExp(w).test(document.getElementById('poll-problem')?.textContent), says.source)
        && await p.locator('#poll input[value="three"]').isChecked(), await text(p, '#poll-body'));
    }
    status = 410;
    await p.click('#poll-send');
    check('closed meanwhile: said, with thanks', await until(p, () => /This poll is closed now/.test(document.getElementById('poll-done')?.textContent)));
  }),
  () => scene('keys', async (page) => {
    const { p, ctx } = await page(LAPTOP, { local: { [NOTE]: 'seen' } });
    await ctx.route('**/api/poll', (r) => r.fulfill({ status: 204 }));
    await fromHelp(p);
    const at = () => p.evaluate(() => { const e = document.activeElement; return e.value && e.type === 'radio' ? e.value : e.id || e.dataset.clear || e.textContent.trim(); });
    await p.locator('#poll input[value="anyone"]').focus();
    await p.keyboard.press('Space');
    await p.keyboard.press('ArrowDown');
    await drawn(p);
    check('the arrows go through the answers', await at() === 'friends' && await p.locator('#poll input[value="friends"]').isChecked(), await at());
    await p.keyboard.press('Tab');
    check('Tab: Clear my answer', await at() === 'join', await at());
    await p.keyboard.press('Enter');
    await drawn(p);
    check('Enter: the answer is cleared, the keys stay at the question', await p.locator('#poll input:checked').count() === 0 && await at() === 'anyone', await at());
    await p.keyboard.press('Space');
    await p.locator('#poll-send').focus();
    await p.keyboard.press('Enter');
    check('Enter on Send: the thank-you, announced and focused', await until(p, () => document.activeElement?.id === 'poll-done' && document.activeElement.getAttribute('role') === 'status'));
    await p.keyboard.press('Escape');
    check('Escape closes the window', await until(p, () => !document.getElementById('poll').open));
  }),
  ...[['a phone upright', PHONE], ['a phone sideways', SIDEWAYS]].map(([label, dev]) => () => scene(label, async (page) => {
    const { p, ctx } = await page(dev), name = label.replaceAll(' ', '-');
    await ctx.route('**/api/poll', (r) => r.fulfill({ status: 204 }));
    check(`${label}: the card, inside the screen`, await cardComes(p) && await p.evaluate(() => { const r = document.getElementById('poll-card').getBoundingClientRect(); return r.left >= 8 && r.right <= innerWidth - 8 && r.top >= 0 && r.bottom <= innerHeight; }));
    await shot(p, `card-${name}`);
    await p.tap('#poll-card-go');
    await p.waitForSelector('#poll[open] fieldset');
    let f = await fits(p);
    check(`${label}: the window fits, its answers a finger's size`, fitsWell(f), f);
    await shot(p, `window-${name}`);
    await p.locator('#poll [data-question="seasons"] label').nth(3).tap();
    await p.locator('#poll-send').scrollIntoViewIfNeeded();
    await shot(p, `window-end-${name}`);
    await p.tap('#poll-send');
    await p.waitForSelector('#poll-done');
    f = await fits(p);
    check(`${label}: answered with one question only`, fitsWell(f), f);
  })),
  () => scene('German', async (page) => {
    const { p } = await page(PHONE, { local: { 'cm0102-lang': 'de' }, path: '/?lang=de' });
    check('in German: the card', await cardComes(p) && await text(p, '#poll-card') === 'Eine Welt, viele Manager. Würdest du mitspielen? Drei kurze Fragen zu Online-Welten in CM 01/02. Antworten Nein danke Sie bleibt in der Hilfe, solange sie offen ist.', await text(p, '#poll-card'));
    await shot(p, 'card-german-phone');
    await fromHelp(p);
    check('in German: the title, the questions, the answers', /^Eine Welt, viele Manager/.test(await text(p, '#poll-title')) && (await questions(p))[0] === 'Würdest du mitmachen?' && fitsWell(await fits(p)), await questions(p));
    await shot(p, 'window-german-phone');
  }),
  () => scene('not released', async (page) => {
    const { p } = await page(LAPTOP, { s: before });
    await p.waitForTimeout(WAIT);
    await openHelp(p);
    check('not released, a player: no card and no line in Help', !await shown(p) && !await shown(p, 'help-poll-row'));
    const no = await fetch(`${before.BASE}/api/poll`, { method: 'POST', headers: { 'x-cm': '1', 'content-type': 'application/json' }, body: JSON.stringify({ poll: POLL.id, lang: 'en', answers: { join: 'friends' } }) });
    check('not released: an answer is refused', no.status === 410, String(no.status));
    const a = await page(LAPTOP, { s: before, cookie: await signIn(before, '71', 'boss@example.com') });
    check('not released, an admin: the card with Not released', await cardComes(a.p) && /Not released/.test(await text(a.p, '#poll-card')), await text(a.p, '#poll-card'));
    await a.p.click('#poll-card-go');
    await a.p.waitForSelector('#poll[open] fieldset');
    await pick(a.p, 'join', 'maybe');
    await a.p.click('#poll-send');
    await a.p.waitForSelector('#poll-done');
    const r = await results(before);
    check('the admin\'s answer is a test, apart', r.main.total === 0 && r.test.total === 1 && r.state === 'hidden', r);
  }),
];
// Five at a time: each scene waits on the page's own clock most of its time.
await Promise.all(Array.from({ length: 5 }, async () => { for (let s; (s = scenes.shift());) await s(); }));

// The admin page: the one answer that was really sent, then a few more, and the poll closed.
{
  const r = await results();
  check('the answer arrived: one, with its language, level and device', r.main.total === 1 && r.main.by.lang.en === 1 && r.main.by.level.out === 1 && r.main.by.device.computer === 1 && r.main.cross['join*pace']['friends*weekly'] === 1, r.main);
  for (const answers of [{ join: 'anyone', pace: 'weekly', seasons: 'five' }, { join: 'anyone', pace: 'daily' }, { join: 'alone' }]) {
    const { status } = await fetch(`${site.BASE}/api/poll`, { method: 'POST', headers: { 'x-cm': '1', 'content-type': 'application/json', 'user-agent': PHONE.userAgent }, body: JSON.stringify({ poll: POLL.id, lang: 'de', answers }) });
    if (status !== 204) check('more answers', false, String(status));
  }
  for (const [label, viewport] of [['laptop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport, extraHTTPHeaders: auth, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await ctx.newPage(), errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(`${site.BASE}/admin#polls`);
    await p.waitForSelector('#view-polls [data-poll]');
    const all = await text(p, '#view-polls'), rows = await p.locator('#view-polls tr').allInnerTexts().then((x) => x.map((s) => s.replace(/\s+/g, ' ').trim()));
    check(`Admin, Polls, ${label}: open, the total, numbers and shares`, /Open/i.test(all) && /4 answers sent/.test(all) && rows.includes('Yes, with players from everywhere 2 50%') && rows.includes('No, I prefer to play alone 1 25%'), rows);
    check(`Admin, Polls, ${label}: Would you join? by pace, and the day`, rows.includes('Yes, with players from everywhere 0 0% 0 0% 1 50% 1 50%') && rows.some((x) => /^\d{4}-\d\d-\d\d 4$/.test(x)), rows);
    await p.locator('#view-polls [data-poll] details summary').first().click();
    check(`Admin, Polls, ${label}: by language, level and device`, /German/.test(await text(p, '#view-polls')) && /Signed out/.test(await text(p, '#view-polls')) && /Phone or tablet/.test(await text(p, '#view-polls')));
    check(`Admin, Polls, ${label}: nothing wider than the page`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
    if (SHOTS) await p.screenshot({ path: join(SHOTS, `admin-${label}.png`), fullPage: true });
    check(`Admin, Polls, ${label}: no error`, !errors.length, errors);
    await ctx.close();
  }
  // Take back, as the owner does it on the Early access tab.
  const o = await player(LAPTOP);
  await fromHelp(o.p);
  await pick(o.p, 'join', 'maybe');
  const f = (await (await fetch(`${site.BASE}/api/admin/early`, { headers: auth })).json()).features.find((x) => x.key === POLL.key);
  const back = await fetch(`${site.BASE}/api/admin/early`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json', 'x-cm': '1' },
    body: JSON.stringify({ changes: [{ key: POLL.key, legends: null, everyone: null, was: { legends: f.legends, everyone: f.everyone } }] }) });
  await o.p.click('#poll-send');
  check('Take back on the Early access tab closes it: an open window says so', back.status === 200 && await until(o.p, () => /This poll is closed now/.test(document.getElementById('poll-done')?.textContent)), `${back.status} ${await text(o.p, '#poll-body')}`);
  const q = await o.open();
  await openHelp(q);
  check('closed: no line in Help, and the counts are kept', !await shown(q, 'help-poll-row') && (await results()).main.total === 4);
  await o.ctx.close();
}
await browser.close();
await Promise.all([site.close(), before.close(), asking.close()]);
console.log(ok ? 'poll check: all ok' : 'poll check: something FAILED');
process.exit(ok ? 0 : 1);
