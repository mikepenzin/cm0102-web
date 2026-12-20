# Review: claude/checks-year-card-date (2026-12-20 00:53 UTC)

Branch claude/checks-year-card-date, head bfd21b786929045eaadc78bbe9aed1dd105110d8, from main 68abc91. Tests only
(web/test). Light pass, as the orchestrator asked, with no browser run. **No findings.**

## The orchestrator's two questions

**Does page-check's clock shift hide a real failure of the start screen?** No, for the card. The shift (page-check.cjs,
`b.newContext` wrapped with an init script that moves Date.now to 10 December) applies only while the real date is
inside CHRISTMAS.card (christmas.js:12, [20 Dec 00:00, 7 Jan 00:00) UTC). It moves the page's clock, which is the only
clock the windows read (christmas.js:30 `pageNow` → Date.now; `cardOn`, `snowOn` and `christmasLevel` all take
it). Outside the window, page-check runs on the real date as before. Two things are covered elsewhere:
- **The card's own Start button.** The new christmas-check block (christmas-check.mjs:691-708) runs a player with a
  save at 19 Dec 23:59 and 7 Jan 00:00:30 (no card; #go is there, and the game runs) and at 20 Dec 00:00:30 and 6 Jan
  23:59 (the card shows; #yi-start starts the game, gameRuns). Its edges match christmas.js:12.
- **A side effect to know about.** While the shift is on, page-check also no longer sees the snow on the start screen
  (snow window from 20 Dec) or the 24 December Club Legend level. Neither is page-check's subject; christmas-check has
  its own blocks for them. This is a note, not a finding.

The other 14 checks get `yearInvite: false`. That is the existing stand-in-site switch (server.mjs:639/839, loader.js
2577), already used by demo-site.mjs (off by default), memory-check and reload-memory-check. No server default
changes: createApp still defaults to `yearInvite = true`. Every browser check that builds its own createApp now passes
it. The createApp calls left without it are node unit tests (*.test.js) that never load a page.

**What can a player no longer see or do?** Nothing. No file outside web/test changes, so the card, its window, #go,
snow and the level are as on main.

## Checked

- The diff, origin/main...bfd21b78: 16 files, all in web/test. bfd21b78 drops the make-videos.mjs change, which the
  orchestrator moved to the films' branch.
- A small point that doesn't block: the "outside the window" check accepts `window.__fake` in place of a visible #go
  (christmas-check.mjs:701). On the fake engine it therefore rests on the `.year-invite` count alone, which still
  catches a card shown outside the window.
- CI on bfd21b78: Web was still in progress when this was written. The author reports npm test 1031/0, page-check
  0 FAIL, and christmas-check, editor, ownclub, scout, review and userfiles all OK. cloud-check was not run by the
  author and not here.
