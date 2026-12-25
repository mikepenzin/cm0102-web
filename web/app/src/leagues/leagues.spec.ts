import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { Leagues } from './leagues';
import type { Me } from '../page';
import type { Added, Country, LeaguesPart, Look, Step } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const COUNTRIES: Country[] = [{ name: 'Belgium', state: 'later', from: { month: 0, year: 2016 } }, { name: 'England', state: 'in', from: null }, { name: 'France', state: 'open', from: null },
  { name: 'Italy', state: 'open', from: null }, { name: 'Sweden', state: 'no', from: null }, { name: 'Wales', state: 'later', from: { month: 0, year: 2016 } }];
const LOOK: Look = { day: { day: 295, year: 2015 }, no: null, countries: COUNTRIES, room: 14 };

async function screen({ look = LOOK as Look | Error, part = {} as Partial<LeaguesPart>, saves = ['New.sav', 'Old.sav'], locked = false, me = null as Me | null } = {}) {
  TestBed.resetTestingModule();
  const calls: string[] = [], work: { step: (s: Step) => void; done: (made: { name: string; added: Added }) => void; fail: (err: unknown) => void; stop: AbortSignal; countries: string[] }[] = [];
  const all: LeaguesPart = { fits: true, playing: () => false, saves: () => saves, newName: (n) => n, said: (w) => w.key ?? w.message, show: () => { calls.push('show'); }, close: () => { calls.push('close'); },
    look: async (n) => { calls.push(`look ${n}`); if (look instanceof Error) throw look; return look; },
    add: (_, countries, { onStep, stop }) => new Promise((done, fail) => { work.push({ step: onStep, done, fail, stop, countries }); }), ...part };
  const page = Object.defineProperty(fakePage(), 'leagues', { value: all });
  if (locked) page.features['add-leagues'] = { state: 'locked', badge: '', locked: '<i>later</i>' };
  if (me) page.me = () => me;
  const { f, el } = await draw(Leagues, { page });
  const settle = async () => { for (let i = 0; i < 3; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  await settle();
  const click = async (q: string) => { el.querySelector<HTMLElement>(q)!.click(); await settle(); };
  return { f, el, calls, work, settle, click, at: (q: string) => el.querySelector<HTMLElement>(q) };
}

describe('the Add leagues screen', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('opens on the newest save: what can be added, and for the others from when', async () => {
    const s = await screen();
    expect(s.calls).toEqual(['look New.sav']);
    expect([...s.el.querySelectorAll('#leagues-open label')].map(text)).toEqual(['France', 'Italy']);
    expect(text(s.at('#leagues-day'))).toContain('23 October 2015');
    expect([...s.el.querySelectorAll('#leagues-later li')].map(text)).toEqual(['From January 2016: Belgium, Wales']);
    expect(text(s.at('#leagues-later'))).toContain('Later in this career');
    expect(text(s.at('#leagues-never'))).toContain('Sweden');
    expect(text(s.at('#leagues-tick'))).toContain('Tick at least one country');
    expect(text(s.at('#leagues-cups'))).toContain('comes next season');
    expect((s.at('#leagues-go') as HTMLButtonElement).disabled).toBe(true);
  });

  it('makes the new save of the countries picked, step by step', async () => {
    const s = await screen();
    await s.click('#leagues-open input[value="Italy"]');
    await s.click('#leagues-open input[value="France"]');
    await s.click('#leagues-go');
    expect(s.work[0]!.countries).toEqual(['France', 'Italy']);
    s.work[0]!.step('merge');
    await s.settle();
    expect(s.el.querySelectorAll('#leagues-steps .done')).toHaveLength(2);
    expect(text(s.at('#leagues-steps .now'))).toContain('Putting them into a new save');
    s.work[0]!.done({ name: 'New more leagues.sav', added: { countries: [{ name: 'France', first: { day: 218, year: 2015 } }, { name: 'Italy', first: null }], cups: ['French Super Cup'] } });
    await s.settle();
    expect(text(s.at('#leagues-done'))).toContain('New more leagues.sav');
    expect([...s.el.querySelectorAll('#leagues-added li')].map(text)).toEqual(['France first league match 7 August 2015', 'Italy']);
    expect(text(s.at('#leagues-waits'))).toBe('Begun already, so played from next season: French Super Cup');
    await s.click('#leagues-show');
    expect(s.calls).toContain('show');
  });

  it('says how long it takes with the countries ticked', async () => {
    const s = await screen();
    expect(text(s.at('#leagues-time'))).toBe('Takes a few minutes, longer with many countries.');
    await s.click('#leagues-open input[value="Italy"]');
    expect(text(s.at('#leagues-time'))).toBe('Takes about 3 minutes with the countries you ticked.');
  });

  it('Stop, and closing the window, stop the work', async () => {
    const s = await screen();
    await s.click('#leagues-open input[value="Italy"]');
    await s.click('#leagues-go');
    await s.click('#leagues-stop');
    expect(s.work[0]!.stop.aborted).toBe(true);
    expect(s.at('#leagues-go')).not.toBeNull();
    await s.click('#leagues-go');
    s.f.destroy();
    expect(s.work[1]!.stop.aborted).toBe(true);
  });

  it('says that nothing was made when a check fails, and the reason when there is one', async () => {
    for (const [err, says] of [[new Error('the new save has 1 faults'), 'Something in it was not right'], [Object.assign(new Error('x'), { key: 'no room' }), 'no room']] as const) {
      const s = await screen();
      await s.click('#leagues-open input[value="Italy"]');
      await s.click('#leagues-go');
      s.work[0]!.fail(err);
      await s.settle();
      expect(text(s.at('#leagues-failed'))).toContain('No new save was made.');
      expect(text(s.at('#leagues-failed'))).toContain(says);
      await s.click('#leagues-back');
      expect(s.at('#leagues-go')).not.toBeNull();
    }
  });

  it('a finished save that the browser did not keep can be downloaded', async () => {
    const s = await screen(), got: string[] = [];
    await s.click('#leagues-open input[value="Italy"]');
    await s.click('#leagues-go');
    s.work[0]!.fail(Object.assign(new Error('x'), { key: 'is full', download: () => got.push('it') }));
    await s.settle();
    expect(text(s.at('#leagues-failed'))).toContain('The new save is made, but this browser did not keep it. is full');
    await s.click('#leagues-download');
    expect(got).toEqual(['it']);
    expect(s.at('#leagues-back')).toBeNull();
  });

  it('one Close in the row of the main button, and none while it works: there it is Stop', async () => {
    const s = await screen(), foot = () => [...s.el.querySelectorAll('.foot button')].map(text);
    expect(foot()).toEqual(['Close', 'Make the new save']);
    await s.click('#leagues-open input[value="Italy"]');
    expect(s.at('#leagues-tick')).toBeNull();
    await s.click('#leagues-shut');
    expect(s.calls).toContain('close');
    await s.click('#leagues-go');
    expect(foot()).toEqual(['Stop']);
    expect([...(await screen({ part: { fits: false } })).el.querySelectorAll('.foot button')].map(text)).toEqual(['Close']);
  });

  it('a career that can take none says why, and shows no countries', async () => {
    const s = await screen({ look: { ...LOOK, no: { key: 'You have no club', message: '' } } });
    expect(text(s.at('#leagues-no'))).toBe('You have no club');
    expect(s.at('#leagues-open')).toBeNull();
    expect(text((await screen({ look: new Error('damaged') })).at('#leagues-no'))).toBe('damaged');
  });

  it('no more countries than a career can hold', async () => {
    const s = await screen({ look: { ...LOOK, room: 1 } });
    await s.click('#leagues-open input[value="Italy"]');
    expect((s.at('#leagues-open input[value="France"]') as HTMLInputElement).disabled).toBe(true);
    expect(text(s.el)).toContain('15 countries at most');
  });

  it('on a phone: that a computer can do it, and how the new save comes back, with Cloud Saves and without', async () => {
    const user = (cloud: boolean) => ({ user: { cloud } }) as unknown as Me, there = (await screen({ part: { fits: false }, me: user(true) })).el, file = (await screen({ part: { fits: false }, me: user(false) })).el, out = (await screen({ part: { fits: false } })).el;
    expect(text(there)).toContain('Cloud Saves are on');
    expect(text(there)).toContain('comes to this device the next time the game starts');
    for (const el of [file, out]) { expect(text(el)).toContain('Download the save'); expect(text(el)).not.toContain('Cloud Saves are on'); }
  });

  it('on a phone with the test switch: first the page on its own, then two countries at most', async () => {
    let opened = 0, back = 0;
    const phone = (alone: boolean, cut: { save: string; countries: string[] } | null = null) => ({ alone, most: 2, cut, open: () => { opened++; }, game: () => { back++; } });
    const beside = await screen({ part: { phone: phone(false) } });
    expect(beside.calls).toEqual([]);
    expect(text(beside.el)).toContain('Save your game first');
    await beside.click('#leagues-alone');
    expect(opened).toBe(1);
    const more: Look = { ...LOOK, countries: [...COUNTRIES, { name: 'Spain', state: 'open', from: null }] }, s = await screen({ look: more, part: { phone: phone(true) } });
    expect(text(s.at('#leagues-phone'))).toContain('the screen on');
    await s.click('#leagues-open input[value="Italy"]'); await s.click('#leagues-open input[value="France"]');
    expect((s.at('#leagues-open input[value="Spain"]') as HTMLInputElement).disabled).toBe(true);
    expect(text(s.el)).not.toContain('15 countries');
    expect(text(s.el)).not.toContain('Takes about');      // measured on computers only
    await s.click('#leagues-go');
    expect(text(s.at('#leagues-phone'))).toContain('the screen on');
    s.work[0]!.done({ name: 'New more leagues.sav', added: { countries: [], cups: [] } });
    await s.settle();
    await s.click('#leagues-game');
    expect(back).toBe(1);
    const cut = await screen({ part: { phone: phone(true, { save: 'Old.sav', countries: ['Italy'] }) } });
    expect(text(cut.at('#leagues-failed'))).toContain('interrupted');
    expect(text(cut.el)).toContain('The save you picked is as it was.');
    await cut.click('#leagues-back');
    expect(cut.calls).toEqual(['look Old.sav']);
  });

  it('on a phone: an interruption is told once, also when the window opens again (C535)', async () => {
    const phone = { alone: true, most: 2, cut: { save: 'Old.sav', countries: ['Italy'] }, open: () => {}, game: () => {} };
    expect(text((await screen({ part: { phone } })).el)).toContain('interrupted');
    const again = await screen({ part: { phone } });
    expect(text(again.el)).not.toContain('No new save was made');
    expect(again.calls).toEqual(['look New.sav']);
  });

  it('on a phone: a career with no room says why nothing can be ticked (C522)', async () => {
    const phone = { alone: true, most: 2, cut: null, open: () => {}, game: () => {} };
    const none = await screen({ look: { ...LOOK, room: 0 }, part: { phone } }), one = await screen({ look: { ...LOOK, room: 1 }, part: { phone } });
    expect(text(none.el)).toContain('15 countries at most');
    expect(text(one.el)).not.toContain('15 countries at most');
    await one.click('#leagues-open input[value="Italy"]');
    expect(text(one.el)).toContain('15 countries at most');
  });

  it('locked, in another browser, or beside a game: one line and nothing read', async () => {
    const locked = await screen({ locked: true }), other = await screen({ part: { fits: false } }), game = await screen({ part: { playing: () => true } });
    expect(text(locked.el)).toMatch(/^later ?Close$/);
    expect(locked.calls).toEqual([]);
    expect(text(other.el)).toContain('Chrome, Edge and Firefox');
    expect(other.calls).toEqual([]);
    expect(text(game.el)).toContain('A game is running');
  });
});
