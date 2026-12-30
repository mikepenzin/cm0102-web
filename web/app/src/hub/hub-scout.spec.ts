import { setLanguage } from '/i18n.js';
import { SaveGame } from '/savedit.js';
import { scoutIndex, scoutUpdate } from '/scout.js';
import { fakeSaveGame } from '/test/fakes.mjs';
import { draw, fakePage } from '../testing';
import { HubScout } from './hub-scout';
import { NONE, kept } from './scout-search';
import type { HubPart, Told } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const locked = { state: 'locked' as const, badge: '', locked: '<div class="early-locked">not yet <button data-early-signin>Sign in</button></div>' };

// n players, potential 190 downwards; managers: the save's human managers. The third has no club.
async function screen({ n = 10, member = true, managers = ['Klaus', 'Mike'], features = {} as Record<string, typeof locked>, invite = 'member' } = {}) {
  const model = new SaveGame(await fakeSaveGame(Array.from({ length: n }, (_, i) => ({ first: `P${i}`, second: 'Scoutson', ca: 100 + (i % 80), pa: 190 - (i % 90), gk: i === 1 ? 20 : 1, born: [i === 0 ? 1983 : 1975, 1, 1], club: i === 2 ? -1 : 0, fill: 6 + (i % 10) })),
    { contracts: true } as never));
  const on: ((w: Told) => void)[] = [], tell = (w: Told) => on.forEach((f) => f(w));
  const listed = new Set<string>(), asked = new Set<string>(), now = { manager: 0, player: null as number | null, member };
  const flip = (set: Set<string>, row: number) => { const k = `${now.manager}:${row}`; if (!set.delete(k)) set.add(k); tell('managers'); };
  const index = scoutIndex(model), page = fakePage();
  const hub = { on: (f: (w: Told) => void) => { on.push(f); return () => {}; }, file: () => ({ kind: 'save', name: 'Turin.sav', model }),
    players: async () => index, more: () => model.loadMore().then(() => true), managers: async () => managers.map((name, id) => ({ id, name, club: 0 })),
    manager: () => (managers.length ? now.manager : null), setManager: (id: number) => { now.manager = id; tell('managers'); },
    listed: (row: number) => listed.has(`${now.manager}:${row}`), toggleListed: (row: number) => flip(listed, row),
    asked: (row: number) => asked.has(`${now.manager}:${row}`), toggleAsked: (row: number) => flip(asked, row), canAsk: (row: number) => row !== 3,
    player: () => now.player, showPlayer: (row: number, how?: { beside: boolean }) => { page.calls.push(`player ${row}${how?.beside ? ' beside' : ''}`); now.player = row; tell('player'); } } as unknown as HubPart;
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'membership', { value: { member: () => now.member, inviteKind: () => invite, invite: () => { page.calls.push('invite'); } } });
  Object.assign(page.features, features);
  const { f, el } = await draw(HubScout, { page });
  document.body.replaceChildren(el);
  const settle = async (ms = 0) => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r, i ? 0 : ms); }); await f.whenStable(); } };
  await settle();
  const $ = <T extends Element = HTMLElement>(at: string) => el.querySelector<T>(at)!, box = (k: string) => $<HTMLInputElement>(`[data-k="${k}"]`);
  const give = async (b: HTMLInputElement | HTMLSelectElement, value: string, ms = 300) => { b.value = value; for (const e of ['input', 'change']) b.dispatchEvent(new Event(e, { bubbles: true })); await settle(ms); };
  const press = async (at: string) => { $(at).click(); await settle(); };
  const names = () => [...el.querySelectorAll('.ed-row b')].map(text);
  return { f, el, page, now, model, index, $, box, give, press, names, settle, tell };
}

describe('The Scout', () => {
  beforeEach(() => kept.set(NONE));
  beforeEach(() => setLanguage('en', { keep: false }));

  it('lists the best first, with a player who has no club', async () => {
    const s = await screen();
    expect(s.names()).toEqual(Array.from({ length: 10 }, (_, i) => `P${i} Scoutson`));
    expect([text(s.$('[data-row="0"]')), text(s.$('[data-row="2"] span'))]).toEqual(['P0 Scoutson18 years · Juventus · F C100/190', '26 years · No club · F C']);
  });

  it('gives a free player three, the rest counted and not in the page, and the invitation', async () => {
    const s = await screen({ member: false });
    expect([s.names().length, s.el.querySelectorAll('.scout-ghost').length, text(s.$('.scout-held p')), text(s.$('#scout-invite'))])
      .toEqual([3, 5, 'The Scout is part of Membership: 7 more players match.', 'Become a member']);
    expect(s.el.textContent).not.toContain('P3 ');
    await s.press('#scout-invite');
    await s.press('.sl-star');
    await s.press('.sr-eye');
    expect([s.page.calls, s.$('.sl-star').getAttribute('aria-pressed')]).toEqual([['invite', 'invite', 'invite'], 'false']);
    s.now.member = true;                                  // he joins while the tab is open
    s.page.changed();
    await s.settle();
    expect([s.names().length, s.$('.scout-held')]).toEqual([10, null]);
  });

  it('has no button on the invitation while the account is not known', async () => {
    const s = await screen({ member: false, invite: 'none' });
    expect([text(s.$('.scout-held p')), s.$('#scout-invite')]).toEqual(['The Scout is part of Membership: 7 more players match.', null]);
  });

  it('shows a hundred at most, and how many more there are', async () => {
    const s = await screen({ n: 103 });
    expect([s.names().length, text(s.$('#scout-results > p'))]).toEqual([100, 'And 3 more: narrow the filters to see them.']);
  });

  it('searches a pause after the last change, once', async () => {
    const s = await screen();
    let searches = 0;
    const count = () => { searches++; };
    addEventListener('cm-scout', count);
    await s.give(s.box('ageMax'), '1', 0);
    await s.give(s.box('ageMax'), '18', 0);
    expect(s.names().length).toBe(10);
    await s.settle(300);
    removeEventListener('cm-scout', count);
    expect([s.names(), searches]).toEqual([['P0 Scoutson'], 1]);
    await s.give(s.box('ageMax'), '10');
    expect([text(s.$('#scout-results')), s.$('#scout-export')]).toEqual(['No player matches these filters.', null]);
  });

  it('filters by position and by attributes, which the rows then show', async () => {
    const s = await screen();
    await s.give(s.box('position'), '0');
    expect(s.names()).toEqual(['P1 Scoutson']);
    await s.give(s.box('position'), '');
    await s.give(s.$<HTMLSelectElement>('[data-attr="0"]'), 'Finishing');
    const shown = text(s.$('[data-row="9"] span'));
    expect(shown).toMatch(/ · F C · Finishing \d+$/);
    const best = Number(shown.split(' ').pop());
    await s.give(s.$<HTMLInputElement>('[data-min="0"]'), String(best));
    expect(s.names()).toContain('P9 Scoutson');
    expect(s.names().length).toBeLessThan(10);
  });

  it('puts a preset in place of the filters at once, also over a box typed in since', async () => {
    const s = await screen();
    await s.give(s.box('caMin'), '105');
    await s.press('[data-preset]');
    expect([s.box('ageMax').value, s.box('paMin').value, s.box('caMin').value, s.names()]).toEqual(['19', '180', '', ['P0 Scoutson']]);
    await s.give(s.box('ageMax'), '25', 0);
    await s.press('[data-preset]');
    expect(s.box('ageMax').value).toBe('19');
  });

  it('keeps the filters for the next save', async () => {
    kept.set({ ...NONE, position: '0', attrs: [{ name: 'Finishing', min: '3' }, ...NONE.attrs.slice(1)] });
    const s = await screen();
    expect([s.box('position').value, s.$<HTMLSelectElement>('[data-attr="0"]').value, s.$<HTMLInputElement>('[data-min="0"]').value, s.names()]).toEqual(['0', 'Finishing', '3', ['P1 Scoutson']]);
  });

  it('orders by value for money, with the prices, and keeps to a value in any way of writing it', async () => {
    const s = await screen();
    expect(s.$('#scout-worth-note')).toBeNull();
    await s.give(s.box('order'), 'worth');
    expect(text(s.$('#scout-worth-note'))).toContain("a year's wages");
    expect(text(s.$('.ed-row span'))).toMatch(/ · value £4m, £\d+k a week · £[\d.]+k? below the usual$/);
    const max = s.box('valueMax');
    max.value = '4.000.00';                               // on the way to 4.000.002
    max.dispatchEvent(new Event('input', { bubbles: true }));
    await s.settle();
    expect(max.value).toBe('4.000.00');                   // not written over while he types
    await s.give(max, '4.000.002');
    expect([max.value, s.names().length]).toEqual(['4,000,002', 3]);
    await s.give(s.box('order'), '');
    expect([s.names().length, s.box('valueMax'), text(s.$('.ed-row span')).includes('£')]).toEqual([10, null, false]);
  });

  it("puts a star and an eye on for the manager chosen, whose lists are his own", async () => {
    const s = await screen();
    await s.press('[data-sl="1"]');
    await s.press('[data-sr="1"]');
    const at = (k: string) => { const b = s.$(`[data-${k}="1"]`); return [b.getAttribute('aria-pressed'), b.title, b.getAttribute('aria-label')]; };
    expect([at('sl'), at('sr'), text(s.$('[data-sl="1"]'))]).toEqual([['true', ...Array(2).fill('On the shortlist: take him off')], ['true', ...Array(2).fill('Scouting him: take the request back')], '★']);
    expect([s.$('[data-sr="3"]'), s.el.querySelectorAll('.sr-gap').length]).toEqual([null, 1]);
    await s.give(s.$<HTMLSelectElement>('[data-sl-manager]'), '1', 0);
    expect([at('sl')[0], at('sr')[0]]).toEqual(['false', 'false']);
    s.now.manager = 0;                                    // chosen in the player's form
    s.tell('managers');
    await s.settle();
    expect([s.$<HTMLSelectElement>('[data-sl-manager]').value, at('sl')[0]]).toEqual(['0', 'true']);
  });

  it('has neither for a save without human managers, and no list of one', async () => {
    const none = await screen({ managers: [], features: { shortlist: locked } });
    expect([none.$('.sl-star'), none.$('.sr-eye'), none.$('.sr-gap'), none.$('[data-sl-manager]'), none.$('.early-locked')]).toEqual([null, null, null, null, null]);
  });

  it('shows no choice of one manager', async () => {
    const one = await screen({ managers: ['Klaus'] });
    expect([one.el.querySelectorAll('.sl-star').length, one.$('[data-sl-manager]')]).toEqual([10, null]);
  });

  it('while a feature is locked: its line in its place, once over the rows', async () => {
    const s = await screen({ features: { shortlist: locked, 'scout-request': locked, nationality: locked, 'value-for-money': locked, 'scout-export': locked } });
    expect([s.$('.sl-star'), s.$('.sr-eye'), s.$('[data-sl-manager]'), s.box('nation'), s.box('order'), s.$('#scout-export')]).toEqual([null, null, null, null, null, null]);
    expect([s.$('#scout-worth-locked .early-locked') !== null, s.$('#scout-export-locked .early-locked') !== null, s.el.querySelectorAll('#scout-results > cm-locked').length]).toEqual([true, true, 1]);
    await s.press('#scout-worth-locked [data-early-signin]');
    expect(s.page.calls).toEqual(['signIn']);
  });

  it('while a feature is not released: no star, no eye and no line of it', async () => {
    const gone = { state: 'locked' as const, badge: '', locked: '', hidden: true };
    const { el } = await screen({ features: { shortlist: gone, 'scout-request': gone } });
    expect([el.querySelector('.sl-star'), el.querySelector('.sr-eye'), el.querySelector('cm-locked[feature]'), el.querySelector('.early-locked'), el.querySelector('[data-sl-manager]')]).toEqual([null, null, null, null, null]);
  });

  it("opens a player's form beside the list, marks his row, and follows a change of his", async () => {
    const s = await screen();
    await s.press('[data-row="4"]');
    expect([s.page.calls, s.$('[data-row="4"]').classList.contains('on')]).toEqual([['player 4 beside'], true]);
    s.model.write(4, { ...s.model.read(4), pa: 199 });
    scoutUpdate(s.index, s.model, 4);
    s.tell('players');
    await s.settle();
    expect(s.names()[0]).toBe('P4 Scoutson');
  });

  it('speaks the language chosen, the filters kept', async () => {
    const s = await screen();
    await s.give(s.box('ageMax'), '20');
    await setLanguage('de', { keep: false });
    await s.settle();
    expect([text(s.$('.scout-filters > span')), s.box('ageMax').value, text(s.$('.ed-row span'))]).toEqual(['Trainer', '20', '18 Jahre · Juventus · F C']);
  });
});
