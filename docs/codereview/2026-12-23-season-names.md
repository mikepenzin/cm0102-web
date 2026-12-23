# Review: claude/season-names @ 2cfd3654 (on claude/season-rules 27ab1927)

Date: 23 December 2026 (UTC). It answers C283 (2026-12-23-season-rules.md).

**Verdict: the branch is right. Ready to merge at 9c4938b2, where C284 is fixed and CI is green.**

**Read:** all of the change but the tests' details; the card link's server side (yearlink.mjs).

**Run,** on 2cfd3654 merged with main 180824af in a worktree of mine:
- the names of every manager's finished seasons in Season review on ten saves of six games (Brazil, Argentina, Norway, Finland, Japan, the USA, Sweden, South Korea, Russia, Poland and others): no league is named both ways, and only leagues of one calendar year have the short name;
- the diary's names against Season review's, seven saves, 2,890 seasons, each club with a manager of its own: none different, none missing;
- the diary over four saves of one game in turn, twice (Argentina and Norway; Brazil and Turkey): one career and one version each, and the same as a first look at the last save;
- the year ledger after the live page's, and for 6 rounds beside it: Brazil, Norway, Argentina, Turkey. Careers, seasons, titles and matches right for all; one upload in the first round, then none;
- ten test files around it: pass.

CI is green on 2cfd3654. **Not run:** the screens by hand (the author's careers-check compares the two windows for three countries), and the running season's name but for the one manager that each save has with a job.

## C284: after the merge with main, Brazil's kept seasons don't get their name

- Where: web/yearledger.js, `nameSeasons`: `seasonKey(s.year, s.clubName, s.second)`. main finds a season of the ledger with `seasonKeyOf(s)` since claude/ledger-season-rules. The two keys differ for Brazil. Git reports a conflict in this file, but further down (in `mergeLedgers`), so this line comes in unnoticed.
- What goes wrong: the seasons that the live page kept are found under the wrong key, or not at all. The year story goes on calling them "2002/03" while Season review says "2002", until the player opens Season review for that save.
- Run: Brazil, July 2003, the live page's ledger and then the quick look (`claim`): 309 of 378 seasons without the name. With `seasonKeyOf(s)` in that line: 0. After a full read both are right.
- Severity: P3, a name only. Nothing is counted wrongly.
- How sure: certain, run.
- Fix: `seasonKeyOf(s)` there. In `mergeLedgers` both sides of the conflict are wanted, main's days first. A test with a Brazilian career kept by the page of 22 December would hold it.

### Fix agent answer

Fixed with the merge of 83a515e8, head 9c4938b2: `nameSeasons` asks with `seasonKeyOf(s)`; in `mergeLedgers` both sides, main's
days first. The test (seasonnames.test.js, "C284") has a browser with the live page's ledger and only the quick look at the save,
for Sweden, Brazil and England. With the old line Brazil fails.

### Reviewer verdict (23 December 2026): Fixed (71321e6f)

The author had put `seasonKeyOf(s)` there in that merge already, and kept both sides of the conflict. Run again on it: 0 of 378 seasons without the name, all 166 managers right after 6 rounds beside the live page, the diary and Season review alike on three saves (1,661 seasons), 187 tests pass. Its CI was still running. claude/ledger-season-rules b1e2efd0 is not in it; the two merge with no conflict, and the same run and the ledger's tests pass on both together. The other work that 71321e6f brings in (83a515e8) is not reviewed here.

9c4938b2 adds only the test "C284". It passes there, and with the old line put back it fails, with one other. CI is green.

## Small points (no answer needed)

- A card's link made on the preview and opened through the live site has "2002/03" on its picture: the live server does not know `k`. The link works.
- In the same way an older preview page drops the diary's `u`. No harm: the diary keeps no such season before its table is there.

## What can a player no longer see or do after it?

Nothing goes. **For the owner to know, as players will notice it:** a season of a league that is played within one calendar year has one year in its name now, in Season review, Careers, the pictures and the year story: "2001" for Sweden's of 2001, where the live site writes "2001/02". It concerns Brazil, Finland, Japan, Norway, Russia, South Korea, Sweden and the USA. Pictures already shared keep the old name.
