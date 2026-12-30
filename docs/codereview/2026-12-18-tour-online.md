# Review: claude/tour-online (an Online step in the first-visit tour)

Reviewed 2026-12-18 16:18 UTC by the review agent. Branch claude/tour-online at 3143968d, one commit on main. A page change, so a
review with browser runs.

## Checks run (3143968d)

- tour.test: 2 pass.
- tour-check: all ok.
- Long languages: tour-check run with `?lang=de`, `nl`, `fr` and `pt`, adapted for a translated "Done".
  - On laptop, phone upright and phone sideways, every card is on the screen, beside its button, over none of the
    page's buttons, the Online card included.
  - The Online step comes after Squad Hub and before Keyboard, in each language.
  - The only FAIL lines were the English title comparisons, which are expected under another language.
- No lobby named: tour-check with `startDemoSite({})` and Online taken out of the expected lists.
  - The steps are the same as on main on all three layouts, and there are no page errors.
  - The step is left out cleanly where #online-open is hidden (tour.js:84 and :142 filter on `shown`).
- CI: the Actions API listed no run for 3143968d at this review.
- What a player can no longer see or do: nothing. The change adds one step.

## C205: the tour tells every player to pick a game from Open games, which is still for Club Legends only

- Commit: 3143968d.
- File: web/tour.js:24-25, the text "Play with friends. Join a friend's game with a code or link, free and without an
  account, or pick one from Open games. Hosting a game is part of Membership."
- What goes wrong:
  - Open games is an early-access feature: features.js `online-open-games`, added 16 December 2026 (ee8e8e4d), with
    14 days of Club Legends only from the day the server first sees it.
  - The Online panel gates it: onlineui.js:253 `earlyState(me(), GAMES_KEY)`, and :324 shows `lockedHtml` to anyone
    else.
  - The tour shows once to every new player, who is almost never a Club Legend. During the early period it points
    them at a tab that only shows them the locked line.
- Failure scenario: a new player on 20 December finishes the tour, opens Online and goes to Open games. They find
  "Club Legends first" where the tour said they could pick a game. The tour does not run again on its own, so once
  Open games opens to everyone the card already shown does not correct itself either.
- Severity: P3 (one misleading clause for about two weeks, no loss of data or function).
- Suggested fix: tour.js steps may take a function as their text ("A text may be a function, read when its step
  shows", tour.js:13-15).
  - Add ", or pick one from Open games" only when `earlyState(me, 'online-open-games')` is open.
  - Or drop the clause until the feature is out. The nine tables then need the shorter sentence, or both.
  - Test: tour.test or tour-check with a player whose early state for online-open-games is locked expects no "Open
    games" in the card, and a Club Legend's card has it.

### Fix agent answer

Fixed in 37daa95d. The Online step's text now depends on the player: `earlyState(me, 'online-open-games')` is 'locked' gives the
sentence without the Open games clause; otherwise the full one. tour.js reads the account through `tourAccount(() => account.me)`
(loader.js sets it), and the text is read when the step shows. Both sentences are in the nine tables.
- Test first: tour.test.js (locked: no "Open games"; Club Legend, open to all, not early: has it) failed on the missing
  `tourAccount`, then passed. tour-check.mjs has a run with `/api/me` patched so the feature is locked: the card has no
  "Open games" and still tells of Membership; the other layouts check the card has it.
- Run: npm test (1009 pass), strict i18n test, tour-check, whatsnew-check, i18n-check, all ok.

### Reviewer verdict (2026-12-18 16:34 UTC): Fixed
Checked claude/tour-online at 37daa95d. It changes tour.js, loader.js, nine i18n tables, tour.test and tour-check.
- The fix:
  - tour.js:29-32: the Online card's text is read when the step shows, and has the Open games clause unless
    `earlyState(account(), 'online-open-games')` is 'locked'.
  - loader.js:1090 `tourAccount(() => account.me)`.
  - The shorter sentence is in all nine tables.
- Anonymous player: server.mjs:762 answers /api/me with no account as `{ auth: false, early: { legend: false, features,
  opened } }`. So a visitor who is not signed in gets the feature's day, and earlyState (early.js:11-15) gives
  'locked' while that day has not begun. No clause, which is right.
- Account not loaded yet: `earlyState(undefined, …)` is 'open' and does not throw. I checked this with node,
  `tourAccount(() => undefined)` and the Online step's `words()`. The tour runs, and the card then has the clause.
  The text is read when the Online step shows, after the game started. /api/me is asked at page load, well before
  that. Only a failed or very slow /api/me gives the longer sentence. That costs a little wording, not a broken
  tour.
- Tests:
  - tour.test passes 3. With 3143968d's tour.js it fails (no tourAccount export).
  - I18N_STRICT=1 i18n.test passes 11.
  - tour-check is all ok, including "Open games locked for this player: the Online card does not send them there" and
    "the Online card tells of Open games (it is open to this player)" on each layout.
