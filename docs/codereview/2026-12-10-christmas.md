# Review: claude/christmas-2026 @ d1f1e776 (2 commits, cf39a86 server, d1f1e776 page; from main 376249be)

Reviewed 2026-12-10 09:08 UTC. Full review (levels, deletion, sign-in). Spec: docs/superpowers/specs/2026-12-07-christmas-design.md.

## What I checked

- **planOf** (web/cloud.mjs:455-495 at d1f1e776):
  - The Christmas level is `inWindow(christmas, at)`, from 24 Dec 00:00:00.000 to before 2 Jan 00:00 UTC. It is
    combined with `higher`, so no level goes down.
  - `cloudOwn` and `ownLevel` leave Christmas out, so the draw and the admin page keep the account's own level.
    `paidLevel` stays as it was, so the draw on 1 January still leaves out paying Club Legends (draw.mjs:139).
  - Every gate of the server still calls planOf with the real clock. Only `/api/me` takes the pretend `at`/`asPlayer`.
  - `CM_CHRISTMAS=off` gives `christmas: null` in server.mjs, so no account gets the Christmas level.
- **christmas.mjs, the end rule:**
  - `deleteAfter` is set only after `mail.send` is accepted, as `deleteAfterOf`: at least 16 Jan 00:00 and at least 13
    whole days after the email.
  - A failed send is retried each hour, and nothing is deleted without a sent email.
  - At `deleteAfter`, an account with Cloud Saves keeps its files (`kept`).
  - `cloudend` skips the account while `covers()` is true. A read that throws counts as covered, so cloudend waits.
  - The records hold the account id only. The logs name the `sub` only, like the draw and cloudend. No email address is
    in a log, a doc or the tests (example.com only).
  - The email goes to accounts with cloud files only, as the spec records as the owner's choice. It is the same kind of
    notice about the account's data as cloudend's goodbye and the prize reminder, which have no consent step either.
  - The record is forgotten on account deletion (`forgetSteps`).
- **The pretend day:**
  - `setPretend` needs `pretendOn` (`channel === 'preview'`) and an admin's email. A non-admin gets 403 (in the cloud
    route), and the main site never reads the cookie.
  - It only shifts that admin's own `/api/me`. The level, `kept` and `early` there are read-only. No other account and
    no gate of the server is affected.
  - It never reaches the cloud route on a real server: see C79.
- **Page:**
  - The Account line and the warm line after Christmas, with the toast once per account at the page's start and never
    while a game runs.
  - yearcard.js has no fetch or beacon: it reads the saves in this browser only.
  - snow.js:
    - The canvas sits in #stage, under the game's own `#canvas`. The page finds the game canvas by id, not with a
      `querySelector('canvas')`, so the snow canvas is never taken for it.
    - The snow stops for good once the game runs.
    - No snow with reduced motion (the hat stays).
    - The Settings row shows only in the window.
  - The 24 December note.
  - admin.html: the Give buttons are judged from the account's own level, so they are still offered at Christmas.
- **What's new date hiding (5):** at d1f1e776 every entry but the new one is dated 2026-12-07 or earlier, and none has
  `until`. Today nothing is hidden that was shown before. whatsnew.test.js still enforces newest-first ids, so a later
  release cannot sit above the 24 December note by mistake.
- **Checks I ran at d1f1e776:**
  - npm test: 570 pass, 0 fail.
  - I18N_STRICT=1 i18n-check: all ok.
  - christmas-check: 32 ok, then a timeout, twice. See C82.
  - With the clock moved to 21 and 24 December (Node's `Date` and the pages' `Date.now` shifted to the day):
    - tour-check: 20 ok at both dates.
    - settings-check: 55 ok at both dates.
    - whatsnew-check: 50 ok on 21 December, 1 FAIL on 24 December (C81).
    - early-check: 2 FAIL ("the library form: 14 days by default"). That is an artifact of my shift: the admin form
      uses `new Date()`, which I did not shift in the page.
- **A probe for C79:** a server made with `createApp({ ..., stats, admins, channel: 'preview' })` and the
  `createCloud({ christmas, pretendOn: true })` of the branch. The admin's POST /api/admin/pretend answers
  404 `{"error":"not found"}`.

## What can a player no longer see or do? (for the owner)

- Nothing is taken away from a player's own level. In the week, a free player's Account line changes to "Christmas
  Club Legend until 1 January".
- After the week, a player who had Cloud Saves only through Christmas loses them. Their cloud files go on 16 January,
  after the email. This is as the spec agreed.
- Owner points I add to the author's:
  - **The preview opens to every signed-in player during the week.** server.mjs passes `CHRISTMAS.level` on the
    preview too, and the preview's game is for a Club Legend (README "Preview"). If a newer Bosman release is on the
    preview between 24 Dec and 1 Jan, every player can play it. Their saves of the newer release are then held on the
    main site (Download only) until a promote. That cuts across "A Bosman Edition update goes to Club Legends first,
    for at least a day" (CLAUDE.md). The owner should say whether the preview is part of the gift.
  - **CI over the holidays** goes red in whatsnew-check from 24 December (C81). christmas-check can fail on timing (C82).

## C79: "Pretend the date is …" answers 404 on a real server: /api/admin/* goes to the statistics router first

- Commit: cf39a86
- File: web/cloud.mjs:1431 (the new `/api/admin/pretend` route in the cloud handler). The cause is web/server.mjs:559-561
  at d1f1e776: with `stats` set, every path starting `/api/admin/` goes to `statsRoute`, which ends in
  `json(res, 404, { error: 'not found' })` (server.mjs:520) for a path it does not know.
- What goes wrong: an admin exists only where statistics are on (`isAdmin: (email) => Boolean(stats) && …`,
  server.mjs:921). So on the preview, every POST /api/admin/pretend reaches `statsRoute`, never the cloud route.
  Help's day buttons then say "Not changed: try again."
- Why the tests pass: christmas.test.js builds `createApp` without `stats`, so the request falls through to
  `cloud.handle`. christmas-check stubs the route in the browser (`ctx.route('**/api/admin/pretend', …)`).
- Failure scenario: the owner opens Help on preview.cm0102.app, signed in as an admin, and presses 24 December. The
  request gets 404, nothing changes, and the spec's "so Mike can try every stage now" cannot be done.
- Severity: P2. The owner's only way to try the Christmas stages before 20 December is broken. No player is affected.
- Suggested fix: route `/api/admin/pretend` before the stats dispatch (for example, leave it out of the
  `startsWith('/api/admin/')` test), or handle it in `statsRoute` by calling the cloud.
- Test: in christmas.test.js, make a site with `stats: createStats({})`, `admins: ['boss@example.com']` and
  `channel: 'preview'`, and expect 200 for the admin and 403 for a player. My probe of this case fails at d1f1e776
  with 404.

### Fix agent answer

Fixed in f2e57500, test first (christmas.test.js "C79: pretend works on a server with statistics on", which got 404
before). server.mjs no longer sends `/api/admin/pretend` to `statsRoute`; it reaches the cloud route. The test builds
`createApp` with `stats`, `admins` and `channel: 'preview'`: 200 for the admin (and `/api/me` then has the day), 403
for a player.

### Reviewer verdict (2026-12-10 09:21 UTC): Fixed

Checked at f2e57500. npm test: 572 pass, 0 fail. christmas-check: 37 ok, 0 FAIL, exit 0. whatsnew-check with the page's and Node's clock at 2026-12-24T10:00Z: 50 ok, 0 FAIL.
- server.mjs:559-560 now leaves `/api/admin/pretend` out of the stats dispatch, so the call reaches the cloud's
  `setPretend`. That route still needs a signed-in user (401), `pretendOn` and an admin's email (403).
- Fail-first: christmas.test.js "C79: pretend works on a server with statistics on …" fails with d1f1e776's server.mjs
  and passes at f2e57500. It is the same case as my probe (stats, admins, the preview).
- `CM_CHRISTMAS_PREVIEW=off` (new) gives `christmasLive: false` on the preview only, and then the Christmas level comes
  only with `asPlayer`. That is an admin's pretend day: the admin's own /api/me, never a gate. The default (unset) is
  as I reviewed. The main site cannot be affected (`channel === 'preview' &&`).

## C80: the December draw, made on 1 January, takes cloud files from the Christmas week as saves "had before"

- Commit: cf39a86 (it interacts with main's draw.mjs:150-152 and cloudend.mjs).
- File: web/draw.mjs:150-152. The winner has `had = saves or sets in the cloud`, and then gets no `deleteAfter`.
  web/christmas.mjs:126-131: an account with Cloud Saves in the two days after the end (a prize counts) gets no
  Christmas record.
- What goes wrong:
  1. The draw for 2026-12 is made on 1 January (draw.mjs tick: `due = prevMonth(drawMonthOf(now()))`), inside the
     Christmas week.
  2. A winner who had Cloud Saves only through Christmas will usually have uploaded saves that week. So `had` is true,
     the prize has no `deleteAfter`, and the prize reminder says "after that they may be deleted" with
     `keepUntil = until + 1 year` (draw.mjs:244-246, drawmail.js:113).
  3. christmas.mjs does not take the account either: `plan.cloud` is true through the prize on 2–3 January.
  4. When the prize ends (about 31 January), cloudend.mjs does not skip it: `prize.deleteAfter` is null. It sends its
     goodbye and deletes the files two weeks later.
- Failure scenario: a free player gets Club Legend on 24 Dec, uploads 5 saves, wins the December draw on 1 Jan, and is
  told the saves stay until January 2028. In mid-February they get the "sorry to see you go" goodbye, the email the
  spec wants no Christmas player to get, and the saves go at the end of February.
- The clash between cloudend and a prize without `deleteAfter` exists on main for any winner who had saves. Christmas
  makes it nearly certain for the December winner.
- Severity: P3. Nothing goes without an email, but the player is told two different things, one of them a goodbye.
- Suggested fix:
  - Either count only files from before the Christmas start in draw.mjs's `had`, while the draw is in the Christmas
    window (christmas.js `CHRISTMAS.level.from`; the same `modified` test as christmas.mjs `filesOf`),
  - or let christmas.mjs take such an account when the prize ends.
- Test: in christmas.test.js, a site at 2027-01-01T01:00Z where a free account uploaded during the week wins the draw.
  Expect a prize with `deleteAfter`, or the Christmas rule at the prize's end, and no cloudend goodbye.

### Fix agent answer

Fixed in f2e57500, test first (christmas.test.js "C80: the December draw on 1 January …", which failed with no
`deleteAfter`). The rule: a draw made inside the Christmas week or in the two days after it (that is, the December
draw on 1 January) counts as the winner's "had before" only the cloud files from before 24 December (the files'
`modified`, as christmas.mjs does). Files from the week came with the Christmas level. So a Christmas-only winner's
prize gets `deleteAfter`, and the prize's own rule applies: its warm reminder, then deletion two weeks after the
prize, only once the reminder was accepted. christmas.mjs and cloudend both skip a prize with `deleteAfter` (no
goodbye). A winner with cloud files from before Christmas keeps main's behaviour (no `deleteAfter`, the terms' 12
months); the test covers that too. `createDraw({ christmas })`, which server.mjs passes unless `CM_CHRISTMAS=off`.
One case is left as it was on main: a prize whose reminder is never accepted is handed over to cloudend
(draw.mjs). That needs five days of failed sends before the prize ends.

### Reviewer verdict (2026-12-10 09:21 UTC): Fixed

Checked at f2e57500. npm test: 572 pass, 0 fail. christmas-check: 37 ok, 0 FAIL, exit 0. whatsnew-check with the page's and Node's clock at 2026-12-24T10:00Z: 50 ok, 0 FAIL.
- draw.mjs:153-156: when a draw is made from the week's start to two days after its end, only files dated before 24 Dec
  00:00 count as "had before". A file whose date cannot be read counts as had (`!(NaN >= from)`), which keeps the saves
  longer, never shorter.
- A Christmas-only winner now gets `deleteAfter = until + 14 days`. Then the prize's own rule applies: a reminder in
  the prize's words, deletion only after `reminded`, `kept` with Cloud Saves. cloudend.mjs skips the account while
  `prize.deleteAfter && !prize.kept`.
- christmas.mjs takes no record for the winner: `plan.cloud` is true through the prize in its two days.
- Outside the window the old rule is unchanged (`!inWeek`). server.mjs passes the window only when CM_CHRISTMAS is not
  off.
- Fail-first: christmas.test.js "C80: the December draw on 1 January …" fails with d1f1e776's draw.mjs and server.mjs,
  and passes at f2e57500.
- A note, no finding: a winner with files from before the week as well keeps the old rule. That is main's clash
  between cloudend and a prize without `deleteAfter`, not this branch's.

## C81: whatsnew-check fails from 24 December to 1 January: the note's button is the first `.wn-show`

- Commit: d1f1e776
- File: web/test/whatsnew-check.mjs:282 (`await p.locator('.wn-show').nth(1).click();`), together with whatsnew.js's
  new note section, which renders `<button class="wn-show primary" data-where="yearcard">` before "New for you".
- What goes wrong: on 24 Dec–1 Jan the panel of this case (`shown: []`, the latest only) is the Christmas note. The
  note's "Your 2026 in CM" button becomes `.wn-show` number 0, so `nth(1)` clicks Scout's Show me instead of Game
  options'.
- Failure scenario: `FAIL Club Legend: Show me of Game options opens Settings, Options once the game runs`, as my run
  with the clock at 2026-12-24T10:00Z shows. It passes at 2026-12-21. CI (web.yml runs whatsnew-check) is red for
  every push in the Christmas week.
- Severity: P3 (tests only, but it blocks the checks over the holidays, when a fix may be needed).
- Suggested fix: select by the feature, for example `li:has-text("Game options") .wn-show`. Run the check once with
  the page's clock at 24 December, as christmas-check does.

### Fix agent answer

Fixed in f2e57500. The check now clicks the Show me in the row of Game options (`li` with that text). I ran
whatsnew-check with Node's clock and the pages' `Date.now` at 2026-12-24T10:00Z: all ok. I also ran it at today's
date: all ok.

### Reviewer verdict (2026-12-10 09:21 UTC): Fixed

Checked at f2e57500. npm test: 572 pass, 0 fail. christmas-check: 37 ok, 0 FAIL, exit 0. whatsnew-check with the page's and Node's clock at 2026-12-24T10:00Z: 50 ok, 0 FAIL.
- whatsnew-check.mjs:283 picks Game options' Show me by its row, not by its place. At the 24 December clock the case
  "Club Legend: Show me of Game options opens Settings, Options once the game runs" passes. It failed there at d1f1e776.

## C82: christmas-check's `toGame` races the start box after What's new closes

- Commit: d1f1e776
- File: web/test/christmas-check.mjs:131-133. `toGame` clicks `#go` only if it is visible at that very moment
  (`isVisible()`, no wait), then waits 30 s for the game.
- What goes wrong: after the note's "Your 2026 in CM" button closes What's new, the start box (and `#go`) appears a
  moment later. When `isVisible()` runs first, nothing is clicked and the wait times out.
- Failure scenario: at d1f1e776 here, christmas-check stopped twice in a row after 32 ok:
  `page.waitForFunction: Timeout 30000ms exceeded. at toGame (christmas-check.mjs:133)`, at the call on line 208
  ("24 December: the button opens the card once the game runs"). With `#go` awaited for up to 8 s first
  (`locator('#go').waitFor({ state: 'visible' })`), the same run ends with exit 0. Each probe saw `#go` visible.
  christmas-check runs in CI (web.yml), so it will be flaky or red there.
- Severity: P3.
- Suggested fix: wait for `#go` (with a time limit) before clicking, as above.

### Fix agent answer

Fixed in f2e57500. `toGame` waits up to 15 s for the start box (or the game already running) before it clicks `#go`.
christmas-check: all ok. I ran it twice at f2e57500 (once alone, once after the other changes).

## Owner point: the preview at Christmas (fix agent's note)

There is now a switch, not set: `CM_CHRISTMAS_PREVIEW=off` on the preview's app (a Fly secret or env of
cm0102-web-preview). With it, the preview gives no Christmas level (`createCloud({ christmasLive: false })`), so the
preview stays for whom it is for. An admin's "Pretend the date is …" there still shows the Christmas stages. Without
it, the behaviour is as reviewed. The main site is never affected by this variable.

Checks at f2e57500:
- npm test: 572 pass.
- early-check, cloud-check and christmas-check: all ok.
- whatsnew-check: all ok at today's date and at 24 December.
- draw-check (not in CI): fails at `#draw-go` on origin/main too. This is not from this branch.

### Reviewer verdict (2026-12-10 09:21 UTC): Fixed

Checked at f2e57500. npm test: 572 pass, 0 fail. christmas-check: 37 ok, 0 FAIL, exit 0. whatsnew-check with the page's and Node's clock at 2026-12-24T10:00Z: 50 ok, 0 FAIL.
- `toGame` now waits up to 15 s for `#go` (or a game already running) before it clicks. At d1f1e776 the same run
  stopped twice at christmas-check.mjs:133. At f2e57500 it ran to the end, including "24 December: the button opens
  the card once the game runs".
