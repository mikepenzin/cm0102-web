// Tests of the legal pages (pricing, terms, refunds, privacy) as the server fills them. The payments themselves are
// Buy Me a Coffee's: coffee.test.js. Run: cd web && npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCloud } from '../cloud.mjs';
import { createS3 } from '../s3.mjs';
import { createApp } from '../server.mjs';
import { fakeGoogle, fakeS3 } from './fakes.mjs';

const SESSION = 's'.repeat(40);
let tmp, s3fake, google, base, server;

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-billing-test-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  s3fake = await fakeS3();
  google = await fakeGoogle();
  const s3 = createS3({ endpoint: s3fake.endpoint, bucket: s3fake.bucket, accessKeyId: 'tid_test', secretAccessKey: 'tsec_test', pathStyle: true });
  const cloud = createCloud({ s3, clientId: google.clientId, clientSecret: google.clientSecret, sessionSecret: SESSION, google: google.google,
    price: '$5 a month', log: () => {} });
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'), cloud,
    site: { seller: 'A. Seller', contact: 'help@example.com', price: '$5 a month' } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => { server.close(); s3fake.close(); google.close(); rmSync(tmp, { recursive: true, force: true }); });

test('the legal pages: pricing, terms, refunds, privacy, with the seller, the contact and the price', async () => {
  for (const [page, want] of [['pricing', /\$5 a month[\s\S]*Buy Me a Coffee/], ['terms', /Buy Me a Coffee takes the payment/],
    ['refunds', /full refund within 14 days of any payment[\s\S]*Buy Me a Coffee/], ['privacy', /Buy Me a Coffee/]]) {
    const r = await fetch(`${base}/${page}`);
    assert.equal(r.status, 200, page);
    const html = await r.text();
    assert.match(html, want, page);
    assert.doesNotMatch(html, /\{\{/, `${page}: every placeholder is filled`);
    if (page !== 'pricing') assert.match(html, /help@example\.com/, `${page}: the contact`);
    assert.doesNotMatch(html, /paddle/i, `${page}: Paddle is not named (no one bought through it)`);
    assert.match(html, /Membership/, `${page}: the plan is Membership`);
    assert.doesNotMatch(html, /Membership is an? (monthly )?(Buy Me a Coffee )?membership/i, `${page}: Membership is not "a membership"`);
    if (page === 'pricing' || page === 'terms') assert.match(html, /Cloud Saves[\s\S]*Scout/, `${page}: what Membership holds`);
    if (page === 'pricing' || page === 'terms') {
      assert.doesNotMatch(html, /every (player|one)[^.]*match/, `${page}: the Scout shows at most 100 (scout.js SCOUT_LIMIT): no promise of every match`);
      assert.match(html, /best 100/, `${page}: the limit said`);
    }
    assert.match(html, /<footer class="made">Made with <svg[^>]*aria-label="love"[\s\S]*?<\/svg> by A\. Seller<\/footer>/, `${page}: the footer`);
  }
  assert.match(await (await fetch(`${base}/terms`)).text(), /A\. Seller/);
  assert.equal((await fetch(`${base}/terms.html`)).status, 200);
  assert.equal((await (await fetch(`${base}/files.json`)).json()).maker, 'A. Seller', 'the page\'s footer names the seller');
});

// Squad Player and Club Legend both give Membership, at prices of their own on Buy Me a Coffee; the site knows one,
// the Squad Player level's (CM_PRICE). No sentence gives it as the price of every level.
test('the legal pages and the levels: the price is the level\'s own, and the terms say what a Club Legend gets', async () => {
  const text = async (page) => (await (await fetch(`${base}/${page}`)).text()).replace(/\s+/g, ' ');
  const terms = await text('terms'), pricing = await text('pricing');
  assert.doesNotMatch(terms, /[$€£]\s?\d|\d\s?(dollars|euros|pounds)/i, 'the terms name no amount');
  assert.match(terms, /at the Squad Player or the Club Legend level, at the price of that level \(<a href="\/pricing">Pricing<\/a>\), paid in advance/);
  assert.deepEqual(pricing.match(/[^.>]*\$5 a month[^.<]*/g).map((s) => s.trim()),
    ['From $5 a month', 'Each level has a monthly and a yearly price: the Squad Player level is $5 a month when paid monthly, the Club Legend level costs more, and Buy Me a Coffee shows every level\'s prices before you join'],
    'the price: "From" on the Membership card, and as the Squad Player level\'s when paid monthly');
  assert.deepEqual(pricing.match(/<h3>[^<]*<\/h3>/g), ['<h3>The game</h3>', '<h3>Membership</h3>'], 'two cards');
  assert.match(pricing, /<li>Paid levels on Buy Me a Coffee, monthly or yearly, each with its benefits: Squad Player is Membership, Club Legend adds early access<\/li>/, 'the Membership card names the levels');
  // A level is paid monthly or yearly on Buy Me a Coffee: no sentence says monthly alone.
  assert.match(terms, /a monthly or yearly membership on Buy Me a Coffee [^.]*, renewing every month or year until you cancel\./);
  assert.match(pricing, /Buy Me a Coffee<\/a>, monthly or yearly, and it takes the payment\./);
  assert.match(pricing, /The membership renews every month or year until you cancel\. [^.]*: Membership then runs to the end of the period you paid for \(a pause ends it at once\)\./);
  for (const [page, html] of [['terms', terms], ['pricing', pricing]]) {
    assert.doesNotMatch(html, /every month(?! or year)|a monthly membership|, monthly, |end of the month/, `${page}: monthly alone`);
  }
  assert.match(terms, /The Club Legend level adds early access: [^.]* come to Club Legends first, usually 14 days before everyone else\. We do not promise how many there will be, or when\./);
  assert.match(pricing, /new features of the site come to Club Legends first, usually 14 days before everyone else\. After that, what is free is free for everyone, and what is part of Membership is for every member\./);
});
