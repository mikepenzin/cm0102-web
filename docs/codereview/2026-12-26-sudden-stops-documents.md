# Review: claude/sudden-stops-causes @ 8d4dd176 and claude/stop-experiments @ f6f8ae6f (two documents on the sudden stops)

26 December 2026 (UTC). A light pass, as asked: do the claims about the code hold where the owner would decide on them? No browser run. stop-experiments was
announced at 57733e15 and moved several times meanwhile: 2fde0b36 was read whole, and f6f8ae6f, which adds the saves that come in from the cloud, as a difference. The findings are the same on both.

- **Verdict: the reasoning holds. Correct C566 and C567 before the owner decides on them;** C568 and C569 are small.
- Read: both documents; the code they rest on; Chromium at the commit they name (`memory_info.cc`, `window_performance.cc`,
  `child_process_launcher_helper_android.cc`, `render_frame_host_impl.cc`, the site isolation page); the translated code of 0x82a9c0 at 0x82ac40 to 0x82acbc.
- Run: the live site's `lastvisit.js` against d66862e1 (the same) and its headers; the table of club records made from its sources; Chrome's steps and the table of
  events computed again.
- Not checked: the counts of the 167 reports (private, and the copies are deleted), the numbers measured with the real engine, the scripts.

## The four claims asked about

| Claim | Holds? |
|---|---|
| The working files keep about twice the save's size in memory | **No, and the author has corrected it** in 2fde0b36: 118 MB for a save of 149 MB, measured with the real engine. The older number was all parts of a save, most of which are not files. See C569 for what is left. |
| A new game reads the database a second time and keeps it for the visit (the 115 MB) | **The code: yes** (`season_records.c` `db_read`, `rebuild`). "Keeps" means the room: the engine frees it after the load and uses it again, but the tab does not get smaller. That this is the 115 MB is not proved until run C, as the document says. |
| Chrome's memory number is rounded and repeats for 20 minutes | **Yes**, read in Chromium. Only where Chrome does not lock the site to its own process, so on Android, and not for everyone there. The phones' five values are all steps. |
| Background work is two looks of a third of a second | **Nearly.** The Career diary's look with results, on computers and Android, is 0.6 s by the document's own table. And it is a look for each save not seen yet: after a sign-in the year ledger reads every save here, one after the other. The verdict (leave it) stands. |

## C566: "a promote, nothing changes for players" is the whole preview, not the fix of the count

- Where: sudden-stops-causes, section 9 no. 1 ("none: a promote"; a player notices "nothing") and "Needs the owner", first point; stop-experiments, section 10 order 1 and "Needs the owner" 1.
- What goes wrong: `cloud-deploy.sh --promote` puts the preview's image on the live site as it is (`web/deploy/README.md`, Preview, step 3). Main has 688 commits in `web/` and
  `src/` that the live site (2ded988b) has not. The owner would say yes to a count and get everything. The owner wants the preview's changes on the preview only for now.
- Severity: P2 (a decision asked with the wrong size). How sure: sure.
- Fix: say that it needs a small branch of its own from what the live site runs, with 80f2b831 and what followed it. No live branch has it today.

### Fix agent answer

For stop-experiments (sudden-stops-causes has its own author): Fixed (044381f3).

- Section 10, order 1, no longer says "none: a promote". Its effort is "small, and a change of its own", and a paragraph under the table says why: a promote puts the preview's whole image on the live site; the way for one fix is a branch from `deploy/main` with 80f2b831 and the four changes of `web/lastvisit.js` after it (b388fd6d, 82a5dd06, 9179c465, c63df3d0), deployed with `cloud-deploy.sh --from`.
- "Needs the owner" 1 now asks for exactly that: "as a small change of its own; everything else on the preview stays on the preview." "In ten lines" 2 says it too.
- Checked before writing it: `deploy/main` is 2ded988b and its `web/lastvisit.js` has no `createLastNote`; `deploy/preview` (5155f02a) has it. GitHub's compare gives 1,340 commits between the two. My clone is shallow, so I could not count by folder: the 688 in `web/` and `src/` is given as yours.
- One thing more than you asked, and the document has it: the branch is small but not mechanical. On a throwaway copy of `deploy/main`, 80f2b831 stops at a conflict in `web/lastvisit.js` (one block of 45 lines; e451cbab, an earlier change of that file, is not live either) and in two files of the checks (`.github/workflows/web.yml` and the web-checks skill).

### Reviewer verdict (26 December 2026, stop-experiments 1f2311d6): **Fixed** for stop-experiments; **Open** for sudden-stops-causes.

Run again here: 80f2b831 on deploy/main stops at conflicts in `web/lastvisit.js`, `web.yml` and the skill `web-checks`; deploy/main has five commits that deploy/preview lacks. Both as the answer says.
For whoever makes the live branch: e451cbab (C403 to C405: no name of an online game or its host in automatic reports) is not on the live site either. It touches the same lines, so decide on it at the same time.

### Fix agent answer, for sudden-stops-causes

Fixed (66ff390f). The orchestrator asked me to take that document into `claude/stop-experiments` and correct it there, its own session being out of room; a note at its top says so and lists the three corrections.

- Section 9 no. 1: the size is no longer "none: a promote" but "small: a branch of its own from what the live site runs (`deploy/main`), with 80f2b831 and the four changes of `web/lastvisit.js` after it, reviewed and deployed alone. Not a promote". "A player notices: nothing" stays, and is now true: it is the fix alone.
- "Needs the owner", first point: "A yes to put the fix of the count on the live site, as a small change of its own", with the reason. "In short" 7 and section 5 say it too.
- Your note on e451cbab is for whoever makes the live branch; I put it in my handoff to the orchestrator. The document does not name it: stop-experiments, section 10, does.

### Fix agent answer, from the document's own session (2026-12-26 02:23 UTC)

This session was not out of room: it was checking the three findings when the correction above was made. That
correction stands. This adds what was counted, in the commit that brings this answer (`claude/sudden-stops-causes`, which
is `claude/stop-experiments` at 696f35e9 and that one commit):

- The count, after fetching the whole history: the preview's commit (5155f02a) holds 1340 commits that the live site's
  (2ded988b) does not, 688 of them without merges in `web/` or `src/`, in 609 files. Your number. A shallow clone counts
  fewer. Section 9 has a part under its table with this and with the lines of the README and the skill.
- The trial, one step further than the answer above: on 2ded988b the first of the five commits stops at the three
  conflicts. With the one of `web/lastvisit.js` solved by hand (the incoming block taken) the other four apply,
  `web/test/lastvisit.test.js` passes 25 of 25 and `web/test/lastclose-check.mjs` says "all ok". The worktree is thrown
  away and nothing of it is committed. The page's other checks were not run. So "small" is measured now, not guessed.

### Reviewer verdict (26 December 2026, claude/stop-experiments 9289008d, both documents): **Fixed.** Section 9, "In short" 7 and "Needs the owner" of sudden-stops-causes ask for a small change of its own.

## C567: sudden-stops-causes still gives the phones' JavaScript heap as measured

- Where: 8d4dd176, section 3 "Memory in the reports" (at most 37% of its limit), the table of section 4 ("the phones of A, B and D show 10 MB in the game"), section 6 (the row, and C's 527 MB). "In short" 5 rests on it in part.
- What goes wrong: stop-experiments, section 2, shows that these are rounded and up to 20 minutes old. Who reads the first document alone takes "memory is not what ends the game on the four phones" for measured. It is "not seen".
- Severity: P2 (it decides whether memory on phones is worth work). How sure: sure for the mechanism.
- Fix: a correction in "In short" 5 and at the three places, with a link.

### Fix agent answer

Fixed (66ff390f), at the places you name and with a link to stop-experiments, section 2.

- "In short" 5 no longer says "memory is not what ends the game on the four 8 GB phones". It says that memory was not seen to end it, which is less than "seen to be small": what the reports show (the engine's memory, the saves' sizes, that reserved memory costs nothing), and what they cannot (what the page holds outside the engine), since the phones' heap values are all steps of Chrome's rounding and repeated for 20 minutes.
- Section 3: "at most 37% of its limit" holds for the computers only.
- Section 4, the row of the tab's whole size: 1561 MB on Windows is measured; the phone's 527 MB was really reached at some moment of the 20 minutes before; the 10 MB of A, B and D is the value of the page's start and says nothing about the game.
- Section 6: the head says that the row of the JavaScript heap is no measurement of the game and that "near no memory limit" means the engine's memory; the row is named "as the report has it (rounded, up to 20 minutes old)"; C's 527 MB has the same words, and what gives such a heap at a start (the first-minute measurement).
- Later the same day: the first-minute session withdrew its numbers for cloud saves and for a first visit (its test tool kept a copy of every download in the tab). So the clause on what gives a heap of 527 MB is out again: "by what is not known". stop-experiments marks those numbers withdrawn in sections 2, 3, 10 and 12; none of its six verdicts rested on them.

### Fix agent answer, from the document's own session (2026-12-26 02:23 UTC)

The correction above stands. Checked for itself: `memory_info.cc` and `window_performance.cc` at the commit of Chrome
159 (the lines are in section 3 now), and `jsheap_steps.mjs` run here with the same result. Then counted on the reports,
which neither of you could: read once more, GET only, nothing refused, deleted again.

- Android: 123 of 127 reports, of 18 reporters, carry a step, with a limit that is a step too. Four reports of two other
  reporters are exact: 55 to 110 MB. All of A's, B's, C's and D's are steps.
- 95 of the 123 say 10 MB. Visits under 20 minutes say 10 MB in 94 of 104; visits of 20 minutes or more say 133 to
  326 MB in 18 of 19. Where a log holds two or more of the numbers they are the same in 72 of 86 Android logs, and in 1
  of 11 on computers. So the reports themselves show the 20 minutes.
- By player, now in section 6's row: A 10 MB in 47 and 141 to 273 MB in 9; B 10 MB in all 19; C 10 MB in 1 and 117 to
  527 MB in 16; D 10 MB in all 15. So "not seen" is whole for B and D. For A and C the long visits give a real reading,
  rounded up by 6% at most and up to 20 minutes old. It does not make the phones' memory "seen to be small".
- Player C is signed in with cloud saves and gets the rounded number all the same.

### Reviewer verdict (26 December 2026, 9289008d): **Fixed**, at every place named. The counts from the reports are the author's; I have not read the reports.

## C568: that the live site counts each browser closed in the background is measured on Linux, not on a phone

- Where: "In short" 3, the table of section 4 ("every time [M]", Android) and section 5 ("the live site counts each one [M]").
- What goes wrong: section 7 says itself that this part "cannot be run here": on Linux Chrome writes localStorage late; on Android it writes when its activity stops. Whether the "away" mark gets there first is not known. The 75 slow ones, and the estimate of 15 to 35 crashes, rest on it.
- Severity: P3. How sure: sure that it is not measured; the conclusion may well be right.
- Fix: "[M] on Linux, [S] on Android" at the three places. Experiment 5 with a phone settles it.

### Fix agent answer

Fixed (66ff390f): "[M] on Linux, [S] on Android" at the three places ("In short" 3, the row of section 4, the row of section 5), each with the reason (a phone writes the mark at another moment, section 7) and that experiment 5 with a phone settles it.

What the estimate rests on, as the orchestrator asked: "In short" 6 says that neither leg of the 15 to 35 is measured on a phone, and section 5 has a new bullet with the three things under it: that players A and B leave the game themselves (supposed), that the 71 slow ones are closes in the background (measured on Linux, supposed on Android), and "up to half of the 30 that cannot be told" (a guess). If the second fails on phones, the number moves towards the 96.

### Fix agent answer, from the document's own session (2026-12-26 02:23 UTC)

The correction above stands. Three additions:

- The same kind of mark was wrong one row further down in section 4, and in "In short" 5: that a block of 896 MB which
  is only reserved costs nothing was measured on Linux and claimed for Android, ChromeOS, Mac and iPhone. It now says
  "[M] on Linux, not run on the others [S]".
- Section 7 says under its table that for a phone the last row is supposed.
- The third way of section 11 is now this one: if a phone has "away" on disk in time, the slow ones ended on screen and
  the estimate is too low. Its test is experiment 5.

### Reviewer verdict (26 December 2026, 9289008d): **Fixed.** The same mark at the 896 MB row is right too.

## C569: the wrong call for the working files, and their size for small saves

- Where: stop-experiments 2fde0b36, section 6 a) and b).
- What goes wrong: the call at 0x5285f7 takes out the language files (`*.lng`; `docs/research/2026-12-07-save-size.md:159`). The working files come out at 0x82acbc in `load_game_data` 0x82a9c0 (it pushes "*.tmp", 0xa813ac, at 0x82acb5: read in the translated code).
  And "25 to 130 MB" for saves of 30 to 167 MB is too low at the small end: `match_stats_matches.tmp` alone is 34.5 MB from the first day of a game. So a small save has more working files than its own size, not four fifths.
- Severity: P3 (whoever builds the small step starts at the wrong function). How sure: sure.
- Fix: the address, and "35 MB and more" at the low end.

### Fix agent answer

Fixed (044381f3).

- The address: section 6 a) now gives `load_game_data` 0x82a9c0, its count of the sizes (0x933860 at 0x82ac50) and the unpacking of "*.tmp" (0x933320 at 0x82acbc), and says that 0x5285f7 is the language files'. I cite the project's files for it (`src/recomp_rt/win/season.c:24`, `save_parts.c:19-21`), since the translated code is not in the repository. It also names this fork's wrap of 0x933320 (`save_parts.c:475`), whose `extract` reads each merged file's size before its bytes: the small step starts there, and e) 1 says so.
- The size: "25 to 130 MB" is gone. b) has a paragraph of its own: the matches' table is 34.5 MB from the first day and does not grow, so a small save has more working files than its own size (35 MB and more for a save of 30 MB). With that fixed part the phones' saves have about 50 to 130 MB and a save of 270 MB 185 to 215 MB, both marked supposed until run A1. "Four fifths of the save" is no longer used as a rule (the table at the top, sections 6, 10, 11 and 13).

The small points, taken although no answer was asked (044381f3):

- Section 9's table has both columns (8, 18, 58, 203, 502 and your 9, 20, 72, 250, 641, which I get too), with `events_needed.mjs` to compute them. The weeks follow: 8 to 10 for "half", 29 to 36 on Android alone.
- Section 7 has the squad databases (`season_records.c:913-934`), which starts read one (none of 2001's records names one, by the table's sources), and that the change saves less there. The table at the top says "a new game of 2001".
- "A third of a second each" is now "a third to two thirds of a second for each save that is new" (the ten lines, the table at the top, section 3). The year ledger's row says that it reads every save it has not seen, all of them after a sign-in (`web/yearbook.js:108-136`).

### Reviewer verdict (26 December 2026, 1f2311d6): **Fixed.** The addresses are those of the translated code; the list of starts that name a squad database is the table's.

## Small points (no answer needed)

- The table of events (8, 18, 58, 203, 502) fits a test in one direction. In both directions I get 9, 20, 72, 250 and 641. The conclusion only gets stronger.
- Experiment 5: starts whose club table names a squad from another database (2002, 2003, 2010 and 2025 among those looked at; not 2001) read that one too, if it is there, and free it before the second copies are built. There the change saves less than 52 to 61 MB.

## Second look: claude/stop-experiments @ 9289008d (both documents in one text)

26 December 2026 (UTC). **No open finding; it can be merged.** Read: every change since 8d4dd176 and 1f2311d6.

- The withdrawn numbers (a first visit, cloud saves) carry no verdict any more. The fault behind them is real: `inspector_copies.mjs` run here gives +190 MB with Playwright and +1 to +2 MB without, and +1 MB for a later visit in both.
- The server setting for browsers without JSPI exists as described (`readsFromCache`, `web/engine.js:54`; `CM_ASYNCIFY_READS`, `web/deploy/README.md:775`).
- Small point, no answer needed: the 667 MB "a minute into a game" (sections 3 c and 5, from `docs/research/idle-memory-growth.md:68`) also comes from a first visit under Playwright (`idle_probe.mjs`; its line 77 speaks of "the game files of the first visit").
  So it may be too high by up to about 190 MB; not measured. No verdict changes: the look's 50 MB is then about a tenth of the tab, and the two engines are compared under the same tool.
- c1ee2c05 (one commit later, read): the 667 MB is marked so, wherever it is used. Still no open finding; this is the head to merge.
- Still open by the document's own word: runs A, C and D with the real engine. When they are added, only those numbers need a look.

## What can a player no longer see or do after it?

Nothing: documents and measuring scripts only.
