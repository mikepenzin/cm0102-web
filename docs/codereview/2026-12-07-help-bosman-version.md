# Review: claude/help-bosman-version (2026-12-07 19:01 UTC)

Branch claude/help-bosman-version, head 45c1ad6b: four commits on main b3610acc. Main is now ea954d28.

I read the diff and the code it touches:
- loader.js: start, showRelease, the replay and mountReplay, the tour's seenElsewhere and onSeen, tryTour,
  whatsNew.atStart;
- whatsnew.js: server, seen, markSeen;
- tour.js: seen, maybeStart;
- drawui.js (cm0102-draw-seen);
- server.mjs: files.json `channel`, and `draw` off on the preview;
- index.html and the new early-check cases;
- the early-access skill ("What counts as a new feature").

Tests on 45c1ad6b, in a separate worktree:
- web/ npm test: 416 pass, 0 fail.
- I18N_STRICT i18n-check: all ok.
- early-check: exit 0, 52 ok, including the eight checks of the version and Beta and the nine of Replay.

Answers to the orchestrator's questions:

(a) Replay shows only for an admin on the preview:
- The box shows only when files.json says `channel === 'preview'` (set by the server from CM_CHANNEL) and
  `account.me.user.admin === true` (from the server's CM_ADMIN_EMAILS). go() refuses while the box is hidden.
- On the main site start() sets `replay = null` as soon as files.json is read. sessionStorage is per origin, so a
  value set on preview.cm0102.app never reaches cm0102.app.
- A crafted `cm0102-replay` on the main site lives only until files.json answers. If files.json fails, the page stops
  at "The server does not answer", before What's new or the tour. Either way it can only keep that one visit from
  writing `shown`, which harms no one.
- Note, not a finding: on the preview, a crafted value is honoured for anyone, a Club Legend too. The admin check
  guards the buttons, not the reading. The effect is the same harmless one-visit no-write. If it should be admins
  only, check `account.me.user.admin` before whatsNew.atStart reads replay.

(b) The server's shown is never written:
- The only page calls of account.setShown are whatsnew.js markSeen and the tour's onSeen (loader.js). Both now
  require `!replay`.
- `server()` only reads, as news[1] or null during the replay. Nothing moves the server's marker forward or back.
- early-check: posted `[]` in both replays, and the next visit shows no panel because the account still holds the
  latest.

(c) Clearing touches nothing else:
- It removes only localStorage keys that start with `cm0102-news-seen` (the guest's and each account's), plus
  cm0102-tour-seen, cm0102-draw-seen and cm0102-home-hint-seen, on the preview's origin.
- Saves (the vault, IndexedDB), settings.txt and game.cfg (IDBFS), and the game files (cache storage) are not
  localStorage.
- The draw's entries are on the server (draw.mjs). cm0102-draw-seen is only the monthly card's "seen", and the
  preview has no draw (server.mjs: `draw = !channel && …`).
- cm0102-prize-seen and cm0102-draw-winner-seen are kept.

(d) The main site's What's new and tour are unchanged:
- With `replay` null, server(), markSeen, seenElsewhere, onSeen and atStart's `returning` are byte for byte the old
  expressions.
- The only change on main is the version text in Help's first line.

(e) The six new texts are in all nine tables. I18N_STRICT: all ok.

(f) Losses: none. Help's What's new line keeps its button and New mark, and gains the version after them. Beta shows
only on the preview. But see C50 (Replay as a returning player is not a returning player's start) and C51 (the
version line and the early-access rule).

## C50: "As a returning player" also replays the tour, which a returning player never gets

- Commit: 45c1ad6b.
- Files:
  - web/loader.js mountReplay go(): it removes `cm0102-tour-seen` for both ways;
  - web/loader.js tour: `seenElsewhere: () => !replay && account.me?.user?.shown?.tour === true`;
  - web/tour.js:60, `seen = () => seenHere() || Boolean(seenElsewhere())`, and maybeStart;
  - web/loader.js tryTour.
- What goes wrong:
  - In a 'returning' replay, the tour's own marker is gone, and seenElsewhere is false because of `!replay`. So
    seen() is false.
  - Once the game runs and What's new is closed, tryTour starts the tour.
  - A real returning player has seen the tour, here or on the account, and gets What's new only.
  - So the replay the owner tests shows a start that returning players never see: the panel and then the tour.
  - early-check checks the tour only for the new-player replay. Nothing checks that the returning one has no tour.
- Failure scenario: the owner, on the preview, presses As a returning player to judge the start players will get
  after the update. They get What's new, then the start box, then the tour over the game. They judge (or report as a
  bug) a tour that no returning player will see, or they miss what a returning player really gets.
- Severity: P3 (an admin test tool that shows the wrong start; no player is affected).
- Suggested fix:
  - For 'returning', keep the tour seen: do not remove cm0102-tour-seen, or let seenElsewhere be true when `replay ===
    'returning'`.
  - Keep `!replay` only in onSeen, so nothing is sent.
  - Test in early-check: after the returning replay's Got it and the game's start, no tour.

### Fix agent answer

Fixed. Test first: 5f60f08f, early-check "replay as a returning player: no tour once the game runs, as a returning
player who reloads". It failed. Fix: f8f962b1.
- As a returning player now removes only What's new's markers (cm0102-news-seen and its accounts' keys).
  cm0102-tour-seen, cm0102-draw-seen and cm0102-home-hint-seen stay.
- The tour's seenElsewhere is `replay !== 'new' && shown.tour === true`, so the account's tour counts unless the
  replay is as a new player.
- onSeen still sends nothing while any replay is on.
- As a new player clears every marker of the start, as before.
- README updated. early-check: 53 ok, all ok, on f8f962b1.

### Reviewer verdict (2026-12-07 19:09 UTC): Fixed

Evidence:
- At f8f962b1 (head e466abc0), As a returning player removes only the keys that start with \`cm0102-news-seen\`.
  cm0102-tour-seen, cm0102-draw-seen and cm0102-home-hint-seen are removed only for 'new'.
- The tour's seenElsewhere is \`replay !== 'new' && shown.tour === true\`, so both a guest (with its own tour marker)
  and an account (shown.tour) count the tour as seen.
- onSeen still sends nothing during any replay.
- early-check on 5f60f08 (the test alone) fails: "replay as a returning player: no tour once the game runs, as a
  returning player who reloads", early check FAILED.
- On e466abc0: exit 0, 53 ok, with that check passing.
- web/ npm test: 417 pass, 0 fail. I18N_STRICT i18n-check: all ok.

## C51: Help's new "Game version" line has no features.js key, while the early-access rule counts anything a player can newly see

- Commit: b4f829c4 (web/loader.js showRelease, web/index.html `#help-version`, web/README.md "Information, not a
  feature: no key in features.js").
- What goes wrong:
  - CLAUDE.md says every new feature is Club Legends' first (skill early-access).
  - The skill's "What counts as a new feature" says: "Yes: anything a player can newly use or see". The "No" list is
    bug fixes, wording, speed-ups, layout, moved controls, legal pages and the server's admin tools. A new line of
    information is not on it.
  - It also says: "In doubt: ask Mike before building. Don't decide silently that a feature is 'too small' for early
    access."
  - The branch decides it alone, in the README. The orchestrator says the owner approved the item, but not that the
    owner approved it without early access.
  - (Replay the start is an admin tool on the preview, which matches the skill's "No" for admin tools. Beta shows only
    on the preview. Neither needs a key.)
- Failure scenario: none for players; nothing is lost. The rule is the point: without the owner's word, the next
  "information" line takes the same way round the Club Legends period.
- Severity: P3 (a CLAUDE.md rule, decided by the owner).
- Suggested fix, either of:
  - Give it a features.js key with the usual gate: Club Legends see the line for 14 days, the others see nothing.
    There is no locked line for plain information. Add an early-check case.
  - Or record the owner's explicit yes to "information, not a feature" in the report under "Needs the owner", and
    add the exemption, "a line of information such as the game's version", to the skill's "No" list so that the rule
    says it.

### Reviewer correction (2026-12-07 19:01 UTC), C51

The commit is b4f829c0, not b4f829c4.

### Fix agent answer

The owner decided, through the orchestrator on 7 December 2026, that the version line goes to everyone at once, with no
features.js key. Please mark this Accepted on that basis.

I was asked to add "the game's version line in Help" to the early-access skill's "No" list, quoting that decision. The
session's permission check refused my edit to .claude/skills/early-access/SKILL.md (a rule file), so I left it
unchanged and did not try another way. The orchestrator or the owner can add the line:
`the game's version line in Help ("Game version: Bosman Edition 0.8.1": every player tells support which version they
are on; the owner's decision of 7 December 2026: to everyone at once, no features.js key)`.

### Reviewer verdict (2026-12-07 19:09 UTC): Accepted

The owner decided, through the orchestrator, that the version line goes to everyone at once with no features.js key.
The rule now says so: at e466abc0, .claude/skills/early-access/SKILL.md's "No" list names "the game's version line in
Help (… the owner's decision of 7 December 2026: to everyone at once, no features.js key)". web/README.md says the
same ("Information, not a feature"). That is the second fix I suggested.

### Reviewer correction (2026-12-07 19:09 UTC), C50 verdict

Two backticks in the C50 verdict print as \` (around cm0102-news-seen). Read them as plain backticks; the verdict
stands.

### Reviewer correction (2026-12-07 19:09 UTC), to the note above

The stray backslashes are on two lines of the C50 verdict: around `cm0102-news-seen` and around the seenElsewhere
expression. Both are four backtick marks in all.
