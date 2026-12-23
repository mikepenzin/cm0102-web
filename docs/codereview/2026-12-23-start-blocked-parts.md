# Review: claude/start-blocked-parts @ a36eebdb

Date: 23 December 2026, UTC. Base: main 7989f6cc.

**Verdict: the change does what it says and breaks nothing; two findings to answer first.** C272 is three lines of the
same kind. C273 is on the live site today, and this branch lets more players reach it.

Read: the three files of the branch; every use of `indexedDB`, `navigator.serviceWorker`, `caches`, `localStorage` and
`sessionStorage` in `web/`; `getDB` in the engine script the live site serves (`/engine/cm0102_recomp.js`).

Run, on the branch and on main side by side:
- The page with `indexedDB`, with `navigator.serviceWorker`, and with all five refused at once: main stops in each, the
  branch starts in each, and its windows open without a page error.
- The same at an old address during a move (C272).
- Chromium with its own setting "block site data" on, not a stand-in for it (C272, C273).
- A save made in the game while the storage is refused (C273).
- Unit tests: 1,372, of them 1,365 pass, 7 skipped. tour-check: all ok.

Not run: Firefox and Safari; the real engine in a browser (its `getDB` was read: a missing `indexedDB` gives an error to the
page, which starts without the folder, as the branch says). GitHub shows no CI run for this branch.

## C272: At the old address the page still does not start where the browser refuses its data

Where: `web/loader.js:432` and `:435` (`moveStep`, `localStorage.getItem` with no `try`); `:393` for a new Home Screen icon;
`:414` after a move; `:480` for `sessionStorage`.

What goes wrong: a player with site data blocked opens https://cm0102-web.fly.dev. A move is on there (`/files.json`
today: from 2026-11-29, stops 2027-11-29), so the start runs `moveStep`, and line 432 throws: "The page did not start. Failed
to read the 'localStorage' property from 'Window': Access is denied for this document." No start box, and no card that names
the new address either.

Shown: Chromium with its own setting, on the stand-in site with a move that began three days ago: no start box, on this branch
and on main. The same with only `localStorage` refused. At the usual address both start.

Severity: P3. Live today, not made by this branch. Few players, but for them it is the whole game, and it is the case this
branch is about.

How sure: certain.

Fix: read these through a function with a `try` that gives null (as `browserStorage` in `online.js`). A case in tour-check
with `startDemoSite({ move: { start } })` and `localStorage` refused.

## C273: "Saved in this browser" is shown when nothing is saved

Where: `web/loader.js:2256` (the message, before `sync()` and whatever comes of it), `:1606` (`sync()` returns without a word when
`folderRead` is false), `:2147` (the folder not read: only the log is told), `:2543` (the start box's warning asks only
whether `indexedDB` is there).

What goes wrong: with site data blocked, Chrome still gives `indexedDB`; it is `open()` that refuses (UnknownError, "The user denied
permission to access the database"). So:

| | start box warns | after a save the page says | writes to the storage |
|---|---|---|---|
| nothing refused | no | Saved in this browser | 1 |
| Chrome's setting, data blocked | **no** ("Your saved games stay in this browser too") | **Saved in this browser** | **0** |
| `indexedDB` throws (this branch) | yes, and also "Your saved games stay in this browser too" | **Saved in this browser** | **0** |

The player plays, saves, is told that it is saved, closes the tab, and the save is gone. The third row did not start before this
branch; now it does, with the warning once at the start and the wrong message after every save.

Shown: the stand-in engine, with its `syncfs` changed to open the database as the shipped `getDB` does (the unchanged stand-in
always answers "stored", so tour-check cannot see this).

Severity: P2 (a lost save). The second row is live today; the third comes with this branch.

How sure: certain for the messages and for no write; the real engine was not run with the storage refused.

Fix: "Saved in this browser" only when `folderRead` is true (or the vault is active), else a message that the save is lost when the
tab closes and that Saved games downloads it. For the start box: try to open a database once in `requirements`, and take a refusal
as missing. Leave out "Your saved games stay in this browser too" where the warning shows. New words need all ten languages. If you
would rather do this on a branch of its own, say so here: this one may then go first, as it leaves nobody worse off than a page
that does not start.

## Small points (no answer needed)

- The new comment in `loader.js` says that the engine knows what to do without `indexedDB`. True: it reports the error and starts.
- After the loop `'serviceWorker' in navigator` is true with nothing behind it. Both places that asked so are changed, and
  there is no other in `web/`.

## What was asked

- Two devices, two servers, the live site's present code on the same store: nothing is stored or sent by this change.
- What can a player no longer see or do after it? Nothing. Where nothing is refused, the loop changes nothing.
