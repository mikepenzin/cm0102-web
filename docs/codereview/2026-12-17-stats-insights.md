# Review: claude/stats-insights (statistics, privacy)

Branch head 16803f264f54d35c506cb88eff56b1a49362ba8d (9cd631e2, the merge 82f4e33e, 16803f26 screenshots). Full review, 2026-12-17 18:38 UTC.

Checked and found right:
- Consent: stats.js counts a click only while statsCounted(mode). Turning the statistics off (answerChanged) drops the
  uses and the game flag. A failed beat gives the uses back only while they are still on (back()). The source is read
  once and is not stored in the browser.
- Merge: mergeStats/mergeInsight keep the furthest step and the union of the days back, filtered by the merged first.
  For each feature they keep its later day, and the source comes from the earlier first visit. Day uses are three-way
  counts (theirs + mine - base), like the other day counts. Account deletion (forget) removes the record with its new
  fields; the day uses have no id.
- Size: per person, act holds at most 28 days, feat at most 24 keys, plus dev, src and step: under about 1 KB more for
  each person. Each day keeps up to 24 counts.
- Admin page: every new value is shown through esc() or comes from fixed names. The people sent to the page lose act and
  feat (server.mjs).
- Accounts with linked browsers: insights.mjs persons() counts each account once, with its linked browsers.
  Accounts with no play record (noStats) are left out.
- What can a player no longer see or do? Nothing. The removed lines in admin.html, README and stats.js are only edits:
  the tab list gets Insights, and the beat gets new fields.
- Tests at 16803f26: insights.test, statsuse.test and the stats tests 30 pass, 0 fail. CI (Web) on 16803f26 was not
  listed yet.

## C188: the source keeps IP addresses and identifiers that a link carries

- Commit: 9cd631e2
- File: web/usage.js:57-64 (cleanSource), and sourceOf at web/usage.js:45-54. Kept per person by web/stats.mjs, in
  person() src.
- What goes wrong: the ref pattern accepts any dotted run of letters and digits, so an IPv4 referrer is kept as the
  "website".
  - Run against cleanSource and sourceOf at 16803f26: "http://192.168.1.20:8080/admin" gives { ref: "192.168.1.20" }.
  - cleanSource({ ref: "10.0.0.1" }) keeps it.
  - Hosts that name a person or a machine are kept too: "https://john-smith-laptop.local/" gives
    "john-smith-laptop.local", and "http://localhost:5173/" gives "localhost".
  - utm_source only loses the characters it does not allow. "alice.smith@gmail.com" is kept as "alice.smithgmail.com",
    and "+4479001234567" as "4479001234567".
  - Each is stored with the person's id or account, and shown on the admin page.
  - privacy.html says the site is kept "as its name only (for example "reddit.com", never the page or its address)".
    The owner asked for no IP to be stored.
- Scenario: a player opens the game from a link on a home server's page (http://192.168.1.20/). Or a mailing tool puts
  the reader's email in utm_source. Either way, their record keeps the IP, or their email with the @ removed.
- Severity: P2 (privacy: personal data kept against the privacy page).
- Fix: in cleanSource, drop a ref that is an IPv4 address (all digits and dots), and one with no dot (localhost,
  intranet names). Optionally also drop .local, .lan and .internal. Keep utm only when the raw value matches
  /^[a-z0-9._-]{1,40}$/i, so a value with @, + or spaces is dropped rather than squeezed. Tests: the cases above give {}.

## C189: the funnel counts players at steps they never reached

- Commit: 9cd631e2
- File: web/stats.mjs, insight(): `const step = user ? 3 : saves > 0 ? 2 : game ? 1 : 0`. Also web/insights.mjs, the
  funnel: `p.step >= i`.
- What goes wrong: the step is a single "furthest" number, and signing in is 3 whether or not the player ever started a
  game or has a save. The funnel then counts every signed-in player as "Started or loaded a game" and "Has a saved
  game". Probe at 16803f26: a new account's first beat, with no game, no save and 0 seconds, gives step 3. The 7-day
  funnel reads visit 1, game 1, saved 1, signed in 1. Signing in without playing is a real path (the draw, Account,
  membership). The page then says, wrongly, that this many "started or loaded a game", and the "biggest drop" it names
  can be the wrong one.
- Scenario: 100 new visitors in a week. 30 sign in only to join the draw and leave; none of the 100 starts a game. The
  funnel shows 30% at "Started or loaded a game" and at "Has a saved game".
- Severity: P3 (admin numbers only).
- Fix: keep the steps reached as a set or bitmask. Set bit 1 on body.game, bit 2 when saves > 0 and bit 3 on user, and
  OR the bits in mergeInsight. The funnel then counts `p.steps & (1 << i)`, or "reached this step and all before it".
  Alternatively, label the funnel as "furthest step", not "got at least that far". Test: a signed-in beat with no game
  does not count at "game".

## C190: cohorts count players first seen before this version as not coming back

- Commit: 9cd631e2
- File: web/insights.mjs, persons(): `first: earliest.first` together with `act` from the `tracked` records only.
  Also the cohort group `p.act && dayNo(p.first) ...`.
- What goes wrong: only records created after this version have act. A person's first visit comes from their earliest
  record, which can be an older record with no act. The act days come only from the new records, and stats.mjs counts
  those relative to the new record's own first visit, not the person's. The person still joins the cohort of their old
  first week. That week's windows have passed, so they count as not returning on days they did play.
  - Probe at 16803f26: a browser first seen 30 days ago (no act) that played every day, then signed in 2 days ago (new
    account record with act). The week of 2026-11-16 shows 1 player with 0% on Day 1 and Weeks 1 to 4.
  - The same happens to an account first seen within the 12 weeks that adds a new browser after the deploy.
  - Every cohort that starts before the deploy shows numbers that are too low, for up to 12 weeks.
- Scenario: right after the deploy, existing players who sign in for the first time, or who play on a new phone, fill
  the older cohort rows with 0%.
- Severity: P3 (admin numbers only).
- Fix: count a person in the cohorts only when their earliest record has act. In persons(), set
  `act: earliest.act ? [...] : null`. Optionally, show no cohort row for weeks before the first day any act was kept.
  Test: the probe above gives no group for the old week.
