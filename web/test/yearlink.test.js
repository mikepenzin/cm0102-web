// The link of a shared year card (yearlink.mjs, yearcardart.js): the figures in the link, checked field by field; the
// preview page for the apps' bots, a person sent on to the game; the card as a 1200 x 630 PNG, cached, rate-limited,
// and the plain card for anything else or without the canvas module. Nothing is stored.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { cardFigures, decodeFigures, encodeFigures } from '../yearcardart.js';
import { createYearLink, renderCard } from '../yearlink.mjs';

const SUMMARY = { careers: 1, seasons: 3, running: 0, clubs: ['Juventus', 'Watford'], trophies: [{ compName: 'Serie A' }, { compName: 'Serie A' }, { compName: 'Coppa Italia' }],
  signing: { name: 'Gianluigi Buffon', fee: 32000000, clubName: 'Juventus' }, scorer: { name: 'Alessandro Del Piero', goals: 27, clubName: 'Juventus', year: 2003 } };
const FB = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const pngSize = (b) => ({ png: b.subarray(1, 4).toString() === 'PNG', w: b.readUInt32BE(16), h: b.readUInt32BE(20) });

test('the figures: what the card shows, through the link and back; anything else is refused', () => {
  const f = cardFigures(SUMMARY, 'de');
  assert.deepEqual(f, { y: 2026, l: 'de', s: 3, t: 3, c: 2, tw: ['Serie A', 'Coppa Italia'], tx: 0, sg: { n: 'Gianluigi Buffon', f: 32000000, c: 'Juventus' },
    sc: { n: 'Alessandro Del Piero', g: 27, c: 'Juventus', y: 2003 }, cl: ['Juventus', 'Watford'] });
  const d = encodeFigures(f);
  assert.match(d, /^[A-Za-z0-9_-]+$/, 'url-safe');
  assert.deepEqual(decodeFigures(d), f);
  assert.equal(decodeFigures(encodeFigures(cardFigures({ ...SUMMARY, clubs: ['Bayern München'] }, 'xx'))).l, 'en', 'an unknown language: English');
  for (const [why, bad] of [
    ['empty', ''], ['not base64url', 'a+b/c='], ['too long', 'A'.repeat(1201)], ['not JSON', Buffer.from('nope').toString('base64url')],
    ['another year', b64({ ...f, y: 2025 })], ['another language', b64({ ...f, l: 'xx' })], ['a negative number', b64({ ...f, s: -1 })],
    ['a huge number', b64({ ...f, t: 1e9 })], ['not a whole number', b64({ ...f, c: 1.5 })], ['markup in a name', b64({ ...f, sg: { ...f.sg, n: '<script>x</script>' } })],
    ['a long name', b64({ ...f, sc: { ...f.sc, n: 'x'.repeat(41) } })], ['four trophies listed', b64({ ...f, tw: ['a', 'b', 'c', 'd'] })],
    ['a link in a name', b64({ ...f, cl: ['https://evil.example'] })], ['an array', b64([1, 2])], ['a fee too big', b64({ ...f, sg: { ...f.sg, f: 1e12 } })],
  ]) assert.equal(decodeFigures(bad), null, why);
});

test('the PNG: 1200 x 630, the player\'s card for good figures, the plain card for anything else', async () => {
  const f = cardFigures(SUMMARY, 'en');
  const card = await renderCard(f), plain = await renderCard(null);
  assert.deepEqual(pngSize(card), { png: true, w: 1200, h: 630 });
  assert.deepEqual(pngSize(plain), { png: true, w: 1200, h: 630 });
  assert.notDeepEqual(card, plain);
});

async function serve(opts = {}) {
  const link = createYearLink({ site: () => 'https://cm0102.app', ...opts });
  const server = http.createServer((req, res) => { const url = new URL(req.url, 'http://x'); link.handle(req, res, url).then((mine) => { if (!mine) { res.writeHead(404); res.end(); } }); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { get: (path, ua = FB) => fetch(`${base}${path}`, { redirect: 'manual', headers: { 'user-agent': ua } }), close: () => server.close() };
}

test('the page: the preview\'s tags for the apps\' bots, the picture of this card; a person goes on to the game', async () => {
  const s = await serve();
  try {
    const d = encodeFigures(cardFigures(SUMMARY, 'fr'));
    let r = await s.get(`/y/2026?d=${d}`);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.match(html, new RegExp(`<meta property="og:image" content="https://cm0102\\.app/y/2026\\.png\\?d=${d}">`));
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:title" content="Mon 2026 dans CM">/, 'in the card\'s language');
    assert.match(html, /<meta property="og:description" content="3 saisons terminées · 3 trophées gagnés\./);
    for (const ua of ['Twitterbot/1.0', 'WhatsApp/2.23.20.0 A']) assert.equal((await s.get(`/y/2026?d=${d}`, ua)).status, 200, ua);
    r = await s.get(`/y/2026?d=${d}`, CHROME);
    assert.deepEqual([r.status, r.headers.get('location')], [302, '/'], 'a person: to the game');
    r = await s.get('/y/2026?d=%3Cscript%3E');
    const plain = await r.text();
    assert.match(plain, /<meta property="og:image" content="https:\/\/cm0102\.app\/y\/2026\.png">/, 'a bad d: the plain card, and the bad d nowhere');
    assert.doesNotMatch(plain, /<script|%3C/i);
    assert.equal((await s.get('/y/2025')).status, 404);
    assert.equal((await fetch((await s.get('/y/2026')).url, { method: 'POST' }).catch(() => ({ status: 0 }))).status !== 200, true);
  } finally { s.close(); }
});

test('the picture route: cached, rate-limited per address, and the plain card without the canvas module', async () => {
  let drawn = 0;
  const DEFAULT = Buffer.from('default');
  let t = 0;
  const s = await serve({ render: async () => { drawn++; return Buffer.from(`card-${drawn}`); }, defaultPng: DEFAULT, now: () => t });
  try {
    const d = encodeFigures(cardFigures(SUMMARY, 'en'));
    const a = await s.get(`/y/2026.png?d=${d}`);
    assert.deepEqual([a.status, a.headers.get('content-type'), await a.text()], [200, 'image/png', 'card-1']);
    assert.equal(await (await s.get(`/y/2026.png?d=${d}`)).text(), 'card-1', 'the second ask: the cache');
    for (let i = 0; i < 40; i++) await s.get(`/y/2026.png?d=${encodeFigures({ ...cardFigures(SUMMARY, 'en'), s: i + 10 })}`);
    assert.equal(drawn, 30, 'at most 30 drawings a minute from one address');
    assert.equal(await (await s.get(`/y/2026.png?d=${encodeFigures({ ...cardFigures(SUMMARY, 'en'), s: 999 })}`)).text(), 'default', 'over the rate: the plain card');
    t += 60000;
    assert.equal(await (await s.get(`/y/2026.png?d=${encodeFigures({ ...cardFigures(SUMMARY, 'en'), s: 998 })}`)).text(), 'card-31', 'a minute later: drawn again');
  } finally { s.close(); }
  const none = await serve({ render: async () => null, defaultPng: DEFAULT });
  try {
    const r = await none.get(`/y/2026.png?d=${encodeFigures(cardFigures(SUMMARY, 'en'))}`);
    assert.deepEqual([r.status, await r.text()], [200, 'default'], 'no canvas module: the plain card from the file, the site goes on');
  } finally { none.close(); }
});

test('the site: /y/2026 through createApp, with no store and no accounts', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createApp } = await import('../server.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-yearlink-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  const server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'),
    yearLink: createYearLink({ site: () => 'https://cm0102.app' }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const d = encodeFigures(cardFigures(SUMMARY, 'en'));
    const page = await fetch(`${base}/y/2026?d=${d}`, { headers: { 'user-agent': FB } });
    assert.match(await page.text(), /og:image/);
    const png = await fetch(`${base}/y/2026.png?d=${d}`);
    assert.deepEqual(pngSize(Buffer.from(await png.arrayBuffer())), { png: true, w: 1200, h: 630 });
    assert.equal((await fetch(`${base}/y/nope`)).status, 404);
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});
