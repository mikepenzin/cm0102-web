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
