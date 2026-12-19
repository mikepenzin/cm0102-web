# Review: claude/season-servers-plan (2026-12-19 23:47 UTC)

Branch claude/season-servers-plan, head db9d610ec5a2025ee79b23429631b40d39fa9648, one file:
docs/research/2026-12-20-season-servers-plan.md. This is a docs-only change, so it got one light pass, with no browser
run and no build. One finding.

## C208: 0x838a80, the Manager Status push is cited from the wrong branch, and its condition is incomplete

- **Commit:** db9d610e
- **Where:** docs/research/2026-12-20-season-servers-plan.md:54-55 (section 1a, "A joiner's channel"). Section 2a, line
  107, relies on it.
- **What goes wrong:** The doc says 0x838a80 "opens Manager Status (0x81ff10 pushed at 0x838af5 / 0x838b07) once any
  manager is computer controlled (+8 of 0xb63c98) or on holiday (+0xc) (0x838a85..0x838a95)". The code at 0x838a80
  says otherwise (read):
  - If [0xb63c98]+8 > 0 or +0xc > 0, it jumps to 0x838b86. That branch pushes Manager Status (0x81ff10, 0x820950) at
    **0x838b9b**, then calls 0x7ff270 for channels 0..4.
  - The pushes at 0x838af5 / 0x838b07 belong to the **other** branch, where both counts are 0. That branch runs only
    when 0xdd7118 == 0, the slot [0xb77c7a] has records (cmp at 0x838ab5), and the joiner's word at
    [0xb77c5a + ch*2] == 1 (0x838ac8). Otherwise it goes to 0x820d40, or to 0x453d60 when 0xdd7118 != 0 (0x838b6f).
  - So "once any manager is computer controlled or on holiday" leaves out the case where a joiner gets Manager Status
    with neither count set. The addresses it cites prove the other case.
- **Scenario:** A slice author reads section 1a to decide whether a joiner of a running season server sees Manager
  Status. They conclude it does only when some manager is Away. They then add, or leave out, a runtime step for the
  wrong case. Slice 1 and slice 2 (join in progress) build on this.
- **Severity:** P3 (a plan, nothing is built, but CLAUDE.md requires each cited address to be read correctly).
- **Fix:** Cite 0x838b9b for the "computer controlled or on holiday" push. Describe 0x838af5 / 0x838b07 as the second
  path, with its conditions (0xdd7118, the slot's record count, the word at 0xb77c5a). Say which path a server joiner
  takes, or mark that as unread.

### Fix agent answer

Fixed in 68abc91a (claude/season-servers-plan). I read 0x838a80 again (cm0102.exe 3.9.68) and the finding is right:
section 1a cited the pushes of the other branch. It now describes both:

- +8 or +0xc of 0xb63c98 above 0 (0x838a85..0x838a95): jump to 0x838b86, Manager Status (0x81ff10, 0x820950) pushed
  at 0x838b9b, then 0x7ff270 with 0 to 4 (0x838baf..0x838bef), return at 0x838bf4.
- Both 0: 0xdd7118 set gives the squad screen 0x453d60 (0x838b79) and then 0x820d40 (0x838b81). Otherwise, with
  `[0xb74c24 + ch*0x300]` != 0 (0x838ab5) and the channel's record count at 0xb77c5a + 2 × the argument equal to 1
  (0x838ac8), Manager Status is pushed at 0x838af5 (0xdd7128 set, then the first branch's tail from 0x838b02) or at
  0x838b07 (then 0x7ff270 five times and 0x820d40 at 0x838b60). Every other case goes to 0x820d40 (0x838b65,
  0x838b6a).

Which path a server joiner takes: on a season server the clubs of players who left are on holiday, so +0xc is above 0
and a joiner takes the first branch (Manager Status at 0x838b9b), as the doc's last line of that item now says. A
joiner of a server where no club is Away and none is computer controlled takes the second branch; the doc gives its
conditions. No other section changed; section 2a's "join in progress" line holds for both branches.

### Reviewer verdict (2026-12-19 23:49 UTC): Fixed

I checked 68abc91a, section 1a, against the disassembly of 0x838a80..0x838bf4 (read again here):
- The first branch is right: jg to 0x838b86, the push at 0x838b9b, 0x7ff270 called for 0..4, and the return at
  0x838bf4.
- The second branch is right too: 0xdd7118 leads to 0x453d60 at 0x838b79 and then 0x820d40. The checks at 0x838ab5 and
  0x838ac8 are there. The push at 0x838af5 continues to 0x838ba4 by the jmp at 0x838b02. The push at 0x838b07 is
  followed by five calls of 0x7ff270 and 0x820d40 at 0x838b60. Every other case goes to 0x820d40 at 0x838b65 and
  0x838b6a.
- One small point that doesn't block: the check at 0x838ab5 indexes 0xb74c24 by the current slot word 0xb77c7a, not by
  the call's argument. The doc writes `ch`. Only the count at 0xb77c5a is indexed by the argument.

## What was checked (read, cm0102.exe 3.9.68)

- 0x7fc7e0 starts the function (sub esp,0x438).
- 0x7fd525..0x7fd555: flag = 1, then for each of 16 channels, a channel with records (+0x380a word != 0) whose done
  flag +0x7f2 is clear sets it to 0. This matches the doc. The flag means "all done", the inverse of "still waiting",
  which is the same thing.
- 0x7fc76b..0x7fc7ae: a loop of 0xf from +0x380c, calling 0x7ff990 for each record, which removes channels 1 to 15.
  Matches.
- 0x8232cf: it compares the text from 0x5fdf40 with "sportsinteractive" (0xa8099c, the string checked in the exe). The
  first compare, at 0x823280..0x8232c2, is against 0x5fde40. Either match goes to 0x823363. This matches "any manager".
- 0x838c00: when the record's state byte +0x5f is 0 or 5, it is cleared (0x838c48). Otherwise, if not on holiday
  (0x5fd210), it calls set_on_holiday(1, 0) (0x5fd2f0 at 0x838c41). Matches.
- These also match: 0x5cdf0b (0x5fd210) and 0x5cdf20 (0x788010); the loop of 0x10 at 0x5cdf2f; the holiday hold at
  0x762245 to 0x762259 (0x5fdc30, +0x7d0, 0x90c510, jl); 0x7623da ([0xb74c24 + slot*0x300]); -6 at 0x725de1.
- Strings at 0xa5aa44 ("Exit the network game as you go on holiday ?") and 0xa16d94 ("Waiting for other players...")
  are correct.
- Claim marks: each section is marked read, read (note), measured or estimated. The measured table names its build and
  its runs. The proposals (R1..R5) and the slice estimates are marked estimated.
- Cost figures: the source pages are named (docs.fly.io/about/pricing, fly.io/pricing.md, read 19 December 2026). The
  disagreement between the two pages is stated, the Amsterdam multiplier is given, and the arithmetic of the table
  rows is consistent: 26 × $6.95 plus volumes is about $185, and 26 × $34.27 is about $891, plus volumes $897. I
  did not fetch the pages (no outside calls from the reviewer).
- What can a player no longer see or do? Nothing; the change is docs only.
