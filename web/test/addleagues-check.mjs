// Add leagues to a career on the page, in a real browser (early access 'add-leagues'; web/leaguespart.js, web/leaguesadd.js, web/app/src/leagues):
// its part in Squad Hub and its window, who sees the locked line, the countries of a small invented career (addleagues-career.mjs), the new save
// beside the old one, a save that fails a check and is not kept, Stop, a career that can take none, a browser it was not measured in. The engine's
// worker and the worker of the merge are stand-ins; the real ones are proven in tools/research/merge_leagues.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/addleagues-check.mjs [folder for screenshots]
import { mkdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { career } from './addleagues-career.mjs';
import { startDemoSite } from './demo-site.mjs';
import { pagePlurals, pageStrings } from './i18n-strings.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const shots = process.argv[2] ? resolve(process.argv[2]) : null, KEY = 'add-leagues';
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startDemoSite({ appDir: join(dirname(fileURLToPath(import.meta.url)), '..', 'app', 'dist-check'), features: FEATURES.filter((f) => f.key === KEY) }), browser = await chromium.launch();

const CHROME = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split('.')[0]}.0.0.0 Safari/537.36`;
const LATER = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
const me = (who, cloud = false) => ({ auth: true, offer: { price: '$5 a month', coffee: true, url: 'https://example.com/coffee' }, early: { hidden: [], legend: who === 'legend', features: who === 'open' ? {} : { [KEY]: LATER } },
  user: who === 'out' ? null : { id: 'acc-1', name: 'Tom', email: 'player@example.com', level: who === 'legend' ? 'legend' : 'free', cloud, since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } } });
// The engine's worker: each run gives its files, and the page's window hears what was asked. The merge's worker: the faults that the scene wants.
const ENGINE = `onmessage = ({ data }) => { new BroadcastChannel('ran').postMessage({ env: data.env, save: data.save?.bytes.length ?? 0 });
  const save = data.save?.bytes, made = new Uint8Array((save?.length ?? 9) + (data.env.RECOMP_ADD_LEAGUES ? 20 : 0)).fill(7); if (save) made.set(save);        // the first load's own save: 20 bytes more
  postMessage({ log: 'recomp: rules table: 9 rows' });
  if (data.env.RECOMP_ADD_LEAGUES) postMessage({ log: 'recomp: new cups: new_x_super 2001 not made, its first match is past' });
  setTimeout(() => postMessage({ files: Object.fromEntries(data.want.map((n) => [n, made])), memory: 1, seconds: 1, code: 0 }), WAIT); };`;
const MAKER = `onmessage = ({ data }) => postMessage(data.merge ? { answer: { bytes: data.merge.plain.slice(), made: { clubs: 5, people: 99 } } } : { answer: { faults: FAULTS, told: { first: [{ day: 280, year: 2001 }], cups: ['Dutch Super Cup'] } } });`;

// A table whose every text is the English between DE: and :ED, so what stands beside it did not go through t().
const MARKED = () => { const plurals = pagePlurals(), as = (s) => `DE:${s}:ED`; return `export default ${JSON.stringify(Object.fromEntries([...pageStrings().keys()].map((s) => [s, plurals.has(s) ? { one: as(s), other: as(plurals.get(s)) } : as(s)])))};`; };

async function start(p) {
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake && !document.getElementById('editor-open').hidden && !document.querySelector('.box')?.offsetParent);
}
async function scene(label, { who = 'legend', saves = {}, database, faults = [], wait = 30, agent = CHROME, lang = 'en', marked = false, size = { width: 1280, height: 860 }, cloud = false, query = '', channel = null } = {}, fn) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: shots ? 2 : 1, serviceWorkers: 'block', userAgent: agent });
  try {
    ctx.setDefaultTimeout(15000);
    await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me(who, cloud)) }));
    for (const [name, body] of [['leaguesworker', ENGINE.replace('WAIT', wait)], ['leaguesmaker', MAKER.replace('FAULTS', JSON.stringify(faults))]]) await ctx.route(`**/${name}.js`, (r) => r.fulfill({ contentType: 'text/javascript', body }));
    if (marked) await ctx.route(`**/i18n-${lang}.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: MARKED() }));
    await ctx.addInitScript((l) => { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1'], ['cm0102-lang', l]]) localStorage.setItem(k, v);
      window.ran = []; new BroadcastChannel('ran').onmessage = (e) => window.ran.push(e.data); }, lang);
    const p = await ctx.newPage(), errors = [], asked = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (r) => asked.push(new URL(r.url()).pathname));
    // The preview's list, with the check's own database in it: it is there after a load too.
    if (channel) {
      await ctx.route('**/files.json*', async (r) => { const a = await r.fetch(), info = await a.json(); for (const f of info.files) { const d = database[f.path.replace(/^Data\//, '')]; if (d) f.size = d.length; } await r.fulfill({ response: a, json: { ...info, channel } }); });
      // The stand-in engine stores nothing: it gets the saves from here at each load.
      for (const [n, b] of Object.entries(saves)) await ctx.route(`**/__seed/${encodeURIComponent(n)}`, (r) => r.fulfill({ contentType: 'application/octet-stream', body: Buffer.from(b) }));
      await ctx.addInitScript((list) => { window.__userSeedUrls = Object.fromEntries(list.map((n) => [`/user/${n}`, `/__seed/${encodeURIComponent(n)}`])); }, Object.keys(saves));
      for (const [n, b] of Object.entries(database)) await ctx.route(`**/game/Data/${n}*`, (r) => r.fulfill({ contentType: 'application/octet-stream', body: Buffer.from(b) }));
    }
    await p.goto(site.BASE + query);
    await start(p);
    await p.evaluate(({ files, data }) => {
      const { FS } = window.Module;
      for (const n of FS.readdir('/user')) if (/\.sav$/i.test(n)) FS.unlink(`/user/${n}`);
      let at = Date.now() - 1e6; for (const [n, b] of Object.entries(files)) { FS.writeFile(`/user/${n}`, new Uint8Array(b)); FS.utime(`/user/${n}`, at, at); at -= 1e6; }
      for (const [n, b] of Object.entries(data)) FS.writeFile(`/game/Data/${n}`, new Uint8Array(b));
    }, { files: Object.fromEntries(Object.entries(saves).map(([n, b]) => [n, [...b]])), data: Object.fromEntries(Object.entries(database).map(([n, b]) => [n, [...b]])) });
    await p.locator('#editor-open').click();
    await p.locator('#editor-leagues-part').waitFor();
    const text = async (q) => (await p.locator(q).allInnerTexts()).join('\n').replace(/\s+/g, ' ').trim();
    await fn({ p, ctx, text, asked, shot: async (n) => { if (shots) { mkdirSync(shots, { recursive: true }); await p.screenshot({ path: join(shots, `add-leagues-${n}.png`) }); } },
      names: () => p.evaluate(() => window.Module.FS.readdir('/user').filter((n) => /\.sav$/.test(n)).sort()), bytes: (n) => p.evaluate((x) => Array.from(window.Module.FS.readFile(`/user/${x}`), (c) => String.fromCharCode(c)).join(''), n) });
    const log = await p.evaluate(() => document.getElementById('log')?.textContent ?? ''), wrong = [...errors, ...log.split('\n').filter((l) => /a screen's error/.test(l))];
    check(`${label}: no error on the page`, !wrong.length, wrong.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await ctx.close(); }
}

const mine = career({ season: [2001, 1], today: [325, 2001] }), off = career({ season: [2001, 0] }), files = { 'Leeds.sav': mine.bytes, 'Rules off.sav': off.bytes }, base = { saves: files, database: mine.database };

await scene('Club Legend', base, async ({ p, text, shot, names, bytes }) => {
  check('Squad Hub has More leagues in a career, with the badge', /More leagues in a career Early access/i.test(await text('#editor-leagues-part')), await text('#editor-leagues-part'));
  await shot('hub');
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues .cm-app #leagues-go').waitFor();
  check('its window has the badge', /Early access/i.test(await text('#leagues h2')));
  check('it opens on the newest save, with its day', await p.locator('#leagues-save').inputValue() === 'Leeds.sav' && /22 November 2001/.test(await text('#leagues-day')), await text('#leagues-day'));
  const open = await p.locator('#leagues-open input').evaluateAll((all) => all.map((e) => e.value));
  check('the countries that can be added now', open.includes('Holland') && open.includes('Wales') && !open.includes('England') && !open.includes('United States'), open);
  check('those that cannot at all stand apart', /Not possible yet .*United States/i.test(await text('#leagues-never')), await text('#leagues-never'));
  check('the line about a cup that has begun', /comes next season/.test(await text('#leagues-cups')));
  check('nothing chosen, nothing to make, and it says why', await p.locator('#leagues-go').isDisabled() && /Tick at least one country/.test(await text('#leagues-tick')));
  check('one row at the foot, one Close', await p.locator('#leagues button:visible').filter({ hasText: /^Close$/ }).count() === 1);
  await shot('choose');
  await p.locator('#leagues-open input[value="Holland"]').check();
  await p.locator('#leagues-go').click();
  await p.locator('#leagues-done, #leagues-failed').waitFor();
  check('the new save is made', await p.locator('#leagues-done').count() === 1, (await p.evaluate(() => document.getElementById('log').textContent)).split('\n').filter((l) => /page: leagues/.test(l)).join(' | '));
  check('the new save is named, and stands beside the old one', /Leeds more leagues\.sav/.test(await text('#leagues-done')) && JSON.stringify(await names()) === JSON.stringify(['Leeds more leagues.sav', 'Leeds.sav', 'Rules off.sav']), await names());
  check('the new save is what the engine wrote at the first load', (await bytes('Leeds more leagues.sav')) === Buffer.from(mine.bytes).toString('latin1') + '\x07'.repeat(20));
  check('the old save is as it was, to the byte', await bytes('Leeds.sav') === Buffer.from(mine.bytes).toString('latin1'));
  const ran = await p.evaluate(() => window.ran.map(({ env, save }) => [env.RECOMP_DONOR_LEAGUES ?? '', env.RECOMP_START_SEASON ?? '', env.RECOMP_ADD_LEAGUES ?? '', save > 0]));
  check('four runs of the engine: the career, the second game of its season, the first load, and the new save once more', JSON.stringify(ran) === JSON.stringify([['', '', '', true], ['1', '2001', '', false], ['', '', '1', true], ['', '', '', true]]), ran);
  check('the last run loads the new save itself', await p.evaluate(() => window.ran.at(-1).save) === mine.bytes.length + 20);
  check('what was added, its first match, and the cups that wait', /Holland first league match 8 October 2001 Begun already, so played from next season: Dutch Super Cup/.test(await text('#leagues-added')), await text('#leagues-added'));
  await shot('done');
  await p.locator('#leagues-show').click();
  await p.locator('#saves[open]').waitFor();
  check('Open Saved games shows it', /Leeds more leagues/.test(await text('#saves')), (await text('#saves')).slice(0, 300));
  // It opens. (That it is there in a new visit was run with the real engine: docs/research/2026-12-24-add-leagues-by-month.md, In a browser.)
  await p.locator('#saves-close').click();
  await p.locator('#editor-open').click();
  await p.locator('#editor-home [data-open-save="Leeds more leagues.sav"]').click();
  check('it opens', await p.waitForFunction(() => /Leeds more leagues/.test(document.getElementById('editor').innerText) && document.getElementById('editor-home').hidden).then(() => true, () => false), (await text('#editor')).slice(0, 300));
});

await scene('a career that can take none', base, async ({ p, text }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-open').waitFor();
  await p.locator('#leagues-save').selectOption('Rules off.sav');
  await p.locator('#leagues-no').waitFor();
  check('it says why in a sentence, and offers no country', /Changing rules off/.test(await text('#leagues-no')) && !(await p.locator('#leagues-open').count()), await text('#leagues-no'));
});

await scene('a new save that fails a check', { ...base, faults: ['clubs: two of one name'] }, async ({ p, text, names, shot }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-open input[value="Holland"]').check();
  await p.locator('#leagues-go').click();
  await p.locator('#leagues-failed').waitFor();
  check('nothing was made, and it says so', /No new save was made/.test(await text('#leagues-failed')) && (await names()).length === 2, await names());
  await shot('failed');
});

await scene('a new save that the browser does not keep', base, async ({ p, text, names, shot }) => {
  await p.evaluate(() => { const no = () => { throw new DOMException('no room', 'QuotaExceededError'); }, { FS } = window.Module, write = FS.writeFile; FS.writeFile = (path, ...a) => (/more leagues/.test(path) ? no() : write.call(FS, path, ...a)); });
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-open input[value="Holland"]').check();
  await p.locator('#leagues-go').click();
  await p.locator('#leagues-failed').waitFor();
  check('it says that the save is made and not kept, and why', /made, but this browser did not keep it.*is full/.test(await text('#leagues-failed')) && (await names()).length === 2, [await text('#leagues-failed'), await names()]);
  await shot('not-kept');
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator('#leagues-download').click()]);
  check('and gives it as a download', file.suggestedFilename() === 'Leeds more leagues.sav' && statSync(await file.path()).size === mine.bytes.length + 20, file.suggestedFilename());
});

await scene('Stop', { ...base, wait: 60000 }, async ({ p, names, shot }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-open input[value="Holland"]').check();
  await p.locator('#leagues-go').click();
  await p.locator('#leagues-steps .now').waitFor();
  await shot('work');
  await p.locator('#leagues-stop').click();
  check('Stop goes back to the choice, and nothing was made', await p.locator('#leagues-go').waitFor().then(() => true) && (await names()).length === 2);
  await p.locator('#leagues-go').click();
  await p.locator('#leagues-steps .now').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('#editor-leagues').click();
  check('closing the window stops the work too', await p.locator('#leagues-go').waitFor().then(() => true) && (await names()).length === 2);
});

for (const [who, label, says] of [['free', 'signed in, below Club Legend', /Club Legends have it now · everyone from/], ['out', 'signed out', /Club Legends have it now .*Sign in/]])
  await scene(label, { ...base, who }, async ({ p, text, asked }) => {
    check(`${label}: the locked line in Squad Hub, no button`, says.test(await text('#editor-leagues-part')) && !(await p.locator('#editor-leagues').count()), await text('#editor-leagues-part'));
    check(`${label}: nothing of it was fetched`, !asked.some((u) => /leagues(add|run|maker|worker)/.test(u)));
  });

await scene('after its day', { ...base, who: 'open' }, async ({ p, text }) => {
  check('open: the button, no badge', await p.locator('#editor-leagues').isVisible() && !/Early access/i.test(await text('#editor-leagues-part')));
});

await scene('Safari on a Mac', { ...base, agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15' }, async ({ p, text }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-browser').waitFor();
  check('a browser it was not measured in: a computer can do it, no choice', /Chrome, Edge and Firefox \(115 or newer\).*Download the save/.test(await text('#leagues-body')) && !(await p.locator('#leagues-save').count()));
});

const FIREFOX = (n) => `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${n}.0) Gecko/20100101 Firefox/${n}.0`;
await scene('Firefox on a computer', { ...base, agent: FIREFOX(146) }, async ({ p }) => {
  await p.locator('#editor-leagues').click();
  check('Firefox on a computer: the choice', await p.locator('#leagues-save').waitFor().then(() => true) && !(await p.locator('#leagues-browser').count()));
});
await scene('a Firefox that is too old', { ...base, agent: FIREFOX(114) }, async ({ p, text }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-browser').waitFor();
  check('a Firefox that is too old: the line with the version, no choice', /Firefox \(115 or newer\)/.test(await text('#leagues-body')) && !(await p.locator('#leagues-save').count()));
});

await scene('an Android phone with Cloud Saves', { ...base, cloud: true, size: { width: 390, height: 844 }, agent: 'Mozilla/5.0 (Linux; Android 16; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36' }, async ({ p, text, shot }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-elsewhere').waitFor();
  check('a phone: the save comes back through Cloud Saves, no choice', /Chrome, Edge and Firefox.*Cloud Saves are on.*comes to this device/.test(await text('#leagues-body')) && !(await p.locator('#leagues-save').count()));
  await shot('phone');
});

const PIXEL = 'Mozilla/5.0 (Linux; Android 16; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36', IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
for (const [phone, agent] of [['an Android phone', PIXEL], ['an iPhone', IPHONE]]) await scene(`${phone} with the test switch of the preview`, { ...base, agent, channel: 'preview', query: '?leagues=phone', size: { width: 390, height: 844 }, wait: 1200 }, async ({ p, text, shot, names, asked }) => {
  const at = () => p.evaluate(() => performance.timeOrigin), again = (was) => p.waitForFunction((x) => performance.timeOrigin !== x && document.querySelector('#leagues[open] #leagues-body p') && window.Module?.FS, was, { timeout: 60000 });
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-alone').waitFor();
  check(`${phone}: first the page on its own, with the save first`, /Save your game first/.test(await text('#leagues-body')) && !(await p.locator('#leagues-save').count()));
  await shot(`${phone.split(' ')[1]}-first`);
  let was = await at(); await p.locator('#leagues-alone').click(); await again(was);
  check(`${phone}: the page is back with this window, the game not started`, await p.evaluate(() => !window.__fakeAt && sessionStorage.getItem('cm0102-editor-alone') === null));
  await p.locator('#leagues-save').selectOption('Leeds.sav');
  await p.locator('#leagues-open input').first().check(); await p.locator('#leagues-open input').nth(1).check();
  await p.locator('#leagues-open input:disabled').first().waitFor().catch(() => {});
  check(`${phone}: two countries at most, and the screen stays on`, await p.locator('#leagues-open input').nth(2).isDisabled() && /two countries at most/.test(await text('#leagues-body')) && /the screen on/.test(await text('#leagues-phone')));
  await shot(`${phone.split(' ')[1]}-choose`);
  await p.locator('#leagues-go').click(); await p.locator('#leagues-steps').waitFor();
  was = await at(); await p.reload(); await again(was);
  check(`${phone}: closed in the middle: it says so, and the saves are as they were`, /interrupted/.test(await text('#leagues-failed')) && /as it was/.test(await text('#leagues-body')) && (await names()).length === 2, (await names()).join(', '));
  await shot(`${phone.split(' ')[1]}-cut`);
  await p.locator('#leagues-back').click();
  await p.locator('#leagues-open input').first().check(); await p.locator('#leagues-go').click();
  await p.locator('#leagues-done').waitFor({ timeout: 30000 });
  check(`${phone}: the new save is made`, (await names()).some((n) => /more leagues/.test(n)) && asked.some((u) => /leaguesworker/.test(u)), (await names()).join(', '));
  const mark = await p.evaluate(() => Object.values(localStorage).filter((v) => /adding leagues|Add leagues on its own/.test(v)).join(' '));
  check(`${phone}: the visit's mark no longer names a step of the work`, /Add leagues on its own/.test(mark) && !/adding leagues/.test(mark), mark.slice(0, 200));
  await p.locator('#leagues-body button', { hasText: /^Close$/ }).click(); await p.locator('#alone-leagues').click(); await p.locator('#leagues-save').waitFor();
  check(`${phone}: opened once more, it does not speak of the interruption again`, !/interrupted/.test(await text('#leagues-body')));
  await p.locator('#leagues-open input').first().check(); await p.locator('#leagues-go').click(); await p.locator('#leagues-done').waitFor({ timeout: 30000 });
  was = await at(); await p.locator('#leagues-game').click();
  await p.waitForFunction((x) => performance.timeOrigin !== x && window.__fakeAt, was, { timeout: 60000 });
  check(`${phone}: back to the game, which starts`, !(await p.locator('#leagues[open]').count()));
});

await scene('the switch before the sign-in', { ...base, agent: IPHONE, channel: 'preview', size: { width: 390, height: 844 } }, async ({ p }) => {
  const no = (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'preview', preview: true, for: 'players', signedIn: false }) });
  await p.context().route('**/files.json*', no);
  await p.goto(new URL('/?leagues=phone', p.url()).href); await p.locator('#preview-signin').waitFor();
  await p.context().unroute('**/files.json*', no);
  await p.goto(new URL('/', p.url()).href); await start(p);                     // back from the sign-in: the bare address
  await p.locator('#editor-open').click(); await p.locator('#editor-leagues').click(); await p.locator('#leagues-alone, #leagues-elsewhere').first().waitFor();
  check('an iPhone: the switch opened before signing in is on after it (C520)', await p.locator('#leagues-alone').count() === 1);
});

await scene('a phone on the main site', { ...base, agent: PIXEL, query: '?leagues=phone' }, async ({ p, text }) => {
  await p.locator('#editor-leagues').click(); await p.locator('#leagues-elsewhere').waitFor();
  check('the main site: the switch does nothing', !/two countries|loads again/.test(await text('#leagues-body')) && !(await p.locator('#leagues-alone').count()));
});

await scene('another language', { ...base, lang: 'de', marked: true }, async ({ p }) => {
  const left = () => p.evaluate(() => ['editor-leagues-part', 'leagues'].flatMap((id) => {
    const out = [], w = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('[data-raw]') && n.data.replace(/DE:[^]*?:ED/g, '').trim()) out.push(n.data.trim());
    return out;
  })), found = [];
  const look = async () => { for (const x of await left()) if (!/^\d+\. \p{L}+ \d{4}$/u.test(x)) found.push(x); };
  await p.locator('#editor-leagues').click(); await p.locator('#leagues-go').waitFor(); await look();
  await p.locator('#leagues-save').selectOption('Rules off.sav'); await p.locator('#leagues-no').waitFor(); await look();
  await p.locator('#leagues-save').selectOption('Leeds.sav'); await p.locator('#leagues-open input[value="Holland"]').check();
  await p.locator('#leagues-go').click(); await p.locator('#leagues-steps').waitFor(); await look();
  await p.locator('#leagues-done').waitFor(); await look();
  check('no English beside the table, in each state of the window', !found.length, found);
});

for (const lang of ['de', 'fr', 'nl', 'es']) await scene(`in ${lang}, in a small window`, { ...base, lang, size: { width: 420, height: 800 } }, async ({ p, shot }) => {
  await p.locator('#editor-leagues').click();
  await p.locator('#leagues-go').waitFor();
  const wide = await p.evaluate(() => { const d = document.getElementById('leagues'), edge = d.getBoundingClientRect().right + 1; return [...d.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().width && e.getBoundingClientRect().right > edge).map((e) => `${e.tagName} ${e.textContent.trim().slice(0, 40)}`); });
  check(`${lang}: nothing sticks out of the window`, !wide.length, wide);
  await shot(lang);
});

await browser.close();
await site.close?.();
console.log(ok ? 'add leagues check: all ok' : 'add leagues check: FAILED');
process.exit(ok ? 0 : 1);
