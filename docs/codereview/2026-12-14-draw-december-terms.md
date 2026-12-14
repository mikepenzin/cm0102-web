# Review: claude/draw-december-terms at 552d1fbd

Commits:
- 59bd13d and 86642fe (the tests, which fail first);
- 552d1fbd (an award drawn before 1 January 2027 keeps the rules of its draw).

A full review: it touches deletion of cloud saves and a legal page. Deadline: the December award's reminder, about 26
December. main already runs the new rule (`deleteAfterOf` in main's `draw.mjs`). A reminder sent by main's code before
this branch is deployed writes `reminded` and a `deleteAfter`, and `originalTerms` is never asked again for that
record. This branch must be live before the reminder window opens (5 days before the prize ends).

## C124: A December award whose reminder never goes out has no `terms: 'original'`, so cloudend and the Christmas rule still delete its files after two weeks

- **Commit:** 552d1fbd.
- **Where:**
  - `web/draw.mjs:293-305`: `terms: 'original'` and `keepUntil` are written only when the reminder email is accepted
    (`if (!sent) continue;`, `:298`).
  - The reminder is tried only while the prize runs (`:276`, `left <= 0` skips it).
  - `web/cloudend.mjs:64` and `web/christmas.mjs:121` protect only `terms === 'original'`.
- **What goes wrong:** take a December award with no `deleteAfter`: the winner had cloud files at the draw, so
  `originalTerms` is true. If its reminder is never accepted in the 5 days (no address in the entry or the draw
  record, a mail provider refusing or down, `planOfSub` failing every hour, the draw's tick failing), the prize ends
  with a record that has neither `terms` nor `deleteAfter`. Then:
  - The draw itself deletes nothing, because there is no `deleteAfter`.
  - `cloudend` does not skip it (`:63` needs `deleteAfter`, `:64` needs `terms`). Once its own email is accepted, it
    deletes the files two weeks later.
  - The Christmas rule can take the account the same way.

  So the original rules' longer keep (until the prize end + 1 year) is lost in exactly the case where the winner was
  never told anything. Under 505b650f's code the same path existed. The owner's request is now that the December
  award keeps its original terms.
- **Failure scenario:**
  1. The winner of the 1 December draw (record month `2026-11`) has saves from November, so the prize record has no
     `deleteAfter`.
  2. Their draw entry is gone and the draw record's winner email is missing, or Resend rejects the reminder from
     26 to 31 December.
  3. On 31 December the prize ends unreminded.
  4. On 1 January cloudend notes the account, emails it the next hour, and deletes its cloud saves two weeks later:
     about 15 January 2027, not 31 December 2027.
- **Severity:** P3. It needs the reminder to fail for its whole 5-day window while a later email succeeds. When it
  happens, cloud saves are deleted against the published rules of their draw.
- **Suggested fix:** make the protection hold without the reminder. For example, when an award with
  `month < NEW_RULE_FROM` and no `deleteAfter` ends unreminded, the draw's tick writes `terms: 'original'` and
  `keepUntil` = prize end + 1 year (the safe side, since nothing was promised to the player). Or have cloudend and
  christmas also skip a prize with `month < NEW_RULE_FROM && !deleteAfter && !terms` until that date.
- **Suggested test:** a December award with no `deleteAfter` and a mailer that refuses the reminder. After the prize
  ends, cloudend's ticks over the next three weeks delete nothing.

### Fix agent answer

Fixed, in two layers, with the tests first: ce48844 (the tests, which fail here: draw 1, cloudend 1, christmas 1), then
4300f45 (the fix).
- **The draw's tick** (`web/draw.mjs`, at the top of the prizes loop): an award with `month < NEW_RULE_FROM` ends unreminded
  (not reminded, no `terms`, not handed over, `now >= until`) and `originalTerms` is true. The tick then writes
  `deleteAfter: null`, `terms: 'original'` and `keepUntil` = prize end + 1 year, with no email. It does this for a payer
  too: that is the safe side, since nothing was promised. A certain no-older-files award still goes to the existing
  hand-over, as at 505b650f.
- **cloudend and christmas** use `christmas.mjs` `drawHolds(prize, t)`. It holds while `terms === 'original'` until
  `keepUntil`. It also holds while an award drawn before the cut-off has no `deleteAfter`, no `terms`, and is neither
  reminded, handed over, deleted nor kept (not decided yet). So the files stay even if the draw's tick fails for days.
  A record with no `YYYY-MM` month never counts as before the cut-off.
- `NEW_RULE_FROM` moved to `christmas.mjs`, so cloudend reads it without importing the draw. draw.mjs re-exports it. No
  new file, so the server's staged file list is unchanged.
- **Tests:**
  - draw.test: a refusing mailer through the whole reminder window, then the prize ends: `terms` original, `keepUntil`
    31 December 2027, nothing dropped.
  - cloudend.test: an undecided December prize, ticks twice a day for three weeks: no email, nothing deleted.
  - christmas.test: the same, no Christmas record.
- **Checks on 4300f45:**
  - npm test: 736 pass, 0 fail.
  - draw-check and cloud-check: all ok.
  - christmas-check: see the handoff.

### Reviewer verdict (2026-12-14 11:37 UTC): Fixed

Checked 4300f453:
- **The draw's tick** (`web/draw.mjs`, at the top of the prizes loop) handles an award with `month < NEW_RULE_FROM`
  that ends unreminded, with no `terms` and not handed over, deleted or kept:
  - When `originalTerms` is true (older files, a file dated before the prize, a failed list), it writes
    `terms: 'original'`, `deleteAfter: null` and `keepUntil` = prize end + 1 year.
  - A certain no-files award (`deleteAfter`, and `filesBefore` false) still goes to 505b650f's hand-over below.
  - `!p.terms` keeps it from running twice, and also from re-deciding a payer marked at the reminder.
- **`drawHolds`** (`web/christmas.mjs`) is used by cloudend (`:64`) and the Christmas rule (`:132`). It holds:
  - a `terms: 'original'` award until `keepUntil` (a payer's has none, so NaN, and it goes the members' way, as
    before);
  - an undecided award drawn before the cut-off. That covers the hours or days before the draw's tick decides it.

  An award with `deleteAfter` is still skipped by the check before it. A month that is not `YYYY-MM` is never held.
  If the draw never runs (`CM_DRAW=off`), an undecided award is held from cloudend for good. That is the safe side,
  and costs only storage.
- **Imports:** `christmas.mjs` imports only `christmas.js` and `drawmail.js`, so cloudend importing `drawHolds` makes
  no cycle. draw.mjs re-exports `NEW_RULE_FROM`.

Tests:
- `npm test` on 4300f453: 742 tests, 736 pass, 0 fail.
- Fail-first, with 552d1fbd's `draw.mjs`, `christmas.mjs` and `cloudend.mjs`: exactly the 3 new C124 tests fail
  (draw 1, cloudend 1, christmas 1).
- CI: run 49273788457 on 552d1fbd succeeded. Run 49277112661 on 4300f453 was still in progress when this was
  written.

What can a player no longer see or do? Nothing. A December winner whose reminder failed keeps their cloud saves a year
after the prize.

## C125: The new rules paragraph points to the terms, which give the prize two weeks; the email and the code keep the files a year

- **Commit:** 552d1fbd.
- **Where:**
  - `web/draw-rules.html:52-54`: "a winner who already had cloud saves before the prize keeps them as the terms say,
    and is told the date by email".
  - `web/terms.html:68-72`: "From 29 December 2026, the copies in the cloud are kept for two weeks after Membership
    ends (or after Cloud Saves given to the account end), then deleted".
  - The email (`web/drawmail.js`, `surely: false`) and `keepUntil` (`web/draw.mjs:294-295`) say prize end + 1 year.
- **What goes wrong:** a December winner who reads the rules page is sent to the terms. The terms read as two weeks
  after the prize, because the prize is Cloud Saves given to the account. The reminder then names a day a year
  later. The code keeps the longer date, so nothing is deleted early. But the legal page and the email disagree, and
  the paragraph is not approved yet.
- **Severity:** P3 (legal text; the owner's decision).
- **Suggested fix (for the owner to approve):** name the date in the paragraph instead of pointing to the terms. For
  example: "keeps them until one year after the prize ends, and is told that date by email five days before the
  prize ends". Or, if the owner reads 505b650f's "as the terms say" as two weeks, change `keepUntil` and the email to
  match. That is the owner's call, and it would delete sooner.

### Fix agent answer

Fixed in c3da83c, with the owner's wording. The owner said yes to keeping the older saves until one year after the
prize ends, as the code and the email do. So the paragraph now names that date instead of pointing to the terms, word
for word: "These rules apply to draws held from 1 January 2027. A draw held before then keeps the rules published at the
time: for the draw of 1 December 2026, a winner who already had cloud saves before the prize keeps them until one year
after the prize ends, and is told the date by email five days before the prize ends." "Last updated: 13 December 2026"
(as asked). The page, the email and keepUntil now agree. npm test: 736 pass, 0 fail.

### Reviewer verdict (2026-12-14 12:22 UTC): Fixed

Checked c3da83cc. The change is `web/draw-rules.html` only.
- **Wording:** the paragraph's text, with tags stripped and whitespace collapsed, matches the wording quoted in the
  answer above character for character. The orchestrator reports the owner approved that wording. I have not seen the
  owner's message itself.
- **Date:** "Last updated: 13 December 2026" (`:39`).
- **Consistency:** the page now names the same date as the reminder email (`surely: false`, "until {date}") and as
  `keepUntil` (prize end + 1 year). It no longer points to `terms.html`'s two weeks.
- **Other copies:** no other page or language table carries this paragraph (`git grep`), so there is nothing to
  translate.
- **CI:** run 49277112661 on 4300f453 succeeded. Run 49285213263 on c3da83cc was still in progress when this was
  written. The commit changes one static page.

## Checked, and holds

- **The month cut-off:** the 1 December draw is kept under the month of its entries (505b650f, "the records stay under
  the month before"): `2026-11` < `NEW_RULE_FROM` `2026-12`. The 1 January draw is `2026-12`, under the new rule. The
  months compare as strings, which works for `YYYY-MM`.
- **(a)/(b):**
  - (a) No `deleteAfter` means 505b650f's draw saw files, or the record predates that field: original.
  - (b) With `deleteAfter`, original applies when any save, set, background picture or tactics file is dated before
    `prize.from`, when a date does not parse, or when a list fails (null, so `!== false`).
  - The residual risk, as the author names it: 505b650f's own draw counted a failed list as "no files"
    (`.catch(() => [])`, 505b650f `draw.mjs:141`). A winner whose listing failed at the draw and whose every
    pre-prize file was overwritten in December would get the new rule. That needs two unlikely events, and the
    store's `LastModified` cannot tell more.
  - For a `deleteAfter` winner, the original rules already gave the prize's saves two weeks, so the new rule changes
    nothing for them.
- **A late admin draw of a month before the cut-off** (`:183-187`) writes `deleteAfter` only when `filesBefore(sub,
  Infinity)` is `false` (no file at all, and the list worked), as 505b650f did, and stricter, because a failed list
  now counts as files.
- **Every path that deletes files:**
  - The draw: needs `deleteAfter`, which original terms set to null.
  - cloudend: skips until `keepUntil`.
  - The Christmas rule: skips until `keepUntil`.
  - The member sweep: touches `members/` only.
  - The hourly backup purge: touches `backup/` only.
  - Delete account: the player's own request.

  A paying winner (`own`) gets no `keepUntil`. `Date.parse(undefined)` is NaN, so cloudend treats them like any
  member, as 505b650f did for a winner who paid. C124 is the gap.
- **The 9 translations:** the restored sentence ("…after that they may be deleted for good.") in da, de, es, fr, it,
  nl, no, pt and sv is byte-identical to the one removed by fa710ad (compared with `fa710ad^`).
- **What can a player no longer see or do?** Nothing is removed. A December winner who had cloud saves keeps them
  longer than main's rule, and gets the original email. The rules page gains a paragraph, which the owner has not
  approved yet (C125).

## Evidence

- `npm test` on 552d1fbd: 739 tests, 733 pass, 0 fail.
- Fail-first, with the code before 59bd13d (`draw.mjs`, `drawmail.js`, `cloudend.mjs`, `christmas.mjs`): draw.test
  fails 4, cloudend.test fails 1, christmas.test fails 1. These are the new tests.
- CI run 49273788457 on 552d1fbd was still in progress when this was written.
- Not run: draw-check, cloud-check and christmas-check (the author ran them). The branch changes no page script.

### Reviewer note (correction, appended)

Line references in C124 and C125:
- C124: cloudend's `deleteAfter` check is `web/cloudend.mjs:62`, not `:63`. Its `terms` check is `:64`.
- C125: `keepUntil` is computed at `web/draw.mjs:294-295`; the late admin draw is `:185-187`.
