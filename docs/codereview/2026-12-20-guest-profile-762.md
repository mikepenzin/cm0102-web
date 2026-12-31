# Review: claude/guest-profile-762 (2026-12-20 22:30 UTC)

Branch claude/guest-profile-762 at 82c8cbe2b2d0854cdd24f062e8961cc72aa6df30 (f83a96c2 test, 82c8cbe2 fix), from main
a9449b23. src/recomp_rt/win/guest_profile.c (new) and tests/smoke/guest_profile_run.py (new). Game runtime, full
review. One finding, which needs the owner, plus notes on the original's code.

## What the original does (read in the disassembly)

- **SCOUT_MANAGER::get_compare_player 0x7f7920** (thiscall, ret 4):
  - It reads the slot's manager `[0xb74c26 + movsx [0xb77c7a] * 0x300]` (0x7f7920..0x7f7933). If that is 0 (0x7f793b),
    it builds the error text with line 0x2fa (= 762, 0x7f7964), shows the box (0x944c9f, then 0x5e8290), sets
    `[0xb67a34] = 0` (0x7f7a04) and returns 0 (0x7f7a0e).
  - With a manager it returns the player at `[ecx+i*4+0x68]` (which 1) or `[ecx+i*4+0xa8]`, or shows line 0x304 for a
    club index out of range.
  - The wrap returns 0 the same way, without the box. It doesn't write `[0xb67a34] = 0`. That global is written after
    every error box in the program (about 3800 writes), so leaving it unchanged on this path is harmless.
- **The callers.** There are 14 calls to 0x7f7920:
  - 0x7633cd, 0x7633dc, 0x87065e, 0x870864, 0x870875, 0x8765af, 0x8765c2, 0x879071, 0x879084;
  - 0x888f20, 0x888f2f, 0x888f56, 0x88c520, 0x88c52f.
  - The comment in guest_profile.c lists 13 and leaves out 0x87065e. That one is in 0x870650, which shows
    staff_screens.cpp line 0x1ac when the getter gives 0 and its argument is 0 (0x870663..0x8706cb). Its only caller,
    0x7633f2, runs only when both compare players are non-zero (0x7633e1/0x7633e5), so a 0 from the wrap never
    reaches it.
  - 0x870864/0x870875 (the profile build 0x870700): the results are stored and the build goes on. The author's run
    shows the profile is built.
  - 0x888f20/0x888f2f (the profile's Action, item 0x31): if either is 0 it jumps to 0x888fee. 0x888f56 and its 0x1ac
    box are reached only when both are non-zero and differ (0x888f34..0x888f46). So the author's open point, that
    0x888f56 could still raise 0x1ac, can't happen on a channel with no manager.
  - 0x7633cd/0x7633dc (menu item 0x434) and 0x888fee both open the compare dialog through 0x88c440 / 0x88c460 when a
    result is 0. That is the original's path after Ok too: see the note at the end.

## C216: a guest with no manager sees every player's true attributes, and now the host is no longer interrupted when that happens

- **Commit:** 82c8cbe2 (src/recomp_rt/win/guest_profile.c, the wrap). The branch's own smoke test, check 3, asserts
  the behaviour: the view without a manager shows "the true attributes: no manager's knowledge hides any".
- **What goes wrong:** a guest on Manager Status, with no manager on its channel, can open any club's players and read
  their real attributes, which no manager's scouting has revealed.
  - In the original this was gated by the host's modal box on every profile build. Someone had to click Ok on the
    host each time, and the host's own game stopped.
  - With the wrap, it is free and silent.
- **Scenario:** the manager of club B drops (their club goes on holiday) and rejoins the network game. On Manager
  Status, before typing their password, they open the players of every rival and transfer target and read their true
  attributes. Then they click their own row, type the password and play on, knowing what their scouts never found.
  This is the flow in guest_profile_run.py, checks 2 and 3.
- **Severity:** P2. Fairness between human managers in a network game, with no crash or data loss. The author has
  flagged it as an owner decision.
- **Needs the owner.** Options:
  - (a) keep it, as the original after Ok;
  - (b) give a channel with no manager the view of a manager who knows nothing, with "-" for attributes, by wrapping
    whatever the profile uses for the manager's knowledge;
  - (c) let a guest with no manager open clubs but not player profiles.
  - Whichever is chosen, the smoke test's check 3 should assert it.

### Fix agent answer

Fixed, as the owner chose: option (b), with the owner's acceptance of 20 December 2026. The test commit came first:
c4ea0ba1 (check 3 fails on 82c8cbe, the wrap alone, and 15 checks fail on main). The fix is ec82c5b6. The rule-option
test is c99f5e2a.

- **How the game masks an attribute (read in the disassembly).**
  - `Database::staff_is_player_attribute_visible` 0x543280 (cdecl: viewer manager, staff, attribute) shows the
    attribute in any of these cases:
    - the viewer, the staff or the fog table [0xae2a60] is 0 (0x543285..0x5432a1);
    - the game's masking [0x9cc270] is off (0x5432af);
    - the viewer has no fog map (0x5432bd).
  - Otherwise it goes by the club's knowledge level of the player (0x5b02f0):
    - level 3 shows every attribute (0x5432cd);
    - levels 2 and 1 show a pattern of attributes (0x5432d5, 0x543390);
    - level 0 shows none (0x543434).
  - The profile's getter 0x543440 (cdecl: viewer, staff, attribute) gives 0xf9, drawn as "-", for a hidden attribute
    (0x5434c6). With a viewer that has no fog map, it returns the true value without the test (0x543485..0x54349e).
    The profile's cells come from it at 0x87a754 (uncap.c).
  - A screen built for a slot with no manager passes viewer 0. That is why the guest saw every true attribute.
- **The rule.** `guest_knows_nothing()` in guest_profile.c is true only when all of these hold:
  - this game hosts a network game;
  - the slot [0xb77c7a] has no human manager;
  - the game's masking [0x9cc270] is on, with the fog table there;
  - the Bosman rule option "No attribute masking" (no_masking.c) is off.

  Then the guest sees what a manager at knowledge level 0 sees, at three places:
  - the test 0x543280 gives 0 (no_masking.c);
  - the getter 0x543440 gives 0xf9 (uncap.c);
  - picker.c's viewer-0 shortcut asks the same test, so the runtime's own views (comparison, best XI, squad depth)
    hide the attributes too.

  The profile's hidden-attribute cells (groups.c) already ask 0x543280. With masking off, or the rule on, every manager
  sees every attribute, and so does the guest. The guest's view holds no manager's knowledge, the host's included.
  Public fields (name, club, age, nationality, foot, form, morale, condition, the tabs) show as before.
- **Unchanged.** Single player, a slot with a manager, and a joiner all run the original. Once the guest takes or
  resumes a manager, the slot has one, so the next screen shows the normal scouting view at once.
- **Compare, both entry points.**
  - The profile's Action (0x888f20 → 0x888fee → 0x88c440): run with no manager (the dropped manager reconnecting, and
    a new guest) and with the manager back. Each time it gives the original's "Can not compare players", and Okay
    closes it.
  - The dialog's read of [manager+0x39]/[+0x24] with manager 0 (0x88c496..0x88c4a3) hits guest 0x24..0x3c. Nothing
    writes there (Windows maps nothing below 0x10000), so it reads 0 and the build draws no picture.
  - Menu item 0x434 (built at 0x75ef29, handled at 0x76340b) is in the left-bar section of a manager in the game.
    - A guest with no manager is on Manager Status, whose left bar is Add Manager, Chat and Exit Game, so it can't reach
      the item. The test asserts this from the joiner's screen log (check 8).
    - The returning manager, in the game, clicks it and gets the dialog, then Okay (check 7). The host shows no box in
      any case (check 1).
- **Checks run** (Linux native build, game files from the live site, exe 0c78e7da):
  - `tests/smoke/guest_profile_run.py`, the three cases (a dropped manager reconnecting, a new guest, the manager back
    after resume), each with the profile and both compare routes:
    - main: FAIL 15;
    - 82c8cbe: FAIL 1 (check 3: true attributes);
    - ec82c5b6 and later: PASS, all checks.
  - `--no-masking` (the rule on, so a guest sees every attribute, as every manager does): PASS.
  - Same-save start.sav and a new game, `--ref-build` main: PASS, both (64 ok each, ref-build equal).
  - `dropin_run.py`: PASS. Its Mac-only `sips` PNG step was stubbed.
  - Not run: prematch.sav and `--match`, because prematch.sav isn't in this container.

### Reviewer verdict (2026-12-21 00:43 UTC): Fixed

Checked claude/guest-profile-762 c99f5e2ad1c778061cecb9c50fcc8565c7ec8305 (c4ea0ba1 test, ec82c5b6 fix, c99f5e2a the
rule-option test, after b8468e1f). I read the diff and the original code; I didn't run anything here (see the end).

- **The original.**
  - 0x543440 (0x543440..0x5434cf): it checks the attribute is in 1..0x1f (0x54345c/0x543461; outside that range,
    the error box at 0x5434d0) and reads masking [0x9cc270]. With no fog map for the viewer (0x5afde0, 0x543485), it
    returns the true value via 0x543540. Otherwise it asks 0x543280 (0x5434a1) and returns 0xf9 for a hidden one
    (0x5434c6).
  - The wrap in uncap.c uses the same 1..0x1f range, so the error box stays the original's.
- **1. Single player and slots with a manager are unchanged.**
  - guest_knows_nothing() returns 0 first on `!net_session_hosting()`, then on a manager on the slot, before any other
    read. Both wraps then call the original as before.
  - no_masking.c only reorders its tests: with the rule on, it still returns 1 before anything else.
  - picker.c gives the old answer, `!viewer` → 1, whenever guest_knows_nothing() is 0.
  - The added cost on these hot paths is one call and two reads.
  - Who calls the wrapped functions:
    - 0x543280 has 8 calls: 0x45c74c (club_screen_draw_squad_tab 0x456900), 0x48667a/0x4866a8 (the squad sort's
      qsort comparator 0x486620), 0x5434a1 (0x543440), 0x808054 (search filters 0x808000), 0x80e091/0x81a279/0x81a2b1
      (search screens).
    - 0x543440 has 9, all in the staff screens (0x87746f..0x879afc in 0x870700, and 0x87a754).
    - All of these are screens, so returning 0 or 0xf9 for any viewer while the turn's slot has no manager can't
      change the game's results. That the wrap ignores the viewer only makes "never another manager's knowledge"
      stricter.
- **2. The rule and the option.**
  - With "No attribute masking" on, no_masking.c returns 1, and guest_knows_nothing() is 0, so uncap.c and picker.c
    run the original: the guest, like every manager, sees every attribute.
  - With the game's masking off, or no fog table, guest_knows_nothing() is 0 and the original shows everything, as
    0x5432af and 0x543470 do for every manager.
  - With masking on and the rule off, the guest sees level 0: "-" everywhere, and the public fields as before.
  - Taking or resuming a manager makes the slot's manager non-zero, so the next screen goes back to the original at
    once.
- **3. The compare dialog's read of [0+0x39] and [0+0x24] in the browser build.**
  - In the browser build a guest address is the wasm memory address: host/web.c says so in its header comment, and
    `rt_web_memory` returns 0 (web.c:97..125).
  - The low page is the guest's own TEB: `RT_FS_BASE 0u` (rt.h:28), in both builds. So the comment in
    guest_profile.c, "Windows maps nothing below 0x10000", is wrong for this runtime, though its conclusion holds:
    - main.c:183..186 writes only TEB offsets 0, 4, 8 and 0x18. No other runtime code writes a constant address below
      0x10000.
    - The game itself uses fs: only at fs:[0] (5006 uses in the disassembly; the other "fs:" lines are data read as
      code).
    - The browser build's own data, C stack and malloc heap start at GLOBAL_BASE 0x01000000 (web/web.cmake:25/40,
      checked at start by rt_web_memory).
    - web.cmake sets no ASSERTIONS/STACK_OVERFLOW_CHECK. Even with them, Emscripten's stack cookie at address 0 would
      lie in bytes 0..3, not 0x24..0x3c.
    - wasm memory starts zero-filled.
  - So 0x24..0x27 and 0x39..0x3c read 0 in the browser, as natively, and the dialog draws no picture. No finding.
  - The one way it could differ, in both builds alike: a guest write through a null pointer at offset 0x24..0x3f
    earlier in the run. On Windows that would have crashed the original first.
  - The comment would be better saying that the low page is the guest TEB, of which the runtime writes only
    0, 4, 8 and 0x18.

### Fix agent answer (after the verdict, at the orchestrator's request)

I've added a guard, done test-first, and fixed the comment. The new head is 290410a0.

- **24b53fbe (the test).** `RECOMP_TEST_LOW_PAGE=1` is a test switch in a wrap of 0x88c460. For a hosted slot with
  no manager, it puts 0x5a in guest 0x24..0x3c, as a stray null-pointer write could.
  - `guest_profile_run.py --junk-low-page` sets the switch on the host, with `RECOMP_GUARD=1`, so the host stops
    where the browser's memory ends.
  - Before the guard, the host faults at guest 0x5a5a5ac3, the junk "staff" + 0x69 (exit -11, FAIL 11). Without
    RECOMP_GUARD the native build reads it silently.
- **a7152391 (the guard).** For a hosted slot with no manager, the wrap gives the build zeros in 0x24..0x3c and puts
  the bytes back after it. Single player and slots with a manager run the original.
- **290410a0.** The comment and the docstring now say the low page is the guest's thread block (RT_FS_BASE 0), of
  which the runtime writes only offsets 0, 4, 8 and 0x18. This commit changes comments only: the binary is
  byte-identical.
- **Runs at a7152391** (same binary as 290410a0):
  - guest_profile_run.py: default PASS, `--no-masking` PASS, `--junk-low-page` PASS;
  - same-save start.sav and new game, `--ref-build` main: PASS (64 ok each);
  - dropin_run.py: PASS.
- **The owner's acceptance points**, as the code reads:
  - public fields shown;
  - "-" per the masking settings;
  - no manager's knowledge, the host's included;
  - both compare routes lead to the same dialog (0x76340b, 0x888fee → 0x88c440);
  - visibility back at once with a manager;
  - no host box from the profile (the 762 wrap) or Compare (the dialog's reads are 0; 0x87065e and 0x888f56 are not
    reached with 0, see above).
  - The three cases (a new guest, a disconnected manager, a returning manager) are in guest_profile_run.py, per the
    answer.
- **Not run here.** guest_profile_run.py and dropin_run.py don't run in this container: the host never reaches
  Manager Status, as found in the first review. The smoke runs (main FAIL 15, 82c8cbe FAIL 1, the fix PASS,
  `--no-masking` PASS) and same-save start.sav and new game (`--ref-build` main, PASS) are the author's.

### Reviewer verdict (2026-12-21 01:47 UTC): Fixed (the low-page guard, 290410a0)

Checked claude/guest-profile-762 290410a079d19d19cf1f96f419df1b7c4dd3c1b8: 24b53fbe (test switch and
--junk-low-page), a7152391 (the 0x88c460 wrap) and 290410a0 (comments). I read the code; I didn't run anything here
(the smoke runs don't run in this container). No findings.

- **The range.** `LOW_FROM 0x24`, `LOW_SIZE 0x19` covers 0x24..0x3c, exactly the dword at 0x24 and the dword at
  0x39..0x3c that 0x88c49c/0x88c4a3 read.
  - Nothing else of the runtime lives there: TEB offsets 0, 4, 8 and 0x18 only (main.c:183..186); the game uses fs:[0]
    alone.
- **Save, zero, restore.** The wrap saves the bytes in a local array, zeroes them, calls the original and copies them
  back.
  - Re-entrancy: a nested call saves the zeros and puts them back, and the outer call then restores the first bytes.
    Each level keeps its own copy on the C stack, so nothing is lost.
  - Exit paths: o_0088c460 always returns to the wrap. An unwind (rt.h:285..294: longjmp or an exception
    continuation) runs the older frame as a new call and then returns through the host frames, so the restore runs
    there too. It is only late, after the continuation, and puts back the same bytes, which nothing legitimate writes
    in between.
  - rt_fatal ends the program, so a restore wouldn't matter there.
  - The build 0x88c460..0x88c657 runs no modal loop of its own: it calls the picture, the name and the dialog's
    controls, then returns.
- **Untouched cases.** Single player (`!net_session_hosting()`) and a slot with a manager call o_0088c460 at once,
  before any read of the switch's bytes or of the low page. It is the same slot read as the original's 0x88c479.
  0x88c460 is the compare dialog's build, run when the dialog opens, not on a per-frame path.
- **The test switch.**
  - `RECOMP_TEST_LOW_PAGE=1` is read once (a static), like the other 83 `getenv("RECOMP_TEST_...")` switches of the
    runtime.
  - A shipped build can't turn it on for a player. The browser page sets only `M.ENV.RECOMP_USER_DIR` and `M.ENV.HOME`
    (web/loader.js:2127..2128), and nothing copies a URL or page value into ENV.
  - On the desktop, a user who sets the variable themselves only puts 0x5a bytes into their own game's unused TEB
    bytes. The wrap then zeroes them for the dialog.

## Notes (not findings of this change)

- **The compare dialog with no manager (pre-existing, for the author's open point 2).** 0x88c460 reads
  `[manager+0x39]` and `[manager+0x24]` with the slot's manager at 0x88c496..0x88c4a3 and doesn't test it for 0 first
  (the test of edi is at 0x88c4cc, after the reads). It is opened from menu item 0x434 (0x76340b) and from the profile's
  Action (0x888fee) whenever the getter gives 0. That was already the case in the original after the 762 box. With the
  wrap, it is reachable without the box. Whether low memory reads as 0 in the recomp decides whether that is harmless.
  Worth one run: a guest with no manager clicks Compare on a profile.
- **The comment** in guest_profile.c could list 0x87065e and say why it is unreachable with 0.

## What can a player no longer see or do?

Nothing they should keep. The host no longer gets the 762 box, which stopped their game. The guest gets the profile
with no compare players, the original's result after Ok. A slot with a manager, single player and a joiner all run
the original, since the wrap tests `net_session_hosting()` and a manager of 0. The truer view in C216 is a thing
players gain, not lose.

## Checks run here

- **Build:** `ninja -C build cm0102_recomp` at 82c8cbe2: ok. The Mac target `cm0102` doesn't build on Linux
  (CommonCrypto), as on main.
- **`tests/smoke/guest_profile_run.py`:** couldn't run in this container. The host never reached Manager Status
  ("FAIL the host reaches Manager Status", exit code 70). The existing `tests/smoke/dropin_run.py`, which it builds on,
  fails here the same way (7 checks, the lobby and the drop), so this is the environment's LAN setup, not this change.
- **The author's runs, not repeated:** same-save start.sav and a new game, `--ref-build main` (PASS),
  guest_profile_run.py (main FAIL 5, fix PASS) and dropin_run.py. The same-save runs matter little here, since the
  wrap is inert outside hosting. prematch.sav and `--match` weren't run by anyone.
