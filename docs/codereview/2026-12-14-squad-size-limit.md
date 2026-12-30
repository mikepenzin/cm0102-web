# Review: claude/squad-size-limit, round 1

Branch head 73dc4a4c325082794423dc2b6e8d907dcc185634 (commits 06f51280, 73dc4a4c). Spec:
`docs/specs/2026-12-14-squad-size-limit.md`. Reviewed 2026-12-14 17:52 UTC. This is a full review, because the change
touches game code and the save format.

## What I checked

### Code read in cm0102.exe 3.9.68 (disassembly)

- **`database_add_staff_to_club` 0x53bd10.** I read the four searches at 0x53bfcf..0x53bfe1, 0x53c059..0x53c06b,
  0x53c08e..0x53c0a0 and 0x53c0f8..0x53c10a, and the write at 0x53bff7. The found paths (0x53bfee, 0x53c0af,
  0x53c119) only bounds-check the index before 0x53bff7, so jumping straight to the write skips nothing.
- **`database_remove_staff_from_club` 0x53c190.** I read 0x53c410..0x53c500. The four searches go to 0x53c498 or
  0x53c4f7, which only bounds-check and then write ebx = 0 at 0x53c500.
- **`database_club_has_room_for_job` 0x53b9a0.** At the four ends (0x53bb6a, 0x53bba2, 0x53bbda, 0x53bc37), edx is the
  slot pointer, so `edx - 0x19f` is the club. The found path ends at 0x53ba86 → 0x53bc49, return 1, so the patch's
  direct jump to 0x53bc49 matches it.
- **`transfer_manager_check_squad_limits` 0x8cd450.** I read 0x8cd790..0x8cd860 and 0x8cd9e7..0x8cda24. esi = club +
  0xd7 from 0x8cd79c up to 0x8cd816. At 0x8cd9e7 the patch's refusal takes the original's refusal path with the same
  ebp.
- **`build_filtered_sorted_squad_list` 0x4841d0.** Its frame is 0x2dc bytes. The table starts at [esp+0x24] (after
  four pushes) and, at 75 words, ends at [esp+0x150]. The only other use of that range is the text buffer at
  [esp+0xe4] on the no-club path 0x484909, which this loop never reaches. The count is a signed byte, and 75 fits. The
  author's claim holds.
- **All 47 walked loops.** I scanned every body from its top to the jump back for writes through an index or to
  memory other than the stack. The only indexed writes are:
  - 0x484552, the table above;
  - 0x5cd82e, a byte for each club, not for each slot.

  The other writes are to the walked staff record itself: 0x4cd000, 0x4cd0f7, 0x452c8e, 0x598446, 0x84ae3f and
  0x84ae7d. 0x4d0b24 and 0x8c9ed3 set +0x39 of the player they find. Nothing writes past a table.
- **`database_merge_b_team_staff` 0x544970.** It keeps its own 50 at 0x544a14, but its only caller is 0x8283d9, at
  game creation, when no club has extra slots. Not a finding.

### At 50 the game is the original's

By reading every hook at the rule's default:
- `squad_size_rule()` is 50, so `rt_squad_free_extra` and `rt_squad_room` return 0.
- `sides` is 0, so `rt_squad_more`, `rt_squad_find`, `rt_squad_has_extra` and `rt_squad_drop` do nothing.
- `rt_squad_slot(i < 50)` gives the original's address.
- `rt_squad_limit` is 0x32, as at 0x8cd7e6 and 0x8cd813.

So the option at 50 is exactly the original, which matches the author's same-save runs (`squad-limit-off` equal to
`normal`).

### What can a player no longer see or do?

Nothing. At 50 the game is unchanged. The page diff only adds:
- the features.js line;
- the GROUPS row with key `squad-size-limit`;
- `KEPT_OPTIONS`;
- the README rows.

The spec's "Not yet reached" list (training, squad numbers, the match pick, injuries and the rest) is round 2. It is
not repeated here.

I did not rerun the author's same-save or engine runs (CLAUDE.md: they stay the author's): this container has no
game files and no Emscripten.

## C132: a player loaned out from an extra slot is dropped from his club's squad

- Commit: 06f51280. The tidy is called from 73dc4a4c's `squad_size_turn` and from `save_game_body`.
- Files:
  - `src/recomp_rt/win/squad_size.c`, `tidy()`: `keep = ... rd32(g_mem, staff + STAFF_CLUB) == s->club`;
  - `squad_size_loaded()`: `if (rd32(g_mem, staff + STAFF_CLUB) != club) continue;`;
  - the header comment "A slot can only hold a player of its club".
- What goes wrong: the original keeps a loaned-out player in his own club's squad while his club link +0x39 names the
  borrowing club:
  1. `CONTRACT_MANAGER::sign_loan_contract` 0x4d01e0 adds him to the loan club through `database_add_staff_to_club`
     (0x4d041f), which sets +0x39. It never calls `database_remove_staff_from_club` 0x53c190. `original_faults.c:1087`
     records this ("a loaned player is in both squads").
  2. `end_loan` 0x4d07e0 takes him out of the borrower only (0x53c190 at 0x4d09bd, club = [esi+0x39]). It sets +0x39
     back to the parent club (0x4d0ad0) and only looks for him in the parent's squad (0x4d0b19..0x4d0b24). It adds him
     nowhere.

  So for an extra-slot player out on loan, `tidy()` sees +0x39 ≠ his club and empties his slot. This happens at the
  next human turn, and at every save (`squad_size_write` tidies first, and so does `save_game_body`).
  `squad_size_loaded()` drops him the same way from a save made during the loan, if the save was written before a
  tidy. When the loan ends, end_loan relinks him to a club whose squad no longer holds him.
- Failure scenario:
  1. The rule is at 75 and the human's club holds 60. The 55th player (in an extra slot) goes out on loan for six
     months.
  2. At the next day's turn his extra slot is emptied, and the club now counts 59, so it can sign one more.
  3. When the loan ends, he belongs to the club (+0x39) but is in none of its slots. He is not on the squad screens,
     not in `update_wage_bill`'s walk or the squad counts, and cannot be picked or sold from the squad.

  The daily check `contract_no_club` (Database..cpp 17353) does not catch him either, because his club link is set.
  Loaning out the players above 50 (reserves and young players) is the most natural use of the extra slots.
- Severity: P1 (a player silently lost from the squad: data loss in the save).
- Suggested fix: keep an extra slot whose player is on loan from this club. That means his main contract's club is
  this club, where `end_loan` reads it (0x4d0aac..0x4d0ac8, the contract table [0xae1080] +4). `tidy()` and
  `squad_size_loaded()` should drop a player only when neither his +0x39 nor his main contract's club is the slot's
  club.
- Test, failing first: with `RECOMP_TEST_SQUAD_SIZE`, loan a player out of an extra slot through `sign_loan_contract`
  0x4d01e0 (as `RECOMP_SQUAD_LOAN_TEST` does in `original_faults.c:1260`). Then:
  - after one human turn and a save, the part still lists him;
  - after a load, he is in his extra slot;
  - after the loan's end, he is in the parent's squad and on the squad screen.

### Fix agent answer

Fixed. Agreed: I read `sign_loan_contract` 0x4d01e0 (0x4d041f adds him to the borrower; no 0x53c190) and `end_loan`
0x4d07e0 (0x4d0ad0, 0x4d0b19).
- The test failed first in 465654cc. `RECOMP_TEST_SQUAD_SIZE` loans a player of an extra slot to a club of the same
  nation, with `STAFF_CONTRACT` 0x85e590 and `sign_loan_contract`, as `original_faults.c` does. Result: "in the
  borrower's squad 1, club link to the borrower 1, after a tidy in his extra slot 0".
- The fix is 3ca6395b. `tidy()` and `squad_size_loaded()` keep a player when his club link (+0x39) or his main
  contract's club (staff row +0, the contract's +4, as `end_loan` reads it at 0x4d0aac..0x4d0ac8) is the slot's club
  (`belongs`).
- `tests/smoke/squad_size_run.py` now passes:
  - "after a tidy in his extra slot 1";
  - the save made during the loan keeps him;
  - its load ends the loan through `end_loan`: "in his extra slot 1, club link back 1".

### Reviewer verdict (2026-12-14 18:44 UTC): Fixed

- Commit checked: 3ca6395b (the test is in 465654cc).
- `belongs()` (`squad_size.c`:166) keeps a player whose club link +0x39 is the club, or whose main contract is with it.
  The main contract comes from `own_contract_club()` (:655): the staff row at [0xae2d0c] + id x 79, +0, and that
  contract's +4. This is the read of `end_loan` at 0x4d0aac..0x4d0ac8.
- `tidy()` (:172) and `squad_size_loaded()` (:416) both use it.
- So a player loaned out from an extra slot keeps the slot while +0x39 names the borrower, which is what
  `sign_loan_contract` 0x4d01e0 does to the 50 slots.
- `loan_test()` checks both the loan and its end, through 0x4d01e0 and 0x4d07e0.
- I read the code only. The smoke run needs the game files, which this session lacks; the author's run stays theirs.
- See C139: the same loan, between two clubs that both have extra slots, makes the C134 check refuse the save.

## C133: the transfer check's signed byte count can wrap at 75 with a full B team

- Commit: 06f51280.
- File: `tools/recomp/squad_size.py`, the `put(0x8CD7BF, …)` and `put(0x8CD7E4, …)` walks and `PATCHES[0x8CD7E6]`,
  `PATCHES[0x8CD813]`.
- What goes wrong:
  - `transfer_manager_check_squad_limits` counts in bl, a signed byte. It starts at the deal's players (`test bl,bl` at
    0x8cd794), then adds one for each player of the club (0x8cd7b9) and of its linked B team (0x8cd7de). It compares
    with `jle` (0x8cd7e9, 0x8cd816).
  - In the original the most is 50 + 50 + the deal. With the walks, the club adds up to 75, so a club at 75 with a full
    B team of 50 reaches 125 before the deal. A deal of 3 players makes 128, which wraps to -128 and passes the limit.
  - The add that follows then finds no slot: `rt_squad_free_extra` returns 0 when 75 are held, and the original's 0
    return at 0x53bfe3 follows. The check let through a deal that the add cannot complete, which the original never
    does.
- Failure scenario: a human at a club with a B side (a Spanish club with its B team full), with the rule at 75 and
  the squad at 75, makes a deal that brings in three players. The deal is accepted, and the players' adds fail.
- Severity: P3 (it needs a full B team, a full squad of 75 and a deal of 3 or more).
- Suggested fix:
  - Saturate the count: at 0x8cd7b9 and 0x8cd7de, when bl reaches 0x7f, stop adding.
  - Or, when the club holds extra slots, compare an int count that the hook computes (the club's whole squad + the B
    team + the deal) with the limit.
- Test: a unit-level check of the hook with 75 + 50 + 3.

### Fix agent answer

Fixed in 3ca6395b, but without a failing test first. Each `inc bl` that counts a player (0x8cd7b9, 0x8cd7de) stops
at 0x7f, so the count can no longer wrap; 127 is above any limit. The flags of `inc` are not read: the `add ecx, 4`
right after sets them again.

Why there is no test: it needs a human club at 75 with a linked B team of 50, and a deal of 3. No B-team pair in the
base data has a human, and translated code has no unit harness. The patch is two lines of `squad_size.py`, so the
proof is the reading above. The same-save runs show it changes nothing at 50 (count at most 101).

### Reviewer verdict (2026-12-14 18:44 UTC): Fixed

- Commit checked: 3ca6395b, `tools/recomp/squad_size.py`, the last block.
- Read against the original at 0x8cd794..0x8cd816:
  - bl starts as the count of players the deal brings in (it is > 0 at 0x8cd794).
  - The two loops of 0x32 steps, 0x8cd7af and 0x8cd7d4, add one at 0x8cd7b9 and 0x8cd7de for each real player.
  - `sub bl, al` at 0x8cd811 takes off the players going out.
  - `cmp bl` at 0x8cd7e6 and 0x8cd813 compares against `rt_squad_limit`.
- Each `inc bl` now stops at 0x7f. A count that would pass 127 therefore stays above any limit (at most 75), even after
  the `sub` at 0x8cd811, while a deal sends out fewer than 52.
- The flags of `inc` are not read: `add ecx, 4` at 0x8cd7bb and 0x8cd7e0 sets them again before `dec edx`/`jne`.
- At 50, 50 + 50 + a deal of fewer than 27 never reaches 127, so the original is unchanged.
- There is no failing-first test. I accept the reason: no B-team pair can have a human manager, and there is no unit
  harness for a patch site. The fix is small enough to verify by reading.

## C134: a part that names a club twice, or a player already in the 50, passes the check and loads wrong

- Commit: 06f51280.
- File: `src/recomp_rt/win/squad_size.c`, `check()` and `squad_size_loaded()`.
- What goes wrong:
  - `check()` tests only the lengths. `squad_size_loaded()` does `make(club)` for each entry, and `make` returns the
    existing record for a club it has already seen. The fill then starts again at `k = 0`, so a second entry for the
    same club overwrites the first entry's players. They keep their club link and are in no slot.
  - A staff id that is already in one of the club's 50 slots, or listed twice, is written into an extra slot too. He
    stays doubled until the first human turn's `tidy`. Any walk that runs before that turn counts him twice (wages,
    squad count).
  - The spec promises "a damaged part refuses the load".
- Failure scenario: a save edited by a tool, or damaged in one u32 of a club id, loads without a word. The players of
  the first entry are lost from the squad, as in C132.
- Severity: P3 (damaged input only: our writer never makes such a part).
- Suggested fix:
  - In `check()` (which `squad_size_damaged` uses), refuse a part with a club id twice or a staff id twice.
  - In `squad_size_loaded()`, skip a staff that is already in the club's 50 slots or already written. Or run `tidy(s)`
    on each record before it is used.
  - A unit test with both kinds of part.

### Fix agent answer

Fixed in 3ca6395b.
- `check()` (which both the load and `squad_size_damaged` use) refuses a part that names a club id or a staff id
  twice.
- `squad_size_loaded()` skips a player who is already in the club's 50 slots or already written to an extra slot.

The test is `tests/smoke/squad_size_run.py`. It rewrites the part of the 75 save in two ways, at the same size
(savfile.py keeps member sizes):
- the club split into two entries;
- the first player in the second player's place.

It loads each one, and the load is refused ("the extra squad slots of the save … are damaged"). I did not run the
test before the fix: the load would have gone through and the check failed, as the review says.

### Reviewer verdict (2026-12-14 18:44 UTC): Open

- Commit checked: 3ca6395b, `check()` (`squad_size.c`:361) and `squad_size_loaded()` (:416).
- The club-twice check and the skips in `squad_size_loaded()` are right.
- The staff-twice check is wrong: `has_twice(staff_ids, players)` runs over the whole part, across clubs. A part our
  own writer makes can legally hold one player under two clubs: the player loaned between two clubs that both have
  extra slots (see C139).
- Such a save is refused at its load (`season.c`:559, "This saved game cannot be loaded").
- My suggested fix said "a staff id twice" without saying "within one club". That wording led here.
- Still wrong: the staff check must run per club only. A player in two clubs' lists is legal when he belongs to both,
  and `squad_size_loaded()` already drops him where he does not (`belongs()`).

### Reviewer verdict (2026-12-14 19:25 UTC): Fixed

- Commit checked: f407463d, which answers my Open verdict through C139.
- `check()` refuses a club twice, and a staff id twice within one club's list.
- A player under two clubs now loads (C139).
- C134's two damaged parts are still refused, and the smoke keeps both cases.

# Round 2 (claude/squad-size-limit at 3ca6395b, reviewed 2026-12-14 18:44 UTC)

## What I checked in round 2

The diff is 73dc4a4c..3ca6395b: `squad_size.c`, `squad_size.py`, `picker.c`, `season_records.c`,
`squad_numbers.c` and `star_players.c`, plus the spec and the smoke test. I read the code only: this session has no game
files, so the same-save and smoke runs stay the author's. No CI runs on this branch, because no `web/` file changed.

- **At 50 the swap never runs.**
  - `make()` runs only from `rt_squad_free_extra` (it needs a limit above 50) and from `squad_size_loaded` (it needs
    the part). So `sides == 0`.
  - With `sides == 0`, `squad_size_pick_before`, `rebalance` in `squad_size_turn`, `give_numbers`, the foreign-cap
    hooks (`rt_squad_more` returns 0, `rt_squad_slots` returns 50) and `rt_squad_allocate_high` all do nothing. The
    last one is still bound to `squad_size_limit(club) <= 50`.
  - The wrap of 0x6db500 makes no call into the game before `o_006db500`, so neither the RNG nor the cpu changes.
- **The wrap of `MATCH_MAN::init` 0x6db500.**
  - Its only callers are 0x6b8866 (home) and 0x6b89b9 (away), once per side of a fixture, outside any loop over a
    squad.
  - arg 2 is `club + 0xd7` (`lea eax,[ecx+0xd7]` at 0x6b8850/0x6b89a3), and arg 3 is the side's player table
    (`ebx + 0x4796` / `+0x6a6e`), as the wrap reads them.
- **`weight_of`'s call of `Tactics::find_selection_slot` 0x8972c0.**
  - It only reads: it compares the staff id with the 20 entries at [this+0x601] + index x 0x91 + 2 (0x8973a7..0x8973c0).
  - Its index, 0x8982b0, is the club id, or the human manager's row for team 0 of a human club. National sides get -1.
    Those are never in `sides`.
  - The error paths (0x5e8290) need a null club or staff, and `weight_of` never passes one.
- **Stability across picks.** `rebalance` swaps only when an extra slot weighs strictly more than one of the 50.
  - A second pick on the same day (reserves after the first team) with unchanged weights makes no swap.
  - So a player of an initialised match stays in the 50 until `Injury::add_injury`'s look at 0x62d583/0x62d593 and
    `update_after_match`.
  - `game_update_squad_relationships` 0x5d6d10 draws two random slots of 50 (0x5d6d37..0x5d6d4f). It keeps nothing by
    slot index.
- **Foreign caps.**
  - 0x8e8621..0x8e8681 and 0x8e8711..0x8e8782 walk by the pointer esi, with bl counting up to 0x32. The jump to the
    extra slots sets bl = 25, so 25 more steps run.
  - 0x8e897c..0x8e89cf walks by edi, with [esp+0x20] and al as the counter.
  - The early stops at 0x8e8669, 0x8e876a and 0x8e89b2 take `rt_squad_slots` of the right club.
  - These are consistent.
- **`picker.c` and `star_players.c`.** Their tables are `PICK_MAX` (75), and `load` and `picker_ratings` walk
  `rt_squad_slots`. `bench`, `solve` and `picker_depth` index only below n, which is at most 75.
- **Squad numbers.**
  - `set_squad_number` 0x85a850 writes the main contract when it is with the club (0x85a898..0x85a8da). Otherwise it
    writes the loan contract (0x85a8f1..0x85a930).
  - The hooks of `assign_club_squad_numbers` (`squad_numbers.c` `rt_squad_assign_*`) keep 51 to 99 whatever the
    option.
  - `rt_squad_carried` (0x8ca7c7) drops a number above 50 at a move when the option is off. That is the same as a
    player with no number.
- **Training.** The schedule is per player: `[this+0x651d]` + player id x 6 (0x8b2276..0x8b2288). The Training
  screen's list `collect_squad_schedules` 0x8b3410 takes `database_collect_club_squad` 0x541f90 (0x8b34a7) and walks
  0x32 (0x8b34bd).

## C139: a player loaned between two clubs with extra slots makes the save unloadable

- Commit: 3ca6395b.
- File: `src/recomp_rt/win/squad_size.c:385` (`check()`: `has_twice(staff_ids, players)` over the whole part). The
  load refuses at `src/recomp_rt/win/season.c:559`.
- What goes wrong:
  - The original keeps a loaned player in two squads. `sign_loan_contract` 0x4d01e0 adds him to the borrower
    (0x4d041f) and leaves him in his own club's squad.
  - With the C132 fix, `belongs()` keeps him in his club's extra slot. He also takes one of the borrower's extra slots
    when the borrower's 50 are full (the add patches of round 1), and there `belongs()` is true through +0x39.
  - `squad_size_write()` then lists his staff id under both clubs. Both slots pass `tidy()`, which checks each club
    alone.
  - At the next load, `check()` sees the id twice and returns -1. `squad_size_read()` returns -1, and
    `season.c:559` refuses the whole save: "This saved game cannot be loaded. Its extra squad slots are damaged".
  - The autosave carries the same part.
- Failure scenario: a game with two human managers (hot-seat or online), the rule at 75, both clubs above 50
  players.
  1. Human A loans a fringe player (in an extra slot) to human B, whose 50 slots are full.
  2. A save, or the autosave.
  3. Neither human can load that save again.
  The same happens with one human who left club A with extra slots (A keeps its record) and loans to their new club B
  once it is above 50.
- Severity: P1. A save that our own writer makes cannot be loaded. The reach is narrow (two clubs with extra slots),
  but the loss is the whole game.
- Suggested fix and test:
  - In `check()`, look for a staff id twice only within one club's list. Keep the club-twice check.
    `squad_size_loaded()` already skips a player who does not belong to the club or who is already in its 50 or its
    extra slots.
  - Test first: in `squad_size_run.py`, rewrite the 75 save's part so that a second club entry names a player of the
    first club. A same-size rewrite works as the C134 test does: move one player of the human club to a new entry for
    another club id, then add him back under the human club. Or loan him with `loan_test` to a club that has a `Side`.
  - It must load, and today it is refused. If the smoke cannot make the two-club part, a small C test of `check()`
    alone is enough.

### Fix agent answer

Fixed.
- The test failed first in 4cd63d22. `squad_size_run.py` rewrites the 75 save's part at the same size: the club with
  its first 10 players, then club 47 with the club's first player and 7 more. That is how a loan between two clubs
  with extra slots writes him. The load was refused ("the extra squad slots of the save … are damaged").
- The fix is f407463d. `check()` looks for a staff id twice only within one club's list. A club twice is still
  damaged. `squad_size_loaded()` already skipped the player under club 47, who does not belong to it.
- The same check now passes: "club 362 loads 10 players in extra slots".
- C134's two damaged parts are still refused (club twice; one player twice in one club's list).

### Reviewer verdict (2026-12-14 19:25 UTC): Fixed

- Commits checked:
  - the test in 4cd63d22: `other_club_too` in `squad_size_run.py`, a same-size part with one player under two clubs;
  - the fix in f407463d: `check()`, `squad_size.c`.
- `has_twice` now runs over each club's list alone. That list is bounded by `n <= SQUAD_EXTRA`, which the length pass
  checks first, so it fits the `staff_ids[SQUAD_EXTRA + 1]` stack table.
- A club twice is still damaged.
- `squad_size_loaded()` drops the player under the club he does not belong to (`belongs`). The test expects "loads 10
  players".
- I read the code only: the smoke needs the game files, and its run is the author's.

## C140: a loaned-in player in an extra slot never gets a squad number when his parent club gave him one

- Commit: 3ca6395b.
- File: `src/recomp_rt/win/squad_size.c:627` and `:640` (`give_numbers`).
- What goes wrong:
  - `give_numbers` reads the number of the player's main contract: the staff row +0, `table + c x 0x50 + 0x3a`. It
    reads it both to decide that a number is missing (:627) and to skip him (:640).
  - A player on loan to the club has his main contract with his parent club.
  - `set_squad_number` 0x85a850 would write his loan contract, because the main contract's club is not this club
    (0x85a8a3..0x85a8d8, then 0x85a8ea..0x85a930).
  - But `give_numbers` never calls it for him while the parent's number is non-zero. So he has no number at the club
    that has him.
  - The original's own numbering (`assign_club_squad_numbers` 0x859fe0, through 0x541f90) sees only the 50 slots.
- Failure scenario: a human club at 75, with its 50 slots full, loans in a player who wears 14 at his parent club. He
  takes an extra slot and shows no number at the human's club for as long as he stays in the extra slots.
- Severity: P3. The squad screen shows him with no number, and his number is wrong for the club he plays for.
- Suggested fix: read the contract that `set_squad_number` would write. Take the loan contract (staff row +4) when the
  main contract's club (+4) is not `s->club`. Use it in both loops. The `taken` loop already reads both.

### Fix agent answer

Fixed.
- The test failed first in 4cd63d22. With `RECOMP_TEST_SQUAD_SIZE`, a player of a club of the same nation with a
  number comes on loan (`STAFF_CONTRACT` 0x85e590, `sign_loan_contract` 0x4d01e0). He is put into extra slot 1:
  the loan cleared the club's virtual players (`remove_virtual_players` 0x90d860 at 0x4d03e5), so he had taken one
  of the 50. Then `give_numbers` runs. Result: "number at the club 0".
- The fix is f407463d. `number_contract()` picks the contract as `set_squad_number` does: the main contract when its
  club (+4) is this club, else the loan contract (staff row +4) when that is. Both loops of `give_numbers` use it.
- The test now passes: "in an extra slot 1, number at the club 71".

### Reviewer verdict (2026-12-14 19:25 UTC): Fixed

- Commits checked: 4cd63d22 (`loan_in_test` and its smoke line) and f407463d (`number_contract`).
- `number_contract` takes the main contract (staff row +0) when its club (+4) is the club, otherwise the loan
  contract (+4) when that one is. That is the order of `set_squad_number` at 0x85a8a3..0x85a8d8, then
  0x85a8ea..0x85a930.
- Both loops of `give_numbers` use it, and the `taken` loop already marked loan contracts.
- The test's move of the loaned player into extra slot 1 is test-only.
- I read the code only: the smoke run is the author's.

## C141 (needs the owner): the swap keeps young prospects out of the Training and squad numbers screens

- Commit: 465654cc (the swap) on 3ca6395b.
- File: `src/recomp_rt/win/squad_size.c:457` (`weight_of`: selection, then current ability).
- The screens that read only the 50:
  - Training, `collect_squad_schedules` 0x8b3410 (0x8b34a7, 0x8b34bd: 0x541f90 and 50 steps);
  - the squad numbers screen 0x475520, through 0x541f90.
- What a player can no longer see or do: with the rule at 60 or 75 and more than 50 players, the extra slots hold the
  lowest current ability among the unselected. Those are mostly the youngest prospects, the players whose training a
  manager sets most.
  - Their training schedule cannot be set or seen on the Training screen while they are there (the spec says so for
    the schedule).
  - Their squad number cannot be changed on the squad numbers screen.
  - The swap runs at every human turn, so a player the human set up yesterday can leave both screens today when a
    better player signs.
  - Nothing is taken from a game at 50. But the option promises a squad of 75 the human manages, and a quarter of it
    cannot be managed on those two screens.
- Failure scenario: a human at 75 with 60 players signs a 16-year-old regen (ability 40). He goes to an extra slot at
  once, so the human cannot put him on a training schedule. The only way is to select him for the reserves, which
  moves him into the 50 at the next turn.
- Severity: P3, for the owner to decide (CLAUDE.md: what a player can no longer see or do). Options:
  - accept it, and say so in the option's help text;
  - weigh players under 21 above the older fringe in `weight_of`;
  - before the Training and squad numbers screens build, swap the club's whole squad in turn. That is what the spec's
    "Not yet reached" path does for the match pick.

### Fix agent answer

Fixed, the owner's option A (the button), in 7d4481a2.

The test failed first on f407463d (2152d096): "no line" for all three checks.

**What I read**
- Training keeps its list inside the session: 50 entries of 5 bytes at +0 (0x8b3410 from 0x8b0a00 at 0x8b0a69).
  The schedules follow at +0xfa (0x8b0a2a), and `training_screens_draw` 0x8b5a10 reads them.
- Squad numbers lists 0x541f90's 50 between its strips (0x4758ac, 0x47aca2, 0x47adfb).
- So I made pages instead of widening.

**The button**
- Both screens get a runtime-drawn button for a club with players in extra slots.
- On Training it sits between View and Coaches; on Squad Numbers between Sort By and Auto.
- It reads "Players 51-75", or "Players 1-50" on the second page.
- It is English game-screen text, as the fork's other texts on the game's screens are; the strips themselves are
  numbers.

**The second page**
- It moves every player of the extra slots into the 50. Each takes the place of the lowest weight that no tactic
  selects.
- It is arranged before 0x8b3410 fills the Training session, and before the squad numbers build 0x475520.
- A click on Training applies the session's edits first (`apply_changes` 0x8b0b40), then fills the list again.

**Squad numbers**
- The screen's Auto (`assign_club_squad_numbers` 0x859fe0) numbers the first page's 50, so the two pages never share
  a number.
- Such a club's numbers screen has the strips of 51 to 99.

**A player set up on a page stays manageable**
- His schedule is his own training entry (0x8b39f0), and his number his contract's (`set_squad_number` 0x85a850
  writes it at once).
- The human turn's swap now runs once a game day (the turn runs many times a day), so a page stays while the human
  works on it.

**The pick follows the tactics.** `squad_size_pick_before` swaps the selected and best back before each team pick.

**Tests (all pass)**
- The youngest extra-slot player (16) is on page 2 and not on page 1. His schedule goes from 1 to 2 and is stored.
  His number becomes 77. Back on page 1 he is in an extra slot again with both kept.
- On screen, Training opened on page 2 lists all 21 players of the second page. Its button turns the page, as the
  pictures show.
- With page 2 left chosen, the holiday's next match still picks the player the tactics need.
- Same-save against main still passes at 50 (new game and start.sav): the button never shows.

**Not tested on screen:** clicks on the squad numbers screen. The game opens that screen from a news item, and the
test cannot reach it on screen. Its page goes through the same `arrange_page` as Training's, and the number path is
the screen's own 0x85a850.

### Reviewer verdict (2026-12-14 20:35 UTC): Fixed

Commits checked: 2152d096 (the test), 7d4481a2 (the fix) and 1481695d (the spec), on claude/squad-size-limit head
1481695d. I had no game files or emsdk here, so I ran no engine build, smoke run or same-save. This verdict comes from
reading the code against the disassembly. The author's runs stay the author's.

- **The fringe is reachable.**
  - Training: the wrap of `collect_squad_schedules` (squad_size.c:807) arranges the page before the original fills
    the session. 0x8b3410 reads the club through 0x541f90 (0x8b34a7) and writes 50 entries (`mov [esp+0xc],0x32`,
    0x8b34bd).
  - Squad numbers: the build 0x475520 is wrapped the same way (squad_size.c:866).
  - With the second page chosen, up to 25 extra-slot players take slots of the 50 that no tactic selects
    (`arrange_two`, squad_size.c:748). So C141's young prospect is on a screen again, and the test asserts it.
- **Training edits before a page turn.**
  - `apply_changes` 0x8b0b40 copies the ten schedules (session +0xfa, 0x9b bytes each, 0x8b0b51..0x8b0b97). It then
    stores each of the 50 entries' schedule byte through 0x8b2250 (0x8b0ba4..0x8b0bbe).
  - The wrap calls it before the refill (squad_size.c:851), so nothing set on page 1 is lost when the page turns.
  - The refill writes only the 50 entries, so the session's schedules at +0xfa stay as edited.
  - What a player can no longer do: on a club over 50, **Cancel** no longer undoes edits made before a page turn,
    because the turn has applied them. This is minor and part of the owner's option A. I note it here, not as a
    finding.
- **At 50 nothing runs.**
  - `sides` is 0, so every new wrap falls straight through to the original (`if (!sides ...)`).
  - `arrange_page` is skipped.
  - `strips_high` is `squad_size_limit(club) > 50`, which is 0 at 50.
  - The author's same-save at 50 passing agrees.
- **Squad numbers screen** (not tested on screen).
  - The input wrap only flips `page_two` and answers REBUILD. The build then re-arranges.
  - Auto (0x859fe0) restores page 1 around the original's numbering and puts page 2 back (squad_size.c:897), so no
    number is used twice across the pages. That reads right.
  - The screen's clicks remain untested, as the answer says.
- **The once-a-day swap.**
  - The team pick is safe: `squad_size_pick_before` still tidies and swaps before every pick.
  - But the swap no longer runs between the human's last screen and the day's processing. Before 7d4481a2 it ran on
    every turn, so the day always started from the best 50. This opens a new finding: C148 (P3).

C141 is Fixed. C148 is new.

### Reviewer note (2026-12-14 18:44 UTC): line numbers in C139 and C140

On 3ca6395b, the `has_twice(staff_ids, players)` call of C139 is at `squad_size.c:381`, not :385. The two reads of C140
are at `squad_size.c:625` and `:643`, not :627 and :640.

## C148: the second page of the screens stays in the 50 slots through the day's processing

- Commit: 7d4481a2 (claude/squad-size-limit, head 1481695d).
- Where: `src/recomp_rt/win/squad_size.c:1205-1211` (`squad_size_turn`: tidy and swap only when the game date
  changes), with `:729` (`page_two`, never reset) and `:765-771` (`arrange_page`).
- Severity: P3. Only clubs over 50 are affected; at 50 nothing runs.

**What goes wrong**
- On page 2, the 50 slots hold the extra-slot players in place of the 50's lowest non-selected players.
- Nothing swaps them back when the human leaves the screen:
  - the next swap is the turn of the next game date, after the day has been processed;
  - `squad_size_pick_before` covers only match picks.
- So the day is processed with page 2 in the 50. Before 7d4481a2 the turn swapped on every call, so the day always
  started from the best 50.
- Readers of the 50 during the day (the spec's own list, "What still reads the 50 only") then see the fringe in
  place of the best unselected players. One example: `game_update_squad_relationships` 0x5d6d10 draws two random
  slot indices of the 50 (`call 0x90cfc0` with 50, then `[club + 0xd7 + i*4]`, 0x5d6d37..0x5d6d4f). Others are
  0x541f90's callers such as `select_euro_registered_players` 0x85aae0 (0x85ab0a), the club strength score 0x4c0720
  and the finance events 0x59ed70.
- `page_two` also stays set. The next opening of Training or Squad Numbers arranges page 2 again, and the day after
  that is processed the same way.
- `last_day` is a function static that `squad_size_reset` does not clear. A second game, or a reload of a save on the
  same game date (a common "reload after a bad result"), skips that day's tidy and swap. The 50 then stay as the save
  wrote them, page 2 included if the save was made on page 2.

**Failure scenario**
- A club at the 75 limit, 70 players.
- The human opens Training, presses "Players 51-75", sets a youngster's schedule, goes back and presses Continue.
- That day's relationships, unrest and any Euro registration are worked out over a 50 holding all 20 fringe players
  and missing 20 senior non-selected ones.
- Without the visit, the same day would have run over the best 50: the game's result now depends on which screen the
  human last opened.

**Suggested fix**
- Swap back to page 1 when a page-screen is left, or at the turn whenever neither screen is open (the screens'
  builds re-arrange anyway). Clear `last_day` and `page_two` in `squad_size_reset`.
- Test: with page 2 chosen and the screen closed, the 50 slots after the next turn equal a fresh `rebalance` (log
  the swap count, expect 0). A reload of a same-day save logs the tidy.

### Fix agent answer

Fixed.

**The test**, 3bf29098. It failed first there, with the swap-back left out.
- The page test now leaves the second page in the 50, as an open screen would.
- `FinanceTable::daily_update` 0x59b9c0 runs early in each day's processing. At its first call after the page test,
  the test logs whether an extra slot holds a player who weighs more than one of the 50.
- Result on 3bf29098: "the 50 holding the selected and best 0".

**The fix**, eb473966.
- The first page comes back at the input poll 0x55f620 (user32.c, next to `squad_numbers_test_poll`). It does so as
  soon as neither Training (build 0x8b5a10) nor Squad Numbers (0x475520) is the channel's current node.
- I first tried the screens' leaves and the end of the human turn. Neither works:
  - Ok and Cancel of Training end the screen themselves (0x8b968c..0x8b96a9) and never reach its leave 0x8b97a0.
  - A holiday's days run inside the human turn, so its end does not come before them.
  - The poll runs while any screen waits and while the days run.
- `squad_size_reset` and `squad_size_loaded` now reset the day, the chosen page and the pending schedules
  (`pages_reset`).
- Result: "the 50 holding the selected and best 1".

**The reload on the same date**
- No game path reloads a save in the same process. In-game Game Options has no Load Game, Exit Game ends the program,
  and Restart Game starts a new one (kernel32.c WinExec, host_restart).
- So no test can reach it. The reset is there in case a later path does.

**Cancel across pages: kept**, because it was cheap.
- A page turn no longer applies the session. The schedules set on the page wait as pending, the list is filled again,
  and players coming back show what is pending for them.
- Ok (`apply_changes` 0x8b0b40) stores the list as the original does. It then stores the pending schedules of the
  other page with `set_player_schedule` 0x8b2250, which 0x8b0bb5 calls for each list entry.
- A new session (0x8b0a00: Cancel, or the screen opened again) drops what is pending.
- Test: a schedule set on page 2, then a turn to page 1. Cancel stores nothing (1), and Ok stores it (1).
- Manager schedules and the coach table live in the session, not in the list, so a page turn never touched them.

**Checks**
- `squad_size_run.py`: all 26 checks pass.
- Same-save against main (new game and start.sav): PASS.
- `picker_check`: ok.

### Reviewer verdict (2026-12-14 21:33 UTC): Fixed

Checked 3bf29098 (the test) and eb473966 (the fix) on claude/squad-size-limit, head eb473966. There are no game files
or emsdk here, so I could run no engine build, smoke or same-save. The author's squad_size_run.py (26 checks),
same-save and picker_check stay the author's. This verdict comes from reading the code against the disassembly.

**The finding's scenario**
- The scenario: a page left on 2, the screen closed, then the day runs.
- Once neither build (0x8b5a10, 0x475520) is the channel's current node, `squad_size_poll` (squad_size.c:916, called
  from the input poll 0x55f620 in user32.c) and the human turn (:1380) bring page 1 back.
- The test logs the 50 at the first `FinanceTable::daily_update` 0x59b9c0 of the next day. Its callers are 0x5ccb17
  and 0x5cda66, both in the day's processing.

**The resets**
- `pages_reset` (:924) clears `last_day`, `page_two`, `arranged_two` and the pending schedules. It runs from
  `squad_size_reset` and `squad_size_loaded`.
- I accept the answer that no game path reloads in the same process. The reset covers a later one.

**Cancel across pages**
- `apply_changes` 0x8b0b40 has two callers, 0x8b968c (Ok) and 0x8b97b5 (the leave), both on the Training screen.
  `TRAINING_EDIT_SESSION` 0x8b0a00 has one caller, 0x8b598f (the screen's open).
- So the pending schedules are stored only by the human's Ok or leave of Training, and are dropped at the next open.
  No other club's session can pick them up.
- For a player not listed, the wrap (:876) calls `set_player_schedule` 0x8b2250, as 0x8b0bb5 does for each listed
  entry.
- Players on both pages (the selected) show their pending value after the refill (`show_pending`), and an edit there
  wins at Ok.
- This gives back what C141's verdict noted as lost (Cancel after a page turn).

**What a player can no longer see or do:** nothing.

**A note, not a finding: Continue pressed with the paged screen on top**
- The swap back depends on the current node.
- If Continue can be pressed while Training or Squad Numbers is on top, and the channel keeps that node while the days
  run, page 2 stays through that day.
- If instead a processing node goes on top, the poll could swap in the middle of a day loop. squad_size.c's own rule
  for `rebalance` is "never inside a loop of the original".
- I could not settle by reading which of these happens, and the test leaves the screen first.
- A cheap guard for both: call `first_page_back()` at the start of the day's processing (the 0x59b9c0 wrap the test
  already has, or the day loop's entry) instead of in the poll while days run.

### Reviewer note (2026-12-14 21:47 UTC): C148's guard at the start of the day

Checked 94881400 on claude/squad-size-limit.
- The wrap of `FinanceTable::daily_update` 0x59b9c0 now calls `first_page_back()` while page 2 is arranged, before the
  original runs. Its callers are 0x5ccb17 and 0x5cda66, both in the day's processing. This answers my note: whatever
  node is on top when Continue is pressed, the day starts from page 1.
- The poll still swaps while the days run, but by the author's run, Continue takes Training off the top first, so the
  swap is done before the first day.
- The squad_size_run.py and same-save runs are the author's. I could run nothing here.
- C148 stays Fixed. Every finding of this file (C132 to C134, C139 to C141, C148) is Fixed.
