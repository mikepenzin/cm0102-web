// Install the game (web/install.js): which way each browser has, the button and its press, what the page keeps, and the
// icon's shortcuts with the manifest's pictures. On the page: test/install-check.mjs.
// Run: cd web && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { inAppWindow, installKind, mountInstall, shortcutOf, takeOpened, withoutShortcut } from '../install.js';
import { PAGE_FILES } from '../server.mjs';

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const DROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko)';
const UA = {
  iphone: `${IOS} Version/26.1 Mobile/15E148 Safari/604.1`, chrome: `${MAC.replace('605.1.15', '537.36')} Chrome/143.0.0.0 Safari/537.36`,
  mac: `${MAC} Version/18.4 Safari/605.1.15`, droid: `${DROID} Chrome/143.0.0.0 Mobile Safari/537.36`,
  firefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
};

test('which way each browser has', () => {
  const kind = (ua, more) => installKind({ ua, ...more }).kind;
  assert.deepEqual(installKind({ ua: UA.iphone }), { kind: 'ios-safari', ipad: false, version: 26 });
  assert.equal(kind(`${IOS} CriOS/143.0 Mobile/15E148 Safari/604.1`), 'ios-chrome');
  assert.equal(kind(`${IOS} EdgiOS/143.0 Version/26.0 Mobile/15E148 Safari/604.1`), 'ios-other');
  assert.equal(kind(`${IOS} FxiOS/146.0 Mobile/15E148 Safari/605.1.15`), 'ios-other');
  assert.equal(kind(`${IOS} Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`), 'in-app');
  assert.equal(kind(`${IOS} Mobile/15E148 Instagram 400.0`), 'in-app');
  assert.equal(kind(UA.mac), 'mac-safari');
  assert.deepEqual(installKind({ ua: UA.mac, touch: 5 }), { kind: 'ios-safari', ipad: true, version: 18 }, 'an iPad asks for the Mac\'s pages');
  assert.equal(kind(UA.chrome), 'chrome');
  assert.equal(kind(UA.droid), 'android');
  assert.equal(kind(`${DROID.replace('Pixel 9', 'Pixel 9; wv')} Version/4.0 Chrome/143.0 Mobile Safari/537.36`), 'in-app');
  assert.equal(kind('Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0'), 'android-firefox');
  assert.equal(kind(UA.firefox), 'none');
  assert.equal(kind(UA.firefox.replace('X11; Linux x86_64', 'Windows NT 10.0; Win64; x64')), 'firefox-windows');
  assert.equal(kind(''), 'none');
  assert.equal(kind(UA.chrome, { prompt: true, installed: true }), 'prompt', 'a browser that offers it knows it is not installed');
  assert.equal(kind(UA.chrome, { installed: true }), 'installed');
  assert.equal(kind(UA.iphone, { inApp: true }), 'app');
});

// A window with the browser's events; open: the display mode it has.
function page({ ua = UA.chrome, mode = 'browser', standalone, touch = 0, early = false, state = 'open', kept = {} } = {}) {
  const win = Object.assign(new EventTarget(), { navigator: { userAgent: ua, maxTouchPoints: touch, standalone }, matchMedia: (q) => ({ matches: q === `(display-mode: ${mode})` }) });
  const asked = [], steps = [], store = new Map(Object.entries(kept)), access = { state, badge: '<i>badge</i>', locked: '<i>locked</i>' };
  const offer = (answer, more = {}) => Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: () => { asked.push(answer); return Promise.resolve({ outcome: answer }); }, ...more });
  if (early) win.cmInstall = offer('accepted');
  const part = mountInstall({ win, doc: null, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    access: () => access, steps: () => steps.push(1) });
  const el = (id) => { const go = {}; return { id, isConnected: true, hidden: true, innerHTML: '', querySelector: () => go, go }; };
  return { win, part, asked, steps, store, access, offer, el, known: () => new Promise((r) => setTimeout(r)) };
}

test('the installed app: Android full screen, a computer\'s own window, the iPhone\'s icon; not a browser in full screen', () => {
  assert.equal(inAppWindow(page({ mode: 'standalone' }).win), true);
  assert.equal(inAppWindow(page({ ua: UA.droid, mode: 'fullscreen' }).win), true);
  assert.equal(inAppWindow(page({ ua: UA.iphone, standalone: true }).win), true);
  assert.equal(inAppWindow(page({ mode: 'fullscreen' }).win), false, 'F11 in Chrome');
  assert.equal(inAppWindow(page({ ua: UA.iphone, standalone: false }).win), false);
});

test('the event kept before the page\'s code: one press asks, and a second press opens the steps', async () => {
  const s = page({ early: true });
  assert.equal(s.part.now().kind, 'prompt');
  await s.part.go();
  assert.deepEqual([s.asked, s.steps.length], [['accepted'], 0]);
  await s.part.go();
  assert.deepEqual([s.asked.length, s.steps.length], [1, 1], 'an event asks once');
  s.win.dispatchEvent(s.offer('dismissed'));
  assert.equal(s.part.now().kind, 'prompt', 'the browser offers it again');
});

test('a browser that refuses to ask opens the steps', async () => {
  const s = page();
  s.win.dispatchEvent(s.offer('', { prompt: () => Promise.reject(new Error('no gesture')) }));
  await s.part.go();
  assert.equal(s.steps.length, 1);
});

test('installed: kept in this browser, the button goes, and it is forgotten when the browser offers it again', async () => {
  const s = page({ early: true }), help = s.el('help'), tip = s.el('tip');
  s.part.drawInto(help, { lines: true });
  s.part.drawInto(tip);
  assert.equal(help.hidden, true, 'nothing before the account is known');
  await s.known();
  assert.match(help.innerHTML, /<button[^>]*>Install the game<\/button><i>badge<\/i>/);
  assert.equal(tip.hidden, false);
  s.win.dispatchEvent(new Event('appinstalled'));
  assert.equal(s.store.get('cm0102-installed'), '1');
  assert.match(help.innerHTML, /is installed on this device/);
  assert.doesNotMatch(help.innerHTML, /<button/);
  assert.equal(tip.hidden, true);
  assert.equal(page({ kept: { 'cm0102-installed': '1' } }).part.now().kind, 'installed', 'at the next visit too');
  s.win.dispatchEvent(s.offer('accepted'));
  assert.equal(s.store.has('cm0102-installed'), false);
  assert.match(tip.innerHTML, /<button/);
});

test('locked: the locked line in Help, nothing in the tip, and a press does nothing', async () => {
  const s = page({ early: true, state: 'locked' }), help = s.el('help'), tip = s.el('tip');
  s.part.drawInto(help, { lines: true });
  s.part.drawInto(tip);
  await s.known();
  assert.match(help.innerHTML, /<i>locked<\/i>/);
  assert.doesNotMatch(help.innerHTML, /<button/);
  assert.equal(tip.hidden, true);
  await s.part.go();
  assert.deepEqual([s.asked, s.steps], [[], []]);
});

test('inside the app nothing is drawn; a browser that cannot install has a line in Help and no button', async () => {
  const app = page({ ua: UA.iphone, standalone: true }), a = app.el('help');
  app.part.drawInto(a, { lines: true });
  const fox = page({ ua: UA.firefox }), f = fox.el('help'), tip = fox.el('tip');
  fox.part.drawInto(f, { lines: true });
  fox.part.drawInto(tip);
  await Promise.all([app.known(), fox.known()]);
  assert.equal(a.hidden, true);
  assert.match(f.innerHTML, /This browser cannot install a page as an app/);
  assert.doesNotMatch(f.innerHTML, /<button/);
  assert.equal(tip.hidden, true);
});

test('the link in Saved games: Safari on an iPhone or iPad alone, and nothing for a player without it', async () => {
  const drawn = async (opts) => { const s = page(opts), e = s.el('saves'); s.part.drawInto(e, { only: 'ios-safari', link: true }); await s.known(); return e.hidden ? '' : e.innerHTML; };
  assert.match(await drawn({ ua: UA.iphone }), /class="install-go link">Install the game/);
  assert.match(await drawn({ ua: UA.mac, touch: 5 }), /Install the game/);
  for (const no of [{ ua: UA.iphone, state: 'locked' }, { ua: UA.iphone, standalone: true }, { ua: UA.mac }, { early: true }, { ua: UA.firefox }]) assert.equal(await drawn(no), '', JSON.stringify(no));
});

test('the shortcuts\' addresses: three windows and nothing else, and an invite wins', () => {
  assert.equal(shortcutOf('?open=continue'), 'continue');
  assert.equal(shortcutOf('?lang=de&open=online'), 'online');
  for (const no of ['', '?open=', '?open=delete', '?open=saves%20', '?open=__proto__', '?open=saves&join=ABC234']) assert.equal(shortcutOf(no), null, no);
  assert.equal(withoutShortcut('?open=saves'), '');
  assert.equal(withoutShortcut('?lang=de&open=saves'), '?lang=de');
});

test('the manifest: each shortcut is one the page knows, each picture is there in its size and served, none in the kept copy', async () => {
  const web = new URL('../', import.meta.url), m = JSON.parse(readFileSync(new URL('manifest.webmanifest', web), 'utf8'));
  assert.deepEqual(m.shortcuts.map((s) => shortcutOf(s.url.slice(1))), ['continue', 'online', 'saves']);
  // A save opened with the installed app: its address opens Saved games, in the app's own scope.
  assert.deepEqual(m.file_handlers.map((h) => [shortcutOf(h.action.slice(1)), Object.values(h.accept).flat()]), [['saves', ['.sav']]]);
  const pictures = [...m.icons, ...m.file_handlers.flatMap((h) => h.icons), ...m.shortcuts.flatMap((s) => s.icons), ...m.screenshots];
  for (const { src, sizes, type } of pictures.filter((p) => p.type === 'image/png')) {
    const file = src.slice(1), png = readFileSync(new URL(file, web));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
    assert.equal(type, 'image/png');
    assert.ok(PAGE_FILES.includes(file) && existsSync(new URL(file, web)), file);
  }
  // Chrome's rules for its install window: 320 to 3840 pixels, at most 2.3 to 1, one shape per form.
  for (const form of ['wide', 'narrow']) {
    const of = m.screenshots.filter((s) => s.form_factor === form).map((s) => s.sizes.split('x').map(Number));
    assert.ok(of.length >= 1, form);
    for (const [w, h] of of) assert.ok(Math.min(w, h) >= 320 && Math.max(w, h) <= 3840 && Math.max(w, h) / Math.min(w, h) <= 2.3 && w / h === of[0][0] / of[0][1], `${form} ${w}x${h}`);
  }
  const server = readFileSync(new URL('server.mjs', web), 'utf8');
  assert.match(server, /NOT_SHELL = new Set\(\[\.\.\.INSTALL_PICTURES/);
});

test('saves opened with the app: each opening once, also when the browser gives it again; without launchQueue nothing', async () => {
  const store = new Map(), storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const file = (name, size = 5) => ({ kind: 'file', name, getFile: async () => ({ name, size, lastModified: 7 }) });
  const load = (over = {}) => {
    const got = [], failed = [], win = { launchQueue: { setConsumer(fn) { win.fn = fn; } } };
    const part = takeOpened({ win, storage, take: (f) => got.push(f), failed: (n, e) => failed.push(`${n}: ${e.message}`), ...over });
    return { win, got, failed, part };
  };
  const a = load();
  await a.win.fn({ files: [] });
  await a.win.fn({ targetURL: '/' });
  assert.equal(a.got.length, 0, 'an opening without a file');
  await a.win.fn({ files: [file('A.sav'), { kind: 'directory', name: 'd' }, { kind: 'file', name: 'B.sav', getFile: async () => { throw new Error('gone'); } }] });
  assert.deepEqual([a.got[0].map((f) => f.name), a.failed], [['A.sav'], ['B.sav: gone']]);
  const again = load();
  await again.win.fn({ files: [file('A.sav')] });
  assert.equal(again.got.length, 1, 'loaded again before it was stored: once more');
  again.part.taken(again.got[0]);
  const last = load();
  await last.win.fn({ files: [file('A.sav')] });
  await last.win.fn({ files: [file('A.sav', 6)] });
  assert.deepEqual(last.got.map((f) => f[0].size), [6], 'stored: not again; a changed file is another');
  const refused = load({ storage: { getItem() { throw new Error('off'); }, setItem() { throw new Error('off'); } } });
  await refused.win.fn({ files: [file('A.sav')] });
  refused.part.taken(refused.got[0]);
  assert.equal(refused.got.length, 1);
  takeOpened({ win: {}, take: () => assert.fail() }).taken([]);
});
