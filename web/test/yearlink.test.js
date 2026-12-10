// The link of a shared year card (yearlink.mjs, yearcardart.js): the figures in the link, checked field by field; the
// preview page for the apps' bots, a person sent on to the game; the card as a 1200 x 630 PNG, cached, rate-limited,
// and the plain card for anything else or without the canvas module. Nothing is stored.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { cardFigures, decodeFigures, encodeFigures, MAX_D } from '../yearcardart.js';
import { createYearLink, linkTag, renderCard } from '../yearlink.mjs';

const SUMMARY = { careers: 1, seasons: 3, running: 0, clubs: ['Juventus', 'Watford'], trophies: [{ compName: 'Serie A' }, { compName: 'Serie A' }, { compName: 'Coppa Italia' }],
  signing: { name: 'Gianluigi Buffon', fee: 32000000, clubName: 'Juventus' }, scorer: { name: 'Alessandro Del Piero', goals: 27, clubName: 'Juventus', year: 2003 } };
const FB = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';
const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const pngSize = (b) => ({ png: b.subarray(1, 4).toString() === 'PNG', w: b.readUInt32BE(16), h: b.readUInt32BE(20) });

test('the figures: what the card shows, through the link and back; anything else is refused', () => {
  const f = cardFigures(SUMMARY, 'de');
  assert.deepEqual(f, { y: 2026, l: 'de', s: 3, t: 3, c: 2, tw: ['Serie A', 'Coppa Italia'], tx: 0, sg: { n: 'Gianluigi Buffon', f: 32000000, c: 'Juventus' },
    sc: { n: 'Alessandro Del Piero', g: 27, c: 'Juventus', y: 2003 }, cl: ['Juventus', 'Watford'], w: 0, bw: null, mt: null });
  const d = encodeFigures(f);
  assert.match(d, /^[A-Za-z0-9_-]+$/, 'url-safe');
  assert.deepEqual(decodeFigures(d), f);
  assert.equal(decodeFigures(encodeFigures(cardFigures({ ...SUMMARY, clubs: ['Bayern München'] }, 'xx'))).l, 'en', 'an unknown language: English');
  for (const [why, bad] of [
    ['empty', ''], ['not base64url', 'a+b/c='], ['too long', 'A'.repeat(1601)], ['not JSON', Buffer.from('nope').toString('base64url')],
    ['another year', b64({ ...f, y: 2025 })], ['another language', b64({ ...f, l: 'xx' })], ['a negative number', b64({ ...f, s: -1 })],
    ['a huge number', b64({ ...f, t: 1e9 })], ['not a whole number', b64({ ...f, c: 1.5 })], ['markup in a name', b64({ ...f, sg: { ...f.sg, n: '<script>x</script>' } })],
    ['a long name', b64({ ...f, sc: { ...f.sc, n: 'x'.repeat(41) } })], ['four trophies listed', b64({ ...f, tw: ['a', 'b', 'c', 'd'] })],
    ['a link in a name', b64({ ...f, cl: ['https://evil.example'] })], ['an array', b64([1, 2])], ['a fee too big', b64({ ...f, sg: { ...f.sg, f: 1e12 } })],
  ]) assert.equal(decodeFigures(bad), null, why);
});

// The year story's summary (yearcard.js yearSummary): the card's new figures, wins, the biggest win and the type.
const STORY_SUMMARY = { ...SUMMARY, record: { p: 120, w: 81, d: 20, l: 19, gf: 250, ga: 90 },
  biggestWin: { us: 7, them: 0, opponent: 'Fiorentina', clubName: 'Juventus', year: 2002 }, type: 'winner' };

test('the story\'s figures: wins, the biggest win and the manager type, through the link and back; a bad one refused', () => {
  const f = cardFigures(STORY_SUMMARY, 'it');
  assert.deepEqual([f.w, f.bw, f.mt], [81, { u: 7, t: 0, o: 'Fiorentina', c: 'Juventus', y: 2002 }, 'winner']);
  assert.deepEqual(decodeFigures(encodeFigures(f)), f, 'nothing lost: the server draws what the page drew');
  const noOpp = cardFigures({ ...STORY_SUMMARY, biggestWin: { ...STORY_SUMMARY.biggestWin, opponent: '' } }, 'en');
  assert.equal(noOpp.bw.o, null, 'a save with no opponent\'s name: none');
  assert.deepEqual(decodeFigures(encodeFigures(noOpp)), noOpp);
  for (const [why, bad] of [['a type not known', { ...f, mt: 'genius' }], ['a win that is not a win', { ...f, bw: { ...f.bw, u: 0, t: 1 } }],
    ['markup in the opponent', { ...f, bw: { ...f.bw, o: '<b>x</b>' } }], ['wins not a number', { ...f, w: 'many' }], ['a score too big', { ...f, bw: { ...f.bw, u: 1000 } }]]) {
    assert.equal(decodeFigures(b64(bad)), null, why);
  }
});

test('an old record (kept before the story, no w, bw or mt) still decodes, and draws with what it has', async () => {
  const old = cardFigures(SUMMARY, 'en');
  delete old.w; delete old.bw; delete old.mt;
  const back = decodeFigures(encodeFigures(old));
  assert.deepEqual(back, old);
  const png = await renderCard(back, { wide: false });
  assert.deepEqual(pngSize(png), { png: true, w: 1080, h: 1350 });
  assert.deepEqual(pngSize(await renderCard(back)), { png: true, w: 1200, h: 630 });
});

test('the longest figures a card can have fit the link (MAX_D) and the signing route\'s 4 KB', () => {
  const long = (c) => c.repeat(40);
  const s = { careers: 9, seasons: 9999, running: 0, clubs: ['Ä', 'B', 'C'].map(long), trophies: ['Ö', 'P', 'Q', 'R'].map((x) => ({ compName: long(x) })),
    signing: { name: long('É'), fee: 2e9, clubName: long('S') }, scorer: { name: long('Ñ'), goals: 999, clubName: long('T'), year: 2200 },
    record: { w: 9999 }, biggestWin: { us: 99, them: 0, opponent: long('Ü'), clubName: long('U'), year: 2200 }, type: 'attacker' };
  const f = cardFigures(s, 'pt');
  const d = encodeFigures(f);
  assert.ok(d.length <= MAX_D, `${d.length} characters`);
  assert.ok(Buffer.byteLength(JSON.stringify(f)) < 4096);
  assert.deepEqual(decodeFigures(d), f);
});

test('the PNG: the page\'s card and the server\'s are one drawing: the portrait the same picture from the same figures', async () => {
  const f = cardFigures(STORY_SUMMARY, 'en');
  const a = await renderCard(f, { wide: false }), b = await renderCard(decodeFigures(encodeFigures(f)), { wide: false });
  assert.deepEqual(pngSize(a), { png: true, w: 1080, h: 1350 });
  assert.ok(a.equals(b), 'the figures through the store draw the same picture');
});

test('the PNG: 1200 x 630, the player\'s card for good figures, the plain card for anything else', async () => {
  const f = cardFigures(SUMMARY, 'en');
  const card = await renderCard(f), plain = await renderCard(null);
  assert.deepEqual(pngSize(card), { png: true, w: 1200, h: 630 });
  assert.deepEqual(pngSize(plain), { png: true, w: 1200, h: 630 });
  assert.notDeepEqual(card, plain);
});

const SECRET = 's'.repeat(40);
// A signed query of figures f, as the signing route makes it.
const signed = (f, secret = SECRET) => { const d = encodeFigures(f); return `d=${d}&k=${linkTag(secret, d)}`; };
async function serve(opts = {}) {
  const link = createYearLink({ site: () => 'https://cm0102.app', secret: SECRET, ...opts });
  const server = http.createServer((req, res) => { const url = new URL(req.url, 'http://x'); link.handle(req, res, url).then((mine) => { if (!mine) { res.writeHead(404); res.end(); } }); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { link, get: (path, ua = FB) => fetch(`${base}${path}`, { redirect: 'manual', headers: { 'user-agent': ua } }),
    getFrom: (path, ip) => fetch(`${base}${path}`, { redirect: 'manual', headers: { 'user-agent': FB, 'fly-client-ip': ip } }),
    sign: (body, headers = {}) => fetch(`${base}/api/yearcard/link`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'x-cm': '1', ...headers } }),
    close: () => server.close() };
}

test('the page: the preview\'s tags for the apps\' bots, the picture of this card; a person goes on to the game', async () => {
  const s = await serve();
  try {
    const q = signed(cardFigures(SUMMARY, 'fr')), d = new URLSearchParams(q).get('d');
    let r = await s.get(`/y/2026?${q}`);
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.match(html, new RegExp(`<meta property="og:image" content="https://cm0102\\.app/y/2026\\.png\\?${q.replace('&', '&amp;')}">`));
    assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
    assert.match(html, /<meta property="og:image:width" content="1200">/);
    assert.match(html, /<meta property="og:title" content="Mon 2026 dans CM">/, 'in the card\'s language');
    assert.match(html, /<meta property="og:description" content="3 saisons terminées · 3 trophées gagnés\./);
    for (const ua of ['Twitterbot/1.0', 'WhatsApp/2.23.20.0 A']) assert.equal((await s.get(`/y/2026?${q}`, ua)).status, 200, ua);
    assert.ok(d);
    r = await s.get(`/y/2026?${q}`, CHROME);
    assert.deepEqual([r.status, r.headers.get('location')], [302, '/'], 'a person: to the game');
    r = await s.get('/y/2026?d=%3Cscript%3E');
    const plain = await r.text();
    assert.match(plain, /<meta property="og:image" content="https:\/\/cm0102\.app\/y\/2026\.png">/, 'a bad d: the plain card, and the bad d nowhere');
    assert.doesNotMatch(plain, /<script|%3C/i);
    assert.equal((await s.get('/y/2025')).status, 302, 'no such link: to the site');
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
    const a = await s.get(`/y/2026.png?${signed(cardFigures(SUMMARY, 'en'))}`);
    assert.deepEqual([a.status, a.headers.get('content-type'), await a.text()], [200, 'image/png', 'card-1']);
    assert.equal(await (await s.get(`/y/2026.png?${signed(cardFigures(SUMMARY, 'en'))}`)).text(), 'card-1', 'the second ask: the cache');
    for (let i = 0; i < 40; i++) await s.get(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: i + 10 })}`);
    assert.equal(drawn, 30, 'at most 30 drawings a minute from one address');
    assert.equal(await (await s.get(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 999 })}`)).text(), 'default', 'over the rate: the plain card');
    t += 60000;
    assert.equal(await (await s.get(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 998 })}`)).text(), 'card-31', 'a minute later: drawn again');
  } finally { s.close(); }
  const none = await serve({ render: async () => null, defaultPng: DEFAULT });
  try {
    const r = await none.get(`/y/2026.png?${signed(cardFigures(SUMMARY, 'en'))}`);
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
    yearLink: createYearLink({ site: () => 'https://cm0102.app', secret: SECRET, s3: memStore() }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const made = await fetch(`${base}/api/yearcard/link`, { method: 'POST', body: JSON.stringify(cardFigures(SUMMARY, 'en')), headers: { 'x-cm': '1' } });
    const id = (await made.json()).url.split('/').pop();
    const page = await fetch(`${base}/y/${id}`, { headers: { 'user-agent': FB } });
    assert.match(await page.text(), /og:image/);
    const png = await fetch(`${base}/y/${id}.png`);
    assert.deepEqual(pngSize(Buffer.from(await png.arrayBuffer())), { png: true, w: 1200, h: 630 });
    assert.equal((await fetch(`${base}/y/nope.png`)).status, 404);
    assert.equal((await fetch(`${base}/y/nope`, { redirect: 'manual' })).status, 302);
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});

test('the tag: only links the server signed show the player\'s card; a tampered or missing tag shows the plain card', async () => {
  const s = await serve();
  try {
    const url = `https://cm0102.app/y/2026?${signed(cardFigures(SUMMARY, 'en'))}`;
    assert.match(url, /^https:\/\/cm0102\.app\/y\/2026\?d=[A-Za-z0-9_-]+&k=[A-Za-z0-9_-]{22}$/);
    const p = new URLSearchParams(url.split('?')[1]), d = p.get('d'), k = p.get('k');
    const title = async (q) => /<meta property="og:image" content="[^"]*\?d=/.test(await (await s.get(`/y/2026?${q}`)).text());
    assert.equal(await title(`d=${d}&k=${k}`), true, 'good: the player\'s card');
    const other = encodeFigures({ ...cardFigures(SUMMARY, 'en'), sg: { n: 'Someone Else', f: 1, c: 'Other' } });
    assert.equal(await title(`d=${other}&k=${k}`), false, 'a tampered d');
    assert.equal(await title(`d=${d}&k=${k.slice(0, -1)}${k.endsWith('A') ? 'B' : 'A'}`), false, 'a tampered tag');
    assert.equal(await title(`d=${d}`), false, 'no tag');
    const png = async (q) => (await (await s.get(`/y/2026.png?${q}`)).arrayBuffer()).byteLength;
    assert.equal(await png(`d=${d}`), await png(''), 'no tag: the plain picture');
  } finally { s.close(); }
  const other = await serve({ secret: 't'.repeat(40) });
  try {
    const url = `https://cm0102.app/y/2026?${signed(cardFigures(SUMMARY, 'en'))}`;
    assert.equal(/\?d=/.test(await (await other.get(`/y/2026?${url.split('?')[1]}`)).text().then((h) => h.match(/og:image" content="([^"]*)"/)[1])), false, 'another secret: plain');
  } finally { other.close(); }
});

test('the signing route: only good figures, only from the page, a few a minute an address; nothing kept or logged', async () => {
  const logs = [];
  let t = 0;
  const s = await serve({ log: (x) => logs.push(x), now: () => t, s3: memStore() });
  try {
    assert.equal((await s.sign(cardFigures(SUMMARY, 'en'), { 'x-cm': '' })).status, 403, 'not from the page');
    assert.equal((await s.sign('not json')).status, 400);
    assert.equal((await s.sign({ ...cardFigures(SUMMARY, 'en'), sg: { n: '<b>', f: 1, c: 'x' } })).status, 400, 'a field the card would refuse');
    assert.equal((await s.sign('x'.repeat(5000))).status, 413, 'too big');
    let ok = 0, limited = 0;
    for (let i = 0; i < 25; i++) { const r = await s.sign({ ...cardFigures(SUMMARY, 'en'), s: i }); if (r.status === 200) ok++; else if (r.status === 429) limited++; }
    assert.deepEqual([ok, limited], [20, 5], '20 links a minute from one address');
    t += 60000;
    assert.equal((await s.sign(cardFigures(SUMMARY, 'en'))).status, 200, 'a minute later');
    assert.ok(logs.every((l) => !/Buffon|Juventus|Piero/.test(l)), 'no figures in the log');
  } finally { s.close(); }
  const none = await serve({ secret: null, s3: memStore() });
  try { assert.equal((await none.sign(cardFigures(SUMMARY, 'en'))).status, 503, 'no secret: no links'); } finally { none.close(); }
});

test('the links\' secret: CM_YEARCARD_SECRET (the same on the main site and the preview), else CM_SESSION_SECRET', async () => {
  const { yearLinkSecret } = await import('../yearlink.mjs');
  assert.equal(yearLinkSecret({ CM_YEARCARD_SECRET: 'card', CM_SESSION_SECRET: 'session' }), 'card');
  assert.equal(yearLinkSecret({ CM_SESSION_SECRET: 'session' }), 'session', 'not set yet: nothing breaks');
  assert.equal(yearLinkSecret({ CM_YEARCARD_SECRET: '', CM_SESSION_SECRET: 'session' }), 'session');
  assert.equal(yearLinkSecret({}), null);
  // A link made on one app holds on the other when both have the same CM_YEARCARD_SECRET, whatever their session secrets.
  const main = yearLinkSecret({ CM_YEARCARD_SECRET: 'shared', CM_SESSION_SECRET: 'a'.repeat(40) });
  const preview = yearLinkSecret({ CM_YEARCARD_SECRET: 'shared', CM_SESSION_SECRET: 'b'.repeat(40) });
  assert.equal(linkTag(main, 'abc'), linkTag(preview, 'abc'));
});

// Review C87: the renderer bounded for a machine of 512 MB and one shared CPU.
test('C87: the cache holds at most 24 MB of pictures, oldest out first', async () => {
  let t = 0, n = 0;
  const s = await serve({ render: async () => Buffer.alloc(1 << 20, n++), defaultPng: Buffer.from('default'), now: () => t });
  try {
    for (let i = 0; i < 40; i++) { t += 61000; await s.getFrom(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: i })}`, `10.0.0.${i}`); }
    const st = s.link.stats();
    assert.ok(st.cacheBytes <= 24 << 20 && st.cacheBytes >= 20 << 20, `${st.cacheBytes} bytes in ${st.cacheEntries}`);
  } finally { s.close(); }
});

test('C87: one drawing at a time; a global cap a minute, then the plain card', async () => {
  let running = 0, most = 0, drawn = 0;
  const s = await serve({ render: async () => { running++; most = Math.max(most, running); await new Promise((r) => setTimeout(r, 15)); running--; drawn++; return Buffer.from('card'); },
    defaultPng: Buffer.from('default') });
  try {
    await Promise.all([0, 1, 2, 3].map((i) => s.getFrom(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 100 + i })}`, `10.1.0.${i}`)));
    assert.equal(most, 1, 'never two at once');
    const answers = [];
    for (let i = 0; i < 130; i++) answers.push(await (await s.getFrom(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 200 + i })}`, `10.2.${i}.1`)).text());
    assert.equal(drawn, 120, 'at most 120 drawings a minute in all, whatever the addresses');
    assert.equal(answers.filter((a) => a === 'default').length, 14);
  } finally { s.close(); }
});

test('C87: an IPv6 /64 counts as one address; the addresses are pruned by age, not cleared whole', async () => {
  let t = 0, drawn = 0;
  const s = await serve({ render: async () => { drawn++; return Buffer.from('card'); }, defaultPng: Buffer.from('default'), now: () => t });
  try {
    for (let i = 0; i < 40; i++) await s.getFrom(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 300 + i })}`, `2001:db8:1:2::${(i + 1).toString(16)}`);
    assert.equal(drawn, 30, 'one /64: one limit of 30');
    await s.getFrom(`/y/2026.png?${signed({ ...cardFigures(SUMMARY, 'en'), s: 400 })}`, '2001:db8:1:3::1');
    assert.equal(drawn, 31, 'another /64: its own');
    assert.equal(s.link.keyOf('::ffff:10.9.8.7'), '10.9.8.7', 'an IPv4 in IPv6 form: the IPv4');
    assert.equal(s.link.keyOf('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), s.link.keyOf('2001:db8:1:2::5'));
    t += 61000;
    for (let i = 0; i < 6000; i++) s.link.note(`10.3.${i >> 8}.${i & 255}`);
    const st = s.link.stats();
    assert.ok(st.addresses <= 5001 && st.addresses >= 4000, `the old ones pruned first, the recent kept: ${st.addresses}`);
  } finally { s.close(); }
});

test('C87: 120 real drawings in a row stay within the machine\'s memory (encode, not toBuffer)', async () => {
  await renderCard(cardFigures(SUMMARY, 'en'));                     // the module and the font loaded first
  const before = process.memoryUsage().rss;
  for (let i = 0; i < 120; i++) await renderCard({ ...cardFigures(SUMMARY, 'en'), s: i });
  const grown = (process.memoryUsage().rss - before) / 1048576;
  assert.ok(grown < 150, `rss grew ${grown.toFixed(0)} MB over 120 drawings (the machine has 512 MB)`);
});

// Short links (the owner, 10 December 2026): /y/<id>, the figures kept in the store 90 days, then deleted.
// A store as s3.mjs's, in memory: { key: { body, modified, etag } }; each write a new ETag, a DELETE with ifMatch only
// at that ETag (false otherwise: the store's 412).
function memStore() {
  const objects = new Map();
  let n = 0;
  return { objects,
    getBuffer: async (k) => objects.get(k)?.body ?? null,
    put: async (k, b) => { objects.set(k, { body: Buffer.from(b), modified: new Date(memStore.now ?? Date.now()).toISOString(), etag: `"e${++n}"` }); return true; },
    list: async (p) => [...objects].filter(([k]) => k.startsWith(p)).map(([key, o]) => ({ key, size: o.body.length, etag: o.etag, modified: o.modified })),
    delete: async (k, { ifMatch = null } = {}) => {
      if (ifMatch && objects.has(k) && objects.get(k).etag !== ifMatch) return false;
      objects.delete(k); return true;
    } };
}
const DAY = 86400000;

test('short links: the figures kept under a short id (no account, no address), the same figures the same id; the bots\' page and the picture', async () => {
  let t = Date.parse('2026-12-21T10:00:00Z');
  memStore.now = t;
  const store = memStore(), logs = [];
  const s = await serve({ s3: store, now: () => t, log: (x) => logs.push(x), render: async (f) => Buffer.from(`card-${f.s}`) });
  try {
    const r = await s.sign(cardFigures(SUMMARY, 'en'), { 'fly-client-ip': '203.0.113.9' });
    const { url } = await r.json();
    assert.match(url, /^https:\/\/cm0102\.app\/y\/[A-Za-z0-9_-]{11}$/, 'a short link: 11 url-safe characters (66 bits)');
    const id = url.split('/').pop();
    assert.deepEqual([...store.objects.keys()], [`yearcards/${id}.json`]);
    const rec = JSON.parse(store.objects.get(`yearcards/${id}.json`).body);
    assert.deepEqual(Object.keys(rec).sort(), ['at', 'f'], 'the figures and the day: nothing else');
    assert.deepEqual(rec.f, cardFigures(SUMMARY, 'en'));
    assert.doesNotMatch(JSON.stringify(rec), /203\.0\.113|cookie|sub|email/i, 'no address, no account');
    assert.ok(logs.every((l) => !/Buffon|Juventus/.test(l)));
    assert.equal((await (await s.sign(cardFigures(SUMMARY, 'en'))).json()).url, url, 'the same figures: the same id');
    assert.notEqual((await (await s.sign({ ...cardFigures(SUMMARY, 'en'), s: 9 })).json()).url, url, 'other figures: another id');
    const page = await (await s.get(`/y/${id}`)).text();
    assert.match(page, new RegExp(`<meta property="og:image" content="https://cm0102\\.app/y/${id}\\.png">`));
    assert.match(page, new RegExp(`<meta property="og:url" content="https://cm0102\\.app/y/${id}">`));
    assert.match(page, /<meta property="og:description" content="3 seasons finished/);
    const person = await s.get(`/y/${id}`, CHROME);
    assert.deepEqual([person.status, person.headers.get('location')], [302, '/']);
    const png = await s.get(`/y/${id}.png`);
    assert.deepEqual([png.status, await png.text()], [200, 'card-3']);
  } finally { s.close(); }
});

test('short links: unknown or older than 90 days → to the site for everyone (302 /), and the picture 404; the sweep deletes them', async () => {
  let t = Date.parse('2026-12-21T10:00:00Z');
  memStore.now = t;
  const store = memStore();
  const s = await serve({ s3: store, now: () => t, render: async () => Buffer.from('card') });
  try {
    const { url } = await (await s.sign(cardFigures(SUMMARY, 'en'))).json();
    const id = url.split('/').pop();
    for (const [what, path] of [['unknown', '/y/AAAAAAAAAAA'], ['not an id', '/y/<b>']]) {
      for (const ua of [FB, CHROME]) {
        const r = await s.get(path, ua);
        assert.deepEqual([r.status, r.headers.get('location')], [302, '/'], `${what}, ${ua === FB ? 'a bot' : 'a person'}: to the site`);
      }
    }
    assert.equal((await s.get('/y/AAAAAAAAAAA.png')).status, 404);
    t += 89 * DAY;
    assert.equal((await s.get(`/y/${id}`)).status, 200, '89 days: still there');
    t += 2 * DAY;
    assert.deepEqual([(await s.get(`/y/${id}`)).status, (await s.get(`/y/${id}.png`)).status], [302, 404], '91 days: gone, even before the sweep');
    memStore.now = t;
    const { url: fresh } = await (await s.sign({ ...cardFigures(SUMMARY, 'en'), s: 7 })).json();
    assert.deepEqual(await s.link.sweep(), { deleted: 1 }, 'the sweep deletes what is older than 90 days');
    assert.deepEqual([...store.objects.keys()], [`yearcards/${fresh.split('/').pop()}.json`], 'and keeps the rest');
  } finally { s.close(); }
});

test('short links: the signing route\'s limits hold; without a store, no short links (503) and the old signed links still work', async () => {
  const store = memStore();
  let t = 0;
  const s = await serve({ s3: store, now: () => t });
  try {
    let ok = 0, limited = 0;
    for (let i = 0; i < 25; i++) { const r = await s.sign({ ...cardFigures(SUMMARY, 'en'), s: i }); if (r.status === 200) ok++; else if (r.status === 429) limited++; }
    assert.deepEqual([ok, limited], [20, 5]);
    assert.equal(store.objects.size, 20, 'nothing stored over the limit');
    assert.equal((await s.sign({ ...cardFigures(SUMMARY, 'en'), sg: { n: '<b>', f: 1, c: 'x' } })).status, 400);
  } finally { s.close(); }
  const none = await serve({ s3: null });
  try {
    assert.equal((await none.sign(cardFigures(SUMMARY, 'en'))).status, 503, 'no store: no short links');
    const html = await (await none.get(`/y/2026?${signed(cardFigures(SUMMARY, 'en'))}`)).text();
    assert.match(html, /og:image" content="[^"]*\/y\/2026\.png\?d=/, 'a signed link made on the preview before: still the player\'s card');
  } finally { none.close(); }
});

test('C91: unknown ids cost a store read only within the address\'s budget (60 a minute)', async () => {
  const store = memStore();
  let reads = 0;
  const get = store.getBuffer;
  store.getBuffer = async (k) => { reads++; return get(k); };
  let t = 0;
  const s = await serve({ s3: store, now: () => t });
  try {
    const id = (i) => `R${String(i).padStart(10, '0')}`;
    for (let i = 0; i < 61; i++) await s.getFrom(`/y/${id(i)}`, '198.51.100.7');
    assert.equal(reads, 60, 'the 61st unknown id from one address: no store read');
    const r = await s.getFrom(`/y/${id(99)}.png`, '198.51.100.7');
    assert.equal(r.status, 404, 'over the budget: what an unknown id gets');
    await s.getFrom(`/y/${id(100)}`, '198.51.100.8');
    assert.equal(reads, 61, 'another address: its own budget');
    t += 61000;
    await s.getFrom(`/y/${id(101)}`, '198.51.100.7');
    assert.equal(reads, 62, 'a minute later: read again');
  } finally { s.close(); }
});

test('the sweep keeps a record whose time it cannot read (fail-safe)', async () => {
  const store = memStore();
  store.objects.set('yearcards/AAAAAAAAAAA.json', { body: Buffer.from('{}'), modified: 'not a date' });
  store.objects.set('yearcards/BBBBBBBBBBB.json', { body: Buffer.from('{}'), modified: '2020-01-01T00:00:00.000Z' });
  const s = await serve({ s3: store, now: () => Date.parse('2026-12-21T00:00:00Z') });
  try {
    assert.deepEqual(await s.link.sweep(), { deleted: 1 });
    assert.deepEqual([...store.objects.keys()], ['yearcards/AAAAAAAAAAA.json']);
  } finally { s.close(); }
});

test('the sweep deletes only the version it listed: a card reopened between the list and the delete keeps its link', async () => {
  let t = Date.parse('2026-12-21T10:00:00Z');
  memStore.now = t;
  const store = memStore();
  const s = await serve({ s3: store, now: () => t, render: async () => Buffer.from('card') });
  try {
    const figures = cardFigures(SUMMARY, 'en');
    const { url } = await (await s.sign(figures)).json();
    const id = url.split('/').pop();
    t += 91 * DAY;
    memStore.now = t;
    // The player opens the same card again just after the sweep listed the record (old) and before its DELETE.
    const del = store.delete;
    let reopened = false;
    store.delete = async (k, opts) => {
      if (!reopened) { reopened = true; assert.equal((await (await s.sign(figures)).json()).url, url, 'the same figures: the same link'); }
      return del(k, opts);
    };
    assert.deepEqual(await s.link.sweep(), { deleted: 0 }, 'the record changed after the listing: kept, no error');
    assert.ok(reopened);
    assert.ok(store.objects.has(`yearcards/${id}.json`), 'the refreshed record stays');
    assert.equal((await s.get(`/y/${id}`)).status, 200, 'and the link still works');
    t += 89 * DAY;
    assert.equal((await s.get(`/y/${id}`)).status, 200, '89 days after the reopen: still there');
    t += 2 * DAY;
    memStore.now = t;
    store.delete = del;
    assert.deepEqual(await s.link.sweep(), { deleted: 1 }, 'unchanged and old: deleted at the next sweep');
  } finally { s.close(); }
});

test('C90: the preview serves its short links to bots and people without a sign-in (the link names the preview)', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createApp } = await import('../server.mjs');
  const tmp = mkdtempSync(join(tmpdir(), 'cm0102-yearlink-preview-'));
  mkdirSync(join(tmp, 'game'));
  writeFileSync(join(tmp, 'manifest.tsv'), '');
  const store = memStore();
  const server = createApp({ channel: 'preview', gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv'),
    yearLink: createYearLink({ site: () => 'https://preview.cm0102.app', secret: SECRET, s3: store, render: async () => Buffer.from('card') }) });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const { url } = await (await fetch(`${base}/api/yearcard/link`, { method: 'POST', body: JSON.stringify(cardFigures(SUMMARY, 'en')), headers: { 'x-cm': '1' } })).json();
    assert.match(url, /^https:\/\/preview\.cm0102\.app\/y\/[A-Za-z0-9_-]{11}$/);
    const id = url.split('/').pop();
    const bot = await fetch(`${base}/y/${id}`, { headers: { 'user-agent': FB } });
    assert.equal(bot.status, 200, 'a bot, signed out');
    assert.match(await bot.text(), new RegExp(`og:image" content="https://preview\\.cm0102\\.app/y/${id}\\.png"`));
    assert.equal((await fetch(`${base}/y/${id}.png`)).status, 200, 'the picture, signed out');
    const person = await fetch(`${base}/y/${id}`, { redirect: 'manual', headers: { 'user-agent': CHROME } });
    assert.deepEqual([person.status, person.headers.get('location')], [302, '/'], 'a person: to the preview\'s start (its own box for who it is for)');
  } finally { server.close(); rmSync(tmp, { recursive: true, force: true }); }
});
