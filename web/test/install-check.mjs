// Install the game on the page, in a real browser with the stand-in engine (early access 'install-app'; web/install.js,
// web/app/src/install): the button in Help and on a phone's browser tip, who sees the locked line, the browser's own
// question and what follows it, the steps of each browser with the saves first, no button inside the app, and the icon's
// shortcuts: signed out, without a connection, with a game in this tab or another. install-site.mjs has the page.
// Needs Playwright and the checks' build: node web/build-app.mjs --check, then
// NODE_PATH=$(npm root -g) node web/test/install-check.mjs
import { readFile } from 'node:fs/promises';
import { zipEntries } from '../zip.js';
import { chromium, openHelp, openPage, openSteps, startSite, toGame } from './install-site.mjs';

let ok = true;
const check = (what, cond, detail = '') => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}${!cond && detail !== '' ? `: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`); ok &&= Boolean(cond); };
const site = await startSite(), b = await chromium.launch();
const TWO = ['Leeds 2004.sav', 'Betis 2009.sav'];
const text = async (p, at) => (await p.locator(at).allInnerTexts()).join('\n').replace(/\s+/g, ' ');
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: 10000 }).then(() => true, () => false);
// The names in the zip that the press gives.
const zipNames = async (p, press) => {
  const [zip] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), press()]);
  return zipEntries(new Uint8Array(await readFile(await zip.path()))).map((e) => e.name).sort();
};
const isOpen = (p, id) => until(p, (x) => document.getElementById(x)?.open === true, id);
const logOf = (p) => p.evaluate(() => document.getElementById('log')?.textContent ?? '');
// Nothing sticks out of the open window sideways.
const fits = (p, id) => p.evaluate((x) => {
  const d = document.getElementById(x), edge = d.getBoundingClientRect();
  return edge.left >= 0 && edge.right <= innerWidth && [...d.querySelectorAll('*')].every((e) => { const r = e.getBoundingClientRect(); return !r.width || (r.right <= edge.right + 1 && r.left >= edge.left - 1); });
}, id);
const scene = (label, opts, fn) => async () => {
  let o;
  try {
    o = await openPage(b, site, opts);
    await fn(o);
    const wrong = [...o.errors, ...(await logOf(o.p)).split('\n').filter((l) => /a screen's error|the shortcut:/.test(l))];
    check(`${label}: no error on the page`, wrong.length === 0, wrong.join('\n'));
  } catch (e) { check(`${label}: ran to its end`, false, e.message.split('\n').slice(0, 6).join(' | ')); } finally { await o?.ctx.close(); }
};

const scenes = [
  scene('without a connection', { browser: 'chrome', who: 'openOut' }, async ({ p, ctx }) => {
    await toGame(p);
    // The kept copy, whole (the page makes it a while after the start): then the browser is offline and the shortcut starts
    // from it. Asked from here: waitForFunction does not wait for an async answer.
    let kept = null;
    for (const end = Date.now() + 40000; !kept && Date.now() < end;) {
      kept = await p.evaluate(async () => (await (await (await caches.open('cm0102-shell')).match('/__copy/current'))?.text()) ?? null);
      if (!kept) await p.waitForTimeout(500);
    }
    await p.close({ runBeforeUnload: false });
    await ctx.setOffline(true);
    const q = await ctx.newPage(), errors = [];
    q.on('pageerror', (e) => errors.push(String(e)));
    await q.goto(`${site.BASE}/?open=saves`).catch((e) => errors.push(e.message));
    await toGame(q);
    check('a shortcut without a connection, signed out: the game starts from the kept copy and Saved games opens', kept && await isOpen(q, 'saves') && !errors.length, { kept, errors });
    await ctx.setOffline(false);
    // scene() reads the first page's log: this one's in its place.
    p.evaluate = (...a) => q.evaluate(...a);
  }),
  scene('an iPhone, a Club Legend', { browser: 'iphone', saves: TWO, sets: ['My set'] }, async ({ p, ctx }) => {
    const app = [];
    ctx.on('request', (r) => { if (/^\/app\//.test(new URL(r.url()).pathname)) app.push(r.url()); });
    await toGame(p);
    await p.waitForSelector('#browser-tip:not([hidden]) .install-go');
    check('on a phone the browser tip has Install the game with the badge, and its text as before', /You're in the browser\. Have CM01\/02 on your Home Screen\?/.test(await text(p, '#browser-tip'))
      && (await text(p, '#browser-tip-install')) === 'Install the game Early access', await text(p, '#browser-tip'));
    await p.locator('#saves-open').click();
    check('Saved games: the link Install the game under the warning, in Safari on an iPhone, whose 7 days the info button names', /^The browser can delete/.test(await text(p, '#saves-risk')) && /7 days without a visit/.test(await text(p, '#saves-info .info-lines')) && (await text(p, '#saves-install')) === 'Install the game Early access', await text(p, '#saves-install'));
    await p.locator('#saves-install .install-go').click();
    await p.waitForSelector('#install .cm-app #install-steps');
    await p.locator('#install-close').click();
    check('it opens the steps, and Close goes back to Saved games', await until(p, () => !document.getElementById('install').open && document.getElementById('saves').open));
    await p.locator('#saves-close').click();
    await openHelp(p);
    check('Help has the button under As an app, with the badge', (await text(p, '#help-install')) === 'Install the game Early access', await text(p, '#help-install'));
    await p.locator('#help-close').click();
    await p.locator('#browser-tip .install-go').click();
    await p.waitForSelector('#install .cm-app #install-download');
    const t = await text(p, '#install-body');
    check('the steps on an iPhone: the saves first, with what brings them, then Share, Add to Home Screen, Add', t.indexOf('Your saves do not come along by themselves') >= 0
      && t.indexOf('Your saves do not come along') < t.indexOf('Tap •••') && t.indexOf('Tap •••') < t.indexOf('In the list, tap Add to Home Screen') && /Those marked In the cloud also come/.test(t) && /3 saves/.test(t) && /folder Databases/.test(t), t);
    check('the Early access badge is beside the title', (await text(p, '#install h2')) === 'Install the game Early access', await text(p, '#install h2'));
    const step = await p.evaluate(() => { const b = document.getElementById('install-body').getBoundingClientRect(), s = document.querySelector('#install-steps li').getBoundingClientRect(); return { step: [s.top, s.bottom], body: b.bottom }; });
    check('with saves too, the whole first step is seen without scrolling', step.step[1] <= step.body, step);
    check('the pictures are drawn, one a step', (await p.locator('#install-steps ins-picture').count()) === 3);
    check('the sheet fits the phone', await fits(p, 'install'));
    const [zip] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.locator('#install-download').click()]);
    check('Download all gives the zip', /\.zip$/.test(zip.suggestedFilename()), zip.suggestedFilename());
    await p.locator('#install-close').click();
    check('Close closes the sheet and lets the screen go', await until(p, () => !document.getElementById('install').open && !document.querySelector('#install .cm-app')));
  }),
  // Review C415: the sheet took what the browser's storage gave and named nothing it left out.
  scene('saves the storage lacks', { browser: 'iphone', saves: TWO, gone: ['Gone.sav'] }, async ({ p }) => {
    const sheet = async () => {
      await openSteps(p);
      await p.waitForSelector('#install-download');
      return { t: await text(p, '#install-saves'), names: await zipNames(p, () => p.locator('#install-download').click()) };
    };
    const saves = (names) => names.filter((n) => /^[^/]+\.sav$/.test(n));
    const leftOut = () => until(p, () => /^Left out, because the browser's storage no longer has them: Gone\.sav\.$/.test(document.getElementById('install-left-out')?.textContent.trim()));
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent, null, { timeout: 30000 });
    const before = await sheet();
    check('before the game runs: the zip has what the storage has, the count is the zip\'s', saves(before.names).join() === [...TWO].sort().join() && /2 saves/.test(before.t), before);
    check('and the save that the storage lost is named', await leftOut());
    await p.locator('#install-close').click();
    await toGame(p);
    // The browser's storage is full: this save is in the tab alone.
    await p.evaluate(() => window.Module.FS.writeFile('/user/Newest.sav', new Uint8Array(900).fill(9)));
    const now = await sheet();
    check('while it runs: a save that only this tab has is in the zip too, and in the count', TWO.every((n) => now.names.includes(n)) && now.names.includes('Newest.sav')
      && now.t.includes(`${saves(now.names).length} saves`), now);
    check('no file twice, and the lost one is named', new Set(now.names).size === now.names.length && !now.names.includes('Gone.sav') && await leftOut());
  }),
  // The vault's store alone (review C418): the folder was read, but the saves of the vault are not in it.
  ...[true, 'cm0102-vault'].map((noStorage) => scene(`a storage that does not answer (${noStorage})`, { browser: 'iphone', noStorage }, async ({ p }) => {
    await toGame(p);
    await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); });
    await openSteps(p);
    await p.waitForSelector('#install-download');
    const names = await zipNames(p, () => p.locator('#install-download').click());
    check(`a storage that does not answer (${noStorage}): the tab's saves are in the zip, and the sheet says that others may be missing`, names.some((n) => /\.sav$/.test(n))
      && await until(p, () => /did not answer: saves that are only there may be missing/.test(document.getElementById('install-left-out')?.textContent)), names);
  })),
  scene('nothing of the steps before they are opened', { browser: 'mac', saves: TWO }, async ({ p }) => {
    await toGame(p);
    const has = () => p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /\/app\/install-/.test(r.name)).map((r) => r.initiatorType));
    await openHelp(p);
    // The page keeps a copy of the screens in the background (loader.js); nothing of them runs before the press.
    check('the screen is not there before the press', (await p.locator('cm-install').count()) === 0 && !(await has()).some((x) => x === 'script' || x === 'other'), await has());
    await p.locator('#help-install .install-go').click();
    await p.waitForSelector('#install #install-steps');
    const t = await text(p, '#install-body');
    check('no link in Saved games on a Mac, whose Dock WebKit does not name', await p.evaluate(() => document.getElementById('saves-install').hidden));
    check('Safari on a Mac: File, Add to Dock, with the saves first', /open File and choose Add to Dock/.test(t) && /do not come along/.test(t), t);
    check('the sheet fits the laptop', await fits(p, 'install'));
  }),
  scene('an iPhone, signed in, not a Club Legend', { browser: 'iphone', who: 'free' }, async ({ p }) => {
    await toGame(p);
    await p.waitForSelector('#browser-tip:not([hidden])');
    check('a Free player before the day: the tip as before, with no button', (await p.locator('#browser-tip .install-go').count()) === 0 && /Home Screen/.test(await text(p, '#browser-tip')));
    await openHelp(p);
    check('and no new words in Saved games', await p.evaluate(() => { const e = document.getElementById('saves-install'); return e.hidden && !e.textContent; }));
    check('and the locked line in Help, no button', /Club Legends have it now/.test(await text(p, '#help-install')) && (await p.locator('#help-install .install-go').count()) === 0, await text(p, '#help-install'));
  }),
  scene('Chrome, signed out before the day', { browser: 'chrome', who: 'out', prompt: true, path: '/?open=saves' }, async ({ p }) => {
    await toGame(p);
    check('a shortcut before the day opens Help at the locked line', await isOpen(p, 'help') && /Club Legends have it now/.test(await text(p, '#help-install')), await text(p, '#help-install'));
    check('with Sign in, no button, and the browser was not asked', /Sign in/.test(await text(p, '#help-install')) && (await p.locator('.install-go').count()) === 0 && (await p.evaluate(() => window.__asked)) === 0);
  }),
  scene('Chrome that can ask', { browser: 'chrome', who: 'openOut', prompt: true }, async ({ p }) => {
    await toGame(p);
    check('the event that comes before the page\'s code is kept, and Chrome\'s own offer is not stopped', (await p.evaluate(() => window.__early)) === false);
    await openHelp(p);
    check('open to everyone: the button without the badge', (await text(p, '#help-install')) === 'Install the game', await text(p, '#help-install'));
    await p.locator('#help-install .install-go').click();
    check('one press opens the browser\'s own question, and no steps', (await p.evaluate(() => window.__asked)) === 1 && !(await p.evaluate(() => document.getElementById('install').open)));
    await p.locator('#help-install .install-go').click();
    await p.waitForSelector('#install #install-steps');
    check('after a no the same button opens the steps, which say the saves come along', /Your saves come along/.test(await text(p, '#install-body')));
    await p.evaluate(() => { window.__answer = 'accepted'; window.__offer(); });
    await p.locator('#install-ask').click();
    check('the open steps turn into the one button when the browser can ask again', (await p.evaluate(() => window.__asked)) === 2);
    await p.evaluate(() => dispatchEvent(new Event('appinstalled')));
    check('once installed the button is gone from both, and they say so', await until(p, () => document.getElementById('install-done')) && (await p.locator('.install-go').count()) === 0 && /installed on this device/.test(await text(p, '#install-done')));
    await p.reload();
    await p.waitForSelector('#help-install', { state: 'attached' });
    check('and at the next visit the browser that offers it again has the button again', await until(p, () => document.querySelector('#help-install .install-go')));
  }),
  scene('Firefox', { browser: 'firefox' }, async ({ p }) => {
    await toGame(p);
    await openHelp(p);
    check('Firefox on Linux: a true line and no dead button', /This browser cannot install a page as an app; Chrome and Edge can/.test(await text(p, '#help-install')) && (await p.locator('.install-go').count()) === 0, await text(p, '#help-install'));
  }),
  scene('Android', { browser: 'android', prompt: true, saves: TWO }, async ({ p }) => {
    await toGame(p);
    await p.evaluate(() => { window.__inGame = true; });
    await p.locator('#browser-tip .install-go').click();
    check('Android: the tip\'s button asks at once, and with a game in play says to save it first', (await p.evaluate(() => window.__asked)) === 1
      && await until(p, () => /A game is running: save it in the game before you open the app/.test(document.getElementById('toasts').textContent)));
    await p.locator('#browser-tip .install-go').click();
    await p.waitForSelector('#install #install-steps');
    check('and so do the steps after a no', /save it in the game before you open the app/.test(await text(p, '#install-playing')));
  }),
  ...['iphoneChrome', 'iphoneInApp', 'iphone18'].map((browser) => scene(browser, { browser }, async ({ p }) => {
    await toGame(p);
    await p.evaluate(() => { const { FS } = window.Module; for (const n of FS.readdir('/user')) if (/\.sav$/.test(n)) FS.unlink(`/user/${n}`); });   // the stand-in engine writes one
    await openSteps(p);
    await p.waitForSelector(browser === 'iphoneInApp' ? '#install-elsewhere' : '#install-steps');
    const t = await text(p, '#install-body');
    check(`${browser}: its own steps`, { iphoneChrome: /Tap Share, at the right end of the address/, iphoneInApp: /cannot install it\. Open 127\.0\.0\.1:\d+ in Safari/, iphone18: /Tap Share, at the bottom of the screen/ }[browser].test(t), t);
    check(`${browser}: no saves here, so no word of bringing them`, !/do not come along|zip/.test(t), t);
    check(`${browser}: the sheet fits`, await fits(p, 'install'));
  })),
  scene('an iPhone sideways', { browser: 'iphoneSideways' }, async ({ p }) => {
    await toGame(p);
    await p.waitForSelector('#browser-tip:not([hidden]) .install-go');
    const under = await p.evaluate(() => {
      const t = document.getElementById('browser-tip').getBoundingClientRect();
      return [...document.querySelectorAll('#bar > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > t.left && r.left < t.right && r.bottom > t.top && r.top < t.bottom; }).map((e) => e.id);
    });
    check('a phone on its side: the tip with its button covers no button of the bar', under.length === 0, under);
    await openSteps(p);
    check('and the sheet fits', await fits(p, 'install'));
  }),
  // The texts: every one through the table (its German is the English between DE: and :ED), and the real tables fit a phone.
  ...['iphone', 'mac', 'chrome'].map((browser) => scene(`${browser}, another language`, { browser, saves: TWO, sets: ['My set'], lang: 'de', table: 'de' }, async ({ p }) => {
    await toGame(p);
    await openSteps(p);
    await p.waitForSelector(browser === 'chrome' ? '#install-same' : '#install-download');
    const left = await p.evaluate(() => {
      const out = [];
      for (const root of ['install', 'continue', 'help-install', 'browser-tip-install'].map((x) => document.getElementById(x)).filter(Boolean)) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) if (!n.parentElement.closest('[data-raw]') && n.data.replace(/DE:[^]*?:ED/g, '').trim()) out.push(n.data.trim());
      }
      return out;
    });
    check(`${browser}: no English beside the table`, left.length === 0, left);
  })),
  ...['de', 'fr', 'nl', 'es'].map((lang) => scene(`an iPhone in ${lang}`, { browser: 'iphone', saves: TWO, lang }, async ({ p }) => {
    await toGame(p);
    check(`${lang}: the tip fits`, await fits(p, 'browser-tip'));
    await openSteps(p);
    await p.waitForSelector('#install-download');
    check(`${lang}: the sheet fits, its pictures too`, await fits(p, 'install'));
    if (process.argv[2]) await p.locator('#install').screenshot({ path: `${process.argv[2]}/${lang}.png` });
  })),
  scene('the installed app', { browser: 'iphone', inApp: true, saves: TWO, path: '/?open=continue' }, async ({ p }) => {
    await toGame(p);
    check('Continue asks first, with the last save\'s name, and loads nothing by itself', await isOpen(p, 'continue') && /\.sav$/.test(await text(p, '#continue-name')) && (await p.evaluate(() => (window.__played ?? []).length)) === 0, await text(p, '#continue'));
    check('the address loses the shortcut, so a reload does not ask again', !/open=/.test(p.url()), p.url());
    const name = await text(p, '#continue-name');
    await p.locator('#continue-go').click();
    check('Continue opens that save', await until(p, (n) => (window.__played ?? []).flat().includes(n), name), await p.evaluate(() => window.__played));
    await openHelp(p);
    check('inside the app: no button and no tip', await p.locator('#help-install').isHidden() && await p.locator('#browser-tip').isHidden());
  }),
  // A double click on a save with the installed app (manifest file_handlers, launchQueue): as an upload, never over another.
  scene('a save opened with the app', { browser: 'chrome', launch: ['Harbour City 2001-07-14.sav'], path: '/?open=saves' }, async ({ p }) => {
    const names = () => p.evaluate(() => window.Module.FS.readdir('/user').filter((n) => /\.sav$/.test(n)).sort());
    await toGame(p);
    check('a save opened with the app: Saved games opens and says what came', await isOpen(p, 'saves') && await until(p, () => /^Uploaded Harbour City 2001-07-14.+\. Press Play to open it in the game\.$/.test(document.getElementById('saves-note').textContent)), await text(p, '#saves-note'));
    const after = await names();
    check('the save that had its name is as it was, the new one has a free name', after.includes('Harbour City 2001-07-14.sav') && after.filter((n) => n.startsWith('Harbour City 2001-07-14')).length === 2
      && await p.evaluate(() => { const f = window.Module.FS.readFile('/user/Harbour City 2001-07-14.sav'); return window.__fakeSave.every((c, i) => f[f.length - window.__fakeSave.length + i] === c); }), after);
    check('no save is loaded by itself', (await p.evaluate(() => (window.__played ?? []).length)) === 0);
    if (process.argv[2]) await p.screenshot({ path: `${process.argv[2]}/opened.png` });
    // Another one while Saved games is open; then one that is no save, and one that can't be read.
    await p.evaluate(() => window.__launch(['Betis 2012.sav', 'Ajax.sav']));
    check('two at once, with Saved games open', await until(p, () => /^Uploaded Betis 2012\.sav, Ajax\.sav\./.test(document.getElementById('saves-note').textContent)), await text(p, '#saves-note'));
    // Review C349: a double click on the same file again adds nothing; the same name with other bytes comes in beside it.
    // (Another file between the two: a window takes the file it had last once, for a reload.)
    const were = (await names()).length;
    const between = async () => { await p.evaluate(() => window.__launch(['Betis 2012.sav'])); await until(p, () => /^Betis 2012\.sav is in Saved games already/.test(document.getElementById('saves-note').textContent)); };
    await p.evaluate(() => window.__launch(['Ajax.sav']));
    check('the same file again: nothing is added, and the page says that it is there', await until(p, () => document.getElementById('saves-note').textContent === 'Ajax.sav is in Saved games already, so nothing was added.') && (await names()).length === were
      && await p.locator('#saves-note.bad').count() === 0, `${await text(p, '#saves-note')} ${await names()}`);
    await between();
    await p.evaluate(() => { const f = window.Module.FS.readFile('/user/Ajax.sav').slice(); f[f.length - 1] ^= 1; window.Module.FS.writeFile('/user/Ajax.sav', f); window.__launch(['Ajax.sav']); });
    check('played on here since (as large, other bytes): the file comes in under a free name', await until(p, () => /^Uploaded Ajax \(2\)\.sav\./.test(document.getElementById('saves-note').textContent)), await text(p, '#saves-note'));
    await between();
    await p.evaluate(() => window.__launch(['Ajax.sav']));
    check('and once more: it is there as Ajax (2).sav', await until(p, () => /^Ajax \(2\)\.sav is in Saved games already/.test(document.getElementById('saves-note').textContent)) && (await names()).length === were + 1, await text(p, '#saves-note'));
    await p.evaluate(() => window.__launch([['survey.sav', 'a text of another program']]));
    check('a .sav of another program is refused, with why', await until(p, () => /survey\.sav: it is /.test(document.getElementById('saves-note').textContent)), await text(p, '#saves-note'));
    await p.evaluate(() => window.__launch([['Lost.sav']]));
    check('a file that cannot be read is named', await until(p, () => /Lost\.sav could not be read: gone/.test(document.body.innerText)));
    // In a game: no window over it, a word instead.
    await p.locator('#saves-close').click();
    await p.evaluate(() => { window.__inGame = true; window.__launch(['Porto.sav']); });
    check('over a game in play no window opens: a word says it', await until(p, () => /Uploaded Porto\.sav\./.test(document.body.innerText)) && !(await p.evaluate(() => document.getElementById('saves').open)) && (await names()).includes('Porto.sav'));
  }),
  // Two different saves of one name, the second before the first is stored (here its write is held): both stay.
  scene('two saves of one name at the same time', { browser: 'chrome', launch: ['Betis 2012.sav'], path: '/?open=saves' }, async ({ p }) => {
    await toGame(p);
    await until(p, () => /^Uploaded Betis 2012\.sav\./.test(document.getElementById('saves-note').textContent));
    // end: the save's last byte, which tells the two apart. One opened with the app has 0.
    const ways = {
      app: (name) => p.evaluate((n) => window.__launch([n]), name),
      upload: async (name, end) => {
        const buffer = Buffer.alloc(0x416ec + 32);
        buffer.writeInt32LE(4, 0); buffer.writeInt32LE(1, 8); buffer[buffer.length - 1] = end;
        await p.setInputFiles('#saves-file', { name, mimeType: 'application/octet-stream', buffer });
      },
    };
    for (const [first, second, name] of [['app', 'upload', 'Genoa.sav'], ['upload', 'app', 'Parma.sav'], ['upload', 'upload', 'Lecce.sav']]) {
      await p.evaluate(() => {
        const { arrayBuffer } = Blob.prototype;
        window.__held = new Promise((begun) => {
          Blob.prototype.arrayBuffer = function () {         // the first whole save that is read: the one to store
            if (this.size < 0x416ec + 32) return arrayBuffer.call(this);   // a header
            Blob.prototype.arrayBuffer = arrayBuffer;
            return new Promise((ok) => { window.__letWrite = () => ok(arrayBuffer.call(this)); begun(); });
          };
        });
      });
      const ends = [first === 'app' ? 0 : 1, second === 'app' ? 0 : 2];
      await ways[first](name, ends[0]);
      await p.evaluate(() => window.__held);
      await ways[second](name, ends[1]);
      await p.waitForTimeout(500);                           // time enough for the second to be stored, if nothing holds it
      const waits = await p.evaluate(() => document.getElementById('saves-note').textContent);
      check(`two saves of one name, ${first} then ${second}: the window says which one the second waits for`, waits.startsWith(`Storing ${name} (`), waits);
      await p.evaluate(() => window.__letWrite());
      const both = [name, name.replace('.sav', ' (2).sav')];
      const there = () => p.evaluate((names) => names.map((n) => { try { return window.Module.FS.readFile(`/user/${n}`).at(-1); } catch { return null; } }), both);
      for (let i = 0; i < 20 && (await there()).includes(null); i++) await p.waitForTimeout(100);
      check(`two saves of one name, ${first} then ${second} before the first is stored: both are there`, (await there()).join() === ends.join(), `last bytes ${JSON.stringify(await there())}, expected ${ends}`);
    }
  }),
  scene('a save opened with the app, the page loaded again', { browser: 'chrome', who: 'openOut', launch: ['Ajax.sav'] }, async ({ p }) => {
    const count = () => p.evaluate(() => window.Module.FS.readdir('/user').filter((n) => /^Ajax/.test(n)).join());
    await toGame(p);
    check('open to everyone, signed out: it comes in', await until(p, () => /^Uploaded Ajax\.sav\./.test(document.getElementById('saves-note').textContent)));
    await p.waitForTimeout(1500);
    p.on('dialog', (d) => d.accept().catch(() => {}));
    await p.reload();
    await toGame(p);
    await p.waitForTimeout(2500);
    check('the browser gives the file again after a reload: it is not taken twice (the stand-in engine starts with an empty folder)', await count() === '', await count());
  }),
  scene('a save opened with the app before the day', { browser: 'chrome', who: 'free', launch: ['Ajax.sav'], path: '/?open=saves' }, async ({ p }) => {
    await toGame(p);
    check('a save opened with the app, below Club Legend: Help at the locked line, nothing comes in', await isOpen(p, 'help') && /Club Legends have it now/.test(await text(p, '#help-install'))
      && !(await p.evaluate(() => window.Module.FS.readdir('/user').some((n) => /^Ajax/.test(n)))), await text(p, '#help-install'));
  }),
  scene('the shortcut Online', { browser: 'chrome', path: '/?open=online' }, async ({ p }) => {
    await toGame(p);
    check('the shortcut Online opens the Online window', await until(p, () => document.querySelector('dialog[open]')?.id?.startsWith('online')), await p.evaluate(() => document.querySelector('dialog[open]')?.id));
  }),
  // Review C415's file, "seen": the shortcut's window waited for Help to close and then came up in a game begun meanwhile.
  scene('a shortcut that waits, and a game begins', { browser: 'chrome', who: 'openOut', path: '/?open=saves' }, async ({ p }) => {
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent, null, { timeout: 30000 });
    await p.evaluate(() => document.getElementById('help').showModal());
    await p.evaluate(() => document.getElementById('go').click());
    await p.waitForFunction(() => window.__fake, null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { window.__inGame = true; });
    await p.waitForTimeout(700);
    await p.evaluate(() => document.getElementById('help').close());
    await p.waitForTimeout(1000);
    check('a shortcut\'s window does not come up in a game begun while it waited', !(await p.evaluate(() => document.getElementById('saves').open)));
  }),
  scene('a made-up shortcut', { browser: 'chrome', who: 'openOut', path: '/?open=delete' }, async ({ p }) => {
    await toGame(p);
    await p.waitForTimeout(2500);
    check('an address with another word opens nothing', (await p.locator('dialog[open]').count()) === 0);
  }),
  scene('a game in another tab', { browser: 'chrome', who: 'openOut' }, async ({ p, ctx }) => {
    await toGame(p);
    await p.waitForFunction(() => navigator.serviceWorker?.controller, null, { timeout: 15000 }).catch(() => {});
    const q = await ctx.newPage();
    await q.goto(`${site.BASE}/?open=continue`);
    await q.waitForTimeout(3000);
    const [first, second] = await Promise.all([p, q].map((x) => x.evaluate(() => ({ box: document.querySelector('.box')?.offsetParent ? document.querySelector('.box').textContent.replace(/\s+/g, ' ').slice(0, 90) : '', engine: Boolean(window.__fake) }))));
    check('a shortcut with a game in another tab: that game goes on, and the new tab asks first', first.engine && !first.box && !second.engine && /another tab/i.test(second.box), { first, second });
    await q.close();
    // The same tab: the browser asks before it leaves a running game.
    let asked = 0;
    p.on('dialog', (d) => { asked++; d.dismiss().catch(() => {}); });
    await p.mouse.click(400, 400);
    await p.evaluate((u) => { location.href = u; }, `${site.BASE}/?open=saves`).catch(() => {});
    await p.waitForTimeout(1000);
    check('a shortcut over the running game in its own window: the browser asks, and Stay keeps the game', asked === 1 && await p.evaluate(() => Boolean(window.__fake)) && !/open=/.test(p.url()), { asked, url: p.url() });
  }),
];
// Four pages at a time.
const queue = [...scenes];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await queue.shift()(); }));
await b.close();
await site.close();
console.log(ok ? 'install check: all ok' : 'install check: FAILED');
process.exit(ok ? 0 : 1);
