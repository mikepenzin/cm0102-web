// The browser check of levels and early access (web/README.md, "Levels and early access"). The admin page: an
// account's level in People (paid, a gift, both), Give Club Legend and Take back, the level chips, the Members tab's
// level and an unknown level, the Early access tab (a feature and an early database, Open now), the library form's day.
// The game page: an early database locked for a free player and open for a Club Legend, with the badge, unlocked
// without a reload when the player becomes one, and the account dialog's level.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/early-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';
import { coffeeEvent, signCoffee } from './fakes.mjs';
import { addDays, todayUTC } from '../early.mjs';
import { asking } from '../storeasked.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `early-${name}.png`), fullPage: true }); } };

const TOKEN = 'an-admin-token-of-16-chars-x';
const SUPPORT = 's'.repeat(32);
const site = await startDemoSite({ adminToken: TOKEN, supportToken: SUPPORT, admins: ['boss@example.com'], keepStats: true, features: [{ key: 'demo-feature', name: 'Demo feature' }] });
const { BASE, google } = site;
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
// Closes a context whose route fetches and then reads the answer: the page asks for files.json once more, late, for its kept
// copy (loader.js), and a close between the two stopped the whole check ("Response has been disposed").
const closeQuietly = async (c) => { await c.unrouteAll({ behavior: 'ignoreErrors' }); await c.close(); };
const auth = { authorization: `Bearer ${TOKEN}` };
const hook = async (e) => { const raw = JSON.stringify(e); return (await fetch(`${BASE}/api/coffee/webhook`, { method: 'POST', body: raw, headers: { 'x-signature-sha256': signCoffee(raw, 'video') } })).status; };

// An account: signed in through the stand-in of Google, then a visit counted, so People lists it. The session cookie.
async function account(sub, email) {
  google.user = { sub, email, email_verified: true, name: email.split('@')[0] };
  const start = await fetch(`${BASE}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const back = await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
  const cookie = back.headers.getSetCookie().filter((c) => c.startsWith('cm_session=')).map((c) => c.split(';')[0]).join('; ');
  const anon = `${sub.padStart(8, '0').slice(-8)}-2222-4333-8444-555555555555`;
  await fetch(`${BASE}/api/stats/beat`, { method: 'POST', body: JSON.stringify({ anon, session: 's', seconds: 60 }), headers: { 'content-type': 'application/json', 'x-cm': '1', cookie } });
  return cookie;
}

const t = Math.floor(Date.now() / 1000);
await hook(coffeeEvent('membership.started', { email: 'squad@example.com', id: 801, created: t }));
await hook(coffeeEvent('membership.started', { email: 'gold@example.com', id: 802, level: 'Gold', levelId: 9, created: t }));
const squadCookie = await account('7100001', 'squad@example.com');
const freeCookie = await account('7100002', 'free@example.com');
// An account that said No to the statistics: signed in, no visit counted. People still lists it, from its account
// record (a player, 26 November 2026: the admin could not find him to give him a level).
async function quietAccount(sub, email) {
  google.user = { sub, email, email_verified: true, name: email.split('@')[0] };
  const start = await fetch(`${BASE}/auth/google/start`, { redirect: 'manual' });
  const oauth = start.headers.getSetCookie()[0].split(';')[0];
  const atGoogle = await fetch(start.headers.get('location'), { redirect: 'manual' });
  await fetch(atGoogle.headers.get('location'), { redirect: 'manual', headers: { cookie: oauth } });
}
await quietAccount('7100009', 'quiet@example.com');
// A database early for three days (the demo library's newest), as the admin page would set it.
const lib = await (await fetch(`${BASE}/api/admin/library`, { headers: auth })).json();
const early = lib.entries[0], DAY = addDays(todayUTC(), 3);
await fetch(`${BASE}/api/admin/library/${early.id}`, { method: 'PATCH', body: JSON.stringify({ early: DAY }), headers: { ...auth, 'content-type': 'application/json' } });

const browser = await chromium.launch();
try {
  // ---- The admin page left open: no work while its tab is hidden (Chrome flagged it as a tab slowing the browser) ----
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
    const p = await c.newPage();
    await p.clock.install();
    let asked = 0;
    p.on('request', (r) => { if (r.url().includes('/api/admin/stats')) asked++; });
    await p.goto(`${BASE}/admin#people`);
    await p.waitForSelector('#people tr.person');
    const first = asked;
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.clock.runFor(5 * 60e3);
    const whileHidden = asked - first;
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.waitForTimeout(300);
    check('the admin page asks the server nothing while its tab is hidden, and refreshes when it shows again', whileHidden === 0 && asked - first === 1,
      `hidden ${whileHidden}, after ${asked - first}`);
    await c.close();
  }
  // ---- Overview, Data sent (sentbytes.mjs): the bytes by region and kind, on a laptop and a phone ----
  {
    const files = (await (await fetch(`${BASE}/files.json`, { headers: { 'Fly-Region': 'gru' } })).json()).files;
    for (const f of files.filter((x) => /\.(wav|rgn|dat)$/i.test(x.path)).slice(0, 40)) await (await fetch(`${BASE}/game/${encodeURI(f.path)}`, { headers: { 'Fly-Region': 'fra' } })).arrayBuffer();
    await new Promise((r) => setTimeout(r, 200));
    await asking('cloudend', () => site.s3.list('cloudend/'));          // as its hourly job does
    await site.stats.flush({ last: true });                     // else with the next write, in ten minutes at most
    for (const [name, viewport] of [['laptop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
      const c = await browser.newContext({ viewport, extraHTTPHeaders: auth }), p = await c.newPage();
      await p.goto(`${BASE}/admin#overview`);
      await p.waitForSelector('#data-sent tbody tr');
      const sent = await p.evaluate(() => ({ head: [...document.querySelectorAll('#data-sent th')].map((e) => e.textContent).join('|'), rows: [...document.querySelectorAll('#data-sent tbody tr')].map((r) => r.cells[0].textContent),
        all: document.querySelector('#data-sent tbody tr').cells[1].textContent, wide: document.documentElement.scrollWidth - innerWidth, chart: [...document.querySelectorAll('.chart .title')].some((e) => e.textContent === 'Data sent') }));
      check(`Overview, Data sent on a ${name}: every kind, All first, then the regions; a bar a day; the page no wider than the window`,
        sent.head === 'Region|All|Share|Game sounds|Game pictures|Other game files|Engine|Page|Saves|Other' && sent.rows[0] === 'All' && sent.rows.includes('fra') && sent.rows.includes('gru') && /^[\d.]+ [MG]B$/.test(sent.all) && sent.chart && sent.wide <= 0, JSON.stringify(sent));
      await p.locator('#data-sent').scrollIntoViewIfNeeded();
      await shot(p, `data-sent-${name}`);
      // Requests to the store (storeasked.mjs): this server's own, by the part that asked.
      const asked = await p.evaluate(() => ({ head: [...document.querySelectorAll('#store-asked th')].map((e) => e.textContent).join('|'), rows: [...document.querySelectorAll('#store-asked tbody tr')].map((r) => [...r.cells].map((x) => x.textContent)) }));
      const count = (x) => Number(x.replace(/\D/g, '')), part = (n) => asked.rows.find((r) => r[0] === n);
      check(`Overview, Requests to the store on a ${name}: All first and the sum of the parts, a job under its own name`, asked.head === 'Asked by|Writes and lists|Reads' && asked.rows[0]?.[0] === 'All' && part('End of Cloud Saves') && part('Statistics and reports')
        && [1, 2].every((i) => count(asked.rows[0][i]) === asked.rows.slice(1).reduce((a, r) => a + count(r[i]), 0)), JSON.stringify(asked));
      await p.locator('#store-asked').scrollIntoViewIfNeeded();
      await shot(p, `store-asked-${name}`);
      await c.close();
    }
    const signedOut = await fetch(`${BASE}/api/admin/stats`);
    const words = await signedOut.text();
    check('Data sent and the requests to the store are for the admin only', signedOut.status >= 401 && !/"sent"|"asked"/.test(words), String(signedOut.status));
  }
  // ---- The admin page ----
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
  const a = await ctx.newPage();
  a.on('pageerror', (e) => check('no page error on the admin page', false, e.message));
  a.on('dialog', (d) => d.accept());
  await a.goto(`${BASE}/admin#people`);
  await a.waitForSelector('#people tr.person');
  const rowOf = (email) => a.locator('#people tr.person', { hasText: email });
  const planText = async (email) => (await rowOf(email).locator('.plan').textContent()).replace(/\s+/g, ' ').trim();
  check('People: a paid Squad Player', /Squad Player · paid/.test(await planText('squad@example.com')), await planText('squad@example.com'));
  check('People: a free account', /^Free/.test(await planText('free@example.com')), await planText('free@example.com'));
  await rowOf('squad@example.com').locator('[data-give-level="legend"]').click();
  await a.waitForFunction(() => /Club Legend · gift/.test(document.getElementById('people').textContent));
  const both = await planText('squad@example.com');
  check('Give Club Legend: the gift and the paid level both show', /Club Legend · gift/.test(both) && /Squad Player · paid/.test(both), both);
  const chip = (await a.locator('#kinds [data-kind="legend"]').textContent()).replace(/\s+/g, ' ');
  check('the Club Legend chip counts it', /Club Legend\s*1/.test(chip), chip);
  await shot(a, 'people');
  // The 30-day backups of deleted cloud files (cloud.mjs backupsOf, restoreBackup): listed by date in the person's details,
  // restored by a click (the dialogs are accepted above).
  const stamp = '2026-12-13T07-10-00-000Z';
  for (const k of ['saves/7100002/a.gz', 'sets/7100002/s.zip']) await site.s3.put(`backup/7100002/${stamp}/${k}`, Buffer.from('x'), { type: 'application/octet-stream' });
  await rowOf('free@example.com').click();
  await a.locator('#people [data-backups="7100002"]').click();
  await a.waitForSelector('#people [data-restore]');
  const line = (await a.locator('#people ul.browsers li', { hasText: 'UTC' }).textContent()).replace(/\s+/g, ' ');
  check('People: the account\'s backups are listed by date, with the number of files', /2026-12-13 07:10 UTC · 2 files/.test(line), line);
  await a.locator('#people [data-restore]').click();
  await a.waitForFunction(() => /No backups/.test(document.getElementById('people').textContent));
  check('People: Restore brings the files back to the account', (await site.s3.list('saves/7100002/')).length === 1 && (await site.s3.list('sets/7100002/')).length === 1);
  await rowOf('squad@example.com').locator('[data-take-back]').click();
  await a.waitForFunction(() => !/Club Legend · gift/.test(document.getElementById('people').textContent));
  check('Take back: the paid level stays', /^Squad Player · paid/.test(await planText('squad@example.com')), await planText('squad@example.com'));
  // Members: each membership's level, an unknown one flagged.
  await a.goto(`${BASE}/admin#members`);
  await a.waitForSelector('#view-members table');
  const members = (await a.textContent('#view-members')).replace(/\s+/g, ' ');
  check('Members: the level a membership counts as', /squad@example\.com.*Squad Player/.test(members), members.slice(0, 300));
  check('Members: an unknown level is flagged', /not in CM_LEVELS/.test(members));
  // Members: the account of a membership's own email, and a link to an account of another email (a supporter who pays
  // Buy Me a Coffee with another address than their Google sign-in), which gives that account the level; Unlink.
  check('Members: the account whose email is the membership\'s', /squad@example\.com.*g:7100001/.test(members), members.slice(0, 400));
  await hook(coffeeEvent('membership.started', { email: 'other-address@example.com', id: 803, level: 'Club Legend', levelId: 803, created: t }));
  await a.reload();
  await a.waitForSelector('#view-members table');
  const linkRow = a.locator('#view-members tr', { hasText: 'other-address@example.com' });
  await linkRow.locator('[data-link-id]').fill('g:7100002');
  await linkRow.locator('[data-link]').click();
  await a.waitForFunction(() => /g:7100002\s*Unlink/.test(document.getElementById('view-members').textContent));
  const levelOf = async () => (await (await fetch(`${BASE}/api/me`, { headers: { cookie: freeCookie } })).json()).user.level;
  check('Link: the account of another email has the membership\'s level', await levelOf() === 'legend', await levelOf());
  await shot(a, 'members-linked');
  await linkRow.locator('[data-unlink]').click();
  await a.waitForFunction(() => !/g:7100002\s*Unlink/.test(document.getElementById('view-members').textContent));
  check('Unlink: the level goes', await levelOf() === 'free', await levelOf());
  // Early access: the feature and the early database; Open now.
  await a.goto(`${BASE}/admin#early`);
  await a.waitForSelector('#view-early [data-early-row]');
  const early1 = `${(await a.textContent('#view-early')).replace(/\s+/g, ' ')} ${(await a.locator('#view-early input').evaluateAll((xs) => xs.map((x) => x.value))).join(' ')}`;
  check('Early access: the feature with its 14 days', early1.includes('Demo feature') && early1.includes(addDays(todayUTC(), 14)), early1.slice(0, 300));
  check('Early access: the early database with its day', early1.includes(early.name) && early1.includes(DAY));
  await shot(a, 'tab');
  await a.locator(`[data-early-row="db:${early.id}"] [data-open-now]`).click();
  await a.waitForFunction((id) => document.querySelector(`[data-early-row="db:${id}"]`)?.closest('[data-open-list]'), early.id);
  check('Open now: the database moves to the open list', true);
  await fetch(`${BASE}/api/admin/library/${early.id}`, { method: 'PATCH', body: JSON.stringify({ early: DAY }), headers: { ...auth, 'content-type': 'application/json' } });
  // The rest of the tab, with releases, waves and the preview's page, is adminearly-check.mjs.
  // The library form: a new database is everyone's at once unless a day is set (a community's is never locked).
  await a.goto(`${BASE}/admin#library`);
  await a.waitForSelector('#lib-early');
  check('the library form: no day by default, everyone at once', await a.inputValue('#lib-early') === '', await a.inputValue('#lib-early'));
  // Overview: the members card split by level.
  await a.goto(`${BASE}/admin#overview`);
  await a.waitForSelector('#view-overview .cards');
  const cards = (await a.textContent('#view-overview .cards')).replace(/\s+/g, ' ');
  check('Overview: the members card by level', /1 Squad Player/.test(cards), cards.slice(0, 400));
  const versions = (await a.textContent('#browser-versions')).replace(/\s+/g, ' ');
  check('Overview: the browsers by version, small groups without their number', /Chrome, Edge119 and later/.test(versions) && /Safari on iPhone/.test(versions)
    && /Not known/.test(versions) && !/ [12] (·|[A-Z])/.test(versions), versions.slice(0, 500));
  await shot(a, 'overview-browsers');
  // Overview: how the newest version does beside the ones before (stats.mjs byVersion), on a computer and a phone.
  {
    const live = Date.parse('2027-01-04T10:00:00Z');
    await a.route('**/api/admin/stats', async (r) => { const res = await r.fetch(), j = await res.json(); await r.fulfill({ response: res, json: { ...j, byVersion: { before: { days: 7, visits: 1400, reports: 210 }, versions: [
      { release: 'ba9876543210', game: '0.8.1', live, visits: 40, games: 34, reports: 9, stops: 3, people: 31 }, { release: '0123456789ab', game: '0.8.1', live: live - 86400e3, visits: 180, games: 170, reports: 25, stops: 11, people: 120 }] } } }); });
    for (const [size, width] of [['a computer', 1280], ['a phone', 390]]) {
      await a.setViewportSize({ width, height: 900 });
      await a.reload();
      await a.waitForSelector('#by-version', { timeout: 10000 }).catch(() => {});
      const got = await a.evaluate(() => { const p = document.getElementById('by-version'), cells = (q) => [...(p?.querySelectorAll(`${q} td`) ?? [])].slice(1).map((x) => x.textContent.trim()).join('|');
        return { newest: cells('[data-newest]'), before: cells('[data-before]'), note: p?.querySelector('p')?.textContent ?? '', wide: document.documentElement.scrollWidth > innerWidth }; });
      check(`Overview on ${size}: the newest version, per 100 visits, beside the week before; few visits are said to be few`,
        got.newest === '40|85%|9|22.5|3|7.5|31' && got.before === '1,400|–|210|15|–|–|–' && /Only 40 visits so far/.test(got.note) && !got.wide, JSON.stringify(got));
      await shot(a, `overview-versions-${width}`);
    }
    await a.unroute('**/api/admin/stats');
    await a.setViewportSize({ width: 1280, height: 900 });
    await a.reload();
    await a.waitForSelector('#view-overview .cards');
  }
  // Error reports: the developer's answer to a report (web/README.md, "Answers to reports"). A report with no id can't
  // be answered.
  {
    const ANON = '11111111-2222-4333-8444-0000000000aa';
    const send = (body) => fetch(`${BASE}/api/report/send`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1' }, body: JSON.stringify(body) });
    const sent = await send({ anon: ANON, note: 'The game stopped at the start', log: ['x'] });
    check('Errors: a report sent', sent.ok, `${sent.status} ${await sent.text()}`);
    await send({ note: 'No id here', log: ['y'] });
    await a.goto(`${BASE}/admin#errors`);
    await a.reload();                                     // the same page: its data again, with the two reports
    await a.waitForSelector('#reports tr.rep');
    const row = (text) => a.locator('#reports tr.rep', { hasText: text });
    check('Errors: a report with no player id can\'t be answered', await row('No id here').locator('[data-answer]').isDisabled());
    await row('The game stopped at the start').locator('[data-answer]').click();
    const box = a.locator('#reports tr.answer-box');
    const boxText = (await box.textContent()).replace(/\s+/g, ' ');
    check('Errors: the answer box says no personal data, and who sees it', /No personal data/.test(boxText) && /in Help on their next visit/.test(boxText), boxText);
    await box.locator('textarea').fill('Fixed: <b>start</b> a new game.');
    await a.click('#refresh');                            // the page's own refresh (each minute) draws the list again
    await a.waitForTimeout(800);
    check('Errors: a refresh of the list keeps what the admin is typing', await a.locator('#reports tr.answer-box textarea').inputValue() === 'Fixed: <b>start</b> a new game.',
      await a.locator('#reports tr.answer-box textarea').inputValue().catch((e) => e.message));
    await box.locator('[data-answer-save]').click();
    await a.waitForSelector('#reports [data-answered]');
    const answered = (await row('The game stopped at the start').locator('[data-answered]').textContent()).replace(/\s+/g, ' ');
    check('Errors: the answer under the report, not seen yet, as text', /not seen yet/.test(answered) && answered.includes('Fixed: <b>start</b> a new game.'), answered);
    const mine = await (await fetch(`${BASE}/api/report/answers?anon=${ANON}`, { headers: { 'x-cm': '1' } })).json();
    check('Errors: the answer reaches that browser', mine.answers?.[0]?.text === 'Fixed: <b>start</b> a new game.', JSON.stringify(mine));
    await shot(a, 'errors-answer');
    await a.reload();
    await a.waitForSelector('#reports [data-answered]');
    await row('The game stopped at the start').locator('[data-answer]').click();
    await a.locator('#reports tr.answer-box [data-answer-remove]').click();
    await a.waitForFunction(() => !document.querySelector('#reports [data-answered]'));
    const gone = await (await fetch(`${BASE}/api/report/answers?anon=${ANON}`, { headers: { 'x-cm': '1' } })).json();
    check('Errors: Remove the answer: gone for the player too', gone.answers?.length === 0, JSON.stringify(gone));
  }
  await ctx.close();

  // ---- People, a person's All reports (stats.mjs personReports): a signed-in admin finds a report that has left the list, opens
  // it, answers it and sets its state. ----
  {
    const cookie = await account('7100020', 'boss@example.com');
    const b = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    await b.addCookies([{ name: 'cm_session', value: cookie.split('=').slice(1).join('='), url: BASE }]);
    const p = await b.newPage();
    p.on('pageerror', (e) => check('All reports: no error in the page', false, e.message));
    const at = (days) => new Date(Date.now() - days * 86400e3), file = async (days, id, more) => {
      const d = at(days), key = `reports/${d.toISOString().slice(0, 10)}/${d.getTime()}-old${Math.floor(days * 10)}.json`;
      await site.s3.put(key, Buffer.from(JSON.stringify({ at: d.toISOString(), id, message: 'The game stopped', engine: 'jspi 1', browser: 'Chrome 143, Windows', log: ['the old log'], ...more }, null, 1)));
      return key;
    };
    const old = await file(70, 'g:7100002', { sent: true, message: 'No error box: sent from Help', note: 'It stops after six seasons, my third report' });
    await file(71, 'g:7100002'); await file(70.5, 'g:7100001', { note: 'of someone else', sent: true });
    const asked = [];
    p.on('request', (r) => { if (/person-reports/.test(r.url())) asked.push(r.url()); });
    // No row in 30 s, twice in CI (23 December 2026): the test site had lost its admins in a merge (review C340), and the log did not
    // say so. So: what the server answered, and what the page shows.
    const answered = [];
    p.on('response', (r) => { if (/\/(admin|api\/admin\/)/.test(new URL(r.url()).pathname)) answered.push(`${r.status()} ${new URL(r.url()).pathname}`); });
    p.on('requestfailed', (r) => answered.push(`${r.failure()?.errorText} ${new URL(r.url()).pathname}`));
    await p.goto(`${BASE}/admin#people`);
    await p.waitForSelector('#people tr.person').catch(async (e) => {
      console.log(`FAIL All reports: no row of People. Answers: ${answered.join(', ') || 'none'}. The page: ${(await p.evaluate(() => `${document.visibilityState}, ${location.hash}, ${document.body.innerText}`)).replace(/\s+/g, ' ').slice(0, 500)}`);
      throw e;
    });
    await p.locator('#people tr.person', { hasText: 'free@example.com' }).click();
    await p.locator('#people [data-all-reports="g:7100002"]').click();
    await p.waitForFunction(() => /All 90 days looked at/.test(document.getElementById('person-status').textContent), null, { timeout: 30000 });
    const status = await p.textContent('#person-status'), rows = p.locator('#person-rows tr.rep');
    check('All reports: the old reports of this person, the newest first, and how far it looked', /back to \d{4}-\d\d-\d\d\. 2 reports found, 1 sent by the player, in \d+ files\.$/.test(status)
      && await rows.count() === 2 && /Sent by the player.*my third report/s.test(await rows.first().textContent()), status);
    check('All reports: no one else\'s', !/someone else/.test(await p.textContent('#person-rows')));
    check('All reports: the id is in no address', asked.length > 0 && asked.every((u) => !/7100002/.test(u)));
    await shot(p, 'all-reports');
    const fits = () => p.evaluate(() => { const d = document.getElementById('person-reports'), l = d.querySelector('.person-list'), t = l.querySelector('table'); return d.scrollWidth <= d.clientWidth + 1 && t.getBoundingClientRect().right <= l.getBoundingClientRect().right - 10; });
    check('All reports: nothing past the window\'s side', await fits());
    await p.setViewportSize({ width: 390, height: 800 });
    check('All reports on a phone: nothing past the window\'s side', await fits());
    await shot(p, 'all-reports-phone');
    await p.setViewportSize({ width: 1200, height: 800 });
    await p.click('#person-sent');
    check('All reports: only those the player sent', await rows.count() === 1);
    await rows.first().locator('button[data-report]').click();
    await p.waitForFunction(() => /the old log/.test(document.getElementById('report').textContent));
    check('All reports: Open shows the whole report', /The player wrote:\s*It stops after six seasons/.test(await p.textContent('#report')));
    await b.grantPermissions(['clipboard-read', 'clipboard-write']);
    await p.click('#report-copy-key');
    check('the report\'s window shows its key, and copies it', await p.textContent('#report-key') === old && await p.evaluate(() => navigator.clipboard.readText()) === old, await p.textContent('#report-key'));
    await shot(p, 'report-key');
    await p.click('#report-x');
    await rows.first().locator('[data-answer]').click();
    await p.fill('#person-rows [data-answer-text]', 'Please try the next version.');
    await p.click('#person-rows [data-answer-save]');
    await p.waitForSelector('#person-rows [data-answered]');
    const got = await (await fetch(`${BASE}/api/report/answers`, { headers: { 'x-cm': '1', cookie: freeCookie } })).json();
    check('All reports: the answer reaches the player, though the report has left the list', got.answers?.some((x) => x.key === old && x.text === 'Please try the next version.'), JSON.stringify(got));
    await rows.first().locator('[data-state]').selectOption('fixed');
    await p.waitForFunction(() => !document.querySelector('#person-rows [data-state]').disabled);
    // Stop, then Go on before the step on its way is back: one search goes on, not two (review C294; with two server machines
    // both would be answered). The server stands in: six steps of ten files, one report each, half a second a step.
    await p.click('#person-x');
    {
      const steps = [];
      await p.route('**/api/admin/person-reports', async (r) => {
        const { before } = r.request().postDataJSON(), i = before ? Number(/-(\d)\.json$/.exec(before)[1]) : 0;
        steps.push(i);
        await new Promise((ok) => setTimeout(ok, 500));
        const key = `reports/2026-12-0${8 - i}/1-${i}.json`;
        await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ reports: [{ key, at: `2026-12-0${8 - i}T00:00:00Z`, id: 'g:7100002', message: `step ${i}`, browser: '', engine: '' }],
          looked: 10, read: 10, failed: 0, from: '2026-09-24', before: i === 5 ? null : `reports/2026-12-0${8 - i}/1-${i + 1}.json` }) }).catch(() => {});
      });
      await p.locator('#people [data-all-reports="g:7100002"]').click();
      await p.waitForFunction(() => person?.looked === 10);
      await p.waitForTimeout(350);                                  // the second step is on its way
      await p.click('#person-stop');
      check('All reports: Stop is at once, and says so', /^Stopped\./.test(await p.textContent('#person-status')) && await p.isVisible('#person-on'), await p.textContent('#person-status'));
      await p.click('#person-on');
      await p.waitForFunction(() => /All 90 days looked at/.test(document.getElementById('person-status').textContent), null, { timeout: 30000 });
      await p.waitForTimeout(700);
      const end = await p.textContent('#person-status');
      check('All reports: Stop and Go on at once: each step counted once', /6 reports found, 0 sent by the player, in 60 files/.test(end) && await rows.count() === 6 && steps.length === 7, `${end} ${steps}`);
      await p.unroute('**/api/admin/person-reports');
    }
    await p.click('#person-x');
    await p.locator('#people [data-all-reports="g:7100002"]').click();
    await p.waitForFunction(() => /All 90 days looked at/.test(document.getElementById('person-status').textContent), null, { timeout: 30000 });
    check('All reports: the state and the answer are there at the next look', await rows.first().locator('[data-state]').inputValue() === 'fixed' && await rows.first().locator('[data-answered]').count() === 1);
    // The count on a person's card has reports that left the list (the owner, 23 December 2026: "11", and an empty Errors list).
    await p.click('#person-x');
    await p.route('**/api/admin/stats', async (r) => {
      const res = await r.fetch(), body = await res.json();
      body.people.find((x) => x.id === 'g:7100002').reports = 11;
      body.reports = body.reports.filter((x) => x.id !== 'g:7100002');
      await r.fulfill({ status: 200, contentType: 'application/json', headers: { etag: '"eleven"' }, body: JSON.stringify(body) });
    });
    await p.reload();
    await p.waitForSelector('#people tr.person');
    await p.locator('#people tr.person', { hasText: 'free@example.com' }).click();
    const counted = p.locator('#people tr.detail [data-all-reports="g:7100002"]');
    check('People: the count of a person\'s reports is on All reports', (await counted.textContent()).trim() === 'All reports (11)' && await counted.count() === 1, await counted.textContent());
    await counted.click();
    await p.waitForFunction(() => /All 90 days looked at/.test(document.getElementById('person-status').textContent), null, { timeout: 30000 });
    check('and opens them', await p.isVisible('#person-reports') && await rows.count() === 2);
    await p.click('#person-x');
    await p.locator('#people [data-their-errors="g:7100002"]').click();
    await p.waitForSelector('#err-older', { state: 'visible' });
    const older = (await p.textContent('#err-older')).replace(/\s+/g, ' ').trim();
    check('Errors from a person with fewer than the count: older ones are in All reports', /^This list has 0 of the 11 reports counted for free@example\.com: it keeps the newest only\. Older ones are in All reports\.?/.test(older) && await p.isVisible('#err-older'), older);
    await shot(p, 'errors-older');
    await p.click('#err-older button');
    await p.waitForFunction(() => /All 90 days looked at/.test(document.getElementById('person-status').textContent), null, { timeout: 30000 });
    check('with the button there', await rows.count() === 2 && /All reports of free@example\.com/.test(await p.textContent('#person-title')));
    await p.click('#person-x');
    await p.click('#err-active [data-clear="who"]');
    check('and the word goes with the filter', await p.waitForSelector('#err-older', { state: 'hidden' }).then(() => true));
    await b.close();
  }

  // ---- The admin page: its tabs, its refresh, and a slow server (docs/research/admin-memory.md) ----
  {
    const c = await browser.newContext({ viewport: { width: 900, height: 300 }, extraHTTPHeaders: auth });
    // The statistics as a step wants them: held back (hold, a promise), changed (change), or as the server gives them.
    const n = { asked: 0, open: 0, most: 0, same: 0 };
    let mode = { hold: null, change: null };
    await c.route('**/api/admin/stats', async (route) => {
      const { hold, change, late } = mode;
      n.asked++; n.open++; n.most = Math.max(n.most, n.open);
      try {
        if (late) {                                        // the server's answer as it was when asked, handed over late
          const r = await route.fetch(), body = await r.text();
          await late;
          await route.fulfill({ status: 200, contentType: 'application/json', body });
          return;
        }
        if (hold) await hold;
        if (!change) {
          const r = await route.fetch();
          if (r.status() === 304) n.same++;
          await route.fulfill({ response: r });
        } else {
          const { 'if-none-match': tag, ...headers } = route.request().headers();
          const d = change(await (await route.fetch({ headers })).json());
          await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(d) });
        }
      } catch { /* the page dropped the request */ } finally { n.open--; }
    });
    const p = await c.newPage();
    p.on('pageerror', (e) => check('no page error on the admin page (tabs and refresh)', false, e.message));
    const seen = [];
    p.on('request', (r) => { const m = /\/api\/admin\/(\w+)$/.exec(r.url()); if (m) seen.push(`ask ${m[1]}`); });
    p.on('response', (r) => { const m = /\/api\/admin\/(\w+)$/.exec(r.url()); if (m) seen.push(`got ${m[1]}`); });
    await p.goto(`${BASE}/admin#library`);
    await p.waitForSelector('#library table tbody tr');
    await p.waitForFunction(() => document.getElementById('n-members').textContent !== '');
    const at = (x) => seen.indexOf(x);
    check('the tab that shows first: its part and the statistics are asked for before the other parts', at('ask library') < at('ask members') && at('got library') < at('ask members')
      && at('got stats') < at('ask members') && at('got stats') < at('ask draw') && at('ask backgrounds') > at('got library'), seen.join(', '));
    check('the other tabs\' counts still come', /^\d+$/.test(await p.textContent('#n-members')) && /^\d+$/.test(await p.textContent('#n-people')) && /^\d+$/.test(await p.textContent('#n-library')), `${await p.textContent('#n-members')} / ${await p.textContent('#n-people')}`);
    // The tabs. A click on the tab that shows does not jump down the page (#people is the table's body).
    const y = () => p.evaluate(() => Math.round(window.scrollY));
    await p.click('nav.tabs a[data-tab="people"]');
    await p.waitForSelector('#people tr.person');
    const tall = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    await p.click('nav.tabs a[data-tab="people"]');
    await p.waitForTimeout(150);
    check('a click on the tab that shows stays at the top', tall > 150 && await y() === 0, `scrolled to ${await y()}, room ${tall}`);
    await p.evaluate(() => window.scrollTo(0, 120));
    await p.click('nav.tabs a[data-tab="errors"]');
    await p.waitForSelector('#reports tr');
    await p.waitForTimeout(150);
    const errorsRoom = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    check('another tab opens at its top, not where the last one was scrolled to', errorsRoom > 120 && await y() === 0, `scrolled to ${await y()}, room ${errorsRoom}`);
    await p.goBack();
    await p.waitForFunction(() => document.body.dataset.tab === 'people');
    await p.waitForTimeout(150);
    check('Back: the tab before, where it was left', await y() === 120, `scrolled to ${await y()}`);
    await p.goForward();
    await p.waitForFunction(() => document.body.dataset.tab === 'errors');
    await p.waitForTimeout(150);
    check('Forward: the tab after, where it was left', await y() === 0, `scrolled to ${await y()}`);
    await p.reload();
    await p.waitForSelector('#reports tr.rep');
    check('a reload stays on its tab', await p.evaluate(() => document.body.dataset.tab) === 'errors' && await p.locator('nav.tabs a[aria-current="page"]').getAttribute('data-tab') === 'errors');
    await p.goto(`${BASE}/admin#no-such-tab`);
    await p.waitForTimeout(150);
    check('an address of no tab: Overview, and the address says so', await p.evaluate(() => `${document.body.dataset.tab} ${location.hash}`) === 'overview #overview');
    await p.goBack();
    await p.waitForFunction(() => document.body.dataset.tab === 'errors');

    // An older answer that comes after a newer one is dropped (Refresh twice, the first answer late).
    const people = (count) => (d) => { d.totals.people = count; return d; };
    let release;
    mode = { hold: new Promise((r) => { release = r; }), change: people(111) };
    await p.click('#refresh');
    await p.waitForTimeout(150);
    mode = { hold: null, change: people(222) };
    await p.click('#refresh');
    await p.waitForFunction(() => document.getElementById('n-people').textContent === '222');
    release();
    await p.waitForTimeout(400);
    check('a late answer to an older request does not replace the newer one', await p.textContent('#n-people') === '222', await p.textContent('#n-people'));

    // Only the tab that shows is drawn; a row that says the same keeps its element.
    await p.click('nav.tabs a[data-tab="people"]');
    await p.waitForSelector('#people tr.person');
    await p.click('nav.tabs a[data-tab="errors"]');
    const mark = () => p.evaluate(() => { for (const tr of document.querySelectorAll('#people tr.person')) tr.kept = true; });
    const rows = () => p.evaluate(() => [...document.querySelectorAll('#people tr.person')].map((tr) => `${tr.querySelector('.who .main').textContent} ${tr.kept ? 'kept' : 'new'} ${tr.querySelector('[data-label="Played"]').textContent}`));
    await mark();
    const before = await rows();
    mode = { hold: null, change: (d) => { d.totals.people = 333; d.people.find((x) => x.email === 'free@example.com').seconds += 7200; return d; } };
    await p.click('#refresh');
    await p.waitForFunction(() => document.getElementById('n-people').textContent === '333');
    check('news while another tab shows: the tab\'s count changes, People is not drawn', JSON.stringify(await rows()) === JSON.stringify(before), JSON.stringify(await rows()));
    await p.click('nav.tabs a[data-tab="people"]');
    await p.waitForFunction(() => /2\.0 h/.test(document.querySelector('#people').textContent));
    const after = await rows();
    check('People, when its tab opens: the row that changed is new, the others are the elements they were',
      after.filter((r) => /new/.test(r)).length === 1 && /free@example\.com new 2\.0 h/.test(after.find((r) => /new/.test(r))) && after.length === before.length, JSON.stringify(after));
    // A row whose place changes (the person seen last goes to the top): it moves, the others stay the elements they were.
    await mark();
    const lastOne = (await rows()).at(-1).split(' ')[0], firstOne = (await rows())[0].split(' ')[0];   // the first one's hours change too, in its place
    mode = { hold: null, change: (d) => { d.totals.people = 334; const x = d.people.find((q) => q.email === lastOne); x.last = Date.now() + 5000; x.seconds += 7200;
      d.people.find((q) => q.email === 'free@example.com').seconds += 7200;      // as it was in the step before
      d.people.find((q) => q.email === firstOne).seconds += 36000; return d; } };
    await p.evaluate(() => { window.put = 0; new MutationObserver((l) => { for (const m of l) window.put += m.addedNodes.length; }).observe(document.getElementById('people'), { childList: true }); });
    await p.click('#refresh');
    await p.waitForFunction(() => document.getElementById('n-people').textContent === '334');
    const moved = await rows();
    check('People: only the row that moved and the row that changed are put into the table', await p.evaluate(() => window.put) === 2, `${await p.evaluate(() => window.put)} rows put in`);
    check('People: a person seen just now moves to the top; the rows in between keep their elements, in their order',
      moved.length === after.length && moved[0].startsWith(`${lastOne} new`) && moved[1].startsWith(`${firstOne} new`) && moved.slice(2).every((r) => /kept/.test(r))
      && JSON.stringify(moved.slice(1).map((r) => r.split(' ')[0])) === JSON.stringify(after.slice(0, -1).map((r) => r.split(' ')[0])), JSON.stringify(moved));
    // Nothing changed: the server says so (304), and nothing is drawn again.
    mode = { hold: null, change: null };
    await p.click('#refresh');
    await p.waitForFunction(() => !/^33[34]$/.test(document.getElementById('n-people').textContent));
    await mark();
    const sameBefore = n.same;
    await p.click('#refresh');
    await p.waitForTimeout(500);
    check('a refresh with no news: the server answers 304 and every row stays', n.same === sameBefore + 1 && (await rows()).every((r) => /kept/.test(r)), `304s ${n.same - sameBefore}, ${JSON.stringify(await rows())}`);

    // Members: an account id typed into a row's Link box stays through a refresh with news.
    await p.click('nav.tabs a[data-tab="members"]');
    await p.locator('#view-members [data-link-id]').first().fill('g:7100002');
    mode = { hold: null, change: (d) => { d.totals.people = 444; d.people[0].seconds += 60; return d; } };
    await p.click('#refresh');
    await p.waitForFunction(() => document.getElementById('n-people').textContent === '444');
    await p.waitForTimeout(300);
    check('Members: what the admin typed in a Link box stays through a refresh', await p.locator('#view-members [data-link-id]').first().inputValue() === 'g:7100002',
      await p.locator('#view-members [data-link-id]').first().inputValue().catch((e) => e.message));
    mode = { hold: null, change: null };

    // A report opened, closed, and another opened while the first is still coming: the box shows the second.
    let first = true, letFirst;
    const firstHeld = new Promise((r) => { letFirst = r; });
    await c.route('**/api/admin/report?key=*', async (route) => {
      const mine = first; first = false;
      if (mine) await firstHeld;
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ at: new Date().toISOString(), id: 'a:unknown', browser: 'b', engine: 'e',
        message: mine ? 'first' : 'second', log: [mine ? 'the log of the first report' : 'the log of the second report'] }) }).catch(() => {});
    });
    await p.click('nav.tabs a[data-tab="errors"]');
    await p.locator('#reports tr.rep').nth(0).locator('button[data-report]').click();
    await p.waitForSelector('#report-dialog[open]');
    await p.click('#report-x');
    await p.locator('#reports tr.rep').nth(1).locator('button[data-report]').click();
    await p.waitForFunction(() => /the log of the second report/.test(document.getElementById('report').textContent));
    letFirst();
    await p.waitForTimeout(400);
    check('the report box shows the report that is open, not an earlier one whose file came later', /the log of the second report/.test(await p.textContent('#report')), (await p.textContent('#report')).slice(0, 200));
    await p.click('#report-x');

    // A report's state set while an answer of the statistics is on its way (asked before the change, so it still
    // says Open): the report stays as the admin set it. (The owner, 12 December 2026: set to Ask Claude, "still
    // visible like it's not". In production that answer took most of a minute, so nearly every change met one.)
    {
      const openRow = (text) => p.locator('#reports tr.rep', { hasText: text });
      const chipN = async (k) => (await p.locator(`#err-states [data-es="${k}"] .n`).textContent()).trim();
      let hand;
      mode = { late: new Promise((r) => { hand = r; }) };
      await p.click('#refresh');
      await p.waitForTimeout(300);
      await openRow('No id here').locator('select[data-state]').selectOption('claude');
      await p.waitForFunction(() => ![...document.querySelectorAll('#reports tr.rep')].some((tr) => /No id here/.test(tr.textContent)));
      mode = { hold: null, change: null };
      hand();
      await p.waitForTimeout(500);
      check('a state set while an older answer is on its way stays set: the report leaves Open and counts under Ask Claude',
        await openRow('No id here').count() === 0 && await chipN('claude') === '1', `in Open: ${await openRow('No id here').count()}, Ask Claude ${await chipN('claude')}`);
      await p.click('#err-states [data-es="claude"]');
      check('and it shows under Ask Claude, with that state chosen', await openRow('No id here').locator('select[data-state]').inputValue().catch(() => 'not there') === 'claude');
      // Several reports at once: tick them (or all that show), choose a state, Set state.
      await p.click('#err-states [data-es="all"]');
      const tick = (text) => openRow(text).locator('input[data-pick]');
      check('no selection: no bar', await p.locator('#err-picked').isHidden() && await p.locator('#reports input[data-pick]').count() === 2);
      await tick('No id here').check();
      check('one report ticked: the bar counts it', (await p.textContent('#pick-count')).trim() === '1 selected' && await p.locator('#err-picked').isVisible(), await p.textContent('#pick-count'));
      mode = { hold: null, change: (d) => { d.totals.people = 666; d.reports[0].browser = 'Another browser'; return d; } };
      await p.click('#refresh');
      await p.waitForFunction(() => document.getElementById('n-people').textContent === '666');
      await p.waitForTimeout(200);
      mode = { hold: null, change: null };
      check('the selection stays through a refresh with news', await tick('No id here').isChecked() && !(await tick('The game stopped at the start').isChecked())
        && (await p.textContent('#pick-count')).trim() === '1 selected', await p.textContent('#pick-count'));
      check('Select all: half ticked shows as such', await p.evaluate(() => document.getElementById('pick-all').indeterminate));
      await p.click('#pick-shown');
      check('Select all shown (the bar\'s button, for a phone, which has no table head)', await tick('The game stopped at the start').isChecked() && await p.isChecked('#pick-all'));
      await p.uncheck('#pick-all');
      await tick('No id here').check();
      await p.check('#pick-all');
      check('Select all the reports shown', await tick('The game stopped at the start').isChecked() && (await p.textContent('#pick-count')).trim() === '2 selected', await p.textContent('#pick-count'));
      // The server refuses once: said, and the reports stay ticked.
      let refuse = true;
      await c.route('**/api/admin/errors', async (route) => {
        if (route.request().method() === 'PUT' && refuse) { refuse = false; await route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"the states could not be read; try again"}' }); } else await route.continue();
      });
      await p.selectOption('#pick-state', 'fixed');
      await p.click('#pick-set');
      await p.waitForSelector('#pick-msg:not([hidden])');
      check('not saved: the page says how many and why, and the reports stay ticked', /^0 reports set to Fixed\. 2 not saved: the states could not be read/.test(await p.textContent('#pick-msg'))
        && (await p.textContent('#pick-count')).trim() === '2 selected', await p.textContent('#pick-msg'));
      await p.click('#pick-set');
      await p.waitForFunction(() => /^2 reports set to Fixed\.$/.test(document.getElementById('pick-msg').textContent));
      const fixed = await (await fetch(`${BASE}/api/admin/errors`, { headers: auth })).json();
      check('Set state: every ticked report has it, on the server and in the list; the selection is done',
        fixed.reports.length === 2 && fixed.reports.every((r) => r.state === 'fixed') && await p.locator('#err-picked').isHidden()
        && (await p.locator('#reports select[data-state]').evaluateAll((l) => l.map((x) => x.value))).join() === 'fixed,fixed' && await chipN('fixed') === '2',
        `${JSON.stringify(fixed.reports.map((r) => r.state))}, Fixed chip ${await chipN('fixed')}`);
      await p.check('#pick-all');
      await p.click('#pick-clear');
      check('Clear selection', await p.locator('#err-picked').isHidden() && await p.locator('#reports input[data-pick]:checked').count() === 0);
      await p.check('#pick-all');
      await p.selectOption('#pick-state', 'open');
      await p.click('#pick-set');
      await p.waitForFunction(() => /^2 reports set to Open\.$/.test(document.getElementById('pick-msg').textContent));
      await p.click('#err-states [data-es="open"]');
      check('back to Open, both', await p.locator('#reports tr.rep').count() === 2);
    }
    await p.close();

    // A server that takes longer than a minute to answer: the page has one request for the statistics at a time (a
    // request is given up after 45 s, the next minute asks again); before, each minute's request went on top of the
    // last, each a full read of the store.
    const q = await c.newPage();
    await q.clock.install();
    await q.goto(`${BASE}/admin#overview`);
    await q.waitForSelector('#view-overview .chart');
    const live = { open: 0, most: 0, asked: 0 };
    const isStats = (r) => r.url().includes('/api/admin/stats');
    q.on('request', (r) => { if (isStats(r)) { live.asked++; live.open++; live.most = Math.max(live.most, live.open); } });
    q.on('requestfinished', (r) => { if (isStats(r)) live.open--; });
    q.on('requestfailed', (r) => { if (isStats(r)) live.open--; });
    let done;
    mode = { hold: new Promise((r) => { done = r; }), change: null };
    for (let i = 0; i < 3; i++) { await q.clock.runFor(60e3); await q.waitForTimeout(150); }
    check('a slow server: one request for the statistics at a time', live.most === 1 && live.asked === 3, `${live.asked} asked, ${live.most} at once`);
    check('a slow server: the page says the figures are from before', /Not refreshed/.test(await q.textContent('#oops')), await q.textContent('#oops'));
    done();
    mode = { hold: null, change: null };
    await q.clock.runFor(60e3);
    await q.waitForTimeout(400);
    check('and once it answers again, the page is refreshed', live.asked === 4 && await q.textContent('#oops') === '', `${live.asked} asked; ${await q.textContent('#oops')}`);

    // An answer that stalls in its body (the headers came, the rest never does): the request is given up after a
    // while, and the next minute's refresh asks again and draws what it gets.
    const z = await c.newPage();
    await z.clock.install();
    await z.addInitScript(() => {
      const real = window.fetch;
      window.stall = false; window.stalled = 0;
      window.fetch = (url, opts = {}) => {
        if (!window.stall || !String(url).includes('/api/admin/stats')) return real(url, opts);
        window.stalled++;
        const body = new ReadableStream({ start(ctl) { ctl.enqueue(new TextEncoder().encode('{"at":')); opts.signal?.addEventListener('abort', () => ctl.error(new DOMException('aborted', 'AbortError'))); } });
        return Promise.resolve(new Response(body, { status: 200, headers: { 'content-type': 'application/json' } }));
      };
    });
    await z.goto(`${BASE}/admin#overview`);
    await z.waitForSelector('#view-overview .chart');
    await z.evaluate(() => { window.stall = true; });
    await z.clock.runFor(60e3);
    await z.waitForTimeout(150);
    check('a stalled answer: the minute\'s refresh got it', await z.evaluate(() => window.stalled) === 1, String(await z.evaluate(() => window.stalled)));
    mode = { hold: null, change: (d) => { d.totals.people = 555; return d; } };
    await z.evaluate(() => { window.stall = false; });
    await z.clock.runFor(60e3);
    await z.waitForTimeout(400);
    const said = await z.textContent('#oops');
    await z.clock.runFor(60e3);
    await z.waitForTimeout(400);
    check('a stalled answer is given up, and the next refresh asks again and draws', await z.textContent('#n-people') === '555', `people ${await z.textContent('#n-people')}; said: ${said}`);
    mode = { hold: null, change: null };
    await c.close();
  }

  // Errors: Chrome's crash report of a tab (POST /api/crash, stats.mjs crash) joined to the sudden-stop report of the
  // same visit, and the counts by reason.
  {
    const c = await browser.newContext({ extraHTTPHeaders: auth });
    const a = await c.newPage();
    const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
    const crash = await fetch(`${BASE}/api/crash`, { method: 'POST', headers: { 'content-type': 'application/reports+json' },
      body: JSON.stringify([{ age: 60000, type: 'crash', url: `${BASE}/`, user_agent: UA, body: { reason: 'oom', is_top_level: true, visibility_state: 'visible', crash_report_api: { doing: 'load', load: 'again' } } }]) });
    check('Errors: Chrome\'s crash report taken', crash.status === 204, String(crash.status));
    await fetch(`${BASE}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'user-agent': UA },
      body: JSON.stringify({ anon: '11111111-2222-4333-8444-0000000000ab', message: 'sudden stop: the last visit stopped while in the game (crash check)', where: 'sudden stop',
        log: ['page: the last visit was last alive 1 min ago, 9 min after it began loading; its last log lines:'] }) });
    await a.goto(`${BASE}/admin#errors`);
    await a.reload();
    await a.waitForSelector('#reports [data-chrome-said]');
    const said = (await a.locator('#reports tr.rep', { hasText: 'crash check' }).locator('[data-chrome-said]').textContent()).trim();
    check('Errors: the sudden stop names a Chrome crash near that time (a match, review C184)', said === 'A Chrome crash on the same browser near that time: out of memory, the tab was on screen. The page: opening a saved game, the page had been loaded again in the same tab', said);
    const counts = (await a.textContent('#crash-counts')).replace(/\s+/g, ' ');
    check('Errors: the counts of Chrome\'s reports by reason', await a.isVisible('#crash-panel') && /Crash, out of memory ×1 \(opening a saved game, the page had been loaded again in the same tab\)/.test(counts), counts);
    await shot(a, 'errors-crash');
    // The three groups (stopgroups.mjs): the stop with a crash near it is under Crashes, worded as a match; a row shows its reports, and
    // the list's own filters are as before.
    const row = a.locator('#stops [data-stop="chrome"]'), listed = () => a.locator('#reports tr.rep').count(), before = await listed();
    const words = (await row.textContent()).replace(/\s+/g, ' ');
    check('Errors, the groups: a match is told as one, under Crashes, with its reason', await a.locator('[data-stops="crash"] [data-stop="chrome"]').count() === 1
      && /Very likely the same one/.test(words) && /1 player\. Reason: out of memory ×1\./.test(words), words);
    check('Errors, the groups: no visit has told how it ended: no number, and it says why', /Not counted/.test(await a.textContent('[data-stops="closed"]')) && /No visit has told how it ended yet/.test(await a.textContent('[data-stops="closed"]')) && await a.isHidden('#ends-panel'));
    // A visit tells how the last one ended: counted for the day, and Admin has the number (visitend.js).
    const ended = await fetch(`${BASE}/api/stats/end`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'user-agent': UA }, body: JSON.stringify({ how: 'closed', app: true, mb: 62, leagues: 5, season: 2003, set: '3.9.60', work: 80, cache: 12 }) });
    await a.click('#refresh');
    await a.waitForFunction(() => /1\s+visit/.test(document.querySelector('[data-stops="closed"]')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => {});
    check('Errors, the groups: a visit that closed normally is counted', ended.ok && /Closed normally\s*1 visit/.test(await a.textContent('[data-stops="closed"]')), `${ended.status} ${await a.textContent('[data-stops="closed"]')}`);
    await row.click();
    check('Errors, the groups: a row shows its reports, of every state', await listed() === 1 && /crash check/.test(await a.textContent('#reports')) && await a.getAttribute('[data-es="all"]', 'aria-pressed') === 'true'
      && /reported a crash at that time/.test(await a.textContent('#err-active')));
    await a.click('#err-active [data-clear="stop"]');
    await a.click('[data-es="open"]');
    check('Errors, the groups: cleared, the list is as before', await listed() === before && await a.isHidden('#err-active'), `${await listed()} ${before}`);
    // Made-up numbers, as a busy week has them: on a computer and on a phone, nothing wider than its card.
    {
      const m = await browser.newContext({ extraHTTPHeaders: auth, viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 }), p = await m.newPage();
      p.on('pageerror', (e) => check('no page error (the groups)', false, e.message));
      await m.route('**/api/admin/stats', async (r) => { const j = await r.fetch().then((x) => x.json()).catch(() => null); if (!j) return r.abort().catch(() => {});
        const ends = { closed: 1290, background: 61, screen: 58 };
        for (const [k, c, b, w] of [['app:tab', 1100, 50, 52], ['app:app', 190, 11, 6], ['system:Android', 300, 40, 41], ['system:Windows', 990, 21, 17], ['mb:0', 200, 10, 2], ['mb:50', 700, 30, 20], ['mb:200', 90, 9, 24], ['leagues:1', 500, 20, 9], ['leagues:16', 80, 9, 21],
          ['season:2001', 700, 30, 18], ['season:2014', 9, 1, 3], ['set:3.9.60', 800, 30, 20], ['set:own', 60, 5, 9], ['set:Season 2025/26, a long name of a set in the library', 210, 9, 12], ['work:50', 700, 20, 15], ['work:200', 40, 6, 19], ['cache:0', 900, 40, 25], ['cache:30', 90, 8, 18]]) Object.assign(ends, { [`${k}|closed`]: c, [`${k}|background`]: b, [`${k}|screen`]: w });
        j.days = j.days.map((d, i) => (i === j.days.length - 1 ? { ...d, ends } : d));
        j.reports = j.reports.map((x, i) => (i < 2 ? { ...x, stop: 'unread', unread: 'too slow', ...(i ? { chrome: 'oom' } : { chrome: undefined }) } : x));
        return r.fulfill({ json: { ...j, stops: { since: '2026-12-19T15:54:00.000Z', of: 200, visits: 1412, groups: { crash: { n: 24, people: 17 }, unclear: { n: 172, people: 35 } }, rows: [
          { key: 'error', group: 'crash', n: 11, people: 9 }, { key: 'memory', group: 'crash', n: 4, people: 3 }, { key: 'page', group: 'crash', n: 2, people: 2 }, { key: 'chrome', group: 'crash', n: 7, people: 7, reasons: { none: 4, oom: 3 } },
          { key: 'noword', group: 'unclear', n: 61, people: 9, many: { people: 2, n: 54 } }, { key: 'silent', group: 'unclear', n: 6, people: 4 }, { key: 'unread', group: 'unclear', n: 12, people: 1 }, { key: 'old', group: 'unclear', n: 91, people: 25, many: { people: 3, n: 48 } }, { key: 'away', group: 'unclear', n: 2, people: 2 }, { key: 'start', group: 'start', n: 14, people: 11 }] } } }); });
      await p.goto(`${BASE}/admin#errors`);
      await p.waitForSelector('#stops [data-stop="noword"]');
      const heavy = (await p.textContent('#stops [data-stop="noword"]')).replace(/\s+/g, ' ');
      check('Errors, the groups: many stops of a few players are told together', /9 players; 2 players had 54 stops\./.test(heavy), heavy);
      const unread = (await p.textContent('#stops [data-stop="unread"]')).replace(/\s+/g, ' ');
      check('Errors, the groups: the stops whose page could not read its last note are told apart', /^12The page had no last note of how it ended1 player\. .*do not read these as crashes/.test(unread.replace(/ (?=The page)/, '')), unread);
      const start = (await p.textContent('#stops-start')).replace(/\s+/g, ' ');
      check('Errors, the groups: a start that failed is in none, and is told', /Not in the groups: The game did not start, 14 × \(11 players\)/.test(start), start);
      await p.click('#ends-panel summary');
      const endRow = async (t) => (await p.locator(`#ends tr:has-text("${t}")`).first().textContent()).replace(/\s+/g, ' ');
      check('Errors, the groups: closed normally has its number', /1,290 visits.*61 more closed in the background, 58 stopped while on/.test((await p.textContent('[data-stops="closed"]')).replace(/\s+/g, ' ')), await p.textContent('[data-stops="closed"]'));
      const rows = [await endRow('200 or more'), await endRow('The installed app'), await endRow('2014/15'), await endRow('A set of the player')];
      check('Errors, the groups: how many of 100 visits stopped, by range; too few visits: no share', /12324.*19\.5/.test(rows[0].replace(/ /g, '')) && /2.9/.test(rows[1]) && /–/.test(rows[2]) && /12\.2/.test(rows[3]), rows.join(' / '));
      const fits = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#stops section, #stops button, #ends, #ends table')].every((x) => x.scrollWidth <= x.clientWidth + 1));
      const wide = await fits();
      await shot(p, 'errors-groups');
      await p.setViewportSize({ width: 390, height: 844 });
      check('Errors, the groups: they fit on a computer and on a phone', wide && await fits());
      await shot(p, 'errors-groups-phone');
      await p.click('#stops [data-stop="unread"]');
      const lines = await p.$$eval('#reports [data-unread]', (l) => l.map((x) => x.textContent)), listedNow = await p.locator('#reports tr.rep').count();
      check('Errors, the list: a stop says that the last note was not read, but not beside a crash of Chrome', listedNow === 2 && lines.length === 1 && /ended: too slow\. This may be a normal close/.test(lines[0]), `${listedNow} ${lines}`);
      await m.close();
    }
    // The causes: a crash in Chrome's words and in Firefox's, at one address, is one cause; its state, with the version of the
    // fix, goes to its reports; an old tab does not open it again, a page of the fixed version does.
    const CAUSE = '[data-cause]:has-text("0x51cb90")';
    const stopped = (said, engine, id) => fetch(`${BASE}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'user-agent': UA },
      body: JSON.stringify({ anon: `11111111-2222-4333-8444-0000000000${id}`, message: `The game stopped: RuntimeError: ${said}`, where: 'fail', engine, log: ['page: at f_0051cb90@https://site.example/x.wasm:wasm-function[1]:0x1'] }) });
    await stopped('memory access out of bounds', 'jspi maaaaaaa', 'b1');
    await stopped('index out of bounds', 'jspi maaaaaaa', 'b2');
    await a.reload();
    await a.waitForSelector(CAUSE);
    const causeText = async () => (await a.locator(CAUSE).textContent()).replace(/\s+/g, ' ');
    check('Errors: the causes: two wordings of one crash are one cause, with its count and people', /×2/.test(await causeText()) && /2 people/.test(await causeText()), await causeText());
    await a.locator('[data-cause]:has-text("Sudden stop") [data-group]').click();
    check('Errors: sudden stops have no known cause, so no state for all', /No cause is known/.test(await a.textContent('#groups')) && await a.locator('[data-cause-open]').count() === 0);
    await a.locator(`${CAUSE} [data-group]`).click();
    check('Errors: a click on a cause lists its reports only', await a.locator('#reports tr.rep').count() === 2);
    await a.locator('[data-cause-open]').click();
    await a.selectOption('[data-cause-fix]', 'live');
    await a.click('#refresh');
    await a.waitForTimeout(500);
    check('Errors: a refresh keeps what the admin chose for the cause', await a.inputValue('[data-cause-fix]') === 'live');
    await shot(a, 'errors-cause');
    await a.click('[data-cause-save]');
    await a.waitForFunction(() => !document.querySelector('[data-cause-save]'));
    await stopped('memory access out of bounds', 'jspi maaaaaaa', 'b1');
    await a.reload();
    await a.waitForSelector('#err-states [data-es="fixed"]');
    check('Errors: fixed: the cause left Open, an old tab\'s report too', await a.locator(CAUSE).count() === 0 && await a.locator('#reports tr.rep', { hasText: 'out of bounds' }).count() === 0);
    await a.click('#err-states [data-es="fixed"]');
    await a.locator(`${CAUSE} [data-group]`).click();
    check('Errors: under Fixed with its three reports and its history', await a.locator('#reports tr.rep').count() === 3 && /Fixed in demo/.test(await a.textContent('[data-cause-history]')), await a.textContent('[data-cause-history]').catch(() => 'none'));
    await stopped('memory access out of bounds', 'jspi mbbbbbbb', 'b2');
    await a.reload();
    await a.waitForSelector(CAUSE);
    check('Errors: a report from the version with the fix opens the cause again, marked', /Came back/.test(await causeText()) && await a.locator('#reports tr.rep', { hasText: 'Came back' }).count() === 1, await causeText());
    await a.locator(`${CAUSE} [data-group]`).click();
    check('Errors: and its history says so', /opened again by itself/.test(await a.textContent('[data-cause-history]')));
    // "Reported again" (fixed, no version said): the cause is under Open, and a click shows the report to look at (C256).
    const again = (id) => fetch(`${BASE}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', 'user-agent': UA },
      body: JSON.stringify({ anon: `11111111-2222-4333-8444-0000000000${id}`, message: 'The game stopped: RuntimeError: unreachable', where: 'fail', engine: 'jspi maaaaaaa', log: ['page: at f_00401000@https://site.example/x.wasm:wasm-function[1]:0x1'] }) });
    const AGAIN = '[data-cause]:has-text("0x401000")';
    await again('b1');
    await a.reload();
    await a.waitForSelector(AGAIN);
    await a.locator(`${AGAIN} [data-group]`).click();
    await a.locator('[data-cause-open]').click();
    await a.selectOption('[data-cause-fix]', '');
    await a.click('[data-cause-save]');
    await a.waitForFunction(() => !document.querySelector('[data-cause-save]'));
    await again('b2');
    await a.reload();
    await a.waitForSelector(AGAIN);
    await a.locator(`${AGAIN} [data-group]`).click();
    check('Errors: "Reported again" under Open: a click shows that report', await a.locator('#reports tr.rep').count() === 1 && /Reported again/.test(await a.textContent('#reports')), await a.textContent('#errors-status'));
    await a.click('[data-clear="cause"]');
    // The messages that come most, folded under the causes; a click filters by the exact text.
    check('Errors: the messages that come most are there, folded', await a.locator('#messages-panel').isVisible() && !await a.locator('#messages [data-message]').first().isVisible());
    await a.click('#messages-panel summary');
    const most = a.locator('#messages [data-message]', { hasText: 'sudden stop' }).first();
    const text = await most.locator('.text div').first().textContent();
    await most.click();
    const messages = await a.locator('#reports tr.rep a[data-report]').allTextContents();
    check('Errors: a click on a message lists the reports with that text', messages.length > 0 && messages.every((m) => m === text), messages.join(' | '));
    await shot(a, 'errors-messages');
    await a.click('[data-clear="msg"]');
    await a.selectOption('#err-ckind', 'stop');
    check('Errors: the kind of cause filters the list and the causes', await a.locator('[data-cause]').count() === 1 && /Sudden stop/.test(await a.textContent('#groups')));
    await a.selectOption('#err-ckind', '');
    await shot(a, 'errors-back');
    await a.goto(`${BASE}/admin#overview`);
    check('Overview: a fixed cause that came back is something to look at', /A fixed cause came back/.test(await a.textContent('#view-overview')));
    await c.close();
  }

  // ---- The game page: an early database (the demo library's newest, early for three days). ----
  google.user = { sub: '7100002', email: 'free@example.com', email_verified: true, name: 'Free' };
  const pctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const p = await pctx.newPage();
  p.on('pageerror', (e) => check('no page error on the game page', false, e.message));
  await p.goto(`${BASE}/auth/google/start?mode=page`);
  await p.waitForSelector('#go');
  await p.click('#go');
  await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  const openSets = async () => {
    await p.click('#saves-open');
    await p.click('#saves .tabs [data-tab="sets"]');
    await p.waitForSelector('#sets-lib tr + tr', { timeout: 20000 });
  };
  await openSets();
  const lockedRow = p.locator('#sets-lib tr', { hasText: early.name });
  const locked = (await lockedRow.textContent()).replace(/\s+/g, ' ');
  check('a free player: the early database shows, with its day, and no Get', /Club Legends have it now · everyone from/.test(locked)
    && /Become a Club Legend/.test(locked) && await lockedRow.locator('button[data-lib-get]').count() === 0, locked);
  check('the other databases are as before', await p.locator('#sets-lib button[data-lib-get]').count() === 2);
  await shot(p, 'locked');
  const giveLevel = (id, level) => fetch(`${BASE}/api/admin/cloud`, { method: 'POST', body: JSON.stringify({ id, level }), headers: { ...auth, 'content-type': 'application/json', 'x-cm': '1' } });
  // A Squad Player first (Membership: the row stays locked), then a Club Legend while the dialog is open: the row
  // unlocks without a reload, though Membership was on already.
  await giveLevel('g:7100002', 'squad');
  await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await p.waitForTimeout(2500);
  check('a Squad Player: the early database stays locked', await lockedRow.locator('button[data-lib-get]').count() === 0);
  await giveLevel('g:7100002', 'legend');
  await p.evaluate(() => new BroadcastChannel('cm-account').postMessage({ ok: true }));
  await p.waitForSelector(`#sets-lib tr:has-text("${early.name}") button[data-lib-get]`, { timeout: 20000 });
  const open = (await lockedRow.textContent()).replace(/\s+/g, ' ');
  check('a Club Legend: Get, and the Early access badge', /Early access/.test(open) && !/everyone from/.test(open), open);
  await shot(p, 'legend');
  await lockedRow.locator('button[data-lib-get]').click();
  await p.waitForFunction((name) => new RegExp(`${name} is here`).test(document.getElementById('sets-note').textContent), early.name, { timeout: 30000 });
  check('a Club Legend gets the early database', true);
  await p.click('#saves-close').catch(() => p.keyboard.press('Escape'));
  await p.click('#account-open');
  const dialog = (await p.innerText('#account-body')).replace(/\s+/g, ' ');
  check('the account dialog names the level', /Club Legend: early access/.test(dialog), dialog.slice(0, 200));
  await pctx.close();

  // Joining from the locked row: Become a Club Legend opens the membership page, and the page asks again by itself
  // until the player is one (here an admin's gift stands for Buy Me a Coffee's notification).
  await account('7100003', 'joiner@example.com');
  google.user = { sub: '7100003', email: 'joiner@example.com', email_verified: true, name: 'Joiner' };
  const jctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const j = await jctx.newPage();
  await j.goto(`${BASE}/auth/google/start?mode=page`);
  await j.waitForSelector('#go');
  await j.click('#go');
  await j.waitForFunction(() => window.__fake, null, { timeout: 30000 });
  await j.click('#saves-open');
  await j.click('#saves .tabs [data-tab="sets"]');
  await j.waitForSelector('#sets-lib .early-join', { timeout: 20000 });
  const [popup] = await Promise.all([jctx.waitForEvent('page').catch(() => null), j.click('#sets-lib .early-join')]);
  await popup?.close().catch(() => {});
  await giveLevel('g:7100003', 'legend');
  const unlocked = await j.waitForSelector(`#sets-lib tr:has-text("${early.name}") button[data-lib-get]`, { timeout: 30000 }).then(() => true, () => false);
  check('joined from Become a Club Legend: the row unlocks without a reload', unlocked);
  await jctx.close();
  // ---- An account that sends no statistics: listed in People, found with the search, given a level there ----
  {
    const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
    const a = await c.newPage();
    a.on('dialog', (d) => d.accept());
    await a.goto(`${BASE}/admin#people`);
    await a.waitForSelector('#people tr.person');
    check('no separate find-by-email form: People lists every account', await a.locator('#find-form, #find-email').count() === 0);
    // A filter that leaves the match out (a Free account, Club Legend chosen): the search offers All in one click.
    await a.click('#kinds [data-kind="legend"]');
    await a.fill('#filter', 'QUIET@example.com');
    const quietRow = a.locator('#people tr.person', { hasText: 'quiet@example.com' });
    await a.waitForSelector('#people [data-show-all]', { timeout: 10000 }).catch(() => {});
    check('a filter that hides the match: the search says so and offers All', await quietRow.count() === 0
      && /1 more match .*QUIET@example\.com.* in All/.test(await a.textContent('#people')), (await a.textContent('#people')).slice(0, 200));
    await a.click('#people [data-show-all]');
    await quietRow.waitFor({ timeout: 10000 }).catch(() => {});
    check('one click: All, and the match is there, marked as having no play recorded', await quietRow.count() === 1 && /no play recorded/.test(await quietRow.textContent())
      && await a.getAttribute('#kinds [data-kind="all"]', 'aria-pressed') === 'true', await quietRow.count() ? await quietRow.textContent() : 'not listed');
    await quietRow.click();
    const quietDetail = await a.locator('#people tr.detail').textContent().catch(() => '');
    check('its detail: sign-up and last sign-in, "No play statistics recorded"', /Signed up/.test(quietDetail) && /Last sign-in/.test(quietDetail)
      && /No play statistics recorded/.test(quietDetail) && !/said No/.test(quietDetail) && !/visits/.test(quietDetail), quietDetail.slice(0, 200));
    await quietRow.locator('[data-give-level="legend"]').click();
    await a.waitForFunction(() => /quiet@example\.com[\s\S]*Club Legend · gift/.test(document.getElementById('people').textContent), null, { timeout: 10000 }).catch(() => {});
    check('Give Club Legend on its row: the account has the gift', /Club Legend · gift/.test(await quietRow.textContent()), (await quietRow.textContent()).slice(0, 160));
    await c.close();
  }
  // ---- The preview (preview.js, features.js 'preview', the Club Legends' for good): Settings, Account offers it while one
  // runs; the preview site's box for a player who is no Club Legend. /api/me and files.json are played by routes. ----
  {
    const preview = { url: 'https://preview.cm0102.app', game: '9.9.9', since: '2026-12-08T10:00:00.000Z' };
    const offer = { price: '$5 a month', free: false, url: 'https://example.com/membership' };
    const user = (level) => ({ email: `${level}@example.com`, name: level, level, cloud: false, admin: false });
    const mes = {
      legend: { auth: true, offer, maxSaves: 3, early: { hidden: [], legend: true, features: {} }, preview, user: user('legend') },
      squad: { auth: true, offer, maxSaves: 3, early: { hidden: [], legend: false, features: {} }, preview, user: user('squad') },
      out: { auth: true, user: null, offer, maxSaves: 3, early: { hidden: [], legend: false, features: {} }, preview },
      none: { auth: true, offer, maxSaves: 3, early: { hidden: [], legend: true, features: {} }, user: user('legend') },
    };
    const accountTab = async (me, files = null) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      if (files) await c.route('**/files.json', (r) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify(files) }));
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (preview)', false, e.message));
      await pg.goto(BASE);
      return { c, pg };
    };
    for (const [who, me] of Object.entries(mes)) {
      const { c, pg } = await accountTab(me);
      await pg.waitForSelector('#account-open:not([hidden])');
      await pg.click('#account-open');
      await pg.waitForTimeout(300);
      const box = pg.locator('#account-preview');
      const text = (await box.textContent()).replace(/\s+/g, ' ').trim(), hidden = await box.isHidden();
      if (who === 'legend') {
        check('the preview, a Club Legend: Open the preview with its address, the release and the Early access badge',
          !hidden && await box.locator('a#preview-open[href="https://preview.cm0102.app"]').count() === 1 && /9\.9\.9/.test(text) && /Early access/.test(text), text);
        await shot(pg, 'preview-legend');
      } else if (who === 'squad') {
        check('the preview, a Squad Player: the locked line with Become a Club Legend, no link to the preview',
          !hidden && /Club Legends play the next update \(9\.9\.9\) first/.test(text) && /Become a Club Legend/.test(text)
          && await box.locator('#preview-open').count() === 0 && await box.locator('[data-early-signin]').count() === 0, text);
      } else if (who === 'out') {
        check('the preview, signed out: the locked line with Sign in', !hidden && await box.locator('[data-early-signin]').count() === 1
          && await box.locator('#preview-open').count() === 0, text);
      } else {
        check('no preview runs: nothing in its place', hidden && text === '', text);
      }
      await c.close();
    }
    // A cloud save made on the preview (a newer release): Saved games says it stays in the cloud; it is not brought here.
    {
      const me = { ...mes.legend, user: { ...user('legend'), cloud: true, cloudFrom: 'given' } };
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      let fetched = 0;
      await c.route('**/api/saves**', (r) => {
        const u = new URL(r.request().url());
        if (u.pathname === '/api/saves') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ saves: [{ name: 'Career.sav', etag: '"P1"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.9', newer: true },
          { name: 'Gone.sav', etag: '"P2"', size: 10, rawSize: 9000, saved: Date.now(), game: '9.9.8', newer: true, withdrawn: true }], unsent: [], maxSaves: 30, store: 's1' }) });
        if (u.searchParams.get('file') === '1') return r.fulfill({ contentType: 'application/gzip', body: gzipSync(Buffer.from('a save of the preview')) });
        if (u.pathname.startsWith('/api/saves/')) fetched++;
        return r.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
      });
      await c.route('**/api/tactics**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ tactics: [], etag: null }) }));
      const pg = await c.newPage();
      await pg.goto(BASE);
      await pg.waitForSelector('#go');
      await pg.click('#go');
      await pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
      await pg.click('#saves-open');
      await pg.waitForTimeout(500);
      await pg.click('[data-fold="newer"]');                 // one line until it is opened
      const line = (await pg.locator('#saves-newer [data-newer]').first().textContent().catch(() => '')) ?? '';
      check('Saved games: a cloud save made on the preview stays in the cloud, said so, and never comes here',
        /Career\.sav was made on the preview \(9\.9\.9\)/.test(line) && fetched === 0, `${line} (fetched ${fetched})`);
      const gone = (await pg.locator('#saves-newer [data-newer]').nth(1).textContent().catch(() => '')) ?? '';
      check('Saved games: a save of a withdrawn preview says the preview has ended and to download it (review C29)',
        /Gone\.sav was made on the preview \(9\.9\.8\), which has ended/.test(gone), gone);
      const [download] = await Promise.all([pg.waitForEvent('download', { timeout: 10000 }).catch(() => null),
        pg.locator('#saves-newer [data-newer-download="1"]').click()]);
      check('Saved games: its Download gives the .sav file, unpacked', download?.suggestedFilename() === 'Gone.sav'
        && readFileSync(await download.path(), 'utf8') === 'a save of the preview', download?.suggestedFilename() ?? 'no download');
      await shot(pg, 'preview-held');
      await c.close();
    }
    // The owner's beta (a preview of the main site's release, admins only): a Club Legend gets its own box, no game.
    {
      const { c, pg } = await accountTab(mes.legend, { error: 'the preview is for admins now', preview: true, for: 'admins', signedIn: true, main: 'https://cm0102.app' });
      await pg.waitForSelector('[data-preview="gate"]', { timeout: 20000 });
      const gate = (await pg.textContent('#overlay')).replace(/\s+/g, ' ');
      check('the preview for admins only (the owner\'s beta): a Club Legend is told so, with the way back, and no game',
        /a test version of the site, for admins only/.test(gate) && !/for Club Legends/.test(gate)
        && await pg.locator('a#preview-main').count() === 1 && !await pg.evaluate(() => Boolean(window.__fake)), gate.slice(0, 200));
      await c.close();
    }
    for (const signedIn of [false, true]) {
      const { c, pg } = await accountTab(mes.out, { error: 'the preview is for Club Legends', preview: true, signedIn, main: 'https://cm0102.app' });
      await pg.waitForSelector('[data-preview="gate"]', { timeout: 20000 });
      const gate = (await pg.textContent('#overlay')).replace(/\s+/g, ' ');
      check(`the preview site, ${signedIn ? 'signed in, no Club Legend' : 'signed out'}: its box, the way back${signedIn ? '' : ' and Sign in'}`,
        /for Club Legends/.test(gate) && await pg.locator('a#preview-main[href="https://cm0102.app"]').count() === 1
        && await pg.locator('#preview-signin').count() === (signedIn ? 0 : 1) && !await pg.evaluate(() => Boolean(window.__fake)), gate.slice(0, 200));
      if (!signedIn) {
        await pg.click('#preview-signin');
        check('the preview site: Sign in opens the account', await pg.locator('#account').evaluate((d) => d.open));
        await shot(pg, 'preview-gate');
      }
      await c.close();
    }
  }

  // ---- Which release the site runs: Help names it from files.json `game` (the release this tab loaded), and the
  // preview site says Beta in the bar. Information, not a feature: no key in features.js. ----
  {
    const page = async (change, { status = 200 } = {}) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      await c.route('**/files.json', async (r) => {
        const j = await r.fetch().then((x) => x.json()).catch(() => null);
        if (!j) return r.abort().catch(() => {});             // the page loaded again or closed meanwhile
        return r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(change(j)) });
      });
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (release in Help)', false, e.message));
      await pg.goto(BASE);
      await pg.waitForFunction(() => document.getElementById('go') || document.querySelector('[data-preview="gate"]'), null, { timeout: 20000 });
      const help = async () => {
        await pg.evaluate(() => document.getElementById('help').showModal());
        const el = pg.locator('#help-version');
        const text = (await el.isVisible()) ? (await el.textContent()).replace(/\s+/g, ' ').trim() : '';
        await pg.evaluate(() => document.getElementById('help').close());
        return text;
      };
      return { c, pg, help, beta: () => pg.locator('#bar #beta').isVisible() };
    };
    let v = await page((j) => j);
    const mainText = await v.help();
    check('Help names the release the site runs, from files.json: Bosman Edition 0.8.1, no build id',
      /^Bosman Edition 0\.8\.1$/.test(mainText.replace(/^.*?(Bosman Edition)/, '$1')) && /Bosman Edition 0\.8\.1/.test(mainText), mainText);
    check('the main site: no Beta in the bar', !(await v.beta()) && await v.pg.locator('#beta').count() <= 1);
    await shot(v.pg, 'release-help');
    await closeQuietly(v.c);
    v = await page((j) => ({ ...j, game: '0.9.0' }));
    check('Help follows files.json: another release, its number', /Bosman Edition 0\.9\.0/.test(await v.help()));
    await closeQuietly(v.c);
    v = await page((j) => ({ ...j, game: null }));
    check('no release known: Help says nothing of it', (await v.help()) === '' && await v.pg.locator('#help-version').isHidden());
    await closeQuietly(v.c);
    v = await page((j) => ({ ...j, channel: 'preview', game: '0.9.0' }));
    check('the preview site: Beta in the bar', await v.beta(), await v.pg.textContent('#bar'));
    check('the preview site: Help names its release', /Bosman Edition 0\.9\.0/.test(await v.help()));
    await shot(v.pg, 'release-beta');
    await closeQuietly(v.c);
    v = await page(() => ({ error: 'the preview is for Club Legends', preview: true, for: 'legends', signedIn: false, main: 'https://cm0102.app' }), { status: 403 });
    check('the preview site\'s box for a player it is not for: Beta in the bar too', await v.beta());
    await closeQuietly(v.c);
  }

  // ---- Replay the start (the owner's beta): on the preview, for an admin only, Help replays the first start as a
  // returning player (What's new with the latest release, before the start box) or as a new player (no panel, the tour
  // once the game runs). The server's shown never changes, nor the saves or settings. ----
  {
    const LATEST = (await import('../news.js')).NEWS[0].id;
    const replayPage = async ({ admin, preview }) => {
      const c = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      const me = { auth: true, offer: { price: '$5 a month', free: false, url: 'https://example.com/m' }, maxSaves: 30,
        early: { hidden: [], legend: true, features: {}, opened: {} },
        user: { email: 'owner@example.com', name: 'owner', level: 'legend', cloud: false, admin, stats: false, shown: { news: LATEST, tour: true } } };
      const posted = [];
      await c.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
      await c.route('**/api/draw', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ on: false }) }));
      await c.route('**/api/account/shown', (r) => { posted.push(r.request().postData()); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ shown: me.user.shown }) }); });
      await c.route('**/files.json', async (r) => {
        const j = await r.fetch().then((x) => x.json()).catch(() => null);
        if (!j) return r.abort().catch(() => {});             // the page loaded again or closed meanwhile
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify(preview ? { ...j, channel: 'preview' } : j) });
      });
      await c.addInitScript(() => { if (!localStorage.getItem('cm0102-pinch-zoom')) localStorage.setItem('cm0102-pinch-zoom', 'kept'); localStorage.setItem('cm0102-stats', 'off'); });
      const pg = await c.newPage();
      pg.on('pageerror', (e) => check('no page error (replay the start)', false, e.message));
      pg.on('dialog', (d) => d.accept().catch(() => {}));                // leaving a game in play: the page asks
      await pg.goto(BASE);
      await pg.waitForFunction(() => document.getElementById('go') || document.getElementById('whatsnew')?.open, null, { timeout: 20000 });
      await pg.waitForTimeout(500);
      const control = async () => {
        await pg.evaluate(() => document.getElementById('help').showModal());
        const shown = await pg.locator('#help-replay').isVisible();
        if (!shown) await pg.evaluate(() => document.getElementById('help').close());
        return shown;
      };
      return { c, pg, posted, control };
    };
    for (const [what, opts] of [['the main site, an admin', { admin: true, preview: false }], ['the preview, not an admin', { admin: false, preview: true }]]) {
      const r = await replayPage(opts);
      check(`replay the start: none on ${what}`, !(await r.control()) && await r.pg.locator('#replay-returning').isHidden());
      await closeQuietly(r.c);
    }
    const r = await replayPage({ admin: true, preview: true });
    check('replay the start: the preview, an admin: in Help, with both ways', await r.control()
      && await r.pg.locator('#replay-returning').isVisible() && await r.pg.locator('#replay-new').isVisible());
    await shot(r.pg, 'replay-control');
    await Promise.all([r.pg.waitForNavigation(), r.pg.click('#replay-returning')]);
    const panel = await r.pg.waitForFunction(() => document.getElementById('whatsnew')?.open, null, { timeout: 15000 }).then(() => true, () => false);
    check('replay as a returning player: What\'s new with the latest release, before the start box',
      panel && !(await r.pg.locator('#go').isVisible()) && /Updated/.test(await r.pg.textContent('#whatsnew-body')));
    await r.pg.click('#whatsnew-ok');
    await r.pg.waitForSelector('#go', { timeout: 15000 });
    await r.pg.waitForTimeout(800);
    check('replay as a returning player: the start box after Got it, and nothing sent to the server', r.posted.length === 0, JSON.stringify(r.posted));
    // As a returning player who reloads: the game, and no tour (they saw it, here or on the account) (review C50).
    await r.pg.click('#go');
    await r.pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    const returningTour = await r.pg.waitForSelector('#tour', { timeout: 6000 }).then(() => true, () => false);
    check('replay as a returning player: no tour once the game runs, as a returning player who reloads', !returningTour);
    await r.control();
    await Promise.all([r.pg.waitForNavigation(), r.pg.click('#replay-new')]);
    // The game files are in this browser now: the start box may be skipped, as it is for any player then.
    await r.pg.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake, null, { timeout: 30000 });
    await r.pg.waitForTimeout(1000);
    check('replay as a new player: no What\'s new', !(await r.pg.evaluate(() => document.getElementById('whatsnew').open)));
    if (await r.pg.locator('#go').isVisible().catch(() => false)) await r.pg.click('#go');
    await r.pg.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    const tourOn = await r.pg.waitForSelector('#tour', { timeout: 15000 }).then(() => true, () => false);
    check('replay as a new player: the tour once the game runs', tourOn);
    await r.pg.locator('#tour').evaluate((el) => el.querySelector('button[id^="tour-skip"], #tour-skip, #tour-close')?.click()).catch(() => {});
    await r.pg.waitForTimeout(800);
    check('replay the start: the server\'s shown never sent (it stays the latest), settings kept',
      r.posted.length === 0 && (await r.pg.evaluate(() => localStorage.getItem('cm0102-pinch-zoom'))) === 'kept', JSON.stringify(r.posted));
    await r.pg.reload();
    await r.pg.waitForFunction(() => document.getElementById('go') || window.__fake || document.getElementById('whatsnew')?.open, null, { timeout: 30000 });
    await r.pg.waitForTimeout(1500);
    check('replay the start: one visit only; the next is as usual (no panel: the account saw the latest)',
      !(await r.pg.evaluate(() => document.getElementById('whatsnew').open)));
    await closeQuietly(r.c);
  }

  // ---- Answers by email, at the end: its reports stay in the list. ----
  {
    const cookie = await account('7100020', 'boss@example.com');
    const b = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    await b.addCookies([{ name: 'cm_session', value: cookie.split('=').slice(1).join('='), url: BASE }]);
    const p = await b.newPage();
    p.on('pageerror', (e) => check('answers by email: no error in the page', false, e.message));

    // Answers by email (answermail.mjs): the filter of those that wait, the email at Save answer, a refused one, the ready answer of a
    // fixed report. The emails stay in site.mails.
    const send = (body, cookie) => fetch(`${BASE}/api/report/send`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cm': '1', cookie }, body: JSON.stringify({ log: [], ...body }) });
    await send({ note: 'The first to wait' }, freeCookie);
    await send({ note: 'The second to wait' }, freeCookie);
    site.mails.length = 0;
    await p.goto(`${BASE}/admin#errors`);
    await p.reload();
    await p.waitForSelector('#reports tr.rep');
    const wait = async () => (await p.isVisible('#n-waiting')) ? Number.parseInt(await p.textContent('#n-waiting'), 10) : 0, waited = await wait();
    await p.click('[data-ek="waiting"]');
    const errs = p.locator('#reports tr.rep'), notes = await errs.allTextContents(), err = (text) => p.locator('#reports tr.rep', { hasText: text }), abox = p.locator('#reports tr.answer-box');
    check('Errors: the tab counts the sent reports with no answer; the filter shows them, the oldest first', waited >= 2 && notes.length === waited
      && notes.findIndex((x) => /The first to wait/.test(x)) < notes.findIndex((x) => /The second to wait/.test(x)) && notes.every((x) => /Sent by the player/.test(x)), `${waited} ${notes.length}`);
    await err('The first to wait').locator('[data-answer]').click();
    check('Errors: the email is on for a report the player sent', await abox.locator('[data-answer-mail]').isChecked());
    await shot(p, 'answer-box');
    site.mailFails.why = 'the mail service refused it (422)';
    await abox.locator('[data-answer-text]').fill('Thank you, <i>looking</i> into it.');
    await abox.locator('[data-answer-save]').click();
    await p.waitForFunction(() => /The email was not sent: the mail service refused it \(422\)\./.test(document.querySelector('#reports [data-answer-note]')?.textContent ?? ''));
    check('Errors: a refused email: said, the answer saved, the text and the tick kept', await abox.locator('[data-answer-text]').inputValue() === 'Thank you, <i>looking</i> into it.' && await abox.locator('[data-answer-mail]').isChecked() && site.mails.length === 0);
    site.mailFails.why = null;
    await abox.locator('[data-answer-save]').click();
    await p.waitForFunction(() => !document.querySelector('#reports tr.answer-box'));
    check('Errors: pressed again, one email to the player\'s address; the report waits no more', site.mails.length === 1 && site.mails[0].to === 'free@example.com' && await wait() === waited - 1 && await err('The first to wait').count() === 0);
    await p.click('[data-ek="sent"]');
    check('Errors: the answer says when it was emailed', /emailed just now/.test(await err('The first to wait').textContent()));
    await err('The first to wait').locator('[data-answer]').click();
    check('Errors: an edit sends no email unless ticked', !await abox.locator('[data-answer-mail]').isChecked());
    await err('The first to wait').locator('[data-answer]').click();
    await err('The second to wait').locator('[data-state]').selectOption('fixed');
    await p.waitForSelector('#reports tr.answer-box');
    const ready = await abox.locator('[data-answer-text]').inputValue();
    check('Errors: set to Fixed, the ready answer is in the box, and nothing is sent', /^The fault you reported is fixed now\. Your save should go on from there\./.test(ready) && site.mails.length === 1 && !await err('The second to wait').locator('[data-answered]').count(), ready);
    await shot(p, 'answer-ready');
    // A cause: how many of its sent reports wait, one press to them.
    await send({ message: 'A fault of the ready answers', note: 'The third to wait' }, freeCookie);
    await p.reload();
    await p.waitForSelector('#reports tr.rep');
    const group = p.locator('#groups [data-cause]', { hasText: 'A fault of the ready answers' });
    if (!await group.count()) await p.click('#groups-more button');
    await group.locator('[data-group]').click();
    const waitingButton = (await group.locator('[data-cause-waiting]').textContent()).trim();
    await group.locator('[data-cause-waiting]').click();
    check('Errors: a cause counts its sent reports not answered, and shows them', waitingButton === '1 sent, not answered: answer them one by one' && await errs.count() === 1 && /The third to wait/.test(await errs.first().textContent()), waitingButton);
    const m = await b.newPage();
    await m.setContent(site.mails[0].html);
    check('the email: the answer as text', /Thank you, <i>looking<\/i> into it\./.test(await m.textContent('body')) && /The first to wait/.test(await m.textContent('body')));
    await shot(m, 'answer-email');
    await m.goto(`${BASE}/api/report/mail-off?${/mail-off\?(\S+)/.exec(site.mails[0].text)[1]}`);
    await m.getByRole('button', { name: 'Stop these emails' }).click();
    await m.getByText('Stopped: no more emails with answers.').waitFor();
    await shot(m, 'answer-stopped');
    await m.getByRole('button', { name: 'Send them again' }).click();
    await m.getByText('Answers to your reports come by email again.').waitFor();
    check('the email\'s stop link: stops, and starts again', true);
    // An answer with the support token: the list says whose it is; edited by the admin, it is the admin's.
    const support = { authorization: `Bearer ${SUPPORT}`, 'content-type': 'application/json' };
    const listed = await (await fetch(`${BASE}/api/admin/errors`, { headers: support })).json(), theirs = listed.reports.find((r) => r.note === 'The second to wait');
    const put = await (await fetch(`${BASE}/api/admin/report-answer`, { method: 'PUT', headers: support, body: JSON.stringify({ key: theirs.key, text: 'Which save was it?', email: true }) })).json();
    await p.goto(`${BASE}/admin#errors`);
    await p.reload();
    await p.waitForSelector('#reports tr.rep');
    await p.click('[data-ek="sent"]');
    await p.click('[data-es="all"]').catch(() => {});
    const byIt = err('The second to wait');
    check('Errors: an answer with the support token says so, and that it was emailed', put.mail === 'sent' && /Answered by support .*emailed just now/.test((await byIt.textContent()).replace(/\s+/g, ' ')), JSON.stringify(put));
    await shot(p, 'answer-by-support');
    await byIt.locator('[data-answer]').click();
    await abox.locator('[data-answer-text]').fill('Which save was it, please?');
    await abox.locator('[data-answer-save]').click();
    await p.waitForFunction(() => !document.querySelector('#reports tr.answer-box'));
    check('Errors: edited, it is the admin\'s', await byIt.locator('[data-answer-by]').count() === 0 && /please\?/.test(await byIt.textContent()) && site.mails.length === 2);
    await fetch(`${BASE}/api/admin/report-answer`, { method: 'PUT', headers: support, body: JSON.stringify({ key: listed.reports.find((r) => r.note === 'The third to wait').key, text: 'It is fixed now.' }) });
    await b.close();

    // The player: the email's link opens Help on the answer; before a report is sent, the box says how an answer comes.
    for (const [who, cookie_, want] of [['signed in', freeCookie, /you find the answer in Help, and it can come by email to the address of your account\./], ['signed out', null, /This report does not say who sent it|in Help, in this browser\. Sign in first, and it can come by email too\./]]) {
      const g = await browser.newContext({ viewport: { width: 1200, height: 800 } });
      if (cookie_) await g.addCookies([{ name: 'cm_session', value: cookie_.split('=').slice(1).join('='), url: BASE }]);
      const q = await g.newPage();
      await q.goto(`${BASE}/?help=answers`);
      await q.waitForSelector('#help[open]', { timeout: 30000 });
      if (cookie_) check('the email\'s link opens Help on the answer, and leaves the address clean', /Thank you, <i>looking<\/i> into it\./.test(await q.textContent('#help-answers')) && !/help=/.test(q.url()), q.url());
      if (cookie_) {
        const rows = (await q.$$eval('#help-answers-list li', (l) => l.map((x) => [x.querySelector('.answer-text').textContent, x.querySelector('.answer-by')?.textContent ?? ''])));
        const of = (s) => rows.find(([text]) => text.includes(s))?.slice(1).join('|');
        check('Help: an answer with the support token says whose it is; the developer\'s own say nothing more', of('It is fixed now.') === 'Answer from the CM 01/02 Web team' && of('looking') === '' && of('please?') === ''
          && !await q.isVisible('#help-answers-lead'), JSON.stringify(rows));
        await q.locator('#help-answers').scrollIntoViewIfNeeded();
        await shot(q, 'help-answer-by-support');
      }
      await q.click('#help-report-open');
      const said = await q.textContent('#report-answer');
      check(`the report box, ${who}: how an answer comes`, want.test(said), said);
      await shot(q, `report-box-${who.replace(' ', '-')}`);
      await g.close();
    }
  }
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'early check: all ok' : 'early check: FAILED');
process.exit(ok ? 0 : 1);
