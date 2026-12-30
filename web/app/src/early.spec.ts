import { Component } from '@angular/core';
import { lockedHtml } from '/early.js';
import { Badge, Locked } from './early';
import { draw, fakePage } from './testing';

@Component({ imports: [Badge, Locked], template: '<cm-badge feature="demo" /><cm-locked feature="demo" />' })
class Host {}

describe('early access', () => {
  it('the locked line has the page\'s own Sign in and link, and they tell the page', async () => {
    const page = fakePage();
    page.features['demo'] = { state: 'locked', badge: '', locked: lockedHtml('2099-01-02', { signedIn: false, offer: { url: 'https://example.com/join' } as never }) };
    const { el } = await draw(Host, { page });
    expect(el.querySelector('.early-locked')?.textContent).toContain('2099');
    el.querySelector<HTMLElement>('[data-early-signin]')!.click();
    const join = el.querySelector<HTMLAnchorElement>('a.early-join')!;
    join.addEventListener('click', (e) => e.preventDefault());        // jsdom has nowhere to go
    join.click();
    expect(page.calls).toEqual(['signIn', 'joining']);
  });

  it('turns into the badge when the player has it, and into nothing when it is everyone\'s', async () => {
    const page = fakePage();
    page.features['demo'] = { state: 'locked', badge: '', locked: '<div class="early-locked">x</div>' };
    const { f, el } = await draw(Host, { page });
    page.features['demo'] = { state: 'early', badge: ' <span class="early-badge">Early access</span>', locked: '' };
    page.changed();
    await f.whenStable();
    expect([el.querySelectorAll('.early-locked').length, el.querySelectorAll('.early-badge').length]).toEqual([0, 1]);
    delete page.features['demo'];
    page.changed();
    await f.whenStable();
    expect(el.textContent).toBe('');
  });
});
