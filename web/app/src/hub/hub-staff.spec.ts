import { setLanguage } from '/i18n.js';
import { SaveGame, managerAttributes, managerName } from '/savedit.js';
import { fakeSaveGame, withPlayerManager } from '/test/fakes.mjs';
import { draw, fakePage } from '../testing';
import { HubStaff } from './hub-staff';
import type { HubPart, Told } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The tab in the page's own frame. Rows: 0 Buffon, a player; 1 Nedved, a player/manager; 2 a coach; 3 Klaus, 4 Anna, the human managers.
async function screen({ member = true, locked = false } = {}) {
  const player = (first: string, second: string, ca: number) => ({ first, second, ca, pa: 190, gk: 1, born: [1978, 1, 28], club: 0, fill: 10 });
  const model = new SaveGame(await withPlayerManager(await fakeSaveGame([player('Gianluigi', 'Buffon', 150), player('Pavel', 'Nedved', 160)],
    { prefs: true, contracts: true, managers: [{ first: 'Klaus', second: 'Kastelmann', ca: 100 }, { first: 'Anna', second: 'Testa', ca: 180, club: 0 }] } as never), 1, 1));
  await model.loadMore();
  const on: ((w: Told) => void)[] = [], changed: string[] = [], said: string[] = [], renamed: unknown[] = [], people = [{ id: 3, name: 'Klaus Kastelmann', club: null }, { id: 4, name: 'Anna Testa', club: 0 }];
  const hub = { on: (f: (w: Told) => void) => { on.push(f); return () => {}; }, file: () => ({ kind: 'save', name: 'Turin.sav', model }), changes: () => changed.length,
    isChanged: (key: string) => changed.includes(key), change: (key: string) => { changed.push(key); on.forEach((f) => f('changes')); },
    say: (s: () => string, bad = false) => { said.push(`${bad ? 'bad: ' : ''}${s()}`); }, managers: async () => people, managerRenamed: (...a: unknown[]) => { renamed.push(a); },
    more: async () => true,
    personLabel: (id: number) => (id < 0 ? '' : `person ${id}`), clubLabel: (id: number) => ['Juventus (Italy)', 'Italy (Italy)'][id] ?? '',
    offers: (_: string, typed: string) => new Map(typed ? [['Italy (Italy)', 1]] : []) } as unknown as HubPart;
  const page = fakePage(), now = { member };
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'membership', { value: { member: () => now.member, inviteKind: () => 'member', invite: () => { page.calls.push('invite'); } } });
  if (locked) page.features['manager-attributes'] = { state: 'locked', badge: '', locked: '<div class="early-locked">not yet</div>' };
  const { f, el } = await draw(HubStaff, { page });
  const body = document.createElement('div');
  body.className = 'ed-body';
  body.innerHTML = '<div class="ed-list"></div><div class="ed-form"></div>';
  document.body.replaceChildren(body);
  body.querySelector('.ed-list')!.append(el);
  const settle = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  const fire = async (box: HTMLInputElement | HTMLSelectElement, value: string, ...events: string[]) => { box.value = value; for (const e of events) box.dispatchEvent(new Event(e, { bubbles: true })); await settle(); };
  await settle();
  const form = body.querySelector<HTMLElement>('.ed-form')!, field = (key: string) => form.querySelector<HTMLInputElement>(`[data-cf="${key}"]`)!;
  const rows = () => [...el.querySelectorAll('[data-mgr]')].map(text);
  const search = (typed: string) => fire(el.querySelector<HTMLInputElement>('#managers-search')!, typed, 'input');
  const job = (value: string) => fire(el.querySelector<HTMLSelectElement>('#managers-job')!, value, 'change');
  const open = async (id: number) => { el.querySelector<HTMLElement>(`[data-mgr="${id}"]`)!.click(); await settle(); };
  const tab = async (key: string) => { form.querySelector<HTMLElement>(`[data-form-tab="${key}"]`)!.click(); await settle(); };
  const give = (key: string, value: string) => fire(field(key), value, 'input', 'change');
  const tick = async (key: string) => { field(key).click(); await settle(); };
  const read = () => model.readMore(1) as unknown as Record<string, never>;
  return { el, page, now, model, body, form, field, rows, search, job, open, tab, give, tick, settle, changed, said, renamed, read };
}

describe('Staff', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('lists the human managers; a search or a job finds any member of staff, a job alone its best first', async () => {
    const s = await screen();
    expect(s.rows()).toEqual(['Klaus Kastelmann', 'Anna Testa']);
    expect([...s.el.querySelectorAll('#managers-job option')].map(text)).toEqual(['Any job', 'Manager', 'Player/Manager']);
    await s.job('5');
    expect(s.rows()).toEqual(['Anna TestaJuventus · Manager', 'Klaus KastelmannManager']);
    await s.job('');
    await s.search('JUV ned');
    expect(s.rows()).toEqual(['Pavel NedvedJuventus · Player/Manager']);
    await s.search('buffon');
    expect(text(s.el.querySelector('#managers-results'))).toBe('No member of staff found.');
  });

  it('shows a member of staff beside the list, and on a phone leads back', async () => {
    const s = await screen();
    await s.open(3);
    expect(text(s.form.querySelector('h3'))).toBe('Klaus Kastelmann');
    expect([s.body.classList.contains('detail'), s.el.querySelector('[data-mgr="3"]')!.classList.contains('on')]).toEqual([true, true]);
    expect([...s.form.querySelectorAll('[role="tab"]')].map(text)).toEqual(['Attributes', 'Details', 'Personality']);
    s.form.querySelector<HTMLElement>('.ed-back')!.click();
    await s.settle();
    expect([s.form.childNodes.length, s.body.classList.contains('detail')]).toEqual([0, false]);
  });

  it('writes an attribute within the game\'s range, and keeps the numbers shown when the ability changes', async () => {
    const s = await screen();
    await s.open(3);
    await s.give('Motivating', '7');
    await s.give('Attacking', '25');
    await s.give('ca', '180');
    await s.give('worldRep', '4321');
    await s.give('formation', '3');
    const a = managerAttributes(s.model, 3) as unknown as { ca: number; worldRep: number; formation: number; attrs: { name: string; value: number }[]; hidden: { name: string; value: number }[] };
    expect([a.ca, a.worldRep, a.formation, a.attrs.find((x) => x.name === 'Motivating')!.value, a.hidden.find((x) => x.name === 'Attacking')!.value]).toEqual([180, 4321, 3, 7, 20]);
    expect([s.field('Motivating').value, s.field('Attacking').value]).toEqual(['7', '20']);
    expect([new Set(s.changed).size, s.said.at(-1), s.el.querySelector('[data-mgr="3"]')!.classList.contains('edited')]).toEqual([1, 'Klaus Kastelmann changed. Save the game file to keep the changes.', true]);
  });

  it('renames a human manager, whose row stays in the search that found it; a blank name is refused', async () => {
    const s = await screen();
    await s.search('kastel');
    await s.open(3);
    await s.give('second', ' ');
    expect([s.said.at(-1), s.field('second').value, s.changed.length]).toEqual(['bad: Klaus Kastelmann was not changed: a manager needs a first name and a surname', 'Kastelmann', 0]);
    await s.give('second', 'Example');
    expect(managerName(s.model, 3)).toEqual({ first: 'Klaus', second: 'Example' });
    expect([text(s.form.querySelector('h3')), s.rows()[0], s.said.at(-1)]).toEqual(['Klaus Example', 'Klaus ExampleManager', 'Klaus Kastelmann is now Klaus Example. Save the game file to keep the change.']);
    expect(s.renamed).toEqual([[3, 'Klaus Example']]);
    await s.search('');
    await s.search('kastel');
    expect(s.rows()).toEqual([]);
  });

  it('writes a player/manager\'s details, personality, contract and grievances, each alone', async () => {
    const s = await screen();
    await s.search('nedved');
    await s.open(1);
    expect(s.form.querySelector('[data-cf="first"]')).toBeNull();           // no human manager's name
    await s.tab('details');
    const was = s.read();
    await s.give('caps', '999');
    await s.give('nation2', '1');
    await s.give('value', '1,234,567');
    await s.tick('clubMain');
    expect(s.field('caps').value).toBe('255');
    await s.tab('personality');
    expect(s.field('Adaptability')).toBeNull();
    await s.give('Ambition', '3');
    await s.tab('contract');
    await s.give('wage', '12345');
    await s.give('end', '2005-06-30');
    await s.tick('relegation');
    await s.tab('unhappiness');
    await s.tick('g:131072');
    await s.tick('cg:2147483648');
    const contract = { ...(was['contract'] as object), wage: 12345, end: { year: 2005, month: 6, day: 30 }, relegation: true, grievances: 0x20000, clubGrievances: 0x80000000 };
    expect(s.read()).toEqual({ ...was, caps: 255, nation2: 1, value: 1234567, clubMain: false, personality: { ...(was['personality'] as object), Ambition: 3 }, contract });
  });

  it('keeps every one of the changes made before the screen is drawn again', async () => {
    const s = await screen();
    await s.search('nedved');
    await s.open(1);
    await s.tab('contract');
    const was = s.read()['contract'] as object;
    s.field('fee').value = '5000000';
    s.field('fee').dispatchEvent(new Event('change'));
    s.field('listed').click();
    await s.tick('relegation');
    expect(s.read()['contract']).toEqual({ ...was, fee: 5000000, listed: true, relegation: true });
    await s.tab('personality');
    for (const at of [1, 2]) {
      const box = s.form.querySelector<HTMLInputElement>(`[data-pick="favClubs:${at}"]`)!;
      box.value = 'Italy (Italy)';
      for (const e of ['input', 'change']) box.dispatchEvent(new Event(e));
    }
    await s.settle();
    expect((s.read()['prefs'] as { favClubs: number[] }).favClubs).toEqual([0, 1, 1]);
  });

  it('writes no date while its year is typed, and lets it be typed', async () => {
    const s = await screen();
    await s.search('nedved');
    await s.open(1);
    await s.tab('contract');
    const end = () => (s.read()['contract'] as { end: { year: number } }).end.year, box = s.field('end');
    box.focus();
    await s.give('end', '0002-06-30');
    expect([end(), box.value]).toEqual([2004, '0002-06-30']);
    await s.give('end', '2006-06-30');
    expect([end(), box.value]).toEqual([2006, '2006-06-30']);
  });

  it('takes a club from the names offered, and says so when it is none of them', async () => {
    const s = await screen();
    await s.search('nedved');
    await s.open(1);
    await s.tab('personality');
    const box = () => s.form.querySelector<HTMLInputElement>('[data-pick="favClubs:1"]')!;
    box().value = 'zzz'; box().dispatchEvent(new Event('input')); box().dispatchEvent(new Event('change')); await s.settle();
    expect([s.changed.length, s.said.at(-1), box().value]).toEqual([0, 'bad: Pavel Nedved was not changed: pick a name from the list', 'zzz']);
    box().value = 'Italy (Italy)'; box().dispatchEvent(new Event('input')); box().dispatchEvent(new Event('change')); await s.settle();
    expect((s.read()['prefs'] as { favClubs: number[] }).favClubs).toEqual([0, 1, -1]);
  });

  it('opens the next one on the tab chosen last, or the first where he has none such', async () => {
    const s = await screen();
    await s.search('ned');
    await s.open(1);
    await s.tab('contract');
    await s.search('klaus');
    await s.open(3);
    expect(text(s.form.querySelector('[aria-selected="true"]'))).toBe('Attributes');
    await s.search('ned');
    await s.open(1);
    expect(text(s.form.querySelector('[aria-selected="true"]'))).toBe('Contract');
    await s.tab('attributes');
  });

  it('says the job and the attributes in another language', async () => {
    const s = await screen();
    await s.job('5');
    await s.open(3);
    await setLanguage('de', { keep: false });
    await s.settle();
    expect([s.rows()[1], text(s.form.querySelector('[data-form-tab="details"]'))]).toEqual(['Klaus KastelmannTrainer', 'Angaben']);
    expect(text(s.form)).not.toContain('Determination');
  });

  it('is locked while it is early', async () => {
    const s = await screen({ locked: true });
    expect([text(s.el), s.el.querySelector('#managers-search')]).toEqual(['not yet', null]);
  });

  it('invites who is no member, and opens when he joins', async () => {
    const s = await screen({ member: false });
    s.el.querySelector<HTMLElement>('#managers-invite')!.click();
    expect(s.page.calls).toContain('invite');
    s.now.member = true;
    s.page.changed();
    await s.settle();
    expect(s.rows().length).toBe(2);
  });
});
