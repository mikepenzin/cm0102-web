// Christmas 2026 on screen (christmas.js; docs/superpowers/specs/2026-12-07-christmas-design.md; web/README.md,
// "Christmas 2026"), on the stand-in site with /api/me played as the server answers on each day:
//   - 24 December: the account dialog names "Christmas Club Legend until 1 January"; on other days the plain line;
//   - after Christmas: the warm line in Account and once as a toast, with the saves to download; never the goodbye;
//   - Help's "Pretend the date is …": for an admin on the preview only (not a player, not the main site);
//   - "Your 2026 in CM" (yearcard.js), 20 December to 6 January: from Help, its facts from the saves, a PNG to save;
//   - snow on the start screen and the Santa hat (snow.js), 20 December to 1 January: the snow stops once the game runs,
//     none with prefers-reduced-motion, and Settings' switch turns both off;
//   - the note of 24 December in What's new, with its button to the card; not before, not after 1 January;
//   - the admin page's People at Christmas: the account's own level, the Christmas line, and Give still there.
// The page's clock is set by a stand-in Date.now (christmas.js pageNow reads it).
//   NODE_PATH=$(npm root -g) node web/test/christmas-check.mjs [folder for screenshots]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';
import { careerSave } from './career-fake.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const TOKEN = 'an-admin-token-of-16-chars-x';
const site = await startDemoSite({ adminToken: TOKEN });
const browser = await chromium.launch();
const errors = [];
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}.png`) }); };

// /api/me as the server answers: a signed-in player, with what the day gives.
const ME = (user = {}, more = {}) => ({ auth: true, offer: { price: '$5 a month', free: false, url: 'https://example.com/club', coffee: true }, maxSaves: 30,
  early: { legend: user.level === 'legend', features: {}, opened: {} }, ...more,
  user: { email: 'player@example.com', name: 'P', level: 'free', cloud: false, cloudFrom: null, stats: 'off', options: {}, shown: { tour: true, news: '2099-01-01' },
    prize: null, christmas: null, kept: null, admin: false, ...user } });

// A page with /api/me played (and files.json's channel, for the preview).
// view: the context's options (a viewport, a phone); share: a stand-in share sheet that takes files (window.__shared).
async function page(me, { channel = null, clock = null, local = {}, reduced = false, view = { viewport: { width: 1280, height: 800 } }, share = false, draw = { on: false }, link = 'ok' } = {}) {
  const ctx = await browser.newContext({ ...view, acceptDownloads: true, reducedMotion: reduced ? 'reduce' : 'no-preference', permissions: ['clipboard-read', 'clipboard-write'] });
  if (share) await ctx.addInitScript(() => {
    window.__shared = [];
    navigator.canShare = (d) => Boolean(d?.files?.length);
    navigator.share = async (d) => { window.__shared.push({ files: d.files.map((f) => `${f.name} ${f.type}`), text: d.text }); };
  });
  await ctx.addInitScript((kv) => { for (const [k, v] of Object.entries(kv)) localStorage.setItem(k, v); }, { 'cm0102-tour-seen': '1', 'cm0102-stats': 'off', ...local });
  if (clock) await ctx.addInitScript((t) => { const now = Date.now; const off = t - now(); Date.now = () => now() + off; }, Date.parse(clock));
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.route('**/api/draw', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(draw) }));
  // The signing route (yearlink.mjs), as the server answers it: 'ok' at once, 'slow' after 2.5 s, 'fail' a 500.
  await ctx.route('**/api/yearcard/link', async (r) => {
    if (link === 'fail') { await r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }); return; }
    if (link === 'slow') await new Promise((ok) => setTimeout(ok, 2500));
    const d = Buffer.from(r.request().postData() ?? '').toString('base64url');
    // A short link, as the server makes it, on another address than the page's: the page shares its own site's address
    // with the id (review C90: a link made on the preview names the preview).
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ url: d ? 'https://elsewhere.example/y/Sh0rtL1nk_9' : null }) }).catch(() => {});
  });
  await ctx.route('**/api/saves/kept', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [{ name: 'Arsenal.sav', size: 1000 }] }) }));
  if (channel) {
    await ctx.route('**/files.json', async (r) => {
      try {
        const res = await r.fetch();
        await r.fulfill({ response: res, json: { ...(await res.json()), channel } });
      } catch { /* the page went meanwhile (a reload, the context closed) */ }
    });
  }
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(site.BASE);
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake || document.getElementById('whatsnew')?.open, null, { timeout: 30000 });
  return { ctx, p };
}
const accountText = async (p) => {
  await p.click('#account-open');
  await p.waitForSelector('#account[open] #account-body p');
  const text = await p.locator('#account-body').innerText();
  return text;
};

try {
  // 24 December: a Christmas Club Legend.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, cloudFrom: 'christmas', christmas: { until: '2027-01-02T00:00:00Z' } }));
    const text = await accountText(p);
    check('24 December: the account dialog names the Christmas Club Legend until 1 January', /Christmas Club Legend until (1 January|January 1):/.test(text), text.slice(0, 200));
    check('24 December: no "Given to this account"', !/Given to this account/.test(text));
    await shot(p, 'account-christmas');
    await ctx.close();
  }
  // A Club Legend of its own at Christmas, and any other day: the plain line.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, cloudFrom: 'given' }));
    const text = await accountText(p);
    check('a Club Legend of its own: the plain line', /Club Legend: early access/.test(text) && !/Christmas/.test(text));
    await ctx.close();
  }
  // After Christmas: the warm line, and the saves to download.
  {
    const me = ME({ kept: { count: 1, until: '2027-01-15T00:00:00.000Z', christmas: true } });
    const { ctx, p } = await page(me);
    const toast = await p.waitForFunction(() => [...document.querySelectorAll('.toast, #toasts *')].map((e) => e.textContent).join(' ').match(/Hope you enjoyed Christmas/), null, { timeout: 8000 })
      .then(() => true).catch(() => false);
    check('after Christmas: the warm line once, as the page starts', toast);
    const text = await accountText(p);
    check('after Christmas: Account has the warm line with the day', /Hope you enjoyed Christmas as a Club Legend\. Your cloud saves stay until (15 Jan 2027|Jan 15, 2027): download them, or keep them with a membership\./.test(text), text.slice(0, 300));
    check('after Christmas: never the goodbye', !/sorry to see you go/i.test(text));
    await shot(p, 'account-after-christmas');
    await p.reload();
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    const again = await p.evaluate(() => /Hope you enjoyed Christmas/.test(document.body.innerText) && !document.getElementById('account').open);
    check('after Christmas: the toast once in this browser', !again);
    await ctx.close();
  }
  // Pretend the date is …: an admin on the preview only.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, admin: true }), { channel: 'preview' });
    await p.click('#help-open');
    const shown = await p.locator('#help-pretend').isVisible();
    const days = await p.locator('#pretend-days button').allInnerTexts();
    check('pretend: an admin on the preview has the switch', shown);
    check('pretend: 20 December, 24 December, 2 January, 15 January and Today', days.join('|') === '20 December|24 December|2 January|15 January|Today', days.join('|'));
    await shot(p, 'help-pretend');
    let asked = null;
    await ctx.route('**/api/admin/pretend', (r) => { asked = JSON.parse(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ pretend: asked.day }) }); });
    await Promise.all([p.waitForEvent('load'), p.locator('#pretend-days button', { hasText: '24 December' }).click()]);
    check('pretend: a day goes to the server, and the page reloads', asked?.day === '2026-12-24');
    await ctx.close();
  }
  for (const [name, me, channel] of [['a player on the preview', ME(), 'preview'], ['an admin on the main site', ME({ admin: true }), null]]) {
    const { ctx, p } = await page(me, { channel });
    await p.click('#help-open');
    check(`pretend: never for ${name}`, !(await p.locator('#help-pretend').isVisible()));
    await ctx.close();
  }
  // While an admin pretends: the toast says so.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, admin: true, cloudFrom: 'christmas', christmas: { until: '2027-01-02T00:00:00Z' } }, { pretend: '2026-12-24' }), { channel: 'preview' });
    const said = await p.waitForFunction(() => /Pretending the date is 24 December/.test(document.body.innerText), null, { timeout: 8000 }).then(() => true).catch(() => false);
    check('pretend: the page says the day it pretends', said);
    await ctx.close();
  }
  // ---- The card, the snow and the note, on their days. ----
  const withCareer = await careerSave();
  const toGame = async (p) => {
    // The start box comes a moment after What's new closes: wait for it, unless the game runs already (review C82).
    const go = await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 15000 }).then(() => true, () => false);
    if (go && await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fake && window.Module?.FS, null, { timeout: 30000 });
  };
  const seen = { 'cm0102-news-seen': '2026-12-07' };
  // 21 December: the snow and the hat on the start screen; the snow stops once the game runs; the card from Help.
  {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: seen });
    await p.waitForTimeout(400);
    const start = await p.evaluate(() => ({ snow: Boolean(document.getElementById('snow')), hat: Boolean(document.querySelector('.brand .santa-hat')),
      go: Boolean(document.getElementById('go')?.offsetParent) }));
    check('21 December: snow on the start screen, and the hat on the badge', start.snow && start.hat, JSON.stringify(start));
    // C85: before the game runs the start screen snows everywhere, the game canvas's box too (it is laid out already).
    await p.waitForTimeout(1500);
    const startBox = await p.evaluate(() => {
      const snow = document.getElementById('snow'), g = document.getElementById('canvas').getBoundingClientRect();
      if (!snow || g.width < 10 || g.height < 10) return { lit: -1, w: g.width };
      const s0 = snow.getBoundingClientRect();
      const d = snow.getContext('2d').getImageData(Math.ceil(g.left - s0.left), Math.ceil(g.top - s0.top), Math.floor(g.width), Math.floor(g.height)).data;
      let lit = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) lit++;
      return { lit, w: Math.round(g.width) };
    });
    check('21 December, the start screen: snow over the game canvas\'s box too (it is only cleared while the game runs)', startBox.lit > 400 || startBox.lit === -1, JSON.stringify(startBox));
    await shot(p, 'snow-start');
    await toGame(p);
    await p.waitForTimeout(300);
    // The game shows: a light snow over the picture for 20 seconds, then it fades (2 s) and only the margins have snow.
    const overPicture = () => p.evaluate(() => {
      const snow = document.getElementById('snow'), g = document.getElementById('canvas').getBoundingClientRect();
      if (!snow) return -1;
      const s0 = snow.getBoundingClientRect();
      const box = snow.getContext('2d').getImageData(Math.ceil(g.left - s0.left), Math.ceil(g.top - s0.top), Math.floor(g.width), Math.floor(g.height)).data;
      let n = 0;
      for (let i = 3; i < box.length; i += 4) if (box[i]) n++;
      return n;
    });
    await p.waitForTimeout(1500);
    check('21 December: a light snow over the picture once the game shows', await overPicture() > 0);
    await p.waitForTimeout(21500);
    // After it: the snow keeps falling around the picture, and not one pixel of it over the game picture.
    const game = await p.evaluate(() => {
      const snow = document.getElementById('snow'), g = document.getElementById('canvas').getBoundingClientRect();
      if (!snow) return { snow: false };
      const s0 = snow.getBoundingClientRect(), c = snow.getContext('2d');
      const box = c.getImageData(Math.ceil(g.left - s0.left), Math.ceil(g.top - s0.top), Math.floor(g.width), Math.floor(g.height)).data;
      let over = 0;
      for (let i = 3; i < box.length; i += 4) if (box[i]) over++;
      let all = 0;
      const d = c.getImageData(0, 0, snow.width, snow.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i]) all++;
      return { snow: true, over, flakesAround: all > 0, margin: Math.round(s0.width - g.width), hat: Boolean(document.querySelector('.brand .santa-hat')) };
    });
    check('21 December: the snow goes on while the game runs, around the picture', game.snow && (game.margin < 4 || game.flakesAround), JSON.stringify(game));
    check('21 December: after its 20 seconds and the fade, never a flake over the game picture; the hat stays on the badge', game.snow && game.over === 0 && game.hat, JSON.stringify(game));
    await shot(p, 'snow-game');
    await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
    await p.click('#help-open');
    check('21 December: Help has Your 2026 in CM', await p.locator('#help-yearcard-row').isVisible());
    await p.click('#help-yearcard');
    await p.waitForSelector('#yearcard[open] #yearcard-canvas', { timeout: 30000 });
    const card = await p.evaluate(() => ({ text: document.getElementById('yearcard-body').innerText, w: document.getElementById('yearcard-canvas').width }));
    check('the card: the career of the saves and its finished seasons', /\d+ careers? in your saved games/.test(card.text) && /Del Piero/.test(card.text) && /seasons? finished/.test(card.text), card.text.slice(0, 200));
    check('the card: a picture of 1080 by 1350', card.w === 1080);
    check('the card: says the saves are only read, and that the card\'s figures and names go to the server for the links',
      /which the card only reads\./.test(card.text) && /the card's figures and names are kept on our server for 90 days\./.test(card.text)
      && !/nothing is (stored|sent)/.test(card.text), card.text.slice(-260));
    await shot(p, 'yearcard');
    const [download] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click('#yearcard-download')]);
    check('the card: Download saves the PNG', /\.png$/.test(download.suggestedFilename()), download.suggestedFilename());
    check('the card: Share… is the main button, then Facebook, X, WhatsApp and Download (an icon); no Copy image',
      JSON.stringify(await p.$$eval('#yearcard-actions > *', (es) => es.map((e) => e.id || e.dataset.post))) === JSON.stringify(['yearcard-share', 'facebook', 'x', 'whatsapp', 'yearcard-download'])
      && await p.locator('#yearcard-share.primary').count() === 1 && await p.locator('#yearcard-copy').count() === 0);
    const dl = await p.evaluate(() => { const d = document.getElementById('yearcard-download'), f = document.querySelector('[data-post="facebook"]').getBoundingClientRect(), b = d.getBoundingClientRect();
      return { label: d.getAttribute('aria-label'), title: d.title, icon: Boolean(d.querySelector('svg')), text: d.textContent.trim(), sameSize: Math.abs(b.width - f.width) < 1 && Math.abs(b.height - f.height) < 1 }; });
    check('the card: Download is an icon button, named Download, the size of the social icons', dl.label === 'Download' && dl.title === 'Download' && dl.icon && !dl.text && dl.sameSize, JSON.stringify(dl));
    const hrefs = await p.$$eval('#yearcard-actions [data-post]', (as) => as.map((a) => a.href));
    check('the card: each site\'s share page with the line and the short link', hrefs.length === 3
      && hrefs.every((h) => decodeURIComponent(h).includes(`${site.BASE}/y/Sh0rtL1nk_9`))
      && /^https:\/\/www\.facebook\.com\/sharer/.test(hrefs[0]) && /^https:\/\/x\.com\/intent\/post/.test(hrefs[1]) && /^https:\/\/wa\.me\//.test(hrefs[2]), hrefs.join(' '));
    // No share sheet in this browser: Share… copies the picture.
    await p.evaluate(() => navigator.clipboard.writeText('-'));
    const noSheet = await p.evaluate(() => typeof navigator.share !== 'function');
    await p.click('#yearcard-share');
    const viaShare = await p.waitForFunction(async () => (await navigator.clipboard.read()).some((i) => i.types.includes('image/png')), null, { timeout: 5000 }).then(() => true, () => false);
    check('the card: with no share sheet, Share… copies the picture', !noSheet || viaShare, `share sheet here: ${!noSheet}`);

    await p.click('#yearcard-x');
    // Settings' switch turns the hat (and the snow) off.
    await p.click('#settings-open').catch(() => p.click('#account-open'));
    await p.click('#settings-tab-options').catch(() => {});
    const option = await p.locator('#snow-option').isVisible();
    check('21 December: Settings, Options has the Christmas switch', option);
    if (option) await p.uncheck('#snow-on');
    check('the switch off: no hat', !(await p.evaluate(() => Boolean(document.querySelector('.brand .santa-hat')))));
    await ctx.close();
  }
  // The card's buttons stay in view on a 13" laptop and a phone, beside Close; Share with the system's share sheet.
  for (const [name, view, lang] of [['a 13" laptop (1440 x 900)', { viewport: { width: 1440, height: 900 } }], ['a laptop of 800 high', { viewport: { width: 1280, height: 800 } }],
    // A Mac's Chrome at 1440 x 900 leaves about 760 for the page (its bars): the note was cut there after one line.
    ['Chrome on a 13" Mac (1440 x 760)', { viewport: { width: 1440, height: 760 } }], ['a laptop of 700 high', { viewport: { width: 1280, height: 700 } }], ['a short window (1280 x 600)', { viewport: { width: 1280, height: 600 } }],
    ['a phone', { ...devices['iPhone 13'] }], ['a small phone (320 wide)', { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }],
    // Review C86: a longer Share… (Portuguese "Compartilhar…") at 360 and 390 wide.
    ['a phone of 360 in Portuguese', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true }, 'pt'],
    ['a phone of 390 in Portuguese', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'pt']]) {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: { ...seen, ...(lang ? { 'cm0102-lang': lang } : {}) }, view, share: true });
    await toGame(p);
    await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
    await p.click('#help-open');
    await p.click('#help-yearcard');
    await p.waitForSelector('#yearcard[open] #yearcard-share', { timeout: 30000 });
    const seen2 = await p.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const inView = (id) => { const b = r(id); return b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; };
      return { social: ['facebook', 'x', 'whatsapp'].every((k) => { const b = document.querySelector(`[data-post="${k}"]`).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }),
        share: inView('yearcard-share'), canvas: inView('yearcard-canvas') && r('yearcard-canvas').bottom <= r('yearcard-body').bottom + 1,
        primary: document.getElementById('yearcard-share').classList.contains('primary'),
        fits: (() => { const d = document.getElementById('yearcard').getBoundingClientRect();
          return [...document.querySelectorAll('#yearcard-actions > *, #yearcard-x')].every((e) => { const b = e.getBoundingClientRect(); return b.left >= d.left - 0.5 && b.right <= d.right + 0.5; })
            && document.documentElement.scrollWidth <= innerWidth; })(),
        noteSeen: (() => { const body = document.getElementById('yearcard-body'), n = body.querySelector('.yc-note'), b = body.getBoundingClientRect(), nb = n.getBoundingClientRect();
          return body.scrollHeight <= body.clientHeight + 1 && nb.top >= b.top - 1 && nb.bottom <= b.bottom + 1 && nb.height > 20; })(),
        note: (() => { const n = document.querySelector('#yearcard-body .yc-note'), b = document.getElementById('yearcard-body').getBoundingClientRect(), nb = n.getBoundingClientRect();
          return n.scrollWidth <= n.clientWidth + 1 && nb.right <= b.right + 1; })() };
    });
    check(`the card on ${name}: every button inside the dialog, no sideways scroll`, seen2.fits, JSON.stringify(seen2));
    check(`the card on ${name}: the note under the card wraps, not cut`, seen2.note, JSON.stringify(seen2));
    if (!/phone/.test(name)) check(`the card on ${name}: the whole note in view, the dialog's body not scrolled`, seen2.noteSeen, JSON.stringify(seen2));
    // Review C89: on a phone the card keeps at least 200 px of height (it scrolls with the body there, as before).
    if (/phone/.test(name)) {
      const h = await p.evaluate(() => Math.round(document.getElementById('yearcard-canvas').getBoundingClientRect().height));
      check(`the card on ${name}: at least 200 px high`, h >= 199, `${h} px`);
    }
    if (/Mac/.test(name)) {
      // A real career's facts run longer (long names, several trophies): four more lines, and the note still in view.
      const tall = await p.evaluate(() => {
        const ul = document.querySelector('#yearcard-body .yc-facts');
        for (let i = 0; i < 4; i++) { const li = document.createElement('li'); li.textContent = 'Biggest signing: Alessandro Nesta Pellegrini Bernardini, Internazionale Milano (£25.5m) and more words that wrap'; ul.append(li); }
        const body = document.getElementById('yearcard-body'), b = body.getBoundingClientRect(), nb = body.querySelector('.yc-note').getBoundingClientRect();
        return { scrolls: body.scrollHeight > body.clientHeight + 1, noteBottom: Math.round(nb.bottom), bodyBottom: Math.round(b.bottom), canvas: Math.round(document.getElementById('yearcard-canvas').getBoundingClientRect().height) };
      });
      check(`the card on ${name}, with longer facts: the card shrinks, the whole note stays in view`, !tall.scrolls && tall.noteBottom <= tall.bodyBottom + 1, JSON.stringify(tall));
    }
    check(`the card on ${name}: Share (main) and the icons in view, with the whole card, no scrolling`, seen2.share && seen2.social && seen2.canvas && seen2.primary, JSON.stringify(seen2));
    // The owner, 10 December 2026 (UI/UX decision): the X is the one close; no Close in the footer. The footer is one
    // row (Share… and the four icons, 8 px apart), or where that does not fit, Share… the whole first row and the four
    // icons sharing the second evenly: never a lone orphan. Every target at least 44 px.
    const foot = await p.evaluate(() => {
      const items = [...document.querySelectorAll('#yearcard-actions > *')].map((e) => ({ id: e.id || e.dataset.post, b: e.getBoundingClientRect() }));
      const a = document.getElementById('yearcard-actions').getBoundingClientRect(), rows = [];
      for (const it of items) { const mid = (b) => (b.top + b.bottom) / 2, row = rows.find((r) => Math.abs(mid(r[0].b) - mid(it.b)) < 3); if (row) row.push(it); else rows.push([it]); }
      const gaps = rows.flatMap((r) => r.slice(1).map((it, i) => Math.round(it.b.left - r[i].b.right)));
      const small = [...items, { id: 'x', b: document.getElementById('yearcard-x').getBoundingClientRect() }].filter((it) => it.b.width < 43.5 || it.b.height < 43.5).map((it) => it.id);
      const ws = (rows[1] ?? []).map((it) => it.b.width);
      return { close: !!document.getElementById('yearcard-close'), footButtons: document.querySelectorAll('#yearcard .dlg-foot button:not(#yearcard-actions *)').length,
        rows: rows.map((r) => r.map((it) => it.id)), gaps, small,
        layout: rows.length === 1 ? 'one row' : rows.length === 2 && rows[0].length === 1 && rows[0][0].id === 'yearcard-share' && Math.abs(rows[0][0].b.width - a.width) < 1.5
          && rows[1].length === 4 && Math.max(...ws) - Math.min(...ws) < 1.5 && Math.abs(rows[1][0].b.left - a.left) < 1.5 && Math.abs(rows[1][3].b.right - a.right) < 1.5
          && (() => { const g = rows[1].slice(1).map((it, i) => it.b.left - rows[1][i].b.right); return Math.max(...g) - Math.min(...g) < 1.5; })() ? 'Share…, then the four icons' : 'other',
        square: items.filter((it) => it.id !== 'yearcard-share').every((it) => Math.abs(it.b.width - it.b.height) < 1),
        brand: Object.fromEntries(['facebook', 'x', 'whatsapp'].map((k) => [k, getComputedStyle(document.querySelector(`[data-post="${k}"]`)).backgroundColor])) };
    });
    check(`the card on ${name}: no Close in the footer (the X closes it)`, !foot.close && foot.footButtons === 0, JSON.stringify(foot));
    check(`the card on ${name}: the footer one row, or Share… then the four square icons spread evenly (no orphan), 8 px apart on one row`, foot.layout !== 'other' && (foot.layout !== 'one row' || foot.gaps.every((g) => g === 8)) && foot.square, JSON.stringify(foot));
    check(`the card on ${name}: every button at least 44 px`, foot.small.length === 0, JSON.stringify(foot.small));
    check(`the card on ${name}: Facebook, X and WhatsApp in their brands' colours`, foot.brand.facebook === 'rgb(24, 119, 242)' && foot.brand.x === 'rgb(0, 0, 0)' && foot.brand.whatsapp === 'rgb(37, 211, 102)', JSON.stringify(foot.brand));
    if (!/phone/.test(name)) check(`the card on ${name}: Share… and the four icons on one row`, foot.layout === 'one row', JSON.stringify(foot.rows));
    // The owner, 10 December 2026 (an iPhone): an X at the dialog's top right closes it; a 44 px tap target, named
    // Close in the page's language, in view, inside the dialog and clear of the title's text.
    const x = await p.evaluate(() => {
      const el = document.getElementById('yearcard-x'), d = document.getElementById('yearcard').getBoundingClientRect();
      if (!el) return { missing: true };
      const b = el.getBoundingClientRect(), range = document.createRange();
      range.selectNodeContents(document.getElementById('yearcard-title'));
      const title = [...range.getClientRects()];
      const hit = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2);
      return { w: Math.round(b.width), h: Math.round(b.height), label: el.getAttribute('aria-label'),
        inView: b.top >= 0 && b.bottom <= innerHeight && b.left >= d.left - 0.5 && b.right <= d.right + 0.5,
        topRight: b.top - d.top < 30 && d.right - b.right < 30,
        clear: title.every((t) => t.right <= b.left || t.left >= b.right || t.bottom <= b.top || t.top >= b.bottom),
        onTop: el.contains(hit) };
    });
    check(`the card on ${name}: an X at the top right, 44 px to tap, named Close, clear of the title`,
      x.w >= 44 && x.h >= 44 && x.label === (lang === 'pt' ? 'Fechar' : 'Close') && x.inView && x.topRight && x.clear && x.onTop, JSON.stringify(x));
    await shot(p, `yearcard-${name.replace(/\W+/g, '-')}`);
    await p.click('#yearcard-share');
    const shared = await p.waitForFunction(() => window.__shared.length, null, { timeout: 5000 }).then(() => p.evaluate(() => window.__shared[0]), () => null);
    check(`the card on ${name}: Share gives the share sheet the PNG and the site`, /\.png image\/png/.test(shared?.files?.[0] ?? '') && (shared?.text ?? '').includes(`${site.BASE}/y/Sh0rtL1nk_9`), JSON.stringify(shared));
    if (!x.missing) await (view.hasTouch ? p.tap('#yearcard-x') : p.click('#yearcard-x'));
    check(`the card on ${name}: the X closes it`, !x.missing && await p.waitForFunction(() => !document.getElementById('yearcard').open, null, { timeout: 3000 }).then(() => true, () => false));
    if (/1440 x 900/.test(name)) {
      // Keyboard: Escape still closes; the X first in the tab order (top right, as read), then the card's buttons, Close last.
      // The game takes the focus as it starts (loader.js): wait for it, so the focus checked below is the card's.
      await p.waitForSelector('#canvas[data-engine="1"]', { timeout: 120000 }).catch(() => {});
      if (!await p.locator('#help-yearcard').isVisible()) await p.click('#help-open');
      await p.click('#help-yearcard');
      await p.waitForSelector('#yearcard[open] #yearcard-share', { timeout: 30000 });
      const order = await p.evaluate(() => [...document.querySelectorAll('#yearcard button, #yearcard a[href]')].filter((e) => !e.closest('[hidden]')).map((e) => e.id || e.dataset.post));
      const first = await p.evaluate(() => document.activeElement?.id);
      check('the card: the focus on the X when it opens; the tab order the X, Share…, the icons', first === 'yearcard-x'
        && JSON.stringify(order) === JSON.stringify(['yearcard-x', 'yearcard-share', 'facebook', 'x', 'whatsapp', 'yearcard-download']), `${first} ${JSON.stringify(order)}`);
      await p.keyboard.press('Escape');
      const closed = () => p.waitForFunction(() => !document.getElementById('yearcard').open, null, { timeout: 3000 }).then(() => true, () => false);
      check('the card: Escape still closes it', await closed());
      const back = await p.evaluate(() => document.activeElement?.id);
      check('the card: on close, the focus back on Help (it was opened from there)', back === 'help-open', back);
      // A tap on the backdrop (outside the dialog) closes it; one inside it does not.
      await p.click('#help-open');
      await p.click('#help-yearcard');
      await p.waitForSelector('#yearcard[open] #yearcard-share', { timeout: 30000 });
      const d = await p.evaluate(() => { const b = document.getElementById('yearcard').getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; });
      await p.mouse.click(d.left + 8, d.top + 8);
      check('the card: a click inside the dialog, off its buttons, keeps it open', await p.evaluate(() => document.getElementById('yearcard').open));
      // Review C93: a drag that starts on the note (selecting its text) and ends on the backdrop keeps it open.
      const n = await p.evaluate(() => { const b = document.querySelector('#yearcard .yc-note').getBoundingClientRect(); return { x: b.left + 10, y: (b.top + b.bottom) / 2 }; });
      await p.mouse.move(n.x, n.y);
      await p.mouse.down();
      await p.mouse.move(d.right + 40, n.y, { steps: 5 });
      await p.mouse.up();
      check('the card: a text drag from the note out onto the backdrop keeps it open (C93)', await p.evaluate(() => document.getElementById('yearcard').open));
      await p.mouse.click(Math.max(4, d.left - 30), (d.top + d.bottom) / 2);
      check('the card: a click on the backdrop closes it', await closed());
    }
    await ctx.close();
  }
  // The switch stays off on the next visit: no snow, no hat.
  {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: { ...seen, 'cm0102-christmas-off': '1' } });
    await p.waitForTimeout(400);
    check('the switch off, the next visit: no snow (none over the picture either), no hat', await p.evaluate(() => !document.getElementById('snow') && !document.querySelector('.brand .santa-hat')));
    await ctx.close();
  }
  // A save's load ("Loading game data", the engine's progress line) stops the snow over the picture at once.
  {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: seen });
    await toGame(p);
    const over = () => p.evaluate(() => {
      const snow = document.getElementById('snow'), g = document.getElementById('canvas').getBoundingClientRect();
      if (!snow) return -1;
      const s0 = snow.getBoundingClientRect();
      const d = snow.getContext('2d').getImageData(Math.ceil(g.left - s0.left), Math.ceil(g.top - s0.top), Math.floor(g.width), Math.floor(g.height)).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return n;
    });
    await p.waitForTimeout(1000);
    const before = await over();
    await p.evaluate(() => window.Module.print('recomp: progress: Loading game data'));
    await p.waitForTimeout(300);
    const after = await over();
    check('loading a save: the snow over the picture stops at once', before > 0 && after === 0, `before ${before}, after ${after}`);
    await ctx.close();
  }
  // Reduced motion: no falling snow; the hat stays.
  {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: seen, reduced: true });
    await p.waitForTimeout(400);
    check('prefers-reduced-motion: no falling snow, the hat stays', await p.evaluate(() => !document.getElementById('snow') && Boolean(document.querySelector('.brand .santa-hat'))));
    await ctx.close();
  }
  // Outside the days: none of it.
  for (const [day, cardToo] of [['2026-12-19T23:00:00Z', false], ['2027-01-02T10:00:00Z', true], ['2027-01-07T10:00:00Z', false]]) {
    const { ctx, p } = await page(ME(), { clock: day, local: seen });
    await p.waitForTimeout(400);
    const out = await p.evaluate(() => ({ snow: Boolean(document.getElementById('snow')), hat: Boolean(document.querySelector('.brand .santa-hat')),
      panel: document.getElementById('whatsnew').open }));
    check(`${day.slice(0, 10)}: no snow, no hat, no Christmas note`, !out.snow && !out.hat && !out.panel, JSON.stringify(out));
    await toGame(p);
    await p.click('#help-open');
    const row = await p.locator('#help-yearcard-row').isVisible();
    check(`${day.slice(0, 10)}: Your 2026 in CM ${cardToo ? 'still in Help (until 6 January)' : 'not in Help'}`, row === cardToo);
    await ctx.close();
  }
  // 24 December: the note in What's new, before the start box, with its button to the card.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, cloudFrom: 'christmas', christmas: { until: '2027-01-02T00:00:00Z' }, shown: { tour: true, news: '2026-12-07' } }),
      { clock: '2026-12-24T09:00:00Z', local: seen });
    const opened = await p.waitForFunction(() => document.getElementById('whatsnew')?.open, null, { timeout: 15000 }).then(() => true, () => false);
    const text = opened ? await p.locator('#whatsnew-body').innerText() : '';
    check('24 December: What\'s new opens with the note', opened && /Merry Christmas! Thank you for playing CM 01\/02 with us this year\./.test(text) && /Mike/.test(text), text.slice(0, 160));
    await shot(p, 'whatsnew-24-december');
    const button = p.locator('#whatsnew-body .wn-show[data-where="yearcard"]');
    check('24 December: the note\'s button to Your 2026 in CM', await button.isVisible());
    await button.click();
    await toGame(p);
    await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
    const card = await p.waitForSelector('#yearcard[open]', { timeout: 15000 }).then(() => true, () => false);
    check('24 December: the button opens the card once the game runs', card);
    await ctx.close();
  }
  // A share sheet that takes no file: Share… gives it the line and the link.
  {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: seen });
    await ctx.addInitScript(() => { window.__shared = []; navigator.canShare = () => false; navigator.share = async (d) => { window.__shared.push(d); }; });
    await p.reload();
    await toGame(p);
    await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
    await p.click('#help-open');
    await p.click('#help-yearcard');
    await p.waitForSelector('#yearcard[open] #yearcard-share', { timeout: 30000 });
    await p.click('#yearcard-share');
    const d = await p.waitForFunction(() => window.__shared[0], null, { timeout: 5000 }).then(() => p.evaluate(() => window.__shared[0]), () => null);
    check('the card: a share sheet without files gets the line and the link', d && !d.files && d.url === `${site.BASE}/y/Sh0rtL1nk_9` && /2026/.test(d.text), JSON.stringify(d));
    await ctx.close();
  }
  // The signed link: asked for as the card is drawn. Failed: the shares carry the bare address. Slow: an icon tapped
  // meanwhile opens its window at once and goes on to the signed link when it comes.
  for (const mode of ['fail', 'slow']) {
    const { ctx, p } = await page(ME(), { clock: '2026-12-21T10:00:00Z', local: seen, link: mode });
    await toGame(p);
    await p.evaluate((a) => window.Module.FS.writeFile('/user/Juventus 2002-05-30.sav', new Uint8Array(a)), Array.from(withCareer));
    await p.click('#help-open');
    await p.click('#help-yearcard');
    await p.waitForSelector('#yearcard[open] [data-post="x"]', { timeout: 30000 });
    if (mode === 'fail') {
      await p.waitForTimeout(800);
      const hrefs = await p.$$eval('#yearcard-actions [data-post]', (as) => as.map((a) => decodeURIComponent(a.href)));
      check('the signed link failed: each icon shares the bare address', hrefs.every((h) => /https:\/\/cm0102\.app(?!\/y)/.test(h)) && hrefs.every((h) => !/\/y\/2026/.test(h)), hrefs.join(' '));
    } else {
      await ctx.route('https://x.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'x' }));
      const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 5000 }), p.click('[data-post="x"]')]);
      const went = await popup.waitForURL(/x\.com\/intent\/post/, { timeout: 8000 }).then(() => decodeURIComponent(popup.url()), () => popup.url());
      check('the signed link slow: the icon\'s window opens on the tap, then goes to the share page with the signed link', went.includes(`url=${site.BASE}/y/Sh0rtL1nk_9`), went);
    }
    await ctx.close();
  }
  // A paying player (Membership by payment): the note's thank-you, and Account's line, never the gift's words.
  {
    const { ctx, p } = await page(ME({ level: 'legend', cloud: true, cloudFrom: 'membership', paying: true, christmas: { until: '2027-01-02T00:00:00Z' }, shown: { tour: true, news: '2026-12-07' } }),
      { clock: '2026-12-24T09:00:00Z', local: seen });
    const opened = await p.waitForFunction(() => document.getElementById('whatsnew')?.open, null, { timeout: 15000 }).then(() => true, () => false);
    const text = opened ? await p.locator('#whatsnew-body').innerText() : '';
    check('a paying player, 24 December: the thank-you note, without "every signed-in player is a Club Legend" or Cloud Saves',
      /and for supporting it/.test(text) && !/everything is yours/.test(text) && !/Cloud Saves/.test(text), text.slice(0, 200));
    await p.locator('#whatsnew-ok').click();
    const acc = await accountText(p);
    check('a paying player: Account thanks, and says nothing of a gift to every player', /A Christmas thank-you for your support/.test(acc) && !/Our Christmas gift to you/.test(acc), acc.slice(0, 200));
    await shot(p, 'account-paying-christmas');
    await ctx.close();
  }
  // A paying player after Christmas, should a kept line ever reach the page: no warm line, no toast.
  {
    const { ctx, p } = await page(ME({ paying: true, kept: { count: 1, until: '2027-01-15T00:00:00.000Z', christmas: true } }));
    await p.waitForTimeout(2500);
    check('a paying player after Christmas: no warm toast', !(await p.evaluate(() => /Hope you enjoyed Christmas/.test(document.body.innerText))));
    const acc = await accountText(p);
    check('a paying player after Christmas: no warm line in Account', !/Hope you enjoyed Christmas/.test(acc));
    await ctx.close();
  }
  // The monthly draw: no invitation for a player who pays for Club Legend (the prize is what they have); a paying Squad
  // Player and a free player still get it; a paying Club Legend in the draw can still leave it.
  {
    const month = '2026-12', DRAW = (joined) => ({ on: true, month, joined, drawOn: '2027-01-01', entries: 3, last: null });
    for (const [name, user, joined, card, line] of [
      ['a free player', {}, false, true, /Join the draw/],
      ['a paying Squad Player', { paying: true, paidLevel: 'squad', level: 'squad', cloud: true, cloudFrom: 'membership' }, false, true, /Join the draw/],
      ['a paying Club Legend', { paying: true, paidLevel: 'legend', level: 'legend', cloud: true, cloudFrom: 'membership' }, false, false, null],
      ['a paying Club Legend in the draw', { paying: true, paidLevel: 'legend', level: 'legend', cloud: true, cloudFrom: 'membership' }, true, false, /Leave the draw/],
    ]) {
      const { ctx, p } = await page(ME(user), { clock: '2026-12-10T10:00:00Z', local: { ...seen, 'cm0102-christmas-off': '1' }, draw: DRAW(joined) });
      await toGame(p);
      const shown = await p.waitForFunction(() => /Win a month of Club Legend/.test(document.getElementById('draw-card')?.textContent ?? '')
        && !document.getElementById('draw-card').hidden, null, { timeout: 6000 }).then(() => true, () => false);
      check(`the draw, ${name}: the invitation card ${card ? 'shows' : 'does not show'}`, shown === card);
      if (shown) await p.click('#draw-later');
      await p.click('#account-open');
      await p.waitForSelector('#account[open] #account-body p');
      const text = (await p.locator('#account-draw').innerText()).trim();
      check(`the draw, ${name}: Account ${line ? `has ${line.source}` : 'has no draw line'}`, line ? line.test(text) : text === '', text);
      if (!line || /Leave/.test(line.source)) check(`the draw, ${name}: no invitation in Account`, !/Win a month/.test(text));
      await ctx.close();
    }
  }
  // The draw's news of a winner ("… won a month of Club Legend … free to join"): never to a player who pays for Club
  // Legend, in the draw or not; a free player and a paying Squad Player get it.
  {
    const NEWS = (joined) => ({ on: true, month: '2026-12', joined, drawOn: '2027-01-01', entries: 3, last: { month: '2026-11', shown: 'Ana S.' } });
    for (const [name, user, joined, shows] of [
      ['a free player', {}, false, true],
      ['a paying Squad Player', { paying: true, paidLevel: 'squad', level: 'squad', cloud: true, cloudFrom: 'membership' }, false, true],
      ['a paying Club Legend', { paying: true, paidLevel: 'legend', level: 'legend', cloud: true, cloudFrom: 'membership' }, false, false],
      ['a paying Club Legend in the draw', { paying: true, paidLevel: 'legend', level: 'legend', cloud: true, cloudFrom: 'membership' }, true, false],
    ]) {
      const { ctx, p } = await page(ME(user), { clock: '2026-12-10T10:00:00Z', local: { ...seen, 'cm0102-christmas-off': '1' }, draw: NEWS(joined) });
      await toGame(p);
      const news = await p.waitForFunction(() => /won a month of Club Legend/.test(document.getElementById('draw-card')?.textContent ?? '')
        && !document.getElementById('draw-card').hidden, null, { timeout: 6000 }).then(() => true, () => false);
      const any = await p.evaluate(() => !document.getElementById('draw-card').hidden && /free to join|Free to join/.test(document.getElementById('draw-card').textContent));
      check(`the draw's winner news, ${name}: ${shows ? 'shows' : 'not shown, nor any card saying it is free'}`, news === shows && (shows || !any));
      await ctx.close();
    }
  }
  // 23 December: the note is not out yet.
  {
    const { ctx, p } = await page(ME({ shown: { tour: true, news: '2026-12-07' } }), { clock: '2026-12-23T23:00:00Z', local: seen });
    await p.waitForTimeout(1500);
    check('23 December: no note yet', !(await p.evaluate(() => document.getElementById('whatsnew').open)));
    await ctx.close();
  }
  // The admin page at Christmas: a free account shows its own level and the Christmas line, and can still be given one.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { authorization: `Bearer ${TOKEN}` } });
    await ctx.route('**/api/admin/stats*', async (r) => {
      try {
        const res = await r.fetch(), data = await res.json();
        data.accountsOn = true;
        data.people = [{ id: 'g:7700001', kind: 'account', email: 'xmas@example.com', name: 'Xmas', first: Date.now(), last: Date.now(), seconds: 0, sessions: 0, days: 0, reports: 0,
          plan: { level: 'legend', cloud: true, from: 'christmas', given: false, givenLevel: null, paidLevel: null, admin: false, christmasUntil: '2027-01-02T00:00:00Z',
            cloudOwn: false, ownLevel: 'free', readFailed: false } }, ...(data.people ?? [])];
        data.totals.people = data.people.length;
        await r.fulfill({ response: res, json: data });
      } catch { /* the page went */ }
    });
    const a = await ctx.newPage();
    a.on('pageerror', (e) => errors.push(e.message));
    await a.goto(`${site.BASE}/admin#people`);
    await a.waitForSelector('#people tr.person');
    const row = a.locator('#people tr.person', { hasText: 'xmas@example.com' });
    const text = (await row.locator('.plan').textContent()).replace(/\s+/g, ' ').trim();
    check('admin, People at Christmas: the Christmas line and the account\'s own level', /Club Legend · Christmas, to (1 Jan 2027|Jan 1, 2027)/.test(text) && /Free/.test(text), text);
    check('admin, People at Christmas: Give Squad Player and Give Club Legend are still there', await row.locator('[data-give-level="legend"]').count() === 1
      && await row.locator('[data-give-level="squad"]').count() === 1);
    await ctx.close();
  }
  // The privacy page names the year card: what goes to the server, what it keeps, who sees a shared card (review C88).
  {
    const html = await (await fetch(`${site.BASE}/privacy`)).text();
    const part = /<h2>Your year card<\/h2>\s*<p>([\s\S]*?)<\/p>/.exec(html)?.[1].replace(/\s+/g, ' ') ?? '';
    check('privacy: the section "Your year card", with what is sent, what is kept and who sees it',
      /the card's figures and the player and club names on it are sent to our server, which keeps them for 90 days under a short link, with no account and no address linked to them, and then deletes them\./.test(part)
      && /may keep the picture in memory for a while/.test(part) && /Your saved games themselves are never sent for this\./.test(part), part.slice(0, 160));
  }
  check('no page errors', !errors.length, errors.join(' | '));
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'christmas check: all ok' : 'christmas check: FAILED');
process.exit(ok ? 0 : 1);
