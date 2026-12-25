// web/sharing.js while the picture is still being made (a slow toBlob): the player went to another season, manager or career,
// closed the window (still() false) or the account changed. Then nothing goes out: no sheet, no download, no copied text,
// no upload, no message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSharer } from '../sharing.js';
import { createCareerShare } from '../diarycard.js';

const URL_OF = 'https://cm0102.app/s/abc';
const settle = () => new Promise((r) => setTimeout(r, 0));

// The browser and the page as stand-ins. hold: 'image/png' or 'image/jpeg' pictures wait for release().
async function page(how, run) {
  const { phone = false, link = false, hold = [], refuse = false } = how, waiting = [], before = {};
  const seen = { sheets: [], saved: [], copied: [], told: [], uploads: 0 };
  let who = 'a'; const listeners = [];
  const account = { get me() { return who ? { user: { id: who } } : null; }, onAccountChange: (f) => listeners.push(f) };
  const toBlob = (done, type) => { const give = () => done(new Blob(['x'])); if (hold.includes(type)) waiting.push(give); else give(); };
  // A canvas that takes any drawing (diarycard.js).
  const context = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const canvas = { toBlob, getContext: () => context };
  const a = { remove() {}, click() { seen.saved.push(a.download); } };
  const clipboard = { writeText: async (v) => { seen.copied.push(v); },
    write: async ([item]) => { seen.copied.push(await (await item.data['text/plain']).text()); } };
  const stand = {
    navigator: { clipboard, ...(phone ? { canShare: () => true, share: (d) => { if (!refuse) { seen.sheets.push(d); return Promise.resolve(); } return new Promise((_, no) => waiting.push(() => no(new DOMException('', 'NotAllowedError')))); } } : {}) },
    ClipboardItem: class { constructor(data) { this.data = data; } },
    document: { createElement: (tag) => (tag === 'canvas' ? canvas : a), body: { append() {} } }, matchMedia: () => ({ matches: phone }),
    fetch: async () => { seen.uploads++; if (!link) throw new Error('no connection'); return { ok: true, json: async () => ({ url: URL_OF }) }; },
  };
  for (const [k, value] of Object.entries(stand)) { before[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }); }
  try {
    const how = { log() {}, toast: (x) => seen.told.push(x), account };
    const sharer = createSharer({ ...how, what: 'test' });
    const shown = { now: true };
    const item = (still = () => shown.now) => ({ key: 'k', canvas: () => canvas, title: () => 'T', text: (url) => `words ${url ?? ''}`, file: () => 'a.png', fileTitle: () => 'T', label: 'l', still, onLink: (url) => { seen.link = url; } });
    await run({ sharer, item, shown, seen, how,
      signIn: (id) => { who = id; listeners.forEach((f) => f()); },
      release: async () => { await settle(); for (const give of waiting.splice(0)) give(); await settle(); },
      waiting: () => waiting.length });
  } finally { for (const [k, d] of Object.entries(before)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
}
const nothing = (seen) => assert.deepEqual([seen.sheets, seen.saved, seen.copied, seen.told], [[], [], [], []]);
const LEFT = { 'another season, manager or career, or the window closed': (p) => { p.shown.now = false; }, 'another account': (p) => p.signIn('b'),
  'signed out': (p) => p.signIn(null), 'another account and back': (p) => { p.signIn('b'); p.signIn('a'); } };

for (const [why, leave] of Object.entries(LEFT)) {
  test(`a phone without a link, left while the PNG is made (${why}): no share sheet`, () => page({ phone: true, hold: ['image/png'] }, async (p) => {
    const sent = p.sharer.send(p.item());
    await settle(); await settle();
    assert.equal(p.waiting(), 1);
    leave(p); await p.release(); await sent;
    nothing(p.seen);
  }));
  test(`Save picture, left while the PNG is made (${why}): no download`, () => page({ hold: ['image/png'] }, async (p) => {
    const saved = p.sharer.save(p.item());
    leave(p); await p.release(); await saved;
    nothing(p.seen);
  }));
  test(`a computer without a link, left while the PNG is made (${why}): no download, no more text, no message`, () => page({ hold: ['image/png'] }, async (p) => {
    const sent = p.sharer.send(p.item());
    await settle(); await settle();
    leave(p); await p.release(); await sent;
    assert.deepEqual([p.seen.saved, p.seen.told], [[], []]);
    assert.equal(p.seen.copied.length, 1);                            // what the press itself wrote, while it was still shown
  }));
  test(`left while the picture for a link is made (${why}): nothing is uploaded`, () => page({ phone: true, link: true, hold: ['image/jpeg'] }, async (p) => {
    const sent = p.sharer.send(p.item());
    leave(p); await p.release(); await sent;
    assert.equal(p.seen.uploads, 0);
    nothing(p.seen);
  }));
}

test('there and back while the picture for a link is made: the press there makes a link of its own at once', () => page({ phone: true, link: true, hold: ['image/jpeg'] }, async (p) => {
  let first = true;
  const one = p.sharer.send(p.item(() => first));
  first = false;                                                       // left, and back: another item of the same season
  const two = p.sharer.send(p.item(() => true));
  await p.release(); await Promise.all([one, two]);
  assert.equal(p.seen.uploads, 1);
  assert.equal(p.seen.sheets.length, 1);
}));

test('a link made for one account is not given to another', () => page({ phone: true, link: true }, async (p) => {
  await p.sharer.send(p.item());
  p.signIn('b');
  assert.equal(p.sharer.made(p.item()), undefined);
  await p.sharer.send(p.item());
  assert.equal(p.seen.uploads, 2);
}));

test('a share sheet refused after the account became another one asks for no other press', () => page({ phone: true, refuse: true }, async (p) => {
  const sent = p.sharer.send(p.item());
  await settle(); await settle();
  assert.equal(p.waiting(), 1);
  p.signIn('b'); await p.release(); await sent;
  nothing(p.seen);
}));

test('the text of a career has no link another account made', () => page({ phone: true, link: true }, async (p) => {
  const share = createCareerShare(p.how);
  const career = { id: 'c', name: 'Sam', clubs: [{ id: 1, name: 'Leeds' }], seasons: [], totals: { seasons: 1, titles: 0, cups: 0, wins: 0, sure: true }, best: null, strip: [] };
  career.seasons = [{ year: 2001, label: '2001/02', half: null, comp: { id: 1, name: 'League' }, pos: 2, champions: false, club: { id: 1, name: 'Leeds' } }];
  await share.send(career, { still: () => true, onLink() {} });
  assert.match(share.text(career), /\/s\/abc/);
  p.signIn('b');
  assert.doesNotMatch(share.text(career), /\/s\/abc/);
}));

test("a career's Save picture takes still(): left while the PNG is made, no download", () => page({ hold: ['image/png'] }, async (p) => {
  const share = createCareerShare(p.how);
  const career = { id: 'c', name: 'Sam', clubs: [{ id: 1, name: 'Leeds' }], seasons: [{ year: 2001, label: '2001/02', half: null, comp: { id: 1, name: 'League' }, pos: 2, champions: false, club: { id: 1, name: 'Leeds' } }], totals: { seasons: 1, titles: 0, cups: 0, wins: 0, sure: true }, best: null, strip: [] };
  let shown = true;
  const saved = share.save(career, null, () => shown);
  shown = false; await p.release(); await saved;
  nothing(p.seen);
}));
