import { setLanguage } from '/i18n.js';
import { SaveGame, clubFinances, clubInfo } from '/savedit.js';
import { fakeSaveGame } from '/test/fakes.mjs';
import { draw, fakePage } from '../testing';
import { HubClubs } from './hub-clubs';
import type { HubPart, Told } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The tab in the page's own frame: the list on the left, the panel on the right. club 0 is Juventus, 1 Italy.
async function screen({ member = true, locked = false, finance = true } = {}) {
  const model = new SaveGame(await fakeSaveGame([{ first: 'Gianluigi', second: 'Buffon', ca: 150, pa: 190, gk: 20, born: [1978, 28, 1], club: 0, fill: 10 }],
    { prefs: true, ...(finance ? { finance: { balance: -1234567, wageBill: 889495, topWage: 65497, thisYear: { 0x08: 19491130 } } } : {}) } as never));
  const on: ((w: Told) => void)[] = [], changed: string[] = [], said: string[] = [];
  const hub = { on: (f: (w: Told) => void) => { on.push(f); return () => {}; }, file: () => ({ kind: 'save', name: 'Turin.sav', model }), changes: () => changed.length,
    change: (key: string) => { changed.push(key); on.forEach((f) => f('changes')); }, say: (s: () => string, bad = false) => { said.push(`${bad ? 'bad: ' : ''}${s()}`); },
    personLabel: (id: number) => (id === 0 ? 'Gianluigi Buffon (Juventus)' : ''), clubLabel: (id: number) => ['Juventus (Italy)', 'Italy (Italy)'][id] ?? '',
    offers: (_: string, typed: string) => new Map(typed ? [['Italy (Italy)', 1]] : []) } as unknown as HubPart;
  const page = fakePage(), now = { member };
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'membership', { value: { member: () => now.member, inviteKind: () => 'member', invite: () => { page.calls.push('invite'); } } });
  if (locked) page.features['club-finances'] = { state: 'locked', badge: '', locked: '<div class="early-locked">not yet</div>' };
  const { f, el } = await draw(HubClubs, { page });
  const body = document.createElement('div');
  body.className = 'ed-body wide';
  body.innerHTML = '<div class="ed-list"></div><div class="ed-form"></div>';
  document.body.replaceChildren(body);
  body.querySelector('.ed-list')!.append(el);
  const settle = async () => { for (let i = 0; i < 4; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  const fire = async (box: HTMLInputElement | HTMLSelectElement, value: string, ...events: string[]) => { box.value = value; for (const e of events) box.dispatchEvent(new Event(e, { bubbles: true })); await settle(); };
  await settle();
  const form = body.querySelector<HTMLElement>('.ed-form')!, field = (at: string) => form.querySelector<HTMLInputElement>(at)!;
  const search = (typed: string) => fire(el.querySelector<HTMLInputElement>('#clubs-search')!, typed, 'input');
  const open = async (name = 'juv') => { await search(name); el.querySelector<HTMLElement>('[data-club]')!.click(); await settle(); };
  return { f, el, page, now, model, body, form, field, fire, search, open, settle, changed, said };
}

describe('Clubs', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('finds clubs by every word typed, and says when there is none', async () => {
    const s = await screen();
    expect(s.el.querySelector('#clubs-results')!.children.length).toBe(0);
    await s.search('JUV');
    expect([...s.el.querySelectorAll('[data-club]')].map(text)).toEqual(['Juventus']);
    await s.search('juv zzz');
    expect(text(s.el.querySelector('#clubs-results'))).toBe('No club of that name.');
  });

  it('shows the club beside the list, and on a phone leads back', async () => {
    const s = await screen();
    await s.open();
    expect(text(s.form.querySelector('h3'))).toBe('Juventus');
    expect([s.body.classList.contains('detail'), s.el.querySelector('.ed-row')!.classList.contains('on')]).toEqual([true, true]);
    expect([s.field('[data-cf="balance"]').value, text(s.form.querySelector('[data-fin="balance"]')), s.form.querySelector('[data-fin="balance"]')!.className]).toEqual(['-1,234,567', '-1,234,567', 'neg']);
    s.form.querySelector<HTMLElement>('.ed-back')!.click();
    await s.settle();
    expect([s.form.childNodes.length, s.body.classList.contains('detail')]).toEqual([0, false]);
  });

  it('takes the panel away with the tab', async () => {
    const s = await screen();
    await s.open();
    s.f.destroy();
    expect([s.form.childNodes.length, s.body.classList.contains('detail')]).toEqual([0, false]);
  });

  it('writes a change into the save at once, and shows what the game keeps of it', async () => {
    const s = await screen(), plc = (clubInfo(s.model, 0) as { plc: boolean }).plc;
    await s.open();
    expect(s.field('[data-cf="plc"]').checked).toBe(plc);
    await s.fire(s.field('[data-cf="training"]'), '25', 'change');
    await s.fire(s.field('[data-cf="balance"]'), '90 000 000', 'change');
    s.field('[data-cf="plc"]').click();
    await s.fire(s.form.querySelector<HTMLSelectElement>('[data-cf="matchDay"]')!, '3', 'change');
    const c = clubInfo(s.model, 0) as { training: number; plc: boolean; matchDay: number };
    expect([c.training, c.plc, c.matchDay, clubFinances(s.model, 0)!.balance]).toEqual([20, !plc, 3, 90000000]);
    expect([s.field('[data-cf="training"]').value, s.field('[data-cf="balance"]').value]).toEqual(['20', '90,000,000']);
    expect([new Set(s.changed), s.said.at(-1)]).toEqual([new Set(['club:0']), 'Juventus changed. Save the game file to keep the changes.']);
  });

  it('has the old number in the box again when it was cut to what it was', async () => {
    const s = await screen();
    await s.open();
    await s.fire(s.field('[data-cf="training"]'), '20', 'change');
    await s.fire(s.field('[data-cf="training"]'), '99', 'change');
    expect(s.field('[data-cf="training"]').value).toBe('20');
  });

  it('writes nothing into a box the player is typing in, and chooses the whole text of the one with the focus (C341)', async () => {
    const s = await screen();
    await s.open();
    const balance = s.field('[data-cf="balance"]'), wage = s.field('[data-cf="wageLimit"]'), chosen = (b: HTMLInputElement) => b.value.slice(b.selectionStart!, b.selectionEnd!);
    await s.fire(wage, '10000000', 'input', 'change');
    wage.focus();                                          // the next box, before the change of the one before is drawn
    await s.fire(balance, '5000000', 'input', 'change');
    expect([wage.value, chosen(wage)]).toEqual(['10000000', '10000000']);
    wage.value = '8';                                      // typed already
    wage.dispatchEvent(new Event('input'));
    await s.fire(balance, '6000000', 'change');
    expect(wage.value).toBe('8');
    await s.fire(wage, '80000', 'change');
    expect([wage.value, chosen(wage), (clubFinances(s.model, 0) as { wageLimit: number }).wageLimit]).toEqual(['80000', '80000', 80000]);
    wage.blur();
    expect(wage.value).toBe('80,000');
  });

  it('a box left with a new amount never shows the old one, not even until the next drawing', async () => {
    const s = await screen();
    await s.open();
    const balance = s.field('[data-cf="balance"]'), wage = s.field('[data-cf="wageLimit"]'), seen: string[] = [];
    wage.focus();
    wage.value = '80000';
    wage.dispatchEvent(new Event('input'));
    await s.fire(balance, '6000000', 'change');            // the form is drawn while the wage is typed
    wage.dispatchEvent(new Event('change'));
    wage.blur();                                           // as Tab does: the change, then the box is left, both before the next drawing
    seen.push(wage.value);
    await s.settle();
    expect([...seen, wage.value]).toEqual(['80,000', '80,000']);
    // Left without a change: what the save holds, which is what was drawn meanwhile.
    wage.focus();
    wage.value = '9';
    wage.dispatchEvent(new Event('input'));
    await s.fire(balance, '7000000', 'change');
    wage.dispatchEvent(new Event('blur'));
    await s.settle();
    expect(wage.value).toBe(wage === document.activeElement ? '80000' : '80,000');
  });

  it('takes a rival by name; a name that is none writes nothing and says so', async () => {
    const s = await screen();
    await s.open();
    const rival = () => s.field('[data-pick="rivals:0"]');
    await s.fire(rival(), 'zzz', 'input', 'change');
    expect([s.changed.length, s.said.at(-1), rival().value]).toEqual([0, 'bad: Juventus was not changed: pick a name from the list', 'zzz']);
    await s.fire(rival(), 'Italy (Italy)', 'input', 'change');
    expect((clubInfo(s.model, 0) as { rivals: number[] }).rivals[0]).toBe(1);
    await s.fire(rival(), '', 'input', 'change');
    expect((clubInfo(s.model, 0) as { rivals: number[] }).rivals[0]).toBe(-1);
  });

  it('keeps no text that was not taken once something else changed', async () => {
    const s = await screen();
    await s.open();
    await s.fire(s.field('[data-pick="rivals:1"]'), 'zzz', 'input', 'change');
    await s.fire(s.field('[data-cf="reputation"]'), '4321', 'change');
    expect(s.field('[data-pick="rivals:1"]').value).toBe('');
  });

  it('gives plain digits to type over, and the language\'s own way of writing them after', async () => {
    await setLanguage('sv', { keep: false });
    const s = await screen();
    await s.open();
    const box = s.field('[data-cf="balance"]'), written = box.value;
    box.dispatchEvent(new Event('focus'));
    expect(box.value).toBe('-1234567');
    box.dispatchEvent(new Event('blur'));
    expect([box.value, written.startsWith('\u2212')]).toEqual([written, true]);
  });

  it('keeps the search and the club when the language or the account changes', async () => {
    const s = await screen();
    await s.open();
    s.page.changed();
    await setLanguage('de', { keep: false });
    await s.settle();
    expect([s.el.querySelector<HTMLInputElement>('#clubs-search')!.value, text(s.form.querySelector('h3')), text(s.form.querySelector('.ed-back'))]).toEqual(['juv', 'Juventus', '← Vereine']);
  });

  it('is locked while it is early', async () => {
    expect(text((await screen({ locked: true })).el)).toBe('not yet');
  });

  it('is an invitation without Membership, and opens when the player joins', async () => {
    const s = await screen({ member: false });
    expect(s.el.querySelector('#clubs-search')).toBeNull();
    s.el.querySelector<HTMLElement>('#clubs-invite')!.click();
    expect(s.page.calls).toEqual(['invite']);
    s.now.member = true;
    s.page.changed();
    await s.settle();
    expect(s.el.querySelector('#clubs-search')).not.toBeNull();
  });

  it('says when the save holds no finances', async () => {
    expect(text((await screen({ finance: false })).el)).toBe('This save holds no club finances.');
  });
});
