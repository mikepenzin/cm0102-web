import { setLanguage } from '/i18n.js';
import { draw, fakePage } from '../testing';
import { Sample } from './sample';

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('the sample screen', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('draws the page\'s words again in another language, and keeps what was typed', async () => {
    const { f, el } = await draw(Sample, { data: { rows: ['2001/02', '2002/03'] } });
    expect(text(el.querySelector('#sample-count'))).toBe('2 saves · en');
    el.querySelector<HTMLElement>('#sample-tab-form')!.click();
    await f.whenStable();
    const note = el.querySelector<HTMLInputElement>('#sample-note')!;
    note.value = 'half a senten';
    note.dispatchEvent(new Event('input'));
    expect(text(el.querySelector('#sample-save'))).toBe('Apply');
    await setLanguage('de', { keep: false });
    await f.whenStable();
    expect(text(el.querySelector('#sample-save'))).toBe('Übernehmen');
    expect(note.value).toBe('half a senten');
  });

  it('takes a row away', async () => {
    const { f, el } = await draw(Sample, { data: { rows: ['2001/02', '2002/03'] } });
    el.querySelector<HTMLElement>('.sample-gone')!.click();
    await f.whenStable();
    expect(text(el.querySelector('td'))).toBe('2002/03');
    expect(text(el.querySelector('#sample-count'))).toBe('1 save · en');
  });

  it('shows the account as it is now', async () => {
    const page = fakePage();
    const { f, el } = await draw(Sample, { page });
    el.querySelector<HTMLElement>('#sample-tab-early')!.click();
    await f.whenStable();
    expect(text(el.querySelector('#sample-who'))).toBe('nobody');
    page.account = { user: { email: 'a@example.com' } };
    page.changed();
    await f.whenStable();
    expect(text(el.querySelector('#sample-who'))).toBe('a@example.com');
  });
});
