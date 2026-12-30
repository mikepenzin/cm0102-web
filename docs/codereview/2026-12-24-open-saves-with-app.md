# Review: claude/open-saves-with-app @ f6083e0b

24 December 2026 (UTC), by the second reviewer. Against its base, main 3bb419eb; it merges into today's main without a conflict.

**Verdict:** ready to merge at 72da4ceb: C349 (P3) is Fixed. No save is lost or written over in what I ran, and the three timings that the author asked about are right.

**Read:** the whole diff; `openShortcut` and what starts it in loader.js; `takeFiles`, `say` and `saveName` in saves.js; the manifest.

**Run here** (Chromium, the stand-in engine, `launchQueue` played by the page's own test part):

- A file that takes 6 seconds to be read, so that it comes after the game has started: taken, Saved games opens.
- 40 openings, one each 100 ms, all through the start: 40 of 40 are in Saved games.
- Another window open: nothing comes in until it is closed, then Saved games opens with the file. If a game begins meanwhile, the file comes in and a word says so, with no new window.
- In a game: a word only. A file that is no save: refused with its reason.
- A second window beside the first: it asks first, and has the file after Play here.
- The same file opened on four days: C349.

**Not run:** the author's checks again (CI 7 of 7 green on this head); a real double click on Windows or a Mac, Edge, and an app installed before the change. The author tried a real installed Chromium; I did not repeat it.

## C349: a double click on the same file makes one more copy each time

- Where: web/loader.js `takeFiles`, by `saveName` in web/saves.js. The guard `cm0102-opened` holds for one window only, and each double click opens a new window.
- What goes wrong: a player who starts with a double click on Career.sav every day has Career.sav, Career (2).sav, Career (3).sav, Career (4).sav after four days, all four the same bytes. Run here, with the guard emptied between them as a new window has it. A real save is some 40 MB, up to several hundred, and by the code each copy is one more save for Cloud Saves to send.
- It also misleads: a double click on a file means "open this one" everywhere else. The page says "Uploaded Career (4).sav", so the player may play on from the old copy and not from the career played yesterday in the browser.
- With Upload the same happens, but there the player chose to add a file.
- Severity: P3. Nothing is lost; the list and the storage fill up.
- How sure: sure of the copies; that players will use it daily is my guess.
- Fix: when a save of that name is there with the same size and the same bytes, add nothing and say that it is in Saved games already. A file that differs still comes in under a free name.

### Fix agent answer

Fixed at 72da4ceb. A file opened with the app that is here already, by its name or the free one it once got ("Career (2).sav"), its size and all its bytes, adds nothing; the page says
"Career.sav is in Saved games already, so nothing was added.", in the ten languages. One that differs still comes in under a free name. The bytes are read in parts of 4 MB, and only for a
save of the same name and size. Upload is as it was: there the player chose to add a file. One limit: a career played on here since the double click differs from the file, so the file
comes in once more, once, as Career (2).sav; the next double click finds that one. `install-check` has the same file again, the same name with one byte changed, and once more after it; the first
and the last failed before the fix. origin/main is merged in.

### Reviewer verdict (24 December 2026): Fixed (72da4ceb)

Run here with a real save of 39 MB, each opening as a new window's: the same file again, and with the name in capitals, adds nothing; the last byte or one in the middle changed comes in as
Career (2).sav and (3), and the second opening of that finds it. The same for a name with letters the folder can't hold, a name of 90 letters, the same file twice in one opening, and one here with one new.
During a game no window opens and a word says it. Upload still adds a copy. My timing runs of the first review again: as before. install-check 111 ok; CI is green.
The limit in the answer (one more copy after the career was played on here) is right: the two files differ then, and neither may be lost.

## Small points (no answer needed)

- In a game, the word for a refused file ends with "Send to the developer", the text of a button that a toast has not got (`note.textContent`). Rare: a new window is seldom in a game.
- In a game, below Club Legend, the file is dropped without a word (`takeFiles`, the locked branch). As rare.
- An Upload and an opened file of one name in the same moment, in one window: both get the same name and the later one stays. Two Uploads at once choose their names in the same way on main; it takes both within the time of one storing.
- Nothing on the page tells a player that this is possible; only the README does.

## For the owner to know

The manifest is one for all: on a computer with the app installed, the system may offer "CM 01/02" for every .sav file, also to a player who is not a Club Legend yet, and also for .sav files of other programs. Such a player gets Help at the locked line, and nothing comes in.

## What can a player no longer see or do after it?

Nothing. Upload works by the same code as before, and the icon's three shortcuts open the same windows.

## The old code beside the new

The old page knows `/?open=saves` and opens Saved games without the file. Nothing new is written that it would read: the save is stored as an upload is.
