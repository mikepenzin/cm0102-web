// The pictures of manifest.webmanifest, made again when these windows change: the browser's install window shows the four
// screenshots (Saved games and a career of the diary, wide for a computer, narrow for a phone), the icon's menu the three
// shortcut icons. Our own page with made-up careers; never a screen of the game. After node web/build-app.mjs --check:
// NODE_PATH=$(npm root -g) node web/test/manifest-shots.mjs [folder, web/ without one]
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, cloudOf, openCareer, openPage, openTab, startSite } from './careers-site.mjs';
import { madeUp } from './diarybook-fake.mjs';

const OUT = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const site = await startSite(), b = await chromium.launch();
const SIZES = { wide: { viewport: { width: 1280, height: 800 } }, narrow: { viewport: { width: 412, height: 824 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } };

const shoot = async (name) => {
  const ctx = await b.newContext(SIZES[name]);
  await ctx.clock.setSystemTime(new Date('2027-02-01T12:00:00Z'));             // no snow and no Santa hat
  const made = madeUp(), { p } = await openPage(site, ctx, { who: 'legend', made, cloud: cloudOf() });
  // No stand-in game behind the window.
  await p.addStyleTag({ content: '#canvas { visibility: hidden } * { caret-color: transparent !important }' });
  await p.waitForTimeout(3500);                                                // the start's own short message goes
  // Cloud Saves' player: no price in the picture, which would grow old. The sizes of real saves.
  await p.click('#saves-open');
  await p.waitForSelector('#saves[open]');
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const sizes = ['38.4 MB', '36.9 MB'], walk = document.createTreeWalker(document.getElementById('saves'), NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.includes('0.0 MB')) n.data = n.data.replace('0.0 MB', sizes.shift() ?? '37.2 MB');
    for (const e of document.querySelectorAll('.early-badge, .toast, #toasts, #status')) e.style.visibility = 'hidden';
  });
  await p.screenshot({ path: join(OUT, `shot-saves-${name}.png`) });
  await p.click('#saves-close');
  await openTab(p);
  await openCareer(p, made.tom.rec.id);
  await p.evaluate(() => { document.activeElement?.blur(); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(OUT, `shot-career-${name}.png`) });
  await ctx.close();
};
const GLYPHS = {
  continue: '<path d="M36 28l34 20-34 20z" fill="#fff"/>',
  online: '<circle cx="48" cy="48" r="22"/><path d="M26 48h44M48 26c-14 14-14 30 0 44M48 26c14 14 14 30 0 44"/>',
  saves: '<path d="M48 26v28M36 44l12 12 12-12M28 58v10h40V58"/>',
};
const icons = async () => {
  const ctx = await b.newContext({ viewport: { width: 96, height: 96 }, deviceScaleFactor: 2 }), p = await ctx.newPage();
  for (const [name, glyph] of Object.entries(GLYPHS)) {
    await p.setContent(`<style>body{margin:0;background:transparent}</style><svg width="96" height="96" style="display:block"><circle cx="48" cy="48" r="48" fill="#0f6b3c"/><g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`);
    await p.screenshot({ path: join(OUT, `shortcut-${name}.png`), omitBackground: true });
  }
  await ctx.close();
};
await Promise.all([shoot('wide'), shoot('narrow'), icons()]);
await b.close();
await site.close();
