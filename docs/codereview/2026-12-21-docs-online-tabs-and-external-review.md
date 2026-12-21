# Review: two docs-only branches (light pass)

Reviewer, 2026-12-21 07:20 UTC. Docs only: one light pass, no browser run (CLAUDE.md, review by risk).

## claude/online-tabs-design at 6bb40186fa0469bd96d9c8be08be534ebe442905

The branch adds one file, docs/superpowers/specs/2026-12-20-online-tabs-design.md. I checked it against what was built on claude/online-steps-and-stalled-joins at 797c1a2c (web/onlineui.js, web/index.html).

- **Built as designed:**
  - The four tabs: Open games, My games, Host a game, Join a game.
  - The Host steps: Start a network game, Invite your friends, How your friends join.
  - The Join steps: Type your friend's code, Choose where you play (Here, in this browser / On the PC game, on this PC), and In the PC game, within the arming minutes.
  - The Restore and Kick lines, and the invite states in step 3 (Requesting a place, Ready for one PC attempt, Reservation expired).
  - onlineui.js:12 records "Host and join" split in two, as the spec says.
- **One small wording difference:** the spec's step 3 line "Not working? Click Join from the PC game again, or download Link" was built as "Not connected? Click Join from the PC game again, …" with the Link download as its own line. The meaning is the same.
- **No findings.** The spec can go to main with change B. The features.js question it leaves to the orchestrator is the same owner item recorded in 2026-12-21-online-steps-and-stalled-joins.md.

## claude/pc-join-external-review at 9feda6bccc3d80d6f558fc29ff0fe92f9a8ab2f4

The branch adds 21 files under docs/research/external/: the external review, the reproducer bundle, the multiplayer implementation plan, and the admin MCP gaps list. I searched every file for private data.

- **Emails:** none.
- **IP addresses:** only 127.0.0.1. The only hosts are localhost and pc.localhost. The other links are this repository's own GitHub links at pinned commits.
- **Account ids and subs:** none. The `secret`, `subject` and `sub` values in arming.mjs:14 and join.mjs:19 are random per run (`randomBytes`). The `hostToken` and `Bearer` lines in pc-admission.patch are test fixtures.
- **Save names, player names, report keys:** none. The `.jsonl` files hold only revisions, timings and pass/fail. The plan mentions Liverpool and Alisson, which are game database data, not a player's.
- **Credentials:** none. README.md:3 says no production secrets are needed, and none are present.
- **No findings.**
- **One note for the owner:** cm0102-pc-join-review.md:7 says the owner's timeline was read "as Israel time". That is the owner's own location, not a player's. Whether it stays in a file bound for main is the owner's choice; dropping the zone (keeping the UTC times) would lose nothing.
