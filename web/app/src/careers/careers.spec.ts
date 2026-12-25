import { language, setLanguage } from '/i18n.js';
import { createDiary } from '/diarybook.js';
import { createDiaryStore } from '/diarystore.js';
import { createLookQueue } from '/lookqueue.js';
import { career as made, entryOf, fill, madeUp, removed } from '/test/diarybook-fake.mjs';
import { fakeIdb } from '/test/idb-fake.mjs';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage, type FakePage } from '../testing';
import { Careers } from './careers';
import { awaited, fetchTrophies } from './trophies';
import type { Row, Career, Diary, ReviewOf, Season, Share, Status, Why } from './types';

type Tweak = Partial<Diary> & { says?: Partial<Status>; facts?: (c: Career) => Career };
// The words as they are read: the elements' own texts, one space between them.
const words = (n: Node): string => (n.nodeType === 3 ? n.textContent ?? '' : [...n.childNodes].map((c) => (c.nodeName === 'B' || c.nodeName === 'SMALL' || c.nodeName === 'P' || c.nodeName === 'DIV' || c.nodeName === 'BUTTON' ? ` ${words(c)} ` : words(c))).join(''));
const text = (el: Element | null | undefined) => (el ? words(el).replace(/\u2060/g, '').replace(/\s+/g, ' ').trim() : '');
const no = (why: Why, more = {}) => Object.assign(new Error(why), { why, ...more });

// The screen over the page's own diary (diarybook.js) with the made-up careers in it. tweak: answers of the test's own in
// place of the diary's; says: parts of status(); facts: what a career is told as.
async function screen({ who = 'acc', careers = madeUp(), tweak = {} as Tweak, prepare = (_: FakePage) => {}, settle = true } = {}) {
  TestBed.resetTestingModule();
  const store = createDiaryStore({ idb: fakeIdb() as never }), files = new Map(careers.files.map((f) => [f.name, f]));
  await fill(store, who, careers);
  const FS = {
    readdir: () => ['.', '..', ...files.keys()], isDir: () => false, isFile: () => true,
    stat: (at: string) => { const f = files.get(at.split('/').at(-1)!); if (!f) throw new Error('ENOENT'); return { mode: 0, size: f.size, mtime: new Date(f.at) }; },
  };
  const real = createDiary({ FS, dir: '/user', store, queue: createLookQueue(), fetch: async () => new Response('{"off":true}', { status: 404 }) } as never) as unknown as Diary & { setAccount(id: string | null, o?: object): Promise<unknown> };
  void real.setAccount(who === 'guest' ? null : who);
  const { says, facts, ...own } = tweak, opened: ReviewOf[] = [], reads: string[] = [], sends: (() => boolean)[] = [];
  const diary: Diary = Object.create(real, Object.getOwnPropertyDescriptors({
    readPeople: async (id: string) => { reads.push(id); return { read: 0, stopped: false }; },
    status: () => ({ ...real.status(), ...says }),
    career: (id: string) => { const c = real.career(id); return c && facts ? facts(c) : c; },
    ...own,
  }));
  const share: Share = { draw: () => {}, text: (c) => `${c.name}'s career`, key: (c) => JSON.stringify([language(), c.seasons]), send: async (_, how) => { sends.push(how.still); }, save: async () => {}, copy: async () => {} };
  const page = Object.defineProperty(fakePage(), 'careers', { value: { diary, share, openReview: (r: ReviewOf) => { opened.push(r); } } });
  page.account = { user: { email: 'tom@example.com' } } as never;
  prepare(page);
  const { f, el } = await draw(Careers, { page });
  const shown = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  if (settle) for (let i = 0; i < 20 && el.querySelector('.cd-looking, cd-careers:empty'); i++) await shown();
  await shown();
  const button = (name: string, at: ParentNode = document) => [...at.querySelectorAll('button')].find((b) => text(b) === name);
  // A dialog's code comes when it is first asked for: its button is waited for.
  const press = async (name: string, at: ParentNode = document) => { for (let i = 0; i < 50 && !button(name, at); i++) await shown(); const b = button(name, at); if (!b) throw new Error(`no button ${name}`); b.click(); await shown(); };
  const open = async (n = 0) => { el.querySelectorAll<HTMLElement>('.car')[n].querySelector<HTMLElement>('.act button')!.click(); await shown(); };
  const type = async (what: string) => { const a = el.querySelector('textarea')!; a.value = what; a.dispatchEvent(new Event('input')); await shown(); };
  return { f, el, page, real, opened, reads, sends, shown, button, press, open, type, careers };
}

describe('the Careers screen', () => {
  // The pictures of the trophies come a moment after the first screen: in all of these tests they are there.
  beforeAll(async () => { fetchTrophies(); while (awaited()) await new Promise((r) => { setTimeout(r, 10); }); });
  beforeEach(() => setLanguage('en', { keep: false }));

  it('lists the careers, opens one, and shows both in another language at once', async () => {
    const s = await screen();
    expect([...s.el.querySelectorAll('.who')].map(text)).toEqual(['Tom Hartley', 'Anna Lindqvist', 'Tom Hartley']);
    await s.open();
    expect(text(s.el.querySelector('.nums'))).toContain('8 seasons 2 titles 4 cups ▾ 230 wins 78 draws 107 defeats');
    expect(s.el.querySelectorAll('.sea').length).toBe(8);
    await setLanguage('de', { keep: false });
    await s.shown();
    expect(text(s.el.querySelector('.nums'))).toContain('230 Siege');
    await s.press('Saisonrückblick', s.el.querySelector('.sea')!);
    expect(s.opened).toEqual([expect.objectContaining({ save: 'Leeds 2010-07-02.sav', place: 0, year: 2009 })]);
  });

  it('reads the players of the version that is chosen, not of the one before', async () => {
    const read: (string | undefined)[] = [];
    const s = await screen({ tweak: { mustAsk: () => false, facts: (c) => ({ ...c, save: 'x.sav' }), readPeople: async (_id: string, tip?: string) => { read.push(tip); return { read: 0, stopped: false }; } } as Tweak });
    const two = s.real.ids().findIndex((x) => s.real.row(x).versions === 2), id = s.real.ids()[two];
    await s.open(two);
    const tips = s.real.career(id)!.versions.map((v) => v.tip);
    s.el.querySelector<HTMLElement>('.version button')!.click();
    await s.shown();
    document.querySelectorAll<HTMLElement>('[role=menuitemradio]')[1].click();
    await s.shown();
    expect(read).toEqual(tips);
  });

  it('offers no Share for a career without a season to show', async () => {
    const s = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.filter((x) => x.gap) }) } });
    await s.open();
    expect(s.button('Hall of fame')).toBeTruthy();
    expect(s.button('Share')).toBeUndefined();
  });

  it('says of each fact what is not known, never a guess', async () => {
    const facts = (part: Partial<Season>) => (c: Career): Career => ({ ...c, seasons: c.seasons.map((x, i) => (i || x.gap ? x : { ...x, ...part })) });
    const first = async (part: Partial<Season>) => { const s = await screen({ tweak: { facts: facts(part) } }); await s.open(); const got = [...s.el.querySelector('.sea')!.querySelectorAll('.facts')].map(text); return got; };
    const res = { w: 25, d: 11, l: 13, over: true, cups: [] }, known = { topScorer: null, signing: null };
    expect(await first({ results: { value: res, again: true }, ...known })).toEqual(['25 won, 11 drawn, 13 lost (may have changed since)']);
    expect(await first({ results: { value: { ...res, over: false }, again: true }, ...known })).toEqual(['25 won, 11 drawn, 13 lost (read before the season was over)']);
    expect(await first({ results: { none: true }, ...known })).toEqual(['Results and cups are no longer in the save']);
    expect(await first({ results: { unread: true }, topScorer: { unread: true }, signing: { unread: true } })).toEqual(['Results and players not read yet']);
    expect(await first({ results: { unread: true }, topScorer: { unread: true }, signing: { unread: true }, save: null })).toEqual(["The save went before the diary read this season's results and players."]);
    expect(await first({ results: { value: res }, topScorer: { unsure: 'goals', found: 20, of: 70 }, signing: { unsure: 'goals', found: 20, of: 70 } }))
      .toEqual(['25 won, 11 drawn, 13 lost', 'Top scorer: not certain, 20 of the 70 league goals found in the save', 'Biggest signing: not certain, some players of this season are no longer in the save']);
    expect((await first({ results: { value: res }, topScorer: { unsure: 'goals', found: 20, of: null }, signing: null }))[1]).toBe('Top scorer: not certain');
    // C267: the game puts the players away in the summer: still to come, not gone.
    const may = { results: { value: res }, topScorer: { unsure: 'goals', found: 5, of: 63 }, signing: { unsure: 'goals', found: 5, of: 63 }, early: true } as const;
    expect(await first(may)).toEqual(['25 won, 11 drawn, 13 lost', "The game adds this season's players to the save in the summer: open the career again then."]);
    expect((await first({ ...may, save: null })).at(-1)).toBe("The save went before the game had added this season's players.");
    // C268: the players of a half are the whole season's.
    expect((await first({ results: { value: res }, half: 2, topScorer: { value: { name: 'F. Cavenaghi', goals: 14 } }, signing: null })).slice(1)).toEqual(['Both halves of the season:', 'Top scorer: F. Cavenaghi, 14 league goals']);
    expect(await first({ results: { value: res }, half: 1, topScorer: null, signing: null })).toHaveLength(1);
  });

  it('C268: the two halves of a season have names of their own', async () => {
    const s = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.map((x, i) => (x.gap || i > 1 ? x : { ...x, label: '2002/03', half: i ? 1 : 2 })), strip: c.strip.map((b) => (b.gap ? b : { ...b, half: 1 })) }) } });
    await s.open();
    expect([...s.el.querySelectorAll('.year')].slice(0, 2).map(text)).toEqual(['2002/03, second half', '2002/03, first half']);
    expect(s.el.querySelector('cd-strip')!.getAttribute('aria-label')).toContain('2001/02, first half: 5th');
  });

  it('the trophies: a league renamed is one in the cabinet, under its latest name; none, no cabinet', async () => {
    const s = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.map((x) => (x.gap || x.year !== 2006 ? x : { ...x, comp: { ...x.comp, name: 'Premier League' } })), won: c.won.map((x) => (x.league ? { ...x, name: 'Premier League' } : x)) }) } });
    await s.open();
    s.el.querySelector<HTMLElement>('.cab')!.click();
    await s.shown();
    const cups = [...s.el.querySelectorAll('#cd-cabinet .cup')].map((b) => b.getAttribute('aria-label'));
    expect(cups).toContain('Premier League, 2 times');
    expect(cups).toHaveLength(5);
    expect([...s.el.querySelectorAll('.sea .won .cup')].map((b) => b.getAttribute('data-tip'))).toContain('Champions: Premier League');
    expect(s.el.querySelector('cd-strip')!.getAttribute('aria-label')).toContain('2005/06: English Premier Division, 1st');
    const none = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.map((x) => (x.gap ? x : { ...x, champions: false, results: { none: true } as const })), won: [], totals: { ...c.totals, titles: 0, cups: 0 } }) } });
    await none.open();
    expect(none.el.querySelector('.cab, .sea .won, #cd-cabinet, .tops')).toBeNull();
  });

  it('on top the four most important trophies, each once with how often; the places by season under them unless the league was won every season', async () => {
    const s = await screen();
    const tops = (at: Element) => [...at.querySelectorAll('.top')].map((b) => `${b.getAttribute('aria-label') ?? b.getAttribute('data-tip')} ${text(b)}`);
    const first = ['European Champions Cup, 1 time ×1', 'English Premier Division, 2 times ×2', 'Spanish Cup, 1 time ×1', 'English FA Cup, 1 time ×1'];
    expect(tops(s.el.querySelector('.car')!)).toEqual(first);
    expect(s.el.querySelector('.car .tops')!.getAttribute('aria-label')).toBe('European Champions Cup, 1 time; English Premier Division, 2 times; Spanish Cup, 1 time; English FA Cup, 1 time');
    expect(s.el.querySelector('.car button.top')).toBeNull();
    await s.open();
    expect(tops(s.el)).toEqual(first);
    expect(s.el.querySelectorAll('button.top')).toHaveLength(4);
    expect(s.el.querySelector('cd-strip')).not.toBeNull();
    const every = (c: Row) => c.strip.filter((b) => !b.gap).map((b) => ({ ...b, champions: true, pos: 1 }));
    const all = await screen({ tweak: { facts: (c) => ({ ...c, strip: every(c) }) } });
    await all.open();
    expect(all.el.querySelector('cd-strip')).toBeNull();
    expect(all.el.querySelectorAll('.top')).toHaveLength(4);
  });

  // An iPhone's tap: its pointer events say touch, but the click after them says mouse (WebKit bug 282988), and so do the
  // hover events that come with it (214609).
  const tapLikeAnIphone = (e: Element) => {
    const say = (type: string, pointerType: string) => e.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType, detail: type === 'click' ? 1 : 0 }));
    for (const type of ['pointerover', 'pointerdown', 'pointerup', 'pointerout']) say(type, 'touch');
    say('pointerover', 'mouse');
    say('click', 'mouse');
  };
  const bubble = () => [...document.querySelectorAll('.cd-tip')].map(text).join('|');
  it('a tap on an iPhone shows the name of a trophy, the next one closes it, one on another shows that one', async () => {
    const s = await screen();
    await s.open();
    const [a, b] = s.el.querySelectorAll('.sea .won .cup');
    tapLikeAnIphone(a);
    expect(bubble()).toBe(a.getAttribute('data-tip'));
    tapLikeAnIphone(a);
    expect(bubble()).toBe('');
    tapLikeAnIphone(a);
    tapLikeAnIphone(b);
    expect(bubble()).toBe(b.getAttribute('data-tip'));
    tapLikeAnIphone(s.el.querySelector('.fin')!);
    expect(bubble()).toBe('');
  });
  it('the bubble closes when its picture moves away, not at a scroll that moves nothing', async () => {
    const s = await screen();
    await s.open();
    const cup = s.el.querySelector<HTMLElement>('.sea .won .cup')!;
    tapLikeAnIphone(cup);
    document.dispatchEvent(new Event('scroll'));
    expect(bubble()).toBe(cup.getAttribute('data-tip'));
    const was = cup.getBoundingClientRect.bind(cup);
    cup.getBoundingClientRect = () => { const r = was(); return new DOMRect(r.x, r.y - 40, r.width, r.height); };
    document.dispatchEvent(new Event('scroll'));
    expect(bubble()).toBe('');
  });

  it('Brazil: a season of one calendar year keeps its own name, in the strip and in what is still to come', async () => {
    const strip = (c: { strip: any[] }) => c.strip.map((b, i) => (i ? b : { ...b, label: '2001' }));
    const s = await screen({ tweak: { facts: (c) => ({ ...c, strip: strip(c), hall: { ...c.hall, unread: [2001], early: [] } }) } });
    await s.open();
    expect(s.el.querySelector('cd-strip')!.getAttribute('aria-label')).toMatch(/: 2001: 5th/);
    s.el.querySelector<HTMLElement>('#cd-tab-hall')!.click();
    await s.shown();
    expect(text(s.el.querySelector('cd-hall'))).toMatch(/2001: (players not read|the save went)/);
  });

  it('a link that comes late is not for a picture that has changed since, though its words are the same', async () => {
    let cup = 'FA Cup';
    const s = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.map((x, i) => (x.gap || i ? x : { ...x, results: { value: { w: 1, d: 0, l: 0, over: true, cups: [{ id: 5, name: cup }] } } })) }) } });
    await s.open();
    s.el.querySelector<HTMLElement>('#cd-share')!.click();
    await s.shown();
    await s.press('Share', s.el.querySelector('cd-picture')!);
    expect(s.sends[0]()).toBe(true);
    cup = 'League Cup';
    s.f.componentInstance['changed']();
    await s.shown();
    expect(s.sends[0]()).toBe(false);
    await s.press('Share', s.el.querySelector('cd-picture')!);
    await setLanguage('de', { keep: false });
    expect(s.sends[1]()).toBe(false);
  });

  it('a picture still being made: Share works at once for what shows now, and nothing is for a closed window', async () => {
    let cup = 'FA Cup';
    const stills: (() => boolean)[] = [];
    const s = await screen({ tweak: { facts: (c) => ({ ...c, seasons: c.seasons.map((x, i) => (x.gap || i ? x : { ...x, results: { value: { w: 1, d: 0, l: 0, over: true, cups: [{ id: 5, name: cup }] } } })) }) } });
    const share = s.page.careers.share;
    share.send = (_, how) => { stills.push(how.still); return new Promise(() => {}); };      // a PNG or an upload that takes long
    share.save = async (_c, _a, still) => { stills.push(still!); };
    await s.open();
    s.el.querySelector<HTMLElement>('#cd-share')!.click();
    await s.shown();
    const at = s.el.querySelector('cd-picture')!;
    await s.press('Share', at);
    await s.press('Share', at);                             // the same picture: it is on its way
    expect(stills.length).toBe(1);
    cup = 'League Cup';
    s.f.componentInstance['changed']();
    await s.shown();
    await s.press('Share', at);
    await s.press('Save picture', at);
    expect(stills.map((f) => f())).toEqual([false, true, true]);
    const dialog = document.createElement('dialog');
    s.el.before(dialog); dialog.append(s.el); dialog.setAttribute('open', '');
    expect(stills[2]()).toBe(true);
    dialog.removeAttribute('open');                         // its close event, which takes the screen away, is still to come
    expect(stills.map((f) => f())).toEqual([false, false, false]);
    dialog.remove();
  });

  it('C314, C267: what a career in the list still needs of its save', async () => {
    const line = async (part: object) => { const s = await screen({ tweak: { row: (id: string) => ({ ...s0.real.row(id), needsPeople: false, needsResults: false, early: [], ...part }) } }); return text(s.el.querySelector('.where')); };
    const s0 = await screen();
    expect(await line({})).toBe('Leeds 2010-07-02.sav');
    expect(await line({ needsPeople: true })).toContain('Open it once to keep its players too.');
    expect(await line({ needsPeople: true, needsResults: true })).toContain('Open it once to keep its results and players too.');
    expect(await line({ early: [2009] })).toContain('2009/10: the game adds the players to the save in the summer. Open the career again then to keep them.');
  });

  it('C315: a note the browser has no room for is never said to be kept', async () => {
    const lost = { now: 'full' as 'full' | 'failed' }, s = await screen({ tweak: { setNote: async () => { throw no('noRoom'); },
      facts: (c) => ({ ...c, seasons: c.seasons.map((x) => (x.gap || !x.draft ? x : { ...x, draft: { ...x.draft, lost: lost.now } })) }) } });
    await s.open();
    const sea = s.el.querySelector('.sea')!;
    await s.press('Write a note', sea);
    await s.type('Half a thought');
    s.f.componentInstance['changed']();
    await s.shown();
    expect(text(sea)).toContain("Your browser's storage is full, so this note is not kept");
    expect(text(sea)).not.toContain('Kept in this browser');
    await s.press('Save note', sea);
    expect([s.el.querySelector('textarea')!.value, text(sea.querySelector('[role=status]'))]).toEqual(['Half a thought', '']);
    lost.now = 'failed';
    s.f.componentInstance['changed']();
    await s.shown();
    expect(text(sea)).toContain('Your browser did not keep this note');
  });

  it('a note: a draft while it is typed, cut by nothing, kept when it could not be written', async () => {
    let fails = true;
    const s = await screen({ tweak: { setNote: async (id, key, what) => { if (fails) throw no('notKept'); await s.real.setNote(id, key, what); } } });
    await s.open();
    const sea = s.el.querySelector('.sea')!, key = (s.real.career(s.careers.tom.rec.id)!.seasons[0] as Season).key, id = s.careers.tom.rec.id;
    await s.press('Write a note', sea);
    expect(document.activeElement === s.el.querySelector('textarea') || !s.el.isConnected).toBe(true);
    await s.type('a '.repeat(250) + 'word');
    expect(text(sea)).toContain('4 characters too many');
    await s.press('Save note', sea);
    expect(s.el.querySelector('textarea')).not.toBeNull();                  // too long: not saved, not cut
    await s.type('Four <b>years</b>');
    expect((s.real.career(id)!.seasons[0] as Season).draft?.t).toBe('Four <b>years</b>');
    await s.press('Save note', sea);
    expect(text(sea.querySelector('[role=status]'))).toBe('Your browser did not keep this. Try again.');
    expect(s.el.querySelector('textarea')!.value).toBe('Four <b>years</b>');
    fails = false;
    await s.press('Save note', sea);
    expect([text(sea.querySelector('.text')), sea.querySelector('b'), s.el.querySelector('textarea')]).toEqual(['Four <b>years</b>', null, null]);
    expect((s.real.career(id)!.seasons.find((x) => !x.gap && x.key === key) as Season).draft).toBeNull();
    await s.press('Edit note', sea);
    await s.type('Another');
    await s.press('Discard', sea);
    expect([text(sea.querySelector('.text')), (s.real.career(id)!.seasons[0] as Season).draft]).toEqual(['Four <b>years</b>', null]);
  });

  it('a note of two devices: this one, or neither lost', async () => {
    const s = await screen();
    await s.open(2);
    expect(text(s.el.querySelector('.other'))).toContain('Kept the job. Just.');
    await s.press('Use this one', s.el);
    expect([text(s.el.querySelector('.sea .text')), s.el.querySelector('.other')]).toEqual(['Kept the job. Just.', null]);
  });

  it('beside a running game on a phone the read waits for a yes; Stop asks again; a failure says why', async () => {
    let end!: (r: { read: number; stopped: boolean }) => void, broke = false;
    const reading: Partial<Status> = {};
    const s = await screen({ tweak: { says: reading, mustAsk: () => true, toRead: () => 3,
      readPeople: (id, _tip, how) => { if (broke) return Promise.reject(no('unreadable', { save: 'Leeds.sav' })); reading.reading = { id, done: 1, of: 4 }; return new Promise((r) => { end = r; how?.signal?.addEventListener('abort', () => { reading.reading = null; r({ read: 1, stopped: true }); }); }); } } });
    await s.open();
    expect(text(s.el.querySelector('.cd-box'))).toContain("Read this career's results and players? Save your game first");
    await s.press('Read them', s.el);
    s.f.componentInstance['changed']();
    await s.shown();
    expect(s.el.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('25');
    await s.press('Stop', s.el);
    s.f.componentInstance['changed']();
    await s.shown();
    expect(s.button('Read them', s.el)).toBeTruthy();
    broke = true;
    await s.press('Read them', s.el);
    expect(text(s.el.querySelector('.cd-box'))).toBe('Leeds.sav could not be read What the diary already had is below. Try again');
    end({ read: 0, stopped: false });
  });

  it('removing: a question first, back to the list after it, and Bring back while a save has it', async () => {
    const s = await screen();
    await s.open(1);
    const menu = async () => { s.el.querySelector<HTMLElement>('.acts .dots')!.click(); await s.shown(); document.querySelector<HTMLElement>('.mat-mdc-menu-item')!.click(); await s.shown();
      for (let i = 0; i < 100 && !document.querySelector('cm-ask'); i++) await s.shown(); };      // its file loads at the first question
    await menu();
    await s.press('Keep it');
    expect(text(s.el.querySelector('.big'))).toBe('Anna Lindqvist');
    await menu();
    expect(document.querySelector('#cm-ask-yes')!.classList).toContain('danger');
    await s.press('Remove from the diary', document.querySelector('cm-ask')!);
    expect([...s.el.querySelectorAll('.who')].map(text)).toEqual(['Tom Hartley', 'Tom Hartley']);
    expect(s.button('Bring back a career…', s.el)).toBeUndefined();         // no save has Anna's
  });

  it('brings a removed career back by the name of its save', async () => {
    const careers = madeUp(), back: string[] = [];
    careers.careers[0] = removed(careers.tom.rec);
    const s = await screen({ careers, tweak: { bringBack: async (id) => { back.push(id); throw no('saving'); } } });
    expect(s.el.querySelectorAll('.car').length).toBe(2);
    await s.press('Bring back a career…', s.el);
    expect(text(s.el.querySelector('.cd-gone'))).toContain('Leeds 2010-07-02.sav');
    await s.press('Bring back', s.el);
    expect(back).toEqual([careers.tom.rec.id]);
    expect(text(s.el)).toContain('The game is being saved. Try again in a moment.');
  });

  it('locked: the line, and the diary is asked nothing; it opens when the player gets it', async () => {
    let asked = 0;
    const s = await screen({ settle: false, tweak: { ids: () => { asked++; return []; }, refresh: async () => { asked++; } }, prepare: (p) => { p.features['career-diary'] = { state: 'locked', badge: '', locked: '<div class="early-locked">x</div>' }; } });
    expect([s.el.querySelectorAll('.early-locked').length, s.el.querySelector('cd-list'), asked]).toEqual([1, null, 0]);
    delete s.page.features['career-diary'];
    s.page.changed();
    await s.shown();
    expect([s.el.querySelector('.early-locked'), asked > 0]).toEqual([null, true]);
  });

  it('another player: the open career goes', async () => {
    const s = await screen({ careers: { ...madeUp(), files: [] } });
    await s.open();
    s.page.account = { user: { id: 'other', email: 'ann@example.com' } } as never;
    void s.real.setAccount('other');
    s.page.changed();
    await s.shown();
    expect(text(s.el)).not.toContain('Hartley');
    expect(text(s.el)).toContain('No careers yet');
  });

  it('what is wrong with the place it is kept in', async () => {
    const line = async (says: Partial<Status>, account: object | null = { user: { email: 'a@example.com' } }) => { const s = await screen({ tweak: { says }, prepare: (p) => { p.account = account as never; } }); const got = text(s.el.querySelector('cd-list')); return got; };
    expect(await line({ kept: false })).toContain('Your browser keeps nothing for this site now');
    expect(await line({ kept: true, cloud: 'behind', since: Date.parse('2026-12-20T10:00:00Z') })).toContain('Your diary has not reached your account since');
    expect(await line({ kept: true, cloud: 'behind', since: null })).not.toContain('has not reached');
    expect(await line({ kept: true, full: 'careers' })).toContain('Your diary is full. Remove a career to make room.');
    expect(await line({ kept: true, errors: [{ save: 'Old.sav', why: 'unreadable' }] })).toContain('Old.sav could not be read');
    expect(await line({ kept: true, cloud: 'off' }, { user: null })).toMatch(/only in this browser.*Sign in/);
    expect(await line({ kept: true, cloud: 'off' })).toContain('See Membership');
    expect(await line({ kept: true, cloud: 'off' }, null)).not.toMatch(/Sign in|Membership/);           // no answer yet: not said to be signed out
    expect(await line({ kept: true, cloud: 'unavailable' })).toContain('For now this diary is only in this browser.');
  });

  it('nobody known yet, and no answer: says so in place of an empty diary', async () => {
    const s = await screen({ settle: false, tweak: { ready: new Promise<void>(() => {}) }, prepare: (p) => { p.account = null; } });
    expect(text(s.el)).toBe('Your careers show here once the page knows whether you are signed in. Check your connection.');
  });

  it('a career of a newer page is shown and never changed', async () => {
    const s = await screen({ tweak: { facts: (c) => ({ ...c, newer: true }) } });
    await s.open();
    expect(text(s.el)).toContain('Reload the page to change this career.');
    expect([s.button('Write a note', s.el), s.el.querySelector('.dots'), s.reads.length]).toEqual([undefined, null, 0]);
  });

  it('the hall of fame: which seasons are not in it', async () => {
    const s = await screen({ tweak: { facts: (c) => ({ ...c, hall: { ...c.hall, early: [2001, 2008], incomplete: [2003, 2004], unread: [2001, 2009] }, seasons: c.seasons.map((x) => (!x.gap && x.year === 2001 ? { ...x, save: null } : x)) }) } });
    await s.open();
    await s.press('Hall of fame', s.el);
    const notes = text(s.el.querySelector('cd-hall .notes'));
    expect(notes).toMatch(/2003.04, 2004.05: some players had left the save/);
    expect(notes).toContain('2009/10: players not read yet.');
    expect(notes).toContain('2008/09: the game adds the players to the save in the summer, so not all are counted here yet.');
    expect(notes).toContain('2001/02: the save went before the game had added all players, so not all are counted here.');
    expect(notes).toContain('2001/02: the save went before the diary read the players.');
  });

  it('one season, and it only', async () => {
    const one = made([{ y: 2001, club: [1, 'Bury'], comp: [7, 'English Second Division'], pos: 1, w: 1, d: 1, l: 1, squad: [['Per Holm', 40, 1, 7]] }]);
    const s = await screen({ careers: { ...madeUp(), careers: [entryOf(one.rec).rec], files: [] } as never });
    expect(text(s.el.querySelector('.tot'))).toMatch(/^1 season · 1 title/);
    await s.open();
    expect(text(s.el.querySelector('.nums'))).toMatch(/1 season 1 title ▾ 1 win 1 draw 1 defeat/);
    expect(text(s.el.querySelector('.facts'))).toBe('1 won, 1 drawn, 1 lost');
  });

  it('the timeline: a tab of its own, its Review opens the season, the arrows go over the three', async () => {
    const s = await screen({ prepare: (p) => { Object.defineProperty(p, 'story', { value: { light: () => false, files: async () => { throw new Error('none'); } } }); } });
    await s.open();
    const tabs = () => [...s.el.querySelectorAll<HTMLElement>('[role=tab]')];
    expect(tabs().map(text)).toEqual(['Seasons', 'Timeline', 'Hall of fame']);
    tabs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    for (let i = 0; i < 30 && !s.el.querySelector('.stop'); i++) await s.shown();
    expect(tabs()[1].getAttribute('aria-selected')).toBe('true');
    expect(s.el.querySelectorAll('.stop:not(.gap)').length).toBe(8);
    expect([...s.el.querySelectorAll('cm-timeline h3')].map(text)).toEqual(['Real Betis', 'Leeds United']);
    s.el.querySelector<HTMLElement>('cm-timeline .review')!.click();
    expect(s.opened).toEqual([expect.objectContaining({ save: 'Leeds 2010-07-02.sav', year: 2009 })]);
    tabs()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await s.shown();
    expect(tabs()[2].getAttribute('aria-selected')).toBe('true');
  });

  it('the timeline before its day: the tab has the line, no timeline', async () => {
    const later = await screen({ prepare: (p) => { p.features['career-timeline'] = { state: 'locked', badge: '', locked: 'the timeline later' }; } });
    await later.open();
    await later.press('Timeline');
    expect(text(later.el.querySelector('#cd-timeline'))).toContain('the timeline later');
    expect(later.el.querySelector('cm-timeline')).toBeNull();
  });
});
