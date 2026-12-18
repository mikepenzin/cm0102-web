# Review: claude/contract-back-status (contract_back: the squad status again)

Reviewed 2026-12-18 22:50 UTC by the review agent. Branch claude/contract-back-status at 196bfcfa (8c4bfba3 the test,
196bfcfa the change), on main. Game code, so a full review.

**No findings.**

## The two hooks, against the original

- **0x4dd265** (`je 0x4dd2c9` in contract_screens_offer_contract_to_staff 0x4dd0f0):
  - The frame is sub 0x230 plus four pushes. At 0x4dd265 no push is pending: the three pushes of 0x4ca2a0 are popped
    by its `ret 0xc`, and 0x4dd11e/0x4dd2ae read the same arguments at the same offsets. So `[esp+0x248]` is the second
    argument (the TRANSFER_OFFER**) and esi is the first (the staff).
  - The hook sets edi and [esp+0x24] to 0 and goes to 0x4dd2c9. That is exactly the state after `find_talks_record`
    0x4ca2a0 returns 0 (0x4dd25d..0x4dd261). [esp+0x18] keeps its 0xff from 0x4dd111. So the rest is the original's
    no-record path, the one a first Offer Contract takes (0x4dd2c9..0x4dd3ce: Set Role At Club, or straight to Offer
    Contract when the original would do so without a record).
- **0x4de151** (after the Set button's `add_talks_record` 0x4c9f60 at 0x4de14a, then push 7):
  - edi is the staff, from slot 0 at 0x4de0db.
  - esi is the transfer offer: `*slot 2` at 0x4de102, or 0 at 0x4de106.
  - ebx is the status: [esp+0x10] at 0x4de126, whose low byte is the abs() of slot 1 stored at 0x4de0f1. It is the
    same value pushed to 0x4c9f60, and the C code keeps only the low byte.
  - All three registers are callee-saved, so the call of 0x4c9f60 leaves them as they were. ecx is set back to
    0xb74450 after the call.
- **The record:** add_talks_record writes +0 [arg1] the staff id (0x4ca11e), +4 [arg3] the club id (0x4ca135), +8 [arg2]
  the manager id (0x4ca191), +0x14 the status byte (0x4ca179) and +0xc the date. The date is copied by 0x417c10, which
  copies the 8 bytes of [0xae2c90] (0x417c1d..0x417c2e). The manager and club are the human's of slot [0xb77c7a]
  (0x4de12a..0x4de13e), as human_club reads them. contract_back.c's offsets and its 8-byte date write match.

## Other readers of the talks record

- `find_talks_record` 0x4ca2a0 has one caller (0x4dd258), and `add_talks_record` 0x4c9f60 one (0x4de14a).
- The only other code over the array (CONTRACT_MANAGER +0x28/+0x2c) is:
  - the remover 0x4ca1c0 (callers 0x7ab43c and 0x8ca741), which matches on staff, club and manager;
  - the sort/search comparator 0x4dc970 (staff, club, manager; not the date or status);
  - the manager's save and load (0x4c7c81..0x4c7d72), which copy the records as bytes.
- Nothing ages records by date, so writing today's date only changes the lock's "same day" test at 0x4dd282
  (0x4a7f20 compares day and year). After the new Set, that test now applies to the new status, which is the intent.
- The AI does not use these screens, and the record has no counters. The [esp+0x13] count (0x4cb990 over 16 values,
  0x4dd208..0x4dd22a) is computed before the hook, and the no-record path uses it as the original does.

## The orchestrator's points

- **Refusals for other reasons (wages, the club):** the record only locks the status. The wage limit, the demand and
  the answer come from the Offer Contract screen for the status chosen (0x4de5d0/0x4deac0), unchanged. A player who
  refuses the club or the move refuses for every status. The change gives only what the PC patch gives (any status
  again), and only for a player being bought.
- **contract_back while an offer is pending:** status_open returns 0 when pending_offer finds an offer in neither state
  1 nor 4 (the original's test at 0x4dff60..0x4dff6d). Both hooks then do nothing: the lock and Contract Back's first
  part act as on main. contract_back_run.py was not touched.
- **Option off, renewals and free agents:** both functions return before any read when the option is off. With no
  transfer offer (bid_slot 0, or esi 0 at 0x4de151), they return 0 or do nothing.
- **What a player can no longer see or do:** nothing. The option is off by default, and on, it adds a choice. The row
  key, feature key and early access are unchanged; only the texts are widened in ten languages.

## A note, not a finding

- **After an answered offer (state 1 or 4), the status opens too.** The Offer Contract screen then shows only Cancel
  for that offer (0x4dff65/0x4dff6d → 0x4e006a), so no new offer can be made. The record does take the new status at
  Set, but the record has no other reader (above), so nothing in the game changes.
- **Scope:** the author leaves the PC patch's wider scope (renewals) to the owner, as the spec says.

## Checks

- options_test built and run on 196bfcfa in a worktree: ok.
- web: npm test 1017 pass, 0 fail; i18n-check all ok; settings-check all ok.
- CI on 196bfcfa: Native completed success; Web still running at the time of review.
- Not rerun here, as they are the author's (CLAUDE.md): contract_back_status_run.py, contract_back_run.py and the
  same-save runs (they need the full game Data).

### Reviewer note (2026-12-18 23:18 UTC): re-review of 1d525f46 (the owner widened the scope)

Commit 1d525f46 on 196bfcfa: the squad status opens again in every contract talk (renewals and free agents too), not
only for a player being bought. **No findings.**

- **The hooks:** `rt_contract_back_status(esi)` and `rt_contract_back_status_set(edi, ebx)` no longer read the transfer
  offer. The registers are the ones checked above (0x4dd0f9; 0x4de0db and 0x4de126), so the change is only the dropped
  test. The lock still stays while pending_offer finds an offer of the human's club in neither state 1 nor 4. Option
  off: both still return before any read.
- **Renewals of your own players:** the message says these "never go through Set Role At Club". That holds only on
  the path to 0x4de1f0 (0x4dd3ac..0x4dd3cd). The no-record path reaches Set Role At Club (0x4dd3ce) when:
  - the call's 4th argument is set (0x4dd30e);
  - the 0x4cb990 count is 2 or more (0x4dd31d);
  - the player has no contract with the club (0x4dd328);
  - or the contract's status is not 1..6, or one of the 0x4dd346..0x4dd374 tests holds.
  On those paths the original's lock applied, and with the option on every status is offered now. That is the PC
  patch's scope (74 -> EB at 0x4dd265 and 0x4dda31) and the owner's choice, so it is not a finding. It does contradict
  the "no change" sentence, so the owner should know that some renewals do change.
- **settings.txt above 16 KB:** I checked whether anything else reads the file into a 16 KB buffer. Nothing does:
  - The runtime reads the file one character at a time into a `TEXT_MAX + 128` (1228-byte) line (options.c:334). The
    longest comment is contract_back's at 757 characters, so its `# ` line fits. A longer line would be skipped, not
    split.
  - It writes the whole file through `malloc(room)`, with room computed from the file (options.c:526).
  - The page reads it whole as a string (loader.js:2086/2139/2169, datasets.js:158, gameoptions.js).
  - The remaining fixed buffers of 16384 (host/posix.c:220 is /proc/self/cmdline; relay.c:72; display_report.c:30) are
    not settings.txt.
  - So only the three `kept` copies in tests/options needed the larger size.
- **What a player can no longer see or do:** nothing. The option is off by default, and on, it adds a choice in more
  talks.
- **Checks on 1d525f46 (worktree):** options_test ok (exit 0); npm test 1017 pass, 0 fail; i18n-check all ok. CI was
  still running (Native and Web) at the time of review. contract_back_status_run.py, contract_back_run.py and same-save
  are the author's.

### Reviewer note (2026-12-18 23:24 UTC): light pass of a3b678d2 (test and spec only)

Commit a3b678d2 on 1d525f46 changes only tests/smoke/contract_back_status_run.py and the spec. No code changes, so
**no findings**.

- **What the smoke test adds:** a free agent case (David Smith). With the option off, the original goes straight to
  Offer Contract. With it on, Set Role At Club opens and statuses 6 then 5 are set. It also adds an own player's new
  contract (Vieira): Offer Contract both times, on and off. The six runs play in parallel, each in its own output
  folder and steps file, so they cannot overwrite each other. The script parses.
- **The spec's sentence "The original never shows Set Role At Club there" for a renewal:** this is true for Vieira,
  who has a contract with status 1..6, the direct path to 0x4de1f0. It is not true for every renewal: 0x4dd30e..0x4dd374
  can still lead to Set Role At Club (0x4dd3ce), as the note above on 1d525f46 says. The case is covered by the owner's
  scope and the code is right. Only the sentence (and the test's comment citing 0x4dd2c9..0x4dd30d) is narrower than
  the code.
- **What a player can no longer see or do:** nothing (test only).
- **Not run here:** the smoke test needs the full game Data, so it is the author's run. CI on a3b678d2 had just
  started.
