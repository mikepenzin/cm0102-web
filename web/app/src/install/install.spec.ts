import { setLanguage } from '/i18n.js';
import { TestBed } from '@angular/core/testing';
import { draw, fakePage } from '../testing';
import { Install } from './install';
import type { How, InstallPart, Saves } from './types';

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

// The screen in a browser of this kind. saves: what is stored there; none: the storage does not answer.
async function screen({ how = {} as Partial<How>, saves = { saves: 2, older: 0, sets: 0 } as Saves | null, cloud = false, locked = false, playing = false, download = async (): Promise<string[]> => [] } = {}) {
  TestBed.resetTestingModule();
  const calls: string[] = [], on: (() => void)[] = [];
  let now: How = { kind: 'ios-safari', ipad: false, version: 26, ...how };
  const part: InstallPart = { now: () => now, onChange: (f) => { on.push(f); return () => { calls.push('off'); }; }, ask: async () => { calls.push('ask'); }, playing: () => playing, host: 'cm0102.app',
    saves: async () => saves, size: async () => '467 MB', downloadAll: async () => { calls.push('download'); return download(); } };
  const page = Object.defineProperty(fakePage(), 'install', { value: part });
  page.account = { user: { email: 'tom@example.com', cloud } } as never;
  if (locked) page.features['install-app'] = { state: 'locked', badge: '', locked: '<i>later</i>' };
  const { f, el } = await draw(Install, { page });
  const settle = async () => { for (let i = 0; i < 3; i++) { await new Promise((r) => { setTimeout(r); }); await f.whenStable(); } };
  await settle();
  return { f, el, page, calls, settle, change: async (h: Partial<How>) => { now = { ...now, ...h }; on.forEach((x) => x()); await settle(); },
    steps: () => [...el.querySelectorAll('#install-steps li p')].map(text) };
}

describe('the Install screen', () => {
  beforeEach(() => setLanguage('en', { keep: false }));

  it('on an iPhone: the saves stand before the steps, and the steps are Safari\'s own', async () => {
    const s = await screen();
    const saves = s.el.querySelector('#install-saves')!, steps = s.el.querySelector('#install-steps')!;
    expect(saves.compareDocumentPosition(steps) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(text(saves)).toContain('Your saves do not come along by themselves.');
    expect(text(saves)).toContain('2 saves');
    expect(text(saves)).not.toContain('In the cloud');
    expect(text(saves)).not.toContain('A game is running');
    expect(s.steps()).toHaveLength(3);
    expect(s.steps()[0]).toContain('Tap ••• beside the address, then Share.');
    expect(s.steps()[2]).toContain('Leave Open as Web App on');
    expect(s.el.querySelectorAll('ins-picture')).toHaveLength(3);
    expect(text(s.el.querySelector('#install-after'))).toContain('467 MB');
  });

  it('an older Safari, an iPad and Chrome on an iPhone have their own first step', async () => {
    expect((await screen({ how: { version: 18 } })).steps()).toEqual(['Tap Share, at the bottom of the screen.', expect.stringContaining('Add to Home Screen'), 'Tap Add.']);
    expect((await screen({ how: { ipad: true } })).steps()[0]).toBe('Tap Share, at the top right.');
    expect((await screen({ how: { kind: 'ios-chrome', version: 0 } })).steps()[0]).toBe('Tap Share, at the right end of the address.');
  });

  it('says how Cloud Saves bring them, only to a player who has it', async () => {
    expect(text((await screen({ cloud: true })).el.querySelector('#install-saves'))).toContain('Those marked In the cloud also come');
  });

  it('names what Download all left out (review C415)', async () => {
    const s = await screen({ download: async () => ['Newest.sav', 'Old.sav'] });
    expect(s.el.querySelector('#install-left-out')).toBeNull();
    s.el.querySelector<HTMLElement>('#install-download')!.click();
    await s.settle();
    expect(text(s.el.querySelector('#install-left-out'))).toBe("Left out, because the browser's storage no longer has them: Newest.sav, Old.sav.");
  });

  it('with a game in play: save it first, on an iPhone also with no save yet; in Chrome before the app is opened', async () => {
    const s = await screen({ playing: true, saves: { saves: 0, older: 0, sets: 0 } });
    expect(text(s.el.querySelector('#install-saves'))).toContain('do not come along by themselves.');
    expect(text(s.el.querySelector('#install-saves #install-playing'))).toContain('save it in the game first');
    expect(s.el.querySelector('#install-download')).toBeNull();
    const chrome = await screen({ playing: true, how: { kind: 'chrome', version: 0 } });
    expect(chrome.el.querySelector('#install-saves')).toBeNull();
    expect(text(chrome.el.querySelector('#install-playing'))).toContain('before you open the app');
  });

  it('with no saves the steps come at once, and nothing of a zip; with a storage that does not answer it names Saved games', async () => {
    const none = await screen({ saves: { saves: 0, older: 0, sets: 0 } });
    expect(none.el.querySelector('#install-saves, #install-download')).toBeNull();
    expect(none.steps()).toHaveLength(3);
    expect(text(none.el)).not.toContain('zip');
    expect(text(none.el.querySelector('#install-after'))).not.toContain('Upload a save');
    expect(text((await screen({ saves: null })).el.querySelector('#install-saves'))).toContain('Download all in Saved games');
  });

  it('Download all calls the page once, and says when it failed', async () => {
    const s = await screen({ download: async () => { throw new Error('no room'); } });
    s.el.querySelector<HTMLElement>('#install-download')!.click();
    await s.settle();
    expect(s.calls).toEqual(['download']);
    expect(s.page.toasts).toEqual(['Not downloaded: no room']);
    expect(s.el.querySelector<HTMLButtonElement>('#install-download')!.disabled).toBe(false);
  });

  it('in Chrome the saves come along; when the browser can ask there is one button, and after installing none', async () => {
    const s = await screen({ how: { kind: 'chrome', version: 0 } });
    expect(s.el.querySelector('#install-saves')).toBeNull();
    expect(text(s.el.querySelector('#install-same'))).toContain('Your saves come along');
    await s.change({ kind: 'prompt' });
    s.el.querySelector<HTMLElement>('#install-ask')!.click();
    expect(s.calls).toEqual(['ask']);
    await s.change({ kind: 'installed' });
    expect(s.el.querySelector('#install-ask')).toBeNull();
    expect(text(s.el.querySelector('#install-done'))).toContain('open it from your apps');
    s.f.destroy();
    expect(s.calls).toContain('off');
  });

  it('on a Mac: File, Add to Dock, and its own storage', async () => {
    const s = await screen({ how: { kind: 'mac-safari' } });
    expect(s.steps()[0]).toContain('open File and choose Add to Dock');
    expect(text(s.el.querySelector('#install-saves'))).toContain('goes to Downloads');
  });

  it('locked: the locked line and nothing else', async () => {
    const s = await screen({ locked: true });
    expect(s.el.querySelector('cm-locked')).toBeTruthy();
    expect(s.el.querySelector('#install-steps, #install-download, .why')).toBeNull();
  });
});
