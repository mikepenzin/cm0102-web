# Career diary: the design

22 December 2026. The owner said yes to it the same day (through the orchestrator): preview first, live from 2 January.
Changed after the review (C229 to C239, C245, `docs/codereview/2026-12-22-career-diary-design.md` on
`claude/code-review`).
Mockups: `docs/shots/career-diary/laptop/` and `iphone15/` (one picture a screen, made-up managers), and the shared
picture in `picture.png` and `picture-long.png`.

## In one page

**What it is.** A new tab, **Careers**, in Saved games. It lists every career you have played here, and keeps a career
when its save is gone. Open one and you see its seasons, newest first: where you finished, what you won, your top scorer
and biggest signing, your own note, and the milestones in the season they happened. A second page has the hall of fame:
most games, most goals, best rating. One picture tells the whole career, to save or share.

**Only the player sees it.** Nothing is public. A picture or a link goes out only when the player presses Share. Notes
are never in the picture.

**How it works.** A few seconds of quiet work after a save: the page notes how a finished season went (place, cups,
results). It does that in small pieces. In a trial on made-up saves this used about a fifth of the memory of the check
the page makes today; a real iPhone is still to be tried. The players' names take longer to read, so they are read when
you open the career, once for each new season. On an iPhone or iPad with the game running, a button asks first.

**It says when it doesn't know.** The game removes retired players from the save. If a season's top scorer can't be
certain any more, the diary says so instead of naming the wrong player.

**What it costs to keep.** About 1.6 KB a season: a career of 30 seasons is about 50 KB, with a long note on every
season about 65 KB. With Cloud Saves it is on all the player's devices. Without, it stays in that one browser, and the
tab says so.

**Seasons already played count too**, for every save the player still has. A career whose save was deleted before the
diary existed is not in the first version. The page has kept a little of those since December 2026 (in the year ledger),
and that stays kept, so a second step can bring them in.

**First version for the preview by 25 December:** the list, the career with its seasons, milestones and notes, removal,
sync, the hall of fame and the picture. If time runs short, the picture waits first and the hall of fame second. Both
use what the diary has kept from its first day, so waiting loses nothing.

**Things the owner should look at** (each is decided below, and easy to change):
1. If a player goes back to an older save and plays on, that is **one career with two versions**. The one last played is
   shown, the other is one press away.
2. **Wins are the club's matches in the seasons you finished there**, the count the year story uses. The game's own
   manager page can differ, for example when you joined in the middle of a season.
3. **The hall of fame counts league games only**, as Season review does.
4. **Each human manager of a save is a career.** In a game with a friend, the friend's career is listed too, and can be
   removed.
5. **When Cloud Saves end,** the diary counts as the player's file: they get the email and two weeks, as for saves.
6. **Christmas:** every signed-in player is a Club Legend from 24 December to 1 January. Decided: live from 2 January.
7. **The privacy page** needs a new part. The words are in "Privacy text". The owner sees them again before the live
   site.

## Why, goals, and what it is not

**Why.** A player's best careers must not vanish when they start a new game (the owner, 22 December 2026).

**Goals**
- A career, once seen, stays: also after its save is deleted, replaced, or left on another device.
- Every number shown agrees with the game, or is not shown.
- It never disturbs play: no whole save read beside the running game (review C96), no long stop of the page.
- The player's own words are kept, private, and easy to remove.

**Not in this feature:** public pages, rankings, nicknames, achievements, comparing players, exact squads of every
season, anything during a running season beyond today's screens. The door stays open for public pages: a career has a
stable id, and its facts are apart from its notes.

**What would make it a failure even if it works**
- A wrong fact in a player's own history: the wrong top scorer, two careers mixed, a season counted twice.
- A career or a note lost by the diary itself (a merge, an older page, a cap).
- A phone that reloads because the diary read a save.
- Hidden values (current or potential ability) anywhere.
- A player losing something they have today. Season review, the year story, the year ledger and the saves stay as they
  are.

## Fixed points

- Decided by the owner: the tab in Saved games, no new bar button, private, Club Legends first, ten languages, Season
  review unchanged, the save never written. The screen is the first in Angular with Angular Material, in the page's own
  colours, loaded only when opened.
- "CM01/02 - Angular foundation: design" decides the framework, build and tests of components. This document fixes only
  the interface between them (section 9). No branch of that session was on the remote on 22 December.
- The preview and the live site share one store (`web/deploy/README.md`, Preview). So a file the preview writes must
  already be known to the live server's deletion code.

## Approaches

| | A. Read the saves only | B. Build on the year ledger | **C. A store of its own (my pick)** |
|---|---|---|---|
| How | The tab reads each save when opened | Add fields to `yearledger.js` records | A record for each career, filled by looks like the ledger's |
| Good | Nothing new to keep, sync or delete | Storage, sync and timing exist | Careers told apart, notes safe, room for what the screens need |
| Bad | The career goes with its save, which is the one thing the owner wants fixed. Every opening reads every save | See below | New store, route and deletion code, and a second record of some facts |

**Why not B.** All from the code:
- Its key is `manager|first year/first club` (`yearledger.js` `careerKey`). Two careers with the same name at the same
  first club are one career there, and the second one's same seasons are never recorded.
- The first facts seen win for good (`record`, `fill`). A diary must be able to complete a season (see "Settled").
- `cleanLedger` keeps only the fields it knows, on the page and on the server. An older page still open, or the live
  server while the preview runs, would silently delete notes.
- One record holds the whole account, at most 1 MB and 1,500 seasons. Notes and squads would crowd out the year story.
- It is deleted an hour after Cloud Saves end, with no email (`cloudend.mjs`), because "it is no file the player keeps".
  A diary is.

**What C costs, and how that is held down.** The year ledger stays as it is and keeps feeding the year story. The diary
takes the ledger's timing, account handling and sync pattern (`yearbook.js`: `accountGate`, epochs, `x-cm-account`,
`x-base-etag`). The record keeps the real day a season was first seen (`d`), so the year story could one day read the
diary instead.

## 1. Where each fact comes from

| Fact | Source in the save | Read when |
|---|---|---|
| Season, club, league, place | The manager's staff history, league finishes (kind 10, written by 0x86a070); `Career.seasons` | Automatic look |
| Final table row, and the season's mark | `club league history.tmp` (0x442e80); `Career.table` | Automatic look |
| Won, drawn, lost, biggest win, worst defeat | The fixtures; `Career.review` | Automatic look |
| Titles, cups, finals lost | `club_comp_history.dat`, placed in a season through the fixtures; `Career.trophies` | Automatic look |
| Top scorer, player of the season, hall of fame | `player stats history.tmp`, League records (0x7c5fe0); `Career.people` | When the career is opened |
| Biggest signing and sale | The same lists | When the career is opened |
| Milestones | Worked out from the kept seasons, never stored | On the screen |
| Note | The player | - |

**Champions** means that the league itself is among the season's won trophies, as Season review says it (`x.comp ===
r.comp` in `review.js`). It comes from the row of the league in `club_comp_history.dat` (rule 1 of "Which season a
trophy belongs to"), so it is known without the fixtures. Place 1 without that row is shown as "1st" only. **Titles**
counts those seasons, **cups** every other won trophy.

What the year ledger lacks for this: the club's and league's ids, a way to tell careers apart, squads, notes, and a way
to complete a season. So the diary keeps its own record.

### The record

One JSON object a career, `cleanCareer` rebuilding it from known fields on the page and on the server:

```js
{ v: 1, id, place,                      // id: section 2; place: 0-15, the human place in the save
  life,                                 // 0, or the time it was last brought back (section 6)
  gone,                                 // 0, or the time it was removed; removed while gone > life
  name, seen,                           // the manager's name (60 characters) as last seen, and when
  s: { '2001.9f3a2c1d': {               // <season>.<first 8 hex of its mark>
    y, up,                              // the season; the key of the season before it (null: the first)
    club: [id, name], comp: [id, name], pos,
    fin: [year, day],                   // the date of the league finish
    lg: [p, w, d, l, gf, ga, pts],      // the club's row of the final table
    champ,                              // 1: champions, by rule 1 below (it needs no fixtures, so every look has it)
    d,                                  // 'YYYY-MM-DD', the real day it was first seen finished
    now: RES,                           // read before the season was settled (below); dropped once res has one
    res: { 'a1b2c3d4': RES },           // settled: one entry, or more if the days after the league were replayed
    pr,                                 // which entry of up's res this season follows
    h: 1,                               // or 2: a half of a league with two tables a season
    none: 1,                            // settled, and the fixtures were already gone: no results to be had
    ppl: { g, done, all, p: [[statsIndex, name, apps, goals, ratingSum, mom]],         // every player with a league game
           in: [name, fee, from], out: [name, fee, to] },                          // absent: not read yet
  } },
  n: { '2001.9f3a2c1d': { t, at, p: ['<at>.<8 hex of its text>'], alt: [{ t, at }] } },    // the notes (section 5), apart from the facts
  tips: { '2006.77aa01bc': { at, r } } }                           // where a save ended: its file time; its entry of res
// RES = { g, rec: [w, d, l, gf, ga], won: [[compId, name]], lost: [[compId, name]],
//         big: [us, them, opponent, compName, 1 at home], bad: [the same] }     g: the game's date, year * 1000 + day
// A key of res: the first 8 hex of SHA-256 of the club's played matches in the season's window, by date:
// year,day,comp,home,away,hg,ag joined with |.
```

**Settled.** A league can finish before the season does: the finish is written when the league ends, and a cup final or
the players' yearly records may come after it. So a season is complete only when the game's date has passed its last day
(`to` in `career.js` `windowOf`). Until then the results are kept in `now`, and the next look reads them again. Once
settled, a season's results never change.

One exception makes `res` a list: a player can go back to a save between the last league match and the cup final and
play the final again. The league's mark is the same, the matches are not. So when a look finds a new season, it also
reads the results of the season before it. **What tells two results apart is the season's matches, never the trophies
worked out from them:** a key of `res` is a hash of the club's played matches in the season's window. Same matches, same
key, and the entry kept first stays. `pr` says which entry the new season follows. A version shows the entries on its
own path (its tip: `tips[…].r`). Biggest signing and sale are not split this way: they are the ones of the save read
last. A signing made in those few days and then played differently is the one case left.

**Which season a trophy belongs to** (C230). A row of `club_comp_history.dat` names a calendar year, and two editions of
a cup can end for a club in one year: a final won in March, the next edition lost in November. `Career.trophies` on main
takes the later one, which moves the cup to the wrong season. The rule, in `career.js` first (before S2) and the same in
the new reader:
1. **The league of the season itself:** the row belongs to the season whose finish has the same club, the same league
   and the row's year. (Two tables a season, and a title that may be the database's: "Changed while it was built", 11.)
2. **Any other competition:** of the club's runs of matches that ended in the row's year, the one whose last match was
   against the row's other finalist.
3. If more than one run fits, the last match must also fit the row (the winner did not lose it); if several still do,
   the earliest.
4. If no run fits by its last match and only one ended in that year, that one (a competition without a final).
5. Else it is not placed: `won` and `lost` leave it out and `log` names it. S2 counts these on a real save. If there are
   any, that goes back to the orchestrator before the preview; the diary does not guess.

Tests: a cup won in March and the next edition lost in November; two league titles in a row in a league with a winter
break of more than 60 days. Each read one and two seasons later gives the same answer.

**When a season is first stored:** at once when the final table holds the manager's club at the place of the finish and
has every place from 1 to the last. If it doesn't, the look waits only until the season is settled, then stores it with
the table as it is, and logs it. A gap at that point is there for good, so its mark is as steady as any (C239). While the
club has no row in the table at all, the season waits longer: point 26.

**Size,** measured on made-up seasons of 25 players:

| Seasons | Facts | With a 500-letter note on each |
|---|---|---|
| 1 | 1.6 KB | 2.1 KB |
| 10 | 16 KB | 21 KB |
| 30 | 47 KB | 64 KB |
| 100 | 157 KB | 212 KB |

**Limits:** 512 KB a career, 200 careers, 20 MB an account, names 60 characters, 60 players a season. At a limit nothing
already kept is dropped: the new part is refused, the tab says "Your diary is full. Remove a career to make room."
Removed careers don't count towards the 200 (they have their own limit of 1,000). A career that grows past a limit by
merging stays whole in this browser, and the tab says it is not in the account.

### Merging two devices

`mergeCareers(a, b)` gives the same answer in either order:
- `gone` and `life`: the later of each. While `gone > life` the result is the tombstone (section 6).
- A copy whose own `life` is below the merged `gone` was removed: its seasons and notes are dropped whole. Copies that
  were both brought back after the removal are joined like any others (C235).
- Seasons: every key of both. For one key: `res` the union (the same key twice: the smaller JSON text); `now` the later
  `g`, dropped once `res` has an entry; `up` and `pr` the one that is set, or the smaller text if they differ; `d` the
  earlier day; `ppl` the one with more goals found, then `done`, then the later `g`, then the smaller JSON text.
- `name` from the newer `seen` (the same time: the smaller text); `tips` the newer `at` each; a tombstone's `keys` the
  union.
- Notes: section 5.

**Older and newer pages.** `v` rises only when a field's meaning changes or a new one must survive an older page. A page
that meets a higher `v` shows what it knows, says "Reload the page to change this career", and never writes. The
functions of `diary.js` give such a record back unchanged, and merging refuses it: it is kept as it came, beside this
browser's own copy with its unsent notes, until the page is reloaded (C246). The server
gives any record back as it is stored, and refuses (409, `newer`) to put a lower `v` over a higher one, or a `v` above
its own (a server rolled back). This is what keeps a preview's records safe from the live site.

### Where it is kept

- **This browser:** IndexedDB, database `cm0102-diary`, version 1, store `careers`, key `<account id or 'guest'>/<career
  id>`, value `{ rec, etag, rev, sent }`; store `looked`, key `<account id or 'guest'>`, value `{ save name: { sig,
  careers: [{ id, tip }] } }` and the version the player chose for a career (this device's own, never sent). Not
  localStorage: it is about 5 MB for the whole page and the ledger is in it. `backgrounds.js` already uses IndexedDB in
  the page. If it cannot be opened, the diary works for the visit and the tab says it is not kept.
- Store `drafts`, key `<account id or 'guest'>/<career id>/<season key>`: the notes being written (section 5), this
  device's own, never sent.
- **One way to change a career** (C233). A look, the players' read, a sync and a note all change the same record. Each
  reads the stored record, merges its change into it and writes it back in **one IndexedDB transaction**, never from a
  copy it held across a wait, and adds 1 to `rev`. A PUT remembers the `rev` it sent; when it succeeds, only `etag` and
  `sent` (that `rev`) are set. The career still has something to send while `rev` is above `sent`. So a note written
  during a PUT goes up with the next one.
- **Gone from the cloud:** a career that has an `etag` here but isn't in the cloud's list (Cloud Saves ended and came
  back) goes up as new (`x-base-etag: none`).
- **An account made anew** (C238, C245): `/api/me` gives every signed-in account `since`, with or without Cloud Saves:
  the whole time in `created` of its record, not only the date. A browser keeps it with the account's diary from the
  diary's first write. **Before it shows or changes that diary** it compares the two. If they differ, the account was
  deleted and made again: the browser clears the account's careers, drafts and `looked` marks, so its saves are read
  again as new. `GET /api/careers` answers `since` too, and each sync compares it before it sends anything, for a page
  that was open all the while. So deleted careers and notes never come back up, and no note of the new account is
  written into the old one's diary. Without `since` in the answer nothing is cleared.
- **The cloud,** for an account with Cloud Saves: `careers/<sub>/<id>.json`, one object a career, so a note changes one
  small file. The routes:

| Route | Answer |
|---|---|
| `GET /api/careers` | `{ account, since, careers: [{ id, etag, size }] }` |
| `GET /api/careers/<id>` | `{ account, etag, career }` |
| `GET /api/careers?file=1` | All careers in one file, the player's own export from Account; also without Cloud Saves, as the other files (`exportOnly`) |
| `PUT /api/careers/<id>`, headers `x-cm`, `x-cm-account`, `x-base-etag` (`none` for a new one) | `{ etag }`; 409 `changed` or `newer`; 413 at a limit; 400 for what is not a career |

  All need a signed-in account. All but the export need Cloud Saves (`hasCloud`, 403 else), and a Club Legend while
  `career-diary` is early. `<id>` must match `/^[0-9a-f]{24}$/`. There is no DELETE: a removal is a PUT of the tombstone
  (section 6). After a PUT is written the server checks `hasAccount`, as `shares.mjs` does, and deletes the object if
  the account is gone (C237).
- **The switch** (the owner, 22 December 2026: everything stays on the preview until they say go, and the preview and the
  live site share one store). The server answers these routes only with `CM_DIARY_SYNC=on`. Without it, each answers 404
  `{ off: true }` and nothing is read or written. The page then asks once a visit, keeps the diary in this browser,
  and says so (`status().cloud` is `'unavailable'`). At the first visit after it is on, everything kept goes up once.
  Turned off again, what the account has stays there and here. The account's deletion works in either position.
- **A 409 `changed`:** the page reads the account's copy, merges it and sends again. A sync raises `rev` only if the merged
  career differs from the account's (file times alone don't count), so two devices don't answer each other for ever.
- **An error or no connection:** `status().cloud` is `'behind'`. Nothing asks again by itself: the next look, note or
  visit does.
- Guest and account diaries are never merged, as the ledger's (the owner's ask of 10 December 2026: on a shared browser
  the first account to sign in may be someone else's). After signing in, the account's diary reads the saves in the
  browser, so only notes and careers without a save stay behind with the guest. **Second step, before the feature opens
  to everyone:** a button "Bring in the careers of this browser".

## 2. When two saves are the same career

Names can't decide it: managers, clubs and saves can be renamed, and many players start twice at the same club. The
finished seasons can. No two games end a league with the same table.

**The mark of a season** = SHA-256 of this text, the first 32 hex characters: finish year, day, club id, league id,
place, then for each row of the league's final table, by place then club id: `club,p,w,d,l,gf,ga,pts`. The parts are
joined with `|`. Ids and numbers only, never a name. The career id = the first 24 hex characters of SHA-256 of `place +
'|' + mark of the first season`.

**Finding a save's career.** For each human place with a finished season: take the marks of all its seasons. If a known
career of that place has any of them, removed ones too, the save belongs to it (if several do, the one sharing the most
seasons, then the smaller id). Else it is a new career. The seasons are ordered by the date of the finish and linked by
`up`. A branch is two seasons with the same `up`, never just two seasons of the same year.

Two ids for one career are possible only if a save loses the manager's oldest finishes. I found no code that removes
them (`history_trim.c` cuts the clubs' records and the fixtures only). If S2 finds a save that does, the two are listed
as two careers; nothing joins them in this version.

| Case | What happens |
|---|---|
| The save is renamed, copied, downloaded and uploaded | Same marks: same career |
| Two saves of one career | Same career, each season once |
| The player goes back to an older save and plays on | One career, shared seasons once, then two **versions**: each season that no other follows ends one. An old copy that ends earlier on the same path is not a version. Shown is the one whose save has the newest file time (`tips`), or the one the player chose, remembered on this device. A list under the name shows the others: "To 2003/04 at Leeds United, 3 seasons", and the save's name when it is here. Totals, milestones and hall count the version shown |
| Two careers, same manager name and first club | Two careers, from the first finished season on. The list shows the save's name to tell them apart |
| The manager changes clubs | Same career: the seasons follow the manager, not the club |
| Out of work, or a season left half-way | The game writes no finish for them. The gap shows "2007/08: no season finished at a club." No reason is given: the diary does not know it |
| Two leagues finished in one season | Moving from a league that ends in November to one that ends in May gives two finishes in one season. Both are kept, by date. `Career.seasons` keeps only the first, so Season review has no button on the second |
| Several human managers in a save | Each is a career of its own, because the page can't know which one the player is |
| A network game | The same. If two players both keep the save, each has both careers in their own diary |
| A new manager in a place that was cleared | A different first season, so a new career. The old one stays |
| A save from the PC game | Read like any other: its finished seasons come in, back to the first |
| Edited in Squad Hub | Same career. The seasons already kept do not change. A season not yet read is read as the save has it, edited or not: the page can't tell |
| The career's first season is still running | Not listed yet. The empty screen explains it |

**To check first on real saves (slice S2, before anything is stored for players):** a career saved in two different
later years gives the same marks for the same seasons, and so after Squad Hub edits and after a game update; and a save
made on the league's last day gives the mark it has a year later. I found nothing in the code that changes an old table
row, but had no real save of several seasons here to prove it. If the table is not stable, the mark changes, before
anything is stored for anyone, to finish year, day, club id, league id, place and the club's own row.

## 3. Long careers, big saves, an iPhone

**Measured** on 22 December in Node 22 with stand-in saves built to the sizes in
`docs/research/2026-12-07-save-size.md`. Not a real save, and not an iPhone: read them as proportions.

| What is read | 10 seasons, 448 MB save | 30 seasons, 510 MB save |
|---|---|---|
| Today: the light read after each save (`openSeasons`) | 156 MB of memory, 0.75 s | 357 MB, 1.4 s |
| Today: Season review, one season | 619 MB, 6.1 s | not measured |
| **Diary, automatic look:** finishes, tables, cups, results | **31 MB, 1.1 s** | **15 MB, 3.1 s** |
| **Diary, on opening a career:** the players of all seasons | **59 MB, 4.4 s** | **181 MB, 15 s** |

The diary's two rows leave out the names of managers, clubs and players, which the prototype did not read. The prototype
found the same squads and the same number of matches as `career.js` on the 10-season save.

**How:** a new reader, `web/savepieces.js`, unpacks a part of the save 1 MB at a time and keeps only what it needs. No
part of the save is ever whole in memory, except the small index lists. It runs in a module worker
(`web/diaryworker.js`), so the page and the game keep moving; one worker, ended after each read. Without a worker it
runs in the page, giving way between pieces.

**When the page reads by itself** (C229; the reviewer confirmed that small pieces may be read beside the game under
these rules):
1. **The stored copy, never the engine's.** `storedFirst` (`saves.js`) runs before each read: a save still in the
   engine's memory would otherwise be copied whole. On an iPhone or iPad, a save that is not in the browser's storage
   after that is not read by itself; it waits for the next look.
2. **A save of the game comes first.** No look starts while `crumbs.saving()`. While one runs, the page asks four times
   a second, and ends the worker at once when a save begins. What was stored stays; the look starts again later.
3. **One queue** for the year ledger's looks and the diary's (`web/lookqueue.js`, used by `yearbook.js` and
   `diarybook.js`): never two at once, whatever the timers say. The diary's turn comes 45 s after the start and 45 s
   after a save, 5 s between two saves.
4. **An iPhone or iPad reads only the finishes, tables and league titles by itself.** Matches and cups are read with the
   players, after the button below. Until then the career shows its seasons and titles, and no cups, wins, draws or
   defeats. This changes only when a measurement on a real one is written down in `docs/research/`: a full-size save,
   the game running, through the page's own `readBlob`, the memory of the whole tab. One constant in `diarybook.js`.

A save not changed since its last read is skipped. For a changed one the look reads the finishes first, and goes on only
if there is a new season or one not settled.

**The year ledger's own look moves to the new reader** in a small slice of its own after S2 and S3 (branch
`claude/ledger-light-read`), so that it can be reviewed alone. It is today's heavier one: about 156 MB on the 448 MB
save, after each save, on iPhones too. `openLight` in `createYearLedger` takes another reader. What the ledger records
must not change: that slice compares both readers on the same saves. Done on top of the shared rules (point 29, branch
`claude/ledger-light-read-rules`): the worker reads the pieces, and `career.js` makes the seasons of them with its own code,
so that there is no second copy of what a season of the ledger is. 31,122 seasons of 51 real saves are the same.

**When the player opens a career,** the seasons show at once from what is kept. Then the players of the seasons that
have no `ppl`, or were read unsettled, are read (C231):
- **On a computer or an Android device:** by itself, with a bar and Stop.
- **On an iPhone or iPad with the game running:** only by a button. "Read this career's results and players? Save your
  game first: it can need a lot of memory." **Read them** / **Not now** (`ask.png`). Before Play, by itself.
- **Ten seasons at a time,** newest first; each part is stored before the next is read, so a Stop, a save or a closed
  tab loses nothing. Measured with the finished reader: three, ten or all thirty at once need the same memory (30 to
  50 MB), and each part costs one pass over the players' records, so ten is three times as fast as three.
- A save of the game ends this read as it ends a look; it goes on afterwards where it stopped.
- On such a phone the same button also reads the results that rule 4 above left out.

**How this was measured:** the scripts are in `docs/research/2026-12-22-career-diary-measure/`. They read a file in
Node, so they don't show the copy that rule 1 is about.

## 4. Honest gaps

- **A season never seen.** The save holds every finish of the manager's, so a season is missing only if it came after
  the last save the diary read. The career then simply ends there; the strip and list show nothing invented.
- **Facts not read yet:** "Open it once to keep its players too." on the list. If the save goes first: "The save went
  before the diary read this season's players."
- **Results gone.** Fixtures of years 51 or more back leave the save (`history_trim.c`). Such a season shows its place,
  the league title if it was won, and "Results and cups are no longer in the save". Career totals then say "in the 42
  seasons whose results are known".
- **Players gone.** At retirement the game empties a player's records (`PlayerStats::reset_player` 0x7c6650, called at
  0x7a59e0, and at 0x7abac0 for the new player in the place). So a season's squad can be incomplete. The test: *missing*
  = the club's league goals in the final table − the goals of the players found.

| Fact | Shown when | Else |
|---|---|---|
| Top scorer | Their goals are more than *missing*, and *missing* is not below 0 | "Top scorer: not certain, 38 of the 52 league goals found in the save" |
| Player of the season (at least 10 league games), biggest signing, biggest sale | *Missing* is 0 to 3 (own goals) | "not certain, some players of this season are no longer in the save" |

  The 3 is my call. *Missing* below 0 means other matches are among the League records: then nothing is certain. What
  stays undetected: a retired player without league goals. That can hide a goalkeeper from the hall of fame, so the hall
  always says which seasons were incomplete, and Season review keeps its own behaviour.
- **No fact at all** (nobody was bought): the line is left out, as Season review does.
- **Hidden values** are not read, kept or shown.

**Milestones** (shown in the season they happened, worked out for the version shown):
- First league title, first cup; 10th, 25th, 50th trophy.
- 100th, 250th, 500th, 1,000th win.
- 5, 10, 20 seasons in a row finished at one club.
- A win, cup or trophy milestone is shown only if every earlier season's results are known. Otherwise a wrong season
  could be named. The first title needs `champ` only.

**Hall of fame.** League games at the club, in the seasons the manager finished there. Five names each: most games, most
goals, best average rating (at least 30 league games; the average is all rating points divided by all games). Ties: more
games, then the name. A player is the same one when both the number in the stats list and the name match; a number alone
can pass to a newcomer. Below: "2001/02: some players had left the save before the diary read it, so they are not
counted here." for each season with *missing* above 3, and "2006/07: players not read yet." where that is so.

## 5. The player's note

- One a season, plain text, at most 500 characters (JavaScript string length, after trimming), line breaks kept, other
  control characters removed. Works for seasons whose save is gone.
- Shown as text only (Angular's own escaping; never as HTML), marked `data-raw` so it is never translated. Not in logs,
  reports or usage counts.
- **A note being written is a draft, kept as it is typed.** Closing asks nothing: a question can't protect it, because
  Chromium closes a dialog at the third Escape in a row whatever the page answers (the Angular foundation's design).
  - Each change goes to the store `drafts` in this browser: `{ t, at, base }`, `base` being the `at` of the note it
    began from (0: none). One write at a time, the newest text next; nothing waits for a pause in typing.
  - **It is never uploaded.** It is not in the career's record, so not in a sync, the export from Account, a picture, a
    report or a log.
  - **It becomes the note only at Save note.** One IndexedDB transaction writes the note and removes the draft, and the
    note goes up with the next sync. If the write fails, the draft stays and the screen says so.
  - **Offered again:** when the career is opened, a season with a draft shows the note's box open with the draft in it
    and "Not saved yet. Kept in this browser." The page doesn't scroll to it or give it the focus.
  - **Discard** (Cancel while nothing has changed) removes the draft. A draft that is the same as the note, or empty
    with no note, is removed by itself.
  - If the note has changed since (`base` is no longer its `at`: another device), the note is shown above the box. Save
    note replaces it, as the player saw both.
  - Two tabs of the page on one season: the last typed wins.
  - A draft goes with its career when that is removed, here or by a sync, and with the account's diary (Delete account,
    or `since`). At a change of account it stays under the account it was written in.
  - If IndexedDB can't be opened, the draft lasts for the visit only, and the line says "Not saved yet." alone.
- `t` text, `at` when saved (now, and at least 1 above the `at` it replaces, so a slow clock can't undo it), `p` the
  notes it replaced (the newest 50), each as its `at` and the first 8 hex of its text's SHA-256: with a clock that is
  ahead, two devices can give two texts the same time, and the time alone would drop one (C247). Two devices: a note that
  is in the other's `p` is simply older and goes. Else the later `at` wins, and if the texts differ the other goes into
  `alt` and is offered: "You also wrote this on another device, a little earlier" with **Use this one** and **Delete
  it**.
- Both buttons save the note anew, with the offered note in `p`. On a merge `p` is the union, and an `alt` that is in `p`
  is dropped, so a settled one never comes back. At most five are kept, each shown.
- An empty text deletes the note everywhere: `{ t: '', at, p }` stays, without the old text. It also settles every note
  in `alt`: they go into `p`.
- Two notes with the same `at`: the greater text wins, so both devices agree.
- Stays in this browser, and in the account with Cloud Saves. Never in a picture, a link or a share's text in this
  version. "Put my note in the picture" can come later, off unless the player turns it on.
- When a save branches, notes on shared seasons are shared.

## 6. Removing a career

⋯ on the row or in the career: **Remove from the diary**, then the question in `remove.png`.

- **Goes:** the seasons, names, players and notes of that career, all versions, in this browser and the cloud. Other
  devices drop it at their next sync. What is left is `{ v, id, place, life, gone, keys }`: the bare season keys, no
  name and no text, so that a look knows the career and leaves it alone. `cleanCareer` reduces every removed career to
  this, on the page and on the server, also when a device that was offline has read more since.
- `gone = max(now, life + 1)`: a removal always counts, also when the other device's clock is ahead (C234).
- **Stays:** the save, Season review, links and pictures already shared, the year ledger and the year story.
- **Bringing it back:** when a save here holds a removed career, the list ends with the link "Bring back a career…",
  which lists those saves. `life = max(now, gone + 1)` and the seasons are read again. An older copy on another device
  has a `life` below `gone`, so its notes don't come back. When a sync raises a career's `life`, that device drops the
  `looked` marks of the saves that hold it, so its next look reads their seasons again, also those the first device
  never had (C235). The notes are gone for good; the question says so.

**Deleting the account** erases `careers/<sub>/` at once with no backup, as the other files, and this browser's records
of that account. **When Cloud Saves end,** the cloud's careers wait two weeks after the email, then move to the 30-day
backup with the saves; the browser's copy stays. The email offers the export from Account, as for the other files.
Another browser that was signed in keeps its copy until the site's data is cleared there, or until the same person makes
an account again and signs in there (`since`, section 1). **Signing out** leaves the account's diary in the browser
under its id, shown only when that account signs in, as the year ledger.

## 7. The screens

All inside Saved games (`#saves`), tab **Careers** second, after Saves. The game's own words and the page's colours,
buttons and font. In `laptop/` and `iphone15/`:

| Picture | What it shows |
|---|---|
| `list.png` | The careers, last played first: manager, clubs with years, seasons, titles and cups, a strip of places, the save |
| `career.png` | One career: totals, Share, seasons newest first, with milestones and notes |
| `career-scrolled.png` | The same after scrolling: only the name and "← Careers" stay |
| `note.png` | Writing a note |
| `hall.png` | The hall of fame |
| `share.png` | The picture, Share, Save picture, Copy text, and the text that goes with it |
| `save-gone.png` | A career whose save is not on this device |
| `unsure.png` | Two versions of a career, facts that are not certain, a note written on two devices |
| `remove.png` | Removing a career |
| `empty.png` | No career yet |
| `loading.png` | Reading the players of a career for the first time |
| `ask.png` (iPhone only) | The question before results and players are read beside the running game |
| `error.png` | A save that can't be read, and an account that can't be reached; what is kept is still shown |
| `signed-out.png` | Signed out, once the feature is open to everyone |
| `locked-signed-in.png`, `locked-signed-out.png` | Not yet a Club Legend |

**The strip** is the career at a glance: one box a season with the place in it, the league's trophy for champions, a dash for a year
with no season finished, a small space where the club changes. It has a text for screen readers with every season. On a
phone it wraps. The mouse or a tap shows a box's season, league and place. A career that won its league every season has none: it
would be the same picture again and again.

**The first trophies** (the owner's wish of 23 December 2026) stand above the strip, in the list and in the career: the four most important
ones the career won, each once with how often, "×10", also for one won once. The order: the continent's top cup, the top league, the
world's club title, the national cup, then the rest; how often only breaks a tie. One row from 320 px on. All the others are in the
trophy cabinet. A tap shows the name and how often. In the list they are one sentence for a screen reader, in the career buttons.

**The trophies** (the owner's wish of 23 December 2026, `docs/shots/career-diary/built/trophies/`): what a season won is a row
of pictures instead of the gold words: the league's first, then the cups, the most important first. The mouse, the keyboard or a tap
shows the name in a bubble under it (the next tap, Escape or scrolling closes it); a screen reader has the names always. The titles and
cups in the totals open the trophy cabinet: each competition once, under its latest name, with how often it was won. Drawn by
us, no logos. Without the pictures' file the names are there in words, the place in the strip. The shared picture has them too:
beside the words with the number of titles and cups every competition won with how often, the most important first (the
cups only while the words have them), smaller when there are many; "+3" at the end counts the trophies that don't fit. In the
strip the league's for a season won; with every season won no strip, and the trophies large in its place. A link belongs to the picture as it is drawn: another cup, language or look, another link.

**Details the pictures don't show**
- **No class `tabs` inside the Careers panel:** Saved games' arrow keys answer to `#saves .tabs` (`savesTabKeys` in
  `loader.js`). The Seasons / Hall of fame row has a class of its own (`cd-views` in the mockups) and its own arrow
  keys.
- **The top of a career is kept low,** for the phone. The Saved games title, its tabs and Close stay exactly as today.
  Below them only one line is fixed: the manager's name and "← Careers". Clubs, strip, totals and the Seasons / Hall of
  fame row scroll away with the seasons. On a phone the totals are two lines of text instead of large numbers. **Share**
  (it opens the picture) and ⋯ sit in the Seasons / Hall of fame row; if a language needs more room they go to a line of
  their own. The save's name and what the matches count stand after the last season.
- Years of a club: from the first season's `y` to the year of the last season's finish (`fin`); a club managed twice is
  listed twice. More than three clubs: the last three and "and 2 more".
- Season names as Season review writes them (`seasonName` of `seasonrules.js`): `2006/07`, and `2006` for a league played
  within one calendar year (point 30 of "Rules found in real saves").
- **Season review** on a season opens today's Season review on that season (a small addition to `review.open`: an
  optional `{ manager, year }`; without it, as today). It shows only when a save on this device holds that very season
  (`looked`). If several do, the one last changed. While Season review is closed to the player, the button is not shown.
- **A season shows** what the pictures show: place, trophies, milestones, matches, top scorer, biggest signing, note.
  Player of the season, biggest sale, finals lost, biggest win and worst defeat are kept and not shown yet: once the
  save is gone, they could not be had later.
- Closing Season review comes back to the career at the same place.
- Focus goes to the heading when a view opens and back to the pressed button on return. Escape closes the dialog, as
  today; a browser Back does nothing new.
- The ⋯ of a career: Remove from the diary. Nothing else in this version.
- First opening of the tab with saves not looked at yet: "Reading your saves… 2 of 7", the careers appearing as they
  come.
- Deleting a save (Saves tab) stays as it is. My call: one added line in its question when the diary has the career,
  "Its career stays in Careers.", and only then.

**The picture,** 1200×675, in Season review's colours: years, number of seasons, manager, the last three clubs, titles
and cups (left out at none), the strip with years, wins, best scorer, cm0102.app. Up to 11 seasons: one row. More: two
rows of smaller boxes (`picture-long.png`), and without years from 40 on. More than 60: the last 60, ", the last 60 shown" beside the
number. A long name shrinks to fit, as in Season review. The wins and the cups are left out while
`totals.sure` is false: a season not read could hold one more cup, and a final played again one less. The league titles
always stay. A club managed twice is named once. The best scorer is left out unless certain: their goals must be more
than the second scorer's and all *missing* goals of the career together (C249: the second may have retired before one of
the seasons was read).

**Share** works as in Season review: a link with a preview through `/api/shares` for a signed-in account; signed out,
the picture and the text. The shared code moves from `review.js` to `web/sharing.js` with no change for the player. The
day's limit is one for both (30 new links). **Each kind keeps its own newest 100:** a shared career never pushes out a
season's link, nor a season a career's. `/api/shares` takes an optional `kind=career`, gated by `career-diary` instead
of `season-review`; anything else works as today.

How the server tells them apart: the owner's object (`shares/users/<sub>/<ms>-<id>`), empty for a season, holds the word
`career` for a career. Its size is in the store's list, so nothing more is read. The key stays as it is, so account
deletion finds both kinds, also on a live server that is older than the preview.

**That older server must not run beside this one for long** (found while it was built). It counts every object under the
account's prefix and keeps the newest 100 of all of them. With the key unchanged nothing can hide a career from it: with
60 shared careers, the 41st season shared on the live site removes the oldest career's link (tried with both versions on
one store). Under 100 links in all, nothing goes. So `web/shares.mjs` goes to the live site before careers can be shared
on the preview; it changes nothing there, as no page sends `kind=career` yet.

While `features.js` does not know `career-diary`, only a Club Legend can make a career's link. The page's log names a
shared career by its code: no name, and no link, because the link shows the name.

**Texts** (English; the build adds the nine others with the skill `web-languages`): as in the mockups. The shared text:
"🏆 2 titles and 4 cups in 8 seasons: Tom Hartley at Leeds United and Real Betis." and Season review's second line.
Without trophies: "8 seasons in Championship Manager 01/02: Tom Hartley at …".

## 8. First version, and what is cut

**In:** everything above.

**If the Angular foundation is not ready by then,** the date moves. S0 to S3 and S5 can go on without it. Building plain
screens first would be thrown away.

**Cut, and why it can wait**

| Cut | Why |
|---|---|
| Careers whose save was gone before the diary (from the year ledger) | The ledger keeps them. It can't tell two careers with one name apart, so they need their own "from the year story" look |
| Bringing a guest's careers into an account | Only Club Legends, who are signed in, have the feature now. Needed before it opens to everyone |
| The note in the picture; a title for a career | Extras; nothing is lost by waiting |
| Season review on the new reader | It would cut its memory from about 620 MB to 60 on a big save. Worth doing next, apart from this |
| Reading a career's players at the moment its save is deleted | Would slow down Delete. The "Open it once" line covers it |

**If the time to 25 December runs short,** drop from the end: first S5 (picture and share), then the hall of fame page.
The data for both is kept from the first day. Never drop: the deletion code (S0), the marks check (S2), the honest
rules.

## 9. How it is built

New key in `web/features.js`: `{ key: 'career-diary', name: 'Career diary', title: 'Careers', where: 'careers', line:
'Every career you play here, kept also when its save is gone.' }`, Club Legends first, 14 days **from the live deploy**
(C232). **Locked** means locked: no look, no request, no record (my call). Nothing is lost by that: when it opens, every
save still there is read back to its first season.

**The 14 days must not start on the preview** (C232). The first server that knows a new key writes its day into
`early/features.json`, and the preview shares the store with the live site. The deletion session handles this on the
server. A step of the live release in any case: after the deploy, read the day of `career-diary` on the admin page,
Early access tab. It must be the live day + 14 (live on 2 January: 16 January 2027); set it there if it isn't.

| Slice | Files | Its checks | After |
|---|---|---|---|
| **S0. Deletion first, on the live site before the preview** | `web/cloud.mjs` (`dropCloudFiles`, its backup and restore lists), `web/cloudend.mjs` (`filesOf` counts the careers that are not tombstones), `web/christmas.mjs` (its own `filesOf`), `keptOf` in `cloud.mjs` (Account's list, with the export), `web/drawmail.js` (`cloudEndMail` names them), their texts in ten languages; `deletionSteps` in `web/server.mjs`: `careers/<sub>/` is emptied once more after the account's record is gone | Unit: account deleted, Cloud Saves ended, backup restored, each with careers; a Christmas account whose only file is a career gets the Christmas email; tombstones alone send no email and are deleted at the second look, as a year ledger alone; **a second end of Cloud Saves** (deleted, a member again, ended again) sends the email and deletes again: the `cloudend` record goes whenever the account has Cloud Saves, `deleted` or not (C236) | - |
| **S1. The record** | `web/diary.js` (imports only `createSha256` of `sha256.js`, which is self-contained: marks, id, `cleanCareer`, `mergeCareers`, versions, totals, milestones, hall, the certain/not certain rules) | Unit: each row of section 2, merge in both orders and three devices, an offline device after a removal, a replayed cup final, notes (edited twice, deleted, settled), limits, a higher `v`; two devices with clocks an hour apart, removing and bringing back (C234); the same answer in either order also when `up`, `pr` or a note's `at` clash | - |
| **S2. The reader** | `web/savepieces.js`, `web/diaryworker.js`, `web/test/career-fake.mjs` (more seasons); first `Career.trophies` in `web/career.js` (C230) | Unit: equal to `career.js` on the stand-in career for every season (but for two finishes in one season); a cut-off save fails cleanly; the two trophy cases of section 1; a table with a gap (C239). A real save by hand: the marks, trophies not placed, the table rule over every league, memory of each read, an iPhone. `review-check.mjs` | - |
| **S3. Keeping and syncing** | `web/diarybook.js` (IndexedDB, looks, sync, `accountGate`), `web/lookqueue.js`, `web/yearbook.js` (the queue, the new reader), `web/careers.mjs` (the route), `web/cloud.mjs` (calls it; `since` in `/api/me`) | Unit: looks, account changes mid-way, 409, offline, no IndexedDB; the route's gates and limits; a draft: kept without a pause, never in a PUT or the export, gone with Save note, Discard, a removal; a note during a PUT, a note during a look, a career gone from the cloud (C233); a save of the game during a look, a save not in the browser's storage, never two looks at once (C229); a career brought back on one device while the other has later seasons (C235); an account deleted during a PUT, and one made anew (C237, C238); **an account made anew without Cloud Saves:** cleared at once, then notes written, then Cloud Saves: the notes stay; made anew on the same day; `looked` marks and drafts cleared too (C245); the ledger records the same with both readers | S1; S2's interface |
| **S4. The screens** | The Angular part, where that session puts it; styles from the page's tokens | Component checks as that session says; every state of section 7 at both sizes | S1; the Angular foundation |
| **S5. Picture and share** | `web/sharing.js` (from `review.js`), `web/diarycard.js` (the picture), `web/shares.mjs` (`kind`) | `review-check.mjs` unchanged and green; unit for the texts; `shares.test.js`: 101 careers leave 100 careers and every season, and the other way round; 30 a day for both together; an account's deletion takes both; the picture at 1, 11, 32 and 61 seasons | S1 |
| **S6. Joined up** | `web/index.html` (tab, panel), `web/loader.js`, `web/review.js` (`open` target), `web/saves.js` (the line at Delete), `web/features.js`, `PAGE_FILES` in `web/server.mjs`, ten languages, `web/README.md`, `GLOSSARY.md` (Career diary, Careers), `web/privacy.html`, `web/test/careers-check.mjs` in the CI matrix | Below | All |

**Side by side:** S0, S1 and S2 at once; then S3, S4 and S5 at once; then S6. `loader.js`, `index.html` and the language
tables are touched only in S6 (and the email's texts in S0).

**`careers-check.mjs`, the check that shows the feature on screen:** a Club Legend sees the tab, the badge, a career,
its season and the hall of fame; below Club Legend and signed out the locked line and **no request to `/api/careers`**;
open to all: no badge. Then: text typed in a note and not saved is there again after three Escapes and after a reload,
and no request held it; a saved note survives a reload and shows `<b>` as text; the arrow keys in Seasons / Hall of fame
don't change the Saved games tab; a career stays when its save is deleted; removal survives a new look; Season review
opens on the right season; both sizes without sideways scrolling. Also run: `page-check`, `review-check`,
`userfiles-check`, `cloud-check`, `early-check`, `i18n-check`, `screens.mjs` for de, nl and fr, `npm test`. Seven tabs
in one row must fit in ten languages, or wrap as they do now on a phone.

**The interface between the page and the Angular part** (S3 and S4 can be built apart against it; settled 22 December
2026, the shapes in full under "What the screens get"):

```js
mountCareers(host, { diary, t, tn, language, onLanguage, access, signIn, joining, openReview, share, toast })
// -> { show(), hide(), destroy() }   nothing is asked before closing: a note being written is already kept (section 5)
// openReview({ save, place, year, club, half }); share (S5): { draw(canvas, career), text(career), send(career, { still, onLink }), save(career), copy(career) }
//   = createCareerShare({ log, toast }) of diarycard.js. still(): the player still sees this picture, else a link that comes
//   late is not used; onLink(url): write text(career) again, it has the link now
// diary (diarybook.js). Everything that answers at once answers from what is kept; after await diary.ready.
diary.ids()                                   // [id], last played first
diary.row(id)                                 // what the list shows of one, worked out when asked
diary.list()                                  // [row], last played first: every id's row
diary.career(id, tip?)                        // the career, or null (removed, or another account's)
diary.choose(id, tip)                         // the version to show, remembered on this device
diary.mustAsk()                               // true on an iPhone or iPad with the game running: show the button, don't call
                                              //   readPeople by itself
diary.readPeople(id, tip?, { onProgress, signal })  // -> { read, stopped }; onProgress(0..1); throws { why } (below)
                                              //   results and players, ten seasons at a time, each part kept
diary.setDraft(id, seasonKey, text)           // at every change of the box; null: discarded. career() has it as the season's draft
diary.setNote(id, seasonKey, text)            // '' deletes it; a promise, resolved when it is kept and the draft gone
diary.dropAlt(id, seasonKey, { id, use })     // id: which of note.others; use: take its text, else drop it
diary.remove(id); diary.removed()             // [{ id, saves: [name] }] removed careers that a save here still has
diary.bringBack(id)                           // a promise, resolved when its save has been read again
diary.toRead(id, tip?)                        // -> how many seasons a read would look for; 0: nothing to ask for
diary.status()                                // { kept: true|false, since, reading: null|{ done, of }, errors: [{ save, why }],
                                              //   looking: null|{ done, of }: the looks at the saves, also those still to start;
                                              //     "No careers yet" only while it is null
                                              //   cloud: 'on' | 'behind' (since: when it last failed) | 'off' (signed out, or no
                                              //     Cloud Saves) | 'unavailable' (the server's switch is off),
                                              //   full: null|'career'|'careers'|'account' }
// why, a code and never a text: 'saving' (the game is saving: again later), 'unreadable' (this save), 'newer' (a newer page
// wrote this career: reload), 'gone' (the career or season is no longer here), 'notKept' (this browser did not write it), 'noRoom' (its storage is full;
// a draft stays). i18n-strings.mjs reads every key: '…' in web/*.js as a text, so codes have another name.
diary.onChange(fn)                            // -> stop()

// The joining up (S6, loader.js):
createDiary({ FS, dir, log, saving, phone, running, allowed, channel: new BroadcastChannel('cm0102-diary') })
diary.setAccount(id|null, { cloud, since })   // once /api/me has answered, and at each change of account or level. Nothing is
                                              //   shown, looked at or written before the first call
diary.soon()                                  // at the start and after each save: a look 45 s later
diary.refresh(); diary.sync()                 // a look now; the account's copy now
diary.forget()                                // Delete account: the page holds and writes nothing of it any more; eraseDiary erases it
diary.keepWhole(name)                         // before Delete of a save -> { state, n, seasons, waits } (diarybook.js)
```

**What the screens get**

```js
// row(id)
{ id, name, at, newer, clubs, strip, won, totals, versions, save, needsPeople, needsResults, early }
//   at: the file time of its newest save; newer: a record of a newer page ("Reload the page to change this career", no
//   note, no removal); versions: how many; save: the name of a save here that has it, or null; needsPeople: "Open it once";
//   needsResults: a season's results are not read either; early: [year] whose players no save here has before the summer
// career(): the row's id, name, at, newer, clubs, strip, won, totals, save, needsPeople, and
{ tip, versions: [{ tip, label, half, club, seasons, save, shown }], seasons, hall, best }
clubs:  [{ id, name, from, to }]
won:    [{ id, name, league, n }]   // each competition won, once, under its latest name; league: as its champion
strip:  [{ year, label, half, comp, pos, champions, moved } | { year, label, gap: true }]   // oldest first; moved: the club changed here
totals: { seasons, known, sure, titles, cups, wins, draws, losses, gf, ga }   // known: seasons whose results are known;
                                 //   sure: all of them, each to its last day (else say what is counted, and no wins in the picture)
seasons: [season | { gap: true, year, label }]                             // newest first
season = { key, year, label, half, fin, early, club: { id, name }, comp: { id, name }, pos,
  champions,                       // true or false (`champ`)
  league: { p, w, d, l, gf, ga, pts } | null,
  results: { value: { w, d, l, gf, ga, over, cups: [{ id, name }], lost: [{ id, name }], biggestWin, worstDefeat } }
         | { none: true } | { unread: true },    // none: no longer in the save; over: false while the season's last days run
    // Beside value, again: true: these may not be the last word (read before the season was over, or a newer save has not
    // been read for its ending). Show them with "may have changed since"; readPeople reads them again.
  topScorer:      { value: { name, games, goals, rating, mom } } | { unsure: 'goals', found, of } | { unread: true } | null,
  playerOfSeason: the same,        // of may be null: how many goals there were is not known either
  signing: { value: { name, fee, from } } | …, sale: { value: { name, fee, to } } | …,     // null: there was none
  milestones: [{ kind: 'title' } | { kind: 'cup' } | { kind: 'trophies', n } | { kind: 'wins', n } | { kind: 'years', n, club }],
  note: { text, at, others: [{ id, text, at }] } | null,       // text '' with others: deleted here, written elsewhere
  draft: { t, stale, lost } | null,  // a note being written; stale: the note has changed since it was begun; lost: 'full' or
                                   //   'failed' when the browser did not write it, else absent
  save,                            // a save here that has this season, or null: then unread facts went with the save
  review: { save, place, year, club, half } | null }       // what openReview takes; each half has its own; null: no Season review button
hall: { games, goals, rating: [{ name, club, games, goals, rating }], early: [year], incomplete: [year], unread: [year] }
best: { name, goals } | null       // the career's best scorer, null while not certain
```

If the account changes during an edit, the screen closes the career; the draft stays under that account. `access()` is
the page's `featureAccess('career-diary')`. `diary` gives facts and keys, never finished sentences: the screen makes the
texts with `t` and `tn`. The Angular files are loaded at the first `show()`; if they can't be loaded, the panel says
"This page could not be loaded. Try again." with a button.

**For the Angular session:** `web/test/i18n-strings.mjs` finds texts by scanning `web/*.js`. It must also see those in
Angular's templates, or they'd stay English without a failing check.

### Privacy text (the owner sees it again before the live site)

A new part after "Your year card":

> **Your careers**
>
> The Careers page in Saved games keeps a diary of the careers in your saved games: the manager's name, clubs,
> seasons, results, trophies and players, and the notes you write. If other people play in the same saved game, their
> careers are kept too, with the names they typed.
>
> The diary is kept in your browser. It stays there when you sign out, also on a shared computer. Clearing the site's
> data in the browser removes it, and the saved games in that browser too. If you have Cloud Saves, a copy is kept in
> your account, in the same storage as your cloud saves, so your devices show the same diary. The diary is not public.
> When you press Share, the picture and its text get a link, as with shared seasons. We keep your last 100 shared
> careers; they are deleted when you delete your account. Your notes are never in a picture or its text. A note you
> have not saved yet is kept only in this browser.
>
> When you remove a career, its names, seasons and notes are deleted from this browser and from your account, and from
> your other devices when they next connect. We keep only a code for the career and its seasons, without names, so
> that it doesn't come back by itself. Links you shared stay.
>
> When Cloud Saves end, the copy in your account is deleted with your cloud saves, after the same two weeks, and may
> stay in our backups for up to 30 days. The diary in your browser stays.

In "Cloud saves", after "your cloud saves, data sets and tactics": "and career diary". In "Deleting your data": "Delete
account removes your account, all of your cloud saves, **your career diary in the account** …" and, after "The saves in
your browser stay until you clear the site's data in the browser": "**The career diary is removed from the browser you
delete the account in. In other browsers it stays until you clear the site's data there.**" In "Shared seasons", "a
season (Season review)" becomes "a season or a career", and "your last 100 shared pictures" becomes "your last 100
shared seasons".

What makes these words true: section 6, `since` in section 1, S0's deletions. A check in S6 reads the page for them.

### My calls (Claude's, not the owner's; change any)

A fresh reader went through this document as its builder and asked 18 questions. The answers are worked in above. Those
that were a choice, with the earlier ones:

1. A store of its own, not the year ledger (Approaches).
2. A replayed cup final is kept beside the first one (Settled). A signing in those same days is not.
3. The version shown is the one whose save has the newest file time, or the player's choice on that device (section 2).
4. Both of two leagues finished in one season are kept, unlike Season review (section 2).
5. Two notes written apart are both kept until the player settles it (section 5). A note being written is a draft in
   this browser until Save note; closing asks nothing.
6. A removed career leaves codes without names, so that it stays removed (section 6).
7. After Cloud Saves end, the careers can still be downloaded from Account (section 1).
8. Facts the pictures don't show are kept for later (section 7).
9. 45 s after a save; "not certain" from 4 missing goals; ratings from 30 games; notes of 500 letters; the limits.
10. Locked players' careers are not recorded until the diary opens to them (section 9).
11. One added line in the question at Delete (section 7).
12. Without the Angular foundation the date moves; no plain screens first (section 8).

### Changed while it was built (22 December 2026)

Where the code, or a case the design had not thought of, asked for something else:

1. **The club's table row (`lg`) is the season's, not the results'.** It is in the mark, so it can't change, and it is
   there when the fixtures have gone: "38 of the 52 goals" can still be said for such a season.
2. **The last season of a changed save is always compared with what is kept.** The design read results only for a new or
   unsettled season. A cup final played again and saved in July would then have shown the first final's result for a year.
3. **Two leagues finished in one season at the same club** share the players' records: counted once in the hall of fame,
   and the season's own player facts are "not certain".

4. **Two leagues finished in one season at one club: no match is counted twice** (C248). The windows of the two seasons
   overlap (`windowOf`). The reader starts the later season where the earlier one's window ends, so each match and each
   trophy is in one season only.
5. **Results that may not be the last word say so** (C250): `again` beside the value. It is there for results read before
   the season was over, and when a newer save, or the season after, has not said which ending it follows (an iPhone's look
   doesn't read matches). `readPeople` then reads them again, `totals.sure` is false, and no win, cup or trophy milestone
   is given after such a season. Early results stay also when the matches have left the save since.
6. **A chosen version that is played on stays chosen.**
7. **The players are read ten seasons at a time, not three** (section 3): the memory does not depend on it.
8. **A player's League records of a season at the club are added up.** A player who left on loan and came back has two;
   `Career.people` lists that player twice. They count the play-offs, which the table does not, so every club of the play-offs would stay uncertain. `ppl.all` is the
   club's goals in all its matches of that league (the table's, when that has more: Japan's extra time), kept only when
   every match is in the save; the players are held against it. Not for a half: its players' records are of both.
9. **Second in one's own league is no lost final,** though `club_comp_history.dat` has it as one: the place says it.
10. **A trophy from before the game's first match is nobody's** (C262, found in real saves). A new game's database names the
    winners of the year it begins in. A row of the save's first year counts only when the club's run ended against the
    row's other finalist and no two other clubs played in that competition from 6 days before to 60 days after: that was
    the final, not a tie of the autumn against the same club. Else the row is the database's, left out and not named. And
    a season's own league never goes through the cup rule: a winter break of 70 days (Croatia) looks like the end of a run.
11. **A league with two tables a season** (Argentina: August to December, February to May). Found in a real save: both
    tables carry the season's first year in the clubs' rows, and both titles are rows of the year after. Read as one season,
    the December finish got May's title, and May's finish got December's table. Now each half is a season of its own, with
    its table, its matches and its title, as the original shows two finishes. Their players' records are the whole
    season's, so the diary treats them as it does two leagues in one season (point 3): counted once, never shown as certain,
    and not complete before the summer.
12. **A title that may be the database's waits for a sign.** The database names a winner of 2001 for Argentina's second
    division, from before the save's first match; the same club won the first half in December 2001 and would have been
    champions for good (a title is never taken back by a merge). So in the save's first season an autumn title counts only when it
    names the table's first two, or when the club played in that league before the summer (Japan plays its title off, and
    the winner of 2001 was eighth in the table).

**On real saves** (a disposable game played by the native engine, `real.mjs`): one career saved a year apart has the same
mark for the same season; one branched off from the first save shares that season and differs from the next one on; the
players' goals found are 61 of 62, 57 of 58 and 54 of 58; no trophy was left unplaced and no league table had a gap. Every
fact is the one `career.js` gives. Numbers in `docs/research/2026-12-22-career-diary-measure/README.md`. A second game with
six nations (England, Argentina, Norway, Italy, Finland, Japan), two seasons: every club read as if a manager had it, 658
seasons (`every.mjs`). No table has a gap, no trophy is unplaced, every league's title is at the right club and season, and no club has
fewer matches than its table says (88 have more: play-offs). Not seen in a real save yet: a change of club, two different
leagues in one season (both are in the unit tests), and an iPhone.

13. **Errors are codes,** `why`, not `{ key, vars }` (the interface above).
14. **The switch `CM_DIARY_SYNC`,** off until the owner says so (section 1).
15. **The first `since` a browser's diary sees is taken over,** not read as a difference: a diary kept before the page knew
    of `since` is not cleared.
16. **`diary.js` and `lookqueue.js` are in `PAGE_FILES` already:** the server imports the first, `yearbook.js` the second.
    S6 adds `diarybook.js`, `diarystore.js`, `savepieces.js` and `diaryworker.js`.
17. **A read of a save that gives no answer is ended after five minutes,** so the ledger's and the diary's next one can come.
18. **Until `features.js` knows `career-diary`,** the routes are a Club Legend's only, so that a server deployed before S6
    opens nothing to everyone.

18a. **A season whose finish the game never wrote** (C266, found in real saves). `League::check_complete` (0x689ad0) writes the
    managers' finishes (`add_league_finish_records` 0x86a070) only with the league's flag +0xe6 at 0. Croatia's three
    leagues begin a season with 1 (0x51497e, 0x515e80, 0x516f9e) and put it back only when no two neighbours of the table
    are level on points (0x514da8, 0x516238, 0x517358), so most seasons there have a final table and no finish. The reader
    takes such a season from the table, for Croatia's leagues only, when the manager's last job entry (kind 150,
    0x869aa0: 1 is taken) before April is that club's and none follows until the season's end. One who changes jobs in those
    weeks has a gap. Its finish has the last day of a season (169), the same in every save.
18b. **Players read too early** (C267). The game puts the players' records away in the summer. Until `ppl.done`, the view says
    `early` (a season, and the hall's years) and not `incomplete`, and `needsPeople` is true again once a save newer
    than that read is here, of the summer after the season or later (`wants[].from`; C271).
18c. **Two halves are one season** (C268): `half` on each (kept as `h`), `totals.seasons` counts them once, and the season's
    players stand on the second half, held against the goals of both. The first has none, also
    when it is alone in the career: the records go on to May, after the manager had left (C270).
18d. **A finish that is none** (found in a test game with the leagues that split). Poland's first division plays two groups of
    eight to November and two more to May (0x7c9450, 0x7c9b60). The game writes the finishes after the first two only
    (0x689b3d, 0x689b78): the place in the autumn's group. The reader drops it and takes the season from the final table,
    under the conditions of point 18a (C266). In any other league, a place of the autumn that the final table doesn't have
    gives no season. The leagues that split in the game's 2001/02 (Scotland, Finland) or by the Bosman Edition's runtime
    rules keep one table and finish once, at the end.
23. **Two phases as two halves.** Turkey's third level plays groups of ten to December, then a group of the best ten and five
    of eight. Both phases have a table and a finish, so they are read as two halves, and the title is the second one's. The
    rows of the groups of eight carry the first phase's results but count only their own 14 matches: the reader gives the
    matches of the results in the row, and counts the goals once.
24. **Brazil** (found in a test game). A state championship ends by May, and its table and title have that same year; every
    other league that ends in spring has the year before. So for Brazil's leagues a finish of spring 2002 is season 2002,
    named "2002", from January to June, and the national league of 2002 follows it. Read as elsewhere, the finish of 2002
    got the table of 2001. Some states (Bahia, Pernambuco) play two tables in one spring: two halves, in the order of the
    manager's finishes. A half without a match (Bahia's big clubs join only for the second) is no season. The state's and
    the national season share the players' records of the year, so neither names a top scorer (point 3).
25. **A title or cup of the first year, by its final** (C262, refined). The national title of Brazil comes from play-offs after
    the table: in the save's first year it counts when the club played more than the table's rounds and its last match was
    the final against the other club of the only title of that year. In a short cup the finalists' own semi-finals, days
    before, no longer hide the final. Two short cups of July 2001 are still left out (the German league cup, the FAI Super
    Cup): their other matches are too close to tell. That is a gap, never a wrong trophy.
26. **A finish before its table** (C276, found in real saves). The finish is written when the league's own table is complete
    (0x689b3d, 0x689b93). The final table goes into the club history only when every later stage is over too, and then the
    tables of all its stages in one go (`League::update_for_date` 0x6849aa to 0x6849fa, `Club_History::record_comp_season`
    0x442e80, its stages 0x44304a to 0x443073). So Argentina's finish of December has no table until May or June, and a
    league with play-offs has none until they are over. The mark is made from the table: read in between, the career came
    twice. Now such a season is not kept yet, nor any after it. When the league begins its new season its old table can't
    come any more: that is by 1 August (Argentina, 0x66791f), so a season still without one on 1 October is kept as it
    is (Poland's second division, in some games). In the first winter there may be no part `club league history.tmp`:
    that is no table yet, not a broken save. Other marks: Croatia's and Poland's seasons without a finish are made from
    the table itself, so they can't be early.
27. **A title dated the next year** (C278). A title's year in the competitions' history is that of the day it is written
    (`comp_util_add_history_record` 0x4afce0, the year at 0x4afd57 to 0x4afd62). A league writes it when it is over with all
    its stages, right after the final table (`League::update_for_date` 0x6847c0: the table at 0x6849fa, the title at
    0x684a8f). So each season with a table has one title, in the same order. Brazil's national league has play-offs after the
    table (0x42a950, 0x42a9e0; the title is the winner's of the last stage, 0x408eb0), and in some games they end around New
    Year: the title of 2002 then has 2003 on it. Both readers now pair the titles of a league of a calendar year with its
    seasons, from the last one back (`web/seasonrules.js`), when every season has its table and one of them no title of its
    own year. Two titles of one year (January and December): the club's own last league match tells which is the season's,
    and without that proof there is no title. A final on 1 January is the season's match, and the club's next season starts
    after it. Nothing is kept of the season before its table is in the save, so not before its title either (point 26).
    The other leagues of a calendar year (Finland, Japan, Norway, Russia, South Korea, Sweden, the USA) had each title in its
    own year, over three seasons of two test games; so had Brazil's in one of them. Argentina's two levels end in spring.
28. **The button "Season review" of a Brazilian season** (C279) goes along with the finish's league, as a club has two
    seasons in one year there, and Season review opens the one of that league. In other countries it stands only at a club's
    first finish of a year and at a second half, the ones that Season review shows.
29. **One set of rules for both readers.** `web/seasonrules.js` says what a season is: its year and days, the leagues with
    rules of their own (Croatia, Poland, Brazil), halves, Turkey's rows, the first season, and whose a title or a final is.
    `savepieces.js` and `career.js` read the save each its own way and ask it. What stays different, on purpose: a doubtful
    season (Poland's autumn finish without a final table) is left out of the diary and shown by Season review; a season
    without a table waits in the diary and is shown by Season review. Compared on 30 real saves, every manager as a person:
    no other difference in place, table, matches, titles and cups. Season review changes only in Brazil's leagues (a state
    championship had the table of the year before, or none, and a second finish of the year was missing) and for Turkey's
    third level (all matches of the row). A club's seasons of one year are numbered as they finish: `n` 2 and 3 have the
    ledger's keys "/2" and "/3". `was` on a season and `older` on a career tell how the page before showed them.
30. **One name for a season everywhere** (23 December 2026). A league played within one calendar year is called by that year:
    "2002" for Sweden's, both of Brazil's championships and every other such league, "2002/03" for the rest. So in Careers and
    its picture, Season review, its list and picture, the year story and its card. The finish says which it is, not the country
    (`oneYear`): one dated in the season's own first year ends such a season. Three finishes of the autumn do not: the first
    half of a league with two tables a season, Poland's autumn place, and in Argentina and Turkey a finish whose second table
    may still come (`open`, until the next summer; the diary keeps it as `u: 1` and drops it when the half is known). The
    running season has no finish yet: it is named as the last one at the club, else by the country's leagues (`SUMMER`), and in
    the spring by the year it runs in. The year ledger keeps `one: 1` with a season's facts, and the card's link `k: 1`; what an
    older page kept without it gets it at the next look or read, and is called "2002/03" until then. In 50 real saves (18,282
    seasons of every manager) no league is named both ways, and both readers agree.

**The screens (S4 and S6):**

19. **No `mountCareers`.** The Angular foundation came with its own way in: the screen is `careers` of `web/app/src/screens.ts`,
    opened in the tab's panel, and what it needs of the page is `page.careers` (`{ diary, share, openReview }`).
20. **The menus are Material's, the question before removing is the frame's** (`ask.ts`), a small window with the mockup's words,
    its button red. The career's two tabs are plain buttons with the page's look.
21. **Milestones are fixed texts** ("First league title", "100th win", "Ten seasons in a row at {club}"): a number put into one
    text can't be right in all ten languages.
22. **"Read before the season was over" goes before "may have changed since"** when both are true: it says more.
23. **"Top scorer: not certain" stands alone** when the club's goals are not known, or more were found than the table has.
24. **The hall of fame tells "not read yet" from "the save went before the diary read the players".** The first can still come.
25. **A note over 500 characters is never cut.** It says how many are too many, and Save note waits.
26. **Stop asks again:** the seasons read so far stay, and "Read them" comes back.
27. **Nobody known yet and no answer of the server:** the tab says that the careers show once the page knows whether the player is
    signed in. Offline later, it is the diary of the last visit's player (`cm0102-diary-who`). A second, empty diary would
    otherwise look like a loss.
28. **Delete of a save reads its career whole first** (C314, `keepWhole`), as opening it in Careers does, then asks. The
    question says what is true after that: "Its career stays in Careers." only when nothing goes; else that the last
    season's players come only in the summer, that seasons are not read yet ("open the career in Careers first": a phone
    with the game running reads nothing heavy by itself), or that the save could not be read. A season that another save
    here still has is not counted as lost. It waits 20 seconds at most, and not at all while the game saves. A finished
    season that waits for its final table (point 23, C276) is named too (`waits`): it goes with the save. The empty screen says that
    a career comes when the first season is over and its table is written.
29. **The list is drawn in steps:** five careers at once, the rest a few at a time, and a career's row is worked out when it is
    drawn (`ids()` and `row(id)` in place of `list()`), so that forty don't hold an iPhone up.
30. **On a phone the whole panel scrolls** in Careers, the tabs with it; the career's name and Close stay. While a note is typed
    the panel keeps to what is left above the on-screen keyboard, with Save note in view.
31. **The seven tabs of Saved games take two rows on a phone** (13 px, closer together, each still 44 px high and at least
    44 wide; 12 px in French, whose names are the longest), in all ten languages from 390 px, also in a wide font (DejaVu
    Sans) with letters a tenth wider. The row goes from edge to edge of the window for it. All stay in view: a row that
    scrolls sideways would hide the last ones.
32. **Delete account erases the diary's store itself** (C313, `eraseDiary` of `diarystore.js`), so also at the start box, in a
    tab beside the game and after a failed start. The other tab's diary goes back to before the first `setAccount` and
    writes nothing. What the browser could not erase is noted in `cm0102-diary-gone` and erased at the next visit.
33. **A draft the browser had no room for** has `lost` (C315): the box keeps the text, says that it is not kept, and why. A
    draft is cut at 20,000 characters, and the box takes no more than that.
34. **A career being brought back** is in no list until its first season is there (C316); when its save can't be read, it is
    removed again, with its seasons' codes, and stays under "Bring back a career".
35. **Players still to come** (C267): "The game adds this season's players to the save in the summer: open the career again
    then." in the season, the hall and the list, in place of "not certain" and "no longer in the save".
36. **A half has its name** (C268): "2001/02, first half". The players stand under "Both halves of the season:". Each half
    opens its own Season review; a save of the first winter doesn't know halves yet and shows December's as the season.
37. **While the saves are being read** no career says that its save is not on this device: that isn't known yet.
38. **The first opening is over its limit of 600 ms with many careers**: iPhone 15 emulated, the processor slowed four times,
    six visits each, middle value 640 ms with 41 careers (570 to 840) and 510 with 3 (396 to 641). Again: about 160 and 80 ms
    (limit 200). Longest stop 346 ms (limit 400). The orchestrator took this for the preview (23 December 2026).

### Still open (23 December 2026)

- Not tried: a real iPhone or iPad, a real screen reader, the phone's own share sheet. WebKit on a computer was.
- The first opening with forty careers is near its limit of 600 ms: middle values from 430 to 656 ms in different runs on the same
  machine (38 above). All it fetches is 94.4 of 125 kB. The screens' own limits are only the owner's to raise.
- The owner reads the privacy text once more before the main site. The translations are Claude's, not read by native speakers.
- `career-diary` opens to everyone 14 days after the deploy to the main site; the admin page changes the day.
- `claude/ledger-light-read-on-fixes`, when it is joined, needs its light read beside the look queue (`lookqueue.js`).

### Left to the builder

The inside of the worker's messages, the exact spacing on the screens, loading placeholders under half a second, file
splits inside a slice, names of functions not listed here.

## Found on the way (today's features, not part of this work)

1. **The year ledger mixes two careers** with the same manager name and first club, so the year story can miss seasons.
2. **The year ledger can keep a season too early:** facts read between the league's end and the cup final are never
   completed (`fill` skips a season that has its facts), so the year story can miss that cup.
3. **Season review of an old season can name the wrong top scorer,** because retired players are gone from the save.
4. **Season review needs about 620 MB** for a 448 MB save, and then works out every season for the year ledger in one go
   (`fillFrom`): 39 s in the measurement, during which the page stands still.
5. **Today's light read** takes about 156 MB on such a save after each save. S3 moves it to the new reader (section 3).
6. **Season review leaves out the second league** when a manager finished two in one season (`Career.seasons`).
7. **A trophy can be shown in the wrong season** (C230). Fixed in `career.js` at the start of S2.
8. **Season review of an Argentine season** shows the December finish only, and counts the matches from January to December,
   so from the second season on two different halves are added together (`Career.seasons` and `windowOf`).
9. **A year ledger can hold a cup nobody won:** until C264 the first season got the database's trophies of the year the game
   began. Season review leaves them out now; one that a ledger already has stays there, as a kept cup is only moved, never
   dropped. The orchestrator's call of 23 December 2026: leave it. How it could be dropped surely, **not built**:
   - Only in a whole read of the career's own save (the same mark; every league match of the season there), and only in the
     save's first season.
   - The save has a row of that competition in its first year (`databaseYear`) with the club in it, and no row with the club
     in the season's other year.
   - The club has no match in that competition in that year against the row's other finalist. This is the proof: whoever wins
     a final in the game has played it. `isFinal` saying no is not enough: a match of two other clubs soon after a real
     final gives the same answer.
   - With any of these missing (the save gone, matches missing) the cup stays.
   - How: `trophies` names such cups beside those it gives; `settle` takes them out as it takes a moved one, without a season
     to move to, and puts the name in `v`, so that an older page's copy does not bring it back. `v` has won cups only: a lost
     final would come back from an older page and be dropped again at the next whole read, so either `v` learns them or they
     stay.
   - Tests it needs: a real cup of the first autumn stays, also with another tie soon after its final; the same cup won in
     spring stays; beside the page of 22 December it settles.
   - A picture or a year story already shared keeps the cup.

1 to 3 and 6 are read from the code, 4 and 5 measured on stand-in saves; 9 was seen in real saves (the review's C264).
