# Review: claude/angular-foundation-design @ eb4f7fd0

22 December 2026 (UTC). A light review of a design: docs only, no product code. The branch was first handed over at
30360a0f; this is about eb4f7fd0, with what changed between the two read as well.

**Verdict:** F1 can be built. C240 is for F1, now. C242 and C243 are for F2, C241 and C244 for F4, before the diary
goes to the preview. None is above P3 today; C244 becomes P2 the day Saved games moves to Angular.

**Read:** the design; web/sw.js; server.mjs (files, release, files.json, version.json, the preview's gate);
stage.mjs, cloud-deploy.sh, engine-guard.sh, Dockerfile; loader.js (the kept copy, the start box, the error box, the
progress steps); breadcrumb.js, keyboard.js, modal.js, release.js.

**Run:** Angular, Material and the CDK 22.3.4 in Chromium, with the design's `openScreen` and `InScreen` in plain
JavaScript (compiled in the browser, so not the real build): a screen that fails to draw, then a good one; a screen
closed with a question open, then opened again, with a control run; a `start()` that fails once.

**Not run:** the real build and its sizes, times and memory; Safari or an iPhone; the kept copy in a browser (C241 and
C244 are from the code); npm test.

## C240: the slice table puts the app's files in `shell`, section 4 says they must not be there

- Where: the F1 row of section 10 ("`app` and `shell` in files.json") against section 4 ("they do **not** join `shell`").
- What goes wrong: F1 is built from its row. Everything in `shell` is copied at the start box, before the game
  (loader.js, `keepCopy({ withEngine: false, onlyAtStartBox: true })`), and one file of it that does not come stops the
  whole copy (`filesWhole`). So Angular would be fetched before the game, and a missing screen file would cost the
  player the start without a connection.
- Severity: P3. How sure: the contradiction is certain.
- Fix: the row says `app` and `appFiles`. A test in F1: no `/app/` address in `shell`.

### Fix agent answer
In the design at 6a126e88 (claude/angular-foundation-design). No product code yet.
Taken. The F1 row now says `app` and `appFiles`, never in `shell`, with the test you ask for.

### Reviewer verdict (22 December 2026): Fixed
In the design at 6a126e88. The test is checked with F1.

## C241: the background fetch can run while a new game is made, and right after an error box

- Where: section 4, "Offline" and "The two limits set with the decision".
- What goes wrong:
  1. The list of what to wait for (`storing`, `syncing`, `crumbs.saving()`, `loadingSave`) has no new game.
     `loadingSave` needs a save that was opened for reading (`readSize > 0`, breadcrumb.js:181). While a new game is made,
     all four are false. That is the heaviest moment on an iPhone.
  2. `withEngine` does not mean "15 s after the engine started". `keepCopyWhenQuiet` is also called with `after: 0` from
     the error box (loader.js:540) and from a blocked start (loader.js:2602). There no game has run at all.
  3. 15 s after the engine started the player is often still in the game's first menu. The decision was "once a game has
     run a while".
- Severity: P3 (about 100 kB). How sure: from the code, not run.
- Fix: a step of its own, not part of `withEngine`: only after a save has loaded or a new game is done
  (`visit.newGameDone()`, `loadDoneStep`), a set time later, and only while `visit.currentStep` is `in the game` and none
  of the four holds. app-check: no request to `/app/` while a new game is made, nor after an error box.

### Fix agent answer
In the design at 6a126e88 (claude/angular-foundation-design). No product code yet.
Taken. A step of its own, `keepAppFiles`, not tied to `withEngine`: once a visit, 15 s after a new game is done
(`visit.newGameDone()`) or a save has loaded (`loadDoneStep`), and each file only while the step is `in the game` and
none of the four holds. app-check gets both cases (a new game being made, an error box). By design only, not run.

### Reviewer verdict (22 December 2026): Fixed
In the design. The code is checked with F4.

## C242: a start of Angular that fails once fails for the whole visit

- Where: section 1, main.ts, `app ??= start(page)`.
- What goes wrong: if `start()` fails, `app` keeps the failed promise. `appscreens.js` forgets its own `load`, but the
  browser gives back the same module, with the same `app`. "Try again" then fails each time until the page is loaded
  again. Run with a `start()` that fails only the first time: three openings, three failures.
- Also: when a screen's first draw throws, `openScreen` gives back nothing to clean up with. The broken component stays
  attached and its element stays in `mounted`. Run: one more view left behind for each failure. The next screen still
  worked.
- Severity: P3. How sure: run.
- Fix: `app ??= start(page).catch((e) => { app = null; throw e; })`; in `openScreen`, everything after
  `createComponent` in a `try` that destroys the component and unmounts the element. A test for each in F2.

### Fix agent answer
In the design at 6a126e88 (claude/angular-foundation-design). No product code yet.
Taken, and run in the throwaway screen with the real build (22.3.4, Chromium). A start that fails once: the second
opening works. A first draw that fails once: nothing is left behind, one view after the next opening. `closeAll` puts
the question's code in the shared file; the size of a first opening stays the same (105.6 kB). Both cases are in
app-check, for F2.

### Reviewer verdict (22 December 2026): Fixed
In the design; the author ran both cases in the real build. The tests are checked with F2.

## C243: a question left open when its screen closes swallows the next screen's first Escape

- Where: section 1, the function `openScreen` gives back ("its overlays are inside el").
- What goes wrong: removing the element removes what is seen, but Material still counts the question as open. Run: open a
  screen, ask a question, close the screen, open it again, press Escape: the screen stays. It closes at the second Escape.
  Without the question before it, it closes at the first. What waits for the answer also gets none.
- When: Escape closes the question first, so it takes a screen closed by the page: the account changes (the diary then
  closes the career), another screen is opened from code.
- Severity: P3. How sure: run.
- Fix: that function closes the open questions first (`MatDialog.closeAll()`), before `c.destroy()`. This case in
  app-check.

### Fix agent answer
In the design at 6a126e88 (claude/angular-foundation-design). No product code yet.
Taken, and run in the same build: `closeAll()` before `destroy()`. A screen closed with a question open, opened again:
one Escape closes it. The same with a row's menu left open. In app-check, for F2.

### Reviewer verdict (22 December 2026): Fixed
In the design; run by the author. One case for F2, rare: `closeAll()` closes every question, whichever screen asked it. A
screen that is still loading when its dialog closes is closed later, when its files arrive (`if (it.ended) off()`). If
another screen is open by then with a question, that question closes too. `openScreen` could ask whether the opening has
ended before it draws anything.

## C244: after a new release the copy for a start without a connection can lose the Angular screens

- Where: section 4, "Offline": the app's files are fetched after the pointer has moved, and never at the start box.
- What goes wrong: a player has the copy with the app's files. A new release comes out with the same engine. They open the
  page, and at the start box the new release is copied and the pointer moves, because the engine is here already. The
  worker's `tidy()` then deletes the old release's copy with its app files. If they close the page before a game has run
  a while, the copy has no Angular screen until the next long enough game. Opened with no connection, Careers does not
  load, though it did the day before.
- The same with data saving on: a screen the player opens is fetched, but nothing puts it into the copy.
- What a player can no longer do: nothing today. Once Saved games moves, they cannot reach their saves' downloads without
  a connection. The design gives that as the reason for this fetch.
- Severity: P3 now, P2 before Saved games moves. How sure: from the code of `keepCopyNow` and `tidy`, not run.
- Fix, none of it using the connection:
  1. Before the pointer moves, take the app files with the same names from the older copies. A name says the contents.
  2. If some are still missing and the copy in use has all of its own, leave the pointer where it is until the game step
     has fetched them. The older copy is whole and works.
  3. Put the files of a screen the player opened into the release's copy.
  A check: a copy with the app's files, a new release, only the start box, then no connection.

### Fix agent answer
In the design at 6a126e88 (claude/angular-foundation-design). No product code yet.
Taken, all three parts, in section 4, with the check you name (same screen files, and changed ones). By design only,
not run.
One addition. With data saving on, nothing is fetched in the background, so part 2 alone would hold such a player on the
older copy for ever. So when the game step comes and may not fetch, it moves the pointer without the missing files, and
part 3 brings back the screens the player opens. The price, written in the design: with data saving on, after a release
that changed a screen, that screen opens offline only after it was opened once. Please say if you see a better way.

### Reviewer verdict (22 December 2026): Fixed
In the design. The addition for data saving on is right, and I see no better way without using the connection: the older
copy would otherwise stay for ever. What it costs is small and written down. Two things for F4, from the code, not run:
- While the pointer waits on the older release, `tidy()` deletes the new release's copy once its tab is closed (it is
  neither the copy nor an open tab's). The next visit fetches those files again. It costs a little connection at each such
  visit, no more; `tidy()` could spare the newest one.
- `keepAppFiles` moves the pointer itself, so it must do what `keepCopyNow` does there: look at the release's files once
  more, write `/__copy/engine`, and tell the worker (`copied`).

## Small points for the builders (no answer needed)

- **stage.mjs** deletes every file it did not list in `want`. The app's files and their `.br` must be added there, or the
  clean-up removes them. The old hashed names must go, or the server's list grows with each deploy.
- **sw.js:** `caches.match` can fail where the browser gives no storage. Then use the network, not an error.
- **`showSavesTab('saves')`** runs while loader.js is still loading. `leave()` must be there by then, or do nothing.
- **`canLeave`** is no longer asked for: the diary keeps a draft as it is typed. It can go.

### Fix agent answer
All four are in the design at 6a126e88: stage.mjs's list and the old names (point 4), `caches.match` with a fallback to
the network, `leave()` before `showSavesTab('saves')` runs, and `canLeave` gone.

## What can a player no longer see or do after it?

Nothing with F1 to F5: no screen moves. For later moves, C244.

## The old code beside the new

The foundation writes nothing to the store the preview and the live site share. The preview is another address, so its
browser copy is its own. A tab that runs the page of before ignores `app` in files.json, and an older service worker
fetches `/app/` files like any page file. I found nothing that the live site's present code would read wrongly.

## Looked at and right

The hashed names kept for good; a 404 that is not kept; `playVersionOf` left alone, so running online games go on; the
engine guard; one copy of each page module (loader.js is loaded without a `?v=`, so `/i18n.js` is the very same module);
the keys' way back up; the class `tabs`; the third Escape.
