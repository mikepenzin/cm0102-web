import { TestBed } from '@angular/core/testing';
import { draw, fakePage, type FakePage } from '../testing';
import { Progress } from './progress';
import type { Book, Change, Compared, Diff, Facts, Person, ProgressPart, SaveRow, Scope } from './types';

const N = 43;                             // savedit.js ATTRIBUTES: 31 shown, then 12 hidden
const day = (year: number, month = 7, d = 1): { year: number; month: number; day: number } => ({ year, month, day: d });
const person = (row: number, name: string, more: Partial<Person> = {}): Person => ({ row, name, club: 1, born: day(1980), age: 20, value: 1_000_000, wage: 5000, contract: day(2004, 6, 30), loan: -1, pos: 'M C', attrs: Array<number>(N).fill(10), ...more });
const diff = (was: Person, now: Person): Diff => {
  const attrs = now.attrs.map((v, k) => v - was.attrs[k]), shown = attrs.slice(0, 31), up = shown.filter((x) => x > 0).reduce((a, b) => a + b, 0), down = -shown.filter((x) => x < 0).reduce((a, b) => a + b, 0);
  return { attrs, up, down, sum: up - down, value: now.value - was.value, wage: now.wage - was.wage, age: now.age - was.age, pos: was.pos !== now.pos };
};
const at = (changes: Record<number, number>): number[] => Array.from({ length: N }, (_, k) => 10 + (changes[k] ?? 0));
const stayed = (row: number, name: string, attrs: Record<number, number>, more: Partial<Person> = {}): Change => {
  const was = person(row, name), now = person(row, name, { age: 21, attrs: at(attrs), ...more });
  return { row, name, status: 'stayed', was, now, diff: diff(was, now) };
};
const LIST: Change[] = [stayed(1, 'Up Lad', { 0: 3, 11: 2, 20: 1, 24: 1, 32: 4 }, { value: 3_000_000 }), stayed(2, 'Old Man', { 20: -3 }), stayed(3, 'Same Boy', {}),
  { row: 4, name: 'In Coming', status: 'joined', from: 2, was: person(4, 'In Coming'), now: person(4, 'In Coming'), diff: diff(person(4, ''), person(4, '')) },
  { row: 5, name: 'Gone Now', status: 'left', to: -1, was: person(5, 'Gone Now'), now: person(5, 'Gone Now'), diff: diff(person(5, ''), person(5, '')) },
  { row: 6, name: 'Last Match', status: 'retired', was: person(6, 'Last Match'), now: null }, { row: 6, name: 'First Match', status: 'new', was: null, now: person(6, 'First Match') }];
const SAVES: SaveRow[] = [['/user/now.sav', 2003], ['/user/then.sav', 2002], ['/user/first.sav', 2001]].map(([path, y]) => ({ path: path as string, name: (path as string).slice(6), copy: false, date: day(y as number), managers: ['Test Boss'], error: null }));
const CLUBS: [number, string][] = [[1, 'Test Rovers'], [2, 'Other Town']];

interface Fake { page: FakePage; asked: { one: string; two: string; scope: Scope }[]; hidden: boolean; unsaved: boolean; path: string; changed(): void }
function fake({ pair = { older: '/user/then.sav', newer: '/user/now.sav' } as { older: string; newer: string } | null, why = null as Compared['why'], fail = null as Error | null, managers = [{ place: 0, name: 'Test Boss', club: 1, list: [3] }] } = {}): Fake {
  const page = fakePage(), ears = new Set<() => void>();
  const f: Fake = { page, asked: [], hidden: false, unsaved: false, path: '/user/now.sav', changed: () => ears.forEach((x) => x()) };
  const facts = (path: string): Facts => ({ date: SAVES.find((s) => s.path === path)!.date!, managers, clubs: CLUBS });
  const book: Book = {
    saves: async () => SAVES, facts: async (p) => { if (fail) throw fail; return facts(p); }, start: async () => pair, stop: () => {},
    compare: async (one, two, scope) => { f.asked.push({ one, two, scope }); return { older: one, newer: two, days: 365, why, list: why ? null : LIST, clubs: new Map(CLUBS) }; },
  };
  const part: ProgressPart = { book, open: () => f.path, unsaved: () => f.unsaved, onChange: (fn) => { ears.add(fn); return () => ears.delete(fn); }, hiddenOn: () => f.hidden };
  Object.defineProperty(page, 'progress', { value: part });
  return f;
}
const tick = async (f: { whenStable(): Promise<unknown> }): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise((r) => { setTimeout(r, 0); }); await f.whenStable(); };
const open = async (x: Fake) => { const d = await draw(Progress, { page: x.page }); await tick(d.f); return d; };
const text = (el: Element | null): string => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const names = (el: HTMLElement): string[] => [...el.querySelectorAll('pg-row .who b')].map(text);
const pick = async (d: Awaited<ReturnType<typeof open>>, id: string, value: string): Promise<void> => {
  const s = d.el.querySelector<HTMLSelectElement>(id)!;
  s.value = value; s.dispatchEvent(new Event('change')); await tick(d.f);
};

describe('Progress', () => {
  it('opens on the chosen pair and my squad, the most gained first', async () => {
    const x = fake(), { el } = await open(x);
    expect(x.asked).toEqual([{ one: '/user/then.sav', two: '/user/now.sav', scope: { club: 1 } }]);
    expect(names(el)).toEqual(['Up Lad', 'Same Boy', 'Old Man']);
    expect([...el.querySelectorAll('pg-row .sum')].map(text)).toEqual(['+7', '0', '−3']);
    expect(text(el.querySelector('.tot'))).toContain('12 months · 3 players compared: 1 better, 1 worse · 2 joined, 1 left, 1 retired');
  });
  it('a row opens in place to what changed, and only one is open', async () => {
    const { el, f } = await open(fake()), [one, two] = el.querySelectorAll<HTMLButtonElement>('pg-row .line');
    one.click(); await tick(f);
    expect(one.getAttribute('aria-expanded')).toBe('true');
    expect([...el.querySelectorAll('.more li')].map(text)).toEqual(['Acceleration10 → 13+3', 'Finishing10 → 12+2', 'Pace10 → 11+1', 'Set Pieces10 → 11+1']);
    expect(text(el.querySelector('.more'))).toContain('The other 27 attributes did not change.');
    two.click(); await tick(f);
    expect(el.querySelectorAll('.more').length).toBe(1);
    expect(one.getAttribute('aria-expanded')).toBe('false');
  });
  it('hidden attributes only with the option of the game, and never in the sum', async () => {
    const x = fake(), { el, f } = await open(x), line = el.querySelector<HTMLButtonElement>('pg-row .line')!;
    line.click(); await tick(f);
    expect(text(el)).not.toContain('Hidden');
    x.hidden = true; x.changed(); await tick(f);
    expect(text(el.querySelector('.more ul'))).toContain('Corners Hidden10 → 14+4');
    expect(text(el.querySelector('pg-row .sum'))).toBe('+7');
  });
  it('filters and sorts', async () => {
    const d = await open(fake()), { el, f } = d;
    el.querySelector<HTMLButtonElement>('#pg-show-worse')!.click(); await tick(f);
    expect(names(el)).toEqual(['Old Man']);
    el.querySelector<HTMLButtonElement>('#pg-show-all')!.click(); await tick(f);
    await pick(d, '#pg-sort', 'loss');
    expect(names(el)).toEqual(['Old Man', 'Same Boy', 'Up Lad']);
    await pick(d, '#pg-sort', 'a20');
    expect(names(el)).toEqual(['Up Lad', 'Same Boy', 'Old Man']);
    await pick(d, '#pg-sort', 'name');
    expect(names(el)).toEqual(['Old Man', 'Same Boy', 'Up Lad']);
  });
  it('who joined, left and retired', async () => {
    const { el, f } = await open(fake());
    el.querySelector<HTMLButtonElement>('#pg-show-moves')!.click(); await tick(f);
    expect([...el.querySelectorAll('.move')].map(text)).toEqual(['In ComingM C · from Other Town20 · £1.0m', 'First MatchM C · a new player20 · £1.0m', 'Gone NowM C · has no club20 · £1.0m', 'Last MatchM C · no longer plays20 · £1.0m']);
    expect(el.querySelector('#pg-sort')).toBeNull();
  });
  it('the Short List and another club', async () => {
    const x = fake(), d = await open(x);
    await pick(d, '#pg-players', 'l0');
    expect(x.asked.at(-1)!.scope).toEqual({ list: [3] });
    await pick(d, '#pg-players', 'club');
    const i = d.el.querySelector<HTMLInputElement>('#pg-club')!, n = x.asked.length;
    i.value = 'oth'; i.dispatchEvent(new Event('input')); await tick(d.f);
    expect([...d.el.querySelectorAll('#pg-clubs option')].map((o) => (o as HTMLOptionElement).value)).toEqual(['Other Town']);
    expect(x.asked.length).toBe(n);
    i.value = 'Other Town'; i.dispatchEvent(new Event('input')); await tick(d.f);
    expect(x.asked.at(-1)!.scope).toEqual({ club: 2 });
  });
  it('the earlier save goes to Then, whatever was chosen', async () => {
    const x = fake(), d = await open(x);
    await pick(d, '#pg-now', '/user/first.sav');
    expect(d.el.querySelector<HTMLSelectElement>('#pg-then')!.value).toBe('/user/first.sav');
    expect(d.el.querySelector<HTMLSelectElement>('#pg-now')!.value).toBe('/user/then.sav');
    expect(x.asked.at(-1)).toEqual({ one: '/user/first.sav', two: '/user/then.sav', scope: { club: 1 } });
  });
  it('two careers, too far apart, no second save, a save that is gone, one that is not read', async () => {
    expect(text((await open(fake({ why: 'career' }))).el)).toContain('These two saves are not of one career.');
    TestBed.resetTestingModule();
    expect(text((await open(fake({ why: 'apart' }))).el)).toContain('There are too many seasons between these two saves.');
    TestBed.resetTestingModule();
    const alone = await open(fake({ pair: null }));
    expect(text(alone.el)).toContain('There is no second save of this career yet.');
    expect(alone.el.querySelector<HTMLSelectElement>('#pg-now')!.value).toBe('/user/now.sav');
    TestBed.resetTestingModule();
    expect(text((await open(fake({ fail: Object.assign(new Error('x'), { why: 'gone' }) }))).el)).toContain('This save is not here any more');
    TestBed.resetTestingModule();
    const bad = fake({ fail: new Error('damaged') });
    expect(text((await open(bad)).el)).toContain('This save could not be read.');
    expect(bad.page.logged.join()).toContain('damaged');
  });
  it('locked: the line, and nothing is read', async () => {
    const x = fake();
    x.page.features = { 'squad-progress': { state: 'locked', badge: '', locked: '<span class="lk">locked</span>' } };
    const { el, f } = await open(x);
    expect(el.querySelector('.lk')).not.toBeNull();
    expect(el.querySelector('select')).toBeNull();
    expect(x.asked).toEqual([]);
    x.page.features = { 'squad-progress': { state: 'early', badge: '<span class="early-badge">Early access</span>', locked: '' } };
    x.page.changed(); await tick(f); await tick(f);
    expect(x.asked.length).toBe(1);
    expect(el.querySelector('.early-badge')).not.toBeNull();
  });
  it('changes not saved are said', async () => {
    const x = fake();
    x.unsaved = true;
    expect(text((await open(x)).el)).toContain('Changes that you have not saved yet are not counted.');
  });
});
