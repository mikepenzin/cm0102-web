# "free of 0x110a0a70, which is not a heap block" in a 2006/07 start (6 December 2026)

One of seven native 2006/07 new games of the "create your own club" research stopped with this error
(docs/research/2026-12-06-create-your-own-club.md, section 4).

## The run that stopped

- **Build and settings:**
  - Build of 3e599ac. Its src/ is the same as main's f564b5f.
  - A Custom data set: the 3.9.68 Data with club.dat row 3735 (Exeter City) renamed "Test Rovers" at +0x04 and +0x38,
    and cash +0x65 = 5,000,000 (23 bytes).
  - `season = 2006/07`, changing rules on (the default).
  - The human's club was Swindon Town.
  - No fixed clock, so no seed: rand() was seeded from the clock.
- **Where it stopped:** on game day 223 (11 August 2006), during a holiday, at a human turn.
- **The stderr's last lines:**

  ```
  recomp: free of 0x110a0a70 (block state 0): caller 0x944c9d, stack: 0x945330 0x944c9d 0x4ae6b2 0x4a9334 0x8d50e0 0x737265
  recomp: free of 0x110a0a70, which is not a heap block (from 0x945330)
  ```

## What the stack says (the code read in the build's generated C)

- **Not a block the heap ever gave.** 0x110a0a70 is 0xa0a70 bytes (about 643 KB) above the top of the game's stack
  (GAME_STACK_BASE 0x10000000 to 0x11000000, src/recomp_rt/win/main.c:36-38) and below the heap (RT_HEAP_BASE
  0x70000000, rt_host.h), in memory that no allocator gives out. No heap block or freed block ever had that address.
  A Text object held a string pointer that was never set (garbage), or the Text pointer itself pointed at something
  that is not a Text. An address just past the stack also fits a stack address plus an offset, which goes with the
  "Text on the stack used before it is set" reading below. (Corrected after review finding C25: the note first set it
  against RT_STACK_BASE 0x20000000, which the game does not use.)
- **Text::set_string 0x4ae660** (comp_text.cpp):
  - At 0x4ae6a6 it reads the old string `[this]` and frees it (call at 0x4ae6ad, return 0x4ae6b2).
  - Then it copies the new one.
- **TRANSFER_MANAGER::write_offer_made_news_text 0x8d3520:**
  - At 0x8d50cc–0x8d50db it calls set_string on `[esp + 0x828]`, its third argument, a Text* (return 0x8d50e0).
  - The new string is the one 0x66f4e0 has just written to the buffer 0xde1f64. It names a club by its short name
    (club + 0x38).
- **NewsItem::write_text 0x77bc80** calls it for a news item of type 0xfa0 (0x7821b1–0x7821ca).
  - It passes its own second argument as the Text*. That argument is asserted non-null at 0x77bceb.
  - write_text is called from eight places (0x782928 inside itself, and the news screen's code at 0x7887e5–0x788ff6).
- **The rest of the line is not callers.** 0x4a9334 and 0x737265 are not return addresses: no call in the generated
  code pushes them. They are stale words of the stack.
- **Why the caller is missing.** The fatal line read only 256 words (1 KB) above esp. 0x8d3520's own frame is 0x7f4
  bytes, so every caller above it was out of reach. Which call of write_text handed in the bad Text is therefore not
  known.

## Runs to repeat it (this container, build of f564b5f, native)

The runner used `smoke_run.scaled_steps('classic', …)` and the smoke run's new-game steps, then Go on Holiday. The data
set is the same 23-byte edit. Every run was 2006/07 with changing rules on.

| The human's club | Runs | Clock | Holiday | Result |
|---|---|---|---|---|
| Arsenal | 8 (seeds 1–8) and 4 (host clock) | fixed / real | to September | no stop |
| Test Rovers | 8 (seeds 1–8) and 4 (host clock) | fixed / real | into spring 2007 | no stop |
| Swindon Town (as in the run that stopped) | 8 (seeds 1–8) and 8 (host clock) | fixed / real | to November | no stop |

That is 40 runs, 28 of them past 11 August with the same club or data as the run that stopped, and none stopped. The
other developer's six other runs (three with the edit, three on unedited data, Swindon each time) passed too.

- **What this rules in.** A bad pointer that comes only now and then on the same code and data fits a Text on the
  stack that is used before it is set: its old string is whatever an earlier call left there. That changes with the
  timing of the holiday's frames, not with the seed.
- **What it does not rule in.** Nothing here ties it to the season code or to the renamed club. The renamed club is
  only one of the clubs the news may name. The earlier "not a heap block" faults of the season code
  (season_uefa_cup.c:1280, season_intl_euro.c:596) freed real heap blocks twice. This one frees an address the heap
  never gave.

## The change: the fatal line names the real callers

`src/recomp_rt/heap.c`, `list_free`:

- The scan of the stack reads 4096 words (16 KB) in place of 256.
- It stops at the first word that is not readable, and names up to 32 words in the code's range, each with its
  offset from esp ("0x8d50e0@esp+0x10"), so a stale word far above the frames can be told from a caller.
- So the next such stop names the callers above 0x8d3520, and the call of write_text that passed the Text.
- The test came first: `tests/recomp/test_heap_freed.c`, case 3, puts a return address 1200 words up the stack. It
  failed before the change ("the line does not name the deep return address") and passes after.
- The change runs only on the fatal path, just before the runtime stops. It changes no game decision, so the
  same-save set is not needed.

## Next

- **No fix of the game is possible yet.** Neither the code that leaves the Text unset nor the season code (if any) is
  known.
- **If it comes again** (any report or run with "not a heap block" and caller 0x944c9d from 0x4ae6b2), the deeper line
  names the caller of write_text. That caller is the place to read next.
