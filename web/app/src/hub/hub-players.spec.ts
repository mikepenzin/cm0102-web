import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { DataSet } from '/dataset.js';
import { SaveGame } from '/savedit.js';
import { fakeDataSet, fakeSaveGame } from '/test/fakes.mjs';
import { draw, fakePage } from '../testing';
import { HubPlayers } from './hub-players';
import type { HubPart, OpenFile, Told } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The stand-in save: Juventus's Buffon and Del Piero, and Nedved without a club; or the stand-in data set.
async function screen({ set = false, locked = [] as string[], file = null as OpenFile | null } = {}) {
  const player = (first: string, second: string, ca: number, club: number) => ({ first, second, ca, pa: 190, gk: 1, born: [1978, 1, 28], club, fill: 10 });
  file ??= (set ? { kind: 'set', name: 'Mine', model: new DataSet(fakeDataSet({ mixed: true })) }
    : { kind: 'save', name: 'Turin.sav', model: new SaveGame(await fakeSaveGame([player('Gianluigi', 'Buffon', 187, 0), player('Alessandro', 'Del Piero', 183, 0), player('Pavel', 'Nedved', 160, -1)])) }) as unknown as OpenFile;
  const on: ((w: Told) => void)[] = [], shown: unknown[] = [], changed: number[] = [], now = { row: null as number | null };
  const tell = (what: Told) => on.forEach((f) => f(what));
  const hub = { on: (f: (w: Told) => void) => { on.push(f); return () => {}; }, file: () => file, changes: () => changed.length, isChanged: (row: number) => changed.includes(row),
    player: () => now.row, showPlayer: (row: number | null, how: unknown) => { shown.push([row, how]); now.row = row; tell('player'); } } as unknown as HubPart;
  const page = fakePage();
  Object.defineProperty(page, 'hub', { value: hub });
  for (const key of locked) page.features[key] = { state: 'locked', badge: '', locked: `<div class="early-locked">${key}</div>` };
  const { f, el } = await draw(HubPlayers, { page });
  const settle = async (ms = 0) => { await new Promise((r) => { setTimeout(r, ms); }); await f.whenStable(); };
  const fire = async (sel: string, value: string, event: string, ms = 0) => { const box = el.querySelector<HTMLInputElement | HTMLSelectElement>(sel)!; box.value = value; box.dispatchEvent(new Event(event, { bubbles: true })); await settle(ms); };
  const choices = (sel: string) => [...el.querySelectorAll(`${sel} option`)].map(text);
  return { f, el, file, shown, changed, tell, settle, rows: () => [...el.querySelectorAll('[data-row] b')].map(text), row: (i: number) => el.querySelectorAll<HTMLElement>('[data-row]')[i]!, choices,
    search: (typed: string, ms = 150) => fire('#editor-search', typed, 'input', ms), choose: (sel: string, value: string) => fire(sel, value, 'change') };
}

describe('Players', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('lists the best first, and finds by name and club a moment after the last letter', async () => {
    const s = await screen();
    expect(s.rows()).toEqual(['Gianluigi Buffon', 'Alessandro Del Piero', 'Pavel Nedved']);
    expect(text(s.row(0))).toMatch(/^Gianluigi BuffonJuventus · .+ · 1978187\/190$/);
    expect(text(s.row(2))).toContain('No club · ');
    await s.search('juv del', 0);
    expect(s.rows().length).toBe(3);
    await s.settle(150);
    expect(s.rows()).toEqual(['Alessandro Del Piero']);
    await s.search('zzz');
    expect(text(s.el.querySelector('#editor-results'))).toBe('No player of that name.');
  });

  it('filters by nationality, league and club; the club stays only in its own league', async () => {
    const s = await screen({ set: true }), all = s.rows().length;
    const nation = s.choices('#editor-nation')[1]!, league = s.choices('#editor-league')[1]!;
    await s.choose('#editor-nation', nation);
    expect(s.rows().length).toBeLessThanOrEqual(all);
    await s.choose('#editor-nation', '');
    await s.choose('#editor-league', league);
    const club = s.el.querySelector<HTMLOptionElement>('#editor-club option:nth-child(2)')!;
    await s.choose('#editor-club', club.value);
    expect(s.rows().length).toBeGreaterThan(0);
    expect([...s.el.querySelectorAll('[data-row] span')].every((x) => text(x).startsWith(text(club)))).toBe(true);
    await s.choose('#editor-league', '');
    expect(s.el.querySelector<HTMLSelectElement>('#editor-club')!.value).toBe(club.value);
    const other = s.choices('#editor-league')[2];
    if (other) { await s.choose('#editor-league', other); expect(s.el.querySelector<HTMLSelectElement>('#editor-club')!.value).toBe(''); }
  });

  it('draws a long list in parts, all of it in the end, and begins again with another question', async () => {
    const all = Array.from({ length: 450 }, (_, i) => ({ first: `Player${i}`, second: 'Long', ca: 100, pa: 190, gk: 1, born: [1978, 1, 28], club: 0, fill: 10 }));
    const s = await screen({ file: { kind: 'save', name: 'Long.sav', model: new SaveGame(await fakeSaveGame(all)) } as unknown as OpenFile });
    expect(s.rows().length).toBe(80);
    const seen: number[] = [], watch = new MutationObserver(() => seen.push(s.rows().length));
    watch.observe(s.el, { childList: true, subtree: true });
    await s.choose('#editor-league', s.choices('#editor-league')[1]!);
    for (let i = 0; i < 40 && s.rows().length < 450; i++) await s.settle(10);
    watch.disconnect();
    expect([seen[0], s.rows().length]).toEqual([200, 450]);
    await s.search('player44');
    expect(s.rows().length).toBe(11);
  });

  it('shows a player beside the list, marks him, and his change', async () => {
    const s = await screen();
    s.row(1).click();
    await s.settle();
    expect(s.shown).toEqual([[Number(s.row(1).dataset['row']), { beside: true }]]);
    expect(s.row(1).classList.contains('on')).toBe(true);
    s.changed.push(Number(s.row(1).dataset['row']));
    s.tell('changes');
    await s.settle();
    expect([s.row(1).classList.contains('edited'), s.row(0).classList.contains('edited')]).toEqual([true, false]);
    expect(s.el.querySelector('#editor-add')).toBeNull();
  });

  it('adds a player in a data set', async () => {
    const s = await screen({ set: true });
    s.el.querySelector<HTMLElement>('#editor-add')!.click();
    expect(s.shown).toEqual([[null, { beside: true }]]);
  });

  it('keeps what was asked for the way back from another tab, for that file alone', async () => {
    const one = await screen();
    await one.search('del');
    await one.choose('#editor-nation', one.choices('#editor-nation')[1]!);
    one.f.destroy();
    TestBed.resetTestingModule();
    const again = await screen({ file: one.file });
    expect([again.el.querySelector<HTMLInputElement>('#editor-search')!.value, again.el.querySelector<HTMLSelectElement>('#editor-nation')!.value]).toEqual(['del', one.choices('#editor-nation')[1]]);
    TestBed.resetTestingModule();
    const other = await screen();
    expect([other.el.querySelector<HTMLInputElement>('#editor-search')!.value, other.rows().length]).toEqual(['', 3]);
  });

  it('leaves out what is early: no nationality, and the locked line for league and club', async () => {
    const s = await screen({ locked: ['nationality', 'league-club'] });
    expect([s.el.querySelector('.ed-filters'), text(s.el.querySelector('#editor-league-locked'))]).toEqual([null, 'league-club']);
    expect(s.rows().length).toBe(3);
  });

  it('is said in another language', async () => {
    const s = await screen();
    await setLanguage('de', { keep: false });
    await s.settle();
    expect(s.choices('#editor-nation')[0]).toBe('Alle Nationalitäten');
    expect(text(s.row(2))).toContain('Kein Verein');
  });
});
