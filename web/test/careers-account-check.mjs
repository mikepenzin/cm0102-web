// The Career diary in the account, with the real server (server.mjs, cloud.mjs, careers.mjs; the switch on), the stand-ins
// of Google and the store (fakes.mjs) and of the engine, in a real browser: a career and its note go from a computer to a
// phone and back; Delete account takes them from the store and from the browser it is pressed in, a second device that was
// signed in puts nothing back, and the same Google account, made anew, gets none of the old notes.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/careers-account-check.mjs
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp, deletionSteps, finishPending, forgetAccount } from '../server.mjs';
import { builtSave } from './career-fake.mjs';
import { chromium, devices, openTab, toGame, writeSaves } from './careers-site.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const waitFor = async (fn, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 150)); } return false; };
const HERE = dirname(fileURLToPath(import.meta.url)), appDir = join(HERE, '..', 'app', 'dist-check');

const tmp = mkdtempSync(join(tmpdir(), 'cm0102-careers-account-')), game = join(tmp, 'game'), build = join(tmp, 'build-web');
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
const store = await fakeS3(), google = await fakeGoogle(), logs = [];
google.user = PLAYER;
const s3 = createS3({ endpoint: store.endpoint, bucket: store.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
// What is left of a deletion runs as in server.mjs's start.
const steps = () => deletionSteps({ cloud, s3 });
const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: 'z'.repeat(40), cloudUsers: [PLAYER.email],
  google: google.google, log: (t) => logs.push(t), price: '$5 a month', onAccountDeleted: (sub) => forgetAccount(sub, steps(), { s3, exists: async (id) => Boolean(await s3.getBuffer(`accounts/${id}.json`)), log: (t) => logs.push(t) }),
  beforeAccountCreated: (sub) => finishPending(sub, steps(), { s3, log: (t) => logs.push(t) }), isAdmin: (e) => e === PLAYER.email, storeTtl: 0, diarySync: true });
const server = createApp({ gameDir: game, buildDir: build, manifestPath: join(tmp, 'manifest.tsv'), appDir, cloud, admins: [PLAYER.email], log: (t) => logs.push(t) });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch(), errors = [];
const kept = () => [...store.objects.keys()].filter((k) => k.startsWith(`careers/${PLAYER.sub}/`));
const inStore = (text) => [...store.objects].filter(([, o]) => Buffer.from(o.body).includes(text)).map(([k]) => k);
const inBrowser = (p) => p.evaluate(() => new Promise((done, fail) => { const r = indexedDB.open('cm0102-diary'); r.onerror = () => fail(r.error); r.onsuccess = () => { const q = r.result.transaction('careers').objectStore('careers').getAll(); q.onsuccess = () => { r.result.close(); done(JSON.stringify(q.result)); }; }; }));
const said = async (p) => (await p.locator('#careers').innerText()).replace(/[ \u00a0]+/g, ' ');

const [HARBOUR, BURY] = [0, 1], LEAGUE = 7;
const save = await builtSave({ date: [2004, 200], clubs: ['Harbour City', 'Bury'], comps: [[LEAGUE, 'English Second Division']],
  managers: [{ first: 'Anna', second: 'Testa', club: HARBOUR, finishes: [[2002, 130, HARBOUR, LEAGUE, 2], [2003, 130, HARBOUR, LEAGUE, 1]] }],
  tables: [[HARBOUR, 2, 1], [BURY, 1, 2]].flatMap(([club, ...places]) => places.map((pos, i) => [2001 + i, LEAGUE, club, pos, 2, 2 - pos, 0, pos, 5 - pos, 3, 3 * (2 - pos)])),
  matches: [2001, 2002].flatMap((y) => [[LEAGUE, HARBOUR, BURY, 2, 1, y, 300], [LEAGUE, BURY, HARBOUR, 1, 0, y + 1, 60]]),
  players: [{ first: 'Per', second: 'Holm', records: [2001, 2002].map((y) => [y, HARBOUR, 0, 40, 8, 290, 3]) }] });

async function device(dev, saves) {
  const ctx = await browser.newContext(dev);
  ctx.setDefaultTimeout(15000);
  await ctx.addInitScript(() => { try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v); } catch { /* none */ } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await signIn(p);
  await writeSaves(p, null, saves);
  return p;
}
async function signIn(p) {
  await p.goto(`${BASE}/auth/google/start?mode=page`);
  // An account that is new sees What's new, before the game goes on.
  const news = p.locator('#whatsnew[open] button.primary', { hasText: 'Got it' });
  await p.waitForFunction(() => document.querySelector('#whatsnew[open]') || document.getElementById('go')?.offsetParent || window.__fake);
  if (await news.isVisible()) await news.click();
  await toGame(p);
}
// The tab opened anew: what the account has comes in with the next sync.
const again = async (p) => { await p.evaluate(() => document.querySelector('#saves').close()); await openTab(p); };
const note = async (p, nth, text) => { const n = p.locator('#careers cd-note').nth(nth); await n.locator('.link').click(); await n.locator('textarea').fill(text); await n.locator('.primary').click(); };
const openAnna = async (p) => { await p.locator('#careers .car', { hasText: 'Anna Testa' }).locator('.act button').first().click(); await p.waitForSelector('#careers cd-career .big'); };
const hasAnna = (p) => waitFor(async () => /Anna Testa/.test(await said(p)));

try {
  // ---- A computer with the save. ----
  const a = await device({ viewport: { width: 1280, height: 800 } }, { 'Harbour.sav': save });
  await openTab(a);
  check('a computer: the career comes from the save', await hasAnna(a), await said(a));
  await openAnna(a);
  await note(a, 0, 'Written on the computer.');
  check('it and its note are in the account', await waitFor(() => kept().length === 1 && inStore('Written on the computer.').length === 1), { kept: kept(), logs: logs.slice(-5) });

  // ---- A phone of the same account, without the save. ----
  const b = await device(devices['iPhone 15'], {});
  await openTab(b);
  check('a phone of the account has the career, without the save', await hasAnna(b) && /Its save is not on this device/.test(await said(b)), await said(b));
  await openAnna(b);
  check('and the note', await waitFor(async () => /Written on the computer\./.test(await said(b))), await said(b));
  await note(b, 1, 'Written on the phone.');
  check('the phone\'s note is in the account too', await waitFor(() => inStore('Written on the phone.').length === 1), logs.slice(-5));
  await a.reload();
  await toGame(a);
  await writeSaves(a, null, { 'Harbour.sav': save }).catch(() => {});      // the stand-in engine keeps no files
  await openTab(a);
  await hasAnna(a);
  await openAnna(a);
  check('and on the computer at its next visit', await waitFor(async () => /Written on the phone\./.test(await said(a))), await said(a));

  check('the computer\'s browser keeps both notes', await waitFor(async () => { const x = await inBrowser(a); return /Written on the computer/.test(x) && /Written on the phone/.test(x); }));

  // ---- Delete account on the computer, the phone still open and signed in. ----
  await a.evaluate(() => document.querySelector('#saves').close());
  await a.click('#account-open');
  await a.click('#account-delete');
  if (await a.locator('#delete-confirm').isVisible().catch(() => false)) await a.click('#delete-confirm');
  check('Delete account: signed out', await waitFor(async () => (await a.textContent('#account-open span')) === 'Sign in'), await a.locator('#account-body').innerText().catch(() => ''));
  check('the store has no career of it, and no note anywhere', await waitFor(() => kept().length === 0 && !inStore('Written on').length), { kept: kept(), where: inStore('Written on') });
  check('nor has the browser it was deleted in', await waitFor(async () => !/Written on/.test(await inBrowser(a))), (await inBrowser(a)).slice(0, 300));

  // The phone was open all the while: it writes on, and opens its tab again.
  await note(b, 0, 'Written on after the end.');
  check('the phone, still open, takes a note more', await waitFor(async () => /Written on after the end/.test(await said(b))), await said(b));
  await b.waitForTimeout(4500);                                            // past the diary's own wait before it sends
  await again(b);
  await b.reload();
  await toGame(b);
  await openTab(b);
  await b.waitForTimeout(1000);
  check('the phone puts nothing back', kept().length === 0 && !inStore('Written on').length, { kept: kept(), where: inStore('Written on') });
  check('and is signed out, with none of it on the screen', !/Anna Testa|Written on/.test(await said(b)), await said(b));

  // ---- The same Google account, made anew. ----
  await signIn(b);
  await openTab(b);
  await b.waitForTimeout(4500);
  check('signed in again on the phone: another account, the old careers are not its own', !/Anna Testa|Written on/.test(await said(b)) && !inStore('Written on').length, { said: await said(b), kept: kept() });
  await signIn(a);
  await writeSaves(a, null, { 'Harbour.sav': save }).catch(() => {});
  await openTab(a);
  check('on the computer the career comes from its save again, without the notes', await hasAnna(a) && await openAnna(a).then(() => true) && !/Written on/.test(await said(a)), await said(a));
  check('and goes into the new account', await waitFor(() => kept().length === 1) && !inStore('Written on').length, kept());
  check('no error on the pages', errors.length === 0, errors.join('\n'));
  check('the server logged no failure', !logs.some((l) => /fail|not written|not read/i.test(l)), logs.filter((l) => /fail|not written|not read/i.test(l)).join('\n'));
} catch (e) { check('ran to its end', false, e.message.split('\n').slice(0, 8).join(' | ')); } finally {
  await browser.close();
  server.close();
  store.close();
  google.close();
  rmSync(tmp, { recursive: true, force: true });
}
console.log(ok ? 'careers-account check: all ok' : 'careers-account check: FAILED');
process.exit(ok ? 0 : 1);
