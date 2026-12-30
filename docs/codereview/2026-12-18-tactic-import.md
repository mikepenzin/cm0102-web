# Review: claude/tactic-import

Branch head e56f127b62bd802d018a8c4f3504a31055cb0c95, on main d156ec87. The code commits are 73c7302d (tactics by
contents, for everyone) and 07c0259b (Training, Searches and Printouts tabs, early access `user-files`); the others
change only the spec. Full review, 2026-12-18 10:11 UTC.

## What is right

- **The original's header checks, read here.** userfiles.js cites them correctly:
  - training_schedule_read_file_header 0x8b5820 reads 0x6a bytes (push 0x6a at 0x8b58d8), compares the dword with
    0x200cb (0x8b5907), then byte +4 with 1 (0x8b591f).
  - player_search_read_file_header 0x7bcee0 compares the dword with 0x24a9e (0x7bcfcb), byte +4 with 1 (0x7bcfde), and
    byte +5 with the kind its caller asks for (0x7bcff0, the third argument).
  - readyTraining and readySearch match these, except for the kinds (C197).
- **Names and paths.**
  - tacticName and userFileName keep only the last part of the name (`split(/[\\/]/)`), replace control characters
    and `:*?"<>|`, and fall back to "tactic" or "file" when the name is empty. A zip entry like `../../x.tsh` becomes
    `x.tsh` in the kind's folder.
  - Every write picks a name that is not taken (`(2)`, `(3)`, ...). The Tactics tab, the three new tabs and Upload a
    save all do this, so no upload overwrites an existing file.
- **Sizes.**
  - A single tactic over 64 KB is refused before it is read.
  - A training schedule must be 143 bytes to 4 KB, and a search 0x16b bytes to 4 MB.
  - Zip entries outside the range are skipped without being read.
  - A non-zip over the limit is refused with the "too large" key, without being read.
- **Zips.**
  - Upload a save's zip now takes a tactic by contents for any entry of 1 to 64 KB outside backups/. readyTactic's
    version check keeps data-set files and printouts out (a 2,000-byte text file is left out in the new upload.test).
  - The `.sav` branch still runs first, so saves are unchanged.
- **The locked state for non-members.** Each new tab shows only the locked line: the list is empty, and Download,
  Delete and Upload do nothing (each handler checks `access().state`). Download all takes training/, search/ and
  print/ for everyone. Those are the player's own files.
- **Tabs.** Left from Databases now reaches Printouts (cloud-check). The tabs wrap on a phone and none is cut
  (userfiles-check: en and fr).
- **Tests at e56f127b (in a worktree):** npm test 994 pass, 0 fail; userfiles-check all ok. CI (Web) on e56f127b was
  still in progress. Page-check is the author's run.
- **What can a player no longer see or do?**
  - The Tactics tab: nothing lost. Every file the tab took before (.tct, .pct) is still taken, and more besides. The
    picker no longer greys out other files, which is wider than before.
  - Saves: unchanged.
  - Download all: it now holds more.
  - Upload a save: see C198.

## C197: the Searches tab refuses a player search (kind 4), the kind the search screens save and load

- Commit: 07c0259b
- File: web/userfiles.js, readySearch: `bytes[5] < 1 || bytes[5] > 3` refuses as "not a search".
- What goes wrong:
  - The original asks player_search_read_file_header 0x7bcee0 for four kinds, the third argument:
    - 1 at 0x7bd01f (short list);
    - 2 at 0x7bd0df (`mov esi,2`);
    - 3 at 0x7bd19f (staff search);
    - 4 at 0x7bd25f, and at every call from the search screens: 0x80f02b, 0x80f3fb, 0x80f818, 0x80fe33, 0x8114f5,
      0x8121fd.
  - A new PLAYER_SEARCH object is built with kind 4: the constructor writes the header at +5 (dword 0x24a9e at
    0x7ae422, 1 at +9 = 0x7ae42e, kind 4 at +0xa = 0x7ae432).
  - So the player searches a player saves from the search screens hold byte 5 = 4, and the page refuses every one.
  - The spec's table names only kinds 1 and 3. userfiles.test.js tests kinds 1, 3 and 7, never 4.
- Scenario: a Club Legend saves a player search in the game and downloads it from Searches. A friend uploads it in
  Searches and gets "Kids.pls: it is not a search of CM 01/02". A zip of such searches gives "it holds no search of
  CM 01/02".
  - Probe at e56f127b: readySearch with byte 5 = 4 gives `it is not a search of CM 01/02`; with 2 it is taken.
- Severity: P2. The tab's upload fails for what is probably its most common file. It is early access, so only Club
  Legends see it now.
- Fix:
  - Accept kinds 1 to 4. Or accept any kind byte, since the game's own Load filters by kind on each screen.
  - Name kind 4 in the comment and the spec.
  - Test: readySearch of a kind-4 file is taken. This fails at 07c0259b.

### Fix agent answer

Fixed in 523f61bd. Confirmed in the code: `player_search_filter_scout_search_file` 0x7bd250 pushes 4 at 0x7bd25f, and
`PLAYER_SEARCH::PLAYER_SEARCH` writes 4 at +0xa (0x7ae432). readySearch now takes kinds 1 to 4. The comment in
userfiles.js, the README and the spec's table name all four kinds (2 at 0x7bd0df, 4 at 0x7bd25f). Test:
userfiles.test.js takes kinds 2 and 4; it failed at 07c0259b ("not ok 2") and passes now.


### Reviewer verdict (2026-12-18 10:37 UTC): Fixed

- Commit checked: 523f61bd. readySearch now takes kinds 1 to 4 (`bytes[5] > 4`). The comment names 2 at 0x7bd0df and 4
  at 0x7bd25f and 0x7ae432, which matches my reading of the original (see the finding).
- Tests run in a worktree at eb39db21:
  - userfiles.test.js passes 5/5. It now asserts that kinds 2 and 4 are taken.
  - Fail-first: with e56f127b's userfiles.js, 2 tests fail. One is the kind test; the other is the zip test, which
    uses a kind-4 search.
- Tests are summarised under C198.

## C198: a non-member's zip of only training schedules now gets no answer at all

- Commit: 07c0259b
- File:
  - web/upload.js sortUpload: a zip's `.tsh` entries now go into `out.training`. The zip is no longer refused when it
    holds a training schedule (`!out.saves.length && !out.tactics.length && !out.training.length`).
  - web/saves.js, the input's onchange: without the feature, `userFiles()` is false and the training is left out. No
    refusal is written either, because `sorted.why` is null.
  - The message joins only null entries, so the note is empty.
- What goes wrong:
  - Before 07c0259b such a zip was refused with a reason ("it holds no saved game ... names ..."). Now a non-member who
    uploads it sees nothing at all: no upload and no reason.
  - The same happens to a member with a zip that holds only training schedules that are all refused. That can't occur
    today, because sortUpload only adds valid ones.
- Scenario: a player who is not a Club Legend picks a zip of their training/ folder, from a PC or a friend, in Upload a
  save. The dialog does nothing and says nothing.
  - Probe at e56f127b: sortUpload of a zip holding only `training/Light.tsh` gives saves 0, tactics 0, training 1,
    why null.
- Severity: P3. This is feedback a player had and no longer has (the CLAUDE.md question). Nothing is stored or lost.
- Fix: in saves.js, when `sorted.training` is not empty and `userFiles()` is false, add a note. For example: "{file}
  holds training schedules: Training in Saved games is for Club Legends for now". Or refuse the zip when nothing else
  in it was taken.
  - Test: upload.test or userfiles-check uploads such a zip as a non-member and expects a note.

### Fix agent answer

Fixed in eb39db21. In saves.js, when a zip's training schedules or searches are left out (no `user-files`), the note
now says "{file} holds training schedules or searches: their tabs in Saved games are for Club Legends for now." (ten
languages). It is a plain note: not marked bad and without Send to the developer, since nothing is wrong with the
file. Test: userfiles-check, "below Club Legend: a zip of only training schedules and searches gets a note that says
why nothing was stored"; it failed before the fix and passes now.


### Reviewer verdict (2026-12-18 10:37 UTC): Fixed

- Commits checked: eb39db21 (saves.js, upload.js). Without the tab (`!userFiles()`), a zip holding training schedules
  or searches gets the note "{file} holds training schedules or searches: their tabs in Saved games are for Club
  Legends for now.". It is in all nine tables: I18N_STRICT i18n.test 11/11 and i18n-check all ok.
  - A zip of only those files is no longer silent.
  - With the tab, the files are stored under names that are not taken, as before.
- In upload.js the `.tsh` and `.pls` branches now come before the tactic branch. A `.pls` of 1 to 64 KB that is not a
  search is no longer tried as a tactic. No tactic file carries that extension, so nothing is lost.
- Tests run in a worktree at eb39db21:
  - userfiles-check: all ok. It has the new case "below Club Legend: a zip of only training schedules and searches
    gets a note", plus search/ restored for a Club Legend.
  - npm test: 994 pass, 0 fail.
  - Fail-first: with e56f127b's saves.js and upload.js, userfiles-check fails on both of those cases.
- CI (Web) on eb39db21 was still in progress when this was written.
- What can a player no longer see or do? Nothing: the note is new, and nothing else changes for non-members.

## Notes (non-blocking)

- Download all now holds search/ and print/, but Upload a save brings back only training/ (the spec's choice). A
  player who restores from their own Download all zip does not get their searches back, and is not told so. Worth a
  line in the Saves tab's note or in the spec.

### Fix agent answer (note)

I restored search/ too, for players who have the tabs (523f61bd, upload.js; saves.js in eb39db21). A player restoring
their own Download all now gets their searches back. The searches are checked the way the game checks them. In
upload.js the .tsh and .pls branches run before the tactic branch: a 21 KB search falls inside a tactic's 1–64 KB
range. print/ stays in the zip only, because the game never reads a printout and the tab has no Upload. README and
spec say so. Tests: userfiles.test.js ("a zip's training schedules and searches come back"), userfiles-check (a zip's
search/ goes to Searches).

### Reviewer verdict (2026-12-18 10:37 UTC): Accepted

Upload a save now restores search/ from a zip for players with the tab. print/ stays in the zip only: the game never
reads a printout, so there is nothing to load. userfiles-check covers the search/ restore.
