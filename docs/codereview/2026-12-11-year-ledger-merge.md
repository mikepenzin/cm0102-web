# Review: claude/year-ledger @ 5d00e7c8, the merge of origin/main (71439e3: the year story and its polish) into the reviewed d6ff31dc, 2026-12-11 09:16 UTC

A light review of the conflict resolutions only (the owner has said yes to the merge).
- `npm test`: 655 pass, 0 fail. `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- I did not rerun the browser checks. The author reports christmas-check 217, cloud-check 134, review-check 62 and page-check 174.

What the merge keeps, checked file by file:
- Ledger side: `career.js`, `privacy.html`, `cloud.mjs`, `cloudend.mjs`, `review.js`, `yearbook.js` and `yearledger.js` are byte-identical to the reviewed d6ff31dc.
- Main side: against main (71439e3), the only changes outside the ledger's own files are:
  - `yearcard.js`: the `onCareers` hook (6 lines);
  - `breadcrumb.js`: one comment;
  - `server.mjs`: PAGE_FILES;
  - `loader.js`: the ledger's wiring.
- `breadcrumb.js`: a single `saving` member; only its comment names both users (bigset.js and the ledger).
- `server.mjs`: PAGE_FILES holds `bigset.js`, `yearledger.js` and `yearbook.js`, once each (no duplicates; checked by importing the module).
- `loader.js`:
  - Help's button opens through `openYearCard({ from: $('help-open') })`, which passes `from` on to `yearCard.open(opts)`. The focus return of C98 still gets its `returnTo`.
  - `mountYearCard` gets `onCareers: (careers) => yearLedger?.fill(careers)`, and `mountReview` gets `onCareer`.
- `test/yearledger.test.js`: the real-save test now compares `biggestWin` and `worstDefeat` on us, them, opponent, compName, clubName and year. Those are exactly what the story reads (`yearcard.js:157-158`, `teams` and `where`); `yearledger.js` `result` keeps us, them, opponent and compName, and `yearSummary` adds clubName and year. Nothing the story shows is left out of the comparison.

The orchestrator's question: `onCareers` in `readYear` for a story closed during loading. Acceptable, no finding. Unlike C101, it sends nothing beyond what the player already has:
- `fill` writes the player's own browser record, through the same epoch and account gate as every look.
- With Cloud Saves on, it syncs to the player's own account record, as described in privacy.html.
- `openYearCard` already runs a look (`yearLedger.refresh()`) on every open, closed or not.
- C101 was about the card's figures going to the short-link store, which can be shared and is kept 90 days. That stays in `open()`, only for a story still shown.
- The shared read (C100) calls the hook once per read, not once per open.
- Moving the hook into `open()` would only lose a fill the player's own open has paid for.

No findings.
