// The monthly draw in a browser (draw.mjs, drawui.js, the admin's Draw tab): the card signed out and signed in, the Join
// dialog (not living in Italy, of age, the name shown: the three boxes needed), the line in Account, Draw now on the admin page, the winner's card, level and
// email, and Paused.
// Needs Playwright: NODE_PATH=$(npm root -g) node web/test/draw-check.mjs [screenshot folder]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { startDemoSite } from './demo-site.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.argv[2] ? resolve(process.argv[2]) : null;
const shot = async (page, name) => { if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, `draw-${name}.png`) }); } };
// The cards wait until the game runs, and while What's new is open (cards.js): press Start when the start box shows, and close
// What's new (a returning visitor sees it once for each release), then the card may come.
const toGame = async (page) => {
  await page.waitForSelector('#go', { state: 'visible', timeout: 30000 }).catch(() => {});
  if (await page.locator('#go').isVisible().catch(() => false)) await page.locator('#go').click();
  if (await page.waitForSelector('#whatsnew[open]', { timeout: 2500 }).then(() => true, () => false)) await page.locator('#whatsnew-ok').click();
};
let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${detail ? `: ${detail}` : ''}`); ok &&= Boolean(cond); };
const TOKEN = 'an-admin-token-of-16-chars-x';
const auth = { authorization: `Bearer ${TOKEN}` };
// The first month a month back, so the admin's Draw now has a finished month to draw (the server's is 2026-11).
const lastMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
let emails = { on: true, day: '2027-01-02', sent: 70, limit: 100, full: false, monthSent: 171, monthLimit: 3000, kept: 30, waiting: { news: 31, thanks: 1 }, dated: { christmas: 9 }, last: '2027-01-03'};
const reminders = { christmas: { accounts: 280, reminded: 81, waiting: 9, kept: 3, deleted: 0, none: 150, before: 30, own: 5, prize: 1, ended: 0, missed: 1, unread: 0 }, goodbye: { told: 2, waiting: 1, deleted: 0 } };
const site = await startDemoSite({ draw: { first: lastMonth, mailView: async () => emails, remindersView: async () => reminders }, adminToken: TOKEN });
const { BASE, google, mails } = site;
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const errors = [];
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('dialog', (d) => d.accept());
  await p.goto(BASE);
  await toGame(p);
  await p.waitForSelector('#draw-card:not([hidden])', { timeout: 20000 }).catch(() => {});
  const out = await p.textContent('#draw-card').catch(() => '');
  check('signed out: the card, with Sign in to join and the rules', /Win a month of Club Legend/.test(out) && /Sign in to join/.test(out) && /The rules/.test(out), out.slice(0, 200));
  await shot(p, 'card-signed-out');
  await p.click('#draw-go');
  await p.waitForSelector('#account-signin', { timeout: 10000 }).catch(() => {});
  check('Sign in to join opens the account dialog', await p.locator('#account-signin').count() === 1);
  google.user = { sub: '8800001', email: 'lucky@example.com', email_verified: true, name: 'Lucky Player' };
  await Promise.all([p.waitForURL(`${BASE}/`), p.click('#account-signin')]);
  await toGame(p);
  if (await p.locator('#account[open]').count()) await p.click('#account-close');   // the Account box opens again after the sign-in
  await p.waitForFunction(() => /Join the draw/.test(document.getElementById('draw-card')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {});
  check('signed in: the card offers Join the draw', /Join the draw/.test(await p.textContent('#draw-card')));
  await p.click('#draw-go');
  await p.waitForSelector('#draw[open]');
  check('no country asked: a box "I don\'t live in Italy", and why', await p.locator('#draw select').count() === 0 && await p.locator('#draw-not-italy').count() === 1
    && /law/.test(await p.textContent('#draw')), (await p.textContent('#draw')).slice(0, 300));
  await shot(p, 'join');
  await p.check('#draw-adult');
  await p.check('#draw-name');
  await p.click('#draw-submit');
  check('the three boxes are needed', /Tick the three boxes/.test(await p.textContent('#draw-note')));
  await p.check('#draw-not-italy');
  await p.uncheck('#draw-name');
  await p.check('#draw-name');
  await p.click('#draw-submit');
  await p.waitForSelector('#draw:not([open])', { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(800);
  check('joined: the dialog closes, the card goes', await p.isHidden('#draw-card'));
  await p.click('#account-open');
  await p.waitForFunction(() => /You're in the monthly draw/.test(document.getElementById('account-draw')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => {});
  check('Account says so, with Leave the draw', /You're in the monthly draw: drawn on .*1 player in it/.test(await p.textContent('#account-draw'))
    && /Leave the draw/.test(await p.textContent('#account-draw')), await p.textContent('#account-draw'));
  await p.click('#account-close');
  // The admin: the entry, and Draw now.
  const actx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: auth });
  const a = await actx.newPage();
  a.on('dialog', (d) => d.accept());
  await a.goto(`${BASE}/admin#draw`);
  await a.waitForSelector('#view-draw [data-draw-act="draw"]', { timeout: 20000 }).catch(() => {});
  const tab = await a.textContent('#view-draw');
  check('the admin\'s Draw tab: On, the entry, Draw now', /The monthly draw\s*On/.test(tab) && /lucky@example\.com/.test(tab) && !/Country/.test(tab), tab.slice(0, 300));
  const said = () => a.textContent('#draw-mails').catch(() => '');
  check('the site\'s emails: today, the month, what waits and until when', /Sent today: 70 of 100\. This month: 171 of 3,000\./.test(await said())
    && /Waiting: 41 \(news of the draw 31, thank-yous to members 1, Christmas reminders 9\)\. The last goes about 2027-01-03/.test(await said()), await said());
  await a.waitForFunction(() => /280 accounts/.test(document.getElementById('draw-reminders')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => {});
  check('who gets the Christmas reminder, every account counted once, and the goodbyes', /280 accounts\. To get it: 93 \(reminded 81, still waiting 9, a member now 3/.test(await said())
    && /Get none: 186 \(no cloud files 150, files from before Christmas 30, Cloud Saves of their own 5/.test(await said()) && /1 with cloud files and not found yet/.test(await said()) && /told 2, still waiting 1/.test(await said()), await said());
  await shot(a, 'admin');
  emails = { ...emails, full: true, sent: 100, waiting: {}, dated: {}, last: null };
  await a.reload();
  await a.waitForSelector('#draw-mails', { timeout: 20000 }).catch(() => {});
  check('a full day: said', /takes no more today/.test(await said()) && /Nothing waits/.test(await said()), await said());
  await shot(a, 'admin-mails-full');
  await a.click('#view-draw [data-draw-act="draw"]');
  await a.waitForFunction(() => /Past draws\s*1/.test(document.getElementById('view-draw').textContent), null, { timeout: 20000 }).catch(() => {});
  check('Draw now: the winner in Past draws', /Past draws\s*1/.test(await a.textContent('#view-draw')) && /0 days · 0 cloud saves/.test(await a.textContent('#view-draw')));
  const thisMonth = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  check('a draw is named for the month it is held in (the prize\'s month)', new RegExp(`${thisMonth} draw`).test(await a.textContent('#view-draw')), thisMonth);
  check('the winner\'s email', mails.length === 1 && mails[0].to === 'lucky@example.com' && /You won a month of Club Legend/.test(mails[0].subject), JSON.stringify(mails[0] ?? {}).slice(0, 200));
  // The winner: the card at the next visit, Club Legend in Account.
  await p.reload();
  await toGame(p);
  await p.waitForFunction(() => /You won the draw/.test(document.getElementById('draw-card')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {});
  check('the winner\'s card at the next visit', /You won the draw!/.test(await p.textContent('#draw-card')), await p.textContent('#draw-card'));
  await shot(p, 'winner');
  await p.click('#draw-ok');
  await p.click('#account-open');
  await p.waitForFunction(() => /Won in the monthly draw/.test(document.getElementById('account-body')?.textContent ?? ''), null, { timeout: 10000 }).catch(() => {});
  check('Account: Club Legend, won in the draw', /Club Legend/.test(await p.textContent('#account-body')) && /Won in the monthly draw: Club Legend until/.test(await p.textContent('#account-body')),
    (await p.textContent('#account-body')).slice(0, 300));
  await p.click('#account-close');
  await p.reload();
  await toGame(p);
  await p.waitForTimeout(2000);
  check('the winner\'s card comes once', await p.isHidden('#draw-card'));
  // The draw's news on the page, for everyone once: who won, the next draw, Join the draw and Become a Club Legend.
  const visitor = await (await browser.newContext()).newPage();
  visitor.on('pageerror', (e) => errors.push(e.message));
  await visitor.goto(BASE);
  await toGame(visitor);
  await visitor.waitForFunction(() => /draw: .* won/.test(document.getElementById('draw-card')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {});
  const newsCard = await visitor.textContent('#draw-card').catch(() => '');
  check('after a draw, everyone sees who won, the next draw, and how to join', new RegExp(`The ${thisMonth} draw: Lucky P\\. won`).test(newsCard)
    && /The next draw is on/.test(newsCard) && /Sign in to join/.test(newsCard), newsCard.slice(0, 300));
  await shot(visitor, 'winner-news');
  await visitor.click('#draw-later');
  await visitor.reload();
  await toGame(visitor);
  await visitor.waitForTimeout(2500);
  check('the news card comes once in a browser', await visitor.isHidden('#draw-card'));
  // The news: a player who asked for it hears of the next draw (draw.mjs resultsMail); its stop link turns the news off.
  await site.draw.join({ sub: '8800002', email: 'news@example.com', name: 'News Reader' }, { notItaly: true, adult: true, showName: true, news: true, lang: 'en' });
  const tok = site.newsToken('8800002');
  const stop = await (await browser.newContext()).newPage();
  stop.on('pageerror', (e) => errors.push(e.message));
  let asked = '';
  stop.on('dialog', (d) => { asked = d.message(); d.accept(); });
  await stop.goto(`${BASE}/?news-off=${encodeURIComponent(tok)}`);
  await stop.waitForFunction(() => /no more news emails/.test(document.body.textContent), null, { timeout: 15000 }).catch(() => {});
  const entry = (await site.draw.adminView()).entries.find((e) => e.sub === '8800002');
  check('the news stop link: asked first, then news off, the player still in the draw', /Stop the news emails/.test(asked) && entry && entry.news === false
    && /no more news emails/.test(await stop.textContent('body')), `${asked} ${JSON.stringify(entry)}`);
  check('the stop link leaves the address', !/news-off/.test(stop.url()), stop.url());
  // An entry whose account is deleted (this one never had one here): marked, counted, removed after a question.
  await a.reload();
  await a.waitForSelector('#view-draw [data-draw-remove]', { timeout: 20000 }).catch(() => {});
  const goneRows = await a.$$eval('#view-draw tr', (rows) => rows.filter((r) => /account deleted/i.test(r.textContent)).map((r) => r.textContent));
  check('the Draw tab marks the entry of a deleted account, and no other', goneRows.length === 1 && /news@example\.com/.test(goneRows[0])
    && /1 entry of a deleted account/.test(await a.textContent('#view-draw')) && await a.locator('#view-draw [data-draw-remove]').count() === 1, JSON.stringify(goneRows));
  await shot(a, 'admin-deleted');
  a.removeAllListeners('dialog');
  let question = '';
  a.once('dialog', (d) => { question = d.message(); d.dismiss(); });
  await a.click('#view-draw [data-draw-remove]');
  await a.waitForTimeout(500);
  const entriesNow = async () => (await site.draw.adminView()).entries.map((e) => e.sub);
  check('Remove asks first; no: the entry stays', /Remove/.test(question) && (await entriesNow()).includes('8800002'), question);
  a.on('dialog', (d) => d.accept());
  await a.click('#view-draw [data-draw-remove]');
  await a.waitForFunction(() => !document.querySelector('#view-draw [data-draw-remove]'), null, { timeout: 10000 }).catch(() => {});
  check('yes: it goes, the others stay', !(await entriesNow()).includes('8800002') && /lucky@example\.com/.test(await a.textContent('#view-draw')), (await entriesNow()).join());
  // Paused: no card for anyone.
  // A tester (web/README.md, "Testers"), whom the draw leaves out: no invitation; once no tester any more, it is there again.
  {
    const tctx = await browser.newContext({ viewport: { width: 1200, height: 800 } }), tp = await tctx.newPage();
    const role = (rights) => site.s3.put('roles/8800077.json', Buffer.from(JSON.stringify({ sub: '8800077', rights })), { type: 'application/json' });
    google.user = { sub: '8800077', email: 'tries@example.com', email_verified: true, name: 'Tries Things' };
    await role([{ right: 'tester', since: '2026-12-27T00:00:00.000Z', by: 'x' }]);
    await tp.goto(`${BASE}/auth/google/start?mode=page`);
    const invited = async () => {
      await tp.goto(BASE);
      await toGame(tp);
      await tp.waitForTimeout(2500);
      const card = await tp.locator('#draw-card').isVisible();
      await tp.evaluate(() => document.getElementById('account-open').click());
      await tp.waitForSelector('#account-signout');
      return [card, /Join the draw/.test(await tp.textContent('#account-draw'))];
    };
    const now = await invited();
    check('a tester is not invited, by the card or in Account', !now[0] && !now[1], now.join());
    await role([]);
    const then = await invited();
    check('no tester any more: invited again', then[0] && then[1], then.join());
    await tctx.close();
  }
  await a.click('#view-draw [data-draw-act="pause"]');
  await a.waitForFunction(() => /Paused/.test(document.getElementById('view-draw').textContent), null, { timeout: 10000 }).catch(() => {});
  const fresh = await (await browser.newContext()).newPage();
  await fresh.goto(BASE);
  await toGame(fresh);
  await fresh.waitForTimeout(2500);
  check('paused: no card', await fresh.isHidden('#draw-card'));
  // The rules page.
  const rules = await (await fetch(`${BASE}/draw-rules`)).text();
  check('the rules page: the prize, Italy, the 1st, the age', /one month \(30 days\) of the Club Legend level/.test(rules) && /not open in Italy/.test(rules) && /18 or older/.test(rules));
  check('the rules page: not open to testers, and the day it changed', /Not open to testers of the site either/.test(rules) && /Last updated: 30 December 2026/.test(rules));
  check('no page errors', errors.length === 0, errors.join('; '));
} finally {
  await browser.close();
  await site.close();
}
console.log(ok ? 'draw check: all ok' : 'draw check: FAILED');
process.exit(ok ? 0 : 1);
