# Review: claude/oom-line-in-box (12 December 2026)

Branch `claude/oom-line-in-box`, head `f77aca92`, from main `b61ec231`. The commits are `13581e1` (test), `73d5d2b`
(the line in the box), `36a721e` (tests) and `f77aca9` (the finer probe). It changes `web/loader.js` (`fail`),
`web/memcheck.js` (`PROBE_MB`), the tests and the doc. This is a small review, written 2026-12-12 16:23 UTC. There are no
findings.

## What was checked

- **The line in the box** (`loader.js` `fail`). `last` is now a `let`, and the box's `html` closure reads it. When the
  Worker answers, the line is logged and added to `last`, and the box is drawn again only if it is still the one
  shown (`overlayNow === shownBox`). A box replaced meanwhile is not touched: stopHere's box, Start again's hop or
  reload, the language. `shownBox` is set at the end of `fail`, synchronously, and the Worker's answer always comes
  in a later task or microtask, so it is never read before it is set. The redraw keeps the buttons working, because
  their handlers are delegated by id (`overlayOn`), and the line is escaped with the rest of `last`. The report is
  still sent after the line (C112).
- **The probe sizes** (`memcheck.js` `PROBE_MB` = 768, 640, 576, 512, 256, 128, 64). They are still asked only in the
  Worker that is ended on its answer (C113), and only after an out-of-memory box. The first size the browser gives
  ends the probe, so at most one memory is made, of 768 MB at most, and it goes with the Worker.
- **What a player loses:** nothing. The box gains one line, and its buttons and texts are as before.

## Checks

- `npm test`: 708 tests, 702 pass, 0 fail.
- Fail-first:
  - `enginemake.test.js` fails "largestMemoryNow …" with `36a721e`'s `memcheck.js`.
  - The full `page-check.cjs` with main's `loader.js` fails exactly "the out-of-memory box itself shows the "largest
    memory" line, for a screenshot" (202 ok besides).
- CI Web run 48996056315 on `f77aca92`: success, all 6 jobs.

## Remark

- **R12.** On Chrome for Windows (memcheck.js 14-17), the probe now commits up to 768 MB in its Worker for a moment,
  where it committed 512 MB before, in a tab that just ran out of memory. The Worker is ended at once, so this is a
  note, not a change to ask for.
