import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { PollScreen } from './poll';
import type { Answers, Poll, PollPart, Sent } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
const NOW: Poll = { id: 'p', intro: 'Tell us!', sent: false, questions: [
  { id: 'a', text: 'Would you?', answers: [{ id: 'yes', text: 'Yes' }, { id: 'no', text: 'No' }] },
  { id: 'b', text: 'How fast?', answers: [{ id: 'slow', text: 'Slow' }, { id: 'fast', text: 'Fast' }] }] };

async function screen({ now = NOW as Poll | null, how = 'sent' as Sent, draft = {} as Answers } = {}) {
  TestBed.resetTestingModule();
  const sent: Answers[] = [], state = { now, how };
  let changed = () => {};
  const part: PollPart = { now: () => state.now, asked: (_, a) => (a['a'] === 'no' ? ['a'] : ['a', 'b']), draft: () => draft, onChange: (f) => { changed = f; return () => {}; }, send: async (_, a) => { sent.push(a); return state.how; } };
  const { f, el } = await draw(PollScreen, { page: Object.defineProperty(fakePage(), 'poll', { value: part }) });
  const settle = async () => { for (let i = 0; i < 3; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  const click = async (q: string) => { el.querySelector<HTMLElement>(q)!.click(); await settle(); };
  return { f, el, sent, state, draft, click, changed: async () => { changed(); await settle(); }, at: (q: string) => el.querySelector<HTMLElement>(q), asked: () => [...el.querySelectorAll('legend')].map(text) };
}

describe('the poll', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('asks, sends what was chosen, and thanks without a result', async () => {
    const s = await screen();
    expect(s.asked()).toEqual(['Would you?', 'How fast?']);
    await s.click('input[value="yes"]');
    await s.click('#poll-send');
    expect(s.sent).toEqual([{ a: 'yes' }]);
    expect(text(s.el)).toBe('Thank you! Your answers help us decide what comes next.');
  });

  it('takes the later questions away after a last answer, and sends nothing of them', async () => {
    const s = await screen();
    await s.click('input[value="fast"]');
    await s.click('input[value="no"]');
    expect(s.asked()).toEqual(['Would you?']);
    await s.click('#poll-send');
    expect(s.sent).toEqual([{ a: 'no' }]);
  });

  it('wants one answer at least, and an answer can be taken back', async () => {
    const s = await screen({ draft: { b: 'slow' } });
    expect((s.at('input[value="slow"]') as HTMLInputElement).checked).toBe(true);
    await s.click('[data-clear="b"]');
    expect((s.at('input[value="slow"]') as HTMLInputElement).checked).toBe(false);
    expect(s.draft).toEqual({});
    await s.click('#poll-send');
    expect(s.sent).toEqual([]);
    expect(text(s.at('#poll-problem'))).toBe('Choose an answer first.');
  });

  it('keeps the answers when they could not be sent', async () => {
    const s = await screen({ how: 'failed' });
    await s.click('input[value="yes"]');
    await s.click('#poll-send');
    expect(text(s.at('#poll-problem'))).toContain('Not sent');
    expect((s.at('input[value="yes"]') as HTMLInputElement).checked).toBe(true);
    s.state.how = 'many';
    await s.click('#poll-send');
    expect(text(s.at('#poll-problem'))).toContain('Try again in an hour');
    s.state.how = 'closed';
    await s.click('#poll-send');
    expect(text(s.at('#poll-done'))).toContain('This poll is closed now');
  });

  it('answered before: the thank-you, no questions', async () => {
    const s = await screen({ now: { ...NOW, sent: true } });
    expect(s.asked()).toEqual([]);
    expect(text(s.at('#poll-done'))).toContain('Thank you!');
  });
});
