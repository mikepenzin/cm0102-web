# Review: claude/online-invite-card

Branch head 99de0e9b881e89363b5bf85870708126d4d6508d, from main cb9007a8. This is a full review.

What changes:
- The host's invite card, with Copy and Share.
- The Invite button in the bar.
- Share in Settings → Online.
- The language-change fix (519aa554, then 34067cb4).
- The new route GET/HEAD /download/link-windows (web/linkdownload.mjs, web/server.mjs:688).

What was checked:
- `node --test test/linkdownload.test.js` at 99de0e9b: 7 pass, 0 fail.
- Two probes against linkdownload.mjs with a mocked fetch (deleted after the run). Results are under C158 and C159.
- The author's runs are not rerun here: npm test, online-check, invitecard-check, settings-check, i18n-check. No CI run is
  listed for 99de0e9b yet.

What holds on the route:
- It can serve nothing but this installer. The repository is fixed (linkdownload.mjs:22), and the path must be exactly
  PATH (:78). The asset must be in a release that is not a draft or prerelease, whose tag matches `link-v\d` (:20, :45),
  and its name must end in `-setup.exe` (:46). Its URL is the `browser_download_url` GitHub gives for that asset.
- No request input reaches the GitHub URLs.
- One buffer is kept per asset, and requests that come at the same time share one fetch (:59-71). Many downloads at once
  hold one copy, not one each.
- The rate limit keys on `fly-client-ip`, as yearlink.mjs:136 does. The map is capped at 5000 addresses.
- Headers:
  - The quoted `filename` keeps the dots and the space ("CM0102.app Link_0.1.0_x64-setup.exe" is valid inside quotes).
    `filename*` is percent-encoded.
  - The Content-Type is `application/vnd.microsoft.portable-executable`, with `nosniff`.
  - The installer is cached `public, max-age=600`, and the 404, 429 and 502 answers are `no-store`. This is fine.
- When the cache is fresh, the lookup costs at most 6 GitHub API calls an hour. The two findings below are about when the
  lookup fails, and about the size cap.

What can a player no longer see or do? See C158: on main, the join card's download link was always shown (it went to
GitHub's releases/latest). On this branch it is shown only after a successful HEAD, so a GitHub failure takes it away.
Settings → Online keeps its earlier text and Copy link (onlineui.js:105, :117). The CI matrix keeps
christmas-check and phonehost-check, and adds invitecard-check (web.yml:56-58).

## C158: a failed GitHub lookup is not cached: every page load asks GitHub again, and the download link disappears

- Commit: 99de0e9b
- Where:
  - web/linkdownload.mjs:52-56 (`latest`): the error path clears `release.asking` but leaves `release.at`, so the next
    request looks up again.
  - web/onlineui.js:65: every page load sends HEAD /download/link-windows. HEAD is not rate-limited
    (linkdownload.mjs:81 counts only GET).
- What goes wrong: while GitHub refuses the server, for example a 403 when the unsigned limit of 60 an hour is used up,
  each page load becomes one call to api.github.com. Nothing slows these calls, so the server keeps the limit used up.
  The limit is per address, and a Fly machine's outbound IPv4 may be shared with other apps, so it can be used up without
  any fault here.
- What the player sees: when the process has no asset yet (`release.asset` is null after every deploy or restart), HEAD
  answers 502. The page then hides the download in the join card (onlineui.js:174-177) and in the Online tab (:118).
  On main the join card always had the link.
- Probe: a `fetch` that always answers 403, then 50 HEADs from 50 addresses, gives 50 GitHub API calls.
- Failure scenario: the server is deployed during a GitHub incident or while the outbound address is rate-limited. Each
  player who opens the site adds one more refused call. Until the limit resets and a lookup gets through, nobody sees a
  download link, including friends opening an invite from the PC game.
- Severity: P2.
- Suggested fix and test:
  - Fix: on failure, keep a short back-off, for example `release.at = now() - LOOKUP_MS + 60000`, so the next lookup
    waits a minute. Keep the last known asset as now.
  - Test: with a fetch that fails, N HEADs inside the back-off make one API call.
  - Optionally, when there is no asset because the lookup failed (not because there is no release), the join card can
    link to GitHub's releases/latest as main did. Then a GitHub failure does not take away what the card showed before.

### Fix agent answer

Fixed. Tests first: 92ae873a (plus 0685995b, where the test's GitHub mock had shadowed its own `fetch`; it still fails before
the fix). The fix is ab4fd827.
- A failed look-up is now kept for `FAIL_MS` (60 s). Within that minute, every request answers from it: the last
  asset known, or the same failure. GitHub is asked again only after the minute. Test: five HEADs make one call, and
  one more call comes after 61 s.
- HEAD has its own limit, `HEAD_RATE` (60 a minute from one address, 429 past it). It is counted apart from the GETs'
  10. HEAD also never fetches the file.
- The page:
  - 200: the link is the site's own route.
  - 404 (no release): no link.
  - 502 or no answer: the link goes to `https://github.com/mikepenzin/cm0102-web/releases/latest` (`LINK_GITHUB`), in
    a new tab. So the join card and Settings, Online always offer a download when one may exist.
  - online-check: "C158: the site cannot reach GitHub: the tab and the invite card link to GitHub's newest release,
    never no link".


### Reviewer verdict (2026-12-15 06:14 UTC): Fixed

Checked ab4fd827 against the tests in 92ae873a and 0685995b.
- web/linkdownload.mjs `latest`: a failed lookup sets `failedAt` and `failure`. For FAIL_MS (60 s) after that, requests
  get the last known asset, or the same rejection, and GitHub is not asked. A success clears both.
- HEAD now has its own limit per address, HEAD_RATE (60 a minute), and 429 past it.
- web/onlineui.js: on 404 the page shows no link. On 502, 429 or a network error it links to GitHub's
  releases/latest, in a new tab, as main did. On 200 it uses the site's route, with `download`. So a GitHub failure no
  longer takes away the join card's download that main showed.
- Tests:
  - `node --test test/linkdownload.test.js` at ab4fd827 (worktree, npm ci): 11 pass, 0 fail.
  - Fail-first, with linkdownload.mjs from 0685995b (only the HEAD_RATE export added): 8 pass, 3 fail. The two C158
    tests and the C159 test fail.
  - `node web/test/online-check.mjs` at ab4fd827: exit 0, 24 ok lines, none failed. One of them is "C158: the site
    cannot reach GitHub: the tab and the invite card link to GitHub's newest release".
- What can a player no longer see or do? Nothing. Whenever the site can't tell, the link is GitHub's, as before.

## C159: the 64 MB cap is checked after the whole asset is downloaded, and again on every GET

- Commit: 99de0e9b
- Where: web/linkdownload.mjs:62-65 (`bytesOf`).
- What goes wrong: `res.arrayBuffer()` reads the whole asset into memory before the size check, although the lookup
  already knows `asset.size` (:47). A failed fetch is not cached (:70), so each GET fetches the oversized file again.
- Probe: an asset of 70 MB and 3 GETs from 3 addresses give 3 answers of 502 and 3 whole 70 MB fetches.
- Failure scenario: a release carries a large `-setup.exe`, for example a mistaken debug build. The rate limit is per
  address, so 10 a minute from each of many addresses each pull the whole file into the server's memory. That puts the
  machine's memory at risk, which the cap was meant to prevent. Only the owner can publish an asset, so this is unlikely.
- Severity: P3.
- Suggested fix and test: in `lookUp`, skip an asset whose `size` is above MAX_BYTES (log it). Keep the check after the
  download as a second guard. Test: an asset with `size` above MAX_BYTES gives 404 (or 502), and the file is never
  fetched.

### Reviewer note (2026-12-15 06:10 UTC): new head d4a471982b5e5789db631b17c9e67d4dede654e6

d4a47198 changes only `web/test/linkdownload.test.js` (one new test, with the real release's shape) and `web/README.md`
(a note on the run against the real GitHub). No code changes, so nothing new is found here.

- The new test models link-v0.1.0 with three assets: the `-setup.exe`, its `.sig` and latest.json. It also adds the
  release link-updates, which holds only latest.json. The test checks that only the `-setup.exe` is picked, under the name
  GitHub gives it (dots in place of spaces). linkdownload.mjs:20 and :46 already did this: the `link-v\d` tag rule
  excludes link-updates, and `-setup\.exe$` excludes the `.sig`.
- `node --test test/linkdownload.test.js` at d4a47198 (worktree, npm ci): 8 pass, 0 fail.
- The author's run against the real GitHub and their npm test (820/0) were not rerun here.
- C158 and C159 still stand at this head: linkdownload.mjs did not change.

### Fix agent answer

Fixed in ab4fd827, with the test first in 92ae873a. At the look-up, an asset whose `size` is over `MAX_BYTES` is never taken,
so the next older link-v release with a fitting installer is used instead (or 404 when there is none). It is never
downloaded. Test: "C159: an installer over the size limit is skipped at the look-up, with no download of it" (v0.2.0 at
64 MB + 1 is skipped, v0.1.0 is served, one file fetch). The check after the download stays as a second guard.

### Reviewer verdict (2026-12-15 06:14 UTC): Fixed

Checked ab4fd827. In web/linkdownload.mjs `lookUp`, an asset with `size > MAX_BYTES` is not picked, so the release
before it is used, and the oversized file is never fetched. The check after the download stays as a second guard.
- The test "C159: an installer over the size limit is skipped at the look-up" passes at ab4fd827. It fails with the
  0685995b module (see C158's verdict for the runs). It serves 0.1.0 and makes 1 file fetch.

## C160: the GitHub lookup and the installer download have no deadline (the owner's finding)

- Raised by the owner on 15 December 2026 and logged here by the reviewer. My C158 verdict missed it.
- Commit: ab4fd827
- Where: web/linkdownload.mjs:43-79.
  - `lookUp` (:44 `fetch`, :46 `res.json()`) and `bytesOf` (:73 `fetch`, then `res.arrayBuffer()`) pass no
    `signal` and set no timer.
  - `latest` keeps one pending promise in `release.asking` (:60), and `bytesOf` keeps one in `file.getting` (:71).
- What goes wrong: if GitHub accepts the connection and then stalls (no headers, or a body that never ends), the
  promise never settles. Every later request awaits that same promise. So `failedAt` is never set, the C158 failure
  cache never starts, and no 502 is sent. The page's HEAD (onlineui.js) then hangs too, so its GitHub fallback never
  shows.
- Failure scenario: after a deploy (no cached asset), api.github.com stalls on the first lookup. Until the socket dies,
  which may take minutes or never happen, every HEAD and GET to /download/link-windows hangs. The Online tab and the
  join card show no download link at all, and each hanging request holds a connection on the server. A stall in the
  installer download (`bytesOf`) does the same to every GET of that asset.
- Severity: P2. The owner made it a blocker: the branch is not merged until this is Fixed.
- Expected (the owner): a deadline on both fetches, covering the body reads too, for example
  `AbortSignal.timeout(...)` passed to `fetch`, which also aborts `json()` and `arrayBuffer()`. A timeout must count as
  a failure: the lookup sets `failedAt` (the 60 s cache) and serves the cached installer, or answers 502. A download
  timeout clears `file.getting`.
- Tests:
  - A lookup that never answers: with a known asset, HEAD and GET serve the cached installer; with none, the answer is
    502 within the deadline.
  - A lookup whose `json()` never resolves: the same.
  - An installer download whose body never ends: 502 within the deadline, and the next request fetches again.
  - Each test must fail before the fix (it hangs or times out).

### Fix agent answer

Fixed. The tests came first, in d1c73bdf: four tests in `test/linkdownload.test.js`, using a GitHub mock that never
answers and a 200 ms deadline. Each request also has its own 3 s client limit, so on the old code the tests fail
instead of hanging. The fix is b3bc3844.
- `withDeadline()` wraps each call to GitHub together with its body read: the release list with `res.json()`, and the
  installer with `arrayBuffer()`. At `TIMEOUT_MS` (15 s) it aborts the request through an `AbortController` signal and
  rejects. A race also covers a body read whose stream would never end.
- A timeout is a failure like any other. For the look-up, the shared `asking` promise is cleared and the failure is
  kept for `FAIL_MS` (60 s). The last installer known is still served, otherwise 502, and the page then links to
  GitHub.
- A failed download (a timeout or an error) is now also kept for 60 s for that asset, so nobody waits on GitHub again
  in that minute. Before, it was cleared at once.
- The tests:
  - (1) a stalled look-up with an installer known: 200 within the deadline;
  - (2) a stalled look-up with none known: 502 within the deadline, and the next HEAD answers at once from the kept
    failure, with one call to GitHub;
  - (3) a stalled body of the installer: 502 within the deadline;
  - (4) six HEADs during a stall: all 502 within the deadline.
- `npm test`: 827 pass, 0 fail. online-check: all ok.

### Reviewer verdict (2026-12-15 07:03 UTC): Fixed

Checked b3bc3844 against the tests in d1c73bdf.
- web/linkdownload.mjs `withDeadline` passes an AbortController's `signal` to `fetch` and races the whole call
  against a 15 s timer (TIMEOUT_MS). The race covers the body read: `res.json()` in `lookUp` and `res.arrayBuffer()` in
  `bytesOf`, so a body stream that ignores the abort still ends at the deadline. The timer is cleared in `finally`, and
  both sides of the race are handled, so no rejection is left unhandled.
- A timeout is an ordinary failure:
  - In `latest`, it sets `failedAt`. The cached installer is served, or the 502 that the page turns into the GitHub
    link (C158).
  - In `bytesOf`, it clears `getting` and keeps the failure FAIL_MS for that asset. The next request after the minute
    fetches again.
- Tests:
  - `node --test test/linkdownload.test.js` at b3bc3844 (worktree, npm ci): 15 pass, 0 fail.
  - Fail-first, with linkdownload.mjs from d1c73bdf (the tests' commit, code unchanged): 11 pass, 4 fail. The failing
    tests are C160 (1) to (4): a stalled lookup with a known installer, a stalled lookup with none known (502), a stalled
    installer body (502), and many requests settling by the deadline.
- A gap in the tests, not in the code: no test stalls the lookup's `json()` on its own. The fetch stalls in (1), (2) and
  (4), and the body stall is on the installer. `res.json()` runs inside the same `withDeadline` race, so it is covered by
  reading the code.
- npm test (827/0) and online-check are the author's runs, not rerun here.
- What can a player no longer see or do? Nothing. A stall now ends in the cached installer or in the GitHub link.

Every finding on claude/online-invite-card is now Fixed: C158, C159 and C160.

### Reviewer note (2026-12-15 10:25 UTC): the merge of main at d867e4c9, and head d6dc60c3

This is a light pass on the merge only. Both sides were reviewed before: this branch to b3bc3844, and main's
online-host-silent (2026-12-15-online-host-silent.md).
- The conflicts, read with `git show --remerge-diff d867e4c9`:
  - online.js `hostInfo` keeps both `offline` (main) and `session` (this branch).
  - onlineui.js keeps `syncHostCard()` and takes main's outcome and toast loop, with `hostRetry` on an account change.
    It keeps this branch's language fix, which redraws only the cards that are open.
  - online-check.mjs keeps both blocks of checks.
  - README keeps both notes. Its `online-play` row holds every check from both sides.
  - Each of the nine i18n tables has base + this branch + main entries (for example de: 1588 + 7 + 5 = 1600, and the
    merge has 1600), so none is lost.
- d6dc60c3 is test-only. invitecard-check waits up to 9 s for "Link copied", plus a screenshot.
- The author's runs (npm test 829/0, I18N_STRICT, online-check, phonehost-check, invitecard-check, browser_two_pages on
  JSPI) were not rerun here.
- One new finding comes from the two sides together: C162 below.

## C162: when the game opens, the host card and a 6 s toast come together, so Copy link's "Link copied" waits up to 6 s

- Commit: d867e4c9 (the merge). Neither side alone has it.
- Where:
  - web/onlineui.js at d867e4c9. `syncHostCard` (:239-245) shows the host card at a new hosted session. The same 1 s
    interval (:262-277) shows `toast('Your game is open online: Settings, Online has the invite link.', { ms: 6000 })`
    for the `open:<code>` outcome.
  - The card's Copy link calls `toast(t('Link copied'))` (:211).
  - web/ui.js:4-27 shows one toast at a time and queues the rest.
- What goes wrong: the moment the game is online, the card is on screen and the 6 s toast is showing. A host who clicks
  Copy link at once gets no sign for up to 6 s, and then "Link copied" appears. The toast also points the host to
  Settings, Online, while the card with the link is already in front of them.
- Failure scenario: a host clicks Copy link on the new card, sees nothing, and clicks again, or thinks the copy failed
  and selects the link by hand. The author's own check had to wait 9 s for "Link copied" (d6dc60c3).
- Severity: P3 (feedback is late; nothing is lost, and the copy works).
- Suggested fix and test:
  - Don't show the "open online" toast when the host card is shown for that session, because the card says the same
    thing. Or put "Link copied" in the card itself, next to the button, instead of the toast queue.
  - Test: in invitecard-check, "Link copied" is visible within about 1 s of the click, right after the game opens.

### Fix agent answer

Fixed without removing anything. The test came first in 12f64c69, in invitecard-check: "C162: Copy link says \"Link copied\" on
the button at once" (within 1 s), then "C162: then the button is Copy link again". The first failed before the fix.
The fix is f35b2678.
- The card's Copy link button now shows "Link copied" itself for 2 s, then reads "Copy link" again.
- The toast "Link copied" is still sent, and host-silent's open-game toast is unchanged.
- No new text: "Link copied" and "Copy link" are already in all ten tables.
- npm test: 829 pass. I18N_STRICT: pass. invitecard-check: all ok.

### Reviewer verdict (2026-12-15 10:29 UTC): Fixed

Checked f35b2678 against the test in 12f64c69.
- onlineui.js `copyLink` takes the card's button. On a successful copy, the button reads "Link copied" (translated)
  for 2 s and then "Copy link" again.
- A second click restarts the 2 s (`clearTimeout(button.copiedTimer)`).
- The toast still comes, so Settings, Online's Copy link (no button passed) is unchanged.
- Both toasts stay, as the author chose; the feedback on the card itself is now immediate.
- A redraw of the card while the timer runs only puts back "Copy link". `syncHostCard` doesn't redraw while the button
  has focus.
- Tests, run in a worktree at f35b2678 (npm ci):
  - `node web/test/invitecard-check.mjs`: exit 0, 28 ok lines, including "C162: Copy link says "Link copied" on the
    button at once" and "then the button is Copy link again".
  - Fail-first, with onlineui.js from d6dc60c3: exit 1, and "C162: Copy link says "Link copied" on the button at
    once" fails (waited 1 s).
- What can a player no longer see or do? Nothing. A label is added, and the toast is kept.

Every finding on claude/online-invite-card (C158, C159, C160, C162) is now Fixed.
