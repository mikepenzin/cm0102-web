# One free cloud save for every signed-in player: the plan

Plan only, 26 December 2026; nothing is built. Read from main at `2ff2b223`. No player's data and nothing of the live store was read.
The first part is for the owner. The rest is for the builder and the reviewer.

## In short, for the owner

- **What a player gets.** A player who signs in with Google and has no Membership can keep **one** saved game in the cloud, free, and play it on
  every device. Supporters too. A member keeps 30, as today.
- **The player chooses it.** In Saved games every save gets **Keep in the cloud**. From then on it goes up after each save in the game, as a
  member's does. To change: **Keep this one instead** on another save. The first save leaves the cloud only when the new one is safely there, and
  it stays in the browser.
- **All other saves stay in the browser**, as today. Nothing goes up that the player did not choose, with one exception: when the browser's disk is full
  and the free place is empty, the save goes there, because otherwise it would be lost. The page says so.
- **After 60 days without a visit the free save is deleted from the cloud.** At least 14 days before, the player gets an email with the day. Signing in once
  before that day keeps it. The copy in the browser is never touched.
- **What stays the member's:** 30 saves, databases, tactics and the career diary in the cloud, the full Scout, hosting online games. A Club Legend's
  early access and own background pictures stay too.
- **When Membership ends,** one save now stays, free, in place of none. The others go after two weeks with an email, as today.
- **The cost is small:** about $1 a month for 1,000 players with a usual save, $11 for 10,000. The worst case for 10,000 is $80.
- **The real price is another one.** A player with one career has less reason to buy Membership for Cloud Saves. How many members keep
  only one save I did not look up; the admin page can tell you before you decide the day.
- **One danger, and it sets the order.** Today's server takes any cloud save without a Membership for a leftover: from 29 December it writes "Your
  membership has ended" and deletes it two weeks later. The preview shares its store with the main site. So the main site must learn the new rule first,
  before anybody makes a free save, on the preview too.
- **When:** after fetching a save when it is played, as you said. It could come before, but then the same screens and terms are changed twice.

### What you must decide

1. **Which save stays when a Membership ends?** *My advice: the one saved last, unless the player chooses another in the two weeks.* The email names it. The
   other way, nothing stays unless the player chooses, loses the career of everybody who does not read the email.
2. **When and how is it released?** *My advice: after fetching a save when it is played, with only the protection of the main site earlier. Then first a trial on the preview by you, with
   a second Google account that has no level, and then one day for everyone.* Club Legends first makes no sense here: they have 30 already.
3. **May a save go to the cloud unasked when the browser's disk is full and the free place is empty?** *My advice: yes, and the page says so at once.* It is the only case in which a save leaves the browser without the
   player's choice. Otherwise the card only offers it, and a player who closes the tab without reading loses that save.
4. **The words of the terms, the privacy page and the draw's rules** (below, word for word), with 60 days and at least 14 days' notice. *My advice: yes.*

Taken as given unless you say otherwise: the free save may be as large as a member's (a smaller limit would shut out long careers and save little).

### What can a player no longer see or do? (Needs the owner)

- Nothing a player has goes away. A member keeps everything; a member whose Membership ends keeps one save more than today.
- Some sentences go, because they stop being true: "Signing in alone changes nothing else in the game", and "Your saves stay in this browser" on the free side of
  the plans. The line under Saved games that offers Membership stays, with new words.

### For you to change outside the site, on the release day

Read on 26 December 2026 on the public page [buymeacoffee.com/cm0102](https://buymeacoffee.com/cm0102). The repository holds no copy of these texts.

| Where | Now | New text to paste |
|---|---|---|
| Buy Me a Coffee, About, last sentence | "Cloud Saves (your saves on every device) and Advanced scouting come with the Squad Player membership: see Membership above." | `Sign in on the site and one of your saves is kept in the cloud for free, on every device. The Squad Player membership keeps up to 30 and adds Advanced scouting: see Membership above.` |
| Level Supporter | says nothing of the cloud | Nothing to change |
| Level Squad Player, first perk | "Cloud Saves included: your saves on every computer and iPad" | `Cloud Saves included: up to 30 saves on every computer and iPad (a free account keeps one)` |
| Level Club Legend | "Everything in Squad Player, plus:" | Nothing to change |
| YouTube, the how-to-play video's description | The marketing plan quotes "Optional Cloud Saves (£5 a month)" (`docs/posts/2026-12-19-marketing-plan/plan.md:186`) | `One save in the cloud is free when you sign in. Optional Membership ($5 a month) keeps up to 30 and adds the full Scout.` |

- **Not seen:** the videos' full descriptions (YouTube gave the page without its list of videos) and the forum threads as they are posted. Search both for "Cloud Saves". The online
  film's script (`docs/videos/online-overview.md`) says nothing of the cloud; "hosting is for members" stays true.
- **Old posts stay.** The Buy Me a Coffee post of 6 December says "Cloud Saves come with Membership" (`docs/posts/2026-12-06-whats-new/post.md:62`). It was true on its day.
- **A post for the day,** for Buy Me a Coffee and the forum:

  > **One free cloud save for everyone.** Sign in with your Google account, open Saved games and press Keep in the cloud beside the save you want. It goes to the
  > cloud each time you save, and it is there on your other computer, iPad or phone. It is free. Stay away for 60 days and it is deleted from the cloud; we email you
  > first. Members keep up to 30 saves, as before.

---

## 1. How it works, step by step

| Moment | What the player sees and what happens |
|---|---|
| Signed out | The plans say "Sign in and keep one save in the cloud, free". Nothing else changes |
| Just signed in, none chosen | Account: "Your free cloud save: none yet. Choose one in Saved games." Saved games has the Cloud column, with **Keep in the cloud** on each save. After the next save in the game, once per browser: "Keep {name} in the cloud too, for free?" (today's hint about Membership, `loader.js:1320`) |
| Chosen | It is sent at once. The row says "Saving…", and "In the cloud" only when it has arrived. Then it goes up after each save in the game, by today's rules (a large one at most every 10 minutes, the bar's "Not in the cloud yet") |
| Another save | "Only here", with **Keep this one instead**. The question: "Keep {new} in the cloud instead of {old}? {old} stays in this browser." If the old one is not on this device, it says so and offers to get it here first |
| Saved under a new name in the game | The new name stays only here. A toast, once for each name: "{name} is only in this browser. Your free cloud save is {old}." |
| Too large | The same limits as a member (400 MB packed, 1,024 MB as it is, `cloud.mjs:50-51`) and the same mark, "Too large". It cannot be chosen; the save chosen before keeps its place |
| Auto Save | Its files stay in this browser, as a member's do (`account.js:309`), and cannot be chosen |
| Second device | Sign in: the save comes at the start, as today for a member, or is a row to get once fetching on play is there |
| Played on two devices | The later version wins and the server keeps the other for 30 days, as today. When the cloud's is the later, the one played here is not lost: it stays as "… (other device)", **only in this browser**, because there is no second place |
| Disk full | Place empty: the save takes it, and the card says "{name} is now your free cloud save." Place taken by another save: nothing is replaced unasked; the card has Download and **Keep this one instead** |
| Removed from the cloud, or deleted | The place is free at once. With step 3 of the on-demand plan the deleted one is kept 30 days with Bring back; a free account has one such place, not 30 |
| The free save was deleted after 60 days | Account: "Your free cloud save was deleted on {date}, after 60 days without a visit." The save in the browser is not sent again by itself, for the record names none any more; the player chooses again |
| Becomes a member | All saves go up, as today. Nothing to do |

**"Inactive"** means: nobody opened the site signed in to this account for 60 days, on the main site or the preview. Saving is not needed. Three things to know:

- Today's `seen` is no such date: it is written only at a sign-in (`cloud.mjs:674`), while each visit renews the 30-day cookie (`cloud.mjs:835`). A player who comes daily
  can have a `seen` of months ago. So the free save's own record gets the day of the last visit, written by `/api/me` at most once a day.
- After 30 days away the cookie is over. **Opening the site is then not enough; the player must sign in.** The email and the terms say "sign in".
- Somebody who plays signed out, or without a connection, is not seen. The email covers them.

**The email** goes on day 46. The save goes at the later of day 60 and 14 days after the email was accepted. An email that is not accepted is tried again and nothing is deleted, as `cloudend.mjs`
does today. Any signed-in visit before the day takes the date away. The job first writes `deleted` into the record, on the
condition of the version it has just read, and only then deletes: a player who signs in at that moment keeps the save. After the deletion the backup keeps the save 30 days, and an admin can bring it back.

**What stays the member's, from the code:** 30 saves (`cloud.mjs:159`), 5 data sets, tactics, the year ledger and the careers (`cloud.mjs:1959-1980`), the full Scout
(`scout.js:135`), hosting (`onlinepass.mjs:100`).

## 2. The design

- **A right of its own, not a level.** `user.cloud` stays false and the level stays Free or Supporter: the Scout, the data sets, the tactics, the ledger, the diary and
  hosting all hang on those. `/api/me` gets `user.free: { places: 1, name, lastHere, deleteAfter, deleted }`, or none while the feature is closed.
- **`CM_CLOUD_FOR=everyone` is not the way.** It makes every account a Squad Player with everything, and stops the sale (`cloud.mjs:523`).
- **The record.** `freesave/<account id>.json`: `{ name, next, lastHere, told, deleteAfter, deleted }`, always written with a condition (If-Match, or only if absent; the store does
  both already, `cloud.mjs:1200`). The save itself stays under `saves/<account id>/`, so becoming a member, backups, downloads and deleting the account work unchanged.
- **Choosing** is a call of its own, `POST /api/free-save { name }`. It writes `next`, the upload of `next` is allowed, and only its arrival makes it `name` and removes the old one (to the backup).
  A broken upload leaves the old one in place. On a first choice the save arrives before the record says `name`, so every deletion job leaves **both** `name` and `next` alone.
- **Choosing clears the save's old mark in this browser and sends it at once.** `planSync` takes a save that was in the cloud before, and is not there now, for one removed on purpose and makes no job (`account.js:197`; review C377).
  Three cases would otherwise show a copy that does not exist: chosen again after the 60 days, **Keep this one instead** back to an earlier save, and a former member who chooses one of the saves that went. Each is a test of step 3.
- **Two tabs choosing at once:** one gets 409 and shows the other's choice.
- **Why a record and not a limit of 1:** the count and the write are two steps today (`cloud.mjs:1322`, `1363`). With 30 places a race costs nothing; with one, two devices could each get a save in.
- **The gate.** A write, a Delete or an upload link of `/api/saves` is allowed when the account has Cloud Saves (as today) or the name is the record's `name` or `next`. All other gates stay.
- **The page.** `createCloudSync` gets `only: name`. The sync then sees no other save, so nothing "only here" goes up (`account.js:193-199`). `keepBoth` (`account.js:588`) and the "(main site)" copy leave
  the second save here. The data sets', tactics' and ledger's sync do not start.
- **When an account's rights could not be read** (`readFailed`, `cloud.mjs:512-520`), nothing is limited, deleted or written about. `christmas.mjs` and `draw.mjs` look at it;
  `cloudend.mjs` does not today (trap 4).

## 3. The traps

1. **The end of Cloud Saves deletes free saves.** `cloudend.mjs:70-123` (from 29 December 2026), `christmas.mjs:139-155` and `draw.mjs:282` act on "has files, has no Cloud Saves". Each must leave out the
   save that the record names. This is step 1, live on the main site before any server can make a free save.
2. **Going back to an older version** brings that danger back. `--back` returns to the deploy before (`web/deploy/README.md:152`), so step 1 must be in **that** one too before the feature opens
   anywhere: at least one more main deploy between. For a way back further than step 1, set `CM_CLOUD_GRACE=off` first (`server.mjs:1365`); it goes in the way-back notes of `docs/live-readiness.md`.
   That setting does not stop the draw's or Christmas's own deletions, so look at their open records as well.
3. **The preview** shares accounts and store and shows features that are not released. It runs no deletion job, so its free saves are kept by the main site's rule: trap 1 again. The day of the last visit is
   written by both.
4. **A Membership ends.** The job looks twice, an hour apart. Today it does not ask whether the rights could be read (`cloudend.mjs:68`, `121`): two failed looks, and a paying member gets the goodbye (review C378).
   That is a fault of today's code, and its rule starts on 29 December, so it deserves a small fix of its own before that day, on the live version too; in step 1 at the latest. With it, a failed read means nothing for this account now.
   After two good looks the job makes the save with the latest save time the free one (not one made by a newer release), writes the email with its name, and starts
   its 60 days on that day, not at an older visit. In the two weeks Account lists all with Download, and **Keep this one** on each. Then `dropCloudFiles` removes everything except that save (it has
   no such exception today, `cloud.mjs:1644`). Data sets, tactics, pictures and careers go as today.
5. **Christmas and the draw's prize** end by the same rule. Christmas's leftovers go from 16 January 2027. If the feature is released later, they go as their email said; if earlier, one stays. Somebody inside their
   two weeks on the release day keeps one, though the email said that all go.
6. **An older page** with the new server sees an account without Cloud Saves and does nothing: safe. `kept` (`cloud.mjs:855`) must leave the free save out, or that page says "still in the cloud: download it to keep it". **A new page** with
   an older server gets no `user.free` and shows today's screens.
7. **Taking the release back** closes the choosing only. Saves already chosen go on being synced, or a career would silently stop going up.
8. **Deleting the account** removes the record with the rest (`cloud.mjs:1836`). An older server would leave it behind: an hourly sweep removes a record without an account.
9. **Abuse.**
   - Many accounts: each needs a Google account and holds one save. The terms forbid it; the number of free saves on the admin page shows it.
   - A file store: the server checks the start of the file, as today, not all of it. One file per account, readable only by that account, through links of 15 minutes: poor bait.
   - Traffic: 500 upload links a day for a free account, far above play.
   - An emergency switch, `CM_FREE_SAVE=off`: no new choices, nothing deleted.
10. **Emails.** Everybody who tries it once and never returns gets one. Look at the Resend plan's monthly limit before the day; it is not in the repository.

## 4. Cost

Prices from [Tigris's price page](https://www.tigrisdata.com/pricing/), read on 26 December 2026: storage $0.02 for a GB a month (the first 5 GB free), writes, copies and lists $0.005 for 1,000, reads $0.0005 for 1,000, downloads and
deletions free. Sizes from `docs/research/2026-12-07-save-size.md`, packed to 0.43 of it as in the on-demand plan. Arithmetic, not a measurement; the free 5 GB are left out.

| If each player's one save is | Packed | 1,000 players, a month | 10,000 players, a month |
|---|---|---|---|
| England, ten seasons (82 MB) | 35 MB | $0.70 | $7 |
| Every nation, first summer (131 MB) | 56 MB | $1.13 | $11 |
| The largest allowed | 400 MB | $8 | $80 |

- **Copies kept 30 days** (a replaced or deleted save) can at worst add a few times that for an account that does it all the time.
- **Requests:** about 7 writes, copies and lists and 6 reads for one upload (counted from `directSave`, `cloud.mjs:1343`), so 4 cents for 1,000 uploads. 10,000 players with 100 uploads a month each: $38. That is the high end.
- **The last visit:** at most one write a day for each player, $1.50 a month for 10,000 who come daily.
- **The Fly server.** The save goes from the browser straight to Tigris and back; the server makes the link and checks the start of the file. Only when the direct way is refused does it go through the
  server's disk, two of the largest at once, then "try again later". More players make that queue more likely, so look at how often it happens before the release.

## 5. Order, steps, release

**It need not wait for fetching on play.** One save is one download, which today's start can bear. I would still build it after steps 3 and 4 of `docs/features/cloud-saves-on-demand/plan.md`:

- both change `planSync`, the rows of Saved games, the email at the end of Cloud Saves and the same sentences of the terms;
- step 3 there keeps a deleted save for 30 days, which **Keep this one instead** needs most;
- that plan says Free and Supporter have nothing to show. That changes here: its rows and its "Get it here" serve the one save too, once its key is open to everyone. Until then a free player has today's download at the start.

| # | Step | Risk | Checks |
|---|---|---|---|
| 1 | **The main site learns the rule.** The record is read; cloudend, Christmas and the draw leave its `name` and `next` alone; cloudend asks for `readFailed`; `dropCloudFiles` can keep one; `kept` leaves it out; account deletion and the sweep. Nothing can make a record yet. It can go live with main at any time; before main goes live it needs a form of its own for the live version (`2ded988b`), which main's `cloud.mjs` is far ahead of | High: deletion code | `cloudend`, `christmas`, `draw`, `cloudbackup`, `cloud`, `memberdelete` tests, each new case failing first |
| 2 | **The server's right:** the choosing, the gate, the last visit, `user.free`, the limits, the switch. Behind the key | High: rights | `cloud.test.js`; two servers choosing at once; member to free and back |
| 3 | **The page:** the sync of one save, Saved games, Account, the disk card, the plans, the tour, Help, ten languages, admin | Medium: sync | `cloudsync`, `cloudrace` tests; `cloud-check`, `notkept-check`, `early-check`, `release-check`, `tour-check`, `i18n-check` |
| 4 | **The ends:** the 60 days with the email, and the last save that stays after Membership, Christmas or a prize | High: deletion | the tests of step 1 with a clock; `mails.test.js` |
| 5 | **The public texts:** the FAQ and its structured data, `llms.txt`, pricing, terms, privacy, draw rules, What's new. They go live **on** the release day, not before | Low | `info`, `whatsnew`, `mails` tests |

- **Between step 1 and the first free save** there is one more main deploy (trap 2).
- **The key:** `free-cloud-save` in `web/features.js`, `where: 'saves'`, `everyone: true`: not released at first, then one day for all, never a locked line. Its line in `PLACES` of `release-check.mjs` and in the README's table.
- **The trial on the preview.** An admin is always a Club Legend (`cloud.mjs:524`), so an admin cannot see the free side, and a player without a level cannot enter while the preview is for admins (`server.mjs:917`). Step 2 adds
  `CM_PREVIEW_GUESTS`, emails that may enter with the level they have. The owner puts a second Google account there.
- **The static pages do not follow the key.** Their deploy and the release belong to one day.

## 6. Every place that changes

Lines at `2ff2b223`. "Text" also means the nine tables `web/i18n-*.js`; the legal pages are English only.

**Server**

| Place | Change |
|---|---|
| `cloud.mjs:5` (header), `512-538` `planOf`, `levels.mjs:2` | The new right beside the level; comments |
| `cloud.mjs:782` `keptOf`, `824-857` `me` | `user.free`, the last visit; `kept` without the free save |
| `cloud.mjs:1288`, `1322`, `1363` | The limits: bring back, upload, direct upload |
| `cloud.mjs:1644`, `1772`, `1836` | Keep one; an admin's restore into a free account; the account's deletion |
| `cloud.mjs:1988-1993`, `2118` | The gate and the release check; the settings |
| `cloudend.mjs:70-123`, `christmas.mjs:139-155`, `draw.mjs:266-318` | The free save left alone; the last one kept |
| `server.mjs:1274-1366`, `917` | The new job (main site only), the forget steps, the preview's guests |
| `web/mailtest.mjs` | A test of the new email |

**Emails** (`drawmail.js`)

| Place | New words |
|---|---|
| New: the free save goes | Subject: "Your free cloud save goes on {date}". "You have not been on CM 01/02 Web for a while. Your free cloud save, {name}, is deleted from the cloud on {date}. To keep it, open {site} and sign in with this Google account before that day. That is all. A copy in your browser stays where it is." |
| `:141` goodbye, `:220` Christmas, `:121` the prize's end | Added: "One save stays in the cloud, free: {name}, the one you saved last. To keep another one, choose it in Account before {date}." The files listed as going no longer count it. Christmas's "To keep them in the cloud, become a member…" (`:223`) becomes "To keep them all in the cloud…" |
| `:200` welcome | "The game is free: it runs in your browser, with no download. Signed in, you can keep one save in the cloud, free: choose it in Saved games." |
| `:179` Supporter's thank-you | True as it is: Squad Player adds Cloud Saves. Say "up to 30 saves in the cloud" to be clear |
| `:50` the perks | "Cloud Saves" says up to 30 |

**The page**

| Place | Today | New |
|---|---|---|
| `account.js:979`, the free plan | "Your saves stay in this browser" | "Your saves stay in this browser; sign in and one is in the cloud too" |
| `account.js:1012-1014`, signed out | "… Signing in alone changes nothing else in the game." | "Signing in is free and keeps one save in the cloud. Membership keeps up to {n} and shows the whole Scout." |
| `account.js:1020`, `1065-1105`, signed in | "Free plan"; the box of what is left; "Your saves stay in this browser…" | The line of the free save, its day when one is set, **Keep this one** in the box |
| `account.js:1259`, `1282` | The questions of Delete account | True as they are |
| `account.js:1343`, `loader.js:1320` | "Membership keeps your saves on all your devices too…" | "Membership keeps up to {n} saves on all your devices, and its Scout finds players: {price}." |
| `loader.js:1309`, `3644-3648`, start box | "Free plan. Membership keeps your saves on all your devices…"; "Your saved games stay in this browser too."; "Free · no account, no payment" | The first gets the free save's name; the other two stay true |
| `loader.js:1023-1062`, `1301`, `2705`, `3502` | Cloud on or off by `user.cloud` | The one save's sync, without sets, tactics and ledger; the statistics' `cloud` stays the member's |
| `saves.js:680-716`, `814-825`, Saved games | Texts and marks for "cloud" or "no cloud" | A third case, "one save", with the two buttons |
| `notkept.js:142-148`, `loader.js:2018` with `gonesaves.js:95` | "Not in Cloud Saves yet." | **Keep this one instead**; the gone save that comes back |
| `preview.js:55-56` | With and without Cloud Saves | "Your free cloud save is the same one as on the main site" |
| `web/app/src/leagues/leagues.ts:21`, `install/install.ts:36` | Asks `user.cloud` | The chosen save comes too |
| `web/app/src/careers/list.ts:36` | "With Cloud Saves it is on all your devices." | Stays: the diary is the member's. Say "With Membership" |
| `tour.js:25` | "Your saves live in this browser. Download keeps a copy…" | Added: "Signed in, you can keep one in the cloud, free." |
| `index.html:1694`, Help | "Save in the game as usual. The saves stay in this browser." | Added: "Signed in, you can keep one in the cloud, free (Saved games)." |
| `index.html:1712` with its heading, Help | "Cloud Saves and the Scout. Plans…" | "One free cloud save, up to {n} with Membership, and the Scout. Plans, signing in and your membership:" |
| `index.html:1570`, the draw | "… Cloud Saves and the full Scout" | True as it is |
| `news.js` | | What's new: "Keep one save in the cloud, free: sign in, open Saved games and choose it." |

**The public pages**

| Place | New text |
|---|---|
| `index.html:79` (structured data), `1398`, `llms.txt:30` | "Yes. You can play the whole game free, with no account and no payment. Sign in and one save is kept in the cloud, free too. Membership (up to 30 cloud saves, the Scout and hosting online games) is optional." |
| `index.html:95` (structured data), `1402`, `llms.txt:36` | "In your browser. Saved games lets you download them. Signed in, you can keep one in the cloud, free, to play on another device; members keep up to 30." |
| `index.html:1394` | "Your saved games stay in this browser. Signed in, you can keep one in the cloud, free; members keep up to 30. …" |
| `llms.txt:9`, `11` | The same two facts |
| `pricing.html:7`, `43`, `48-65` | The Free card: "Sign in with Google and keep one save in the cloud". The intro and the description: "up to 30 saved games" |
| `pricing.html:73-75`, `86-87` | "Signing in is how your cloud saves know they are yours, on any device. It is free, and an account without Membership keeps one save in the cloud." |
| `refunds.html:45-46` | "The saves in your browsers stay, and what happens to the copies in the cloud is in the Terms, Membership." |

**Admin:** a number "Free cloud saves" beside Members (`admin.html:644`); on a player's card the free save's last visit and its day (`admin.html:835-919`); the counts of members stay by level (`admin-tools.mjs:76`, `insights.mjs:14`). The
same facts in the admin tools for Claude (`docs/admin-mcp-coverage.md`).

**Documents:** `GLOSSARY.md:425` (Cloud Saves; a new term, **Free cloud save**: "The one saved game that an account without Membership keeps in the cloud"); `web/README.md:922`, `1099`, `1175-1198`, `1286`, `1431`, `2949-2967`, `3016`;
`docs/live-readiness.md:184` and its way back; `web/deploy/README.md:180`; one line in the on-demand plan.

**Checks that expect today's rule:** `cloud.test.js:139` and `1183-1228` (403 without Cloud Saves: still right for every save but the chosen one); `cloud-check.mjs` ("Free plan", "saves at most"); `cloudend.test.js`, `christmas.test.js`,
`draw.test.js` (all goes); `coffee.test.js`, `mails.test.js`, `info.test.js`, `info-check.mjs` (words); `notkept-check.mjs`; `gonesaves.test.js`; `uiarea.test.js` must stay as it is: no new button in the bar, no new tab.

## 7. The legal texts, word for word

For the owner's yes. English and binding. "Last updated" gets the release day. Members gain and lose nothing, but the terms promise an email only before a change that affects what they pay for, so none is needed.
This is a draft by the plan's author, not legal advice.

### Terms

1. **Section 2,** second sentence. Now: "To use Membership you sign in with a Google account, which must be yours."
   > To use Membership, or to keep a free cloud save, you sign in with a Google account, which must be yours.
2. **Section 3,** the paragraph "When Membership ends…", from its second sentence to "Download any cloud save you want to keep from Saved games." The last sentence of the paragraph stays.
   > From **29 December 2026**, the copies in the cloud are kept for **two weeks** after Membership ends (or after Cloud Saves given to the account end), then deleted for good, except one saved game: it stays as your free cloud save
   > (section 5). It is the one you saved last, unless you choose another in Account during the two weeks. We email you when Membership ends, with the day the others go; joining again before that day keeps them all. Download any cloud
   > save you want to keep before that day.
3. **Section 4,** after the first sentence.
   > Do not use more than one account to keep more free cloud saves.
4. **Section 5,** the second sentence. Now: "We keep them only to give you Cloud Saves (Privacy)."
   > We keep them only to give you Cloud Saves or your free cloud save (Privacy).
5. **Section 5,** a new paragraph.
   > An account without Membership can keep one saved game in the cloud, free: the one you choose in Saved games, or the one that stayed there when Membership ended (section 3), or one that your browser had no room for. If nobody opens the site signed in to your account for **60 days**, we delete it from the cloud. We email you at least 14 days before,
   > with the day; signing in on the site before that day keeps it. The saves in your browsers are not touched. If we stop offering the free cloud save, we will email you at least 30 days before we delete it.

### Privacy

1. **What this site keeps in your browser,** the third sentence, after "with Cloud Saves, your saves, data sets and tactics also go to your account (below)".
   > ; without them, one save does at most: your free cloud save (below)
2. **Emails from the site,** the first list. After "when your Membership ends, the day your cloud saves go;" add:
   > when nobody has signed in for a while, the day your free cloud save goes;
3. **With an account,** the row "Your email address".
   > To show which account is signed in, to give cloud saves to the accounts that have them, and to email you before they are deleted.
4. **With an account,** after "the date you first and last signed in".
   > , with a free cloud save the day you last opened the site signed in and the name of that save
5. **Cloud saves,** a new paragraph after the first.
   > If your account has no Membership, only one save goes there, as your free cloud save: the one you choose in Saved games, or, when the browser has no room for a save and you have none yet, that save (the page tells you), or, when Cloud Saves end on
   > your account, the one you saved last. It goes with its file name, its size and the time it was saved. It is deleted when nobody has opened the site signed in to your account for 60 days; we email you the day at least 14 days before.
6. **Cloud saves,** the paragraph "From 29 December 2026…", after "are kept for two weeks, then deleted".
   > , except one saved game, which stays as your free cloud save

"Deleted cloud saves … may stay in our backups for up to 30 days" and **Deleting your data** cover the free save as they are.

### The draw's rules (`draw-rules.html:51-53`)

> **Cloud saves made with the prize are kept for two weeks after it ends, then deleted for good**, except one, which stays as the account's free cloud save, unless the account has Cloud Saves by then (for example as a member).

It only adds to what a winner gets, so it can hold for draws already held too.
