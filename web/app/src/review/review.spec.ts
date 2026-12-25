import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { Review } from './review';
import type { Career, Item, Reviewed, ReviewPart, Season, Which } from './types';

const season = (year: number, more: Partial<Season> = {}): Season => ({ year, club: 1, clubName: 'Leeds', called: `${year}/0${year - 1999}`, comp: 7, compName: 'Premier Division', pos: 2, endYear: year + 1, ...more });
const line = (club: number, clubName: string, pos: number, pts: number) => ({ club, clubName, pos, p: 38, w: 20, d: 8, l: 10, gf: 60, ga: 40, pts });
const reviewed = (s: Season, more: Partial<Reviewed> = {}): Omit<Reviewed, 'manager'> => ({
  ...s, row: line(1, 'Leeds', 2, 68), table: [line(2, 'York', 1, 70), line(1, 'Leeds', 2, 68)], trophies: [{ comp: 9, compName: 'FA Cup', won: false }],
  record: { p: 50, w: 28, d: 10, l: 12, gf: 80, ga: 50 }, biggestWin: { us: 5, them: 0, home: true, opponent: 'Bury', compName: 'FA Cup', year: 2002, day: 4 }, worstDefeat: null,
  topScorer: { name: 'Al Good', goals: 20, apps: 30, mom: 3, rating: 7.5 }, playerOfSeason: { name: 'Al Good', goals: 20, apps: 30, mom: 3, rating: 7.5 }, runnerUp: null,
  signing: null, sale: null, unsure: null, ...more,
});

async function screen({ career = {} as Partial<Career>, part = {} as Partial<ReviewPart>, at = null as Which | null, settle = true, locked = false } = {}) {
  TestBed.resetTestingModule();
  const page = fakePage(), opened: Career[] = [], asked: unknown[][] = [];
  const of: Record<number, ReturnType<Career['seasons']>> = {
    1: [season(2002)], 2: [{ running: true, year: 2003, club: 1, clubName: 'Leeds', called: '2003/04' }, season(2002, { half: 2 }), season(2002, { half: 1 }), season(2001)],
  };
  const all: Career = {
    managers: () => [{ id: 1, name: 'Ann', club: 1, clubName: 'Leeds' }, { id: 2, name: 'Ben', club: 1, clubName: 'Leeds' }, { id: 3, name: 'New', club: 4, clubName: 'Bury' }],
    managerAt: (place) => place + 1, seasons: (id) => of[id] ?? [], trophies: () => [],
    review: (...a) => { asked.push(a); const s = (of[a[0]] ?? []).find((x) => !x.running && x.year === a[1] && (x.half ?? 0) === a[3]) as Season | undefined; if (!s) throw new Error('gone'); return reviewed(s); },
    ...career,
  };
  const share: ReviewPart['share'] = { send: async () => {}, save: async () => {}, made: () => undefined };
  Object.defineProperty(page, 'review', { value: { read: async () => all, version: () => '1|2', opened: (c: Career) => { opened.push(c); }, share, ...part } });
  if (locked) page.features['season-review'] = { state: 'locked', badge: '', locked: 'Club Legends have it now' };
  const { f, el } = await draw(Review, { page, data: { file: 'Leeds.sav', season: at } });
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
    const s = await screen({ locked: true, part: { read: async () => { reads++; return { managers: () => [], managerAt: () => 0, seasons: () => [], trophies: () => [], review: () => { throw new Error(); } } as Career; } } });
    expect(reads).toBe(0);
    s.page.features = {};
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
});
