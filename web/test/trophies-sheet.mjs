// The sheet of all trophies with their names (web/app/src/careers/trophyart.js), to look at them side by side:
// NODE_PATH=$(npm root -g) node web/test/trophies-sheet.mjs <picture.png>
import { createRequire } from 'node:module';
import { trophyOf, urlOf } from '../app/src/careers/trophyart.js';
import { allNames } from './trophies-names.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const seen = new Map();
for (const c of allNames()) { const t = trophyOf(c), at = `${t.key}|${t.mark}`; if (!seen.has(at)) seen.set(at, { t, name: c.name }); }
const all = [...seen.values()].sort((a, b) => a.t.rank - b.t.rank || a.name.localeCompare(b.name)), kind = (x) => x.t.key.split(':')[1], state = (x) => x.t.key.split(':').length === 3;
const PARTS = [['With a shape of their own', (x) => !kind(x)], ['Leagues: a gold shield in the country’s colours', (x) => kind(x) === '1' && !state(x)], ['The states of Brazil', state],
  ['Cups', (x) => kind(x) === 'c'], ['League cups', (x) => kind(x) === 'l'], ['Super cups', (x) => kind(x) === 's'], ['Lower leagues: a silver shield with the number in the name', (x) => kind(x) === '2']];
const cell = (x) => `<div><img src="${urlOf(x.t)}" width="56" height="56"><img src="${urlOf(x.t)}" width="24" height="24"><p>${x.name}</p></div>`;
const html = `<!doctype html><style>body{margin:0;padding:24px;background:#151a20;color:#e6eaee;font:12px/1.3 system-ui}h2{font-size:16px;margin:18px 0 12px}section{display:grid;grid-template-columns:repeat(10,1fr);gap:14px 8px;text-align:center}p{margin:4px 0 0;color:#aab4bd}</style>
${PARTS.map(([title, of]) => `<h2>${title}</h2><section>${all.filter(of).map(cell).join('')}</section>`).join('')}`;
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
await page.setContent(html);
await page.screenshot({ path: process.argv[2], fullPage: true });
await browser.close();
console.log(`${all.length} trophies`);
