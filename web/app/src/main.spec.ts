import { Component, type OnDestroy } from '@angular/core';
import { injectAsk } from './ask';
import { getReady, openScreen } from './main';
import { SCREENS } from './screens';
import { fakePage } from './testing';
import { Sample } from './sample/sample';

// Screens with one fault each.
@Component({ selector: 'cm-fails-once', template: '<p>{{ word() }}</p>' })
class FailsOnce {
  static fails = 1;
  protected word(): string { if (FailsOnce.fails-- > 0) throw new Error('the first draw broke'); return 'here'; }
}
@Component({ selector: 'cm-bad-end', template: '<p>here</p>' })
class BadEnd implements OnDestroy {
  ngOnDestroy(): void { throw new Error('the end broke'); }
}
@Component({ selector: 'cm-late', template: '<p>here</p>' })
class Late {
  static made = 0;
  static whenMade: () => void = () => {};
  static asks: () => Promise<boolean>;
  constructor() {
    const ask = injectAsk();
    Late.made++;
    Late.whenMade();
    Late.asks = () => ask({ title: 'Too late?', yes: 'Yes', no: 'No' });
  }
}

const wait = () => new Promise((r) => setTimeout(r, 30));

describe('openScreen', () => {
  const page = fakePage();                 // one application, and so one page, for all of them, as on the page
  let host: HTMLElement;
  beforeEach(() => {
    SCREENS['sample'] = async () => Sample;
    SCREENS['once'] = async () => FailsOnce;
    SCREENS['bad-end'] = async () => BadEnd;
    SCREENS['late'] = async () => Late;
    host = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => { host.remove(); for (const name of ['sample', 'once', 'bad-end', 'late']) delete SCREENS[name]; });

  it('a start that failed once: the next opening starts it again (first here: later the application is there)', async () => {
    const real = document.head.appendChild;
    let fails = 1;
    document.head.appendChild = function <T extends Node>(n: T): T { if (fails-- > 0) throw new Error('no room for the styles'); return real.call(this, n) as T; };
    try {
      await expect(openScreen('late', host, page)).rejects.toThrow(/no room/);
      expect(host.innerHTML).toBe('');
    } finally { document.head.appendChild = real; }
    const off = await openScreen('late', host, page);
    expect(host.textContent).toBe('here');
    off();
  });

  it('got ready: the code is there and nothing is made or drawn until the opening', async () => {
    const before = document.body.innerHTML, n = Late.made;
    let asked = 0;
    SCREENS['late'] = async () => { asked++; return Late; };
    await getReady('late', page);
    expect([asked, Late.made, document.body.innerHTML]).toEqual([1, n, before]);
    const off = await openScreen('late', host, page);
    expect(host.textContent).toBe('here');
    off();
  });

  it('a first draw that failed leaves nothing behind, and the next opening is whole', async () => {
    await expect(openScreen('once', host, page)).rejects.toThrow(/first draw/);
    expect(host.innerHTML).toBe('');
    const off = await openScreen('once', host, page);
    expect(host.textContent).toBe('here');
    off();
    expect(host.innerHTML).toBe('');
  });

  it('a screen whose end throws is taken away all the same', async () => {
    const off = await openScreen('bad-end', host, page);
    expect(off).toThrow(/the end broke/);
    expect(host.innerHTML).toBe('');
  });

  it('a question asked after the screen has gone: no, and nothing comes up', async () => {
    const off = await openScreen('late', host, page);
    off();
    expect(await Late.asks()).toBe(false);
    await wait();
    expect(document.querySelectorAll('#cm-ask-title, .cdk-overlay-container').length).toBe(0);
  });

  it('asked twice while the question\'s box still loads: one box, and the second is a no', async () => {
    const off = await openScreen('late', host, page);
    const first = Late.asks(), second = Late.asks();
    expect(await second).toBe(false);
    await wait();
    expect(document.querySelectorAll('#cm-ask-title').length).toBe(1);
    document.querySelector<HTMLElement>('#cm-ask-yes')!.click();
    expect(await first).toBe(true);
    off();
  });

  it('a screen closed while it loaded is not made', async () => {
    const made = Late.made;
    const off = await openScreen('late', host, page, undefined, () => true);
    expect(Late.made).toBe(made);
    expect(host.innerHTML).toBe('');
    off();
  });

  it('the page gets a turn before the screen is made and before it is drawn; closed in between, it goes again', async () => {
    const turns: string[] = [];
    let closed = false;
    SCREENS['late'] = async () => { setTimeout(() => turns.push(`made ${Late.made - made}`)); return Late; };
    Late.whenMade = () => setTimeout(() => { turns.push(`drawn "${host.textContent}"`); closed = true; });
    const made = Late.made;
    const off = await openScreen('late', host, page, undefined, () => closed);
    Late.whenMade = () => {};
    expect(turns).toEqual(['made 0', 'drawn ""']);
    expect(host.innerHTML).toBe('');
    off();
  });

  it('draws the screen with its data and takes all of it away', async () => {
    const off = await openScreen('sample', host, page, { rows: ['2001/02'] });
    expect(host.querySelectorAll('.cm-app > cm-sample td[data-raw]').length).toBe(1);
    off();
    expect(host.innerHTML).toBe('');
  });

  it('a menu and a question open inside the screen, and go with it', async () => {
    const off = await openScreen('sample', host, page, { rows: ['2001/02'] });
    host.querySelector<HTMLElement>('.sample-more')!.click();
    await wait();
    host.querySelector<HTMLElement>('.cm-app .cdk-overlay-container .sample-ask')!.click();
    await wait();
    expect(host.querySelector('.cm-app .cdk-overlay-container #cm-ask-title')?.textContent).toBe('Remove 2001/02?');
    host.querySelector<HTMLElement>('#cm-ask-yes')!.click();
    await wait();
    expect(host.querySelectorAll('td').length).toBe(0);
    off();
    expect(document.querySelectorAll('#cm-ask-title, .cdk-overlay-container').length).toBe(0);
  });

  it('an error in a screen goes to the page\'s log', async () => {
    const off = await openScreen('sample', host, page);
    host.querySelector<HTMLElement>('#sample-tab-early')!.click();
    await wait();
    host.querySelector<HTMLElement>('#sample-break')!.click();
    expect(page.logged.at(-1)).toMatch(/^page: a screen's error: .*the sample broke/);
    off();
  });

  it('a name with no screen', async () => {
    await expect(openScreen('nowhere', host, page)).rejects.toThrow(/nowhere/);
    expect(host.innerHTML).toBe('');
  });
});
