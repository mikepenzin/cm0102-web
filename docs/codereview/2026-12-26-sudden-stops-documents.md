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

## C567: sudden-stops-causes still gives the phones' JavaScript heap as measured

- Where: 8d4dd176, section 3 "Memory in the reports" (at most 37% of its limit), the table of section 4 ("the phones of A, B and D show 10 MB in the game"), section 6 (the row, and C's 527 MB). "In short" 5 rests on it in part.
- What goes wrong: stop-experiments, section 2, shows that these are rounded and up to 20 minutes old. Who reads the first document alone takes "memory is not what ends the game on the four phones" for measured. It is "not seen".
- Severity: P2 (it decides whether memory on phones is worth work). How sure: sure for the mechanism.
- Fix: a correction in "In short" 5 and at the three places, with a link.

## C568: that the live site counts each browser closed in the background is measured on Linux, not on a phone

- Where: "In short" 3, the table of section 4 ("every time [M]", Android) and section 5 ("the live site counts each one [M]").
- What goes wrong: section 7 says itself that this part "cannot be run here": on Linux Chrome writes localStorage late; on Android it writes when its activity stops. Whether the "away" mark gets there first is not known. The 75 slow ones, and the estimate of 15 to 35 crashes, rest on it.
- Severity: P3. How sure: sure that it is not measured; the conclusion may well be right.
- Fix: "[M] on Linux, [S] on Android" at the three places. Experiment 5 with a phone settles it.

## C569: the wrong call for the working files, and their size for small saves

- Where: stop-experiments 2fde0b36, section 6 a) and b).
- What goes wrong: the call at 0x5285f7 takes out the language files (`*.lng`; `docs/research/2026-12-07-save-size.md:159`). The working files come out at 0x82acbc in `load_game_data` 0x82a9c0 (it pushes "*.tmp", 0xa813ac, at 0x82acb5: read in the translated code).
  And "25 to 130 MB" for saves of 30 to 167 MB is too low at the small end: `match_stats_matches.tmp` alone is 34.5 MB from the first day of a game. So a small save has more working files than its own size, not four fifths.
- Severity: P3 (whoever builds the small step starts at the wrong function). How sure: sure.
- Fix: the address, and "35 MB and more" at the low end.

## Small points (no answer needed)

- The table of events (8, 18, 58, 203, 502) fits a test in one direction. In both directions I get 9, 20, 72, 250 and 641. The conclusion only gets stronger.
- Experiment 5: starts whose club table names a squad from another database (2002, 2003, 2010 and 2025 among those looked at; not 2001) read that one too, if it is there, and free it before the second copies are built. There the change saves less than 52 to 61 MB.

## What can a player no longer see or do after it?

Nothing: documents and measuring scripts only.
