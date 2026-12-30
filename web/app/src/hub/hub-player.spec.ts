import { createHub } from '/hub.js';
import { setLanguage } from '/i18n.js';
import { DATA_SET_FILES, type DataSet } from '/dataset.js';
import type { SaveGame } from '/savedit.js';
import { fakeDataSet, fakeSaveGame } from '/test/fakes.mjs';
import { memFS } from '/test/memfs.mjs';
import { draw, fakePage } from '../testing';
import { HubPlayer } from './hub-player';
import type { PlayerForm } from './player-types';
import type { HubPart } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const managers = [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Anna', second: 'Testa', club: 0 }];

// The form with Squad Hub's own state (web/hub.js) on a stand-in save or data set. The save: Buffon and Del Piero of Juventus; two managers.
async function screen({ set = false, format = 1, locked = [] as string[] } = {}) {
  const FS = Object.assign(memFS(), { mkdir() {} }), player = (first: string, second: string, ca: number) => ({ first, second, ca, pa: 190, gk: 1, born: [1978, 1, 28], club: 0, fill: 10 });
  const files = fakeDataSet({ format }) as unknown as Record<string, Uint8Array>;
  if (set) for (const f of DATA_SET_FILES) FS.writeFile(`/user/Databases/Mine/${f}`, files[f]);
  else FS.writeFile('/user/Turin.sav', await fakeSaveGame([player('Gianluigi', 'Buffon', 150), player('Alessandro', 'Del Piero', 160)], { prefs: true, contracts: true, managers } as never));
  const own = createHub({ FS, dir: '/user', sync() {}, log() {}, storage: null } as never), hub = own as unknown as HubPart;
  await (set ? own.openSet('Mine') : own.openSave('Turin.sav'));
  const page = fakePage(), now = { member: true }, added: number[] = [];
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'membership', { value: { member: () => now.member, inviteKind: () => 'member', invite: () => { page.calls.push('invite'); } } });
  for (const key of locked) page.features[key] = { state: 'locked', badge: '', locked: `<div class="early-locked">${key}</div>` };
  const { f, el } = await draw(HubPlayer, { page });
  document.body.replaceChildren(el);
  const settle = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  const open = async (row: number | null, how: Partial<PlayerForm> = {}) => {
    own.showForm({ row, back: { text: () => '← Players', go: () => own.showForm(null) }, toTab: false, creating: false, added: (r: number) => { added.push(r); }, again: null, ...how });
    await settle();
    el.querySelector<HTMLElement>('[data-form-tab="details"]')?.click();           // the tab chosen last is kept from one to the next
    await settle();
  };
  const field = (key: string) => el.querySelector<HTMLInputElement>(`[data-cf="${key}"]`)!;
  const give = async (key: string, value: string) => { const box = field(key); box.value = value; for (const e of ['input', 'change']) box.dispatchEvent(new Event(e, { bubbles: true })); await settle(); };
  const press = async (sel: string) => { el.querySelector<HTMLElement>(sel)!.click(); await settle(); };
  const tabs = () => [...el.querySelectorAll<HTMLElement>('[data-form-tab]')].map((b) => b.dataset['formTab']);
  const model = () => own.model as unknown as SaveGame & DataSet;
  return { own, page, now, added, el, settle, open, field, give, press, tabs, tab: (k: string) => press(`[data-form-tab="${k}"]`), read: (row = 0) => model().read(row) as never as Record<string, never>, model, said: () => own.said()?.text ?? '' };
}

describe("A player's form", () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('has the save editor\'s tabs for a member, and one form without them for who is none', async () => {
    const s = await screen();
    await s.open(0);
    expect([text(s.el.querySelector('#editor-player')), text(s.el.querySelector('#editor-player-from'))]).toEqual(['Gianluigi Buffon', 'Juventus · Italy']);
    expect(s.tabs()).toEqual(['details', 'attributes', 'personality', 'contract', 'unhappiness', ...(s.read()['more'] as { loan: unknown }).loan ? ['loan'] : []]);
    expect([Boolean(s.field('caps')), Boolean(s.field('Pace'))]).toEqual([true, false]);
    s.now.member = false;
    s.page.changed();
    await s.settle();
    expect([s.tabs(), Boolean(s.field('caps')), Boolean(s.field('Pace')), Boolean(s.field('ca'))]).toEqual([[], false, true, true]);
    s.now.member = true;
    s.page.features['player-details'] = { state: 'locked', badge: '', locked: '' };
    s.page.changed();
    await s.settle();
    expect([s.tabs(), Boolean(s.field('caps')), Boolean(s.field('Pace'))]).toEqual([[], false, true]);
  });

  it('keeps the numbers of the attributes when the ability changes, says what the game cannot show, and counts one player', async () => {
    const s = await screen();
    await s.open(0);
    await s.tab('attributes');
    expect([...s.el.querySelectorAll('h4')].map(text)).toContain('Hidden the game does not show these');
    const pace = s.field('Pace').value;
    await s.tab('details');
    await s.give('ca', '999');
    expect([s.field('ca').value, s.said()]).toEqual(['200', 'Applied. Save the game file to keep the changes.']);
    await s.tab('attributes');
    expect([s.field('Pace').value, s.own.changes()]).toEqual([pace, 1]);
    await s.give('Heading', '1');
    expect(s.said()).toMatch(/^Applied\. Heading shows \d+: with this ability/);
    expect(s.field('Heading').value).toBe(String((s.read()['attrs'] as Record<string, number>)['Heading']));
    expect(s.field('Heading').classList.contains('changed')).toBe(true);
  });

  it('takes back every change since it was opened', async () => {
    const s = await screen();
    await s.open(0);
    const was = s.read();
    expect(s.el.querySelector('#editor-reset')).toBeNull();
    await s.give('pa', '5');
    await s.give('caps', '77');
    await s.tab('contract');
    await s.give('wage', '4321');
    await s.press('#editor-reset');
    expect([s.read(), s.own.changes(), s.said()]).toEqual([was, 0, 'Gianluigi Buffon is as he was.']);
    expect([s.el.querySelector('#editor-reset'), s.field('wage').classList.contains('changed')]).toEqual([null, false]);
  });

  it('gives a number typed for one player to him alone, also when the next is chosen with the focus still in the box', async () => {
    const s = await screen();
    await s.open(0);
    const pa = s.read(1)['pa'];
    s.field('pa').focus();
    s.field('pa').value = '77';
    s.field('pa').dispatchEvent(new Event('input', { bubbles: true }));
    await s.open(1);
    expect([s.field('pa').value, s.read(1)['pa']]).toEqual([String(pa), pa]);
  });

  it('puts him on the chosen manager\'s Short List, and is an invitation for who is no member', async () => {
    const s = await screen();
    await s.open(0);
    expect([text(s.el.querySelector('#editor-shortlist')), [...s.el.querySelectorAll('#editor-for-manager option')].map(text)]).toEqual(['+ Shortlist', ['Klaus Kastelmann', 'Anna Testa']]);
    await s.press('#editor-shortlist');
    expect([text(s.el.querySelector('#editor-shortlist')), s.own.listed(0)]).toEqual(['On shortlist ✓', true]);
    const pick = s.el.querySelector<HTMLSelectElement>('#editor-for-manager')!;
    pick.value = pick.options[1]!.value;
    pick.dispatchEvent(new Event('change', { bubbles: true }));
    await s.settle();
    // Anna's own club's player: no scouts are sent to him.
    expect([text(s.el.querySelector('#editor-shortlist')), s.el.querySelector<HTMLElement>('#editor-shortlist')!.title, s.el.querySelector('#editor-scoutreq')]).toEqual(['+ Shortlist', 'The shortlist of Anna Testa', null]);
    s.now.member = false;
    await s.press('#editor-shortlist');
    expect([s.own.listed(0), s.page.calls]).toEqual([false, ['invite']]);
  });

  it('writes a data set\'s player: an unknown club is refused, a name can go once another is there', async () => {
    const s = await screen({ set: true });
    await s.open(0);
    expect([s.tabs(), s.el.querySelector('#editor-shortlist'), Boolean(s.field('first')), Boolean(s.field('Pace'))]).toEqual([[], null, true, true]);
    await s.give('club', 'Nowhere');
    expect([s.said(), s.own.changes()]).toEqual(['There is no club called "Nowhere". Pick one from the list, or leave it empty for no club.', 0]);
    await s.give('club', '');
    expect(s.read()['club']).toBe(-1);
    const { second } = s.read();
    await s.give('second', '');
    expect([s.said(), s.read()['second'], s.field('second').value]).toEqual(['A player needs a first name and a surname, or a common name', second, '']);
    await s.give('common', 'Gigi');
    expect([s.read()['second'], s.read()['common']]).toEqual(['', 'Gigi']);
  });

  it('adds a new player with the nation of his club, and Clear begins again', async () => {
    const s = await screen({ set: true });
    await s.open(null);
    expect(text(s.el.querySelector('.ed-title h3'))).toBe('A new player');
    await s.give('first', 'Marco');
    await s.press('#editor-reset');
    expect([s.field('first').value, s.own.changes()]).toEqual(['', 0]);
    await s.give('first', 'Marco');
    await s.give('second', 'Testa');
    await s.give('club', 'Nowhere');
    await s.press('#editor-apply');
    expect([s.added, s.said()]).toEqual([[], 'There is no club called "Nowhere". Pick one from the list, or leave it empty for no club.']);
    const club = s.own.clubs!.find((c: { nation: number }) => c.nation >= 0)! as { id: number; name: string; nation: number };
    await s.give('club', club.name);
    expect(s.field('nation').value).toBe(String(club.nation));
    await s.give('Pace', '19');
    await s.press('#editor-apply');
    expect(s.added.length).toBe(1);
    expect(s.read(s.added[0])).toMatchObject({ first: 'Marco', second: 'Testa', club: club.id, nation: club.nation, ca: 100, pa: 140, attrs: { Pace: 19, Finishing: 0 } });
    expect([s.own.changes(), s.said()]).toEqual([1, 'Added to AC Milan: 1 player in its squad now. Save the data set to keep the changes.']);
  });

  it('says why nobody can be added: the layout, or that it is early', async () => {
    const s = await screen({ set: true, format: 2, locked: ['own-club'] });
    await s.open(null);
    expect([text(s.el.querySelector('.early-locked')), s.field('first'), s.el.querySelector('#editor-apply')]).toEqual(['own-club', null, null]);
    await s.open(0);
    expect(Boolean(s.field('first'))).toBe(true);
    Object.assign(s.model(), { layout: { key: "This data set's layout is not supported yet, so clubs and players cannot be made in it.", vars: {} } });
    await s.open(null);
    expect([text(s.el.querySelector('#editor-layout')), s.field('first')]).toEqual(["This data set's layout is not supported yet, so clubs and players cannot be made in it.", null]);
  });

  it('keeps what is typed when the language changes', async () => {
    const s = await screen({ set: true });
    await s.open(null);
    s.field('first').focus();
    s.field('first').value = 'Mar';
    s.field('first').dispatchEvent(new Event('input', { bubbles: true }));
    await s.give('second', 'Testa');
    await setLanguage('de', { keep: false });
    await s.settle();
    expect([s.field('first').value, s.field('second').value, text(s.el.querySelector('.ed-title h3'))]).toEqual(['Mar', 'Testa', 'Ein neuer Spieler']);
  });
});
