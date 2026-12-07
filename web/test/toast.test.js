// The page's messages (web/ui.js toast): one at a time, each for its own time, none dropped unseen.
import test from 'node:test';
import assert from 'node:assert/strict';

// A stand-in document: #toasts with children that can be added and removed.
function fakeDoc() {
  const host = { children: [], appendChild(el) { el.isConnected = true; el.remove = () => { el.isConnected = false; host.children.splice(host.children.indexOf(el), 1); }; host.children.push(el); } };
  globalThis.document = { getElementById: (id) => (id === 'toasts' ? host : null), createElement: () => ({ className: '', textContent: '' }) };
  return host;
}
const showing = (host) => host.children.map((c) => c.textContent);

test('a long message keeps its own time when another comes, and the next waits for it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const host = fakeDoc();
  const { toast } = await import(`../ui.js?a`);
  toast('too large for Cloud Saves', { ms: 12000, kind: 'bad' });
  toast('1 saved game came from the cloud');
  t.mock.timers.tick(11900);
  assert.deepEqual(showing(host), ['too large for Cloud Saves'], 'the 12 s message still shows at 11.9 s');
  t.mock.timers.tick(200);
  assert.deepEqual(showing(host), ['1 saved game came from the cloud'], 'then the next');
  t.mock.timers.tick(2600);
  assert.deepEqual(showing(host), []);
});

test('six messages in a row: every one shows, in order, none dropped', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const host = fakeDoc();
  const { toast } = await import(`../ui.js?b`);
  const seen = [];
  const texts = ['m1', 'm2', 'm3', 'kept as m4 (other device)', 'm5', 'm6'];
  texts.forEach((m, i) => toast(m, i === 3 ? { ms: 9000, kind: 'bad' } : {}));
  for (let i = 0; i < 400; i++) { const s = showing(host)[0]; if (s && s !== seen.at(-1)) seen.push(s); t.mock.timers.tick(100); }
  assert.deepEqual(seen, texts);
});

test('only one at a time, and the same text again only moves its time on', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const host = fakeDoc();
  const { toast } = await import(`../ui.js?c`);
  toast('a'); toast('b'); toast('a');
  assert.deepEqual(showing(host), ['a']);
  t.mock.timers.tick(2700);
  assert.deepEqual(showing(host), ['b']);
});
