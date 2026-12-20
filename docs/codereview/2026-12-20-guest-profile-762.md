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
