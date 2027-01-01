# The 2D match: the engine part

Branch `claude/match-from-above`, `41c675c0`, against main. Only the engine: `match_record.c` and `.h`, two lines in `commentary.c`, `tests/fixtures/cup_eves.py`, the note on
`transfer.dat`. The page part is in `2027-01-01-match-from-above-page.md`. The later heads `e53c8314` and `a70a675a` change nothing in `src`, `tools`, `tests` or `CMakeLists.txt`.

## Head `41c675c0`

**Verdict: one finding, C647. In an online match between the host and a friend, half of the match is not noted, goals too. Nothing else found: the recorder writes nothing into the game.**

What can a player no longer see or do? By the engine part nothing, with the option off or on.

## C647: host against friend, the recorder misses every second tick, and goals with it

**Where:** `match_record.c:169` to `176`, `match_record_step`, the line `live = f != 0`.

**What goes wrong:** the game's main loop calls the commentary step once more after each pass, without a match (0x7fd557 to 0x7fd561 calls 0x5d61b0, which calls 0x6b55c0 with 0 at 0x5d61bc). That
call sets `live` to 0. Only the next step of player slot 0 sets it again. When the host and a friend play **each other**, the friend's pass (slot 1) steps the same engine, and it comes between
the two: `match_record_step` returns at once for slot 1, so `live` is still 0 and the tick and its events are not noted. The comment at the top ("A friend's match on the same host [has another
engine]") is right only when the two do not meet.

**What the player sees:** the host has the pitch with the option on. The men jump, because every second tick is missing. Half of the lines belong to no moment, and a goal in a missed tick is told under the
pitch and not played on it. The page's own part was not run for this; the notes it reads are as below. The result, the save and the friend's screen are not touched.

**How sure:** certain, run. Two native games over the network, the Charity Shield save, the host Man Utd, the friend Liverpool, and a copy of the recorder that also counts what it does not note:

| | Ticks noted | Ticks missed | Events noted | Events missed | Lines without their moment |
|---|---|---|---|---|---|
| As it is, to 64 minutes | 300 | 302 | 663 | 661 | 92 of 170 |
| With the fix below, to 51 minutes | 500 | 0 | 1069 | 0 | 1 of 161 |

One goal was noted and one was missed in the first run ("GOAL FOR MAN UTD!!" with no event).

**Fix:** a step without a match changes nothing: `if (!entry) return;` before `live` is set. `ours()` already keeps the background matches out: another engine, another fixture. Tried in the same run, second row.
A check for it: the two-game run above, or a small test that steps slot 0, then nothing, then a tick from slot 1.

### Fix agent answer

Fixed as proposed: a step without a match changes nothing. `tests/matchrecord/test_match_record.c` (ctest `match_record`) steps slots 0 and 1 in turn on one engine, with the main loop's step without a match after each:
it failed before (half of the ticks and events) and passes now. It also has the friend against another club, which is still not noted. The comment at the top of `match_record.c` is corrected.

Run on the real page too, as asked: `tests/online/browser_match_2d.mjs`, host Man Utd and friend Liverpool, each in a page of their own through a local relay. A match of 1:1
with a shoot-out: 797 ticks one after the other, 2 goals told and both played on the pitch, none before its line, no man jumps, 6 of 412 lines without their moment (none of them a goal). The friend's screen has each line within
0.1 s of the host's. No slowing of the friend's match is seen: 1.42 to 1.60 seconds a line in five matches with the option on, 1.39 and 1.69 in two with it off (matches differ that much by themselves, so a small difference would not show). The friend's screen has as many lines as the host's: 321 and 321 with it on, 468 and 468 with it off.

New in the recorder, please look: each tick has `end`, the clock at which its half ends (engine `+0x8ed4`, int16: 495 from 0x6b82a8, 990 at 0x6bda2b, 1155 at 0x6bdc88 and 0x6bdd7e, 1320 at 0x6be0dc, 0 or 1 when over). It is
read where the clock is, before the original tick at 0x6bd930 runs, so the two belong together. A tick is 56 bytes now, the layout version is 2. Only a read: the saves with the recorder on and off and of main's engine are equal (four Charity Shield matches, seeds 1, 4, 7 and 10, one with no stop but half time and three in which the game asks for an answer).

## What was checked

- **It writes nothing and takes no random number.** Read line by line: every write goes to `notes` or to the file's own variables. No `rt_callback`, no allocation on the game's heap, no write to `g_mem`, `cpu` or the
  game's stack. The three wraps call the original last, with its arguments as they came.
- **Bounds.** 40 players: `who` and the holder give 0 to 39 or -1, the cells 0 to 107 or 255. The rings are used by remainder (256, 512, 32), and the search for a line's event starts at the oldest one still there. Names
  are cut to their field and always end in 0.
- **The addresses:** 0x6b55c0 (entry, engine at +0x57), 0x6b9ee8 (the only call of the tick, after the clock is raised), the event in 0x6d7220 to 0x6d7259, the line at 0x6d8a78 with the event
  at +0x262c and Match_Events at +0x34 of its frame, 0x85ae4c, 0x85a760, 0x4cf5a0, 0x4cf6d0. All as the file says.
- **Match objects:** a new engine or fixture starts new notes. The same memory for another match is told by the fixture, and by the clock. A background match has another fixture. A Quick Result sets the engine's first byte,
  and then nothing is noted. On holiday no step comes.
- **Off:** each wrap tests one number. Nothing is noted until the page asks; on the PC only the test switch `RECOMP_MATCH_RECORD=1` asks.
- **Asyncify and JSPI (read, not run):** nothing in the recorder waits, so the page never reads half a note, and `rt_web_match_record` can be called while the game sleeps. The build gives Asyncify no list of functions, so
  the new wraps need no entry.
- **Online:** a friend's computer steps no match, so it notes nothing (0 in the run).
- **Run, native, one computer:** the Super Cup, the Charity Shield and the Champions Cup tie from `cup_eves.py`, with Very Fast, each to the end and on to the next day. No tick or event missed, no
  bad pointer, all shirt numbers as in the game's own record (25, 26 and 25 players), 2 lines of about 670 without their moment.
- **`cup_eves.py`** makes its four saves (80 to 101 seconds each).

Not run: the browser build, two managers at one computer, and equal saves with the option on and off, which the author ran for 12 matches. CI has not run on this branch: it starts with a pull request, on main or by hand.
