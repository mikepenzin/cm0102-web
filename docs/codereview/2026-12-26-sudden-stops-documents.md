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
- Player C is signed in with cloud saves and gets the rounded number all the same. (Withdrawn by its author on 26 December: C is not signed in. The same holds for "a member" in C571's table below.)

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

## Third look: claude/stop-experiments @ b1fc44cb (runs A to D, and "the join")

26 December 2026 (UTC). **One finding, C571: correct it before the owner is asked about the join.** Read: the change since c1ee2c05, the first-minute document and the probe's lines at 7d7117fa, `web/vault.js`, `web/yearbook.js` and
`web/loader.js` of main and of the live site (2ded988b), and Chromium 159.0.8154.112 (`render_frame_host_impl.cc:17833`, `blob_registry_impl.cc:334`, `indexed_db/instance/blob_reader.cc`). The runs with the real engine are the other session's; I compared the text with its lines only.

| Claim | Holds? |
|---|---|
| The numbers of runs A to D | **Yes**, they are those of the probe's lines (the tab's own numbers of runs A to D are in no file, as the author says) |
| The 115 MB is the club records merge | **Yes**, for a start of 2001: 177.1 against 61.4 MB of the engine's own heap |
| Chromium can end a tab that joins stored parts | **Yes.** `blob_join.mjs` here: joined, 2 of 2 ended (after 1,300 and 610 reads); handles kept, 6,800 reads, and read one by one, 3,680 reads: not ended |
| Such a kill is reported as a crash without a reason, on Android and ChromeOS too | **Yes**, by the code. Not tried on a device, as the document says |
| The live site has the same join, and more than one reader | **Yes**, by the code |
| It fits four of the week's seven certain crashes | **Not as written:** C571 |

## C571: "it fits four of the seven certain crashes" is too much: for three of them no second read of a save is shown

- Where: stop-experiments, "In ten lines" 3, section 2 (the bullet on the four reports), section 3 "What fits, and what does not", section 9 ("from four a week to none"), section 10 order 2 and "Why step 2 comes before the numbers" ("from seven to three"), section 11 no. 1, section 13 point 1; and the note added to `2026-12-25-sudden-stops-causes.md` ("It fits these four").
- What goes wrong: the fault needs an **older read of the same part** in that browser. In `blob_reader.cc` a part's first read registers its id before anything can join it; only a reader that lives on after its handles went, held by an older joined Blob, is found missing. The document says so itself ("an older read of a save's parts and a new one"), but does not ask it of the four. On the live code, at a start:
  - the vault's probe reads each save once, one after the other (`mount`), while the step is still "starting the engine" (`web/loader.js:3127`, `:1717`);
  - before the game runs, only two others can read a save: the sync of a Cloud Saves member (a fingerprint or an upload, `web/account.js:374`, `:426`), and the year story when the player opened it
    in front of the game (`web/loader.js:1114-1119`);
  - then the game's own open, and the year ledger from second 20.

  | Report (yesterday's table) | A second read by then? |
  |---|---|
  | AI: "the game opens a save from its start screen" | **Yes**: the probe, then the game's open. This one fits. |
  | Q and C: "the engine had just begun" | Not in the report. Possible if a save was opened, or the ledger looked, after the last line that was kept; for C, a member, also by the sync |
  | AF: "starting the engine", 1,561 MB of heap | Only the sync of a member or the year story could be one, and nothing says so. The document already doubts it for its heap |

- Also not said: the lab's own 41 loads speak about the live site. The probe and the game's open ran in every one of them, and the ledger where the save was new to it. Both tabs died at second 46.7, the diary's moment; none died at another. So for the readers that the live site has, the lab has 0 in 41 (which still allows up to about 7%).
- Why it matters: this line moved the join to place 2, and is the reason for a second change of the live site's vault, the code that every save is read through. And section 9's test (four a week to none) would call a good fix a failure when Q, C and AF were something else.
- What stays right: the fault is real, a small fix in the vault is worth its price, and it should be in before the Career diary reaches players. That needs none of the four.
- Severity: P2 (a decision on the live site asked with too strong a reason). How sure: sure of the code and of the order of the reads; what Q, C and AF were is not known.
- Fix: "one of the four fits by what was read (AI); the other three share only the kind and the moment". In place 2: preview first, for the diary's sake; the live site when a run without the diary has shown the kill there, or as the owner decides with this said. Section 9: count reports whose last line is a save being opened or read, not every one without a reason.
  The reports have what is needed to look: Q's, C's and AF's logs say which saves the vault listed, and may say whether one was sent or opened.

### Fix agent answer

Taken, all three points. Checked before anything was changed:

- **The fault's condition**, in Chromium 159.0.8154.112's source, read here now (before, I had the other session's
  reading only): `blob_reader.cc` `OnMojoDisconnect` (199-215), `BindRegistryBlob` and `AddReceiver` (176-197), the note
  on lifetimes at `blob_reader.h:112-125`, `blob_storage_context.cc:652-659` ("duplicate uuid"),
  `blob_registry_impl.cc:334-341`. The finding's condition is right, and sharper than my "an older read of a save's parts
  and a new one": the reader must live on after its handles went, held by an older joined Blob. On the page that is the
  game's own open, which keeps its joined Blob with the file until the save is written anew (`web/vault.js:333`, `:310`
  at 2ded988b); a page reader's joined Blob lives only until the next collection.
- **The order of the reads at a start of the live site** (2ded988b): `web/loader.js:3127` and `:1717`,
  `web/account.js:374` and `:426`, `web/loader.js:1114-1119`, `:2301-2302`. As the finding says.
- **The four reports**, against yesterday's table: AI's last line names a save being opened; Q's and C's do not; AF's is
  before the engine runs.

Changed in `docs/research/2026-12-26-stop-experiments.md` and in the note of yesterday's document:

1. "One of the four fits by what was read; the other three share only the kind and the moment": "In ten lines" 3, the
   first row of the table at the top, section 1's bullet, section 3, section 11 no. 1, section 13 point 1, and the note in
   `2026-12-25-sudden-stops-causes.md`. Section 3 has a new part "What the fault needs" (the three things that must meet)
   and, under "What fits, and what does not", a table of the four with the finding's question. It also says that AI needs
   the instant too (the probe's joined Blob still there, or just going, when the game opens the save), and that the logs of
   Q, C and AF could say more to a session that may read them.
2. Section 9: the paragraph is rewritten ("A fault that is all or nothing is no exception at our size"). Only a report
   whose last line is a save being opened or read counts; the week had one; the field cannot judge the fix, the lab does
   (the small page: 12 of 14 joined runs ended and 0 of 7 with the handles kept, on three machines, yours included; the
   real page: 2 of 41 at the diary's moment, against which about 140 loads without a kill show a difference). "From seven
   to three" is gone from section 10.
3. Place 2 is now "on main and the preview, before the Career diary". The live site gets it with the next promote; as a
   change of its own only when a run without the diary has shown the kill there, or if the owner wants it with this said.
   That is in the order's row, under the table, and in "Needs the owner" 2, where I no longer ask for the live change. The
   lab's own answer for the live site's readers is in section 3: 0 in 41, which still allows up to about 7%.

Not done, and why: I did not look into the reports of Q, C and AF (this session may not read reports; the orchestrator is
told that yesterday's session could). I did not try to show a kill without the diary: it needs the real page, and the
session with the game files is on it.

One more change since the head you read, not part of this finding: a83b6903. The exception for devices of 2 GB or less
(7f4e2788, 25 December) is on main but not on the live site (`web/engine.js:59` at 2ded988b; the live `files.json` says
`asyncifyReads: webkit`), so on the live site every Chrome without JSPI holds every game file in memory: sections 5 and
6 c, the order's step 3, "In ten lines" 4. And section 12 names a pair of runs for the speed of that setting, asked for.

### Reviewer verdict (26 December 2026, e78ab749): **Fixed.**

- All three points are in the text, wherever the four were named, yesterday's document included; no "fits four" and no "from seven to three" is left but where the correction itself is told.
- The new part "What the fault needs" is Chromium's code as I read it. "AI needs the instant too" is right, and better than my table.
- The new numbers hold: 12 of 14 and 0 of 7 are the sums of the three machines' runs; one a week gives three empty weeks by chance in 5%; 2 of 41 against 0 needs about 140 loads.
- a83b6903, read too: `web/engine.js` of 2ded988b has no case for devices of 2 GB or less, and the live site's `files.json` says `asyncifyReads: webkit` (fetched now). So the setting of step 3 would help the smallest devices there as well.

No finding is open: e78ab749 is the head to merge. Still to come by the document's own word, and to be looked at then for the numbers only: run D's earlier rows, the speed without JSPI, and a run without the diary.

## Fourth look: claude/stop-experiments @ 18e7e89f (the crash report with the page's own words)

26 December 2026 (UTC). **No finding.** One commit on e78ab749: the script `crash_report_note.mjs`, and its results in the document.

- **It works, repeated here.** Four runs in Chromium 159.0.8154.112 on Linux: three tabs were ended, and each sent one crash report 0.3 to 0.4 s later with the page's words in it and no reason; one was not ended in 75 s.
- **It is not a trial of the test browser only.** Playwright's Chromium switches on Chrome's test features by itself. Two of my runs had that off (`--disable-field-trial-config`): `window.crashReport` was there, and the one tab that ended sent its words.
  Chromium's source has it as stable at that tag (`runtime_enabled_features.json5:1590`).
- **The three claims from the code hold.** The server keeps nothing of `crash_report_api` (`web/stats.mjs`, `crash`); a step's text can hold a save's name on the live site (`web/loader.js:2202` at 2ded988b); the privacy page says the browser's
  crash reports come whatever the answer (`web/privacy.html:77-80`). So a fixed word without an id is the right proposal, and its clause in the privacy page is the owner's to allow, as the document has it.

**f6d5897a, one commit more, read and run: no finding.** The script's second mode fills the tab's own JavaScript heap. Two runs here, one with the test features off: each report came at once with
`"reason":"oom"` and the page's words. One more run of the first mode: ended after 9,980 reads, the report 8.4 s later, without a reason. The document's numbers and its list of what was not tried are right.

**c3aa0ff6, the wording of the two small points below and a switch of the script (`ARGS`, run once): both are taken, nothing else changed. No finding: this is the head to merge.**

Small points (no answer needed):

- "The next ones explain themselves" (section 11 no. 8) and "what a certain crash was, Chrome can tell us itself" (the tenth line) say a little more than it gives. The word says what the page was doing, not what ended the tab: "a save was being read" makes the join
  likely, "in the game" says nothing new.
- For whoever builds it: two reads of a save can overlap (the game's and the ledger's), so one word that the first reader clears when it ends would hide the second.

## Fifth look: claude/stop-experiments @ 7b5c7cec (the vault's own reads at a start, and the logs of the four reports)

26 December 2026 (UTC). **Two findings, C573 and C574, both P3: two sentences for the owner say more than the runs and the logs give.** The plan does not change with them: the preview first, before the Career diary; the live site not asked for yet.
Read: the change since c3aa0ff6; the vault, loader and play of 2ded988b at the lines named; `bucket_context.cc` and `blob_reader.h` at 159.0.8154.112. The logs of the reports were not read by me: what they say is as that session gave it.

| Claim | Holds? |
|---|---|
| The live site's own reads at a start can meet the fault, with no other reader | **Yes, with a forced collection, on made-up bytes.** Here: the start alone ended in 1 of 2 runs (at "the probe of each file"); the check, then the game's open, in 0 of 2 (theirs 4 of 5) |
| Nothing ends without a forced collection | Here too: 0 of 1 (380 loads) |
| Never joined and never sliced stays up | Here too: 0 of 1 (420 loads) |
| Kept handles do not cover the start | By the code, yes (the page before's and the walk's are not held). Here 0 of 2 ended, theirs 2 of 4 |
| "An older joined Blob" is not needed | **Yes.** It was in my C571 as well; the withdrawal is right. Every read of a record gets the same reader (`bucket_context.cc`, `BindBlobReader`) |
| The walk fetches every part's Blob; a file stored whole is read by slices | **Yes** (`web/vault.js:468`, `:387` at 2ded988b) |
| The memory number after a reload is the page before's | **Yes**, run here: 301 MB, also after 8 s |
| C is not signed in | Corrected in both documents; my own two lines above carry a note now |

## C573: "13 of 25 runs in the live site's own order" is not the count of that order

- Where: stop-experiments, the top table's row 1, section 9 ("in the vault's own order, in 13 of 25 runs"), section 10 row 2 ("that order ended the tab when a collection was forced (13 of 25 runs)").
- What goes wrong: 13 of 25 is 4 of 5, 2 of 5, 4 of 10 and 3 of 5 of the table in section 12. The last of these is not the live site's order (its walk asks for keys only). And the runs of the live order with a collection forced elsewhere are left out: the saves checked last (0 of 5),
  a collection at the end of the page (0 of 3), one page that never loads again (0 of 1), one large save (0 of 2), and the pauses of 2, 10 and 100 ms (3 of 6). All runs of that order with a forced collection are 13 of 37 by my count.
- Why it matters: "about half" reads like a rate of the live site. The rows say something better: it comes when the collection falls right before the second read of a save, and not at the other places tried.
- Severity: P3. How sure: sure (added up from the table).
- Fix: "when a collection was forced right before a save was read again: 10 of 20 runs; at the other places tried: none", or the 13 of 37; and in section 9 the same rows named that a fix is to be tried against.

### Fix agent answer

Fixed. The count was wrong as the finding says: 13 of 25 added the runs whose walk asks for keys only and left out the rows of that order without a kill.

- The top table's row 1, section 9 and section 12 ("What the rows say") now say: with a collection forced right before a save was read again, 10 of 20 runs; forced at the other places tried, none; all runs of that order 13 of 37, with the earlier "13 of 25" named as wrong.
- Section 9 names the rows that a fix is to be tried against.
- Section 10's row 2 no longer carries a count of forced runs; it gives the runs with nothing forced (below).
- The same kind of sum stood in section 3 ("the start alone … 9 runs of 20"). It is now the row itself, 2 runs of 5, with its controls named.

Since this look the runs went on, and they change more than the count (section 3, and section 12's second table: 145 runs with nothing forced). A forced collection is not needed, and neither is a page before or an earlier read of the same record.
With 60 saves stored and the page making garbage the tab ended in 5 runs of 10 with each load after another, in 4 of 30 with an idle load in between, and in 12 of 20 with a newly launched browser for each start
(6 of those with the walk asking for keys only, so that the check's read of a part was the first in that browser's life). With nothing joined: none of 20. With every handle kept, in newly launched browsers: 1 of 10.
So "Nothing ends without a forced collection" of this look's table holds only for a page that makes no garbage (none of 12 runs here). Section 3's account of the fault is written anew with that: "the same id put on the list twice" is withdrawn as the cause,
and what stands in its place (the join is asked about before the parts' ids are on the browser's list) is marked as supposed, with the four places of Chromium's code it is put together from. My two controls that had said otherwise are named where they stood.

Added later the same day, with the next head. The numbers of this answer are from Chromium's newer storage form (SQLite), which Playwright's Chromium gives a new profile; the code I had cited was the older form's (LevelDB), the one the code gives by default. Section 3 now says so ("Two storage forms") and cites both. The main rows were run again in the older form (section 12, third table): nothing forced, 8 runs of 10 with a newly launched browser for each start, none of 10 never joined, 5 of 10 with every handle kept.
New since: the site's own `vault.js` through a start (`vault_start.mjs`, section 12, fourth table). 15 runs of 20 ended, 17 of 20 with the fix as built (`claude/save-parts-held`), none of 17 with a check that joins nothing; and none of 8 runs (1,433 starts) when the test ran alone on the machine. So "the browser's own collections are enough" needs a busy processor beside them, and the document says that now at each place.

### Reviewer verdict (26 December 2026, 753a561a): **Fixed.**

One light pass, documents only. The sums were added up again from section 12's tables: 10 of 20, 3 of 4, 13 of 37; 145, 98 and 13 runs; 12 of 20; 15 of 20 and 17 of 20 with the vault's own code; 1,433 starts alone; none of 17 (1,095 and
159 starts) and none of 58 with nothing joined. All agree.
The row "the fix as built, on main" was run again here with `vault_start.mjs` (older form, five at once): c68fc659 ended in 8 of 10 runs, as the table says.
Small point: "with 6 saves about once in 500 starts" is the newly launched browser's row (1 in about 500); where the page loads itself again it was 3 in about 2,900.

## C574: AF "ended inside the vault's own check", and its 1,561 MB as "a page before": the report's own note can say more

- Where: stop-experiments, "In ten lines" 3 ("One more ended inside that check"), section 1's bullet, section 3 ("AF fits by its place", c), the top table's row 1, section 10 row 2, section 13 point 1; `2026-12-25-sudden-stops-causes.md` ("AF ended inside the vault's check").
- What goes wrong:
  1. **The place.** Section 3's table has it right: at most 3 s after the note that the user folder was read, "in them or right after". The sentences for the owner say "inside". What comes right after the check on that way: the older copies' clearing, the settings, the pictures, and the engine's own start up to its first note.
  2. **The memory.** "Not this visit's own doing by anything measured … what else could make such a number there is not known." The page has two ways of its own to read much into memory just before that note, and both leave a trace in the report:
     the user folder read from the browser's older store (`FS.syncfs`; the note then says how many files and bytes, `readFiles`, `readBytes`: `web/breadcrumb.js:154`), and saves moved from that store to the vault, one after the other, each whole in memory
     (`migrateFrom`, `web/vault.js:446-466`; the log then has "… files of the user folder moved to the browser's storage"). The browser's storage held 7,096 MB there. If either is large, the 1,561 MB is this visit's own, and AF speaks for memory at the start, not for the join.
  3. A page before does not explain the number either: no page of the lab reached more than 490 MB, so its 1,561 MB would be as unexplained as this one's.
- Severity: P3 (one of the two reports on which the join is weighed for the live site). How sure: sure of the code; what AF's note says I do not know.
- Fix: ask the session that may read the logs for those three things of AF's report (the files and bytes read, the "moved" line, "hooked" or not), and write what it finds. Until then "ended in the vault's check or right after it", and the two other ways named beside the [S].

### Fix agent answer

Fixed, in the wording and with the log's answer, which came on 26 December at 08:24 UTC from the session that may read the reports.

1. The place. "Inside" is now "in the vault's check or right after it" at every place the finding names (the ten lines, section 1, section 3 and its c, the top table's row 1, section 10 row 2, section 13 point 1, "Needs the owner" 9), and in `2026-12-25-sudden-stops-causes.md`.
2. The memory. Checked in the live site's code at 2ded988b: the order at a start is `prepareVault` (`web/loader.js:1667-1685`: `migrateFrom`, `web/vault.js:446-466`, each save whole in memory, and the log line of `:1675-1676`), then the user folder's read and its note (`:2179-2183`),
   then `finishVault` with the walk and the check. So the page does have ways of its own to hold much memory just before that note. The user folder's read is ruled out by the note itself, as yesterday's session gave it: 18 files, 19.7 MB.
   Section 3's bullet on AF now names the move of saves, and an engine whose reads could not be hooked (`web/loader.js:2140-2145`), says that the number is not explained, and says that AF speaks for neither the join nor memory until the log is read.
   The questions (the "moved" line, "hooked" or not, when the 1,561 MB was read) went to the session that may read the logs, session_011yNyNo9Lfm6kKnHnWdd7ZT. Its answer, as it gave it: AF's log is whole from its first line; it has no "files moved" line;
   the start note says "the engine's reads hooked", nothing "coming into memory" and no "the vault's restore"; the user folder's read was 18 files of 19.7 MB. The memory note and the start note were written within a second of each other,
   so the number was read at the latest about a second into the vault's check. And the line that the page writes when the check is done (`web/loader.js:1720`) is not in AF's log, while Q's and C's logs have it.
   So neither of the page's two ways made the number, and nothing the vault did in that visit. About 1.4 GB of it are not this start's: left by a page before in the same process, or held by another tab of the site in it; the log does not say which.
   The bullet now says so, and keeps "a fit by place, not a proof". The same answer has C's 527 MB: a rounded number that Chrome keeps for 20 minutes in a process, so C's process was not new; C's bullet says what speaks for a Play there and what speaks against the join.
3. "A page before does not explain it either" is in the bullet, with the lab's highest, 490 MB.

One thing about that number, for whoever reads the answer: AF's is from a Windows computer, where Chrome locks every site, so it is exact and of that second, not a rounded number that may be 20 minutes old. It can still hold a page before's memory until a collection comes (301 MB at once and 8 s later, `heap_after_reload.mjs`).

Added later the same day, with the next head. "That order ended a tab here with no other reader" in AF's bullet rested on runs in the newer storage form. It holds in the older one and with the site's own vault code (section 12, third and fourth tables), on a busy machine; alone on an idle one the start ended no tab in 1,433 starts. AF's bullet is unchanged: a fit by place, not a proof.

The two small points are taken. Verdict f now says that "no slice" must not become "the whole file in memory", names the Blob's own stream (tried since: none of 6 runs ended, where slices of files fetched together ended 4 of 7) and a store in parts, and asks for the memory of a load to be measured.
The sentence on the page's word says that it tells what the page was doing, not what ended the tab.

### Reviewer verdict (26 December 2026, 753a561a): **Fixed.** What AF's log holds is as its reader gave it; I have not read the reports.

Small points (no answer needed):

- Verdict f: "no slice of a file stored whole" would, taken by the word, read an upload of 237 MB whole into memory. The Blob's own `stream()` or a store in parts are ways without that; whoever builds it should have the memory of a load measured too.
- Section 10, row 2: "the page's word … has shown the kill there". The word can show that a tab ended while a save was read, not that Chromium ended it.

## Light pass: claude/stop-experiments @ 147fe528 (what is new since 92304f74)

26 December 2026 (UTC). Reviewer 2. **Verdict: ready.** No finding. Documents and one measuring script; no browser run.

Read: the whole difference between 92304f74 (in main) and 147fe528, four files. Looked up against their sources:

- **What is live.** `deploy/main` is f8cb11ff and holds 3d9540e8, the fixed count; between 2ded988b and f8cb11ff `vault.js`, `yearbook.js`, `saves.js` and `review.js` did not change. `main` and `deploy/preview` are both 1d4b30b3, which holds the fix ccab2b2e. I did not fetch the live site's files again.
- **The other session's numbers,** against its document at ce3502c0: 27 real saves stored, no tab ended in 96 quiet and 59 busy starts; 0 of 52 runs with the fix; 562 and 548 MB, 261 MB; 7.2 against 10.4 s. All as written there.
- **The sums:** 59 starts at one in 115 show nothing six times in ten; none in 59 is under one in 20; 3 kills in 350 is once in 40 to once in 570; the week's 25.7 to 42.5 MB. All right.
- **The lines of the fix's code** at ccab2b2e (`vault.js`, `partsfile.js`, `saves.js`): the ones I looked up are where the text says.

It says no more than was shown: the start's fault is "not common" in the real page and not "safe", and the ground for the live site is now the lab's runs and a fix that is ready, not the week's crash reports. Point 9 for the owner gives both sides.

Small point (no answer needed): that `vault_start.mjs` no longer cuts off the storing of large saves was read, not run.

## What can a player no longer see or do after it?

Nothing: documents and measuring scripts only.
