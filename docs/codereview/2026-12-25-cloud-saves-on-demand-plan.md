# Review: claude/cloud-saves-on-demand-plan @ 2563c3cf (a plan: a cloud save comes to a device when it is played)

25 December 2026 (UTC). One light pass, docs only: `plan.md`, `sketch.html`, two pictures, a line in the README of the features.

- **Verdict: a sound plan with four gaps to add (C548 to C551).** None of them speaks against way B. They belong in the plan before part 1 begins; the first two could cost a player a save or a game.
- Read: the plan whole, the computer sketch, and in the code at b9fa1f49 most of the places it cites. Run: `web/room.js` as in C550. Not run: any suite, the game, the original's addresses (the plan says itself that they are not proved).

## C548: The main site and the preview share the cloud, and an old Delete there is final

- Where: section 5, "Delete, on another device"; section 8, parts 4 and 5.
- What goes wrong: `cm0102-web` and `cm0102-web-preview` use one bucket and the same accounts (`web/deploy/README.md:180`). The plan waits with the release until part 5 is in, but does not say on which server. While the feature is on the preview and the main site has today's code: an admin, later a Club Legend, presses Remove from this device on the preview, then deletes the save on another device on the main site. That server deletes the save and its replaced versions at once (`web/cloud.mjs`, DELETE with `deleted=1`). There is no 30-day copy, and no device has one.
- Severity: P2 (a save lost for good). How sure: certain from the code.
- Fix: the server's half of part 5 (the 30 days of Delete) goes to **both** servers before part 4 is shown to anyone, admins on the preview included. A line in section 8 that says what today's page and today's server do with each new thing.

## C549: A cloud save of a newer release is not in the plan

- Where: section 1 (`allSaves`, `bringHere`) and section 3 (the Load window lists every cloud save).
- What goes wrong: a save made on a newer release stays in the cloud on purpose, because the engine here would read it wrong (`planSync`, `c.newer`). The page shows it apart, with Download only (`cloud.newer()`, `web/loader.js:1232`). The plan lists "those only in the cloud" with Play, and passes a cloud save in the game's own list "the server checked it when it came". As written, the older site would get such a save and load it.
- Severity: P2. How sure: certain that the plan does not name the case. Whoever builds it may remember it, but the plan's tables are what they work from.
- Fix: `allSaves` marks it, `bringHere` refuses it, the Load window does not list it, and it keeps its line of today. A check with one such save.

## C550: `room.js` reads the folder itself: a name-only file makes each save of the game take its size in memory

- Where: section 1 says that a reader nobody thought of misses a save. That holds for `listSaves`; `web/room.js:20-28` reads the user folder with `FS.readdir`. Section 3 puts the name-only files into that folder.
- What goes wrong: when the game writes a save, the page reserves the room of the **largest** `.sav` in the folder. With a 40 MB career here and a 200 MB save in the cloud, each save would hold 211 MB of the tab's memory in place of 43. On an iPhone that is the memory whose lack closes the tab, in the middle of a save.
- Run: `reserveSaveRoom` with such a folder: 43 MB with the save alone, 211 MB with a name-only file of 200 MB, 469 MB with one of 446 MB.
- The same list needs the other direct readers: the sizes for the log and the breadcrumb (`web/loader.js:560` on, `:2197` on). And `listSaves` itself reads the folder, so "the saves on this device" is true only once it leaves these files out. The plan should say so: without it the sync takes them for saves that are here.
- Severity: P2. How sure: certain for the numbers; what an iPhone does with them was not tried.
- Fix: one function that tells a name-only file, used by `listSaves` and by every direct reader; the readers in the table of section 1.

## C551: Saving in the game over a save that is only in the cloud, with older copies on

- Where: section 3, "The game writes over a save that is only in the cloud".
- What goes wrong: with Save backups on (off by default in the browser, but a player can turn it on), the engine deletes copy 3, moves 2 to 3 and 1 to 2, and renames the old save to copy 1 (`save_backup`, `src/recomp_rt/win/files.c:211`). The old save is only a name here. So the oldest real copy goes, and copy 1 is a file with no contents: gone at the next start, and until then a Download of it would ask the cloud, which may have the new save by then.
- Severity: P3. How sure: read from the code, not run.
- Fix: no copy is made of a name-only file, and the copies do not move. The server keeps the version before for 30 days anyway.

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
