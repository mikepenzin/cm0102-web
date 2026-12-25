// The files of the timeline while something changes under them: a file goes only to who asked for it, of the career that still shows.
import { setLanguage } from '/i18n.js';
import { EIGHT, many } from '/test/story-fake.mjs';
import { TestBed } from '@angular/core/testing';
import { MATERIAL } from '../in-screen';
import { PAGE } from '../page';
import { fakePage } from '../testing';
import { Timeline } from './timeline';
import type { StorySeason } from './types';

type Made = { kind: string; name: string; signal?: AbortSignal; done(): void; fail(): void };
const A = { id: 'a' }, B = { id: 'b' };

// makeFile waits until the test says done() or fail(). refused: the first share wants another press.
async function screen({ refused = false } = {}) {
  TestBed.resetTestingModule();
  const page = fakePage(), making: Made[] = [], saved: string[] = [], shared: string[] = [];
  page.account = { user: { id: 'one' } };
  let refuse = refused;
  const files = {
    makeFile: (kind: string, story: { name: string }, how: { signal?: AbortSignal }) => new Promise<File>((res, rej) => { making.push({ kind, name: story.name, signal: how.signal, done: () => res(new File(['x'], story.name)), fail: () => rej(new Error('broken')) }); }),
    saveFile: (f: File) => { saved.push(f.name); },
    shareFile: async (f: File) => { if (refuse) { refuse = false; return false; } shared.push(f.name); return true; },
  };
  Object.defineProperty(page, 'story', { value: { light: () => false, files: async () => files } });
  TestBed.configureTestingModule({ providers: [MATERIAL, { provide: PAGE, useValue: page }] });
  const f = TestBed.createComponent(Timeline);
  give(f, 'Ann', A);
  await f.whenStable();
  const el = f.nativeElement as HTMLElement;
  el.querySelector<HTMLButtonElement>('[data-story-share]')!.click();
  await f.whenStable();
  const shown = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  const show = async (name: string, whose: object, seasons?: StorySeason[]) => { give(f, name, whose, seasons); await shown(); };
  const button = (what: string) => el.querySelector<HTMLButtonElement>(`[data-story="${what}"]`)!;
  const press = async (what: string) => { button(what).click(); await shown(); };
  const idle = () => !el.querySelector('[data-story][aria-disabled], [data-story][aria-busy]');
  return { f, el, page, making, saved, shared, shown, show, button, press, idle };
}
function give(f: { componentRef: { setInput(n: string, v: unknown): void } }, name: string, whose: object, seasons = EIGHT as unknown as StorySeason[]) {
  f.componentRef.setInput('name', name); f.componentRef.setInput('whose', whose); f.componentRef.setInput('seasons', seasons);
}

describe('the files of the timeline', () => {
  const share = navigator.share, can = navigator.canShare;
  beforeEach(async () => { await setLanguage('en', { keep: false }); Object.assign(navigator, { share: async () => {}, canShare: () => true }); });
  afterEach(() => { Object.assign(navigator, { share, canShare: can }); });

  for (const how of ['share-pdf', 'save-picture']) {
    const got = (s: Awaited<ReturnType<typeof screen>>) => [...s.saved, ...s.shared];
    for (const [what, change] of [
      ['another career', (s) => s.show('Ben', B)],
      ['another career and back', async (s) => { await s.show('Ben', B); await s.show('Ann', { id: 'a' }); }],
      ['another account', async (s) => { s.page.account = { user: { id: 'two' } }; s.page.changed(); await s.shown(); }],
      ['signed out and in again', async (s) => { s.page.account = null; s.page.changed(); await s.shown(); s.page.account = { user: { id: 'one' } }; s.page.changed(); await s.shown(); }],
      ['another language', async (s) => { await setLanguage('de', { keep: false }); await s.shown(); }],
      ['the window closed', async (s) => { s.f.destroy(); }],
    ] as [string, (s: Awaited<ReturnType<typeof screen>>) => Promise<void>][]) {
      it(`${how}, ${what} meanwhile: no file, no word, the making stopped and the buttons free`, async () => {
        const s = await screen();
        await s.press(how);
        expect(s.making.map((m) => m.name)).toEqual(['Ann']);
        await change(s);
        expect(s.making[0].signal?.aborted).toBe(true);
        if (what !== 'the window closed') expect(s.idle()).toBe(true);
        s.making[0].done();
        await s.shown();
        expect(got(s)).toEqual([]);
        expect(s.page.toasts).toEqual([]);
      });
    }
  }

  it('a failure after a change is not told', async () => {
    const s = await screen();
    await s.press('save-pdf');
    await s.show('Ben', B);
    s.making[0].fail();
    await s.shown();
    expect(s.page.toasts).toEqual([]);
  });

  it('the new career’s own file goes out while the old one still ends, and its buttons wait for it alone', async () => {
    const s = await screen();
    await s.press('share-pdf');
    await s.show('Ben', B);
    await s.press('share-pdf');
    expect(s.making.map((m) => m.name)).toEqual(['Ann', 'Ben']);
    s.making[0].done();
    await s.shown();
    expect(s.button('share-pdf').getAttribute('aria-busy')).toBe('true');
    s.making[1].done();
    await s.shown();
    expect(s.shared).toEqual(['Ben']);
    expect(s.idle()).toBe(true);
  });

  it('the second press never hands out the file of the career, the account or the language before', async () => {
    for (const change of [(s) => s.show('Ben', B), async (s) => { s.page.account = { user: { id: 'two' } }; s.page.changed(); await s.shown(); }] as ((s: Awaited<ReturnType<typeof screen>>) => Promise<void>)[]) {
      const s = await screen({ refused: true });
      await s.press('share-pdf');
      s.making[0].done();
      await s.shown();
      expect(s.page.toasts).toEqual(['Your PDF is ready: press Share PDF again.']);
      await change(s);
      await s.show('Ann', { id: 'a' });
      await s.press('share-pdf');
      expect(s.making.length).toBe(2);                      // made anew
      expect(s.shared).toEqual([]);
    }
  });

  it('two timelines in the page at once: each names its own clubs', async () => {
    const s = await screen(), other = TestBed.createComponent(Timeline);
    give(other, 'Ben', B, many(3) as unknown as StorySeason[]);
    await other.whenStable();
    const ids = [s.el, other.nativeElement as HTMLElement].flatMap((e) => [...e.querySelectorAll('[id]')].map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of [s.el, other.nativeElement as HTMLElement]) for (const c of e.querySelectorAll('section.club')) expect(c.querySelector('h3')!.id).toBe(c.getAttribute('aria-labelledby'));
  });

  it('the same career with more facts read, or the same account read again: the file that was asked for comes', async () => {
    const s = await screen();
    await s.press('save-pdf');
    await s.show('Ann', A, many(3) as unknown as StorySeason[]);
    s.page.account = { user: { id: 'one', name: 'Ann' } }; s.page.changed();
    await s.shown();
    s.making[0].done();
    await s.shown();
    expect(s.saved).toEqual(['Ann']);
    await s.press('save-pdf');
    expect(s.making.length).toBe(2);                        // the next one has the new facts
  });
});
