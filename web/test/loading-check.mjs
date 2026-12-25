// What is on its way never shows as something else first (the owner, 24 December 2026: "the user must not see the loading
// process"). The trophies' pictures in Careers and in Season review, on a computer and a phone: with their file two seconds
// late no frame has the words that stand in for them, their places are there in the final size with their names and one
// loader, and nothing moves when they come; with the file failing, the words. Every frame is looked at.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/loading-check.mjs
import { careerSave } from './career-fake.mjs';
import { chromium, cloudOf, devices, openCareer, openPage, openTab, startSite } from './careers-site.mjs';
import { madeUp } from './diarybook-fake.mjs';
import { fakeDataSet } from './fakes.mjs';

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const LATE = 2000;
const site = await startSite(), browser = await chromium.launch();
const save = await careerSave();                       // Juventus, champions of Serie A in 2001/02

// In the page, at every frame: is a part of the old look there, is a part missing that the pictures belong in, how high is the
// screen, how many loaders are seen, and are the pictures there. A frame like the one before is not kept twice.
const watch = () => {
  window.frames_ = [];
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const look = () => {
    const at = document.querySelector('#review[open] rv-season') ?? document.querySelector('#careers cd-picture') ?? document.querySelector('#careers :is(cd-career, cd-list)');
    if (at) {
      const all = (s) => [...at.querySelectorAll(s)], old = [];
      if (all('.rv-trophy:not(.lost)').length) old.push('a trophy in words');
      if (all('p.won').some((w) => !w.querySelector('.cup'))) old.push('a season in words');
      if (all('cd-strip b.won:not(.cup)').length) old.push('a place for a title');
      if (at.matches('cd-career') && all('.nums .gold').some((g) => !g.closest('.cab'))) old.push('no cabinet');
      if (at.matches('cd-list') && all('.car').some((c) => c.querySelector('.gold') && !c.querySelector('.top'))) old.push('no row of trophies');
      const canvas = at.querySelector('canvas');
      const f = { at: at.tagName, old: old.join(', '), height: Math.round(at.getBoundingClientRect().height * 10) / 10, loaders: all('cm-loading').filter(seen).length,
        busy: all('[aria-busy]').length > 0, drawn: canvas ? canvas.getContext('2d').getImageData(600, 300, 1, 1).data[3] > 0 : null };
      const last = window.frames_.at(-1), same = ({ t, till, ...x }) => JSON.stringify(x), now = performance.now();
      if (last && same(last) === same(f)) last.till = now; else window.frames_.push({ ...f, t: now, till: now });
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const frames = (p) => p.evaluate(() => window.frames_.splice(0));
const names = (p, at) => p.locator(at).evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label')).filter(Boolean));

async function visit(label, dev, answer, fn, { saveData = false, ...of } = {}) {
  const ctx = await browser.newContext({ ...dev, serviceWorkers: 'block' });
  try {
    if (saveData) await ctx.addInitScript(() => { Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }); });
    const made = madeUp(of), { p, errors } = await openPage(site, ctx, { made, cloud: cloudOf(), saves: { 'Juventus 2002-05-30.sav': save } });
    await ctx.route('**/trophyart*.js*', answer);
    await p.evaluate(watch);
    await fn(p, made);
    check(`${label}: no error on the page`, errors.length === 0, errors);
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 5).join(' | ')); } finally { await ctx.close(); }
}
const toReview = async (p) => { if (!await p.isVisible('#saves[open]')) await p.click('#saves-open'); await p.click('#tab-saves'); await p.click('#saves-list button[data-review]:not(.dim)'); await p.click('#review [data-review-year="2001"]'); await p.waitForSelector('#review .rv-facts'); };

// A screen's own files a second late, at its first opening: its place is empty for 300 ms, then has the ring until the screen stands,
// With data saving on, as then no screen is fetched ahead (appscreens.js).
// never both, and nothing that is not true (the panel's "Pick a player…" once one is picked). Every frame again.
const watchPlace = (at) => {
  window.place_ = [];
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }), t0 = performance.now();
  const look = () => {
    const el = [...document.querySelectorAll(at)].find((e) => e.checkVisibility());
    if (el) {
      const ring = getComputedStyle(el, '::before'), own = el.matches(':empty') && ring.animationName.includes('spin'), line = [...el.querySelectorAll('.cm-wait:not(.over)')].some(seen);
      window.place_.push({ t: performance.now() - t0, ring: (own && Number(ring.opacity) > 0) || line, stands: Boolean(el.querySelector('.cm-app')), waits: Boolean(el.querySelector('.cm-wait:not(.over)')),
        high: el.offsetHeight, only: el.textContent.trim() === (el.querySelector('.cm-wait')?.textContent.trim() ?? ''), words: line && [...el.querySelectorAll('.cm-wait span')].some((e) => e.textContent && seen(e) && Number(getComputedStyle(e).opacity) > 0),
        says: el.matches(':empty') && !['none', 'normal', '""'].includes(ring.content) ? ring.content : '' });
    }
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
};
const SET = Object.entries(fakeDataSet());
const HUB = ['#editor-open', '#editor-home [data-open-save*="Juventus"]', '#editor-results .ed-row'];
const inHub = (tab, at) => [HUB, `#editor-tab-${tab}`, at];
for (const [what, before, go, at] of [
  ['Careers', ['#saves-open'], '#tab-careers', '#careers'],
  ['Season review', ['#saves-open'], '#saves-list button[data-review]:not(.dim)', '#review-body'],
  ['Install', ['#help-open'], '#help-install .install-go', '#install-body'],
  ['Squad Hub', [], '#editor-open', '#editor-home'],
  ['a save in Squad Hub', HUB.slice(0, 1), HUB[1], '#editor-players'],
  ['a data set in Squad Hub', HUB.slice(0, 1), '#editor-home [data-open-set]', '#editor-players'],
  ['a player', HUB, HUB[2], '#editor-form'],
  ['Scout', ...inHub('scout', '#editor-scout')], ['Staff', ...inHub('managers', '#editor-managers')], ['Clubs', ...inHub('clubs', '#editor-clubs')],
  ['Planner', ...inHub('planner', '#editor-planner')], ['Progress', ...inHub('progress', '#editor-progress')],
  ['Create club', [HUB[0], '#editor-home [data-open-set]', HUB[2]], '#editor-tab-ownclub', '#editor-ownclub'],
]) {
  await visit(what, { viewport: { width: 1280, height: 800 } }, (r) => r.continue(), async (p) => {
    await p.evaluate((files) => { const { FS } = window.Module; for (const d of ['/user/Databases', '/user/Databases/Mine']) try { FS.mkdir(d); } catch { /* it is there */ } for (const [f, b] of files) FS.writeFile(`/user/Databases/Mine/${f}`, new Uint8Array(b)); }, SET.map(([f, b]) => [f, [...b]]));
    for (const s of before) { await p.waitForSelector(s); if (s !== HUB[2]) await p.evaluate((q) => document.querySelector(q).click(), s); }
    await p.waitForSelector(go);
    await p.context().route('**/app/*.js*', async (r) => { await new Promise((f) => { setTimeout(f, 1000); }); await r.continue(); });
    await p.evaluate(watchPlace, at);
    await p.evaluate((q) => document.querySelector(q).click(), go);
    const came = await p.waitForSelector(`${at} .cm-app`, { timeout: 12000, state: 'attached' }).then(() => true, () => false);
    // The timeline in Season review is a file of its own, as late as the first (it stands under the ring until then).
    await p.waitForFunction((q) => ![...document.querySelectorAll(`${q} .cm-wait:not(.over)`)].some((e) => e.checkVisibility()), at, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(700);
    const all = await p.evaluate(() => window.place_), from = all[0]?.t, coming = all.filter((f) => !f.stands), early = coming.filter((f) => f.t - from < 280), late = coming.filter((f) => f.t - from > 600);
    check(`${what}, its files late: nothing at first, then the ring until the screen stands`, came && early.every((f) => !f.ring) && late.length > 5 && late.every((f) => f.ring), { came, early: early.filter((f) => f.ring).length, late: [late.filter((f) => f.ring).length, late.length] });
    check(`${what}, its files late: once it stands no ring is left`, !all.at(-1).ring && !all.at(-1).waits);
    // What the screen says it reads comes under the ring only after 300 ms of its own, and the ring's place does not grow for it.
    const reads = all.filter((f) => f.stands && f.waits), words = reads.filter((f) => f.words);
    check(`${what}, its files late: words under the ring do not blink`, !words.length || words[0].t - reads[0].t > 280, words.length && Math.round(words[0].t - reads[0].t));
    check(`${what}, its files late: the place does not grow for the words (the Planner has its own head by then)`, !reads[0]?.only || Math.abs(reads[0].high - late.at(-1).high) <= 2, reads.length && [late.at(-1).high, reads[0].high]);
    check(`${what}, its files late: no other words in its place`, all.every((f) => f.t < 60 || !f.says), all.find((f) => f.t >= 60 && f.says));
  }, { saveData: true });
}

// The file held back until release(): the frames before and after it.
for (const [kind, dev] of [['computer', { viewport: { width: 1280, height: 800 } }], ['phone', devices['iPhone 15']]]) {
  for (const [what, tag, open, cups] of [
    ['the list of Careers', 'CD-LIST', async () => {}, null],
    ['a career', 'CD-CAREER', async (p, made) => { await openCareer(p, made.tom.rec.id); }, '#careers .won .cup'],
    ['the picture to share', 'CD-PICTURE', async (p, made) => { await openCareer(p, made.tom.rec.id); await p.click('#cd-share'); await p.waitForSelector('cd-picture canvas'); }, null],
    ['Season review', 'RV-SEASON', toReview, '#review .rv-cup'],
  ]) {
    const label = `${kind}, ${what}`;
    let release;
    const held = new Promise((r) => { release = r; });
    await visit(label, dev, async (r) => { await held; await r.continue(); }, async (p, made) => {
      await openTab(p);
      await open(p, made);
      await p.waitForTimeout(LATE);
      const waiting = await frames(p), here = waiting.filter((f) => f.at === tag), before = here.at(-1);
      const said = cups && await names(p, cups);
      // Which four stand on top the drawings know: until then no name there, for it could be another one's (C472).
      if (tag === 'CD-LIST' || tag === 'CD-CAREER') check(`${label}: the row on top has its places, and names none that may be another`, await p.locator('#careers .tops').evaluateAll((ts) => ts.length > 0 && ts.every((t) => t.querySelectorAll('.top').length > 0 && !t.getAttribute('aria-label') && !t.querySelector('[aria-label], [data-tip]'))));
      release();
      const came = await p.waitForFunction(() => !document.querySelector('#careers [aria-busy], #review [aria-busy]'), null, { timeout: 5000 }).then(() => true, () => false);
      await p.waitForTimeout(600);
      const after = (await frames(p)).filter((f) => f.at === tag), all = [...waiting, ...after];
      check(`${label}: no frame has the old look`, all.length > 0 && all.every((f) => !f.old), [...new Set(all.map((f) => f.old && `${f.at}: ${f.old}`).filter(Boolean))]);
      check(`${label}: while they are on their way it says so, with one loader`, before.busy && before.loaders === 1 && here.every((f) => f.loaders <= 1), before);
      check(`${label}: nothing moves when they come`, came && after.every((f) => f.height === before.height), [before.height, ...after.map((f) => f.height)]);
      check(`${label}: then no loader is left`, after.at(-1).loaders === 0 && !after.at(-1).busy, after.at(-1));
      if (tag === 'CD-PICTURE') check(`${label}: drawn once, with them`, before.drawn === false && after.at(-1).drawn === true, [before.drawn, after.at(-1).drawn]);
      if (cups) {
        const now = await names(p, cups);
        check(`${label}: their names are there from the start`, said.length > 0 && [...said].sort().join() === [...now].sort().join(), [said, now]);
        check(`${label}: every picture is drawn`, await p.locator(`${cups} img`).evaluateAll((is) => is.every((i) => i.naturalWidth > 0 && i.src.length > 400)));
      }
    });
  }
  // They come at once, as they mostly do: no loader is seen.
  await visit(`${kind}, no wait`, dev, (r) => r.continue(), async (p, made) => {
    await openTab(p); await openCareer(p, made.tom.rec.id); await p.waitForTimeout(500);
    const all = await frames(p);
    check(`${kind}, no wait: no old look and no loader`, all.every((f) => !f.old && !f.loaders), all.filter((f) => f.old || f.loaders));
  });
  // A press on Share or Save picture while the pictures are on their way is kept: the button says so, in its own size, and does it once
  // they are there, with them. A press before the screen is left again does nothing after that.
  let go;
  const wait = new Promise((r) => { go = r; });
  await visit(`${kind}, a press while the pictures are on their way`, dev, async (r) => { await wait; await r.continue(); }, async (p, made) => {
    await openTab(p); await openCareer(p, made.tom.rec.id);
    const downloads = [], saveButton = p.locator('cd-picture .share button:nth-of-type(2)');
    p.on('download', (d) => downloads.push(d));
    await p.click('#cd-share');
    await saveButton.click();
    await p.click('cd-picture .link');                     // left: that press is over
    await p.click('#cd-share');
    const size = () => saveButton.evaluate((b) => [b.offsetWidth, b.offsetHeight, b.getBoundingClientRect().top].join()), was = await size();
    await saveButton.click(); await saveButton.click();
    await p.waitForTimeout(700);
    const look = await saveButton.evaluate((b) => ({ busy: b.getAttribute('aria-busy'), name: b.textContent.trim(), ring: Number(getComputedStyle(b.querySelector('.cm-wait') ?? b).opacity) > 0 && Boolean(b.querySelector('.spin')),
      off: (() => { const a = b.getBoundingClientRect(), r = b.querySelector('.spin')?.parentElement.getBoundingClientRect(), s = b.querySelector('.spin'); return r && Math.round(Math.abs(r.top + s.offsetTop + s.offsetHeight / 2 - (a.top + a.height / 2))); })() }));
    check(`${kind}, Save picture pressed while the pictures are on their way: the button says it waits, in its own size`, look.busy === 'true' && look.name === 'Save picture' && look.ring && look.off <= 1 && await size() === was && !downloads.length, { look, was, now: await size() });
    go();
    for (let i = 0; i < 50 && !downloads.length; i++) await p.waitForTimeout(100);
    await p.waitForTimeout(500);
    check(`${kind}, and once they are there it is saved, once`, downloads.length === 1 && await saveButton.getAttribute('aria-busy') === null && !await saveButton.locator('.spin').count(), downloads.length);
  });
  // The file never comes and never fails: after the limit it counts as not to be had, and the picture can be sent and saved. Then it
  // comes after all: nothing changes under the player, the next opening has it.
  let come;
  const stuck = new Promise((r) => { come = r; });
  await visit(`${kind}, an answer that never ends`, dev, async (r) => { await stuck; await r.continue(); }, async (p, made) => {
    await openTab(p); await openCareer(p, made.tom.rec.id);
    const words = () => p.evaluate(() => /Champions · European Champions Cup/.test(document.querySelector('#cd-seasons')?.textContent) && !document.querySelector('#careers :is(.cup, .top, cm-loading, [aria-busy])'));
    const inTime = await p.waitForFunction(() => document.querySelector('#careers p.won') && !document.querySelector('#careers [aria-busy]'), null, { timeout: 12000 }).then(() => true, () => false);
    check(`${kind}, an answer that never ends: the words after the limit`, inTime && await words());
    await p.click('#cd-share');
    const got = p.waitForEvent('download', { timeout: 5000 }).then(() => true, () => false);
    await p.click('cd-picture .share button:nth-of-type(2)');
    check(`${kind}, an answer that never ends: the picture is drawn and can be saved`, await got && await p.evaluate(() => document.querySelector('cd-picture canvas').getContext('2d').getImageData(600, 300, 1, 1).data[3] > 0));
    await p.click('cd-picture .link');
    come();
    await p.waitForTimeout(800);
    check(`${kind}, an answer that never ends: it comes after all, and nothing changes under the player`, await words());
    await toReview(p);
    check(`${kind}, an answer that never ends: the next opening has it`, await p.waitForSelector('#review .rv-cup img', { timeout: 5000 }).then(() => true, () => false));
  });
  // Share pressed at once, the pictures never there: after the limit the browser no longer counts the press (C473), and nothing is done for
  // it: the player is asked to press again, and that press does it. Also in a browser that does not say whether a press counts. The share
  // sheet and the clipboard stand in for the strict ones, which refuse a press that is too old. (evaluate() counts as a press here: the page keeps the notes itself.)
  for (const [link, tells] of [[true, true], [false, true], [true, false]]) await visit(`${kind}, Share kept until the browser no longer counts the press, ${link ? 'with' : 'without'} a link${tells ? '' : ', in a browser that does not say so'}`, dev, () => {}, async (p, made) => {
    await p.context().route('**/api/shares*', (r) => (link ? r.fulfill({ json: { url: 'https://cm0102.app/s/abc' } }) : r.abort()));
    await p.evaluate((tells) => {
      const counts = navigator.userActivation, notes = window.shared_ = [], strict = (what) => async () => { if (!counts.isActive) { notes.push(`${what} refused`); throw new DOMException('no press', 'NotAllowedError'); } notes.push(what); };
      const put = (on, name, value) => Object.defineProperty(on, name, { configurable: true, value });
      if (!tells) put(navigator, 'userActivation', undefined);
      if (matchMedia('(pointer: coarse)').matches) { put(navigator, 'canShare', () => true); put(navigator, 'share', async (d) => strict(d.files ? 'picture' : 'link')()); }
      else { put(navigator, 'share', undefined); put(navigator.clipboard, 'write', strict('clipboard')); put(navigator.clipboard, 'writeText', strict('text')); }
      new MutationObserver(() => { const text = document.querySelector('#toasts').textContent.trim(); if (text && notes.at(-1) !== text) notes.push(text); }).observe(document.querySelector('#toasts'), { childList: true, subtree: true, characterData: true });
    }, tells);
    let saved = 0;
    p.on('download', () => { saved++; });
    await openTab(p); await openCareer(p, made.tom.rec.id); await p.click('#cd-share');
    const share = p.locator('cd-picture .share button').first();
    await share.click();
    await p.waitForTimeout(9500);
    const first = await p.evaluate(() => window.shared_.splice(0));
    check(`${kind}, a kept Share that comes too late, ${link ? 'with' : 'without'} a link${tells ? '' : ', the browser not saying so'}: the player is asked to press again, and nothing else is done`,
      first.at(-1) === 'Your picture is ready: press Share again.' && !first.some((x) => /refused|^(link|picture|clipboard|text)$/.test(x)) && !saved, { first, saved });
    await share.click();
    await p.waitForTimeout(1500);
    const second = await p.evaluate(() => window.shared_.filter((x) => !x.startsWith('Your ')));
    check(`${kind}, and the second press does it`, kind === 'phone' ? second[0] === (link ? 'link' : 'picture') : second[0] === 'clipboard' && saved === (link ? 0 : 1), { second, saved });
  });
  // The pictures there, but the upload for the link fails only after the phone stopped counting the press (C474): asked once, then shared.
  if (kind === 'phone') await visit('phone, an upload that fails late', dev, (r) => r.continue(), async (p, made) => {
    let uploads = 0;
    await p.context().route('**/api/shares*', async (r) => { uploads++; await new Promise((f) => { setTimeout(f, 6000); }); await r.abort(); });
    await p.evaluate(() => {
      window.shared_ = [];
      Object.defineProperty(navigator, 'canShare', { value: () => true });
      Object.defineProperty(navigator, 'share', { value: async (d) => { const ok = navigator.userActivation.isActive; window.shared_.push(`${d.files ? 'picture' : 'link'}${ok ? '' : ' refused'}`); if (!ok) throw new DOMException('no press', 'NotAllowedError'); } });
    });
    await openTab(p); await openCareer(p, made.tom.rec.id); await p.click('#cd-share');
    await p.waitForSelector('cd-picture .drawing:not([aria-busy])');
    const share = p.locator('cd-picture .share button').first();
    await share.click();
    await p.waitForTimeout(7000);
    await share.click();
    await p.waitForTimeout(1000);
    const did = await p.evaluate(() => window.shared_);
    check('phone, an upload that fails late: the second press opens the share sheet at once, with the picture', did.join() === 'picture refused,picture' && uploads === 1, { did, uploads });
  });
  // Nothing won: its picture needs no drawing of a trophy, and waits for none.
  await visit(`${kind}, a career without a trophy`, dev, () => {}, async (p, made) => {
    const none = made.careers.at(-1);
    await openTab(p); await openCareer(p, none.id); await p.click('#cd-share');
    const got = p.waitForEvent('download', { timeout: 4000 }).then(() => true, () => false);
    await p.click('cd-picture .share button:nth-of-type(2)', { timeout: 3000 });
    check(`${kind}, a career without a trophy: the picture is there and can be saved while the drawings are not`, await got && !await p.locator('cd-picture [aria-busy], cd-picture cm-loading').count());
  }, { many: 1 });
  // The file can't be had: the words. The next opening asks again.
  let gone = true;
  await visit(`${kind}, without the pictures`, dev, (r) => (gone || r.request().url().endsWith('trophyart.js') ? r.abort() : r.continue()),      // the first address stays bad, as in Safari
     async (p, made) => {
    await openTab(p); await openCareer(p, made.tom.rec.id);
    const words = await p.waitForFunction(() => /Champions · European Champions Cup/.test(document.querySelector('#cd-seasons')?.textContent), null, { timeout: 5000 }).then(() => true, () => false);
    check(`${kind}, without the pictures: a career has the words`, words && !await p.locator('#careers :is(.cup, .top, cm-loading)').count());
    await toReview(p);
    check(`${kind}, without the pictures: Season review has the words`, await p.locator('#review .rv-trophies').innerText() === 'Serie A' && !await p.locator('#review :is(.rv-cup, cm-loading)').count());
    gone = false;
    await p.click('#review-close');
    await toReview(p);
    check(`${kind}, without the pictures: opened again, they are there`, await p.waitForSelector('#review .rv-cup img', { timeout: 5000 }).then(() => true, () => false));
  });
}
await browser.close();
await site.close();
console.log(ok ? 'loading check: all ok' : 'loading check: FAILED');
process.exit(ok ? 0 : 1);
