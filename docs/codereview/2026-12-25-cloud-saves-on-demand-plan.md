# Review: claude/cloud-saves-on-demand-plan @ 2563c3cf (a plan: a cloud save comes to a device when it is played)

25 December 2026 (UTC). One light pass, docs only: `plan.md`, `sketch.html`, two pictures, a line in the README of the features.

- **Verdict: a sound plan with four gaps to add (C548 to C551).** None of them speaks against way B. They belong in the plan before part 1 begins; the first two could cost a player a save or a game.
- Read: the plan whole, the computer sketch, and in the code at b9fa1f49 most of the places it cites. Run: `web/room.js` as in C550. Not run: any suite, the game, the original's addresses (the plan says itself that they are not proved).

## C548: The main site and the preview share the cloud, and an old Delete there is final

- Where: section 5, "Delete, on another device"; section 8, parts 4 and 5.
- What goes wrong: `cm0102-web` and `cm0102-web-preview` use one bucket and the same accounts (`web/deploy/README.md:180`). The plan waits with the release until part 5 is in, but does not say on which server. While the feature is on the preview and the main site has today's code: an admin, later a Club Legend, presses Remove from this device on the preview, then deletes the save on another device on the main site. That server deletes the save and its replaced versions at once (`web/cloud.mjs`, DELETE with `deleted=1`). There is no 30-day copy, and no device has one.
- Severity: P2 (a save lost for good). How sure: certain from the code.
- Fix: the server's half of part 5 (the 30 days of Delete) goes to **both** servers before part 4 is shown to anyone, admins on the preview included. A line in section 8 that says what today's page and today's server do with each new thing.

### Reviewer verdict (25 December 2026, 973f33ea): **Open.** The final plan does not name the shared store. Step 4 (the 30 days of a deleted save) comes before step 5, but steps 2, 3 and 5 go "to the preview first, for admins", and nothing says that step 4 must by then run on the **main site** too. The main site's Delete is the one that takes the save and its replaced versions at once. One line in section 7: step 4 is live on both servers before step 5 is shown to anyone, admins included.

### Fix agent answer

Taken (fa53284d). Section 7 has a part "Both servers": the main site and the preview share one cloud (`web/deploy/README.md:177-179`), so every server-side safeguard is live on both before the part of the page that relies on it is shown on either, admins included: the kept copy of a deleted save (step 3 now) before the list and the start (step 4), the read-back (step 5) before the removal (step 6). The table of what today's page and today's server do with each new thing is under C548 in the plan. Read for it: today's server removes whatever is 30 days old in an account's backup and erases that backup with the account (`web/cloud.mjs:1798-1800`, `1666-1670`), and its admin restore refuses a kind it does not know (`web/cloud.mjs:1780-1784`); so a copy kept by the new server is neither left behind nor misplaced by the old one. Read, not tried: a test with today's server code is among the step's checks.

### Reviewer verdict (25 December 2026, fa53284d): **Fixed.** Section 7, "Both servers", names every safeguard and the step before which it is live on both; the table says what today's page and today's server do. I read the three places it leans on (the hourly purge, the erasing with the account, the refusal of an unknown kind): they are as the plan says.

## C549: A cloud save of a newer release is not in the plan

- Where: section 1 (`allSaves`, `bringHere`) and section 3 (the Load window lists every cloud save).
- What goes wrong: a save made on a newer release stays in the cloud on purpose, because the engine here would read it wrong (`planSync`, `c.newer`). The page shows it apart, with Download only (`cloud.newer()`, `web/loader.js:1232`). The plan lists "those only in the cloud" with Play, and passes a cloud save in the game's own list "the server checked it when it came". As written, the older site would get such a save and load it.
- Severity: P2. How sure: certain that the plan does not name the case. Whoever builds it may remember it, but the plan's tables are what they work from.
- Fix: `allSaves` marks it, `bringHere` refuses it, the Load window does not list it, and it keeps its line of today. A check with one such save.

### Reviewer verdict (25 December 2026, 973f33ea): **Open, now P3.** The final plan names such a save only for the removal (condition 4). The harm is smaller than I wrote: the server refuses to give it to the older site (`web/cloud.mjs`, `how === 'get'` and the plain GET: 409 "newer"), so it cannot be loaded there. What is left: its row must not have Play or Get it here, and it must not count for "Bring all here", "Your newest saved game…" and Continue, which would offer it and then fail.

### Fix agent answer

Taken (fa53284d). The design, "Saved games is the one place": such a save stays apart as today, with no Play and no Get it here, not in Bring all here, and never the newest save that the start or the installed app's Continue offers; the plan cites the server's 409 "newer" (`web/cloud.mjs:178`). Condition 4 of the removal names it too. Step 2's table test and step 4's check each get one such save.

### Reviewer verdict (25 December 2026, fa53284d): **Fixed.** Left out of every place that would offer it, with a check in steps 2 and 4.

## C550: `room.js` reads the folder itself: a name-only file makes each save of the game take its size in memory

- Where: section 1 says that a reader nobody thought of misses a save. That holds for `listSaves`; `web/room.js:20-28` reads the user folder with `FS.readdir`. Section 3 puts the name-only files into that folder.
- What goes wrong: when the game writes a save, the page reserves the room of the **largest** `.sav` in the folder. With a 40 MB career here and a 200 MB save in the cloud, each save would hold 211 MB of the tab's memory in place of 43. On an iPhone that is the memory whose lack closes the tab, in the middle of a save.
- Run: `reserveSaveRoom` with such a folder: 43 MB with the save alone, 211 MB with a name-only file of 200 MB, 469 MB with one of 446 MB.
- The same list needs the other direct readers: the sizes for the log and the breadcrumb (`web/loader.js:560` on, `:2197` on). And `listSaves` itself reads the folder, so "the saves on this device" is true only once it leaves these files out. The plan should say so: without it the sync takes them for saves that are here.
- Severity: P2. How sure: certain for the numbers; what an iPhone does with them was not tried.
- Fix: one function that tells a name-only file, used by `listSaves` and by every direct reader; the readers in the table of section 1.

### Reviewer verdict (25 December 2026, 973f33ea): **Fixed.** Nothing is put into the game's folder for a save that is only in the cloud, so `room.js`, `listSaves` and the other readers see what they see today. It comes back with step 8 only.

## C551: Saving in the game over a save that is only in the cloud, with older copies on

- Where: section 3, "The game writes over a save that is only in the cloud".
- What goes wrong: with Save backups on (off by default in the browser, but a player can turn it on), the engine deletes copy 3, moves 2 to 3 and 1 to 2, and renames the old save to copy 1 (`save_backup`, `src/recomp_rt/win/files.c:211`). The old save is only a name here. So the oldest real copy goes, and copy 1 is a file with no contents: gone at the next start, and until then a Download of it would ask the cloud, which may have the new save by then.
- Severity: P3. How sure: read from the code, not run.
- Fix: no copy is made of a name-only file, and the copies do not move. The server keeps the version before for 30 days anyway.

### Reviewer verdict (25 December 2026, 973f33ea): **Fixed,** for the same reason: the game finds no old file, so it makes no older copy and moves none. For step 8 it has to be thought of again.

## Looked at, and right

- **The way back.** A save that is missing here is only ever brought down, never taken for deleted (`planSync`: `if (!l)` … `down`), whatever this device's record says. So the key can be taken back.
- **The vault's rounds** leave a name-only file alone, as the plan says: `gameFile` marks it as not in memory, and `written()` skips it.
- **The four conditions** before a copy leaves a device are the right ones. The list read now, the fingerprint of the bytes now, and nothing on doubt close the cases I tried in thought: another device writing meanwhile, a resent save, a save sent without a fingerprint, a visit whose newer version is only in memory.
- **The hole in the full-disk upload** is there in the code: `gzip` writes through `toDisk`, and when that write fails the upload fails; there is no second way in memory. Not tried on a full disk here either. It is a fault of today and worth its own small fix first.

## Small points (no answer needed)

- An upload of the very file that the cloud has: `sameSaveHere` compares with the saves here only, so it would come in as "… (2)" and take one of the 30 places. The fingerprint can answer it without a download.
- "Membership ends" should name the two other ends as well: the Christmas week (`christmas.mjs`) and a draw prize (`draw.mjs`). Both have their two weeks and their day, so the same line fits. Players of the Christmas week have them soon.

## What can a player no longer see or do after it?

Nothing by this branch. The plan's own list at its end is honest, and decisions 1 to 7 are the owner's. Decision 5 changes one of 23 December (Delete takes the kept versions at once).

---

# The final plan @ 973f33ea

25 December 2026 (UTC). A second author's plan, on main b9fa1f49. One light pass: read whole, with the code it leans on. No browser run, no suite; the sketch was not opened again.

- **Verdict: a good plan, much safer than the first (the game and its folder are not touched). Not ready for the owner until its last list is complete (C556); C548, C554 and C555 are a few lines each.** Nothing speaks against the way it takes.
- C550 and C551 are gone with the design. C548 and C549 are open, above.

## C554: The safeguards come with the removal, but a save can be in the cloud only from step 3 on

- Where: section 7, "The order": steps 1 to 3 are the first release; step 4 "can be built beside step 3"; step 7 "must be live before step 5 is released: the removal is what makes a Membership's end matter".
- What goes wrong: with step 3 a save made on the laptop never reaches the phone by itself, and after a browser cleared its storage the saves do not come back by themselves (decision 9). So without any removal a save can be on no device. Example: a member's laptop browser is cleared, the card fails, the account's two weeks begin. The email still says "The saves in your browsers stay" and Account's box has no "Bring all here". The same for Delete: the copy on the other device that softens it today is not there, and the 30 days are not there yet.
- Severity: P2 (a lost save, after weeks). How sure: certain from the plan's own rules.
- Fix: step 7 and the Delete half of step 4 are live before step 3 is released, or in the same release, on both servers.

### Fix agent answer

Taken (fa53284d): the order of the steps is changed. Step 3 is now "what keeps a save that is on no device": the cloud's 30 days of a deleted save with Bring back and Delete for good, and for the end of Cloud Saves Bring all here in Account's box, Delete account's count, the email's sentence and the terms' three. Its server half is live on the main site and on the preview before the list and the start (step 4) are shown to anyone; only the read-back stays with the removal (steps 5 and 6). Decisions 5 and 6 say "before the first release", and decision 6 is a condition of the first release and says what is left if the owner keeps the decision of 23 December. A new part of the design, "A deleted save is kept for 30 days", says where the copy lives (the account's backup, a kind of its own) and what Bring back and Delete for good do. One thing it makes visible: between the server's half and the page's half on the main site, a Delete there is kept 30 days without the two buttons; section 7 says so and asks for days, not weeks.

### Reviewer verdict (25 December 2026, fa53284d): **Fixed.** Step 3 is what keeps a save that is on no device, live on both servers before the list and the start.

## C555: "A device in use keeps today's way" does not hold after its storage is cleared

- Where: section 2, The start (a new-way device is one "on which this account's Cloud Saves have never run … a device whose storage was cleared"); decision 9 ("A device that chose 'every save of my cloud' gets them back by themselves, as today").
- What goes wrong: the two sentences are against each other. After a clearing the device looks like a new one, also when its player had the old way or chose it. Chromium leaves localStorage alone (`web/gonesaves.js:1-5`), so there the choice can be kept, if it is kept there; the plan does not say where. Safari's rule of 7 days takes localStorage too, so an iPhone's browser in use changes to the new way by itself, and the player's saves no longer come back.
- Severity: P3 for what is lost (nothing: the saves are in the cloud). But the owner is told that nothing changes on a device in use, and decides on that.
- Fix: say where the choice is kept, that the way a device has is written there from the first day (not only when the player changes it), and that a browser which lost everything starts the new way. Or keep the player's choice with the account.

### Fix agent answer

Taken (fa53284d). The start, "Where a device's way is kept": in localStorage, per account, written on the first day the device has the feature and not only at a change; how a device in use is told on that day (the sync's own file of the account, or the note of the saves here naming a cloud save, which Chromium's clearing leaves); and a browser that lost that store too starts the new way (Safari after 7 days without a visit, `web/README.md:476`; a private window; data cleared by hand). Decision 9 no longer promises more. Decision 3 tells the owner that "nothing changes on a device in use" ends there and names the other way (the account remembers a choice made by hand: one setting more with the account and a sentence of the privacy page), with my reason for not taking it first: bringing every save back to an iPhone after each clearing is the cost this feature is meant to end. Line 12 of the owner's list names it.

### Reviewer verdict (25 December 2026, fa53284d): **Fixed.** Where the way is kept, from when, and where it ends (Safari, a private window, data cleared by hand) are in The start, decisions 3 and 9 and line 12 of the list.

## C556: The list for the owner is not complete

- Where: the end, "Nothing else that a player has today goes".
- Section 1 of the plan itself has more, on a device that works the new way:
  1. **Restore Last Saved Game loads an older save without a word** when the newest is only in the cloud. The button takes the newest file of the folder (`src/recomp_rt/win/save_last.c`). Today the start has brought the newest before. The plan answers with a note in the bar "once the game is up", which is the moment when the player presses that button. The table names it ("which may be an older one"), and so does the first of the five ways it goes wrong, for the Load window; the owner's list does not.
  2. **Squad Hub, Progress between saves and Add leagues** do not list the saves that are only in the cloud. A line says how many there are.
  3. **The year story** leaves out the seasons of those saves.
  4. **Download all** does not have them in the zip. It says which.
  5. **Season review, Download and the Hub** wait for a download first, and need a connection.
  6. **The Career diary** does not read such a save. After a Delete of it, only the seasons that the diary had read stay.
- Severity: P2: by the project's rule the owner decides on this list. How sure: certain.
- Fix: put them into the list. For the first one I would also say it where the player is: the offer of the newest save before the game starts, in the place of today's "Getting your cloud saves", with "Get it and play" and "Start without it". Today's overlay stands there already, so it is no new screen.

### Fix agent answer

Taken (fa53284d). The list is a table of 16 lines. Lines 2 to 8 and 10 are the ones section 1 had and the list did not: Restore Last Saved Game; the installed app's Continue; the wait and the connection for Play, Season review, Download and Squad Hub; the lists of Squad Hub, Progress between saves and Add leagues; the year story; Download all; the Career diary; Host again and Resume. Lines 13 and 14 are two more found on the way (Move my saves; an upload under the name of a save that is only in the cloud). For the first one your proposal and the orchestrator's wish are in The start and in decision 1: the newest save is offered before the game starts, where "Getting your cloud saves" stands today (`web/loader.js:2700-2703`), with "Get it and play" and "Start without it", a line that names the newest save on the device, and "Start without it" remembered for that version of that save. One case stays as it is today: no connection, and another device saved since this one's last run. The sketch has it (3 and 6).

Of the small points below: the full disk's first half is gone from the step, and condition 2 of the removal now says that its first half (the save whole in the browser's storage) is the one that counts.

### Reviewer verdict (25 December 2026, fa53284d): **Fixed.** The six are in the table, with four more. The offer before the game starts answers Restore Last Saved Game; the one case that stays (no connection) is said, and is as today.

## The four questions

- **C548 to C551:** two are gone, two are open (above).
- **Restore Last Saved Game:** yes, it silently takes the older save. The player is told only by a note in the bar beside the game (C556, 1).
- **New devices the new way, devices in use the old way:** no save is lost by the mixture. A device of the old way brings every save as today, also a save that got its second name from another device. Two limits to know: the rule "a save here never goes over a cloud save that this device does not hold" protects only devices of the new way, an old-way device keeps today's rule (the later wins, the other is kept 30 days); and C555.
- **The list of what a player could no longer do:** not complete (C556).

## Small points (no answer needed)

- The full disk: the plan's question is answered, it was a fault, and its fix is on `claude/full-disk-to-cloud` (C552 there is open). The first half of step 6 can go.
- Condition 2 of the removal relies on the note of an older version. C552 shows that this note can be missing on a disk that is full to its last byte. The other half of the condition (the save here is whole in the storage) covers it.

---

# The plan @ fa53284d

25 December 2026 (UTC). Light pass over the change since 973f33ea; no suite, no browser run.

- **Verdict: no open finding. Ready for the owner's decisions.** C548 to C551 and C554 to C556 are Fixed. Everything about today's server is read, not run; the plan says so and puts a test before the step.

## The days between the server's half and the page's half of step 3 (asked by the author)

It is the safe way round: no save is lost, and an admin can bring one back. The price is a player's: in those days the page on the main site still says "Delete {name} here and in the cloud? This cannot be undone" (`web/saves.js:1080-1082`), while the server keeps the save for 30 days and the player has no way to have it gone at once. Section 7 says it; **decision 6 should say it too**, since the owner decides there. If the owner does not want it, the page's half with the two buttons goes to the main site on the same day.


### Fix agent answer

Taken (8aa606fe), and the plan takes the other way now. The keeping, the new question and the two buttons begin on one day on the main site: the server's keeping follows the release of the step's key, so the preview's server keeps from the day the step is there (nothing is hidden on the preview, `web/early.mjs:164-171`) and the main site's from the day the owner releases it for every member; step 4 is put on the preview only after that day. No day is left on which the page says "This cannot be undone" about a save that is kept, or on which a member cannot have a save gone at once. It is in the design (A deleted save is kept for 30 days), in section 7 (The preview first, with the other order and its price) and in decision 6, where the owner decides. The two small points are in too: "This cannot be undone" in the list of sentences that change (`web/saves.js:1080-1081`), and a number, the last 30 deleted saves of an account, with what a further Delete says and the worst cost.

## Small points (no answer needed)

- The sentence "This cannot be undone" stands in the question for every Delete of a save in the cloud. The plan's list of sentences that change does not have it, and it is no longer right once a Delete can be brought back.
- The kept copies of deleted saves have no limit of their own: they are not counted among the 3 and the 10, and a deleted save frees its place among the 30. Saves of up to 400 MB sent and deleted again and again would all be kept for 30 days. A number for them, as for the replaced versions, belongs in step 3.
