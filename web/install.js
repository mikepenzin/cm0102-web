// The site as an app (web/README.md, "As an app, and without a connection"; features.js 'install-app', Club Legends
// first): the button Install the game, in Help under "As an app" and on a phone's browser tip (onlineui.js), and the icon's
// shortcuts. In a browser that can ask (Chrome, Edge, Android: the event beforeinstallprompt, kept by index.html before any
// module is there) one press opens the browser's own question. Elsewhere it opens the steps, an Angular screen
// (web/app/src/install), and where a page cannot be installed at all, Help says so and there is no button.
import { t } from './i18n.js';

export const KEY = 'install-app';
const INSTALLED = 'cm0102-installed';                  // this browser said the app is installed; gone when it offers it again

// How the page is installed in this browser: { kind, ipad, version }.
//   app: this is the installed app. prompt: the browser waits to be asked. installed: it is installed already.
//   ios-safari, ios-chrome, ios-other (its Share is in its menu), in-app (the browser inside another app, which cannot),
//   mac-safari, android-firefox, android, chrome (a computer; Edge too), firefox-windows, none.
// version: Safari's own (its buttons moved in 26); 0 when it does not say.
export function installKind({ ua = '', touch = 0, inApp = false, prompt = false, installed = false } = {}) {
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch > 1);      // an iPad asks for the Mac's pages
  const version = Number(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);
  const as = (kind) => ({ kind, ipad, version });
  if (inApp) return as('app');
  if (prompt) return as('prompt');
  if (ipad || /iPhone|iPod/.test(ua)) {
    if (/CriOS/.test(ua)) return as('ios-chrome');
    if (/EdgiOS|FxiOS|OPT\/|OPiOS|DuckDuckGo/.test(ua)) return as('ios-other');
    return as(/Version\/.*Safari\//.test(ua) && !/FBAN|FBAV|Instagram|GSA\//.test(ua) ? 'ios-safari' : 'in-app');
  }
  if (installed) return as('installed');
  if (/Android/.test(ua)) return as(/; wv\)|FBAN|FBAV|Instagram/.test(ua) ? 'in-app' : /Firefox/.test(ua) ? 'android-firefox' : 'android');
  if (/Firefox/.test(ua)) return as(/Windows/.test(ua) ? 'firefox-windows' : 'none');
  if (/Chrome\//.test(ua)) return as('chrome');
  return as(/Macintosh/.test(ua) && /Version\/.*Safari\//.test(ua) ? 'mac-safari' : 'none');
}
// Kinds with nothing to press: Help has a line in the button's place.
const NO_BUTTON = new Set(['installed', 'firefox-windows', 'none']);

// Whether this window is the installed app, asked once as the page loads: a browser's full screen matches
// display-mode: fullscreen too, later. Only Android opens the app in that mode; a computer's app window is standalone.
export function inAppWindow(win = window) {
  const mode = (m) => win.matchMedia?.(`(display-mode: ${m})`).matches === true;
  return win.navigator.standalone === true || mode('standalone') || (mode('fullscreen') && /Android/.test(win.navigator.userAgent));
}

// steps(): opens the screen with the steps. asking(): the browser's own question is about to come. access(): loader.js featureAccess of the key. ready: the account is known.
export function mountInstall({ win = window, doc = document, storage = null, access, ready = Promise.resolve(), steps, asking = () => {}, log = () => {} }) {
  const nav = win.navigator, inApp = inAppWindow(win), listeners = new Set(), rows = new Map();
  let event = win.cmInstall ?? null, known = false;
  const kept = () => { try { return storage?.getItem(INSTALLED) === '1'; } catch { return false; } };
  const keep = (on) => { try { if (on) storage?.setItem(INSTALLED, '1'); else storage?.removeItem(INSTALLED); } catch { /* storage off */ } };
  let installed = kept();
  if (event) { installed = false; keep(false); }
  const now = () => installKind({ ua: nav.userAgent, touch: nav.maxTouchPoints ?? 0, inApp, prompt: Boolean(event), installed });
  const changed = () => { for (const fn of [...listeners]) fn(); for (const draw of rows.values()) draw(); };

  win.addEventListener('beforeinstallprompt', (e) => { event = e; installed = false; keep(false); changed(); });
  win.addEventListener('appinstalled', () => { event = null; installed = true; keep(true); log('page: installed as an app'); changed(); });
  ready.catch(() => {}).then(() => { known = true; changed(); });

  // The press: the browser's own question, once for each event it gave; without one, or when it refuses, the steps.
  async function go() {
    if (access().state === 'locked') return;
    const e = event;
    if (!e) { steps(); return; }
    event = null;
    asking();
    try {
      const asked = e.prompt();
      const { outcome } = await (e.userChoice ?? asked);
      log(`page: install: the browser's question: ${outcome}`);
    } catch (err) {
      log(`page: install: the browser did not ask (${err?.message ?? err}): the steps`);
      steps();
    }
    changed();
  }

  // Draws the way in into el. lines: Help's, which also says why there is no button and who has it (the locked line);
  // the tip on a phone has only the button. only: in browsers of this kind alone; link: a link in place of the button.
  function drawInto(el, { lines = false, only = null, link = false } = {}) {
    if (!el) return;
    const draw = () => {
      if (!el.isConnected) { rows.delete(el.id); return; }
      const { kind } = now(), a = access(), locked = a.state === 'locked';
      const button = !locked && !NO_BUTTON.has(kind) && (!only || only === kind);
      el.hidden = !known || kind === 'app' || (!lines && !button);
      if (el.hidden) { el.innerHTML = ''; return; }
      if (locked) { el.innerHTML = `<b class="small">${t('Install the game')}</b>${a.locked}`; return; }
      if (button) {
        el.innerHTML = `<button type="button" class="install-go${link ? ' link' : ''}">${t('Install the game')}</button>${a.badge}`;
        el.querySelector('.install-go').onclick = () => { go(); };
        return;
      }
      el.innerHTML = `<p class="small">${kind === 'installed' ? t('The game is installed on this device as an app: open it from your apps.')
        : `${kind === 'firefox-windows' ? `${t('Firefox can put this page on the Windows taskbar, with the button in its address bar.')} ` : ''}${
          t('This browser cannot install a page as an app; Chrome and Edge can. Each browser keeps its own saves: take yours along with Download all in Saved games.')}`}${a.badge}</p>`;
    };
    rows.set(el.id, draw);
    draw();
  }

  return { now, go, drawInto, refresh: changed, onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); } };
}

// ---- The icon's shortcuts (manifest.webmanifest): press and hold the icon. ----
// /?open=continue, online or saves. Each only opens a window of the page once the game runs in this tab, never more: any
// site can link to these addresses. Continue asks before it loads the save. An invite in the same address wins.
export function shortcutOf(search = '') {
  const q = new URLSearchParams(search), to = q.get('open');
  return ['continue', 'online', 'saves'].includes(to) && !q.has('join') ? to : null;
}
// ---- A save opened with the installed app (file_handlers in the manifest; Chrome and Edge on a computer). ----
// take(files): the files of one opening. The browser keeps them until this asks (launchQueue), and may give them again when
// the page is loaded again: taken(files), once they are in Saved games, so that this window does not take them twice.
const OPENED = 'cm0102-opened';
export function takeOpened({ win = window, storage = null, take, failed = () => {} }) {
  const signs = (files) => files.map((f) => `${f.name}/${f.size}/${f.lastModified}`).join('|');
  if (typeof win.launchQueue?.setConsumer !== 'function') return { taken() {} };
  win.launchQueue.setConsumer(async (launch) => {
    const files = [];
    for (const h of launch?.files ?? []) {
      if (h.kind !== 'file') continue;
      try { files.push(await h.getFile()); } catch (err) { failed(h.name, err); }
    }
    let had = null;
    try { had = storage?.getItem(OPENED); } catch { /* storage off */ }
    if (files.length && signs(files) !== had) take(files);
  });
  return { taken(files) { try { storage?.setItem(OPENED, signs(files)); } catch { /* storage off */ } } };
}

// The address without it (a reload does not open the window again).
export function withoutShortcut(search = '') {
  const q = new URLSearchParams(search);
  q.delete('open');
  return `${q}` ? `?${q}` : '';
}
