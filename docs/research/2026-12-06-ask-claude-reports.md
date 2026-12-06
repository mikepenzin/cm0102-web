# The problem reports on Ask Claude, 6 December 2026

Eleven reports were on Ask Claude (`state=claude`, web/README.md, Problem reports). Each section says what the player
saw, the cause, and the outcome.

- All of the sudden-stop reports came from pages with the last-log change (649001f), so their logs hold the last
  visit's last 30 lines.
- A sudden stop shows no error box. The page finds on the next visit that the last one ended without closing
  (web/lastvisit.js). The browser or the system closed the tab while it was in view.

## 1796513782884-08l3sy, 1796513444110-mcj73y, 1796509786805-ecgbn4, 1796509680536-oxz317: Android, Chrome 148, 8 GB (one player)

- **What the player saw:** the game stopped and the page reloaded, four times on 5 December between 22:28 and 23:36.
  One report (oxz317) came from a page before 649001f and has no log.
- **Log:** last alive 0 to 56 min before the report, 2 to 5 min after the start of loading, in a game of 2001/02 with
  changing rules on. Before each stop, the game had just finished "Processing, Please Wait" (20.6 s once) and the
  player was opening the side bar's Competitions menus.
  - 11 to 26 of the last 30 lines are one line, "menu rows: a menu of more than 24 competitions has a sub menu More
    (area 10, item 90)".
  - That line is written each time the game builds a nation menu of more than 24 competitions
    (`src/recomp_rt/win/menu_rows.c:101`, `area_for_next`, in the wraps of ScreenManager::add_menu_area 0x415600 and
    add_menu_item 0x415640). The game builds the menus again when they are opened, and the same area and item ids
    come back each time, so nothing piles up.
  - The line is noise, not the cause, but it pushed every other line out of the kept 30.
- **Cause:** most likely Chrome on Android closing a tab that holds about 1.9 GB of WebAssembly memory. The stops come
  at different moments, on screens the game shows without trouble elsewhere, and the device is not short of memory as a
  whole. The engine asks for 1920 MB (`recomp: web memory 1920 MB`); Android closes such a tab under memory pressure
  without an error.
- **Outcome:** No fix for the stops. The page fix below folds a line repeated in a row into one line with its count,
  so the next such report keeps the 30 lines before the stop. Branch `claude/sudden-stop-tail-repeats`.

## 1796511383459-uvxb0c: Android, Chrome 158, 8 GB

- **What the player saw:** a sudden stop about one minute after the start of loading.
- **Log:** the last lines are the game's start (the settings lines of early access), just after the game window
  opened, before any screen of the game.
- **Cause:** as above, most likely the system closing the tab as the engine's memory fills at the start.
- **Outcome:** No fix.

## 1796499977426-gbg602, 1796499924233-yj6996: iPhone, Safari 26 (one player)

- **What the player saw:** a sudden stop during a new game: Initialising Leagues, then Creating Shortlists, one minute
  after the start of loading, twice in two minutes.
- **Cause:** iOS closing the tab for its memory. This iPhone runs the asyncify engine, and making a new game reaches
  the memory limit of an iPhone tab. These are the same steps as the six reports of 4 December that were set to No fix.
- **Outcome:** No fix. The player is told nothing of the stop. That has been so since fd8473c (4 December), which took
  the sudden-stop message out by the owner's decision: web/loader.js, after the report, "The player is told nothing of
  the stop itself". Only a cloud save that came when the tab closed gets a line.

## 1796498708188-1pf36o: iPhone, another browser

- **What the player saw:** a sudden stop during a new game, after Player Initialisation (12.4 s), two minutes after the
  start of loading.
- **Cause:** as above, the iPhone's memory limit while a new game is made.
- **Outcome:** No fix.

## 1796469103565-vdb6oe: Mac, Safari 27

- **What the player saw:** a sudden stop about 10 s after the game window opened, before any game step (5 December).
- **Cause:** not found. Nothing in the log points at the game. The last lines are the settings lines of the start, as
  in uvxb0c above. Safari closes a page that uses a lot of memory ("This webpage was reloaded because it was using
  significant memory"), which fits a stop as the engine's memory fills. It is the only report of this kind from a Mac
  so far.
- **Outcome:** No fix, as one report with no lead. A second one with the folded log can reopen it.

## 1796327018458-uo7k6n (Chrome 158, Mac) and 1796228222035-u93148 (Chrome 158, Windows)

- **What the player saw:** "The game stopped: RuntimeError: memory access out of bounds" on the training screen's
  Coaches panel (2 and 3 December, engine mx56ljmw).
- **Cause:** the panel's edited copy of a coach is freed while the panel still uses it. The code that frees it is not
  known yet.
  - The guard (`src/recomp_rt/win/coaches_panel.c`) closes the panel when it finds the copy freed.
  - Since 88bed0f, the guard's line names the callers of the free (`rt_heap_freed_by`, heap.c). That line has not come
    in a report yet.
  - C9 (`claude/heap-freed-guard`, merged ab2e3fc) made that note safe to read in the browser.
- **Outcome:** left on Ask Claude until a report with the "freed by" line comes. No change is possible without it.

## Fix

`claude/sudden-stop-tail-repeats`: web/lastvisit.js, `foldTail`.

- The mark's last 30 log lines keep a line repeated in a row once, as "… (26 times in a row)".
- Test first: web/test/lastvisit.test.js, "the kept lines fold a line repeated in a row". It failed before the change
  and passes after.
- Checks: npm test (359 pass) and page-check (0 FAIL).
- It changes no game decision: it is page code, and only the report's log changes.

## Later: the iPhone line after new-game stops

Branch `claude/iphone-newgame-hint`, by the owner's decision: on an iPhone (any browser), a second sudden stop in a row
while a new game is made shows one line in the start box, "An iPhone may not have the memory to make a new game. An
iPad or a computer can." One stop shows nothing, other stops stay silent, and the report and log are unchanged. The
count starts again once a new game is made (the page alive 2 minutes after "Creating Shortlists took"). The owner chose
no early access for it ("since it's not a game feature I would show it to all relevant players"): every iPhone player
with the second stop sees it, with no badge. web/README.md, "sudden stop", has the design.
