# Review: claude/goldcup-stage @ a2b2b282 (base main 550b8ce7), 2026-12-10 23:54 UTC

Full review of engine and save-loading code (the strongest scrutiny): the code-70 crashes of reports 8mrr5t and 4amle8.
Brief: `docs/research/2026-12-10-goldcup-stage.md`, "The fixes". Commits dfebdd4 (1), 659f6ca (4) and a18ba0c (3), with the
diagnosis line from 1d4e38b.

What I could and could not run:
- No native run. The clean game files and the two players' saves are not in this container. I did not open the report
  bucket. The author's same-save (normal, again, rules-on, against ref main 937f88e: PASS) and the runs of both saves stand as reported.
- No CI check-runs on a2b2b282.
- What I did instead: read every changed function, and read the original's code at each address the brief and the code
  cite (capstone, on the original cm0102.exe), plus the vtables and the callers the change reaches.

## No findings

### (1) League::load_from_temp_file 0x687b10, recompiler site 0x688C98

- I read the original's code. Each address is as cited:
  - 0x688c29..0x688c42: when +0xa7 is -1, it becomes (+0x3e - 1) × +0x3c;
  - 0x688c59..0x688c6f: allocation of the +0xa7-byte row;
  - 0x688c8d: fread(row, +0xa7, 1, file);
  - 0x688c95: cmp eax, 1;
  - 0x688c98: jne 0x688cea;
  - 0x688d13: push 0x12e4 (league..cpp 4836).
- esi is the League throughout (+0xa7 is read from esi at 0x688c59 and 0x688c81). So `rt_league_row_read_failed(esi)` reads the right field, just as at 0x68C898.
- The only change is that a 0-byte row counts as read, which matches what the writer wrote (0 bytes).
- A row of any other size still takes the original's jump. The original never reaches this case without its box, so healthy saves are unchanged by construction.
- One step earlier, a NULL from the allocation (0x688c7f, the box 4827) is untouched. A size of 0 gets a non-NULL block from the game's malloc, as at the existing 0x68C898 site.

### (4) Fixtures of a stage the competition doesn't have

The original's code, as cited:
- League::add_result (0x685dc4..0x685de7) tests only `+0x44 == 0xff`, `byte != 0xff` and `0 <= byte <= +0x30`. It then calls through `+0xc[byte]` with no null test. The box path returns 0 (`xor eax` at 0x685ecb, `ret 8`).
- Cup::process_fixture: the box path returns 0 (0x51a26a, then 0x51bff6, `ret 8`).
- So `rt_ret_stdcall(0, 2)` is what the original returns after its box.

Can it fire on a healthy save? `season_stage_fixture_missing` returns 1 only when `+0x44 == 0xff` and `0 <= byte`, and then either `byte >= +0x2c` or the slot is not readable.
- Slot empty or garbage. In add_result and process_fixture, the original either boxes (byte above `+0x30`) or calls through that slot.
  - In Comp::get_fixture_match_importance (0x48e19c..0x48e1b2) it always calls through the slot.
  - So whenever the new test fires on such a slot, the original would have shown a box or crashed. Nothing the original plays through is dropped.
- `byte >= +0x2c` with a valid slot would be a false positive only if `+0x2c <= +0x30`. That is a count below a stage already made.
  - I went through the fork's writes of `+0x2c` that could shrink it (season_arg_stages.c, season_bel_playoffs.c and others).
  - Each one either sets it to `+0x30 + 1`, or sets it to 0 or FIRST_ZONE only while `+0x30 < 0` or at the season's setup. One example is `reducido_none`, which requires `STAGE_LAST < 0` (season_arg_stages.c:1214).
  - The fork's own calls to 0x685d30 (season_arg_stages.c:353, 370; season_bel_third.c:585) pass a stage only when its slot exists and its index is at most `+0x30`.
- So the test can only fire where the original would box or crash.

The importance wrap:
- 0x48e190 is not in any vtable; it is called directly (0x868a6d, 0x868b79). So the tail jump to the competition's own `[vtable + 0x54]` cannot come back into the wrap.
- That slot is 0x68a3e0 in all 107 League vtables and 0x5221f0 in all 60 Cup vtables.
  - The League one reads the competition's own table (+0xb1, +0x3e); the Cup one reads only the fixture.
  - Neither indexes `+0xc`.
- The stack the callee sees (ret, fixture, a1, a2, `ret 0xc`) is the same as on the original's own 0xff path.

Other unguarded reads of `+0xc[fixture +0x42]`. I scanned the whole .text for a read of `+0x42` followed by an index into `+0xc`. Six sites test `+0x30` first (0x420178, 0x435189, 0x438739, 0x43af79, 0x5f6626, 0x663999). One does not:
- comp_fixture_resolve_league_clubs 0x49ecd0 (0x49ed5b..0x49ed68). Its callers are club_screen_draw_next_match_tab 0x45d3c1 and comp_open_league_progress_for_fixture 0x49b89d.
- It tests the slot for 0 (0x49ed76), and both damaged saves end with empty slots:
  - `season_chain_set_up` keeps the array and zeroes the freed slots (season_club_chain_game.c, `free_stages`);
  - after fix (1), the Gold Cup's load returns 1, so `season_load_clear_stages` zeroes every slot past `+0x30` = -1.
- So the team's "next match" tab cannot crash on these fixtures.

What can a player no longer see or do?
- Only in a save already damaged: the remaining matches of that edition are not played and not counted. The owner approved this on 10 December.
- On a healthy save, nothing changes (above).

### (3) next_edition waits for the edition in play

- The flag: `+0x4c` is written once at 0x51f92f, in Cup::update_for_date 0x51f890 (after its `+0x4c == 0` test at 0x51f909). `set_up` resets it to 0 for each new edition (season_nat_qual.c:725).
- It cannot hold a healthy chain up:
  - `edition_in_play` waits only while today ≤ the last match day of the edition's own table, `season_nat_qual_last_day(gold, finals_of(gold, year_of(obj)))`.
  - With no such day (`last == 0`: an edition not played in this game, or a save of 0.7.3), it does not wait. Past that day it never waits.
  - So the worst case is a delay to the day after the edition's last table match. Without the guard, that same overlap freed stages that still had fixtures (the box Cup.cpp 1139).
- It only waits when the next edition's window opens before the current edition's last match.
  - The author's 2001–2003 game never waited.
  - I could not run the tables of the four competitions through to their last editions here.
  - As the brief says, it is a guard: 4amle8's root cause is not found.

## Remarks (not findings)

- R1. In a long changing-rules run (to 2010 or beyond), it would be worth grepping the log for `waits for the edition` and `has no stage`. A healthy game should print neither. This is the cheapest proof of no false positives over the tables this change can reach.
- R2. `next_edition`'s `static uint32_t waited` holds one object. Two competitions waiting at the same time each log a line every day. This is log noise only.
- R3. `season_stage_fixture_missing` calls `getenv("RECOMP_BOX_FIXES")` on every League::add_result and Cup::process_fixture. The cost is negligible, but the other switches cache it in a static.
