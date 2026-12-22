// The page's Angular screens (web/README.md, "Angular screens"): the one place that loads Angular, when a screen is opened
// and never before. A screen lives in an element with data-app inside one of the page's own dialogs: the dialog stays the
// page's (its title, Close, Escape, the focus on opening and the way back to the game), the screen is made at each opening
// and taken away when the dialog closes.
import { openModal } from './modal.js';
import { onLanguage, t } from './i18n.js';

const releaseNow = async () => (await (await fetch('/version.json', { cache: 'no-store' })).json())?.release ?? null;

// Why a screen did not come, for the player. After a deploy the server no longer has the files of the release an open tab
// runs: only the new version has the screen. release: this tab's; server: the server's now, null when it does not answer.
export function failText(err, { release, server }) {
  if (err instanceof SyntaxError) return t('This screen needs a newer browser. The game works as before.');
  if (release && server && server !== release) return t('The site has a newer version, and this screen needs it. Close this and press New version at the top: your saves are stored first.');
  return t('This screen did not load. Check the connection, close it and open it again.');
}

// The scripts by fetch, before import() runs them. Safari never asks again for a script whose import failed, for as long as
// the page lives (WebKitGTK 2.52.6, 22 December 2026), so one bad moment of the connection would end the screen for the
// visit; a fetch can be tried again, and import() then finds the files in the browser's cache (they are immutable).
// have(urls, all): these and what they import, of the files in all; each once.
function scriptsBefore(get) {
  const had = new Map();                               // address -> its promise; one that failed is forgotten
  const one = async (url, all) => {
    const r = await get(url);
    if (!r.ok) throw new Error(`${url} gave ${r.status}`);
    const next = [...(await r.text()).matchAll(/\b(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)].map((m) => url.slice(0, url.lastIndexOf('/') + 1) + m[1]);
    return next.filter((u) => all.includes(u));
  };
  return async function have(urls, all) {
    const seen = new Set();
    for (let todo = urls; todo.length;) {
      for (const u of todo) seen.add(u);
      const found = await Promise.all(todo.map((u) => {
        if (!had.has(u)) had.set(u, one(u, all).catch((err) => { had.delete(u); throw err; }));
        return had.get(u);
      }));
      todo = [...new Set(found.flat())].filter((u) => !seen.has(u));
    }
  };
}

// info(): files.json as this tab got it: app (the address of the app's entry, null for a server without a build), appFiles
// and release. page: what the screens get of loader.js (web/app/src/page.ts). onFail(err): for the log. onNewer(): the server
// has another release, so the page shows its New version button.
export function mountAppScreens({ info, page, onFail, onNewer = () => {}, doc = document, get = (url) => fetch(url), load = (url) => import(url), serverRelease = releaseNow }) {
  let app = null;                                      // the loading of the app: once, and again after a failure
  let now = null;                                      // the opening on screen: { dialog, host, off, ended, fail }
  // Each opening takes away only its own: a dialog's close event comes late, when it may be open again.
  const end = (it) => {
    it.ended = true;
    if (now === it) now = null;
    try { it.off?.(); } catch (err) { page.log(`page: an Angular screen broke as it closed: ${err?.message ?? err}`); }
  };

  for (const dialog of new Set([...doc.querySelectorAll('dialog [data-app]')].map((h) => h.closest('dialog')))) {
    dialog.addEventListener('close', () => { if (!dialog.open && now?.dialog === dialog) end(now); });
  }

  const have = scriptsBefore(get);
  // The app, with the screen's own file on its way too: the build names it after its source, which has the screen's name.
  async function ready(name) {
    const { app: entry, appFiles = [] } = (await info()) ?? {};
    if (!entry) throw new Error('web/app is not built: node web/build-app.mjs');
    await have([entry, ...appFiles.filter((f) => f.startsWith(`/app/${name}-`))], appFiles);
    const mine = app ??= load(entry);
    return mine.catch((err) => { if (app === mine) app = null; throw err; });
  }

  // The line in the screen's place: now.fail is what failText needs, so another language draws it again.
  const drawFail = () => {
    if (!now?.fail) return;
    const p = now.host.ownerDocument.createElement('p');
    p.setAttribute('role', 'alert');
    p.className = 'app-fail';
    p.textContent = failText(now.fail.err, now.fail);
    now.host.replaceChildren(p);
  };
  onLanguage(drawFail);
  async function failed(it, err) {
    onFail(err);
    const release = (await info())?.release, server = await serverRelease().catch(() => null);
    if (it.ended) return;
    if (release && server && server !== release) onNewer();
    it.fail = { err, release, server };
    drawFail();
  }

  // Opens the screen of that name (web/app/src/screens.ts) in host, which without one is that of the dialog of the same id.
  // data: for a screen that needs to know what it was opened for. One Angular screen at a time: another one's dialog closes.
  async function open(name, { host = doc.querySelector(`#${name} [data-app]`), data } = {}) {
    if (!host) throw new Error(`no dialog of the page has a place for the screen ${name}`);
    const dialog = host.closest('dialog'), before = now, it = { dialog, host, off: null, ended: false, fail: null };
    if (before) end(before);
    now = it;
    openModal(dialog);
    if (before && before.dialog !== dialog) before.dialog.close();
    host.replaceChildren();
    host.setAttribute('aria-busy', 'true');
    try {
      const { openScreen } = await ready(name);
      const off = await openScreen(name, host, page, data, () => it.ended);
      it.off = off;
      if (it.ended) end(it);
    } catch (err) {
      if (!it.ended) await failed(it, err);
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
