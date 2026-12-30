# Review: claude/intro-size-text (head e05bcace, from main 8cc5ede5) — 2026-12-12 23:17 UTC

Commit e05bcace. Small review, as asked: the start box's first sentence. **No findings.**

## What was checked

- **The threshold.** `SMALL = 52429` (`web/startintro.js:4`) is the first byte count that the page's `mb()`
  (`web/loader.js:61`, `toFixed(1)`) shows as 0.1 MB. In Node, `mb(52428)` gives "0.0" and `mb(52429)` gives "0.1".
  So no size can read "0.0 MB" any more, and no size from 0.1 MB up is shown in KB. Below the threshold the KB figure
  is rounded and is at least 1 KB.
- **The other two sentences** are the same text as before, under the same conditions (`toGet <= 0`, and `have`
  present or not). The call site (`web/loader.js:2711`) and the start box's conditions (`:2705`) are unchanged.
- **What can a player no longer see or do?** Nothing. Only the wording changes, and only when less than 0.05 MB is
  missing.
- **Deploy.** `startintro.js` is in `PAGE_FILES` (`web/server.mjs:54`), so it is staged and kept in the offline
  shell. The new text has its nine translations, and each one keeps `{size}`.

## Evidence

- On e05bcace:
  - `npm test`: 715 tests, 709 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- Fail-first: with `SMALL = 0`, the old behaviour, `test/startintro.test.js` fails 1 of its 5 tests (the
  "a few small files missing" case).
- CI run 49038092146 on e05bcace: success.

Remark R16 (not a finding): the unit "KB" is written in the code, not translated. The same is true of "MB" in
`mb()`, so this matches the page.
