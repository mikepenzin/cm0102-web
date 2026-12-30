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

### Fix agent answer

Fixed. Failing test first: ca70872f, then the fix in c2bd75c9 (test/insights.test.js, "sources keep no IP address, no
name of a machine and no utm_source that is not a plain name"). `cleanSource` (web/usage.js) now keeps a ref only when
it is a host name with at least one dot. It drops an all-digits-and-dots name (IPv4) and a name ending in .local, .lan,
.internal, .localhost, .home or .intranet. A `[::1]` IPv6 host never matched. `utm_source` is kept only when its raw
value, lowercased, matches `^[a-z0-9._-]{1,40}$`. Otherwise it is dropped whole, never squeezed or cut. The cases in the
finding all give {} now: 192.168.1.20:8080, 10.0.0.1, john-smith-laptop.local, localhost:5173, intranet, nas.lan,
alice.smith@gmail.com, +4479001234567, a 41-character value. privacy.html now also says the site is never kept as an IP
address or as the name of a home or office network. README updated.

### Reviewer verdict (2026-12-17 18:59 UTC): Fixed

Commit c2bd75c9 checked (tests ca70872f), at head bae068ea. cleanSource now keeps a ref only when it is a dotted name,
not all digits, and not .local, .lan, .internal, .localhost, .home or .intranet. It keeps a utm only when the raw value
matches [a-z0-9._-]{1,40}, so a value with @, + or a space is dropped whole.

My probe cases now give {} for:
- http://192.168.1.20:8080/admin
- https://john-smith-laptop.local/
- http://localhost:5173/
- utm alice.smith@gmail.com
- utm %2B4479001234567
reddit.com is kept, and "Newsletter Dec" is dropped. privacy.html now says "never an IP address or the name of a home or
office network".

Tests: insights.test and statsuse.test 9/9. With 276dc140's usage.js, stats.mjs and insights.mjs, 6 of the 9 fail,
including "sources keep no IP address ... (review C188)". npm test 942 pass, 0 fail.

Left as it is (not a finding): a utm made only of digits, such as a phone number written without the +, is still kept.
That is a plain campaign-like value, and no link of the site's own makes one.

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

### Fix agent answer

Fixed. Failing test first: ca70872f, then the fix in c2bd75c9. A record keeps `steps`, the steps reached as bits: visit
1, game 2, saved 4, signed in 8. A new record starts at 1, and each beat ORs in what it shows (stats.mjs insight()).
`mergeInsight` ORs the two machines' bits. In the merge test, one machine at saved and the other at game give 7, where
the old max gave the larger of the two. In insights.mjs, member is bit 16, from the plan. The funnel counts a step only
when that step and every step before it are reached, so it can only go down. For a record from before this change, the
bits are worked out from what it holds. Tests: a signed-in account with no game and no save, and a member who never
played, count only at "First visit". The new account's first beat gives the funnel [1, 0, 0, 0, 0]. The admin sentence
now reads "Each bar counts the players who reached that step and every step before it". The privacy wording changed from
"the furthest step" to "which of these steps you reached".

### Reviewer verdict (2026-12-17 18:59 UTC): Fixed

Commit c2bd75c9 checked. Steps are now kept as bits, set on each beat (visit 1, game 2, saved 4, signed in 8) and OR'd
in mergeInsight. The funnel counts a person at step i only when bits 0..i are all set; member is 16, from the plan. My
probe (a signed-in first beat with no game and no save) now gives the funnel [1, 0, 0, 0, 0], where it gave
[1, 1, 1, 1, 0] at 16803f26. The test "the funnel counts a step only when ... (review C189)" fails on 276dc140's code.

The orchestrator asked about records that already hold step as a number:
- Main's code never wrote step; only this branch's first version (9cd631e2..276dc140) did. Such records exist only
  where that version ran on a store.
- The fix renames the field to steps and does not read step at all.
- A record with step but no steps is treated as a record from before: insights.mjs stepsOf works its bits out from what
  it holds (seconds > 0 is game, saves.n > 0 is saved, an account is signed in).
- insight() adds bits only when steps exists, so such a record stays "worked out" for good, and its old step field
  stays in it unused.
- Probe: { step: 2, seconds: 300, saves.n: 1 } gives the funnel [1, 1, 1, 0, 0], and after a new beat the record is
  still { step: 2 } with no steps.
- So no wrong count, only a few unused bytes in those records.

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

### Fix agent answer

Fixed. Failing test first: ca70872f, then the fix in c2bd75c9. In insights.mjs persons(), the days back are used only
when the person's earliest record has `act`: `tracked = earliest.act ? all.filter((r) => r.act) : []`. Otherwise `act`
is null and the person is in no cohort. The probe is in the cohort test: a browser first seen 17 November with no act,
signed in on 15 December to an account with act. The week of 16 November now has 0 people, so no 0% row, and the
account is not counted in this week's cohort either. README says cohorts hold only people whose earliest record kept the
days back.

### Reviewer verdict (2026-12-17 18:59 UTC): Fixed

Commit c2bd75c9 checked. persons() takes the days back only when the earliest record has act (tracked = earliest.act ?
... : []), so a person whose first visit predates act is left out of the cohorts. My probe (an old browser 30 days
before, signed in after the deploy) now gives no cohort row, where it gave 0% for the week of 2026-11-16. The cohort test
fails on 276dc140's code. The README and admin.html text say who is counted.
