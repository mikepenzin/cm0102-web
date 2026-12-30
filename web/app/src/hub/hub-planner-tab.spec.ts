import { setLanguage } from '/i18n.js';
import { SaveGame } from '/savedit.js';
import { unavailableSave } from '/test/unavailable-fake.mjs';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { HubPlannerTab } from './hub-planner-tab';
import type { HubPart } from './types';

// member: the squad is this player's; early: the keys still locked for this player; hidden: not released.
async function tab(name: string, { member = false, early = [] as string[], hidden = [] as string[] } = {}) {
  TestBed.resetTestingModule();
  const game = await SaveGame.open(new Blob([await unavailableSave()]) as never), page = fakePage(), now = { member };
  const access = page.access.bind(page);
  page.access = (key) => (hidden.includes(key) ? { ...access(key), state: 'locked', hidden: true } : early.includes(key) ? { ...access(key), state: 'locked' } : access(key));
  const hub = { on: () => () => {}, file: () => ({ kind: 'save', name, model: game }), changes: () => 0, managers: async () => [], manager: () => null, setManager: () => {} } as unknown as HubPart;
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'planner', { value: { member: () => now.member, inviteKind: () => 'member', invite: () => {}, ability: () => true } });
  const { f, el } = await draw(HubPlannerTab, { page });
  const shown = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  await shown();
  return { el, shown, page, now, press: async (id: string) => { el.querySelector<HTMLElement>(id)!.click(); await shown(); } };
}

describe('the Planner tab', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('starts with the squad for a player who has it', async () => {
    const { el } = await tab('Mine.sav', { member: true });
    expect(el.querySelector('hub-planner')).not.toBeNull();
    expect(el.querySelector('#planner-view-squad')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('starts with the injuries and bans for a player who has not the squad, whose choice stays beside it with the invitation', async () => {
    const { el, press } = await tab('Free.sav');
    expect(el.querySelectorAll('cm-missing tbody tr').length).toBeGreaterThan(0);
    expect(el.querySelector('#planner-view-unavailable')!.getAttribute('aria-pressed')).toBe('true');
    await press('#planner-view-squad');
    expect(el.querySelector('#planner-invite')).not.toBeNull();
    expect((await tab('Free.sav')).el.querySelector('hub-planner')).not.toBeNull();      // chosen: it stays for this file
  });

  it('starts with the squad where neither view is open yet, and with the injuries where only they are', async () => {
    expect((await tab('A.sav', { early: ['squad-planner', 'injuries-bans'] })).el.querySelector('hub-planner')).not.toBeNull();
    expect((await tab('B.sav', { member: true, early: ['squad-planner'] })).el.querySelector('cm-hub-unavailable')).not.toBeNull();
  });

  it('with one view not released: the other alone, and nothing to choose', async () => {
    const noSquad = (await tab('C.sav', { member: true, hidden: ['squad-planner'] })).el, noBans = (await tab('D.sav', { hidden: ['injuries-bans'] })).el;
    expect([noSquad.querySelector('hub-planner'), noSquad.querySelector('[id^="planner-view-"]')]).toEqual([null, null]);
    expect(noSquad.querySelector('cm-hub-unavailable')).not.toBeNull();
    expect([noBans.querySelector('cm-hub-unavailable'), noBans.querySelector('[id^="planner-view-"]')]).toEqual([null, null]);
    expect(noBans.querySelector('hub-planner')).not.toBeNull();
  });

  it('goes to the squad when the player becomes a member, unless a view was chosen', async () => {
    const { el, now, page, shown } = await tab('Join.sav');
    now.member = true;
    page.changed();
    await shown();
    expect(el.querySelector('hub-planner')).not.toBeNull();
    const other = await tab('Stay.sav');
    await other.press('#planner-view-unavailable');
    other.now.member = true;
    other.page.changed();
    await other.shown();
    expect(other.el.querySelector('cm-hub-unavailable')).not.toBeNull();
  });

  it('comes back to the view of this file, and another file starts with the squad', async () => {
    await (await tab('One.sav', { member: true })).press('#planner-view-unavailable');
    expect((await tab('One.sav', { member: true })).el.querySelector('cm-hub-unavailable')).not.toBeNull();
    expect((await tab('Two.sav', { member: true })).el.querySelector('hub-planner')).not.toBeNull();
  });
});
