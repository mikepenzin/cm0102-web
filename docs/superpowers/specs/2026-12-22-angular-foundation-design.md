# Design: Angular screens in the page, one at a time

Status: decided on 22 December 2026, as the orchestrator passed it on: build the foundation and the Career diary, then decide on the numbers; a yearly Angular update is accepted; Angular's
files may be fetched in the background, but not with data saving on and never while a game loads or saves (point 4). Nothing is built yet. The numbers come from a throwaway screen made
outside the repository. Angular, Angular Material and the CDK **22.3.4**, Angular CLI and build **22.3.2**; facts about
them are from their documentation and source of that version.

## Summary in plain words

**What we do.** New and moved screens are written in Angular with Angular Material, in our own colours. The rest of the
page stays as it is. The first such screen is the Career diary. The game, the saves and the syncs are not touched: an
Angular screen calls the same code the page uses today.

**What a player notices.** The game starts exactly as fast as now: nothing of Angular is fetched before the game runs, and
nothing of it runs before a screen that uses it is opened. The screens look like ours (pictures below). The first opening of such a screen in a visit is
slower than today's screens; after that it is quick.

| On a slowed-down computer (a stand-in for a mid-range phone) | Today's Settings | The Angular test screen |
|---|---|---|
| First opening in a visit | about 0.1 s | about 0.45 s (1.6 s on slow mobile data) |
| Opening it again | about 0.1 s | about 0.1 s |
| Extra download, once | none | 106 kB, about a quarter of today's page code |
| Each further screen | | about 10 kB for a small one |
| Memory it keeps after closing | | about 3 MB, and it does not grow |

**Do the numbers speak against Angular?** They do not rule it out, and they are not a reason for it. The same test
screen written our present way was 1.3 kB instead of 106 kB and opened almost five times faster the first time. During
the first opening the game and its sound can stop for about a quarter of a second on such a phone. What we get in return is code that is
easier to look after as the site grows. That gain cannot be measured before a real screen exists.

**So the plan is:** build the foundation and the Career diary, then stop and decide with the diary's real numbers.
Going back at that point costs one screen.

**What it costs from then on.** Angular brings out a big version every year and looks after each one for two years, so we
update once a year. Deploying needs a build step, which adds under a minute.

**Two things are not known yet.**
1. Angular 22 supports browsers from about November 2023 on. Our page runs on somewhat older ones. For a new screen that
   is a small loss; *moving* an existing screen would take it away from those players. The site's statistics
   can say how many there are; that must be looked up before the first existing screen moves.
2. Nothing was measured on a real iPhone. Safari's engine on Linux behaved well. The owner's iPhone on the preview is
   the real test.

![Today's Saved games beside the test screen](../../shots/angular-foundation/laptop-beside-today.png)
![A form, and a question over it](../../shots/angular-foundation/laptop-form-and-question.png)
![On a phone, beside today's Settings](../../shots/angular-foundation/phone-beside-today.png)

The test screen's contents are invented; the real diary has its own design.

---

## Why

The owner's reasons: about 21,800 lines of page code in plain modules, no build step, `web/loader.js` alone over 3,000
lines, and more screens coming. He chose Angular and Material, step by step.

**Goals**
- An Angular screen inside today's page that a player cannot tell from ours, by look, keys, touch or language.
- The start of the game costs nothing more: no Angular file is fetched before the game runs, and none is run before a screen is opened.
- One copy of every existing module and its state.
- One way to build, the same bytes from the same source, for the deploy, CI and a developer.
- A rule in numbers that says when a screen may move and when it may not.

**Non-goals**
- Moving the whole page. A router, server rendering, Angular's own translations, Angular's service worker.
- Improving a screen while moving it. A move shows and does the same as before.
- The Career diary's data and look (its own design, session "CM01/02 - Career diary: design and mockups").

**Anti-goals** (any of these is a failure, even if all else works)
- The game starts later, or loses keys, sound or memory to a screen that is closed.
- A save is lost or synced differently because a screen moved.
- A player can no longer see or do something and nobody noticed.
- The site looks like Google's.
- Someone who only runs the server or `npm test` has to install Angular.

## Approaches

### How a screen lives in the page

| | What it is | For | Against |
|---|---|---|---|
| **A. One Angular application, a component per opening** (pick) | `createApplication()` once, at the first opening. Each opening creates the screen's component in the body of one of the page's own `<dialog>`s and destroys it on close | The dialog, its focus rule, Escape and "back to the game" stay the page's. Objects are passed as they are. Cleaning up is one call | A page module of about 40 lines that opens and closes |
| B. Angular Elements | Each screen a custom element | A tag anyone can place | Measured: no smaller, no faster. One more package. The page still has to open the dialog and clean up |
| C. A full application per screen | `bootstrapApplication` each time | Screens fully apart | Starts Angular again at each opening; one kept application already isolates enough |
| D. An iframe | | Nothing can clash | A second copy of every module: two languages, two save states. Breaks the owner's rule |

### Where the build runs

| | For | Against |
|---|---|---|
| **On the host, in `web/deploy/stage.mjs`** (pick) | It already runs `npm ci` there for the same reason | The deploying machine needs the right Node |
| In the Dockerfile | Everything in the image | The image build has no network in a cloud session (the failed preview deploy of 10 December 2026, stage.mjs's comment) |
| Built files committed to git | No build for anyone | Unreadable diffs, and the committed output can differ from the source |

### How much Material

| First opening, brotli | Size |
|---|---|
| All Material (tabs, table, form fields, select, checkbox, dialog) | 136 kB |
| **Tabs, menu and question from Material; tables, fields, lists and buttons are the page's own** (pick) | 106 kB |
| Tabs only | 78 kB |
| Angular alone | 30 kB |

The pick takes from Material what is hard to get right (keys, focus, placing) and keeps what our CSS already does
well. Our buttons, tables and fields then look right by themselves, because the page's CSS reaches them.

---

## 1. A screen in the page

### The parts

- **`web/appscreens.js`**, a new plain module, imported by loader.js. The only place that loads Angular.
- **`web/app/`**, the Angular workspace: `src/main.ts` exports one function, `openScreen`.
- **A `<dialog>` in index.html for each screen**, with our usual title, `.dlg-body` and `.dlg-foot`. It must be in index.html,
  because loader.js gives every dialog its "back to the game" once, at the load (loader.js:688). The body carries
  `data-app`. The title is the page's (`data-t`).

```html
<dialog id="diary" aria-labelledby="diary-title">
  <h2 id="diary-title" data-t>Career diary</h2>
  <div class="dlg-body" id="diary-body" data-app></div>
  <div class="row dlg-foot"><span class="spacer"></span><button id="diary-close" data-t>Close</button></div>
</dialog>
```

**A screen as a tab of a plain dialog.** The Career diary is this case: the tab Careers in Saved games (`2026-12-22-career-diary-design.md`, on `claude/career-diary-design`). The tab's panel carries `data-app`; the dialog stays as it is.
Its design asks for `mountCareers(host, {…}) -> { show(), hide(), destroy() }`. That fits like this:

| The diary's interface | Here |
|---|---|
| `show()` | `open('careers', { host: panel, data })`, from `showSavesTab`; the dialog is open already, and `openModal` then does nothing |
| `hide()`, `destroy()` | `close(panel)`: ends the opening without closing the dialog. `showSavesTab` calls it for every other tab. Showing it again draws it afresh |
| `{ diary, access, openReview, share, … }` | `page.careers`, typed in page.ts; `t`, `tn` and the language come from texts.ts |

As built (F2, `web/appscreens.js`): `open(name, { host, data })`, where a screen with a dialog of its own needs no `host`, and `close(host)`. Both are tested. `showSavesTab('saves')` runs while loader.js is still loading (loader.js:699), so the
screens must be mounted before that line, or the call must do nothing until they are.

**Escape cannot always be held back.** In Chromium, a dialog whose `cancel` event is refused closes all the same at the third Escape in a row (tried; the browser's documentation says so too). So a screen is never asked
before it closes, and what was typed is protected by storing it as it is typed.

**The class `tabs` is taken** in Saved games: `savesTabKeys` (loader.js) answers arrows for anything in `#saves .tabs`. An Angular screen there must not use that class.

A bar button or any other control opens a screen by `data-app-open="diary"` (the dialog's id is the screen's name), which `appscreens.js` listens for on the
document. A screen that needs data for the opening is opened from code with `open()`.

### Opening and closing

```js
// web/appscreens.js (tried as written, but for data-app-open; onFail draws the lines of point 4)
export function mountAppScreens({ main, page, onFail, doc = document }) {   // main(): the address in files.json, as this tab got it
  let load = null, now = null;                          // now: the opening on screen, { dialog, off, ended }
  const end = (it) => { if (it.ended) return; it.ended = true; it.off?.(); if (now === it) now = null; };
  for (const host of doc.querySelectorAll('dialog [data-app]')) {
    const dialog = host.closest('dialog');              // its close comes late: the dialog may be open again by then
    dialog.addEventListener('close', () => { if (!dialog.open && now?.dialog === dialog) end(now); });
  }
  async function open(name, dialog, host, data) {
    const before = now, it = { dialog, off: null, ended: false };
    if (before) end(before);
    now = it;
    openModal(dialog);                                  // modal.js, as every dialog
    if (before && before.dialog !== dialog) before.dialog.close();
    host.replaceChildren();
    host.setAttribute('aria-busy', 'true');
    const mine = load ??= Promise.resolve(main()).then((url) => import(url));
    try {
      const off = await (await mine).openScreen(name, host, page, data);
      if (it.ended) off(); else it.off = off;
    } catch (err) {
      if (load === mine) load = null;                   // the next opening tries again
      if (!it.ended) onFail(err, host);
    }
    if (now === it || !now) host.removeAttribute('aria-busy');
  }
  return { open };
}
```

Each opening cleans up only what is its own. That matters: a dialog's `close` event comes late, and a screen may still be loading when its dialog is
closed and opened again. My first version kept one shared state and tore down the new screen. Tried with this one: closed and reopened while loading, reopened after it
was shown, one closed and another opened at once, one opened over another, closed while loading. Each left exactly the right screen, with its menus in our colours.

```ts
// web/app/src/main.ts
const SCREENS = { diary: () => import('./diary/diary').then((m) => m.Diary) };   // one line per screen (screens.ts)
@Component({ selector: 'cm-theme', template: '', styleUrl: './theme.scss', encapsulation: ViewEncapsulation.None }) class Theme {}
async function start(page) {
  const ref = await createApplication({ providers: [
    { provide: PAGE, useValue: page }, { provide: OverlayContainer, useClass: InScreen },
    { provide: ErrorHandler, useClass: ToPageLog }, { provide: MAT_RIPPLE_GLOBAL_OPTIONS, useValue: { disabled: true } }] });
  createComponent(Theme, { environmentInjector: ref.injector });      // the theme's styles, once, for every screen
  return ref;
}
let app: Promise<ApplicationRef> | null = null;
export async function openScreen(name, host, page, data) {
  app ??= start(page).catch((e) => { app = null; throw e; });         // a start that failed must not fail for the whole visit
  const [ref, screen] = await Promise.all([app, SCREENS[name]()]);
  const el = document.createElement('div'); el.className = 'cm-app';
  const c = createComponent(screen, { environmentInjector: ref.injector });      // no hostElement: see the traps
  const close = () => { ref.injector.get(MatDialog).closeAll(); c.destroy(); unmount(el); el.remove(); };
  mount(el);
  try {
    if (data !== undefined) c.setInput('data', data);
    el.append(c.location.nativeElement); host.append(el);
    ref.attachView(c.hostView); c.changeDetectorRef.detectChanges();
  } catch (e) { close(); throw e; }                                   // a first draw that failed leaves nothing behind
  return close;
}
```

Questions are closed first (`closeAll`): Material counts an open question even when its element is gone, and the next screen's first Escape went to it.
Tried: a start that fails once, a first draw that fails once, and a screen closed with a question or a menu open. Each time the next opening was whole and one Escape closed it.

The theme is part of the JavaScript, so the server has no stylesheet to serve.

Rules:
- **Zoneless**, Angular's default since version 21; `zone.js` is not installed. It would wrap every timer and promise of the
  whole page, and the engine's waits run about 240 times a second.
- **One Angular screen at a time.** Opening another closes the first one's dialog. A plain dialog may open over an Angular one.
- **The state goes when the screen closes.** What must survive (a draft) is stored by a plain module as it is typed.
- **While it loads** the dialog is open with its title and Close; the body is empty. No spinner: the wait is about half a second.
- **An Angular error** goes to `page.log`. Without `ToPageLog` it would only reach the browser's console and never a report.

### Keys, while the game runs beside it

Today `guardKeys()` (`web/keyboard.js:33`) stops every key meant for a dialog at the window, before any element sees
it. That protects the game, and it would also make Material deaf: arrows on tabs did nothing, and Escape in an open
list closed the whole screen. The change:

```js
// in guardKeys, before the pageOwns branch
} else if (e.target instanceof Element && e.target.closest('[data-app]')) {
  if (type === 'keydown') for (const fn of pageKeyListeners) fn(e);       // the screen's own elements get the key too
}
// and once per type, after it: on the way back up it ends at the document; the engine listens on the window
document.addEventListener(type, (e) => {
  if (e.composedPath().some((n) => n instanceof Element && n.hasAttribute('data-app'))) e.stopPropagation();
});
```

`composedPath()`, not `e.target.closest()`: a handler that removes the button it sits on (a row deleted with Enter) leaves a target with no parents, and with
`closest` the game got that key. Tried both ways.

Checked in Chromium, and in WebKit with real key presses (there with `closest`, which only differs in that case):
- Arrows, End, Enter and typing work.
- Escape closes one thing at a time: the menu or question, then the screen. Focus returns to the button it came from.
- When the screen closes, the canvas has the focus. The game receives one stray `keyup` of Escape, as it does today.
- With the real engine and the real game files in Chromium: no key reached the game while a screen was open; they did afterwards.

Keys pressed on the dialog itself (its title, Close, right after opening) are stopped as today. A screen that wants
Left and Right to work right after opening, as Settings does, uses `onPageKey`.

**Touch:** nothing to do. The dialog is modal, so the canvas beneath gets no touches.

### Questions, menus and lists over a screen

An open modal dialog makes everything outside it dead. Material puts its overlays at the end of `<body>`, so they would
show and not react. `InScreen` puts them inside the open screen:

```ts
const mounted: HTMLElement[] = [];                       // the last one is the open screen
export const mount = (el: HTMLElement) => { mounted.push(el); };
export const unmount = (el: HTMLElement) => { mounted.splice(mounted.indexOf(el), 1); };
@Injectable() export class InScreen extends OverlayContainer {
  override getContainerElement(): HTMLElement {
    const at = mounted.at(-1);
    if (at && this._containerElement?.parentElement !== at) { this._containerElement?.remove(); this._containerElement = null!; }
    return super.getContainerElement();
  }
  protected override _createContainer(): void { super._createContainer(); mounted.at(-1)?.append(this._containerElement!); }
}
```

A question inside a screen is Material's dialog with `autoFocus: 'dialog'` (the owner's rule: no control is outlined on
opening) and no animation. The screen itself is never a Material dialog. When a screen **moves**, the browser's own
question boxes (`confirm()`, about 20 places in the page) stay as they are: changing them is a separate decision.

### Memory

The application is kept after the first opening; the screen is not. Test screen in Chromium, JavaScript memory after a
forced clean-up: 3.7 MB before, 6.1 after one close, 6.9 after ten, 7.0 after twenty. Nodes on the page: 1546 after one
close, 1548 after twenty. So there is no leak, and 3 to 4 MB stay. The engine's own memory is 896 MB.

In WebKit on Linux the page's whole process grew over the first ten openings and then levelled off. A plain screen did the
same in the same run (653 MB plain, 654 MB Angular after ten), so that growth is not Angular's. This measure is only good
to tens of MB.

### Traps met

- `createComponent` with `hostElement` skips the component's own tag, so its styles do not apply.
- `.cm-app` (the theme) must be around the component, not on it, or menus and questions come out white.
- Each screen naming the theme as its own style would carry it again: about 2 kB per screen.
- Name `openScreen` survives the build's shortening only because it is exported from the entry file.

## 2. The page's modules, once

An Angular screen imports the page's modules by their address, and the build leaves those imports alone:

```ts
import * as page from '/i18n.js';       // the very module loader.js uses: the same language, the same listeners
```

- `angular.json` lists them in `externalDependencies`. `tsconfig.json` has `"allowJs": true, "checkJs": false, "paths": { "/*": ["../*"] }`,
  so TypeScript reads the types from the page's own files. `declare module '/i18n.js'` does not work.
- **Which may be imported:** only modules loader.js already imports, directly or through another. They are loaded by then, so nothing new is
  fetched and an old tab cannot mix two releases. Today that is 74 modules, among them i18n, early, features, modal, saves, career, ui
  and account. Never loader.js itself.
- **Two tests** hold this: every import starting with `/` in `web/app/src` is in `externalDependencies` and in loader.js's
  import graph; and the build's `browser-stats.json` lists no input from `web/*.js`.
- Before a screen moves, its logic is split from its drawing if they share a file. The logic stays plain. `saves.js`,
  `savedit.js` and `dataset.js` are also the server's, so they never import `i18n.js` or anything of Angular.

What loader.js *creates* cannot be imported (the account, the vault, the sync, the engine's files). It hands one object over:

```ts
// web/app/src/page.ts
export interface Page {
  log(text: string): void;
  toast(text: string, opts?: { ms?: number }): void;
  me(): Me | null;                                        // account.me
  onAccountChange(fn: () => void): void;                  // subscribed once, by a service that turns it into a signal
  access(key: string): { state: 'open' | 'early' | 'locked'; badge: string; locked: string };   // loader.js featureAccess
  signIn(): void;                                         // what the locked line's Sign in does today: account.open()
}
export const PAGE = new InjectionToken<Page>('page');
```

Each screen adds what it needs as a named part (`page.careers`, `page.saves`), typed there. The object is made once, so
anything that changes is a function. What belongs to one opening ("which save") goes in `data`, which a screen that needs it declares as
`data = input.required<…>()`.

**Early access** (skill `early-access`): `lockedHtml()` and `badgeHtml()` return ready HTML. Angular's `[innerHTML]` may strip the
Sign in button and its attribute, so a small `cm-locked` component sets the element's `innerHTML` itself and wires
`[data-early-signin]` to `page.signIn()`. That is safe because `early.js` escapes what it puts in. When the
account changes, the screen reads `access()` again through the signal.

## 3. The build

```
web/app/package.json, package-lock.json   exact versions, no ^
web/app/.npmrc                            legacy-peer-deps=true
web/app/angular.json, tsconfig.json
web/app/src/main.ts, page.ts, texts.ts, in-screen.ts, screens.ts, theme.scss, locked.ts, ask.ts
web/app/src/<screen>/…                    one folder per screen
web/app/dist/, dist-check/                the output; git-ignored, as are web/app/node_modules/ and web/app/.angular/
web/build-app.mjs                         npm ci when the lock changed, then ng build
```

- **Versions:** `@angular/*` 22.3.4 (core, common, compiler, compiler-cli, platform-browser, forms, cdk, material), `@angular/cli` and
  `@angular/build` 22.3.2, `rxjs` 7.8.2, `typescript` 6.0.3 (Angular 22 takes 6.0 only, not 7), `vitest` 4.1.12, `jsdom` 31.3.0.
- **`.npmrc` is needed:** with vitest in the list, npm 10.9.9 stops with "Cannot read properties of null (reading 'edgesOut')" without it.
- **Node:** 22.22.3 or later in 22, 24.15 or later in 24, or 26 and up. `build-app.mjs` checks first and says which one it
  found. The owner's Mac has to be checked once, since `web/deploy/release.sh` stages there.
- **Install scripts stay off** (`npm ci --ignore-scripts`), as stage.mjs does already. The build works without them.
- **angular.json** (`@angular/build:application`): `browser: src/main.ts`, `index: false`, `outputPath: { base: dist, browser: "" }`,
  `outputHashing: all`, `namedChunks`, `statsJson`, `extractLicenses`, no source maps, SCSS inline styles. Two more configurations: `test` empties
  `externalDependencies`, so component tests can load the page's modules; `check` swaps `screens.ts` for `screens.check.ts`, which adds the sample screen of point 10, and writes to
  `dist-check/`. The sample never reaches players.
- **Measured here:** `npm ci` 7 s with a warm cache and 24 s the first time; build 4 to 5 s; 290 MB of `node_modules`. The same file names (they are
  hashes of the contents) came out twice in a row, and from other folders.
- **Who builds:** `stage.mjs`'s command line calls `build-app.mjs` before staging, so `cloud-deploy.sh` and `release.sh` need no change. The
  exported `stage()` only copies `web/app/dist` and builds nothing, so `stage.test.js` stays as fast as now. Without a built app the command stops, as it does
  without the Asyncify engine; `--no-app` stages without it on purpose.
- **Licences:** Angular, Material, CDK, Vitest and jsdom are MIT; RxJS and TypeScript are Apache-2.0. All may be used with our GPL-3.0-only.
  The build writes `3rdpartylicenses.txt` (19 kB); the server serves it at `/app/3rdpartylicenses.txt`.
- **Not built:** the server starts, files.json says `app: null`, and `npm test` passes, because nothing under `web/test/*.test.js` needs
  the app. Opening an Angular screen then shows the "did not load" line of point 4, and the log says `web/app is not built: node web/build-app.mjs`.
- **While developing:** `npx ng build --watch` in `web/app`, the server as usual, reload the page. The server reads the folder's list at each
  files.json, so it needs no restart.

## 4. Releases

- **Names carry a hash of the contents**, so a file under one name never changes. The server serves `/app/<name>.js` from `web/app/dist`,
  only names in that folder's list, as `immutable`, with the `.br` beside it. Anything else under `/app/` is a 404 with `no-cache`.
- **stage.mjs** copies the folder through its own `put`, so the files and their `.br` are on its list of what stays, and older hashed names go with the clean-up it already does. It compresses them at brotli quality 11 (the other files use 5). The files are small, and it saves
  about 9% (77.0 to 70.2 kB for main).
- **files.json** gets `app`: the address of the one `main-*.js`, or null. The tab uses the value it got at its own start, so it always asks for its own
  release's files. A list of its own, `appFiles`, names all of them; they do **not** join `shell` (next line but one).
- **`releaseOf`** (server.mjs:128) also takes the app's file names, so a deploy that changes only a screen is a new release.
  `playVersionOf` does not, so running online games stay joinable.
- **Offline.** The page's own files are copied by `keepCopy` (loader.js), which also runs at the start box, from the error box and from a blocked start. The app's files are a **step of their own**,
  `keepAppFiles`, not a part of it and not tied to `withEngine`. They are fetched (about 100 kB) without being run. Without this, a screen the player had never opened would not open offline, and once Saved games moves,
  that would take away something players have today.

  **When.** Once a visit, and only after a game is there: a new game is done (loader.js:217, `visit.newGameDone()`) or a save has loaded (loader.js:222, `loadDoneStep`), then `COPY_AFTER_MS` (15 s) later. So never after an error box, a blocked start
  or in the game's first menu. Before each file (one by one) it waits, a second at a time, until `visit.currentStep` is `in the game` and none of these holds: `storing`, `syncing`, `crumbs.saving()`, a save being loaded
  (`loadingSave` in breadcrumb.js:181, which F4 has to hand out). A file already on its way is let finish. A failure is logged and changes nothing else.

  **Not with data saving on:** when `navigator.connection?.saveData` is true, nothing is fetched in the background. A screen still loads when the player opens it.
  **Only Chrome, Edge and their relatives tell the page.** Safari (every iPhone and iPad) and Firefox do not (MDN's compatibility data). There the page cannot know, and *my call* is to fetch: it is about 100 kB,
  after a start that downloads the whole game.

  **A new release must not lose the app's files** (they would go when `tidy()` removes the older copy). None of this uses the connection:
  1. Before the pointer moves, `keepCopyNow` takes every file of `appFiles` that an older release's copy holds into the new one. The name says the contents, and most releases change no screen.
  2. If some are still missing, and the copy in use has all of its own (its kept files.json, `appFiles`), the pointer stays there. The older copy is whole and works. `keepAppFiles` moves it, once it has fetched the rest.
     Only while the older copy can still start the game: when one of its game files is not in the new release's list, the start has removed it, so the pointer moves at once and the screens' files follow (C317).
  3. When the player opens a screen, `appscreens.js` puts the files it used into the release's copy, from the browser's own cache.

  *With data saving on*, `keepAppFiles` fetches nothing, so rule 2 alone would hold the player on an old release's copy for ever. So when its moment comes it moves the pointer without the missing files, and rule 3 brings back the screens the player opens. The price: with data saving on,
  after a release that changed a screen, that screen opens offline only after it was opened once.
- **`sw.js`:** a file under `/app/` comes from any kept release first, then the network. That is safe because the name says the contents:

```js
if (/^\/app\/[\w.-]+\.js$/.test(url.pathname)) {
  e.respondWith(caches.match(e.request, { ignoreVary: true }).catch(() => null).then((r) => r ?? fetch(e.request))); return;
}
```

- **An old tab after a deploy** asks for a file the server no longer has. If the tab's release was kept, the worker still has it:
  `tidy()` keeps the release of every open tab. If not, the import fails and the body shows a line. `appscreens.js` asks `/version.json` and picks one of:

| Case | The line (working text; ten languages) |
|---|---|
| The server has another release | "The site has a newer version, and this screen needs it. Close this and press New version at the top: your saves are stored first." The button (`#update`) is shown |
| No answer, or the same release | "This page could not be loaded. Try again." with a button that opens it again (the Career diary's wording) |
| The browser cannot read the code (a `SyntaxError`) | "This screen needs a newer browser. The game works as before." |

  `#update` does nothing before the engine runs today: its click is set in the set-up after the start (loader.js:2335). F4 gives it a plain reload from the page's own start, which that set-up then replaces, so the line is also
  true at the start box.

  The page never reloads by itself. Opening again after a failure works: tried in Chromium for the main file and for a screen's file.
  Safari is not tried; if it remembers a failed import, only a reload helps, and slice F4 finds out.
- **Engine guard:** `engine-guard.sh` already lets `web/` through, so a change in `web/app/` never asks for an engine build. The preview and `--promote` need nothing: the
  app is in the image.

## 5. Languages

The ten tables and their strict test stay the one source. Angular's own translation system is not used.

```ts
// web/app/src/texts.ts
const drawn = signal(0);
page.onLanguage(() => drawn.update((n) => n + 1));
export const t = (english: string, vars?: Record<string, unknown>) => { drawn(); return page.t(english, vars); };
export const tn = (n: number, forms: { one: string; other: string }, vars?: Record<string, unknown>) => { drawn(); return page.tn(n, forms, vars); };
```

A template writes `{{ t('Save') }}` and `{{ tn(n, { one: '{n} season', other: '{n} seasons' }) }}`. A language change redraws it at once and keeps
what the player typed (tried: German with a half-filled form).

- **Finding the English:** `web/test/i18n-strings.mjs` reads only `web/*.js` today. `pageStrings` and `pagePlurals` also read
  `web/app/src/**/*.ts` and `.html`, except `*.spec.ts`. The present patterns found every text and plural of the test screens, unchanged.
- **Two writing rules** follow from those patterns: a text is a plain quoted string in the call (`t(name)` finds nothing), and no HTML entities inside it.
- **No English beside `t`:** a new test fails when a template has letters between tags, or in `aria-label`, `title`, `placeholder`, `alt` or `label`,
  outside `{{ }}` or a binding. The sweep `i18n-check.mjs` opens the screen as well.
- `data-raw` marks names and other data from a save, as today.
- A computed value that calls `t` is a `computed()` or a function, never a constant made once, or it stays in the first language.
- Material parts that carry English of their own (paginator, sort header) are not used.

## 6. The look

`theme.scss` sets Material's variables from ours, on `.cm-app`, so `:root` in index.html stays the one place for colours.

```scss
.cm-app {
  @include mat.theme((color: (theme-type: dark, primary: mat.$green-palette),
    typography: (plain-family: inherit, brand-family: inherit, regular-weight: 400, medium-weight: 600, bold-weight: 650), density: -2), $overrides: (…));
}
```

| Material | Ours |
|---|---|
| primary, secondary, tertiary / on-… | `--accent` / `--accent-ink` |
| surface, surface-container, -low, -high | `--panel` |
| surface-variant, surface-container-highest | `--raised` |
| surface-bright, every …-container of a colour, inverse-surface | `--raised-hi` |
| background, surface-dim, surface-container-lowest | `--bg` |
| on-surface, on-background, on-…-container | `--text` |
| on-surface-variant | `--muted` |
| outline / outline-variant | `--line-hi` / `--line` |
| error / on-error | `--bad` / `--bg` |
| surface-tint | `transparent` |
| corners: extra-small, small and full, medium and large, extra-large | `--r-sm`, `--r`, `--r-lg`, `--r-xl` |

- **Used:** tabs, menu, dialog (questions only).
- **Not used, ours instead:** buttons, text fields, lists to choose from, checkboxes, tables, tooltips (`title`), messages (`toast`), icons (our SVGs). Also no
  Material form field, paginator, sort header or ripple. A screen that needs another part says so in its design, with its size.
- **Forms:** Angular's reactive forms on our own fields. Fields are 16 px, so an iPhone does not zoom in.
- **Dark only**, as the page: `theme-type: dark`. **No request to Google:** no web fonts, no icon font. A test looks for `fonts.g` and `Material Icons` in the output.
- **Movement:** ripples off, tab and question animations 0 ms, and everything off under `prefers-reduced-motion`.
- **Touch:** tabs and menu rows are 44 px high where the pointer is a finger (tabs measured: 44).
- **Contrast**, worked out from our colours: text 14.6, muted text 6.7 on a panel and 6.0 on a raised part, the green button's text 7.3,
  the tab line and focus ring 6.7. All above the usual minimum (4.5 for text, 3 for lines).
- **Focus rings** are the page's 2 px accent outline. F2 checks it on a tab, where Material draws a shade instead.
- **To polish in F2:** a tab under the mouse has a square shade; a question's title is set a little wide and lighter than our titles.

## 7. Checks

- **Component tests:** Vitest through `@angular/build:unit-test`, `*.spec.ts` beside the code, `npx ng test` in `web/app`. Tried: a test that draws the
  screen with the page's real `i18n.js`, 6 s with its build.
- **Browser checks** find things as today, by id. A moved control keeps its id. A Material tab takes one (`<mat-tab id="…">` puts it on the tab itself). Ids that
  Material makes up (`mat-mdc-dialog-0`) are never used in a check.
- A check that looked straight after a click must wait for the element now, since drawing comes a moment later.
- **New `web/test/app-check.mjs`**, in Chromium with the stand-in engine:
  - nothing from `/app/` is fetched before a game has been loaded or made, nor in the first 15 s after that, unless a screen is opened (this is the "game starts no slower" rule);
  - a key whose handler removes its own button does not reach the game;
  - focus on opening; arrows; Escape one step at a time; focus back; no key to the game;
  - close and open again quickly; a start and a first draw that fail once; a screen closed by the page with a question open, then one Escape; the language changed while open; ten openings leave the same number of elements (within 20);
  - a 404 for the main file and for a screen's file: the right line, and opening again works;
  - offline from the kept copy; also after a new release where only the start box was seen, with the same screen files and with changed ones;
  - no background fetch with data saving on, while a save is loaded or written, while a new game is made, nor after an error box.
- The site of the checks (`demo-site.mjs`) uses the built app. A check that needs it and finds none stops with "build it: node web/build-app.mjs".
- **CI** (`.github/workflows/web.yml`): a job "Angular" runs install, component tests, build, the size test and the tests of the output (`web/test/app-build.mjs`: no page module bundled, no request to Google). `npm test` never needs a build. Each browser group whose checks open an
  Angular screen builds the app itself, rather than waiting for that job. **Estimate**, from the times measured here: about 1 minute for the new job and 20 to 40 s more per
  group. The groups run side by side, so the whole run grows by less than a minute.

## 8. The measurements

**How.** The page of 22 December (a copy, outside the repository) with the stand-in engine. A test screen with a tab group, a 24-row table with a
menu per row, a form and a question. Chromium at phone size with the processor slowed four times; medians of five fresh visits. This is a stand-in for a mid-range phone, not one.

**Size**, in kB of brotli (quality 11; the live site's own compression today is a little weaker). Today's index.html and its 75 modules are 438, and one language 77 more.

| | First opening | Of it: shared by all screens | A second screen |
|---|---|---|---|
| **The pick** | **106.2** | 88.2 | **9.5** |
| All Material | 136.2 | 98.7 | 9.2 |
| Tabs only | 77.9 | | |
| As Angular Elements (all Material) | 133.5 | | |
| Our present way | 1.3 | | |

With only one screen in the build, the pick is 101.1 in all, and the Material parts sit in that screen's own file (31.9). The split into shared and own code only means something from the second screen on.

What each part adds to bare Angular (30.4) when it is alone; parts share code, so these do not add up: button 14.6, reactive forms 14.8, checkbox 16.0,
table 23.6, tooltip 26.7, dialog 27.1, form field 33.6, tabs 33.6, menu 34.8, select 59.6.

**Time from the click to the screen drawn**, in ms:

| | First (range) | Again | Another screen, first time | Change of tab | Longest stop |
|---|---|---|---|---|---|
| **The pick** | **447** (420–468) | **106** | 140 | 85 | 257 |
| All Material | 662 (633–775) | 179 | 142 | 114 | 454 |
| All Material, slowed six times | 1016 | 278 | | | 686 |
| Tabs only | 416 | 105 | | | 264 |
| As Angular Elements | 716 | 183 | | | |
| Our present way | 95 | 35 | | 38 | none |
| Today's Settings, for comparison | 80–103 | | | | |
| **The pick on slow mobile data** (1.6 Mbit/s) | **1592** | 114 | 356 | | 276 |

"Longest stop" is how long the page cannot do anything else. The game and its sound share that thread. The pick's numbers are of its final form; an earlier build of it gave 481 ms for the first opening and 312 for the
longest stop, so read them as give or take a tenth. "Another screen" is from that earlier build.

**Safari's engine** (WebKitGTK 2.52.6 on Linux, not slowed, all Material): first 412 to 418 ms, again about 150. Overlays and keys right. Memory: point 1.
**With the real engine and game files** (Chromium, not slowed): opened in 398 ms.

**Not measured:** a real iPhone or Android phone; whether the sound audibly breaks at the first opening; the effect on upkeep, which is the reason for the move.

### The budget

| | Limit | Held by |
|---|---|---|
| Anything from `/app/` fetched before a game is loaded or made, or run before a screen is opened (unless the player opens one) | 0 | `app-check.mjs`, CI |
| First opening: shared code and the screen | 125 kB | size test, CI |
| Shared code alone, from the second screen on | 100 kB (was 95, see below) | size test, CI |
| A screen's own files, from the second screen on | what the plain code it replaces weighs (brotli) + 25 kB; a new screen: 25 kB | size test, CI |
| Elements left after ten openings | +20 | `app-check.mjs`, CI |
| First opening, slowed four times | 600 ms | the author, `web/test/app-measure.mjs` |
| Opening again, slowed four times | 200 ms | the same |
| Longest stop, slowed four times | 400 ms | the same |
| On the owner's iPhone, on the preview, with a game running | opens, no reload, the game goes on after ten openings | the owner, before each screen goes live |

Times are not a CI gate, because CI machines differ too much from run to run. The author runs the script with today's Settings in the same run and gives both numbers in the handoff.

**The first opening is at its limit, not proven within 600 ms** (23 December 2026; taken so for the preview by the orchestrator). The sample screen's medians on one machine that day went from 565 to 855 ms, the last two runs of nine visits
gave 628 each, and the code of the day before measured the same beside it. The longest stop is within its 400 ms since the page gets a turn before a screen is made and before it is drawn: 332 ms on average in five runs, 438 without.

**When a screen misses it:** it is not merged. First its Material parts are swapped for ours (the table above says what each costs), then its rare parts are loaded on demand. If it
still misses, the screen stays plain. The limit is only raised by the owner.

The shared limit was 95 kB. It was raised to 100 for the preview by the orchestrator on 23 December 2026; the owner confirms it before the main site. The diary uses Material's menu and dialog but not its tabs, so the build
splits the shared code into two files, which compress worse than one: 97.4 kB. The first opening, which a player feels, keeps its 125 kB. If the owner says no, 95 comes back and the diary has to fit.

**After the diary, the owner decides**, with: the diary's numbers against this table; the iPhone test; the share of players on browsers too old for it; and the builder's and reviewer's
plain answer to "was this easier to write and check than a plain screen?". If the answer is no, the diary stays, or is rewritten plainly, and nothing else moves.

## 9. The order after the diary

One screen at a time, each live before the next begins. My order puts Settings before Saved games, because a mistake there costs a setting, not a career.

| | Drawing that moves (lines today) | Stays plain | Risk | Checks |
|---|---|---|---|---|
| 1. **Settings** | settings.js 261, backgrounds.js 305 (its panel) | gameoptions.js, bgpics.js, settings.txt, the account | Low. The Account view (account.js, 1,120 lines: sign-in, payments) is in the same dialog and **stays plain**: only the Options, Patches and Backgrounds panels move | settings, backgrounds, early, cloud |
| 2. **Saved games** | the drawing in saves.js 849; setspanel.js 261, tactics.js 167, userfiles.js 224 | the rest of saves.js, datasets.js, pcsave.js, vault.js, the syncs | High: delete, restore, upload, cloud states. saves.js is the server's too, so drawing and logic are split first, as a branch of its own with no visible change | page, userfiles, review, cloud, editor (data sets), move |
| 3. **Online** | onlineui.js 1,086 | online.js 1,035, phonehost.js | High: changes while a game is live, with friends in it. The invite card and the bar's parts lie outside the window and stay plain | online, phonehost, invitecard, online*.test.js |
| 4. **Squad Hub** | editor.js 1,436, ownclub.js 410, scout.js 104, shortlist.js 163, gamecolours.js 49 | savedit.js, dataset.js, clubgen.js | High: the biggest, long tables, writes saves. Goes tab by tab, the Scout first | editor, ownclub, scout, early |

All of them also: focus, i18n, `screens.mjs`, app-check.

**Never moves:** loader.js's start and the engine; the start box and the bar; vault.js, disk.js, the save store and the syncs; savedit.js, dataset.js, career.js; online.js; sw.js; layout.js,
touch.js, keyboard.js; i18n.js and the tables; statistics and reports. The start box and the bar are on screen before the game, so Angular there would slow the start.

### Proof that nothing was lost

For each screen, before any code:
1. **A list**, `docs/web-port/screens/<screen>.md`, written from the present code: one row for each thing the screen shows or does: its id, its text, when it shows (signed out,
   free, Squad Player, Club Legend, early or locked, phone, no connection, a game running), what it does, its keys, and the check that proves it.
2. **A row with no check gets one**, against the present screen, on a branch merged first.
3. **A dump**: `web/test/screen-dump.mjs <screen>` opens the screen in each of those states and writes every visible control: id, role, name, text, enabled or not. Run before and after the move; the two must be the same.
   A difference is a finding, or the owner's decision.
4. The checks of the table above pass, changed only to wait for an element. A changed expectation is listed in the handoff.
5. `screens.mjs` before and after, in English and German, laptop and phone, side by side for the owner.
6. The preview first, admins only. The old drawing code is deleted in the same branch, so there are never two versions of a screen. Going back is a revert.

**Before screen 1:** the number of players on browsers older than Angular 22's limit. The statistics keep each counted player's last browser with its main version (stats.mjs `browserOf`), so this can be looked up. If it is not close to none, the screen waits, or we find out whether a lower build target (`.browserslistrc`) really works on
those browsers.

## 10. The slices of the foundation

| | What | Files |
|---|---|---|
| **F1. Build and serve** | The workspace, with the sample screen in the `check` build only; build-app.mjs; `/app/`, `app` and `appFiles` in files.json (never in `shell`: a test says so), `releaseOf`; staging; the CI job; the import test (`app.test.js`, reads the source) and the output tests (`app-build.mjs`, need a build) | new `web/app/**`, `web/build-app.mjs`, `web/test/app.test.js`, `web/test/app-build.mjs`; `web/server.mjs`, `web/deploy/stage.mjs`, `web/test/stage.test.js`, `web/test/demo-site.mjs`, `.gitignore`, `.github/workflows/web.yml`, `web/README.md`, `web/deploy/README.md` |
| **F2. A screen in the page** | appscreens.js, the keys, overlays, the `Page` object, the theme, texts.ts, `cm-locked`, the question component; app-check without its failure and offline parts | new `web/appscreens.js` (also in `PAGE_FILES`), `web/test/app-check.mjs`; `web/keyboard.js`, `web/loader.js`, `web/index.html`, `web/app/src/*`, `web/test/focus-check.mjs` |
| **F3. Languages** | The wider search, the "no bare English" test | `web/test/i18n-strings.mjs`, `web/test/i18n.test.js`, `.claude/skills/web-languages/SKILL.md` |
| **F4. Old tabs and offline** | sw.js, `keepAppFiles` and what a new release keeps, `#update` before the engine, the three lines and their translations, their checks; a failed import in Safari's engine | `web/sw.js`, `web/loader.js`, `web/breadcrumb.js`, `web/appscreens.js`, `web/i18n-*.js`, `web/test/app-check.mjs` |
| **F5. Budget** | the size test, app-measure.mjs, the skill's list of checks | new `web/test/app-size.mjs`, `web/test/app-measure.mjs`; `.github/workflows/web.yml`, `.claude/skills/web-checks/SKILL.md` |

F1, then F2, then F3, F4 and F5 in any order. Each is a reviewed branch. Players notice none of them: the build they get has no screen yet. Until F4, `onFail` only writes to the log. Because F2 changes who gets the keys, it runs page-check, focus-check, editor-check and online-check as well.

**The sample screen** has a tab group, a table with a row menu, a form and a question: what app-check needs. app-check serves `dist-check/` (`createApp` takes the folder as `appDir`) and adds two dialogs and
their `data-app-open` buttons to index.html on its way to the browser, before loader.js runs, so they are wired like real ones and the page needs no hook for tests. The sample's folder, `web/app/src/sample/`, is left out of the
language search. Until the diary's first slice there is no screen to measure in the real build, so the size test measures `dist-check/`. With that slice the sample goes, and app-check and the size test move to the diary.

**What the diary's builder needs first:** F1, F2 and F3. They then add a line in `SCREENS`, a folder `web/app/src/careers/`, a tab and its panel in index.html, `page.careers`, the key in `features.js`, and the texts in ten languages.
F4 before the diary goes to the preview; F5 before the owner's decision. The diary is the tab Careers in Saved games; its own slices
S4 (screens) and S6 (joined up) are where this happens, and `page.careers` carries its interface.

## My calls, for the owner or the orchestrator to check

1. Decide after the diary, not now, whether anything else moves.
2. Settings moves before Saved games.
3. Only tabs, menus and questions come from Material; everything else keeps our own look and code.
4. The Account view (sign-in, payments) stays plain.
5. A moved screen keeps the browser's question boxes.
6. The budget's numbers.
7. The licences are served as a file and not linked from Help.
8. The built files are not committed to git.
9. On an iPhone, an iPad or Firefox, which don't tell the page about data saving, Angular's files are fetched in the background all the same (point 4).
10. Opening a second Angular screen closes the first.

## Open

- **How many players use a browser older than about November 2023?** The admin statistics hold it (browser and main version per counted player). It blocks moving existing screens, not the foundation or the diary.
- **The iPhone test** on the preview, with the diary.
