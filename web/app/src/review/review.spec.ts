import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { Review } from './review';
import type { StoryPart } from '../timeline/types';
import type { Career, Item, Opening, Reviewed, ReviewPart, Season, Which } from './types';

const season = (year: number, more: Partial<Season> = {}): Season => ({ year, club: 1, clubName: 'Leeds', called: `${year}/0${year - 1999}`, comp: 7, compName: 'Premier Division', pos: 2, endYear: year + 1, ...more });
const line = (club: number, clubName: string, pos: number, pts: number) => ({ club, clubName, pos, p: 38, w: 20, d: 8, l: 10, gf: 60, ga: 40, pts });
const reviewed = (s: Season, more: Partial<Reviewed> = {}): Omit<Reviewed, 'manager'> => ({
  ...s, row: line(1, 'Leeds', 2, 68), table: [line(2, 'York', 1, 70), line(1, 'Leeds', 2, 68)], trophies: [{ comp: 9, compName: 'FA Cup', won: false }],
  record: { p: 50, w: 28, d: 10, l: 12, gf: 80, ga: 50 }, biggestWin: { us: 5, them: 0, home: true, opponent: 'Bury', compName: 'FA Cup', year: 2002, day: 4 }, worstDefeat: null,
  topScorer: { name: 'Al Good', goals: 20, apps: 30, mom: 3, rating: 7.5 }, playerOfSeason: { name: 'Al Good', goals: 20, apps: 30, mom: 3, rating: 7.5 }, runnerUp: null,
  signing: null, sale: null, unsure: null, ...more,
});

async function screen({ career = {} as Partial<Career>, part = {} as Partial<ReviewPart>, at = null as Which | null, settle = true, locked = false, timeline = false, from = undefined as Opening['from'], files = (async () => { throw new Error('no files'); }) as StoryPart['files'] } = {}) {
  TestBed.resetTestingModule();
  const page = fakePage(), opened: Career[] = [], asked: unknown[][] = [];
  const of: Record<number, ReturnType<Career['seasons']>> = {
    1: [season(2002)], 2: [{ running: true, year: 2003, club: 1, clubName: 'Leeds', called: '2003/04' }, season(2002, { half: 2 }), season(2002, { half: 1 }), season(2001)],
  };
  const all: Career = {
    managers: () => [{ id: 1, name: 'Ann', club: 1, clubName: 'Leeds' }, { id: 2, name: 'Ben', club: 1, clubName: 'Leeds' }, { id: 3, name: 'New', club: 4, clubName: 'Bury' }],
    managerAt: (place) => place + 1, seasons: (id) => of[id] ?? [], trophies: () => [],
    readPeople: async () => {}, reviewOf: (s) => ({ ...reviewed(s), full: true }) as never, unplaced: () => [],
    review: (...a) => { asked.push(a); const s = (of[a[0]] ?? []).find((x) => !x.running && x.year === a[1] && (x.half ?? 0) === a[3]) as Season | undefined; if (!s) throw new Error('gone'); return reviewed(s); },
    ...career,
  };
  const share: ReviewPart['share'] = { send: async () => {}, save: async () => {}, made: () => undefined };
  Object.defineProperty(page, 'review', { value: { read: async () => all, version: () => '1|2', opened: (c: Career) => { opened.push(c); }, share, ...part } });
  if (locked) page.features['season-review'] = { state: 'locked', badge: '', locked: 'Club Legends have it now' };
  if (!timeline) page.features['career-timeline'] = { state: 'locked', badge: '', locked: 'the timeline later' };
  Object.defineProperty(page, 'story', { value: { files } });
  const { f, el } = await draw(Review, { page, data: { file: 'Leeds.sav', season: at, from } });
  const shown = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  if (settle) await shown();
  const press = async (what: string) => { const b = el.querySelector<HTMLElement>(what); if (!b) throw new Error(`no ${what}`); b.focus(); b.click(); await shown(); };
  const text = (what = '*') => (el.querySelector(what)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  return { f, el, page, opened, asked, shown, press, text };
}

describe('Season review', () => {
  beforeEach(() => setLanguage('en', { keep: false }));
  // The picture's canvas: the tests' page draws nothing (review-check looks at the picture itself).
  const getContext = HTMLCanvasElement.prototype.getContext;
  beforeAll(() => {
    const none: unknown = new Proxy(() => none, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : none), set: () => true, apply: () => none });
    HTMLCanvasElement.prototype.getContext = (() => none) as never;
  });
  afterAll(() => { HTMLCanvasElement.prototype.getContext = getContext; });

  it('begins with the manager who has the most finished seasons, and another can be chosen', async () => {
    const s = await screen(), pick = s.el.querySelector('select')!;
    expect([...pick.options].map((o) => o.textContent)).toEqual(['Ann, Leeds', 'Ben, Leeds']);   // New has no season yet
    expect(pick.value).toBe('2');
    expect([...s.el.querySelectorAll('.rv-year')].map((x) => x.textContent)).toEqual(['2003/04', '2002/03', '2002/03', '2001/02']);
    expect(s.el.querySelectorAll('li button').length).toBe(3);                                    // none for the running season
    expect(s.opened.length).toBe(1);
    pick.value = '1'; pick.dispatchEvent(new Event('change'));
    await s.shown();
    expect(s.el.querySelectorAll('li').length).toBe(1);
  });

  it('opens a half of a season, and goes back to its button', async () => {
    const s = await screen();
    await s.press('[data-review-half="1"]');
    expect(s.asked).toEqual([[2, 2002, 1, 1, 1]]);
    expect(s.text('[data-halves]')).toContain('two tables a season');
    expect(document.activeElement).toBe(s.el.querySelector('.rv-big'));
    await s.press('[data-review-back]');
    expect((document.activeElement as HTMLElement).dataset['reviewHalf']).toBe('1');
  });

  it('says all of a season in another language at once', async () => {
    const s = await screen();
    await s.press('[data-review-year="2001"]');
    expect(s.text('.rv-trophies')).toBe('Final lost: FA Cup');
    expect(s.text('.rv-facts')).toContain('Al Good, 20 goals');
    expect(s.text('.rv-facts')).toContain('2nd, 68 points2 points behind York');
    await setLanguage('de', { keep: false });
    await s.shown();
    expect(s.text('.rv-facts')).toContain('Al Good, 20 Tore');
    expect(s.text('.rv-facts')).toContain('5. Januar 2002');
    expect(s.text('.rv-facts')).not.toMatch(/goals|points|Biggest|League/);
  });

  it('opens on the season that Careers names, and on the list when the save has it no more', async () => {
    const at = { place: 1, year: 2002, club: 1, half: 2, comp: 7 };
    const s = await screen({ at });
    expect(s.asked).toEqual([[2, 2002, 1, 2, 1]]);
    expect(s.el.querySelector('.rv-facts')).toBeTruthy();
    const gone = await screen({ at: { ...at, year: 1999 } });
    expect(gone.el.querySelectorAll('li').length).toBe(4);
    expect(gone.page.toasts[0]).toContain('This season cannot be reviewed');
  });

  it('says why a save cannot be read, and drops one that is read after the window closed', async () => {
    const s = await screen({ part: { read: async () => { throw new Error('broken'); } } });
    expect(s.text('.bad')).toContain('This saved game cannot be reviewed');
    let give = (_: Career): void => {};
    const late = await screen({ part: { read: () => new Promise<Career>((r) => { give = r; }) } });
    expect(late.text('cm-loading')).toBe('Reading the saved game…');
    late.f.destroy();
    give({} as Career);
    await new Promise((r) => { setTimeout(r); });
    expect(late.opened).toEqual([]);
    expect(late.page.logged.at(-1)).toContain('read after it was left');
  });

  it('reads nothing while it is locked, and once when it opens to the player', async () => {
    let reads = 0;
    const s = await screen({ locked: true, part: { read: async () => { reads++; return { managers: () => [], managerAt: () => 0, seasons: () => [], trophies: () => [], review: () => { throw new Error(); } } as Partial<Career> as Career; } } });
    expect(reads).toBe(0);
    delete s.page.features['season-review'];
    s.page.changed(); s.page.changed();
    await s.shown();
    expect(reads).toBe(1);
    expect(s.text('p')).toContain('No finished season yet');
  });

  it('selects the text where the browser refuses to copy it', async () => {
    const s = await screen();
    await s.press('[data-review-year="2001"]');
    await s.press('[data-review-picture]');
    const had = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('refused'); } } });
    try { await s.press('[data-review-copy]'); } finally { if (had) Object.defineProperty(navigator, 'clipboard', had); else Reflect.deleteProperty(navigator, 'clipboard'); }
    expect(String(getSelection()).trim()).toBe(s.el.querySelector('#review-text')!.textContent!.trim());
    expect(s.page.toasts).toEqual([]);
  });

  const inDialog = (el: HTMLElement) => { const d = document.createElement('dialog'); el.before(d); d.append(el); d.setAttribute('open', ''); return d; };

  it('a picture still being made is no longer shown once the window is closed', async () => {
    const sent: Item[] = [], saved: Item[] = [];
    const share: ReviewPart['share'] = { send: async (it) => { sent.push(it); }, save: async (it) => { saved.push(it); }, made: () => undefined };
    const s = await screen({ part: { share } }), dialog = inDialog(s.el);
    await s.press('[data-review-year="2001"]');
    await s.press('[data-review-picture]');
    await s.press('[data-review-share]');
    await s.press('[data-review-save]');
    const still = () => [...sent, ...saved].map((it) => (it as unknown as { still(): boolean }).still());
    expect(still()).toEqual([true, true]);
    dialog.removeAttribute('open');                         // its close event, which takes the screen away, is still to come
    expect(still()).toEqual([false, false]);
    dialog.remove();
  });

  it('a link of the account before is not in the text for the next one', async () => {
    const sent: Item[] = [];
    const share: ReviewPart['share'] = { send: async (it) => { sent.push(it); }, save: async () => {}, made: () => undefined };
    const s = await screen({ part: { share } });
    s.page.account = { user: { id: 'a' } };
    s.page.changed();
    await s.press('[data-review-year="2001"]');
    await s.press('[data-review-picture]');
    await s.press('[data-review-share]');
    const link = (url: string) => (sent[0] as unknown as { onLink(u: string): void }).onLink(url);
    link('https://x.test/s/1');
    await s.shown();
    expect(s.text('#review-text')).toContain('https://x.test/s/1');
    s.page.account = { user: { id: 'b' } };
    s.page.changed();
    await s.shown();
    expect(s.text('#review-text')).not.toContain('https://x.test/s/1');
    link('https://x.test/s/2');                             // the first account's link comes late
    await s.shown();
    expect(s.text('#review-text')).not.toContain('https://x.test/s/2');
  });

  it('has one way back at the top: to where it was opened from, then a step at a time', async () => {
    for (const [to, words] of [['saves', '← Saved games'], ['careers', '← Careers'], ['hub', '← Squad Hub']] as const) {
      const went: string[] = [];
      const s = await screen({ from: { to, go: () => { went.push(to); } } });
      const back = () => [...s.el.querySelectorAll<HTMLElement>('[data-review-back]')].map((b) => b.textContent!.trim());
      expect(back()).toEqual([words]);
      expect(s.el.firstElementChild!.querySelector('[data-review-back]')).not.toBeNull();      // the first thing of the window
      await s.press('[data-review-year="2001"]');
      expect(back()).toEqual(['← Seasons']);
      await s.press('[data-review-picture]');
      expect(back()).toEqual(['← Review']);
      await s.press('[data-review-back]');
      await s.press('[data-review-back]');
      expect(back()).toEqual([words]);
      await s.press('[data-review-back]');
      expect(went).toEqual([to]);
    }
  });

  it('has the way back also while the save is read, for a save that cannot be reviewed and when it is locked', async () => {
    const from = { to: 'saves' as const, go: () => {} };
    for (const how of [{ settle: false }, { locked: true }, { part: { read: async () => { throw new Error('broken'); } } }]) {
      const s = await screen({ from, ...how });
      expect(s.el.querySelector('[data-review-back]')!.textContent!.trim()).toBe('← Saved games');
    }
  });

  it('puts the link into the text of its own season and language only', async () => {
    const sent: Item[] = [];
    const share: ReviewPart['share'] = { send: async (it) => { sent.push(it); }, save: async () => {}, made: () => undefined };
    const s = await screen({ part: { share } });
    await s.press('[data-review-year="2001"]');
    await s.press('[data-review-picture]');
    const link = (it: Item, url: string) => (it as unknown as { onLink(u: string): void }).onLink(url);
    await s.press('[data-review-share]');
    link(sent[0], 'https://x.test/s/1');
    await s.shown();
    expect(s.text('#review-text')).toContain('https://x.test/s/1');
    await setLanguage('de', { keep: false });
    await s.shown();
    expect(s.text('#review-text')).not.toContain('https://x.test/s/1');
    link(sent[0], 'https://x.test/s/2');                    // the English link comes late
    await s.shown();
    expect(s.text('#review-text')).not.toContain('https://x.test/s/2');
  });

  // ---- The timeline (features.js 'career-timeline') ----

  const till = async (s: { shown(): Promise<void> }, there: () => boolean) => { for (const end = Date.now() + 3000; !there() && Date.now() < end;) await s.shown(); expect(there()).toBe(true); };
  const timelined = async (more = {}) => { const s = await screen({ timeline: true, ...more }); await till(s, () => Boolean(s.el.querySelector('.stop')) && !s.el.querySelector('cm-timeline cm-loading')); return s; };

  it('the timeline: the running season on top, then the newest, each finished one with its Review and the way back to it', async () => {
    const s = await timelined();
    expect([...s.el.querySelectorAll('.stop .year')].map((x) => x.textContent!.trim().slice(0, 7))).toEqual(['2003/04', '2002/03', '2002/03', '2001/02']);
    expect(s.el.querySelector('.stop')!.classList).toContain('now');
    expect(s.el.querySelectorAll('.stop .review').length).toBe(3);
    expect(s.el.querySelector('.rv-seasons')).toBeNull();
    expect(s.text('.club h3')).toBe('Leeds');
    await s.press('[data-review-year="2002"][data-review-half="1"]');
    expect(s.asked.at(-1)).toEqual([2, 2002, 1, 1, 1]);
    await s.press('[data-review-back]');
    for (let i = 0; i < 10 && !(document.activeElement as HTMLElement).dataset['reviewHalf']; i++) await s.shown();
    expect((document.activeElement as HTMLElement).dataset['reviewHalf']).toBe('1');
  });

  it('the timeline: the places at once, the files only when the players are read; the facts are read once', async () => {
    let give = (): void => {}, reads = 0;
    const s = await screen({ timeline: true, career: { readPeople: () => { reads++; return new Promise<void>((r) => { give = r; }); } } });
    await till(s, () => Boolean(s.el.querySelector('.stop')) && reads === 1);
    expect(s.text('cm-timeline cm-loading')).toContain('Reading the players of your seasons');
    expect(s.el.querySelectorAll('.stop').length).toBe(4);
    await s.press('[data-story-share]');
    expect(s.el.querySelector('[data-story="save-pdf"]')!.getAttribute('aria-disabled')).toBe('true');
    give();
    await till(s, () => !s.el.querySelector('cm-timeline cm-loading'));
    expect(s.el.querySelector('[data-story="save-pdf"]')!.getAttribute('aria-disabled')).toBeNull();
    expect(s.text('.events')).toContain('Al Good');
    await s.press('[data-review-year="2001"]');
    await s.press('[data-review-back]');
    expect(reads).toBe(1);
  });

  it('the timeline: what is read while a button is held waits for the end of the press, so that the button stays under the finger', async () => {
    for (const end of ['click', 'pointercancel']) {
      let give = (): void => {}, reads = 0;
      const s = await screen({ timeline: true, career: { readPeople: () => { reads++; return new Promise<void>((r) => { give = r; }); } } });
      await till(s, () => Boolean(s.el.querySelector('.stop')) && reads === 1);
      const send = (type: string) => s.el.querySelector('.stop.gold, .stop')!.dispatchEvent(new Event(type, { bubbles: true }));
      send('pointerdown');
      give();
      for (let i = 0; i < 20; i++) await s.shown();
      expect(s.el.querySelector('cm-timeline cm-loading')).not.toBeNull();
      expect(s.text('.events') ?? '').not.toContain('Al Good');
      if (end === 'click') send('pointerup');
      send(end);
      await till(s, () => !s.el.querySelector('cm-timeline cm-loading'));
      expect(s.text('.events')).toContain('Al Good');
    }
  });

  it('the timeline: a file that is made is saved; one that cannot be made says so, and the buttons are there again', async () => {
    const saved: File[] = [], asked: unknown[] = [];
    let fails = true;
    const files = (async () => ({ makeFile: async (kind: string, _: unknown, how: unknown) => { if (fails) throw new Error('no font'); asked.push([kind, how]); return new File(['x'], 'a.pdf'); }, saveFile: (x: File) => { saved.push(x); }, shareFile: async () => true })) as unknown as StoryPart['files'];
    const s = await timelined({ files });
    expect(s.el.querySelector('[data-story-box]')).toBeNull();
    await s.press('[data-story-share]');
    expect(s.el.querySelector('[data-story-share]')!.getAttribute('aria-expanded')).toBe('true');
    expect([...s.el.querySelectorAll<HTMLElement>('[data-story]')].map((b) => b.dataset['story'])).toEqual(['save-pdf', 'save-picture']);     // no share sheet here
    await s.press('[data-story="save-pdf"]');
    expect(s.page.toasts).toEqual(['The PDF could not be made. Check your connection and try again.']);
    fails = false;
    await s.press('[data-story="save-pdf"]');
    await s.press('[data-story="save-pdf"]');
    expect(saved.length).toBe(2);
    expect(asked.length).toBe(1);                                                                 // the same file, not made again
    expect(asked[0]).toEqual(['pdf', expect.anything()]);
  });

  it('without it: the list as it was, and the line of early access under it', async () => {
    const s = await screen();
    expect(s.el.querySelector('cm-timeline')).toBeNull();
    expect(s.el.querySelectorAll('.rv-seasons li').length).toBe(4);
    expect(s.text('rv-seasons cm-locked')).toContain('the timeline later');
  });
});
