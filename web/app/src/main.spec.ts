import { openScreen } from './main';
import { SCREENS } from './screens';
import { fakePage } from './testing';
import { Sample } from './sample/sample';

const wait = () => new Promise((r) => setTimeout(r, 30));

describe('openScreen', () => {
  const page = fakePage();                 // one application, and so one page, for all of them, as on the page
  let host: HTMLElement;
  beforeEach(() => {
    SCREENS['sample'] = async () => Sample;
    host = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => { host.remove(); delete SCREENS['sample']; });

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
