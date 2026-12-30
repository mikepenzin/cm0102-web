import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { DATA_SET_FILES } from '/dataset.js';
import { createHub } from '/hub.js';
import { clubData, clubExe } from '/test/ownclub-fake.mjs';
import { memFS } from '/test/memfs.mjs';
import { draw, fakePage } from '../testing';
import { HubOwnClub } from './hub-ownclub';
import { HubOwnPlayer } from './hub-ownplayer';
import type { PlayerForm } from './player-types';
import type { HubPart } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The page's own hub on a data set with Italy's two leagues: Juventus with a squad, AC Milan without one.
async function screen({ tab = HubOwnClub as typeof HubOwnClub | typeof HubOwnPlayer, exe = true, locked = false, format = '1' } = {}) {
  const FS = Object.assign(memFS(), { mkdir() {} }), data = clubData(format) as Record<string, Uint8Array>;
  for (const f of DATA_SET_FILES as string[]) FS.writeFile(`/user/Databases/Mine/${f}`, data[f]!);
  if (exe) FS.writeFile('/game/cm0102.exe', new Uint8Array(clubExe()));
  const shown: [number | null, Partial<PlayerForm>][] = [], logged: string[] = [];
  let closed = 0;
  const hub: any = (createHub as any)({ FS, dir: '/user', sync() {}, log: (x: string) => logged.push(x), storage: null,
    onShowPlayer: (row: number | null, how: Partial<PlayerForm>) => { shown.push([row, how]); hub.showForm({ row, ...how }); }, onClosePlayer: () => { closed++; hub.showForm(null); } });
  expect(await hub.openSet('Mine')).toBe(true);
  const page = fakePage();
  Object.defineProperty(page, 'hub', { value: hub as unknown as HubPart });
  if (locked) page.features['own-club'] = { state: 'locked', badge: '', locked: '<div class="early-locked">later</div>' };
  TestBed.resetTestingModule();
  Element.prototype.scrollIntoView = () => {};               // jsdom has none
  document.body.className = 'ed-body';                      // the window's two columns: the fixture is the list's
  document.body.innerHTML = '<div class="ed-form"></div>';
  const { f, el } = await draw<HubOwnClub | HubOwnPlayer>(tab, { page });
  const settle = async (ms = 5) => { await new Promise((r) => { setTimeout(r, ms); }); await f.whenStable(); };
  await settle(20);
  const all = () => [el, ...el.querySelectorAll('hub-panel'), document.querySelector('.ed-form')!];
  const find = <T extends HTMLElement = HTMLElement>(sel: string): T => { for (const x of all()) { const hit = x.querySelector<T>(sel); if (hit) return hit; } throw new Error(`no ${sel}`); };
  const press = async (sel: string) => { find(sel).click(); await settle(); };
  const give = async (sel: string, value: string) => { const box = find<HTMLInputElement>(sel); box.value = value; box.dispatchEvent(new Event('input', { bubbles: true })); box.dispatchEvent(new Event('change', { bubbles: true })); await settle(); };
  const says = () => hub.said()?.text as string | undefined;
  return { f, el, hub, page, shown, closed: () => closed, settle, find, press, give, says, panel: () => text(document.querySelector('.ed-form')), detail: () => document.body.classList.contains('detail'),
    model: hub.model as any };
}
const milan = async (s: Awaited<ReturnType<typeof screen>>) => {
  await s.give('#oc-nation', String(s.model.nations().find((n: { name: string }) => n.name === 'Italy').id));
  await s.give('#oc-league', [...s.find('#oc-league').querySelectorAll('option')].find((o) => o.textContent === 'Italian Serie B')!.value);
  await s.press('[data-oc-club]');
};

describe('Create club', () => {
  beforeEach(() => setLanguage('en', { keep: false }));
  afterEach(() => { document.body.innerHTML = ''; document.body.className = ''; });

  it('leads from a club to its style, its details and a squad, and the data set changes only when that is made', async () => {
    const s = await screen();
    expect(s.panel()).toContain('Pick a club in the list.');
    expect(s.detail()).toBe(false);
    await milan(s);
    expect(s.detail()).toBe(true);
    expect(s.panel()).toContain('AC Milan');
    await s.press('#oc-next');
    expect(s.panel()).toContain('against the players of Italian Serie B');
    s.find('[name="oc-style"][value="semi"]').click();
    await s.give('[data-cf="size"]', '3');
    expect(s.find<HTMLInputElement>('[data-cf="size"]').value).toBe('16');
    await s.press('#oc-next');
    expect(s.find<HTMLSelectElement>('[data-cf="status"]').value).toBe('2');
    await s.press('#oc-make');
    expect(s.says()).toBe("The club needs a name, a short name and a ground's name");
    await s.give('[data-cf="name"]', ' Harbour Rovers ');
    await s.give('[data-cf="stadium"]', 'The Quay');
    await s.give('[data-cf="reputation"]', '100');
    expect(text(s.find('#oc-limit'))).toContain('at most 14,999');
    await s.give('[data-cf="cash"]', '14.000');
    expect(s.hub.changes()).toBe(0);
    await s.press('#oc-make');
    expect(s.says()).toBe('Made. Save the data set to keep the changes.');
    const club = s.model.club(s.model.clubs().find((c: { name: string }) => c.name === 'Harbour Rovers').id);
    expect([club.short, club.stadium.name, club.reputation, club.cash, club.status, club.squad.length]).toEqual(['Harbour Rovers', 'The Quay', 100, 14000, 2, 16]);
    expect([s.hub.changes(), s.el.querySelectorAll('.oc-squad-row').length, s.detail()]).toEqual([17, 16, false]);
    expect(s.panel()).toContain('Harbour Rovers takes the place of AC Milan in this data set, with 16 new players.');
  });

  it('makes one again, and his form when it shows; the panel is the steps again after it', async () => {
    const s = await screen();
    await milan(s);
    await s.press('#oc-next'); await s.press('#oc-next');
    await s.give('[data-cf="name"]', 'Harbour Rovers'); await s.give('[data-cf="stadium"]', 'The Quay');
    await s.press('#oc-make');
    const names = () => [...s.el.querySelectorAll('.oc-squad-row b')].map(text), was = names();
    expect(was.length).toBe(22);
    await s.press('[data-oc-again="3"]');
    expect(names().filter((n, k) => n !== was[k]).length).toBeLessThanOrEqual(1);
    expect(s.shown.length).toBe(0);
    const third = Number(s.el.querySelectorAll<HTMLElement>('.oc-squad-row .ed-row')[2]!.dataset['row']);
    s.el.querySelectorAll<HTMLElement>('.oc-squad-row .ed-row')[2]!.click();
    await s.settle();
    expect([s.shown[0]![0], s.shown[0]![1].back!.text(), s.el.querySelector('hub-panel')]).toEqual([third, '← Squad', null]);
    s.shown[0]![1].again!();
    await s.settle();
    expect(s.shown.map(([row]) => row)).toEqual([third, third]);
    s.shown[1]![1].back!.go();
    await s.settle();
    expect(s.panel()).toContain('Your squad');
    // The details again: the squad stays as it is.
    const kept = names();
    await s.press('[data-oc-step="details"]');
    await s.give('[data-cf="name"]', 'Quay Town');
    await s.press('#oc-make');
    expect(names()).toEqual(kept);
    expect(s.hub.clubs!.some((c: { name: string }) => c.name === 'Quay Town')).toBe(true);
  });

  // A player's report, 19 December 2026: a player added to the made club was in it, and the squad here did not show him.
  it('shows whoever else is at the club with the squad, and says before it is made that the created ones stay and one moved there leaves', async () => {
    const s = await screen();
    const add = (first: string, club: number) => s.model.add({ ...s.model.read(0), first, second: 'Hand', common: '', club });
    const id = s.model.clubs().find((c: { name: string }) => c.name === 'AC Milan').id;
    const bob = add('Bob', id);
    s.hub.change(bob);
    const [moved, later] = s.model.players().filter((p: { club: string }) => p.club === 'Juventus').map((p: { row: number }) => p.row);
    const move = (row: number) => { s.model.write(row, { ...s.model.read(row), club: id }); s.hub.change(row); };
    move(moved);
    await milan(s);
    expect(s.panel()).toContain('Its 1 players become free agents');
    expect(text(s.find('#oc-stay'))).toBe('The 1 player you created stays in your club.');
    await s.press('#oc-next'); await s.press('#oc-next');
    await s.give('[data-cf="name"]', 'Harbour Rovers'); await s.give('[data-cf="stadium"]', 'The Quay');
    await s.press('#oc-make');
    const others = () => [...s.el.querySelectorAll('#oc-others b')].map(text);
    expect(others()).toEqual(['Bob Hand']);
    expect(s.model.read(moved).club).toBe(-1);
    s.hub.change(add('Lee', id));
    await s.settle();
    expect(others()).toEqual(['Bob Hand', 'Lee Hand']);
    expect(text(s.el)).toContain('24 players');
    expect(s.el.querySelectorAll('.oc-squad-row').length).toBe(22);
    await s.press('#oc-again-all');
    expect(others()).toEqual(['Bob Hand', 'Lee Hand']);
    // Moved there once the squad is made: listed too.
    move(later);
    await s.settle();
    expect(others().length).toBe(3);
    s.find(`#oc-others [data-row="${bob}"]`).click();
    await s.settle();
    expect([s.shown[0]![0], s.shown[0]![1].again]).toEqual([bob, null]);
  });

  it('says why where no club can be made: early, a program that cannot be read, a layout the page does not know', async () => {
    const early = await screen({ locked: true });
    expect(text(early.el)).toBe('later');
    expect(early.panel()).toBe('');
    const none = await screen({ exe: false });
    expect(text(none.el)).toContain('Create club cannot read the game\'s program (cm0102.exe)');
    const other = await screen({ format: 'unknown' });
    expect(text(other.el.querySelector('#oc-layout'))).toBe("This data set's layout is not supported yet, so clubs and players cannot be made in it.");
    expect(other.panel()).toBe('Create your own club');
  });
});

describe('Create player', () => {
  beforeEach(() => setLanguage('en', { keep: false }));
  afterEach(() => { document.body.innerHTML = ''; document.body.className = ''; });

  it('opens a new player\'s form with the tab, and lists him once he is made', async () => {
    const s = await screen({ tab: HubOwnPlayer });
    expect([s.shown.length, s.shown[0]![0], s.shown[0]![1].creating]).toEqual([1, null, true]);
    s.hub.showForm(null);
    s.shown[0]![1].added!(0);
    await s.settle();
    expect(s.shown[1]![0]).toBe(0);
    expect(text(s.el)).toContain('Made here');
    expect(s.el.querySelectorAll('.ed-row').length).toBe(1);
    // The account loses it: no list and no form.
    s.page.features['own-club'] = { state: 'locked', badge: '', locked: 'later' };
    s.page.changed();
    await s.settle();
    expect([text(s.el), s.closed()]).toEqual(['later', 1]);
  });
});
