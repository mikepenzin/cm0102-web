// The page's Angular screens (web/README.md, "Angular screens"): the one place that loads Angular, when a screen is opened
// and never before. A screen lives in an element with data-app inside one of the page's own dialogs: the dialog stays the
// page's (its title, Close, Escape, the focus on opening and the way back to the game), the screen is made at each opening
// and taken away when the dialog closes.
import { openModal } from './modal.js';

// main(): the address of the app's entry as this tab got it (files.json app), or null for a server without a build.
// page: what the screens get of loader.js (web/app/src/page.ts). onFail(err, host): the screen did not come.
export function mountAppScreens({ main, page, onFail, doc = document, load = (url) => import(url) }) {
  let app = null;                                      // the loading of the app: once, and again after a failure
  let now = null;                                      // the opening on screen: { dialog, host, off, ended }
  // Each opening takes away only its own: a dialog's close event comes late, when it may be open again.
  const end = (it) => {
    it.ended = true;
    if (now === it) now = null;
    try { it.off?.(); } catch (err) { page.log(`page: an Angular screen broke as it closed: ${err?.message ?? err}`); }
  };

  for (const dialog of new Set([...doc.querySelectorAll('dialog [data-app]')].map((h) => h.closest('dialog')))) {
    dialog.addEventListener('close', () => { if (!dialog.open && now?.dialog === dialog) end(now); });
  }

  const appLoaded = async () => {
    const url = await main();
    if (!url) throw new Error('web/app is not built: node web/build-app.mjs');
    return load(url);
  };

  // Opens the screen of that name (web/app/src/screens.ts) in host, which without one is that of the dialog of the same id.
  // data: for a screen that needs to know what it was opened for. One Angular screen at a time: another one's dialog closes.
  async function open(name, { host = doc.querySelector(`#${name} [data-app]`), data } = {}) {
    if (!host) throw new Error(`no dialog of the page has a place for the screen ${name}`);
    const dialog = host.closest('dialog'), before = now, it = { dialog, host, off: null, ended: false };
    if (before) end(before);
    now = it;
    openModal(dialog);
    if (before && before.dialog !== dialog) before.dialog.close();
    host.replaceChildren();
    host.setAttribute('aria-busy', 'true');
    const mine = app ??= appLoaded();
    try {
      const { openScreen } = await mine.catch((err) => { if (app === mine) app = null; throw err; });
      const off = await openScreen(name, host, page, data, () => it.ended);
      it.off = off;
      if (it.ended) end(it);
    } catch (err) {
      if (!it.ended) onFail(err, host);
    }
    if (now === it || now?.host !== host) host.removeAttribute('aria-busy');
  }

  // Takes the screen away and leaves the dialog open: for a screen in a tab, when the player goes to another tab.
  const close = (host) => { if (now?.host === host) end(now); };

  doc.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-app-open]');
    if (b) open(b.dataset.appOpen);
  });
  return { open, close };
}
