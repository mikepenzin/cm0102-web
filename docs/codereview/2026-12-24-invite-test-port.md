# Review: claude/invite-test-port @ 6a29a80e

Date: 24 December 2026 (UTC). One commit on main d20980c4, only `tests/net/test_invite.c`. A light look.

**Verdict: no finding. Ready to merge once the Native run on this head is green (it was running).**

**Is anything lost by dropping SO_REUSEADDR and the sleep? No.**
- `SO_REUSEADDR` lets a program take a port that an earlier one left a moment ago. With port 0 the system picks one that is free, so there is nothing to take over.
- The socket listens before the fork, so a connection that comes before the child's `accept` waits in the queue (8 places; the test opens two at most). The sleep covered nothing.
- The port is read from the socket that listens, and the child keeps it open, so no other program can get the port in between.

**Run:** built here; 40 runs side by side, none failed. Every check of the test is still there, only the port's way changed.

## Small point (no answer needed)

Three other tests still make their port of the process id: `test_lobby.c` 450, `test_net_core.c` 57, `test_net_errors.c` 106, 149 and 210. `test_lobby`'s 30000 to 49998 lies for the most part where Linux gives ports to outgoing connections (from 32768), as the invite test's did, so the same red run can come from there.

## What can a player no longer see or do after it?

Nothing: a test only.
