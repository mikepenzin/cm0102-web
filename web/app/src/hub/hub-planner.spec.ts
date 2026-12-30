import { setLanguage } from '/i18n.js';
import { SaveGame } from '/savedit.js';
import { squadSave } from '/test/planner-fake.mjs';
import { painted } from '../painted';
import { draw, fakePage, type FakePage } from '../testing';
import { HubPlanner } from './hub-planner';
import type { HubManager, HubPart, Told } from './types';

const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The tab over a made-up save. prepare: the page before it is drawn; managers: the answer of the hub.
async function screen({ prepare = (_: FakePage) => {}, managers = async (): Promise<HubManager[]> => [{ id: 21, name: 'Klaus Kastelmann', club: 0 }], member = true } = {}) {
  const model = new SaveGame(await squadSave() as never), opened: number[] = [], on: ((w: Told) => void)[] = [], asked: string[] = [];
  const hub = { on: (f: (w: Told) => void) => { on.push(f); return () => {}; }, file: () => ({ kind: 'save', name: 'Turin.sav', model }), changes: () => 0, manager: () => 21,
    managers: () => { asked.push('managers'); return managers(); }, showPlayer: (row: number) => { opened.push(row); } } as unknown as HubPart;
  const page = fakePage(), now = { member };
  Object.defineProperty(page, 'hub', { value: hub });
  Object.defineProperty(page, 'planner', { value: { member: () => now.member, inviteKind: () => 'member', invite: () => { page.calls.push('invite'); }, ability: () => true } });
  prepare(page);
  Element.prototype.scrollIntoView ??= () => {};            // jsdom has none
  const { f, el } = await draw(HubPlanner, { page });
  const shown = async () => { for (let i = 0; i < 6; i++) { await painted(); await f.whenStable(); } };
  const first = { title: text(el.querySelector('h3')), status: text(el.querySelector('[role="status"]')), reserves: Boolean(el.querySelector('#planner-reserves')), asked: [...asked] };
  await shown();
  return { el, first, page, model, opened, asked, shown, now, tell: (w: Told) => on.forEach((fn) => fn(w)) };
}

describe('the Squad planner', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('shows the squad and says which player was pressed', async () => {
    const { el, opened } = await screen();
    expect(text(el.querySelector('h3'))).toBe('Juventus');
    expect(el.querySelectorAll('.group').length).toBe(10);
    [...el.querySelectorAll<HTMLElement>('.player')].find((b) => text(b).startsWith('Max Centre'))!.click();
    expect(opened).toEqual([5]);
  });

  it('shows its frame and a reading line before it reads the save', async () => {
    const { el, first } = await screen();
    expect(first).toEqual({ title: 'Planner', status: 'Reading the squad…', reserves: true, asked: [] });
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('reads nothing of the save for a player who does not have it, and all once they do', async () => {
    const { el, page, asked, shown, now } = await screen({ member: false });
    expect(asked).toEqual([]);
    expect(el.querySelector('hub-planner-squad')).toBeNull();
    el.querySelector<HTMLElement>('#planner-invite')!.click();
    expect(page.calls).toEqual(['invite']);
    now.member = true;
    page.changed();
    await shown();
    expect(asked).toEqual(['managers']);
    expect(el.querySelector('hub-planner-squad')).not.toBeNull();
  });

  it('draws again after a change that is not saved yet', async () => {
    const { el, model, shown, tell } = await screen();
    new DataView(model.player.b.buffer, model.player.b.byteOffset).setInt16(5 * 70 + 5, 99, true);
    tell('changes');
    await shown();
    expect([...el.querySelectorAll('[data-group="cb"] .player i')].map((x) => text(x))).toEqual(['152', '131', '99']);
  });

  it('does not say that nobody plays first where a player is as good as in his best place', async () => {
    const { el, model, shown, tell } = await screen(), lm = () => text(el.querySelector('[data-group="lm"]'));
    expect(lm()).toContain('Nobody plays here first');
    model.player.b[12 * 70 + 0x0f + 9] = 20;                 // Vic Maker: on the left as well as in the centre
    tell('changes');
    await shown();
    expect(lm()).toMatch(/^Left midfielders0 ?Cover: ?Vic Maker$/);
    expect(text(el.querySelector('[data-gap="lm"]'))).toBe('Left midfielders: only Vic Maker');
  });

  it('says when the save cannot be read, in the page and in its log', async () => {
    const { el, page } = await screen({ managers: async () => { throw new Error('cut off'); } });
    expect(text(el.querySelector('[role="alert"]'))).toBe('The squad of this save could not be read.');
    expect(page.logged).toEqual(['page: Turin.sav: the squad was not read (cut off)']);
  });

  it('says that a manager has no club', async () => {
    const { el } = await screen({ managers: async () => [{ id: 21, name: 'Klaus Kastelmann', club: null }] });
    expect(text(el)).toContain('This manager has no club now, so there is no squad to show.');
    expect(el.querySelector('#planner-reserves')).toBeNull();
  });
});
