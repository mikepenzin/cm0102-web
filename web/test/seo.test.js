// The page's face for search engines and AI assistants: head tags, the JSON-LD, the About text, robots, sitemap, llms.txt.
// Run: cd web && node --test test/seo.test.js
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, PAGE_FILES } from '../server.mjs';

const HERE = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(HERE, f), 'utf8');
const index = read('index.html');
const head = index.slice(0, index.indexOf('</head>'));
const meta = (re) => re.exec(head)?.[1];
const LANGS = ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv'];
const PAGES = ['pricing', 'privacy', 'terms', 'refunds', 'draw-rules', 'source'];
let tmp, server, base;

before(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'cm0102-seo-'));
  mkdirSync(join(tmp, 'game')); mkdirSync(join(tmp, 'build'));
  writeFileSync(join(tmp, 'manifest.tsv'), '# sha256\tsize\tpath\n');
  server = createApp({ gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv') });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { server.close(); rmSync(tmp, { recursive: true, force: true }); });

test('index.html head: a branded title, a description, a canonical link, Open Graph, Twitter card, theme colour', () => {
  const title = meta(/<title>([^<]*)<\/title>/);
  assert.ok(title.startsWith('CM 01/02'), 'the brand first');
  assert.match(title, /Championship Manager 01\/02/);
  assert.ok(title.length <= 70, `title ${title.length} characters`);
  const desc = meta(/<meta name="description" content="([^"]*)"/);
  assert.ok(desc.length >= 120 && desc.length <= 170, `description ${desc.length} characters`);
  assert.equal(meta(/<link rel="canonical" href="([^"]*)"/), 'https://cm0102.app/');
  for (const p of ['og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:width', 'og:image:height'])
    assert.ok(meta(new RegExp(`<meta property="${p}" content="([^"]*)"`)), p);
  assert.equal(meta(/property="og:image" content="([^"]*)"/), 'https://cm0102.app/og-image.png');
  for (const p of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image'])
    assert.ok(meta(new RegExp(`<meta name="${p}" content="([^"]*)"`)), p);
  assert.ok(meta(/<meta name="theme-color" content="([^"]*)"/));
});

test('og-image.png is 1200x630 and small', () => {
  const png = readFileSync(join(HERE, 'og-image.png'));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 300000);
});

test('the other pages have a description and a canonical link', () => {
  for (const p of PAGES) {
    const h = read(`${p}.html`);
    assert.match(h, /<meta name="description" content="[^"]{40,}"/, p);
    assert.ok(h.includes(`<link rel="canonical" href="https://cm0102.app/${p}">`), p);
  }
});

test('JSON-LD: one block, valid, a free WebApplication in ten languages and a FAQPage', () => {
  const blocks = [...index.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1);
  const g = JSON.parse(blocks[0][1]);
  assert.equal(g['@context'], 'https://schema.org');
  const app = g['@graph'].find((n) => [].concat(n['@type']).includes('WebApplication'));
  for (const k of ['name', 'url', 'description', 'image', 'applicationCategory', 'operatingSystem', 'offers', 'inLanguage', 'author', 'publisher'])
    assert.ok(app[k], k);
  assert.equal(app.applicationCategory, 'GameApplication');
  assert.equal(app.operatingSystem, 'Any (web browser)');
  assert.equal(app.offers.price, '0');
  assert.deepEqual(app.inLanguage, LANGS);
  assert.equal(app.author.name, 'Mike Penzin');
  assert.equal(app.publisher.name, 'Mike Penzin');
  const faq = g['@graph'].find((n) => n['@type'] === 'FAQPage');
  assert.ok(faq.mainEntity.length >= 5 && faq.mainEntity.length <= 7);
  for (const q of faq.mainEntity) {
    assert.equal(q['@type'], 'Question');
    assert.ok(q.name && q.acceptedAnswer?.text);
    // The visible FAQ has the same question and answer (data-t text, so the same English).
    assert.ok(index.includes(`<h3 data-t>${q.name}</h3>`), `visible question: ${q.name}`);
    assert.ok(index.includes(`<p data-t>${q.acceptedAnswer.text}</p>`), `visible answer: ${q.name}`);
  }
});

test('About: one h1 in the static html, paragraphs, a fan project and never official', () => {
  assert.equal((index.match(/<h1[ >]/g) ?? []).length, 1);
  const about = /<section id="about"[\s\S]*?<\/section>/.exec(index)[0];
  assert.match(about, /<h1 /);
  assert.ok((about.match(/<p data-t>/g) ?? []).length >= 3);
  assert.match(about, /unofficial fan project/);
  assert.doesNotMatch(about.replace(/not official|unofficial|Is it official\?/g, ''), /\bofficial\b/);
  assert.match(about, /Bosman Edition/);
});

test('robots.txt, sitemap.xml, llms.txt and og-image.png are page files, served with the right types', async () => {
  for (const f of ['robots.txt', 'sitemap.xml', 'llms.txt', 'og-image.png']) assert.ok(PAGE_FILES.includes(f), f);
  const want = { '/robots.txt': 'text/plain', '/sitemap.xml': 'application/xml', '/llms.txt': 'text/plain', '/og-image.png': 'image/png' };
  for (const [path, type] of Object.entries(want)) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
    assert.ok(r.headers.get('content-type').startsWith(type), `${path}: ${r.headers.get('content-type')}`);
  }
});

test('robots.txt allows all but /api/ and /admin and names the sitemap; the sitemap lists the six pages', async () => {
  const robots = await (await fetch(`${base}/robots.txt`)).text();
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Disallow: \/api\/$/m);
  assert.match(robots, /^Disallow: \/admin$/m);
  assert.match(robots, /^Sitemap: https:\/\/cm0102\.app\/sitemap\.xml$/m);
  assert.doesNotMatch(robots, /^Disallow: \/$/m);
  const map = await (await fetch(`${base}/sitemap.xml`)).text();
  assert.deepEqual([...map.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]),
    ['', '/pricing', '/privacy', '/terms', '/refunds', '/draw-rules'].map((p) => `https://cm0102.app${p || '/'}`));
});

test('llms.txt: a summary with the price, the key pages and the FAQ facts, and no claim to be official', () => {
  const t = read('llms.txt');
  assert.match(t, /^# CM 01\/02 in the Browser/);
  assert.match(t, /free/i);
  for (const p of ['/pricing', '/privacy', '/terms', '/refunds']) assert.ok(t.includes(`https://cm0102.app${p}`), p);
  assert.match(t, /unofficial fan project/);
  assert.match(t, /Mike Penzin/);
  assert.match(t, /Ten:/);
});

test('the crawler files stay out of the offline shell', async () => {
  const files = await (await fetch(`${base}/files.json`)).json();
  for (const f of ['/robots.txt', '/sitemap.xml', '/llms.txt', '/og-image.png']) assert.equal((files.shell ?? []).includes(f), false, f);
});

// C194: the start box stays centred on a computer; About is the second row, below the overlay's height (web/test/seo-check.mjs measures it).
test('the About row never shrinks the first row: the overlay grid is minmax(100%, auto) auto', () => {
  assert.match(index, /#overlay:has\(> #about\) \{ grid-template-rows: minmax\(100%, auto\) auto; \}/);
});

// C195: joining is free, hosting is part of Membership (onlinepass.mjs): the FAQ, the JSON-LD, About and llms.txt say so.
test('what is said about online play follows the gate: anyone joins, hosting is Membership', () => {
  const g = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(index)[1]);
  const faq = g['@graph'].find((n) => n['@type'] === 'FAQPage').mainEntity;
  const online = faq.find((q) => /online/.test(q.name)).acceptedAnswer.text;
  assert.match(online, /join/i);
  assert.match(online, /Hosting a game is part of Membership/);
  assert.doesNotMatch(online, /^Yes\. Host a game/);
  assert.match(faq.find((q) => /free/.test(q.name)).acceptedAnswer.text, /hosting/i, 'the Membership list names hosting');
  const about = /<section id="about"[\s\S]*?<\/section>/.exec(index)[0];
  assert.match(about, /hosting a game is part of Membership/);
  assert.doesNotMatch(about, /play online with friends/);
  const llms = read('llms.txt');
  assert.match(llms, /Hosting a game is part of Membership/);
  assert.doesNotMatch(llms, /^- Online play: play with friends by sharing/m);
});

test('the IndexNow key is served as text/plain with the key as its body; the script builds the body from sitemap.xml', async () => {
  const { KEY, body } = await import('../deploy/indexnow.mjs');
  assert.match(KEY, /^[0-9a-f]{32}$/);
  const r = await fetch(`${base}/${KEY}.txt`);
  assert.equal(r.status, 200);
  assert.ok(r.headers.get('content-type').startsWith('text/plain'));
  assert.equal(await r.text(), KEY);
  const { readFileSync } = await import('node:fs');
  const b = body(readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8'));
  assert.deepEqual(b, { host: 'cm0102.app', key: KEY, keyLocation: `https://cm0102.app/${KEY}.txt`,
    urlList: ['', '/pricing', '/privacy', '/terms', '/refunds', '/draw-rules'].map((p) => `https://cm0102.app${p || '/'}`) });
});

test('every sitemap URL has a valid <lastmod> (YYYY-MM-DD) that is not in the future', () => {
  const xml = readFileSync(new URL('../sitemap.xml', import.meta.url), 'utf8');
  const urls = [...xml.matchAll(/<url>(.*?)<\/url>/g)].map((m) => m[1]);
  assert.equal(urls.length, 6);
  const today = new Date().toISOString().slice(0, 10);
  for (const u of urls) {
    const d = u.match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
    assert.ok(d, `lastmod in ${u}`);
    assert.equal(new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10), d, `${d} is a real date`);
    assert.ok(d <= today, `${d} is in the future`);
  }
});

// 18 Dec 2026: on a reload the static About showed alone at the top of the overlay while the page said "Loading…", then the
// start box replaced it. About is hidden only in the loading states (C204: it stays under every other box), and in the served
// HTML it stays visible unless the page's script is running (html.js), so a crawler without scripts reads it.
test('About is hidden only while loading, and stays in the served HTML', () => {
  assert.match(index, /<script>document\.documentElement\.classList\.add\('js'\)<\/script>/);
  assert.match(index, /html\.js #overlay:not\(:has\(> \.box\)\) > #about, #overlay > \.box:not\(:has\(p\)\):has\(\.spin, #bar-fill\) ~ #about \{ visibility: hidden; \}/);
  assert.doesNotMatch(index, /#about \{[^}]*display: none/);
  assert.match(index, /<section id="about"/);
});

test('About and Help say whose the Bosman Edition is, that this site is separate, and link the source and the licence (27 December 2026)', () => {
  const part = (from, to) => index.slice(index.indexOf(from), index.indexOf(to, index.indexOf(from)));
  for (const [name, html] of [['About', part('<section id="about"', '</section>')], ['Help', part('<dialog id="help"', '</dialog>')]]) {
    const credit = /<p[^>]* data-credit data-t-html>([^\n]*)<\/p>\n\s*<p[^>]* data-licence data-t-html>([^\n]*)<\/p>/.exec(html);
    assert.ok(credit, `${name}: the credit, then the licence`);
    assert.equal(credit[1], 'Built on the <a href="https://maxevans60.github.io/cm0102-bosman-edition/" target="_blank" rel="noopener">Bosman Edition</a>, which is made by Max Evans. '
      + 'This site is a separate project: Max Evans does not run, support or endorse it.', name);
    assert.equal(credit[2], 'The program is free software under the GNU General Public License, version 3: '
      + '<a href="/source" target="_blank" rel="noopener">source code</a>, <a href="/licence" target="_blank" rel="noopener">licence</a>.', name);
  }
  assert.doesNotMatch(index + read('llms.txt'), /in its Bosman Edition|\(the Bosman Edition\)/, 'the Bosman Edition is always named as Max Evans\'s');
  assert.match(read('llms.txt'), /Made by: the browser version by Mike Penzin, based on the Bosman Edition by Max Evans/);
});

test('/licence and /license are the repository\'s LICENSE (GPL-3.0), whole and unchanged', async () => {
  const licence = readFileSync(join(HERE, '..', 'LICENSE'));
  assert.match(licence.toString(), /GNU GENERAL PUBLIC LICENSE\s+Version 3/);
  for (const path of ['/licence', '/license']) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, path);
    assert.equal(r.headers.get('content-type'), 'text/plain; charset=utf-8');
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(licence), path);
  }
});

test('/source links to the commit that is served; without a known commit, to the repository\'s front page', async () => {
  const link = async (at) => {
    const html = await (await fetch(`${at}/source`)).text();
    assert.doesNotMatch(html, /\{\{/, 'every placeholder is filled');
    return /<a id="source" href="([^"]*)"/.exec(html)[1];
  };
  assert.equal(await link(base), 'https://github.com/mikepenzin/cm0102-web');
  const commit = '0123456789abcdef0123456789abcdef01234567';
  // The preview too, for a visitor who is not signed in.
  for (const channel of [null, 'preview']) {
    const s = createApp({ commit, channel, gameDir: join(tmp, 'game'), buildDir: join(tmp, 'build'), manifestPath: join(tmp, 'manifest.tsv') });
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    try {
      const at = `http://127.0.0.1:${s.address().port}`;
      assert.equal(await link(at), `https://github.com/mikepenzin/cm0102-web/tree/${commit}`);
      assert.equal((await fetch(`${at}/licence`)).status, 200);
    } finally { s.close(); }
  }
});

test('/source has the notices: both copyrights, the date of the changes, no warranty, what the licence does not cover, the parts by others', async () => {
  const html = (await (await fetch(`${base}/source`)).text()).replace(/\s+/g, ' ');
  for (const re of [/Copyright © 2026 Max Evans/, /Changes copyright © 2026 Mike Penzin, since 5 November 2026/, /no warranty/,
    /not the original game, its data, its logo or the Update Team databases, which belong to their owners/, /Max Evans does not run, support or endorse it/]) assert.match(html, re);
  const texts = await (await fetch(`${base}/third-party-licences.txt`)).text();
  for (const who of ['Emscripten authors', 'Rich Felker', 'Sam Lantinga', 'Adrien Descamps', 'LLVM Exceptions', 'Joyent']) assert.ok(texts.includes(who), who);
});
