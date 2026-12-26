// What's new for each player (web/README.md, "What's new"): which features the panel tells whom of, and when, from the owner's change on
// Admin to the panel: the real store of the days (early.mjs), the real panel (whatsnew.js mountWhatsNew) in browsers with a storage of
// their own, and an account that keeps what cloud.mjs setShown keeps. On the page itself: whatsnew-check.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createEarly } from '../early.mjs';
import { FEATURES_KEY, NEWS_KEY, mountWhatsNew } from '../whatsnew.js';
import { setPretend } from '../christmas.js';
import { movableSetting } from '../move.js';

const word = (key, o = {}) => ({ key, name: key, title: key.toUpperCase(), line: 'L', where: 'saves', ...o });
// shortlist and pinch-zoom: what the site had before (features.js RELEASED_BEFORE).
const LIST = [word('shortlist'), word('pinch-zoom'), word('one'), word('two'), word('three'), word('half', { needs: ['one'] }),
  word('gift', { everyone: true }), word('club', { legends: true }), { key: 'mute', name: 'No words' }];
const NEWS = [{ id: '2027-01-05', date: '2027-01-05', game: 'BIG' }, { id: '2026-12-18', date: '2026-12-18', game: 'G2' }, { id: '2026-12-07', date: '2026-12-07', game: 'G1' }];

function memStore(files = {}) {
  const m = new Map(Object.entries(files).map(([k, v]) => [k, { body: Buffer.from(JSON.stringify(v)), etag: k }])); let n = 0;
  return { broken: false, async getWithEtag(k) { if (this.broken) throw new Error('down'); return m.get(k) ?? null; },
    file: (k) => JSON.parse(m.get(k)?.body.toString() ?? 'null'),
    async put(k, body, { ifMatch = null, ifAbsent = false } = {}) { if ((ifAbsent && m.has(k)) || (ifMatch && m.get(k)?.etag !== ifMatch)) return null; m.set(k, { body, etag: `e${n++}` }); return m.get(k).etag; } };
}
// The world: a clock, the owner's changes, accounts, browsers.
function world({ start = '2027-01-05T10:00:00Z', news = NEWS, files = { 'early/features.json': { shortlist: '2026-12-01', 'pinch-zoom': '2026-12-01' } }, starts = true, features = LIST } = {}) {
  let t = Date.parse(start);
  const store = memStore(files), early = createEarly({ s3: store, features, now: () => t, starts });
  const w = { store, early,
    at(when) { t = Date.parse(when.includes('T') ? when : `${when}T10:00:00Z`); setPretend(when.slice(0, 10)); },
    // The owner: { key: [legends, everyone] }.
    async owner(days) { const seen = Object.fromEntries((await early.plan()).map((f) => [f.key, { legends: f.legends, everyone: f.everyone }]));
      await early.change(Object.entries(days).map(([key, [legends, everyone]]) => ({ key, legends, everyone, was: seen[key] }))); },
    account: (email, level = 'free') => ({ email, level, shown: { news: null, tour: false } }),
    browser: (local = {}) => ({ local: new Map(Object.entries(local)) }),
    // A start of the page in a browser, by an account or a guest (null): what the panel told, or null for no panel.
    async start(browser, who = null, { returning = true, close = true, replay = null, pretend = null, mid = null } = {}) {
      const els = {}, el = () => { const on = {}; return { open: false, hidden: true, dataset: {}, dispatchEvent() {}, innerHTML: '', classList: { toggle(c, v) { this[c] = v; } }, addEventListener: (e, f) => { on[e] = f; }, setAttribute() {}, focus() {}, hasAttribute: () => true,
        querySelectorAll: () => [], querySelector: () => null, showModal() { this.open = true; }, close() { this.open = false; on.close?.(); }, click() { on.click?.(); } }; };
      const me = async () => ({ user: who && { email: who.email, shown: { ...who.shown } }, early: await early.page({ level: who?.level ?? 'free', at: pretend ? Date.parse(`${pretend}T12:00:00Z`) : null }), ...(pretend ? { pretend } : {}) });
      const account = { me: null, posted: [], onAccountChange(f) { this.change = f; }, async setShown(up) {
        this.posted.push(up);
        for (const k of ['news', 'everyone', 'legends']) if (up[k] && !(who.shown[k] >= up[k])) who.shown[k] = up[k];
        this.me.user.shown = { ...who.shown }; return true; } };
      const page = mountWhatsNew({ account, news, features, replay: () => replay, doc: { getElementById: (id) => (els[id] ??= el()) },
        storage: { getItem: (k) => browser.local.get(k) ?? null, setItem: (k, v) => browser.local.set(k, String(v)) } });
      account.ready = me().then((x) => { account.me = x; account.change(); });
      const run = page.atStart({ returning });
      for (let i = 0; i < 20 && !els.whatsnew.open; i++) await new Promise((r) => setImmediate(r));
      const body = els['whatsnew-body'].innerHTML, told = els.whatsnew.open ? { features: [...body.matchAll(/<li>\s*<span class="wn-icon">.*?<b>(.*?)<\/b>/gs)].map((x) => x[1].toLowerCase()), body } : null;
      if (told && !close) return told;
      if (mid) await mid(account);
      if (told) els.whatsnew.close();
      await run; await account.ready;
      this.last = { account, page, els };
      return told;
    } };
  w.at(start);
  return w;
}
const told = (x) => x?.features ?? null;
// A returning guest and accounts who have had the version of 5 January for a day: nothing new is left for them.
async function settled(w, ...whos) { for (const [b, a] of whos) await w.start(b, a); }

test('a wave between two releases: a Club Legend is told on the Club Legends\' day, everyone else on theirs, each once', async () => {
  const w = world(), legend = w.account('l@x', 'legend'), free = w.account('f@x'), L = w.browser(), F = w.browser(), G = w.browser();
  await settled(w, [L, legend], [F, free], [G, null]);
  await w.owner({ one: ['2027-01-10', '2027-01-20'], two: ['2027-01-10', '2027-01-20'] });
  w.at('2027-01-09');
  assert.deepEqual([await w.start(L, legend), await w.start(F, free)], [null, null], 'planned is not released');
  w.at('2027-01-10T00:00:00Z');
  const x = await w.start(L, legend);
  assert.deepEqual([told(x), await w.start(F, free), await w.start(G)], [['one', 'two'], null, null], 'several at once: one panel');
  assert.match(x.body, /Early access/);
  assert.match(x.body, /Updated Jan 10, 2027/, 'the day they opened, not the release\'s');
  assert.equal(await w.start(L, legend), null, 'once');
  w.at('2027-01-20');
  assert.deepEqual([await w.start(L, legend), told(await w.start(F, free)), told(await w.start(G))], [null, ['one', 'two'], ['one', 'two']], 'not again for whoever had it early');
  assert.deepEqual([await w.start(F, free), await w.start(G)], [null, null]);
});

test('new things only: no list of what comes, no offer to join; Help has both, and what is new too', async () => {
  const w = world(), F = w.browser(), free = w.account('f@x');
  await settled(w, [F, free]);
  await w.owner({ one: ['2027-01-06', '2027-01-07'], two: ['2027-01-06', '2027-01-30'] });
  w.at('2027-01-07');
  const x = await w.start(F, free);
  assert.ok(!/Coming soon|Become a Club Legend|Game update|BIG/.test(x.body), x.body);
  w.last.page.openFromHelp();
  assert.match(w.last.els['whatsnew-body'].innerHTML, /Coming soon/);
});

test('a new release of the site: its news and the features in one panel', async () => {
  const w = world({ start: '2027-01-04T10:00:00Z' }), F = w.browser(), free = w.account('f@x');
  await settled(w, [F, free]);
  await w.owner({ one: ['2027-01-04', '2027-01-05'] });
  w.at('2027-01-06');
  const x = await w.start(F, free);
  assert.match(x.body, /BIG/);
  assert.deepEqual(told(x), ['one']);
  assert.equal(await w.start(F, free), null);
});

test('released in the middle of a day: told also to whoever was here earlier that day, on each device once', async () => {
  const w = world(), a = w.account('l@x', 'legend'), A = w.browser(), B = w.browser();
  w.at('2027-01-10T09:00:00Z');
  await w.owner({ one: ['2027-01-10', null] });
  w.at('2027-01-10T09:30:00Z');
  assert.deepEqual([told(await w.start(A, a)), await w.start(B, a)], [['one'], null]);
  w.at('2027-01-10T15:00:00Z');
  await w.owner({ two: ['2027-01-10', null] });
  w.at('2027-01-10T15:10:00Z');
  assert.deepEqual([told(await w.start(B, a)), await w.start(A, a)], [['two'], null], 'the second wave of the day, and only it');
});

test('away for weeks: all since then in one panel', async () => {
  const w = world(), F = w.browser(), G = w.browser(), free = w.account('f@x');
  await settled(w, [F, free], [G, null]);
  await w.owner({ one: ['2027-01-10', '2027-01-20'] });
  w.at('2027-02-10'); await w.owner({ two: ['2027-02-10', '2027-02-24'], gift: ['2027-02-12', null] });
  w.at('2027-06-30');
  for (const [b, a] of [[F, free], [G, null]]) assert.deepEqual([told(await w.start(b, a)), await w.start(b, a)], [['one', 'two', 'gift'], null]);
});

test('becomes a Club Legend: what opens to them by it, once; the membership ends: none of it twice, then or later', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser(), B = w.browser();
  await w.owner({ one: ['2027-01-06', '2027-01-08'], two: ['2027-01-06', '2027-01-25'], three: ['2027-01-20', '2027-02-05'] });
  w.at('2027-01-09');
  assert.deepEqual(told(await w.start(A, a)), ['one']);
  a.level = 'legend'; w.at('2027-01-11');
  assert.deepEqual([told(await w.start(A, a)), await w.start(A, a), await w.start(B, a)], [['two'], null, null], 'two was out for five days already');
  a.level = 'free'; w.at('2027-01-15');
  assert.deepEqual([await w.start(A, a), await w.start(B, a)], [null, null]);
  w.at('2027-01-25');
  assert.deepEqual([await w.start(B, a), await w.start(A, a)], [null, null], 'two opens to everyone: seen as a Club Legend, on this device or another');
  w.at('2027-02-05');
  assert.deepEqual([told(await w.start(A, a)), await w.start(B, a)], [['three'], null], 'three came to Club Legends when they were none');
  a.level = 'legend';
  assert.equal(await w.start(A, a), null, 'a Club Legend again, nothing new');
});

test('two devices of one account: told on one; the other, a new one and one that could not reach the account', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser(), B = w.browser();
  await settled(w, [A, a], [B, a]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'] });
  w.at('2027-01-08');
  assert.deepEqual([told(await w.start(A, a)), await w.start(B, a), await w.start(w.browser(), a)], [['one'], null, null]);
  a.shown = { ...a.shown, everyone: '2027-01-05' };              // the account did not take A's
  assert.equal(await w.start(A, a), null);
  assert.equal(a.shown.everyone, '2027-01-08', 'and A\'s goes up at the next start');
});

test('a guest who signs in: the account\'s own marker counts, and neither marks the other', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser(), other = w.browser();
  await settled(w, [A, null], [A, a]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'] });
  w.at('2027-01-08');
  await w.start(other, a);
  assert.deepEqual([told(await w.start(A)), await w.start(A, a), await w.start(A)], [['one'], null, null], 'the account saw it on another device');
  const b = w.account('b@x'); b.shown = { news: '2027-01-05', tour: true, everyone: '2027-01-05' };
  assert.deepEqual(told(await w.start(A, b)), ['one'], 'an account that did not see it is told, whatever the guest of this browser saw');
});

test('the owner moves a day, takes a feature back or clears it: never told twice, nor before it is out', async () => {
  const w = world(), a = w.account('a@x'), l = w.account('l@x', 'legend'), A = w.browser(), L = w.browser(), late = w.account('late@x'), T = w.browser();
  await settled(w, [A, a], [L, l], [T, late]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'], two: ['2027-01-06', '2027-01-08'] });
  w.at('2027-01-08');
  assert.deepEqual([told(await w.start(A, a)), told(await w.start(L, l))], [['one', 'two'], ['one', 'two']]);
  // one's day for everyone moves on; two is taken back whole.
  await w.owner({ one: ['2027-01-06', '2027-01-20'], two: [null, null] });
  w.at('2027-01-12');
  assert.deepEqual([await w.start(A, a), await w.start(L, l), await w.start(T, late)], [null, null, null]);
  await w.owner({ two: ['2027-01-12', '2027-01-20'] });
  assert.deepEqual([await w.start(L, l), await w.start(w.browser(), l)], [null, null]);
  w.at('2027-01-20');
  assert.deepEqual([await w.start(w.browser(), a), await w.start(A, a), await w.start(L, l)], [null, null, null], 'on a device where it was never told, too');
  assert.deepEqual(told(await w.start(T, late)), ['one', 'two'], 'who came only while it was away is told');
  // A day moved before it came: told on the new one.
  await w.owner({ three: ['2027-01-21', '2027-01-22'] });
  await w.owner({ three: ['2027-01-24', null] });
  w.at('2027-01-23');
  assert.deepEqual([await w.start(L, l), await w.start(A, a)], [null, null]);
  w.at('2027-01-24');
  assert.deepEqual([told(await w.start(L, l)), await w.start(A, a)], [['three'], null], 'cleared: no day for everyone');
});

test('a day in the past given to a feature that was not out: it opened now, and whoever was here since that day is told', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser();
  await w.owner({ one: ['2027-01-05', '2027-01-05'] });
  w.at('2027-01-10');
  await w.start(A, a);
  await w.owner({ two: ['2027-01-04', '2027-01-04'] });
  assert.deepEqual([told(await w.start(A, a)), await w.start(A, a)], [['two'], null]);
});

test('the Club Legends\' for good, and one that every player gets at once', async () => {
  const w = world(), a = w.account('a@x'), l = w.account('l@x', 'legend'), A = w.browser(), L = w.browser();
  await settled(w, [A, a], [L, l]);
  await w.owner({ club: ['2027-01-08', null], gift: ['2027-01-09', null], mute: ['2027-01-08', '2027-01-08'] });
  w.at('2027-01-08');
  assert.deepEqual([told(await w.start(L, l)), await w.start(A, a)], [['club'], null], 'one without words is never told of');
  w.at('2027-01-09');
  assert.deepEqual([told(await w.start(L, l)), told(await w.start(A, a)), told(await w.start(w.browser({ [NEWS_KEY]: '2027-01-05' })))], [['gift'], ['gift'], ['gift']]);
  w.at('2027-03-09');
  assert.equal(await w.start(A, a), null);
});

test('a feature that needs another: told once the other is out to this player as well', async () => {
  const w = world(), a = w.account('a@x'), l = w.account('l@x', 'legend'), A = w.browser(), L = w.browser();
  await settled(w, [A, a], [L, l]);
  await w.owner({ half: ['2027-01-06', '2027-01-07'] });
  w.at('2027-01-07');
  assert.deepEqual([await w.start(L, l), await w.start(A, a)], [null, null]);
  await w.owner({ one: ['2027-01-10', '2027-01-20'], two: ['2027-01-09', '2027-01-09'] });
  w.at('2027-01-10');
  assert.deepEqual([told(await w.start(L, l)), told(await w.start(A, a))], [['one', 'two', 'half'], ['two']]);
  w.at('2027-01-20');
  assert.deepEqual([await w.start(L, l), told(await w.start(w.browser(), a))], [null, ['one', 'half']], 'also on another device, from the later of the two days');
});

test('the clock: the server\'s UTC day decides, not the browser\'s', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser();
  await settled(w, [A, a]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'] });
  w.at('2027-01-07T23:59:59Z'); setPretend('2027-01-09');
  assert.equal(await w.start(A, a), null, 'a clock that is ahead');
  w.at('2027-01-08T00:00:00Z'); setPretend('2027-01-06');
  assert.deepEqual(told(await w.start(A, a)), ['one'], 'a clock that is behind');
});

test('a new player: no panel, what is out counts as seen, for the guest and the account; the next wave is told', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser(), l = w.account('l@x', 'legend'), L = w.browser();
  await w.owner({ one: ['2027-01-05', '2027-01-05'], two: ['2027-01-05', '2027-01-20'] });
  for (const [b, who] of [[A, a], [L, l]]) {
    assert.equal(await w.start(b, who, { returning: false }), null);
    assert.equal(w.last.els['help-open'].classList.on, false, 'no dot on Help');
    assert.deepEqual([await w.start(b, who), await w.start(b)], [null, null]);
  }
  w.at('2027-01-20');
  assert.deepEqual([told(await w.start(A, a)), told(await w.start(A)), await w.start(L, l)], [['two'], ['two'], null]);
  // An account that saw an older release elsewhere keeps its place on a new device.
  const old = w.account('o@x'), N = w.browser(); old.shown = { news: '2026-12-18', tour: true };
  await w.start(N, old, { returning: false });
  assert.deepEqual(old.shown, { news: '2026-12-18', tour: true });
});

// The markers of the page of before: a release id alone.
test('the first start after this change: of what the page of before had, nothing again to those who saw it; the new ones, once', async () => {
  const files = { 'early/features.json': { shortlist: '2026-12-10', 'pinch-zoom': '2026-12-20' },
    'early/release.json': { planned: { one: { legends: '2027-01-02', everyone: '2027-01-20' } } } };
  const w = world({ files }), l = w.account('l@x', 'legend'), a = w.account('a@x');
  l.shown = { news: '2026-12-18', tour: true }; a.shown = { news: '2026-12-18', tour: true };
  const x = await w.start(w.browser(), l), y = await w.start(w.browser(), a), g = await w.start(w.browser({ [NEWS_KEY]: '2026-12-18' }));
  assert.deepEqual([told(x), told(y), told(g)], [['one'], [], []], 'pinch-zoom opened after 18 December: it may have been in that panel');
  assert.match(y.body, /BIG/);
  assert.deepEqual([await w.start(w.browser(), l), await w.start(w.browser(), a)], [null, null]);
  // Away since the release of 7 December: what opened from the day of the next one was in no panel of theirs.
  const b = w.account('b@x'); b.shown = { news: '2026-12-07', tour: true };
  assert.deepEqual(told(await w.start(w.browser(), b)), ['pinch-zoom']);
  // The latest release seen, by the page of before (a way back): only what that page did not have.
  const c = w.account('c@x', 'legend'); c.shown = { news: '2027-01-05', tour: true };
  assert.deepEqual(told(await w.start(w.browser(), c)), ['one']);
});

test('the Christmas week, when every account was a Club Legend: what they had early then is not told again on its day for everyone', async () => {
  const news = [...NEWS.slice(0, 1), { id: '2026-12-24', date: '2026-12-24', until: '2027-01-02', note: 'N' }, ...NEWS.slice(1)];
  const w = world({ news, files: { 'early/features.json': { shortlist: '2026-12-10', 'pinch-zoom': '2027-01-07' } } }), a = w.account('a@x'), A = w.browser(), G = w.browser({ [NEWS_KEY]: '2026-12-24' });
  a.shown = { news: '2026-12-24', tour: true };
  assert.deepEqual([told(await w.start(A, a)), told(await w.start(G))], [[], []]);
  w.at('2027-01-07');
  assert.deepEqual([await w.start(A, a), await w.start(w.browser(), a), told(await w.start(G))], [null, null, ['pinch-zoom']], 'a guest was none');
});

test('the main site\'s first run: a planned day that has passed opened now, so it is told also to who saw a later moment', async () => {
  const w = world({ files: { 'early/features.json': { shortlist: '2026-12-01', 'pinch-zoom': '2026-12-01' }, 'early/release.json': { planned: { one: { legends: '2026-12-28', everyone: '2027-01-02' }, two: { legends: '2026-12-28', everyone: '2027-01-20' } } } } });
  const l = w.account('l@x', 'legend'); l.shown = { news: '2027-01-05', tour: true, everyone: '2027-01-04', legends: '2027-01-04' };
  assert.deepEqual(told(await w.start(w.browser(), l)), ['one', 'two']);
  assert.deepEqual(w.store.file('early/release.json').came, { one: { legends: '2027-01-05T10:00:00Z', everyone: '2027-01-05T10:00:00Z' }, two: { legends: '2027-01-05T10:00:00Z' } });
});

test('the store that did not answer: no feature told, none taken for seen; the next start tells', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser();
  await settled(w, [A, a]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'] });
  w.at('2027-01-08');
  const cold = world({ start: '2027-01-08T10:00:00Z' }); cold.store.broken = true;
  assert.equal(await cold.start(A, a), null);
  assert.deepEqual(told(await w.start(A, a)), ['one']);
});

test('another player signs in while the panel is open: it marks neither', async () => {
  const w = world(), a = w.account('a@x'), b = w.account('b@x'), A = w.browser();
  await w.start(A, a, { mid: (account) => { account.me = { ...account.me, user: { email: b.email, shown: b.shown } }; } });
  assert.deepEqual([a.shown, b.shown], [{ news: null, tour: false }, { news: null, tour: false }]);
  assert.deepEqual([...A.local.keys()], []);
});

// The preview (early.mjs starts: false): the owner tries each level's panel there.
test('the preview: the replay tells a Club Legend of every feature, a pretend day the others of what is planned for it; nothing is kept', async () => {
  const w = world({ starts: false, files: { 'early/features.json': { shortlist: '2026-12-01', 'pinch-zoom': '2026-12-01' }, 'early/release.json': { planned: { one: { legends: '2027-01-06', everyone: '2027-01-20' }, two: { legends: '2027-01-06', everyone: '2027-02-03' } } } } });
  const boss = w.account('boss@x', 'legend'), A = w.browser();
  boss.shown = { news: '2027-01-05', tour: true, everyone: '2027-01-05', legends: '2027-01-05' };
  const kept = structuredClone(boss.shown);
  assert.deepEqual(told(await w.start(A, boss, { replay: 'returning' })), ['one', 'two', 'three', 'half', 'gift', 'club']);
  assert.deepEqual(w.last.account.posted, []);
  assert.equal(await w.start(A, boss), null, 'the next start is as usual');
  assert.deepEqual(boss.shown, kept, 'a feature without a day on the main site is not marked for it');
  assert.deepEqual(await w.early.days(), ['2027-01-20', '2027-02-03'], 'the days to pretend');
  boss.level = 'free';
  for (const [day, want] of [['2027-01-20', ['one']], ['2027-02-03', ['one', 'two']]]) {
    const B = w.browser(); setPretend(day);
    for (let i = 0; i < 2; i++) {
      const x = await w.start(B, boss, { replay: 'returning', pretend: day });
      assert.deepEqual(told(x), want, `${day}, as often as it is tried`);
      assert.match(x.body, /BIG/);
    }
    assert.deepEqual([...B.local.keys()], []);
  }
  assert.deepEqual((await w.early.page({})).features.one, '2027-01-19', 'a player of the preview has nothing of the plan');
});

test('what the browser keeps: the features under their own key, an account\'s with a hash of its email', async () => {
  const w = world(), a = w.account('a@x'), A = w.browser();
  await settled(w, [A, a], [A, null]);
  const keys = [...A.local.keys()].filter((k) => k.startsWith(FEATURES_KEY)).sort();
  assert.equal(keys.length, 2);
  assert.ok(keys[0] === FEATURES_KEY && /:[0-9a-f]{16}$/.test(keys[1]));
});

test('C587: a guest who moves their saves to the new address is not told again of what they saw at the old one', async () => {
  const w = world(), G = w.browser();
  await settled(w, [G, null]);
  await w.owner({ one: ['2027-01-06', '2027-01-08'], two: ['2027-01-06', '2027-01-20'] });
  w.at('2027-01-08');
  assert.deepEqual(told(await w.start(G)), ['one']);
  const there = w.browser(Object.fromEntries([...G.local].filter(([k]) => movableSetting(k))));
  assert.equal(await w.start(there), null);
  w.at('2027-01-20');
  assert.deepEqual(told(await w.start(there)), ['two'], 'the next one is told there');
});
