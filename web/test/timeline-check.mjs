// The timeline of a career on the page, in a real browser with the stand-in engine (early access 'career-timeline'): in Season review
// of a save and in Careers, what a season shows, its Review button and the way back; the PDF and the picture, read back; Share;
// one season and forty, long names, a computer and a phone; who still has the plain list, and who sees nothing of it.
// careers-site.mjs has the page, diarybook-fake.mjs the made-up careers. Needs Playwright and the checks' build:
// node web/build-app.mjs --check, then NODE_PATH=$(npm root -g) node web/test/timeline-check.mjs [screenshot folder]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { builtSave } from './career-fake.mjs';
import { chromium, devices, openCareer, openPage, openTab, startSite, toGame } from './careers-site.mjs';
import { career, HARTLEY, long, madeUp, winner } from './diarybook-fake.mjs';
import { readPdf, textsOf } from './pdf-read.mjs';

const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startSite(), browser = await chromium.launch();
const LAPTOP = { viewport: { width: 1280, height: 900 } }, PHONE = devices['iPhone 15'], SIDEWAYS = devices['iPhone 15 landscape'];
// Anna Testa's three seasons at Harbour City (third, champions, second), and Tom Hartley's two at Bury.
const [HARBOUR, BURY, YORK] = [0, 1, 2], LEAGUE = 7, CUP = 351, SAVE = 'Harbour 2004.sav';
const real = await builtSave({ date: [2004, 200], clubs: ['Harbour City', 'Bury', 'York City'], comps: [[LEAGUE, 'English Second Division'], [CUP, 'English FA Cup']],
  managers: [{ first: 'Anna', second: 'Testa', club: HARBOUR, finishes: [[2002, 130, HARBOUR, LEAGUE, 3], [2003, 130, HARBOUR, LEAGUE, 1], [2004, 130, HARBOUR, LEAGUE, 2]] },
    { first: 'Tom', second: 'Hartley', club: BURY, finishes: [[2003, 130, BURY, LEAGUE, 2], [2004, 130, BURY, LEAGUE, 1]] }],
  tables: [[HARBOUR, 3, 1, 2], [BURY, 1, 2, 1], [YORK, 2, 3, 3]].flatMap(([club, ...places]) => places.map((pos, i) => [2001 + i, LEAGUE, club, pos, 4, 4 - pos, 0, pos, 9 - pos, 4, 3 * (4 - pos)])),
  trophies: [[LEAGUE, 2003, HARBOUR, YORK], [LEAGUE, 2004, BURY, HARBOUR]],
  matches: [2001, 2002, 2003].flatMap((y) => [[LEAGUE, HARBOUR, BURY, 2, 1, y, 300], [LEAGUE, YORK, HARBOUR, 0, 0, y + 1, 60]]),
  players: [{ first: 'Per', second: 'Holm', records: [2001, 2002, 2003].map((y) => [y, HARBOUR, 0, 40, 8, 290, 3]) }] });

const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/[ \u00a0]+/g, ' ');
const says = async (p, at, re) => { let x = ''; for (let i = 0; i < 100; i++) { x = await text(p, at); if (re.test(x)) break; await p.waitForTimeout(100); } return x; };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `timeline-${name}.png`) }); };
// What sticks out of the window's panel, or of the screen.
const sideways = (p, dialog) => p.evaluate((d) => {
  const box = document.querySelector(`${d} .dlg-body`), edge = Math.min(box.getBoundingClientRect().right, innerWidth) + 1;
  return [...(box.scrollWidth > box.clientWidth + 1 ? [`the panel by ${box.scrollWidth - box.clientWidth}`] : []), ...[...box.querySelectorAll('cm-timeline *')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName}.${e.className}`).slice(0, 4)];
}, dialog);
// The line of the timeline goes through the middle of every mark.
const onLine = (p) => p.evaluate(() => [...document.querySelectorAll('cm-timeline .mark')].every((m) => { const b = m.getBoundingClientRect(), li = m.closest('li'), l = li.getBoundingClientRect().left + parseFloat(getComputedStyle(li, '::before').left) + 1; return Math.abs(b.left + b.width / 2 - l) < 1; }));
const logOf = (p) => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
const inPage = async (label, dev, opts, fn) => {
  const ctx = await browser.newContext({ acceptDownloads: true, ...dev });
  try {
    if (opts.share) await ctx.addInitScript((how) => {
      window.__shared = []; let refuse = how === 'refused';
      navigator.canShare = (d) => Boolean(d.files?.every((f) => ['application/pdf', 'image/png'].includes(f.type)));
      navigator.share = async (d) => { if (refuse) { refuse = false; throw new DOMException('no press', 'NotAllowedError'); } window.__shared.push(d.files.map((f) => [f.name, f.type, f.size])); };
    }, opts.share); else await ctx.addInitScript(() => { navigator.canShare = undefined; });
    const o = await openPage(site, ctx, opts);
    await fn({ ctx, ...o });
    const wrong = [...o.errors, ...(await logOf(o.p)).split('\n').filter((l) => /a screen's error|career story as \w+: [^\d]/.test(l))];
    check(`${label}: no error on the page`, wrong.length === 0, wrong.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await ctx.close(); }
};
async function openReview(p) {
  await p.click('#saves-open');
  await p.locator(`#saves-list tr:has-text("${SAVE}") button[data-review]`).click();
  await p.waitForSelector('#review rv-seasons li');
}
async function openTimeline(p, one) {
  await openTab(p);
  await openCareer(p, one.rec.id);
  await p.click('#cd-tab-timeline');
  await p.waitForSelector('#cd-timeline .stop');
}
// Opens Share the story, and waits until it stands: a second press would close it.
async function openShare(p) { await p.click('[data-story-share]'); await p.waitForSelector('[data-story-box]'); }
// Presses a button of Share the story and gives the file that comes: { name, bytes }.
async function save(p, what) {
  if (!await p.isVisible('[data-story-box]')) await openShare(p);
  await p.waitForSelector(`[data-story="${what}"]:not([aria-disabled])`);
  const [d] = await Promise.all([p.waitForEvent('download'), p.click(`[data-story="${what}"]`)]);
  const bytes = readFileSync(await d.path());
  if (SHOTS) writeFileSync(join(SHOTS, d.suggestedFilename()), bytes);
  return { name: d.suggestedFilename(), bytes };
}
// The picture as the browser reads it: its size, and that something light is drawn at its top and its foot.
const pictureOf = async (p, bytes) => p.evaluate(async (b64) => {
  const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: img.width, height: 200 }), g = c.getContext('2d', { willReadFrequently: true });
  const light = (y) => { g.clearRect(0, 0, c.width, 200); g.drawImage(img, 0, -y); const d = g.getImageData(0, 0, c.width, 200).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 1] > 150) n++; return n; };
  return { width: img.width, height: img.height, top: light(60), foot: light(img.height - 200) };
}, bytes.toString('base64'));
const made = (one) => ({ careers: [one.rec], files: [{ name: 'Career.sav', size: 1201, at: Date.parse('2026-12-20T18:00:00Z'), of: one }] });

const inReview = () => inPage('Season review', LAPTOP, { who: 'story', saves: { [SAVE]: real } }, async ({ p }) => {
  await openReview(p);
  await p.waitForSelector('#review .stop');
  check('Club Legend: the timeline with the badge', /Early access/.test(await text(p, '#review cm-timeline .early-badge')) && !await p.locator('#review .rv-seasons').count());
  const pick = p.locator('#review-manager');
  check('a save with more managers: the choice is there, and the one with the most seasons first', (await pick.locator('option').allInnerTexts()).filter((x) => /Testa|Hartley/.test(x)).length === 2 && /Anna Testa/.test(await text(p, '#review cm-timeline .who')), [await pick.locator('option').allInnerTexts(), await text(p, '#review cm-timeline .who')]);
  const gold = await says(p, '#review .stop.gold', /First league title/);
  check('a season of titles stands out, with its trophies and events', /2002\/03\s+Champions\s+English Second Division\s+First league title/.test(gold) && await p.locator('#review .stop.gold .mark img').count() === 1, gold);
  check('the newest season first, as the list was', (await p.locator('#review .stop .year').allInnerTexts()).join() === '2004/05,2003/04,2002/03,2001/02', await p.locator('#review .stop .year').allInnerTexts());
  check('the line goes through every mark', await onLine(p));
  await shot(p, 'review');
  // Left before its players are read, a list reads them when it is back: here they are read first.
  await p.waitForFunction(() => /timeline, 3 seasons read/.test(document.getElementById('log').textContent), null, { timeout: 15000 }).catch(() => {});
  await p.click('#review [data-review-year="2002"]');
  await p.waitForSelector('#review .rv-facts');
  check('Review opens the season as before', /Harbour City 2002\/03/.test(await text(p, '#review .rv-big')));
  await p.keyboard.press('Tab');
  await p.click('#review [data-review-back]');
  await p.waitForSelector('#review .stop');
  check('and back again the focus is on its button', await p.waitForFunction(() => document.activeElement?.dataset.reviewYear === '2002', null, { timeout: 5000 }).then(() => true, () => false));
  await p.waitForTimeout(500);                                       // a second reading would begin 100 ms after the list is back
  check('back again nothing is read twice', (await logOf(p)).split('\n').filter((l) => /timeline, 3 seasons read/.test(l)).length === 1, (await logOf(p)).split('\n').filter((l) => /timeline/.test(l)));
  const pickOf = async (name) => pick.selectOption({ label: (await pick.locator('option').allInnerTexts()).find((x) => x.startsWith(name)) });
  await pickOf('Tom Hartley');
  check('another manager has a timeline of their own', /Tom Hartley\s· 2002\/03 – 2003\/04 · 2 seasons/.test(await says(p, '#review .sum', /Tom Hartley/)));
  await pickOf('Anna Testa');
  await says(p, '#review .sum', /Anna Testa/);

  const sent = [];
  p.on('request', (r) => { if (r.method() !== 'GET' || !r.url().startsWith(site.BASE)) sent.push(`${r.method()} ${r.url()} ${r.postData()?.slice(0, 200) ?? ''}`); });
  check('a browser without a share sheet for files has the two Save buttons only', (await openShare(p), await p.locator('[data-story-box] button').count()) === 2);
  await shot(p, 'share');
  const pdf = await save(p, 'save-pdf'), pages = textsOf(readPdf(pdf.bytes)), all = pages.flat().join('\n');
  check('Save as PDF gives a PDF with every season', pdf.name === 'Anna Testa, 2001-02 - 2003-04.pdf' && ['Anna Testa', '2001/02', '2002/03', '2003/04', 'Champions', 'Harbour City', 'cm0102.app'].every((x) => all.includes(x)), [pdf.name, all]);
  check('the PDF tells the story from the start', all.indexOf('\n2001/02\n') < all.indexOf('\n2003/04\n'), all);
  const picture = await save(p, 'save-picture'), seen = await pictureOf(p, picture.bytes);
  check('Save as picture gives a PNG', picture.name.endsWith('.png') && seen.width === 1080 && seen.height > 900 && seen.top > 500 && seen.foot > 500, seen);
  check('nothing of it goes to a server', !sent.some((x) => /Testa|Harbour|shares/.test(x)), sent);
});

const inCareers = () => { const m = madeUp(); return inPage('Careers', LAPTOP, { who: 'story', made: m }, async ({ p }) => {
  await openTab(p);
  await openCareer(p, m.tom.rec.id);
  const tabs = await p.locator('#careers [role=tab]').allInnerTexts();
  check('Careers: the tab Timeline beside Seasons and Hall of fame, which stay', tabs.join() === 'Seasons,Timeline,Hall of fame' && await p.locator('#careers .sea').count() === 8, tabs);
  await p.focus('#cd-tab-seasons');
  await p.keyboard.press('ArrowRight');
  await p.waitForSelector('#cd-timeline .stop');
  check('Careers: the tab Timeline, the same timeline', await p.evaluate(() => document.activeElement.id) === 'cd-tab-timeline' && await p.locator('#cd-timeline .stop:not(.gap)').count() === 8);
  await p.keyboard.press('End');
  check('the keys go on to the hall of fame, and round', await p.waitForSelector('#cd-hall', { timeout: 5000 }).then(() => true, () => false));
  await p.keyboard.press('ArrowLeft');
  await p.waitForSelector('#cd-timeline .stop');
  const said = await text(p, '#cd-timeline');
  check('two clubs are two chapters, with the year between them', (await p.locator('#cd-timeline h3').allInnerTexts()).join() === 'Real Betis,Leeds United' && said.includes('2007/08: no season finished at a club.'), said);
  const names = await p.locator('#cd-timeline .cups:visible').allInnerTexts();
  check('the trophies by name, each season’s once', names.map((x) => x.trim()).join() === 'Spanish Cup,European Champions Cup,English League Cup,English FA Cup' && await p.locator('#cd-timeline .cups:visible img').count() === 2, names);
  await shot(p, 'careers');
  const pdf = await save(p, 'save-pdf'), all = textsOf(readPdf(pdf.bytes)).flat().join('\n');
  check('the PDF has the clubs, the titles and the cups by name, and no note', ['Leeds United', 'Real Betis', '2 league titles', 'English FA Cup', 'Óscar Lebrón'].every((x) => all.includes(x)) && !HARTLEY.some((x) => x.note && all.includes(x.note.slice(0, 12))), all);
  await p.locator('#cd-timeline .review').nth(1).click();
  check('its Review opens Season review', await p.waitForSelector('#review[open]', { timeout: 5000 }).then(() => true, () => false));
}); };

const phone = (dev, name) => { const m = made(long(40)); return inPage(name, dev, { who: 'story', made: m, share: 'refused', stored: true }, async ({ p }) => {
  await openTimeline(p, long(40));
  check(`${name}: forty seasons, nothing wider than the screen`, await p.locator('#cd-timeline .stop:not(.gap)').count() === 40 && !(await sideways(p, '#saves')).length, await sideways(p, '#saves'));
  check(`${name}: the line goes through every mark`, await onLine(p));
  const small = await p.locator('#cd-timeline button').evaluateAll((all) => all.filter((b) => b.offsetParent && b.getBoundingClientRect().height < 37.5).map((b) => b.textContent));
  check(`${name}: the buttons are large enough for a finger`, !small.length, small);
  await shot(p, name);
  check(`${name}: the record signing is told`, /Record signing: Aleksandr Vyacheslavovich Ivanov, £23\.4m/.test(await text(p, '#cd-timeline')));
  await openShare(p);
  check(`${name}: four buttons with a share sheet that takes files`, await p.locator('[data-story-box] button').count() === 4 && !(await sideways(p, '#saves')).length, await sideways(p, '#saves'));
  await p.tap('[data-story="share-pdf"]');
  check(`${name}: a share sheet that wants another press: the page says so`, /Your PDF is ready: press Share PDF again\./.test(await says(p, '#toasts, .toast', /ready/)));
  await p.waitForSelector('[data-story="share-pdf"]:not([aria-disabled])');
  await p.tap('[data-story="share-pdf"]');
  const shared = await p.waitForFunction(() => window.__shared[0], null, { timeout: 5000 }).then((x) => x.jsonValue(), () => null);
  check(`${name}: the next press shares it, small`, shared?.[0][1] === 'application/pdf' && shared[0][2] < 150_000, shared);
  const seen = await pictureOf(p, (await save(p, 'save-picture')).bytes);
  check(`${name}: the picture of forty seasons is one, within an iPhone's canvas beside the game`, seen.width * seen.height <= 6_000_100 && seen.width >= 700 && seen.foot > 200, seen);
}); };

// The narrowest phone in a language with long words: the buttons in their box, no club's name cut in a word.
const narrow = () => { const m = made(long(40)); return inPage('320 px in French', { ...PHONE, viewport: { width: 320, height: 640 } }, { who: 'story', made: m, share: 'yes', lang: 'fr' }, async ({ p }) => {
  await openTimeline(p, long(40));
  await openShare(p);
  const out = await p.evaluate(() => { const box = document.querySelector('[data-story-box]').getBoundingClientRect(); return [...document.querySelectorAll('[data-story-box] button')].filter((b) => b.getBoundingClientRect().right > box.right - 8).map((b) => b.textContent); });
  check('320 px in French: the four buttons stay in their box, nothing wider than the screen', await p.locator('[data-story-box] button').count() === 4 && !out.length && !(await sideways(p, '#saves')).length, [out, await sideways(p, '#saves')]);
  const cut = await p.evaluate(() => [...document.querySelectorAll('cm-timeline h3')].filter((h) => { const words = h.textContent.split(' '), lines = new Set(), r = document.createRange(), n = h.firstChild; let at = 0; for (const x of words) { r.setStart(n, at); r.setEnd(n, at + x.length); if (new Set([...r.getClientRects()].map((q) => q.top)).size > 1) lines.add(x); at += x.length + 1; } return lines.size; }).map((h) => h.textContent));
  check('320 px in French: no club’s name is cut in a word', !cut.length, cut);
}); };

// A phone with several trophies in a season: pictures alone, a tap says the name.
const tapped = () => { const c = winner(2); return inPage('trophies on a phone', PHONE, { who: 'story', made: made(c) }, async ({ p }) => {
  await openTimeline(p, c);
  const cup = p.locator('#cd-timeline .cups:visible button').first();
  await cup.tap();
  check('a trophy on a phone says its name at a tap', await text(p, '.cd-tip') === await cup.getAttribute('aria-label') && /European Champions Cup/.test(await text(p, '.cd-tip')), await text(p, '.cd-tip'));
}); };

// The fonts held back, so that a file takes long to make: what changes meanwhile leaves it unmade, and the next one is the right one.
// The list of saves is there, nothing is pressed: the review's files come, as a save has a finished season. Not with data saving on, nor for who has no review.
const nearby = () => inPage('the review got ready', LAPTOP, { who: 'story', saves: { [SAVE]: real } }, async ({ p }) => {
  const came = () => p.evaluate(() => performance.getEntriesByType('resource').some((r) => /\/app\/review-/.test(r.name)));
  check('Season review is not fetched before Saved games is opened', !await came());
  await p.click('#saves-open');
  await p.locator(`#saves-list tr:has-text("${SAVE}") button[data-review]`).waitFor();
  let there = false;
  for (let i = 0; i < 40 && !there; i++) { await p.waitForTimeout(100); there = await came(); }
  check('and is ready once its list shows a save with a finished season', there && !await p.isVisible('#review'));
});

// Season review over Careers, both with a timeline: a screen reader is told each one's own club.
const over = () => inPage('review over Careers', LAPTOP, { who: 'story', saves: { [SAVE]: real } }, async ({ p }) => {
  await openTab(p);
  await p.locator('#careers .car', { hasText: 'Anna Testa' }).locator('.act button').first().click();
  await p.click('#cd-tab-timeline');
  await p.locator('#cd-timeline .review').first().click();
  await p.waitForSelector('#review .rv-facts');
  await p.click('#review [data-review-back]');
  await p.waitForSelector('#review .stop');
  const said = await p.evaluate(() => { const ids = [...document.querySelectorAll('cm-timeline [id]')].map((e) => e.id); return { two: document.querySelectorAll('cm-timeline').length, twice: ids.filter((x, i) => ids.indexOf(x) !== i),
    wrong: [...document.querySelectorAll('cm-timeline section.club')].filter((s) => document.getElementById(s.getAttribute('aria-labelledby')) !== s.querySelector('h3')).length }; });
  check('two timelines in the page: no id twice, each club named by its own heading', said.two === 2 && !said.twice.length && !said.wrong, said);
});

const slow = () => { const m = madeUp(); return inPage('a slow file', LAPTOP, { who: 'story', made: m, saves: { [SAVE]: real } }, async ({ p, ctx }) => {
  let free = () => {}, held = new Promise((r) => { free = r; });
  await ctx.route('**/fonts/*.ttf', async (r) => { await held; await r.continue(); });
  const files = [];
  p.on('download', (d) => files.push(d.suggestedFilename()));
  const start = async (what) => { await openShare(p); await p.waitForSelector(`[data-story="${what}"]:not([aria-disabled])`); await p.click(`[data-story="${what}"]`); await p.waitForSelector(`[data-story="${what}"][aria-busy]`); };
  await openReview(p);
  await p.waitForSelector('#review .stop');
  await start('save-pdf');
  const other = (await p.locator('#review-manager option').allInnerTexts()).find((x) => x.startsWith('Tom Hartley'));
  await p.selectOption('#review-manager', { label: other });
  await says(p, '#review .sum', /Tom Hartley/);
  await p.waitForSelector('[data-story="save-pdf"]:not([aria-disabled])');
  check('another manager while a file is made: the buttons are free at once', !await p.locator('#review [aria-busy]').count());
  await p.click('[data-story="save-picture"]');
  free();
  await p.waitForEvent('download');
  await p.waitForTimeout(500);
  check('and only the new one’s file comes', files.length === 1 && files[0].startsWith('Tom Hartley') && files[0].endsWith('.png'), files);
  await p.click('#review-close');
  await p.reload();
  await toGame(p);
  held = new Promise((r) => { free = r; });
  await openTimeline(p, m.tom);
  await start('save-pdf');
  await p.click('#saves-close');
  free();
  await p.waitForTimeout(1500);
  check('the window closed while a file is made: none comes', files.length === 1 && !/could not be made/.test(await text(p, 'body')), files);
}); };

const one = () => { const c = career(HARTLEY.slice(0, 1), { name: 'Aleksandra Wiśniewska-Kowalczyk' }); return inPage('one season', LAPTOP, { who: 'open', made: made(c) }, async ({ p }) => {
  await openTimeline(p, c);
  check('open to all: no badge', !await p.locator('cm-timeline .early-badge').count());
  const pages = textsOf(readPdf((await save(p, 'save-pdf')).bytes)), seen = await pictureOf(p, (await save(p, 'save-picture')).bytes);
  check('one season: one page and a small picture, the name in its own letters', pages.length === 1 && pages[0].join(' ').includes('Aleksandra Wiśniewska-Kowalczyk') && seen.width === 1080 && seen.height < 1000, [pages, seen]);
}); };

// Share the story on a phone, by its width and in every language: both rows the same two buttons, of one width, their words whole.
const box = () => { const m = madeUp(); return inPage('the share box', PHONE, { who: 'story', made: m, share: 'taken' }, async ({ p }) => {
  await openTimeline(p, m.tom);
  await openShare(p);
  const wrong = [];
  for (const code of ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']) {
    await p.evaluate(async (c) => { await (await import('/i18n.js')).setLanguage(c, { keep: false }); }, code);
    for (const width of [320, 360, 390, 430]) {
      await p.setViewportSize({ width, height: 800 });
      await p.waitForTimeout(60);
      const seen = await p.evaluate(() => {
        const at = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.width)]; }, rows = [...document.querySelectorAll('[data-story-box] > div')];
        const buttons = rows.map((r) => [...r.querySelectorAll('button')]), all = buttons.flat(), space = document.querySelector('[data-story-share]').getBoundingClientRect(), line = document.querySelector('cm-timeline .sum p').getBoundingClientRect();
        return { shapes: buttons.map((b) => JSON.stringify(b.map(at))), two: buttons.every((b) => b.length === 2 && at(b[0])[1] === at(b[1])[1] && Math.abs(b[0].getBoundingClientRect().top - b[1].getBoundingClientRect().top) < 1),
          cut: all.filter((b) => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map((b) => b.innerText), low: all.some((b) => b.getBoundingClientRect().height < 43.5),
          above: rows.every((r) => r.firstElementChild.getBoundingClientRect().bottom <= r.querySelector('button').getBoundingClientRect().top), space: space.top - line.bottom };
      });
      if (new Set(seen.shapes).size !== 1 || !seen.two || seen.cut.length || seen.low || !seen.above || (seen.space > -10 && seen.space < 8)) wrong.push([code, width, seen]);
      if (width === 390 && ['en', 'de'].includes(code) || width === 320 && code === 'fr') await shot(p, `box-${code}-${width}`);
    }
  }
  check('its two rows have one shape on every phone in every language', wrong.length === 0, wrong);
}); };

// While the players are read (here a second later than the page would): the sign takes no room of the list, and a press on Review that
// lasts over the end of the reading opens the season. The list once jumped then, and the browser saw no press (26 December 2026).
const pressed = (dev, name) => inPage(name, dev, { who: 'story', saves: { [SAVE]: real } }, async ({ p }) => {
  await p.evaluate(() => { const real = window.setTimeout; window.setTimeout = (f, ms, ...x) => real(f, ms === 100 ? 1100 : ms, ...x); });
  await openReview(p);
  const gap = () => p.evaluate(() => document.querySelector('#review .club').getBoundingClientRect().top - document.querySelector('#review .sum').getBoundingClientRect().bottom);
  const sign = p.locator('#review cm-timeline cm-loading');
  await sign.waitFor();
  await p.waitForTimeout(500);                                       // it is seen after 300 ms
  const at = await sign.evaluate((e) => { const b = e.getBoundingClientRect(), sum = document.querySelector('#review .sum').getBoundingClientRect(), club = document.querySelector('#review .club h3').getBoundingClientRect(); return { opacity: getComputedStyle(e).opacity, words: e.innerText, free: b.top >= sum.bottom - 1 && b.bottom <= club.top + 1 && e.scrollWidth <= e.clientWidth }; });
  await shot(p, `reading-${dev === PHONE ? 'phone' : 'laptop'}`);
  const narrow = await sign.evaluate((e) => { const panel = document.querySelector('#review .dlg-body'), words = e.querySelector('span'); words.textContent = 'W'.repeat(60); const wide = panel.scrollWidth > panel.clientWidth + 1; words.textContent = ''; return wide; });
  const during = await gap(), last = p.locator('#review [data-review-year="2001"]');
  await last.scrollIntoViewIfNeeded();
  const b = await last.boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await p.waitForFunction(() => /timeline, 3 seasons read/.test(document.getElementById('log').textContent));
  await p.waitForTimeout(200);
  await p.mouse.up();
  const opened = await p.waitForSelector('#review .rv-facts', { timeout: 5000 }).then(() => true, () => false);
  check(`${name}: a press on Review that lasts while the players come opens the season`, opened);
  if (opened) await p.click('#review [data-review-back]');
  await p.waitForSelector('#review .stop');
  await sign.waitFor({ state: 'detached' });
  check(`${name}: the sign takes no room, and lies between the name and the first club`, at.free && at.opacity === '1' && /Reading the players/.test(at.words) && during === await gap(), [at, during, await gap()]);
  check(`${name}: words longer than the line make nothing wider`, !narrow);
  check(`${name}: and what was read is there`, /First league title/.test(await text(p, '#review .stop.gold')) && !await sign.count());
});

const locked = () => { const m = madeUp(); return inPage('before the day', LAPTOP, { who: 'storyFree', made: m, saves: { [SAVE]: real } }, async ({ p }) => {
  await openReview(p);
  check('before the day: the list as it was, every season with its Review, and the line under it', await p.locator('#review .rv-seasons li button').count() === 3 && !await p.locator('#review cm-timeline').count() && /Club Legends have it now/.test(await text(p, '#review cm-locked')), await text(p, '#review-body'));
  check('before the day: the timeline’s own file and fonts are not fetched', !await p.evaluate(() => performance.getEntriesByType('resource').some((r) => /Inter-|storyfile/.test(r.name))));
  await p.click('#review-close');
  await openTab(p);
  await openCareer(p, m.tom.rec.id);
  await p.click('#cd-tab-timeline');
  check('before the day, Careers: the tab has the line and no timeline', /Club Legends have it now/.test(await says(p, '#cd-timeline', /Club Legends/)) && !await p.locator('#cd-timeline cm-timeline').count());
}); };
const hidden = () => { const m = madeUp(); return inPage('not released', LAPTOP, { who: 'storyHidden', made: m, saves: { [SAVE]: real } }, async ({ p }) => {
  await openReview(p);
  check('not released: the list, and no word of a timeline', await p.locator('#review .rv-seasons li button').count() === 3 && !/timeline|Club Legends/i.test(await text(p, '#review')));
  await p.click('#review-close');
  await openTab(p);
  await openCareer(p, m.tom.rec.id);
  check('not released: Careers has its two tabs', (await p.locator('#careers [role=tab]').allInnerTexts()).join() === 'Seasons,Hall of fame');
}); };

for (const some of [[inReview, inCareers, () => phone(PHONE, 'a phone')], [one, locked, hidden, narrow, box], [() => pressed(LAPTOP, 'a press while it reads'), () => pressed(PHONE, 'a press while it reads, on a phone')], [() => phone(SIDEWAYS, 'a phone sideways'), slow, tapped, nearby, over]]) await Promise.all(some.map((f) => f()));
await browser.close();
site.close?.();
console.log(ok ? 'timeline check: all ok' : 'timeline check: FAILED');
process.exit(ok ? 0 : 1);
