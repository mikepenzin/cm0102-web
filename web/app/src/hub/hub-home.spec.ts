import { setLanguage } from '/i18n.js';
import { draw, fakePage } from '../testing';
import { HubHome } from './hub-home';
import type { HubPart } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function screen({ saves = ['Two.sav', 'One.sav'], sets = ['Mine'], alone = false, leagues = 'open' as 'open' | 'early' | 'locked' } = {}) {
  const did: unknown[] = [], page = fakePage();
  page.features['add-leagues'] = { state: leagues, badge: leagues === 'early' ? '<b>Early access</b>' : '', locked: leagues === 'locked' ? 'Club Legends have it now' : '' };
  Object.defineProperty(page, 'hub', { value: { on: () => () => {}, saves: () => [...saves.map((name) => ({ name, older: false })), { name: 'Old.sav', older: true }], sets: () => sets,
    show: (...x: unknown[]) => { did.push(['show', ...x]); }, makeSet: (name: string) => { did.push(['make', name]); }, removeSet: (name: string) => { did.push(['remove', name]); sets = sets.filter((x) => x !== name); },
    addLeagues: () => { did.push('leagues'); },
    openDatabases: alone ? null : () => { did.push('databases'); } } as unknown as HubPart });
  const { f, el } = await draw(HubHome, { page });
  return { el, did, f, press: async (sel: string) => { el.querySelector<HTMLElement>(sel)!.click(); await f.whenStable(); } };
}

describe('the home of Squad Hub', () => {
  beforeEach(() => setLanguage('en', { keep: false }));
  afterEach(() => vi.restoreAllMocks());

  it('lists the saves without the older copies, and the data sets, and opens them', async () => {
    const s = await screen();
    expect([...s.el.querySelectorAll('.ed-file span')].map(text)).toEqual(['Two.sav', 'One.sav', 'Mine']);
    await s.press('[data-open-save="One.sav"]');
    await s.press('[data-open-set="Mine"]');
    s.el.querySelector<HTMLInputElement>('#editor-new-name')!.value = 'Yours';
    await s.press('#editor-new');
    await s.press('#editor-databases');
    expect(s.did).toEqual([['show', 'save', 'One.sav'], ['show', 'set', 'Mine'], ['make', 'Yours'], 'databases']);
    expect(s.el.querySelector('[data-delete-set]')).toBeNull();
  });

  it('has More leagues in a career under the saves: the button, the badge while it is early, the locked line without the button', async () => {
    const row = '#editor-leagues-part';
    const early = await screen({ leagues: 'early' });
    expect(text(early.el.querySelector(`${row} .small`))).toBe('More leagues in a career Early access');
    expect(text(early.el.querySelector('#editor-leagues'))).toBe('Add leagues…');
    await early.press('#editor-leagues');
    expect(early.did).toEqual(['leagues']);
  });

  it('More leagues in a career: locked, and with no save to add to', async () => {
    const locked = await screen({ leagues: 'locked' });
    expect(text(locked.el.querySelector('#editor-leagues-part'))).toBe('More leagues in a career Club Legends have it now');
    expect(locked.el.querySelector('#editor-leagues')).toBeNull();
  });

  it('More leagues in a career: nothing to press without a save', async () => {
    expect((await screen({ saves: [] })).el.querySelector<HTMLButtonElement>('#editor-leagues')!.disabled).toBe(true);
  });

  it('deletes a data set where the tab Databases is not reachable, after a question', async () => {
    const s = await screen({ alone: true, saves: [] }), ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(text(s.el)).toContain('No saved games yet.');
    expect(s.el.querySelector('#editor-databases')).toBeNull();
    await s.press('[data-delete-set="Mine"]');
    expect(s.did).toEqual([]);
    ask.mockReturnValue(true);
    await s.press('[data-delete-set="Mine"]');
    expect(s.did).toEqual([['remove', 'Mine']]);
    expect(s.el.querySelector('[data-open-set]')).toBeNull();
  });
});
