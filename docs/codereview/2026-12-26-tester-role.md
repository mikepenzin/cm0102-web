# Review: claude/tester-role @ 08f698a1, then 6430bdcb

26 December 2026 (UTC), by the second reviewer. The Tester role: an admin gives a player everything of a Club Legend and what is not released yet. On main 9df26e4e, against the live 2cc642fa.
The author merges the final join cb4b09b2 (with release-days) into it; that head gets a second look at the difference.

**Verdict after the second look (6430bdcb, with the join cb4b09b2): ready to merge.** C388 and C389 are Fixed, nothing is open. CI on that head is green.

First look: **safe to go with the big version, once the two small findings are answered and the joined head is looked at.** The five questions of the orchestrator hold. C388 is a sentence in a document, C389 one line of code.

**Read:** the whole diff; every place that reads a level or an admin's right (`planOf`, `planOfSub`, `plansOf`, `isAdmin`, `early.allows`); the three jobs that delete cloud saves (`cloudend.mjs`, `christmas.mjs`, `draw.mjs`); the deletion of an account; the preview's gate;
the privacy page. The live version's `cloud.mjs`, `cloudend.mjs`.

## The five questions

1. **A tester gets nothing of an admin's rights: holds.** `isAdmin` is by email alone and never asks for the role. The places that take `tester` are `early.page`, `early.allows` and the host pass's list, for features not released. The author's test asks every admin route found in the server's code, with five
   methods; it passes here. A preview for admins only stays shut; one for Club Legends lets a tester in.
2. **Only an admin gives it: holds.** The route is behind the admin gate, asks for the page's own header and origin, and takes `on` as true or false only. A tester, a signed-out visitor and the support token are refused.
3. **A store that fails: holds.** 2,916 made-up accounts with the role, `roles/` not answering: none has the role, each answer says `readFailed`. The three jobs do nothing on such an answer.
4. **Ordinary players: exactly as before.** 6,000 made-up accounts (paid, linked, gifts of both kinds, server list, prize, Christmas, admin, a part of the store failing), main's code beside this one, by `planOf`, `planOfSub` and the admin page's lists: no difference but the new field `tester: null`. With the role, the own level, the paid
   membership and `cloudOwn` are the same as without. Insights and the levels of the admin page count a tester by the own level.
5. **After `--back`:** as the document says for the cloud saves (run with the live version's real job: noted, the email an hour later, the note cleared by the new version). Not for the year ledger: C388.

## C388: after a way back, a tester can lose the year ledger within about an hour, and the document says nothing is lost

Where: `web/deploy/README.md`, "Testers" under Going back ("The files are deleted two weeks after that email, never sooner … nothing was lost"). The code is `cloudend.mjs` as it is on the live site.

What goes wrong: an account with no Cloud Saves whose only cloud file is the year ledger gets no email and no two weeks: the ledger goes at the second look (review C95). A tester whose own level is Free and who has no cloud save, data set, tactic or picture is such an account for the older version. The live version does not
know the diary's careers either, so a tester with careers and a ledger is one too (the careers stay). There is no backup of it.

Seen: the role given by this version, then the live version's own `cloudend.mjs` for three hours on the same store: `2: no Cloud Saves: its year ledger deleted`, the same for account 3 (ledger and a career). Account 1, with a save, got the email and kept everything.

Severity: low. Few testers, only in an emergency, and each browser that has the ledger sends it again. What only the account had is gone.

How sure: certain (run).

Fix: say it in the document. "Give Club Legend before `--back`" avoids it; "within its first hour" does as well, as the second look is an hour after the first.

### Fix agent answer

Fixed (2c91cace). `web/deploy/README.md` has a section of its own, "Testers and going back": what happens to each kind of file on the older version (the ledger alone: gone about an hour later, no email, no backup), and the steps. The gift
Club Legend is given on the same day as the role, while the version to go back to does not know testers, so that a way back in an emergency needs nothing: only a signed-in admin can give it, the support token cannot. `docs/live-readiness.md`, part 4 and "If you go back",
has it as a step before `--back`. `tester-check.mjs` checks that a tester's line still has the button Give Club Legend.

### Reviewer verdict (27 December 2026, 6430bdcb): **Fixed**

The document has it as a table, with the step that prevents it: the gift Club Legend beside the role. Run with the live version's own job, three hours on the same store, the gift given first: no email, no note, all three ledgers there.

## C389: a role given in the moment an account is deleted stays, and the account made anew is a tester

Where: `web/cloud.mjs`, `deleteAccount` (the role is deleted before the account's record) and `setTester` (looks at the account after its write).

What goes wrong: the write of the role comes after `deleteAccount` removed `roles/<id>.json` and before it removes `accounts/<id>.json`. `setTester` still finds the account and leaves the role. Then the account goes, the role stays: a file of a deleted account, and whoever signs in again with that Google account is a tester at once.

Seen: with the author's own test server, the role given right after the delete of `links/<id>.json`: `deleted 204, role left: true`, then `made anew: tester true legend`.

Severity: low: a few hundredths of a second, and an admin has to press just then. But the comment in `setTester` and the name of the test say that this case is covered, and it is a right that nobody gave the new account.

How sure: certain (run).

Fix: delete the role (once more) after the account's record. Then either `setTester` finds no account and removes it, or the last delete does. No new step in `deletionSteps`: an older version would not know its name and would refuse the sign-in.

### Fix agent answer

Fixed (2c91cace). `deleteAccount` deletes the role once more after the account's record; no new step in `deletionSteps`. A failure of that last delete is logged and does not stop what follows, as the account is gone already. The test gives the role right
after the delete of `links/<id>.json`; it failed before the fix ("deleting the account removes the role, also one that is being given at that moment").

### Reviewer verdict (27 December 2026, 6430bdcb): **Fixed**

The role is deleted again after the account's record; the author's test does what my run did, and passes. In either order one of the two sees the other: `setTester` finds no account, or the last delete finds the role. A failure of that last delete is logged only, which leaves a very small rest; fine.

## Small points (no answer needed)

- **For the owner: testers in the monthly draw.** As the code stands a tester can join and win, and the prize (30 days of Club Legend) gives them nothing. The switch to leave them out is built and off (`TESTERS_OUT`), as the rules of the draw would have to say it first.
- The privacy page lists what is kept with an account ("your plan" among it) and does not name the role; it does not name gifts either. A few words can come with the next change of that page.
- The Admin MCP's `people` has no kind `tester`; the role is in each person's `plan`.
- A role given counts on the other machine after up to a minute, for the routes that keep the answer (as a gift does). The page itself reads fresh.
- Give the role on the main site only after it has this version, or give the gift too: the document says so, and it matters from 29 December.

## What can a player no longer see or do after it?

An ordinary player: nothing. A tester no longer sees the offer to join while they have the role, as with a gift of Club Legend; one who pays has the membership to manage as before.

## Run here

The 6,000 accounts and the way back above; the role given between the two deletes; `tester.test.js` (11 pass); `tester-check.mjs` in Chromium (15 ok), its pictures looked at. CI on this head: 16 green, 1 skipped. Not run: the real store, Fly, the real Google sign-in, the real emails, a phone, Safari.

## Second look, @ 6430bdcb

Read: the two fixes; the join, by comparing the role's own change before and after it (the same but for the new places below); every new use of an admin's right that release-days brought. There is one, the refusal in `careers.mjs`, and it lets a tester through.

Run here, against main cb4b09b2: the 6,000 made-up accounts again (no difference for anybody without the role); 6,400 answers of `early.mjs` for 400 made-up states of the releases (the same as main's for everyone but a tester; nothing of the 31 shown to a player on the first day; a tester has all of them, with
Not released on exactly those a Club Legend does not have); the way back above; 70 unit tests (tester, early, careers, adminearly); `way-back-test.sh`; `tester-check.mjs`; `mainsite-check.mjs` (339 ok, the tester its sixth visitor). CI: 14 green. Not run: as in the first look.

Small point: a tester with the gift counts as a Club Legend in the numbers of Admin while the gift lasts, and keeps Club Legend when only the role is taken back. The README says the second.

What can a player no longer see or do after it? Nothing.
