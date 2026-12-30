// Tests of web/appscreens.js: which screen stays when openings, closings and slow loads cross each other, with stand-ins
// of the dialogs and of the built app. The same in a browser with Angular: web/test/app-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failText, mountAppScreens } from '../appscreens.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

// A dialog with one host (or a tab's), whose close event comes late, as the browser's does.
function dialogOf(id, hosts = 1) {
  const on = [];
  const d = { id, open: false, tabIndex: 0, dataset: {}, focus() {}, dispatchEvent() {}, showModal() { this.open = true; },
    addEventListener: (type, fn) => { if (type === 'close') on.push(fn); },
    close() { if (this.open) { this.open = false; setTimeout(() => on.forEach((f) => f())); } } };
  d.hosts = Array.from({ length: hosts }, () => ({ children: [], attrs: new Set(), closest: (q) => (q === 'dialog' ? d : null), dataset: {},
    ownerDocument: { createElement: () => ({ textContent: '', className: '', setAttribute() {} }) },
    querySelector() { return this.children.find((c) => c.className === 'app-again') ?? null; },
    querySelectorAll(q) { return this.children.filter((c) => c.classList?.contains(q.slice(1))); },
    replaceChildren(...els) { this.children = els; }, setAttribute(a) { this.attrs.add(a); }, removeAttribute(a) { this.attrs.delete(a); } }));
  return d;
}

// The page with those dialogs, and an app whose screens take as long to load as the test says.
function pageWith(...dialogs) {
  const clicks = [], failed = [], logged = [], drawn = [], waits = [];
  const doc = {
    querySelectorAll: () => dialogs.flatMap((d) => d.hosts),
    querySelector: (q) => dialogs.find((d) => q === `#${d.id} [data-app]`)?.hosts[0] ?? null,
    addEventListener: (type, fn) => { if (type === 'click') clicks.push(fn); },
  };
  const app = { slow: false, fails: 0, async openScreen(name, host, page, data, ended) {
    if (app.slow) await new Promise((r) => waits.push(r));
    if (app.fails-- > 0) throw new Error('broken');
    if (ended()) { drawn.push(`not ${name}`); return () => {}; }
    const el = { name, data };
    host.children.push(el);
    drawn.push(name);
    return () => { host.children.splice(host.children.indexOf(el), 1); if (app.badEnd) throw new Error('the end broke'); };
  } };
  const loads = [], got = [];
  // The files: the entry imports a shared one, which imports it back (as a build may).
  const code = { '/app/main-X.js': 'import{a as b}from"./chunk-Z.js";const s=()=>import("./a-YYYYYYYY.js")', '/app/chunk-Z.js': 'import"./main-X.js";"from \'./not-a-file.js\'"' };
  const get = async (url) => { got.push(url); if (app.gone?.test(url)) return { ok: false, status: 404 }; return { ok: true, text: async () => code[url] ?? '' }; };
  const screens = mountAppScreens({ info: async () => ({ app: '/app/main-X.js', appFiles: ['/app/a-YYYYYYYY.js', '/app/a-part-ZZZZZZZZ.js', '/app/b-YYYYYYYY.js', '/app/careers-YYYYYYYY.js', '/app/chunk-Z.js', '/app/main-X.js'], release: 'r1' }), page: { log: (t) => logged.push(t) }, doc, onFail: (err) => failed.push([err.message]), onNewer: () => failed.push(['newer']), serverRelease: async () => app.server, tooOld: () => app.old ?? false,
    get, savesData: () => app.saves, load: async (url) => { loads.push(url); if (app.noLoad-- > 0) throw new TypeError('404'); return app; } });
  app.noLoad = 0;
  app.saves = false;
  app.readied = [];
  app.getReady = async (name) => { if (app.noReady-- > 0) throw new Error('no room'); app.readied.push(name); };
  app.server = 'r1';
  const click = (name) => { const b = { dataset: { appOpen: name } }; clicks.forEach((f) => f({ target: { closest: () => b } })); };
  return { ...screens, app, got, loads, failed, logged, drawn, waits, click };
}
const shown = (d) => d.hosts.map((h) => h.children.map((c) => c.name).join());

test('a control with data-app-open opens the screen in its dialog; the app is loaded once', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.click('a');
  assert.ok(a.open, 'the dialog opens at once, before the app has come');
  assert.ok(a.hosts[0].attrs.has('aria-busy'));
  await tick();
  assert.deepEqual(shown(a), ['a']);
  assert.ok(!a.hosts[0].attrs.has('aria-busy'));
  a.close();
  await tick();
  assert.deepEqual(shown(a), [''], 'the screen goes with its dialog');
  await p.open('a', { data: { n: 7 } });
  assert.deepEqual(a.hosts[0].children[0].data, { n: 7 });
  assert.deepEqual(p.loads, ['/app/main-X.js']);
});

test('closed and opened again while it loads: one screen, the later', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.slow = true;
  const first = p.open('a', { data: 1 });
  a.close();
  const second = p.open('a', { data: 2 });            // before the close event of the first
  await tick();
  p.waits.forEach((go) => go());
  await Promise.all([first, second]);
  await tick();
  assert.deepEqual(a.hosts[0].children.map((c) => c.data), [2]);
  assert.ok(!a.hosts[0].attrs.has('aria-busy'));
});

test('the wait of a second opening shows until that one is there', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.slow = true;
  const first = p.open('a'), second = p.open('a');
  await tick();
  p.waits.shift()();
  await first;
  assert.ok(a.hosts[0].attrs.has('aria-busy'));
  p.waits.shift()();
  await second;
  assert.ok(!a.hosts[0].attrs.has('aria-busy'));
});

test('closed while it loads: nothing is drawn in it afterwards', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.slow = true;
  const opening = p.open('a');
  await tick();
  a.close();
  await tick();
  p.waits.forEach((go) => go());
  await opening;
  assert.deepEqual(shown(a), ['']);
  assert.deepEqual(p.drawn, ['not a'], 'and it is told so before it is made');
});

test('a screen whose end throws does not stop the next one', async () => {
  const a = dialogOf('a'), b = dialogOf('b'), p = pageWith(a, b);
  p.app.badEnd = true;
  await p.open('a');
  await p.open('b');
  await tick();
  a.close();
  await tick();
  assert.deepEqual([shown(a), b.open, shown(b)], [[''], true, ['b']]);
  assert.match(p.logged.join(), /the end broke/);
  p.close(b.hosts[0]);
  assert.deepEqual(shown(b), ['']);
});

// Season review over Careers: closing it leads back to what was under it.
test('another screen over the first: the first one stays under it, as it was, and each closes with its own dialog', async () => {
  const a = dialogOf('a'), b = dialogOf('b'), p = pageWith(a, b);
  await p.open('a', { data: 1 });
  const under = a.hosts[0].children[0];
  await p.open('b');
  await tick();
  assert.deepEqual([a.open, b.open, shown(a), shown(b)], [true, true, ['a'], ['b']]);
  b.close();
  await tick();
  assert.deepEqual([a.open, shown(b)], [true, ['']]);
  assert.equal(a.hosts[0].children[0], under, 'not made again');
  await p.open('b');
  a.close();                                          // the lower one first
  await tick();
  assert.deepEqual([shown(a), shown(b), b.open], [[''], ['b'], true]);
});

test('two screens in one dialog: each in its place, and both go with the dialog', async () => {
  const d = dialogOf('d', 2), p = pageWith(d);
  await p.open('a', { host: d.hosts[0] });
  await p.open('b', { host: d.hosts[1] });
  assert.deepEqual(shown(d), ['a', 'b']);
  await p.open('b', { host: d.hosts[1], data: 2 });
  assert.deepEqual([shown(d), d.hosts[1].children[0].data], [['a', 'b'], 2], 'the same place again: another screen in it');
  p.close(d.hosts[0]);
  assert.deepEqual(shown(d), ['', 'b']);
  await p.open('a', { host: d.hosts[0] });
  d.close();
  await tick();
  assert.deepEqual(shown(d), ['', '']);
});

test('a dialog closed and opened again on another tab: the late close event finds nothing of the first left', async () => {
  const d = dialogOf('d', 2), p = pageWith(d);
  await p.open('a', { host: d.hosts[0] });
  d.close();
  await p.open('b', { host: d.hosts[1] });             // before the close event
  await tick();
  assert.deepEqual([d.open, shown(d)], [true, ['', 'b']]);
});

test('a line in place of a screen, under another screen: a new language draws it again too', async () => {
  const a = dialogOf('a'), b = dialogOf('b'), p = pageWith(a, b);
  p.app.noLoad = 1;
  await p.open('a');
  await p.open('b');
  const { setLanguage } = await import('../i18n.js');
  await setLanguage('de', { keep: false }).catch(() => {});
  assert.doesNotMatch(lineIn(a), /^This page/);
  await setLanguage('en', { keep: false }).catch(() => {});
  assert.match(lineIn(a), /^This page/);
});

// Saved games' Careers: a screen in one tab of a dialog that is otherwise plain.
test('a screen in a tab: it opens in the host it is given, and close() takes it away while the dialog stays', async () => {
  const d = dialogOf('saves', 2), p = pageWith(d);
  d.showModal();
  await p.open('careers', { host: d.hosts[1] });
  assert.deepEqual(shown(d), ['', 'careers']);
  p.close(d.hosts[0]);
  assert.deepEqual(shown(d), ['', 'careers'], 'not this one\'s host');
  p.close(d.hosts[1]);
  assert.deepEqual(shown(d), ['', '']);
  assert.ok(d.open);
});

test('a load that failed is told once, and the next opening tries again', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.noLoad = 1;
  await p.open('a');
  assert.deepEqual(p.failed.map(([m]) => m), ['404']);
  assert.ok(!a.hosts[0].attrs.has('aria-busy'));
  a.close();
  await tick();
  await p.open('a');
  assert.deepEqual([shown(a), p.loads.length, p.failed.length], [['a'], 2, 1]);
});

// Safari never asks again for a script whose import failed, for as long as the page lives.
test('the files are fetched before they are imported, so a connection that failed can be tried again', async () => {
  for (const [gone, again] of [[/main-X/, ['/app/main-X.js', '/app/chunk-Z.js']], [/chunk-Z/, ['/app/chunk-Z.js']], [/a-YYYYYYYY/, ['/app/a-YYYYYYYY.js', '/app/chunk-Z.js']]]) {
    const a = dialogOf('a'), p = pageWith(a);
    p.app.gone = gone;
    await p.open('a');
    assert.match(p.failed[0][0], new RegExp(`${gone.source}\\.js gave 404`));
    assert.deepEqual([p.failed.length, p.loads], [1, []], 'told once, and nothing is imported while one of them is missing');
    p.app.gone = null; p.got.length = 0;
    await p.open('a');
    assert.deepEqual([shown(a), p.loads, p.got], [['a'], ['/app/main-X.js'], again], 'only what had not come');
    p.got.length = 0;
    await p.open('a');
    assert.deepEqual(p.got, []);
  }
});

test('an opening that failed after its dialog was closed is not told', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.slow = true; p.app.fails = 1;
  const opening = p.open('a');
  await tick();
  a.close();
  await tick();
  p.waits.forEach((go) => go());
  await opening;
  assert.equal(p.failed.length, 0);
});

test('without a build, and with a name no dialog has', async () => {
  const a = dialogOf('a'), failed = [];
  const doc = { querySelectorAll: () => a.hosts, querySelector: (q) => (q === '#a [data-app]' ? a.hosts[0] : null), addEventListener() {} };
  const { open } = mountAppScreens({ info: async () => ({ app: null, release: 'r1' }), page: {}, doc, onFail: (e) => failed.push(e.message), load: () => assert.fail('nothing to load'), serverRelease: async () => 'r1' });
  await open('a');
  assert.match(failed[0], /web\/app is not built: node web\/build-app\.mjs/);
  await assert.rejects(() => open('nowhere'), /nowhere/);
});

// ---- The line in place of a screen that did not come. ----

const lineIn = (d) => d.hosts[0].children.map((c) => c.textContent).join();

test('why a screen did not come: another release on the server, the connection, a browser too old', () => {
  const cannot = new TypeError('Failed to fetch dynamically imported module');
  assert.match(failText(cannot, { release: 'r1', server: 'r2' }).text, /^The site has a newer version/);
  assert.match(failText(cannot, { release: 'r1', server: 'r1' }).text, /^This page could not be loaded/);
  assert.match(failText(cannot, { release: 'r1', server: null }).text, /^This page could not be loaded/, 'no answer');
  assert.match(failText(cannot, { release: undefined, server: 'r2' }).text, /^This page could not be loaded/, 'a tab that knows no release of its own');
  assert.match(failText(new SyntaxError('Unexpected token'), { release: 'r1', server: 'r2' }).text, /^This screen needs a newer browser/);
});

// An older browser reads the code and stops in it: some call of it is not there.
test('all files came and the screen broke: in a browser too old for it the line says so, else it can be tried again', async () => {
  for (const [old, line, again] of [[true, /^This screen needs a newer browser/, false], [false, /^This page could not be loaded/, true]]) {
    const a = dialogOf('a'), p = pageWith(a);
    p.app.old = old;
    p.app.fails = 1;
    await p.open('a');
    assert.match(lineIn(a), line);
    assert.equal(Boolean(a.hosts[0].querySelector('.app-again')), again);
    const b = dialogOf('a'), q = pageWith(b);
    q.app.old = old; q.app.gone = /a-YYYYYYYY/;
    await q.open('a');
    assert.match(lineIn(b), /^This page could not be loaded/, 'a file that did not come has nothing to do with the browser');
  }
});

test('the line stands in the screen\'s place, New version is offered only when there is one, and the next opening clears it', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.noLoad = 1; p.app.server = 'r2';
  await p.open('a');
  assert.match(lineIn(a), /^The site has a newer version/);
  assert.deepEqual(p.failed, [['404'], ['newer']]);
  await p.open('a');
  assert.deepEqual(shown(a), ['a']);
  a.close(); await tick();
  p.app.fails = 1; p.app.server = 'r1';
  await p.open('a');
  assert.match(lineIn(a), /^This page could not be loaded/);
  assert.equal(p.failed.filter(([m]) => m === 'newer').length, 1);
});

test('the line is in the page\'s language, also after a change', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.noLoad = 1;
  await p.open('a');
  const { setLanguage } = await import('../i18n.js');
  await setLanguage('de', { keep: false }).catch(() => {});
  assert.doesNotMatch(lineIn(a), /^This page/);
  await setLanguage('en', { keep: false }).catch(() => {});
  assert.match(lineIn(a), /^This page/);
});

test('Try again opens the screen as it was asked for, and stands only where that can help', async () => {
  const a = dialogOf('a'), p = pageWith(a), again = () => a.hosts[0].querySelector('.app-again');
  p.app.noLoad = 2;
  await p.open('a', { data: { n: 7 } });
  assert.equal(again().textContent, 'Try again');
  await again().onclick();
  assert.match(lineIn(a), /^This page could not be loaded/, 'still gone');
  await again().onclick();
  assert.deepEqual(a.hosts[0].children.map((c) => c.data), [{ n: 7 }]);
  a.close(); await tick();
  p.app.fails = 1; p.app.server = 'r2';
  await p.open('a');
  assert.equal(again(), null, 'the server has another release: it would fail again');
});

test('closed before the server said why: no line', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.noLoad = 1;
  let answer;
  p.app.server = new Promise((r) => { answer = r; });
  const opening = p.open('a');
  await tick();
  a.close();
  await tick();
  answer('r2');
  await opening;
  assert.equal(lineIn(a), '');
});

// The page's own line for what it reads ("Opening the saved game…") goes on until the screen stands: no empty place between the two.
// Anything else in the place goes at once, and the place says that a screen is coming (index.html draws the ring by it).
test('the line of the page stays until the screen stands, and nothing else does', async () => {
  const a = dialogOf('a'), p = pageWith(a), [host] = a.hosts;
  const lineOf = (cls) => ({ name: cls, classList: { contains: (c) => c === cls }, style: {}, remove() { host.children = host.children.filter((c) => c !== this); } });
  p.app.slow = true;
  host.children = [lineOf('old'), lineOf('cm-wait')];
  p.open('a');
  await tick();
  assert.deepEqual(shown(a), ['cm-wait']);
  assert.ok(host.attrs.has('data-coming') && host.attrs.has('aria-busy'));
  p.waits.shift()();
  await tick();
  assert.deepEqual(shown(a), ['a']);
  assert.ok(!host.attrs.has('data-coming') && !host.attrs.has('aria-busy'));
  // Closed before it came: no line is left behind, and the place waits for nothing.
  a.close();
  await tick();
  host.children = [lineOf('cm-wait')];
  p.open('a');
  await tick();
  a.close();
  await tick();
  p.waits.shift()();
  await tick();
  assert.deepEqual(shown(a), ['']);
  assert.ok(!host.attrs.has('data-coming'));
});

test('ahead: the screens are got ready one after another and nothing is drawn; the opening fetches and loads nothing again', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  await p.ahead('a', 'b');
  assert.deepEqual(p.app.readied, ['a', 'b']);
  assert.equal(p.loads.length, 1, 'one application');
  assert.deepEqual([a.open, p.drawn], [false, []]);
  const files = [...p.got];
  assert.equal(new Set(files).size, files.length, files.join());
  await p.open('a');
  await p.ahead('a', 'b');
  assert.deepEqual([shown(a), p.got, p.loads.length], [['a'], files, 1]);
});

test('ahead: a screen opened while it is on its way comes, from the same fetch and the same application', async () => {
  const a = dialogOf('a'), p = pageWith(a), before = p.ahead('a');
  await p.open('a');
  await before;
  assert.deepEqual([shown(a), p.loads.length, new Set(p.got).size], [['a'], 1, p.got.length]);
});

test('ahead: what does not come is not told, and the opening tries again', async () => {
  for (const break_ of [(p) => { p.app.gone = /./; }, (p) => { p.app.noLoad = 1; }, (p) => { p.app.noReady = 1; }]) {
    const a = dialogOf('a'), p = pageWith(a);
    break_(p);
    await p.ahead('a', 'b');
    assert.deepEqual([p.failed, p.logged, a.open, p.app.readied], [[], [], false, []]);
    p.app.gone = null;
    await p.open('a');
    assert.deepEqual([shown(a), p.failed], [['a'], []]);
  }
});

test('ahead: with data saving on nothing is fetched before it is asked for', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.saves = true;
  await p.ahead('a');
  assert.deepEqual([p.got, p.loads], [[], []]);
  await p.open('a');
  assert.deepEqual(shown(a), ['a']);
});

test('ahead: waits while a screen is on its way, and goes on once it is drawn', async () => {
  const a = dialogOf('a'), p = pageWith(a);
  p.app.slow = true;
  const opening = p.open('a');
  await tick();
  const n = p.got.length, before = p.ahead('b');
  await new Promise((r) => setTimeout(r, 250));
  assert.deepEqual([p.got.length, p.app.readied], [n, []]);
  p.waits.forEach((go) => go());
  await opening;
  await before;
  assert.deepEqual([shown(a), p.app.readied], [['a'], ['b']]);
});

test('ahead: waits for each opening on its way without asking for quiet moments meanwhile, also when that one is closed', async () => {
  const a = dialogOf('a', 2), p = pageWith(a), real = globalThis.requestIdleCallback;
  let asked = 0;
  globalThis.requestIdleCallback = (fn) => { asked++; setTimeout(fn); };
  try {
    p.app.slow = true;
    const one = p.open('a', { host: a.hosts[0] }), two = p.open('a', { host: a.hosts[1] });
    await tick();
    const before = p.ahead('b');
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual([asked, p.app.readied], [0, []]);
    p.close(a.hosts[0]);                                // it never comes
    p.waits[1]();
    await two;
    await before;
    assert.deepEqual(p.app.readied, ['b']);
    p.waits[0]();
    await one;
  } finally { globalThis.requestIdleCallback = real; p.waits.forEach((go) => go()); a.close(); }
});
