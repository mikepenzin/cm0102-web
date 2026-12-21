# "Saving game data" stays on the host's screen in an online game (21 December 2026)

Branch `claude/online-save-screen-stall`. Status: cause shown and reproduced with the live engine; fixed on the branch,
not deployed.

## In short

The save was finished. Its box stayed because nothing drew the screen again.

The online save (every five minutes while a host plays online) calls the original's save, `save_game_data` 0x82e430. The
original draws every screen again after each of its own saves; our call did not. So the darkened screen with "Saving game
data" and a full bar stayed until something else built a new screen. The same missing step also left the guests' screens
under the box, with their clicks and keys refused, and hit the save a phone host makes on leaving the page.

A second fault was found on the way: a save that **failed** was reported to the page as saved.

## The cause, in the original's code

Read from cm0102.exe 3.9.68 (SHA-256 0c78e7da...) for this note.

| Step | Address |
|---|---|
| The save sends its progress box to every channel (channel -1) | 37 calls of 0x802f80 in 0x82e430, the first at 0x82e73f; the loop over the channels 0x80323c..0x803308 |
| The box's packet (opcode 7) clears the Display's flag +0x12f551 and draws the box | 0x567013, the flag at 0x56704d |
| The box darkens the whole screen once, then draws straight onto it; it is no widget of the screen | 0x5e76f0, 0x55f2c0 (ours: `win/display.c` `progress_box_draw`) |
| A joiner's loop polls its input only while +0x12f551 is set | 0x7fdef1 |
| **Auto Save, after a good save: `redraw_screen(1, 0)`** | 0x7617e4..0x7617ec |
| **Save Game, after a good save: the same** | 0x76286e..0x762877 |
| The redraw's packet (opcode 9) sets the flag again and draws the whole screen | 0x802d00, 0x567439..0x567494 |
| The host's screen loop draws only a screen it builds anew (+0x7ea), so waiting changes nothing | 0x7fc93d..0x7fca5c |
| After a failed save the original clears the two reasons it left | set 0x82f6cd, 0x82f6ec; cleared 0x76180a..0x761848 |

`save_online()` and `save_now("left the page")` in `src/recomp_rt/win/net_session.c` ran the save from the screen
loop's poll (0x7fcc14) and did neither of the last steps. `save_online()` ended with `net_web_online_saved(1, ...)`
whatever the save returned, and `save_now()` returned 1.

**Since when:** not a regression of something that worked; the step was missing from the first version. Online save:
3249d537 (16 December 2026). Save on leaving the page: 48c598d2 (14 December 2026).

## What this explains of the report, and what it does not

- Full bar, dimmed, for minutes; mouse and window switching do nothing: yes, reproduced.
- "Clicking Competitions at first seemed to do nothing": reproduced. The click opens the menu over the dark screen, and
  the box stays. Going on to a screen draws it whole.
- Recovery around a click and the guest's disconnection: a host's click that builds a new screen is enough. A guest who left
  during the save did not free the host's screen in the 4 s the test waits (live engine), so the click is the likelier
  of the two; there is no log to prove it for that evening.
- **Open:** the guest was seen to work meanwhile. In the reproduction a guest who sits on a screen is stopped by the box
  as well, until its next screen comes. A guest whose click was already on its way gets a new screen from the host and
  goes on, which would fit, but there is no log of that evening to show it.

**Production evidence:** none for that window. The site has no error report from it (a stuck picture sends none). The
relay's logs could not be read: Fly refused the session's token for `cm0102-online` (401). So the link to that evening
rests on the matching picture and code, not on its log.

## Hypotheses

| Hypothesis | Result |
|---|---|
| A finished save whose box stays; missing redraw | **Confirmed**, code and runs |
| Slow or blocked save | Not needed: the log shows it ended (0.4 to 0.6 s) while the box stayed |
| IndexedDB, slow or full | Does not hold the box: the engine's save ends first. With slow and refused writes the screen came back |
| Overlapping saves | Cannot overlap: both kinds run one after the other at the same poll. A second ask before the first is taken is the same ask |
| Hidden tab | Not needed for the fault; with the fix a save in a background tab leaves a whole screen |
| Wrong manager or display restored | No sign: the save ends on channel 0, the host's own |
| Input or mouse capture stuck, event loop starved | No: the host's click worked under the box, and the poll went on |

## The fix

`src/recomp_rt/win/net_session.c`, `web_save()`, for both saves, only inside `#ifdef __EMSCRIPTEN__`:

1. After the save, `redraw_screen(1, 0)`: every channel, as the original. The host alone would not do, as the guests
   have the box too. After a failed save as well, as the page is told instead of the original's error screen.
2. The save's own result goes to the page. A failed online save no longer becomes the career that "Resume your online
   game" offers, and a phone host is told that the game was not saved. The two failure reasons are cleared.

No timeout, no click, no reload; how often and when it saves is unchanged.

**Diagnostics.** One engine line for each save, for example:
`recomp: net: the host's online save ended (result 1): save 4, 332 ms, screens drawn again in 18 ms, channel 0, 1 other channels`
(with `(slow)` from 10 s, the reason when it failed, and a line when the host's next poll came a second or more later).
The page's log adds the time from the ask, an ask still waiting, the page's visibility, and when the browser's storage
had the save. No codes or passwords; the save's file name was in the log before and still is.

## Runs

`tests/online/browser_online_save.mjs`: a real engine in Chromium, the site and relay of this repository on local ports,
a test career (17 MB, `fixtures.py`). The host's pointer and keys are left alone around each save.

```
FIXTURES_DIR=<folder with start.sav> NODE_PATH=$(npm root -g) node tests/online/browser_online_save.mjs \
  <game folder> <build-web> [--cycles n] [--friend] [--failing] [--hidden] [--storage] [--leave] [--asyncify]
```

| Case | Live engine (mxx51fmo) | This branch |
|---|---|---|
| Host alone, online save | stuck | back by itself |
| With a friend: the host's screen | stuck | back |
| With a friend: the friend's screen and keys | stuck after the first save (the later saves start from the stuck picture, so only their keys count: refused each time) | back, keys taken |
| Save on leaving the page; both saves asked at once | stuck | back |
| A save that cannot be written | told as saved | told as failed; the earlier save whole; the next save good |
| Slow storage, full storage | not run | back; the page says the save did not reach the storage |
| Tab in the background | not run | back |
| 30 saves, a friend typing, leaving in the middle of a save and joining again | not run | 30 of 30 |

Times: the save itself took 0.5 to 1.2 s on the live engine and 0.35 to 2.0 s (middle 0.47 s) in the 30 saves; these
vary with the machine's load, and the fix does not change the save. The redraw adds about 20 ms. The screen was seen
whole at most 0.31 s after a save (1.9 s in the slow storage case, where the test itself blocks the page for 1.5 s).

Checks on the branch: `npm test` in web/ (1071 passed, 7 skipped, 0 failed), `online-check.mjs` and
`phonehost-check.mjs` all ok, `browser_online_save.mjs` on both new engines (JSPI: every option; Asyncify: `--friend
--failing --leave`), `page-check.cjs` with no failure, and `browser_reload_resume.mjs` with the JSPI engine all ok.
That last script first failed, on main with the live engine as well: in December the "Your 2026 in CM" card stands before
the start box after the reload, and the script did not press its button. The script now turns the card off, as the
stand-in site of the other checks does; nothing of the page changed for it. The PC build is the same code:
`gcc -E` of net_session.c is byte-identical to main's, so the same-save runs were not needed.

## Not covered

- **The real cm0102.exe 3.9.68 as a guest** (Windows or Wine). The friend in these runs is the browser build, which runs
  the original's joiner loop 0x7fdc00 translated from the same program, over a local relay.
- Two local managers on the host, as that evening. Both use channel 0, which is drawn again as one screen, so no
  difference is expected.
- Saves around match processing, a guest in Waiting For Players or on a profile, a career larger than 17 MB, and a
  minimised PWA window on macOS.
- The original's own Save Game and Auto Save were read in the code, not run here; the change does not touch them.

## Remaining risks

- A guest who has just clicked and waits for the host's answer can click once more when the redraw comes first. The
  original has the same after its Auto Save.
- Each online save still shows its box for as long as the save takes, to host and guests.

## Check list for the owner

1. Host a career online from Chrome on the Mac with two local managers; a friend joins from the Windows PC game.
2. Stay on one screen, hands off the mouse, for at least six minutes. The box shows for a moment and the screen comes
   back by itself.
3. The friend does the same on their Squad screen: it comes back, and their next click works.
4. The friend waits in Waiting For Players over a save; then both go on to the next day.
5. The friend leaves during or right after a save and joins again.
6. Leave the host's tab in the background for six minutes and come back: a whole screen.
7. Reload the host's page and take "Resume your online game".
8. Help, Engine log: a line "the host's online save ended (result 1)" for each save. If anything sticks again, send a
   report **before** clicking, so that the log keeps the last save.

## Ideas for later (the owner's decision; nothing of it is built)

- A quiet "Saving the online game" note in place of the box for the five-minute save.
- After about 10 s, a line that says the save takes longer than usual.
- "Saved in the game" and "stored in this browser" as two steps.
- A clear message, with Try again, when an online save fails. Today the page's log says it, and the next try comes five
  minutes later.
