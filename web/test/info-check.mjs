// The browser check of the ⓘ (info.js; web/README.md, "The info button") and of what Saved games explains behind it, signed out and
// with Cloud Saves: a mouse, the keyboard and a finger, the bubble whole on a small phone, a screen reader's name and text, the marks
// of the Cloud column. The ⓘ of Settings: settings-check.mjs.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/info-check.mjs [screenshot folder] [language of the pictures]
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3, fakeSaveBytes } from './fakes.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null, LANG = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HERE = dirname(fileURLToPath(import.meta.url));
let failed = 0;
const check = (what, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${ok || more === '' ? '' : `: ${(typeof more === 'string' ? more : JSON.stringify(more)).replace(/\s+/g, ' ').slice(0, 600)}`}`); };

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-info-')), game = join(tmp, 'game'), build = join(tmp, 'build-web');
mkdirSync(join(game, 'Data'), { recursive: true });
mkdirSync(join(build, 'seasons'), { recursive: true });
const files = { 'cm0102.exe': Buffer.from('MZ the game'), 'Data/staff.dat': Buffer.alloc(5000, 3) };
for (const [n, b] of Object.entries(files)) writeFileSync(join(game, n), b);
writeFileSync(join(tmp, 'manifest.tsv'), Object.entries(files).map(([n, b]) => `${createHash('sha256').update(b).digest('hex')}\t${b.length}\t${n}\n`).join(''));
for (const t of ['rules', 'names', 'clubs', 'club_records']) writeFileSync(join(build, 'seasons', `${t}.tsv`), 'x\n');
copyFileSync(join(HERE, 'fake-emscripten.js'), join(build, 'cm0102_recomp.js'));
writeFileSync(join(build, 'cm0102_recomp.wasm'), Buffer.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0]));
writeFileSync(join(build, 'CMakeCache.txt'), 'CM0102_WEB_SUSPEND:STRING=asyncify\n');
const PLAYER = { sub: '4000004', email: 'player@example.com', email_verified: true, name: 'Alex Player' };
const store = await fakeS3(), google = await fakeGoogle();
google.user = PLAYER;
const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'z'.repeat(40), cloudUsers: [PLAYER.email], google: google.google, log: () => {}, price: '$5 a month', storeTtl: 0 });
const server = createApp({ yearInvite: false, gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), cloud, log: () => {} });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch();

const INFO = '#saves-info .info-tag', BUBBLE = '#info-bubble';
async function open(dev, { signIn = false } = {}) {
  const ctx = await browser.newContext(SHOTS ? { deviceScaleFactor: 2, ...dev } : dev);
  ctx.setDefaultTimeout(20000);
  await ctx.addInitScript((lang) => { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999-12-31'], ['cm0102-draw-seen', '1'], ...(lang ? [['cm0102-lang', lang]] : [])]) localStorage.setItem(k, v); }, SHOTS ? LANG : null);
  await ctx.addInitScript(() => { if (navigator.storage) navigator.storage.persist = async () => false; });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check('no page error', false, e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(signIn ? `${BASE}/auth/google/start?mode=page` : BASE);
  await p.waitForFunction(() => document.querySelector('#whatsnew[open]') || document.getElementById('go')?.offsetParent || window.__fake);
  await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
  // What's new closed: the start box comes with the browser's next picture, not at once.
  await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
  if (await p.locator('#go').isVisible().catch(() => false)) await p.locator('#go').click();
  await p.waitForFunction(() => window.__fake);
  await p.waitForTimeout(1500);
  return p;
}
const savesOpen = (p) => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('saves-open').click(); });
const addSaves = (p) => p.evaluate((bytes) => {
  const { FS } = window.Module, at = new Date(Math.floor(Date.now() / 1000) * 1000);
  for (const n of ['Leeds.sav', 'Leeds (auto).sav']) { FS.writeFile(`/user/${n}`, new Uint8Array(bytes)); FS.utime(`/user/${n}`, at, at); }
  FS.writeFile('/user/auto_saves.txt', `${bytes.length} ${Math.floor(+at / 1000)} Leeds (auto).sav\n`);
  try { FS.mkdir('/user/backups'); } catch { /* there */ }
  FS.writeFile('/user/backups/Leeds.1.sav', new Uint8Array(bytes));
}, [...fakeSaveBytes(12)]);
const said = async (p) => (await p.locator(BUBBLE).isVisible() ? (await p.locator(BUBBLE).innerText()).replace(/\s+/g, ' ') : null);
const opened = (p) => p.waitForSelector(`${BUBBLE}:not([hidden])`, { timeout: 3000 }).then(() => true, () => false);
const closed = (p) => p.waitForFunction((s) => document.querySelector(s)?.hidden ?? true, BUBBLE, { timeout: 3000 }).then(() => true, () => false);
// Whole in the window, and nothing over it: what is at its corners and middle is the bubble.
const whole = (p) => p.evaluate((s) => {
  const el = document.querySelector(s), r = el.getBoundingClientRect();
  const at = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
  return { in: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, on: at.every(([x, y]) => el.contains(document.elementFromPoint(x, y))), box: [r.left, r.top, r.right, r.bottom].map(Math.round), win: [innerWidth, innerHeight], cut: el.scrollHeight > el.clientHeight + 1, scrolls: getComputedStyle(el).overflowY === 'auto' };
}, BUBBLE);
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}${LANG ? `-${LANG}` : ''}.png`) }); };
const EN = !(SHOTS && LANG);

try {
  // 1. A computer, signed out.
  {
    const p = await open({ viewport: { width: 1200, height: 800 } });
    await addSaves(p);
    await savesOpen(p);
    await shot(p, 'computer-shut');
    const b = p.locator(INFO);
    check('one info button beside the title, only the icon, named for a screen reader', await b.count() === 1 && (await b.innerText()) === 'ⓘ' && (!EN || await b.getAttribute('aria-label') === 'About your saved games'));
    if (EN) check('above the list one short sentence is left', (await p.innerText('#saves-risk')) === 'The browser can delete these saves by itself. Download the ones you want to keep.', await p.innerText('#saves-risk'));
    check('shut at first', await said(p) === null && await b.getAttribute('aria-expanded') === 'false');
    await b.hover();
    check('a mouse over it opens it', await opened(p) && await b.getAttribute('aria-expanded') === 'true');
    await shot(p, 'computer-open');
    const text = await said(p), w = await whole(p);
    check('the bubble is whole, over the window', w.in && w.on && !w.cut, w);
    if (EN) {
      check('signed out: where the saves are, what deletes them, what helps, the Auto Save\'s files, the older copies', ['only in this browser, on this device', 'when the disk runs low', 'browsing data is cleared', 'private window closes', 'Install this site as an app', 'A bookmark makes it less likely', 'Download all', 'Cloud Saves', '(auto)', 'Older copies'].every((x) => text.includes(x)), text);
      check('and nothing that is not so here: no cloud, no Safari', !/account's cloud|In the cloud|Safari/.test(text), text);
    }
    const id = await b.getAttribute('aria-describedby');
    check('a screen reader has the same text with the button', (await p.evaluate((i) => document.getElementById(i)?.textContent, id))?.replace(/\s+/g, ' ') === text, id);
    await p.locator(BUBBLE).hover();
    await p.waitForTimeout(400);
    check('the mouse can go over to the text', await said(p) !== null);
    await p.mouse.move(5, 5);
    check('the mouse away closes it', await closed(p));
    await b.click();
    await p.mouse.move(5, 5);
    await p.waitForTimeout(400);
    check('a press keeps it open', await said(p) !== null);
    await p.keyboard.press('Escape');
    check('Escape closes it, and Saved games stays', await closed(p) && await p.evaluate(() => document.getElementById('saves').open));
    await b.click();
    await opened(p);
    await b.click();
    check('a second press closes it', await closed(p));
    await p.mouse.move(5, 5);
    await p.evaluate(() => document.getElementById('saves').focus());
    await p.keyboard.press('Tab');
    check('the keyboard: the focus opens it', await p.evaluate((s) => document.activeElement === document.querySelector(s), INFO) && await opened(p));
    await p.keyboard.press('Tab');
    check('and on to the next control closes it', await closed(p));
    await b.click();
    await opened(p);
    await p.evaluate(() => { window.Module.FS.unlink('/user/backups/Leeds.1.sav'); });
    await p.click('#saves-title');
    check('a press elsewhere closes it', await closed(p));
    await p.click('#tab-tactics');
    check('the other tabs have no such button', await b.isHidden());
    await p.click('#tab-saves');
    await b.click();
    await opened(p);
    await p.evaluate(() => document.getElementById('saves').close());
    check('the window closed: the bubble too', await closed(p));
    await p.context().close();
  }
  // 2. Phones: a small one upright and on its side.
  for (const [name, dev] of [['a small iPhone', { ...devices['iPhone SE'] }], ['a small iPhone on its side', { ...devices['iPhone SE landscape'] }]]) {
    const { defaultBrowserType, ...d } = dev, p = await open(d);
    await addSaves(p);
    await savesOpen(p);
    const file = name.replace(/^a /, '').replaceAll(' ', '-');
    await shot(p, `${file}-shut`);
    const b = p.locator(INFO), box = await b.boundingBox();
    const target = await p.evaluate((s) => { const el = document.querySelector(s), r = el.getBoundingClientRect(), x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2; return [[-21, 0], [21, 0], [0, -21], [0, 21]].map(([dx, dy]) => document.elementFromPoint(x + dx, y + dy) === el); }, INFO);
    check(`${name}: a finger has 44 px, the icon stays small`, target.every(Boolean) && box.width <= 24 && box.height <= 24, { target, box });
    await b.tap();
    check(`${name}: a tap opens it`, await opened(p));
    await shot(p, `${file}-open`);
    const w = await whole(p), text = await said(p);
    check(`${name}: the bubble is whole on the screen${w.cut ? ', and scrolls to its end' : ''}`, w.in && w.on && (!w.cut || w.scrolls), w);
    if (EN) check(`${name}: Safari's 7 days, and nothing of a promise that Safari does not give`, /after 7 days without a visit, unless the page is on the home screen/.test(text) && !/Install this site/.test(text), text);
    await b.tap();
    check(`${name}: a second tap closes it`, await closed(p));
    await b.tap();
    await opened(p);
    await p.touchscreen.tap(d.viewport.width - 6, 6);
    check(`${name}: a tap outside closes it`, await closed(p));
    await p.context().close();
  }
  // The ⋯ menu of a row lies over the rows under it, its whole face: the buttons of the next saves stood on it on a phone.
  for (const [name, dev] of [['a phone', devices['iPhone 13']], ['a phone on its side', devices['iPhone 13 landscape']], ['a computer', { viewport: { width: 1200, height: 800 } }]]) {
    const { defaultBrowserType, ...d } = dev, p = await open(d);
    await addSaves(p);
    await p.evaluate((bytes) => { for (const n of ['Rovers', 'United', 'City', 'Albion']) window.Module.FS.writeFile(`/user/${n}.sav`, new Uint8Array(bytes)); }, [...fakeSaveBytes(12)]);
    await savesOpen(p);
    const dots = p.locator('#saves-list button[data-more]:visible'), n = await dots.count(), under = [];
    for (let i = 0; i < n; i++) {
      if (d.hasTouch) await dots.nth(i).tap(); else await dots.nth(i).click();
      const m = await p.evaluate(() => {
        const el = document.querySelector('.more .menu:not([hidden])'), r = el?.getBoundingClientRect(), other = new Set();
        if (!el) return ['no menu'];
        for (let x = r.left + 4; x < r.right - 4; x += 8) for (let y = r.top + 4; y < r.bottom - 4; y += 8) { const at = document.elementFromPoint(x, y); if (!el.contains(at)) other.add(at?.textContent.trim().slice(0, 20) || at?.tagName); }
        return [...other];
      });
      if (m.length) under.push([i, ...m]);
      if (i === 0) await shot(p, `${name.replace(/^a /, '').replaceAll(' ', '-')}-menu`);
      if (d.hasTouch) await dots.nth(i).tap(); else await dots.nth(i).click();     // the same button shuts it
    }
    check(`${name}: the ⋯ menu of each of ${n} saves lies over everything under it`, n >= 5 && under.length === 0, { n, under });
    check(`${name}: with the menus shut no row is left raised`, await p.locator('#saves-list .menu-open').count() === 0);
    await p.context().close();
  }
  // 3. Cloud Saves on: the marks of the Cloud column.
  for (const [name, dev] of [['computer', { viewport: { width: 1200, height: 800 } }], ['phone', (({ defaultBrowserType, ...d }) => d)(devices['Pixel 7'])]]) {
    const p = await open(dev, { signIn: true });
    await addSaves(p);
    const state = (n) => p.evaluate((x) => [...document.querySelectorAll('#saves-list tr')].find((r) => r.cells[0]?.firstChild?.textContent === x)?.querySelector('td.cloud')?.className.split(' ').pop(), n);
    const until = async (n, want) => { for (let i = 0; i < 60; i++) { await p.waitForTimeout(250); if (await state(n) === want) return true; } return false; };
    await savesOpen(p);
    check(`${name}, Cloud Saves: the save goes to the cloud, the Auto Save's file does not`, await until('Leeds.sav', 'cloud') && await state('Leeds (auto).sav') === 'here');
    const row = (n) => p.locator('#saves-list tr', { hasText: n });
    check(`${name}, Cloud Saves: In the cloud says it itself, no info button`, await row('Leeds.sav').first().locator('.info-tag').count() === 0);
    if (name === 'computer') await p.locator(INFO).click(); else await p.locator(INFO).tap();
    await opened(p);
    await shot(p, `${name}-cloud-open`);
    const text = await said(p);
    if (EN) {
      check(`${name}, Cloud Saves: what goes to the cloud, what stays here, and what comes back`, ["in your account's cloud", 'tactics and your own databases', 'printouts stay only in this browser', 'marked In the cloud come back', '(auto)', 'Those files stay only in this browser'].every((x) => text.includes(x)) && !/on this device\./.test(text), text);
      check(`${name}, Cloud Saves: the line above the list is about the saves that are not there`, /not marked In the cloud/.test(await p.innerText('#saves-risk')), await p.innerText('#saves-risk'));
    }
    await p.click('#saves-title');
    const mark = p.locator('#saves-list td.cloud.here .info-tag');
    check(`${name}, Only here: one info button, named`, await mark.count() === 1 && (!EN || await mark.getAttribute('aria-label') === 'What “Only here” means'));
    if (name === 'computer') await mark.click(); else await mark.tap();
    await opened(p);
    await shot(p, `${name}-mark`);
    const w = await whole(p);
    check(`${name}, Only here: its meaning alone, whole`, w.in && w.on && !w.cut && (!EN || await said(p) === "The files of the game's Auto Save stay only in this browser."), { w, said: await said(p) });
    // The list is drawn again under the open bubble (every sync does): it stays, at the same mark.
    await p.evaluate(() => { document.getElementById('saves-open').click(); });
    check(`${name}: the list drawn again, the open text stays at its mark`, await said(p) !== null && await mark.getAttribute('aria-expanded') === 'true');
    // Removed from the cloud: the same mark, another meaning.
    await p.click('#saves-title');
    await p.click('#saves-list button[data-remove="Leeds.sav"]');
    check(`${name}, a save removed from the cloud: Only here says that`, await until('Leeds.sav', 'here') && (!EN || /was removed from the cloud/.test(await p.locator('#saves-list td.cloud.here').allTextContents().then((x) => x.join(' ')))));
    if (name === 'phone') {                              // the wide target of the mark takes nothing from the buttons under it
      const covered = await p.evaluate(() => [...document.querySelectorAll('#saves-list td.acts button')].filter((x) => { x.scrollIntoView({ block: 'center' }); const r = x.getBoundingClientRect(); return [0.1, 0.5, 0.9].some((at) => document.elementFromPoint(r.left + r.width * at, r.top + 2)?.closest('.info-tag')); }).map((x) => x.textContent));
      check('phone: a mark\'s info button takes nothing from the row\'s buttons', covered.length === 0, covered);
    }
    await p.context().close();
  }
} catch (e) { check('the check ran to its end', false, e.stack); }
await browser.close();
console.log(failed ? `info check: ${failed} failed` : 'info check: all ok');
process.exit(failed ? 1 : 0);
