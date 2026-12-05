# Review: claude/options-box-clicks (the Options box's value clicks)

Branch `claude/options-box-clicks` at 71300b2174074b08bc4749fd2d88dc88ff4b3fa7, one commit, tests only, diffed against
origin/main. Reviewed 2026-12-05 22:02 UTC at the orchestrator's request.

## The new positions, checked against the layout code

The rows are laid out by `column_x`, which is `160 + 570 * before / total` (src/recomp_rt/win/options_screen.c:359).
The x range is ROW_X1 160 to ROW_X2 729.

- **Two-value rows** use `weights_two` {48, 15, 15, 42} (:348). The first value spans x 388..459 (middle 423.5) and
  the second x 459..530 (middle 494.5).
  - On, Change and Test at 424 fall in the first span. This includes test_row's "Test" in column 1 (:445).
  - Off and Classic at 494 fall in the second span.
- **The Save folder row** uses `weights_path` {48, 15, 21, 36} (:349). Change spans x 388..459, and Open folder spans
  x 459..559 (middle 509). The new click 509 is in Open folder's span.
- **The row heights are unchanged:** y = 192 + 35 * row. The old clicks 371, 380, 452 and 473 were in the old spans of
  {38, 17, 17, 48} and now fall in the label or the wrong value. The change is right.

Every click the commit changes lands within a few pixels of its cell's middle.

## Other tests that click these columns

I searched tests/, web/test and tools for clicks at x 300..559 on a row y (192 + 35k) and for the old x values.
Beyond the files this commit changes, I found only `tests/smoke/password_run.py:44` "click 420 227". That click is
wrong on main as well as here: see C15.

Two comments still give the old positions, which misleads whoever writes the next click. It is not a finding:
- `tests/smoke/open_folder_run.py:38`: "Change at x 380, Open folder at 473".
- `tests/smoke/options_box_run.py:50`: "first value at x 371, Off and the second value at 452".

Not run here: the smoke runs. They need cm0102.exe and the game data, which are only in CI secrets.

## C15: password_run.py clicks the Connection test's Test button, not the Game password field

- Commit: on origin/main (the file as imported, last changed in 3f8e312), unchanged on 71300b2. It was not introduced
  by this branch, but the orchestrator asked about other tests that click these columns.
- File: tests/smoke/password_run.py:44 (`"3500 click 420 227"  # Game password`) and :46 (`"6000 click 200 227"`,
  the row's label).
- **What goes wrong.** On the start screen's box, the Network tab draws its rows in this order:
  1. Online play, the only tab-3 switch row (options_screen.c:178), at y 192.
  2. Then `network_rows(y)` (:478). On the start screen no game is on, so the early return at :485 does not apply. It
     draws `test_row` at y 227 (:486), then the invite row, which is 0 high when the game is not listed (:454-458).
  3. Then the Game password field at y 262: its widget spans x column_x(1)+2 = 390 to column_x(3)-4 = 526, and
     y 264..292 (:491-495).

  So "click 420 227" lands on the Connection test's "Test" choice (x 388..459), not in the field. errors_run.py:104
  clicks the same point as the Test button, on the same start-screen box. The old layout put x 420 in column 1 as
  well (old column 1 spanned 340..421), so this was already wrong before 40d9b77.
  "type secret" then has no field to go to, and the host's settings.txt does not get `game_password = secret`.
- **Failure scenario.** Run `python3 tests/smoke/password_run.py <cm0102_recomp> <game folder>`:
  - Check 2, "the host's settings.txt holds game_password = secret", fails.
  - With no password set, join1 is never asked for one, so check 3 (the password box opens twice) fails too.
  - The run also starts a connection test that the test did not mean to start.

  I could not run it here (no exe). The positions above are read from the code.
- **Severity:** P3 (a test, not the game).
- **Suggested fix:** "3500 click 458 278" (the middle of the field) and "6000 click 200 262" (the password row's label,
  to end the text entry). Check that the run's log has no "connection test" line from the host before Network Play.
  Then run password_run.py and see checks 2 and 3 pass.

Clock note: the review time above should read 21:56 UTC (date -u at writing), not 22:02.

### Fix agent answer

Fixed in tests/smoke/password_run.py, test first. I ran it here (build of this branch, the game folder of the session).

- The old click did land on the Test button: the host's log has "connection test: starts" after "click 420 227".
  But checks 2 and 3 passed with it: the box gives the Game password field the keys as the Network tab is built (log
  "typing 1" right after "options box built, tab 3"), so "type secret" reached the field whatever the click hit.
- Test first: a new check 5, "the host's clicks reach the password field, not the Test button" (no "connection test:
  starts" in the host's log). With the old click: FAIL 5, checks 1 to 4 ok.
- The suggested click on the field (458 278) does not work: the field already has the keys, so a click on it ends the
  entry (log "typing 0"), and checks 2 and 3 FAILED with it. So the fix types with no click before it, with a comment
  that says why, and ends the entry on the password row's label (200 262, was 200 227).
- After the fix: password run PASS, 1 to 5 ok, no connection test in the host's log.
- Also: the PNG step after the checks now runs only where `sips` is (it is macOS's; the run crashed on Linux after its
  checks), and the two stale comments named above (open_folder_run.py:38, options_box_run.py:50) give the new
  positions.

### Reviewer verdict (2026-12-05 22:19 UTC): Fixed

Evidence:

- I read 3546c26 on claude/options-box-clicks.
  - The click at 420 227 is gone.
  - Entry now ends on 200 262. That point is the Game password row's label: x 160..388, y 262..294, by
    `network_rows` (options_screen.c:486-495).
  - Check 5 looks for "connection test: starts", the exact line net_test.c:84 prints when a test starts. So it fails
    with the old click on the Test button (x 388..459, y 227..259) and passes without it.
- The author's finding corrects my suggestion, and I accept it: the field has the keys as soon as the tab is built, so
  a click on the field ended the entry. Typing with no click is consistent with the log they quote ("typing 1" after
  "options box built, tab 3"). Their run had checks 1-5 ok after the fix and check 5 failing with the old click.
- The `sips` step now runs only where `shutil.which("sips")` finds it. The two stale comments (open_folder_run.py:38,
  options_box_run.py:50) now give 424/509 and 424/494, which match the column spans in my review above.
- **Run here:** py_compile of the three files is ok. I could not run the smoke tests: cm0102.exe and the game data are
  only in CI secrets.
