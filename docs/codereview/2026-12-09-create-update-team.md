# Review: claude/create-update-team, head 41ec144d (7 commits on cfaa4704)

Reviewed 2026-12-09 13:04 UTC: the full review. No findings. Notes for the owner below.

## (1) A refused or failed add changes no byte

- `add` (web/dataset.js:440) refuses an unknown layout before anything (`layoutProblem`). In `write`, every refusal comes before the first change: no names, then a full club in `joinClub`, which throws before it writes a slot. Nothing after `joinClub` and `nameId` throws for the fields the page builds. When `write` throws, `add` drops the staff, player and (format 2) preferences rows and restores `changedFiles`.
- `addMade` refuses the layout and a full club before `nameId` can write a name row.
- `takeOverProblem` returns the layout line first, so `takeOver` writes nothing for an unknown layout.
- The malformed cases are all unit tests that check `output()` is byte-identical (web/test/dataset-format2.test.js, "format 2 not known (…)"): no table 22, a short table 22, table 22 in format 2, a staff id that is not its row, a preferences link or id that is not its row, and a player link past the players. The full-club refusal is the test "a refused add (a full club) leaves every file as it was".
- Pre-existing, format 1 too, not reachable from the page (no finding):
  - `addMade` with a name text the tables lack and a club id past club.dat (a national team, or NaN) writes the name row with `nameId`, then `add` → `joinClub` throws.
  - The name row stays, and its file is in `changedFiles` from before `add` saved it, so `output()` then has first_names.dat, second_names.dat and index.dat changed. I checked this with a scratch test in both formats.
  - The page cannot pass such a club: Create player's club comes from `clubs()` (club.dat rows only) through `clubByLabel`, and makeSquad uses the made club.
  - If a future caller passes untrusted fields, the guard is `club < this.count(0)` in `addMade`'s pre-check (refuse any club ≥ count(0)), or saving and restoring `added` and `changedFiles` around the name rows too.

## (2) The format 2 row recipe against the game's code (cm0102.exe, read for this review)

- Table 6 → 0x52c224 (no 157-byte buffer, `[0xae2404]` 0) → 0x52c2b0 calls 0x54e630 for the staff array `[0xae23bc]`. 0x54e630 reads `+0x3f` of the entry, `sub eax, 2`, and stops the game on any format but 2 (0x54e646..0x54e6b5, error line 0x33a). It then reads `count` rows of 0x6e bytes raw (0x54e6d5 / 0x54e704). So the new row is the game's own 110-byte record, read as written.
- Table 22 → 0x52c2e4, the preferences array `[0xae23c8]`, through 0x54fc10. It requires format 1 (`dec eax`, 0x54fc21) and reads rows of 0x34 bytes (0x54fcb3 / 0x54fcdf). 52 bytes: id, 6 clubs, 6 staff (`preferences_fields`, src/cm3/database.c:233).
- The new staff row: +0x61 is the player count (its new player row), +0x65 the preferences count (its new preferences row), +0x69 -1, and the preferences row's 12 links are -1. Each link is a row of its table or -1, which the id pass turns into pointers or none (`staff_fields`, src/cm3/database.c:160). `layoutProblem` requires the preferences count to equal the staff count, so the new preferences row's id is the new staff id. That keeps staff row i ↔ preferences row i, as in all 25 Library sets.
- The offsets: `output` rebuilds staff.dat table by table in offset order, then writes each table's count and new offset into index.dat. Bytes between and after the tables stay. The unit test checks the four offsets and every old byte.

## (3) +0x60 and +0x6d = 0

The game's own reserve rows, `blank_staff` in the loop from 0x52a1c2 over `[0xae23bc]` rows of 0x6e, write `bl` (0) at +0x60 (0x52a590) and at +0x6d (0x52a60a). They write -1 (`edi`) at +0x61 and +0x65, and a word at +0x69. 0 is the game's own value for a row it makes. The engine run (8 data sets, a season each) played with it.

## (4) Editing, and nothing taken away

- Format 1: `layoutProblem()` is null and the new block in editor.js (l.1027) shows nothing, so Add a player, edit and Create club are as before. editor-check is all ok.
- `form.onclick = null` clears only the new handler; the editor's own click handler is `addEventListener` (l.960).
- Format 2 "Add a player" is now behind `own-club`. Before this branch it was shown and then always refused at Apply ("… format of the game's own data only"), so no player had a working add there to lose.
- The second nation of an edited player with none keeps its own negative value (-1 in format 2, -2 in format 1). A player who had one and loses it gets -2, as before. Both are "none" for the id pass.
- Edits of existing players in an unknown layout still work (the unit test writes and reads back CA 61).
- The two removed lines ("… format of the game's own data only") are refusals, not features.

## (5) Early access

- No new key. Every way in on format 2 goes through `own-club`: Create club (`access()`, ownclub.js), Create player (`mountOwnPlayer`'s `access`), and Add a player on the Players pane (`ownClubAccess()`, editor.js l.1031). Nothing opens to a player whom `own-club` does not open to.
- The day of `own-club` is kept on the server (early.mjs, admin page), not in the repository. I did not open the live server, so I cannot say whether its 14 days have passed. If they have, format 2 opens to everyone at once (the research note's "Needs the owner").

## Tests at 41ec144d

- npm test: 557 pass, 0 fail, 6 skipped (the real-data tests need `CM_UT_DIR`; not run here, the Library sets are not in this container).
- I18N_STRICT=1 i18n-check: all ok.
- ownclub-check: all ok (153 ok).
- editor-check: all ok.
- The engine run (tools/web/make_club_set.mjs, tests/smoke/made_club_season.py) was not repeated here: no game folder.

## For the owner (from the research note, not defects)

- `own-club`'s day: if it has passed, every player gets Create club and Create player on Update Team sets at once.
- Two sets measure an earlier season than their own when edited (September 2005 Helvete: 2004; October 2003 Sawczuk: 2001). Any edit already does this; a made club makes it more common.
