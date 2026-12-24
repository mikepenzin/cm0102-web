import { setLanguage } from '/i18n.js';
import { SaveGame, humanManagers } from '/savedit.js';
import { BURY, LEAGUE, LEEDS, YORK, unavailableSave } from '/test/unavailable-fake.mjs';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { HubUnavailable } from './hub-unavailable';
import type { HubPart, SaveGame as Save } from './types';

// Squad Hub's part of the page with this save open (web/hub.js); chosen: the manager chosen in the Scout.
function hubOf(game: Save, chosen: number | null = null): HubPart {
  return { on: () => () => {}, file: () => ({ kind: 'save', name: 'Career.sav', model: game }), managers: async () => [], manager: () => chosen, setManager: (id: number) => { chosen = id; } } as unknown as HubPart;
}
const withHub = (page: ReturnType<typeof fakePage>, hub: HubPart) => Object.defineProperty(page, 'hub', { value: hub });

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

async function screen(save: Record<string, unknown> = {}, prepare = (_: ReturnType<typeof fakePage>) => {}, chosen: number | null = null) {
  TestBed.resetTestingModule();
  const game = await SaveGame.open(new Blob([await unavailableSave(save as never)]) as never), page = fakePage(), hub = hubOf(game, chosen === null ? null : humanManagers(game)[chosen]);
  withHub(page, hub);
  prepare(page);
  const { f, el } = await draw(HubUnavailable, { page });
  const shown = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  await shown();
  const rows = (n: number) => [...el.querySelectorAll('cm-missing')[n].querySelectorAll('tbody tr')].map((r) => [...r.children].map(text));
  return { f, el, page, hub, game, shown, rows };
}

describe('the Injuries and bans tab', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it("shows who can't play for the manager's club and for the next opponent", async () => {
    const s = await screen();
    expect(text(s.el.querySelector('p'))).toBe('As it was on October 20, 2001, the date of this save.');
    expect([...s.el.querySelectorAll('h3')].map(text)).toEqual(['York City', 'Leeds United']);
    expect(s.rows(0).map((r) => r.map((c) => c.replace(/ [A-Z/ ]+$/, '')))).toEqual([
      ['Ben Barlow', 'Cold back in light training', 'a few days'],
      ['Adam Ashdown', 'Broken leg', 'about 4 months'],
      ['Dean Dunn', '1 red card', '2 matches domestic matches'],
      ['Eric Ellis', '5 yellow cards', '1 match all competitions starts on October 24, 2001'],
    ]);
    expect(s.rows(1).map((r) => r.slice(1))).toEqual([['Pulled hamstring', 'about ten days'], ['Misconduct', 'about a month domestic matches']]);
    expect(text(s.el.querySelector('.next'))).toBe('Next match · away · in 5 days · English FA Cup');
  });

  it('says so when nobody is out, there is no match, or no club', async () => {
    const none = await screen({ injuries: [], bans: [], matches: [] });
    expect([...none.el.querySelectorAll('.none, .next')].map(text)).toEqual(['Nobody is injured.', 'Nobody is banned.', 'This save has no next match for your club yet.']);
    expect(text((await screen({ club: null })).el)).toContain('This manager has no club.');
  });

  it('shows the injuries of a save whose bans it cannot read, and says so', async () => {
    TestBed.resetTestingModule();
    const game = await SaveGame.open(new Blob([await unavailableSave()]) as never);
    await game.file.load(['discipline.dat']);
    const m = game.file.member('discipline.dat');
    m.data = game.file.read('discipline.dat').slice(0, 400);
    const { f, el } = await draw(HubUnavailable, { page: withHub(fakePage(), hubOf(game)) });
    for (let i = 0; i < 6; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); }
    expect(text(el.querySelector('[role=note]'))).toContain("can't be read here");
    expect(el.querySelectorAll('cm-missing')[0].querySelectorAll('tbody tr').length).toBe(2);
  });

  it('two managers: the one chosen in the Scout first, and the choice here is his there', async () => {
    const two = { managers: [{ first: 'Anna', second: 'Testa', club: YORK, finishes: [], jobs: [] }, { first: 'Ivo', second: 'Prova', club: BURY, finishes: [], jobs: [] }],
      matches: [[LEAGUE, BURY, LEEDS, -1, -1, 2001, 292]] }, s = await screen(two);
    const pick = s.el.querySelector('select')!;
    expect([...pick.options].map((o) => text(o))).toEqual(['Anna Testa', 'Ivo Prova']);
    const [anna, ivo] = humanManagers(s.game);
    expect(pick.value).toBe(String(anna));
    pick.value = String(ivo); pick.dispatchEvent(new Event('change')); await s.shown();
    expect([...s.el.querySelectorAll('h3')].map(text)).toEqual(['Bury', 'Leeds United']);
    expect(text(s.el.querySelector('.next'))).toContain('at home · today');
    expect(s.hub.manager()).toBe(ivo);
    expect(text((await screen(two, undefined, 1)).el.querySelector('h3'))).toBe('Bury');
  });

  it('is locked before its day: the line, and nothing read', async () => {
    const s = await screen({}, (p) => { p.features['injuries-bans'] = { state: 'locked', badge: '', locked: '<div class="early-locked">Club Legends have it now</div>' }; });
    expect(s.el.querySelector('.early-locked')).not.toBeNull();
    expect(s.el.querySelector('table, h3')).toBeNull();
    expect(s.game.file.ready('discipline.dat')).toBe(false);
    s.page.features = {}; s.page.changed(); await s.shown();
    expect(s.el.querySelectorAll('h3').length).toBe(2);
  });

  it('is drawn again in another language', async () => {
    const s = await screen();
    await setLanguage('de', { keep: false }); await s.shown();
    expect(text(s.el.querySelector('p'))).toContain('20. Oktober 2001');
  });
});
