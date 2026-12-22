import { TestBed } from '@angular/core/testing';
import { setLanguage } from '/i18n.js';
import { Sample } from './sample';

describe('the sample screen', () => {
  it('reads the page\'s own language', async () => {
    await setLanguage('de', { keep: false });
    const f = TestBed.createComponent(Sample);
    await f.whenStable();
    expect(f.nativeElement.textContent).toBe('de');
  });
});
