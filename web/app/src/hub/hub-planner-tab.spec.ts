import { setLanguage } from '/i18n.js';
import { SaveGame } from '/savedit.js';
import { unavailableSave } from '/test/unavailable-fake.mjs';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { HubPlannerTab } from './hub-planner-tab';
import type { HubPart } from './types';

async function tab(name: string) {
  TestBed.resetTestingModule();
  const game = await SaveGame.open(new Blob([await unavailableSave()]) as never), page = fakePage();
  const hub = { on: () => () => {}, file: () => ({ kind: 'save', name, model: game }), changes: () => 0, managers: async () => [], manager: () => null, setManager: () => {} } as unknown as HubPart;
  Object.defineProperty(page, 'hub', { value: hub });
  // A player who is no member: the squad is not theirs.
  Object.defineProperty(page, 'planner', { value: { member: () => false, inviteKind: () => 'member', invite: () => {}, ability: () => true } });
  const { f, el } = await draw(HubPlannerTab, { page });
  const shown = async () => { for (let i = 0; i < 6; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  await shown();
  return { el, shown, press: async (id: string) => { el.querySelector<HTMLElement>(id)!.click(); await shown(); } };
}

describe('the Planner tab', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('starts with the squad; the injuries and bans are there for a player who is no member', async () => {
    const { el, press } = await tab('One.sav');
    expect(el.querySelector('#planner-invite')).not.toBeNull();
    await press('#planner-view-unavailable');
    expect(el.querySelector('#planner-invite')).toBeNull();
    expect(el.querySelectorAll('cm-missing tbody tr').length).toBeGreaterThan(0);
    expect(el.querySelector('#planner-view-unavailable')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('comes back to the view of this file, and another file starts with the squad', async () => {
    await (await tab('One.sav')).press('#planner-view-unavailable');
    expect((await tab('One.sav')).el.querySelector('cm-hub-unavailable')).not.toBeNull();
    expect((await tab('Two.sav')).el.querySelector('hub-planner')).not.toBeNull();
  });
});
