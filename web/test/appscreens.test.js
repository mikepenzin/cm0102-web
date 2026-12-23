// Tests of web/appscreens.js: which screen stays when openings, closings and slow loads cross each other, with stand-ins
// of the dialogs and of the built app. The same in a browser with Angular: web/test/app-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mountAppScreens } from '../appscreens.js';

const tick = () => new Promise((r) => setTimeout(r, 0));

// A dialog with one host (or a tab's), whose close event comes late, as the browser's does.
function dialogOf(id, hosts = 1) {
  const on = [];
  const d = { id, open: false, tabIndex: 0, focus() {}, dispatchEvent() {}, showModal() { this.open = true; },
    addEventListener: (type, fn) => { if (type === 'close') on.push(fn); },
    close() { if (this.open) { this.open = false; setTimeout(() => on.forEach((f) => f())); } } };
  d.hosts = Array.from({ length: hosts }, () => ({ children: [], attrs: new Set(), closest: (q) => (q === 'dialog' ? d : null), dataset: {},
    replaceChildren() { this.children = []; }, setAttribute(a) { this.attrs.add(a); }, removeAttribute(a) { this.attrs.delete(a); } }));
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
  const loads = [];
  const screens = mountAppScreens({ main: async () => '/app/main-X.js', page: { log: (t) => logged.push(t) }, doc, onFail: (err, host) => failed.push([err.message, host]),
    load: async (url) => { loads.push(url); if (app.noLoad-- > 0) throw new TypeError('404'); return app; } });
  app.noLoad = 0;
  const click = (name) => { const b = { dataset: { appOpen: name } }; clicks.forEach((f) => f({ target: { closest: () => b } })); };
  return { ...screens, app, loads, failed, logged, drawn, waits, click };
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
  assert.deepEqual([a.open, b.open, shown(b)], [false, true, ['b']]);
  assert.match(p.logged.join(), /the end broke/);
  p.close(b.hosts[0]);
  assert.deepEqual(shown(b), ['']);
});

test('another screen: the first one\'s dialog closes, and its late close event leaves the second alone', async () => {
  const a = dialogOf('a'), b = dialogOf('b'), p = pageWith(a, b);
  await p.open('a');
  await p.open('b');
  await tick();
  assert.equal(a.open, false);
  assert.deepEqual([shown(a), shown(b)], [[''], ['b']]);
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
  const { open } = mountAppScreens({ main: async () => null, page: {}, doc, onFail: (e) => failed.push(e.message), load: () => assert.fail('nothing to load') });
  await open('a');
  assert.match(failed[0], /web\/app is not built: node web\/build-app\.mjs/);
  await assert.rejects(() => open('nowhere'), /nowhere/);
});
