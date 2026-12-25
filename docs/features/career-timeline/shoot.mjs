// The pictures of the mockup beside it: NODE_PATH=$(npm root -g) node docs/features/career-timeline/shoot.mjs (pdftoppm for the PDF's pages).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url)), WEB = join(HERE, '../../../web');
const { chromium } = createRequire(import.meta.url)('playwright');
const type = (p) => (/\.m?js$/.test(p) ? 'text/javascript' : /\.html$/.test(p) ? 'text/html' : 'application/octet-stream');
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  try { const body = readFileSync(path === '/mockup.html' ? join(HERE, 'mockup.html') : join(WEB, path)); res.writeHead(200, { 'Content-Type': type(path) }); res.end(body); } catch { res.writeHead(404); res.end(); }
}).listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch(), url = `http://127.0.0.1:${server.address().port}/mockup.html`;
  for (const [name, viewport] of [['computer', { width: 860, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: name === 'phone' ? 2 : 1.5, hasTouch: name === 'phone' });
    page.on('pageerror', (e) => console.log('error', e.message));
    await page.goto(url); await page.waitForSelector('.club');
    await page.screenshot({ path: join(HERE, `${name}.png`), fullPage: true });
    if (name === 'phone') continue;
    // The files of three careers: two clubs, ten full cabinets at one club, forty seasons.
    const dir = mkdtempSync(join(tmpdir(), 'timeline-'));
    for (const [end, list] of [['', 'EIGHT'], ['-ten', 'TEN'], ['-forty', 'many']]) {
      await page.goto(url);
      const [pdf, png] = await page.evaluate(async (which) => {
        const [{ storyOf }, art, { makeFile }, fake] = await Promise.all(['/story.js', '/trophyart.js', '/storyfile.js', '/test/story-fake.mjs'].map((m) => import(m)));
        const story = storyOf('Aleksandra Wiśniewska-Kowalczyk', which === 'many' ? fake.many(40) : fake[which], art);
        return Promise.all(['pdf', 'picture'].map(async (kind) => { const file = await makeFile(kind, story, { art }); return new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); }); }));
      }, list);
      writeFileSync(join(dir, 'story.pdf'), Buffer.from(pdf.split(',')[1], 'base64'));
      execFileSync('pdftoppm', ['-r', '90', '-l', '3', '-jpeg', join(dir, 'story.pdf'), join(HERE, `pdf${end}`)]);
      const plain = await browser.newPage({ viewport: { width: 1080, height: 900 } });
      await plain.setContent(`<style>body{margin:0}img{display:block}</style><img src="${png}">`);
      await plain.screenshot({ path: join(HERE, `picture${end}.jpg`), type: 'jpeg', quality: 85, fullPage: true });
      await plain.close();
    }
  }
  await browser.close(); server.close();
});
