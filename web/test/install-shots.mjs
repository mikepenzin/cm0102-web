// The pictures of Install the game for a person: the sheet on an iPhone (its top and its end), the tip there and the
// sheet on a Mac, in one picture. Everything in them is made up. After node web/build-app.mjs --check:
// NODE_PATH=$(npm root -g) node web/test/install-shots.mjs <file.png> [language]
import { resolve } from 'node:path';
import { chromium, openPage, openSteps, startSite, toGame } from './install-site.mjs';

const OUT = resolve(process.argv[2] ?? 'install.png'), lang = process.argv[3] ?? 'en';
const site = await startSite(), b = await chromium.launch(), saves = ['Leeds 2004.sav', 'Betis 2009.sav'];
// The site as a player has it: its address, the size of the real game's files, and no stand-in game behind the window.
const asLive = (p) => p.evaluate(() => {
  document.getElementById('canvas').style.visibility = 'hidden';
  const walk = document.createTreeWalker(document.getElementById('install'), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) n.data = n.data.replace(location.host, 'cm0102.app').replace(/0\.0 MB/, '467 MB');
});
const shoot = async (browser, tip) => {
  const { ctx, p } = await openPage(b, site, { browser, saves, lang, scale: 2 }), out = [];
  await toGame(p);
  await p.waitForSelector('#browser-tip:not([hidden]) .install-go, #saves-open:not([hidden])');
  await p.waitForTimeout(3500);                                       // the start's own short message goes
  await asLive(p);
  if (tip) out.push(await p.screenshot());
  await openSteps(p);
  await p.waitForSelector('#install-download');
  await p.waitForTimeout(300);
  await asLive(p);
  out.push(await p.screenshot());
  if (tip) { await p.evaluate(() => { document.getElementById('install-body').scrollTop = 1e4; }); await p.waitForTimeout(200); out.push(await p.screenshot()); }
  await ctx.close();
  return out.map((x) => `data:image/png;base64,${x.toString('base64')}`);
};
const [phone, mac] = await Promise.all([shoot('iphone', true), shoot('mac', false)]);
const p = await b.newPage({ viewport: { width: 2400, height: 660 }, deviceScaleFactor: 1.5 });
await p.setContent(`<style>body{margin:0;padding:24px;display:inline-flex;gap:20px;background:#2b3038}img{height:612px;border-radius:14px}</style>${[...phone, ...mac].map((s) => `<img src="${s}">`).join('')}`);
await p.locator('body').screenshot({ path: OUT });
await b.close();
await site.close();
