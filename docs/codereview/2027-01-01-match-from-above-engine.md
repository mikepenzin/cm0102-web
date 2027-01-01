# The 2D match: the engine part

Branch `claude/match-from-above`, `41c675c0`, against main. Only the engine: `match_record.c` and `.h`, two lines in `commentary.c`, `tests/fixtures/cup_eves.py`, the note on
`transfer.dat`. The page part is in `2027-01-01-match-from-above-page.md`. The later heads `e53c8314` and `a70a675a` change nothing in `src`, `tools`, `tests` or `CMakeLists.txt`.

## Head `462559df`

**READY, the engine part. C647 and C648 are Fixed.** The page part is reviewer 2's.

- The recorder and its test are the same as in `513e6ba6`. Against main (`627d867d`, merged in) only this branch's own files differ in `src`, `tests` and `CMakeLists.txt`.
- CI is green on this head: Native, and all 12 jobs of Web, `mainsite-check` among them.
- Read: the new check `asksForNotes`. It keeps the option as "on", puts a match screen into a memory of its own and sees whether the page asks the engine for notes. An admin and a tester must get the call, so it cannot pass by doing nothing.
- Not run here: the browser build. The author played one match with the Asyncify engine and the new layout.

What can a player no longer see or do? By the engine part nothing.

## Head `513e6ba6`

**Verdict: the engine part is right, C647 is fixed. One small finding before the merge, C648: the Web checks on GitHub are red, and the fault is in a check.**

What can a player no longer see or do? By the engine part nothing.

Read: the whole difference in `src`, `tests` and `CMakeLists.txt` since `41c675c0`.
- **`end`** is right. Before the tick runs, +0x8ed4 holds 495, 990, 1155 or 1320, and the game compares the clock with it and the added time (0x6bd94b to 0x6bd996, 0x6be08d to 0x6be0a3). All addresses in the head of the file hold. It is
  one more read. The layout (56 bytes: `end` at 6, `stop` at 8, the cells at 14) is the same in `web/matchnotes.js`.
- **`live` stays on after the last step**, as an empty step no longer ends it. Harmless: each note still asks for the same engine, the same fixture and no Quick Result.

Run, native, with a copy of the recorder that counts what it does not note:
- Host Man Utd against friend Liverpool, the same match as in the first look: 800 ticks noted, 0 missed. The goal at clock 574 that was lost then is noted now. 3 of 197 lines without their event, none a goal. Nothing noted at the friend's.
- The Super Cup with 8 seeds, each to its end: no tick or event missed, no bad pointer. `end` goes from 495 to 990 at clock 496, and in the two with extra time to 1155 at clock 991. So 1155 is seen in a run too; 1320 is still only read.
- ctest `match_record` passes.

GitHub: Native is green on this head, Web is red (C648). Not run here: the browser build, Asyncify with this change, and equal saves with the recorder on and off (the author ran four matches).
For the merge: `web/README.md` conflicts with main.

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

**Fixed.** Second look at `513e6ba6`: read, and run again in the same match, above.

### Fix agent answer

Fixed as proposed: a step without a match changes nothing. `tests/matchrecord/test_match_record.c` (ctest `match_record`) steps slots 0 and 1 in turn on one engine, with the main loop's step without a match after each:
it failed before (half of the ticks and events) and passes now. It also has the friend against another club, which is still not noted. The comment at the top of `match_record.c` is corrected.

Run on the real page too, as asked: `tests/online/browser_match_2d.mjs`, host Man Utd and friend Liverpool, each in a page of their own through a local relay. A match of 1:1
with a shoot-out: 797 ticks one after the other, 2 goals told and both played on the pitch, none before its line, no man jumps, 6 of 412 lines without their moment (none of them a goal). The friend's screen has each line within
0.1 s of the host's. No slowing of the friend's match is seen: 1.42 to 1.60 seconds a line in five matches with the option on, 1.39 and 1.69 in two with it off (matches differ that much by themselves, so a small difference would not show). The friend's screen has as many lines as the host's: 321 and 321 with it on, 468 and 468 with it off.

New in the recorder, please look: each tick has `end`, the clock at which its half ends (engine `+0x8ed4`, int16: 495 from 0x6b82a8, 990 at 0x6bda2b, 1155 at 0x6bdc88 and 0x6bdd7e, 1320 at 0x6be0dc, 0 or 1 when over). It is
read where the clock is, before the original tick at 0x6bd930 runs, so the two belong together. A tick is 56 bytes now, the layout version is 2. Only a read: the saves with the recorder on and off and of main's engine are equal (four Charity Shield matches, seeds 1, 4, 7 and 10, one with no stop but half time and three in which the game asks for an answer).

## C648: `mainsite-check` asks the engine to lock an option that only the page has

**Where:** `web/test/mainsite-check.mjs:151` and `:201`, run "Web" on `513e6ba6`, job "every feature released and not".

**What goes wrong:** the check asks that every option that waits for its release is locked in the engine. `match_view` is the page's own option (`PAGE_OPTIONS`, `gameoptions.js:19`), so `settings.js:274` rightly does not send it to the engine, and the
check fails for each kind of visitor: "match-view". All failures of the run are this one.

**What the player sees:** nothing. `gameHas` (`loader.js:895`) keeps the 2D match off while the feature waits. But the checks must be green before the merge, and while this is red it would hide another fault in the same place.

**How sure:** certain, from the run's log and the code.

**Fix:** leave `PAGE_OPTIONS` out of the two lines, and for those options check the page instead: with `match_view` kept as "on" and the feature still waiting, no pitch opens and the engine is not asked for notes. Do not only skip it, or nothing watches
the gate any more.

**Fixed.** Second look at `462559df`: read, and green on GitHub.

### Fix agent answer

Taken, as you proposed it. `OPTIONS` of `web/test/feature-places.mjs` (the list both lines use) no longer has the page's own option, and a new `asksForNotes` there checks the page's gate: 2D match is
kept as "on", the page finds the match screen in memory (two addresses set by the check), and the check watches whether `_rt_web_match_record(1)` is called or the pitch is shown. `mainsite-check` expects neither for
everyone for whom the feature waits, also with the server before and the kept page, and expects the call for an admin and a tester. With the gate taken out of `loader.js` in a copy, the check fails for
signed out, free, a Squad Player and a Club Legend.

`web/README.md`: main (627d867d) is merged into the branch, both lines are kept.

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
