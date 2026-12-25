# Cloud saves on demand: the plan

A plan only. Nothing is built. Read from main `b9fa1f49`, 25 December 2026. Sketch: [sketch.html](sketch.html) (pictures: `computer.png`, `phone.png`).

**The feature.** Today a device with Cloud Saves downloads every save it lacks at the start. Instead, a save comes to a device when it is
played there. Saved games still lists them all; one that is only in the cloud says "In the cloud, not on this device" with its size. "Remove from this
device" gives the room back and leaves the cloud's copy. With a full disk, a save goes straight to the player's cloud.

**In short**

- I would take **way B** (section 2): the page's list and the game's own Load window both show every save, and choosing one gets it first.
- Nothing leaves a device by itself. A player who has all saves on the device today keeps them there.
- The engine must not be able to download by accident. Two screens of the game read inside saves without being asked: Restore Last Saved
  Game looks into the newest, Choose Season into **every** one. Built the easy way, opening Choose Season would download all 30.
- The real price is not room, it is copies. Today each device is an accidental backup. After this the cloud can hold the only copy, so
  deletion, the end of Membership and account deletion need the safeguards of section 5 **before** any player gets it.
- About seven parts, each reviewed alone. The first half of the full-disk part (the upload goes to the cloud) can come early, on its own.

## 1. What expects a save to be on the device

The key choice: `listSaves(FS)` (`web/saves.js:213`) keeps meaning **the saves on this device**. A second call, `allSaves()`, adds those only
in the cloud. A reader nobody thought of then misses a save, instead of downloading 6 GB. Everything that should show them asks for
them by name.

**A press gets it first** (one function, `bringHere(name)`: progress, Cancel, then the action goes on):

| Where | Today | After |
|---|---|---|
| Play in Saved games | `web/play.js` `play()`; with a game in play the page restarts, and the wish lives 5 minutes (`play.js:8`, `:91`) | Get it first, **then** close the game in play, so the 5 minutes never matter and a failed download costs nothing |
| Continue (the icon's shortcut) | the newest save, `web/loader.js:901` | The newest of all; it says it must come first |
| The game's Load window, Restore Last Saved Game | the user folder | Section 3 |
| Season review | `web/review.js:187` reads the save | Get it first |
| Squad Hub with its Scout; Edit | `web/hub.js:128`; the copy before an edit `:301` | Get it first; an edited save goes up as today |
| Progress (two saves) and compare | `web/hub.js:466`, `:470`, `web/loader.js:2856` | Lists all; gets the one or two chosen |
| Add leagues | `web/loader.js:2839`, `web/leaguespart.js:70`, `:79` | Lists all; gets the chosen one |
| Resume or host an online career again | The engine takes the newest of the career's files (`src/recomp_rt/win/play.c`, `pick_file`), called from `web/reloadpause.js:102`, `web/onlineui.js:457`, `:1062` | The page gets that newest file before it asks the engine. Joining, and hosting a game in play, need no other save |
| Download | `web/saves.js:646` | Straight from the cloud to a file, with no room needed in the browser (`downloadCloudSave`, `web/account.js:101`, exists) |
| Download for the PC game | reads the save | Get it first |
| Download all | zips what is here, in parts (`web/saves.js:928`, `zipParts` `:163`) | Includes those in the cloud, with the size to download shown first. One not reached is named, as unreadable ones are today |

**Readers in the background. They must skip a save that is not here, and never get it:**

| Where | Today | After |
|---|---|---|
| Career diary | looks at each save 45 s after the start (`web/diarybook.js:218`, `:140`) and drops its marks for names it does not see (`:223`) | Skips; careers stay, and the account has them too. A save that comes later is read then |
| Year ledger | reads each new save (`web/yearbook.js:119`) | Skips; the account's ledger has what other devices saw |
| Season review's dimmed button | reads each unknown save when the list is drawn (`web/saves.js:880`, `web/review.js:216`) | Skips. A save never seen here shows the button undimmed; the press gets it and may say "no finished season yet" |
| "Your 2026 in CM" | reads all saves (`web/loader.js:1411`, `web/yearcard.js:554`) | Offers "Count the {n} saves in your cloud too ({size})", one after the other |

**What counts or keeps saves:**

- **"NOT saved in this browser"** (`web/notkept.js`, `web/loader.js:1968`) and **gonesaves** use the saves here only. A save the player removed from the
  device is not "gone". After the browser wiped its storage, the card's "coming back" becomes "still in your cloud: each comes when you play it",
  also in the line `web/saves.js:692`.
- **Room** (`web/saves.js:189`) and the statistics count only what is here.
- **Older copies** are never in the cloud. Remove from this device leaves them and says how many. `holds()` (`web/account.js:837`) already protects them.
- **Auto Save files** stay on the device by rule (`staysHere`, `web/account.js:653`), so they have no Remove from this device.
- **An uploaded file's name** (`web/saves.js:508`) must treat the cloud's names as taken, or an upload could go over a save it does not see.
- **Error reports**: a save in the cloud is already open to support through the account (`reportSave`, `web/cloud.mjs`); the report names it, and nothing is fetched.
- **Moving to another address** (`web/move.js`) carries only what is stored here. The rest is in the account and shows at the new address after sign-in.

**The installed app without internet.** The page opens from its copy (`web/sw.js`), but `/api/me` gives nothing (`fetchMe`, `web/account.js:38`), so the sync does
not start (`web/loader.js:1043`) and the page does not know the cloud's list. The last list is therefore kept on the device per account, and
sign-out removes it. Offline such a save is shown with "Needs the internet"; those on the device play as ever.

## 2. The ways, compared

| | A: page only | **B: page and the game's Load window** | C: only a Remove button |
|---|---|---|---|
| Saved games lists all | yes | yes | yes |
| The game's own Load window lists all | **no**: only what is here | yes | no, once removed |
| First start downloads | nothing | nothing | everything, as today |
| Engine change | none | small (section 3) | none |
| Something taken away | yes: saves missing in the Load window | no | the same, but by the player's own press |
| Size | about 4 parts | about 7 parts | about 2 parts |

**I would take B.** A breaks the rule that nothing players have is taken away: on a new device the Load window would be empty. C does not solve
the first start. A's work is the first half of B, so B can stop there on the preview if the engine part disappoints. A fourth way, reading only the
needed pieces from the cloud, does not work: a save is stored as one gzip file, which cannot be opened in the middle.

## 3. The game's Load window

**Can it list a save that is not here, with its size?** Yes, in both engines. The list takes name, size and time from the file system
(`src/recomp_rt/win/files.c:1365`, `:1401`), and the vault already makes files that are only a name, a size and a source: `gameFile`
(`web/vault.js:862`). Such a file is no record of the vault, so its rounds neither store nor delete it.

**Can it be fetched when the game opens it?** Technically yes. Under JSPI a wait has no limit. Under Asyncify the 30 s `WAIT_LIMIT` is only for
waits on the browser's own storage; a download has no limit (`web/vault.js:409-420`). So 200 MB would not hit it.

**But I would not do it at open**, for three reasons:

1. **It ends the game when it fails.** A load that fails from Setup Game ends in a box and `exit(-1)` (0x81c60f..0x81c67d, cited in
   `src/recomp_rt/win/save_last.c`, its head comment). A lost connection or a Cancel would close the game.
2. **Opens nobody asked for.** Restore Last Saved Game reads the season part of the newest save each time Setup Game is drawn (`save_last.c:62`,
   `season.c:669`), and that part lies past the header. Choose Season reads the same part of **every** save when it opens (`season_screen.c:237-253`, called at `:1140`).
3. **Half a file is worse than none.** With only the head of the save here, the season part looks damaged, so Restore Last Saved Game would
   silently take an **older** save.

**Instead:** an open of a save that is not here fails at once and is logged. The engine asks the page first, at four places:

| Place | Change |
|---|---|
| The list's test of a file (`check_saved_game_file` 0x838e10: 12 bytes, form 1 to 4, archive id 0x16) | A save in the cloud passes; the server checked it when it came (`checkSave`, `web/cloud.mjs`) |
| Ok in the Load dialog (0x58ff80, already wrapped in `src/recomp_rt/win/options_screen.c:1272`) | After the choice, before the screen that loads: the engine waits in short sleeps, as online play does (`src/recomp_rt/host/net_web.c:357`), while the page downloads and shows progress. Cancel or failure is the same as the dialog's Cancel. One place serves Restore Saved Game and Restore Network Game |
| Restore Last Saved Game (`save_last.c`) | The newest save counts without being read; the click gets it, then loads |
| Choose Season's marks (`season_screen.c:237`) | Uses the start year that the page knows; no read |

The page stays alive during these sleeps, so its progress box and Cancel work in both engines. For the start year, each upload sends it along as
a small note beside the save. Saves sent earlier have none until they are played once: their season has no mark until then.

**Not proved yet.** The original program and its translated code are not in this container. The addresses 0x838e10, 0x58ff80 and 0x81c4c0..0x81c67d come from
the repository's own notes (`docs/research/2026-12-02-saves-front-screen-0.8.0.md`, `docs/research/2026-10-17-season-save-part.md`), not from my reading. Part 0 reads them, and
answers: what exactly the dialog's Cancel leaves behind, what its Info button reads, and what the Save and Delete dialogs do with a name whose
file is not here.

**Without the vault** (`vaultMode`, `web/loader.js:2162`: an engine that cannot wait, or `?vault=0`) there are no such files. Those browsers keep today's way whole.

**The game writes over a save that is only in the cloud** (Save Game under that name): the player saw it in the list and the game asks as ever. The new save goes up with
"over", so the server keeps the earlier one 30 days (`keepReplaced`, `web/cloud.mjs`). **The game's own Delete** removes it from the list until the next
sync, as today, when a save deleted in the game comes back from the cloud.

## 4. How many stay, and today's players

- **Nothing is removed by itself**, on any device, in the first version. A save that came stays until the player removes it.
- **A save that is here and newer in the cloud comes at the start, as today** (`web/account.js`, `planSync`, "changed in the cloud, not here"). Marking it old
  instead would let a player go on from the older version without internet, and make two careers of one.
- **The number is used only for an offer.** When room is short (`lowOnSpace`, `web/saves.js`) or a download does not fit, the page names the saves not
  played lately and offers one press: "Remove 6 saves from this device (512 MB). They stay in your cloud." It leaves out the last **3** played on a phone or
  tablet, the last **10** on a computer. By count, not room: a player understands "the last 3", and browsers do not tell the room reliably.
- **Players with everything on the device today** see the same list, all marked as here. Only saves made elsewhere from then on wait in the cloud.
- **"Keep all my saves on this device"**, a tick at the foot of Saved games, gives today's way back for that device: for a player who plays without internet.
- **A save left in the cloud because its download closed the tab** exists already (`keepInCloud`, `web/account.js:93`, `:696`; "Get it here" in Account, `:968`). It becomes
  the same state in the same list, with its warning, and Account points to Saved games.

## 5. Losing nothing

**A copy may leave the device only when all of this holds**, checked at the press, inside the sync's own queue (`run`, `web/account.js`):

1. The cloud's list, read **now**, has the save under the ETag that this device recorded.
2. The SHA-256 of the bytes on this device, worked out **now**, is the cloud's. A save sent before December 2026 has none in the cloud: it is
   sent again first, then checked.
3. It is not in play, being written, sent, read or edited; not an Auto Save file; not "Not yet", "Goes up soon", "Only here", "Too large for the cloud", or unreadable.
4. The account has Cloud Saves now, with no end date set. With an end date the button says why it is off.

Any doubt, or no connection: it stays, and the page says so. The fingerprint in the cloud is the one the sending page gave, not one the store worked
out; the gzip's own checksum covers damage on the way.

| Case | What happens |
|---|---|
| A download breaks, or is cancelled | It is written in parts, the record last (`adoptStream`, `web/vault.js:539`): nothing half-written gets the name, and the save stays "In the cloud". The next try starts over; going on from the middle is a later step |
| No room for the download | Says so, with the offer of section 4. Nothing is removed without the press |
| Two devices, the save changed on the other | The download carries the version it is for (`downDirect`, `web/direct.js`); a newer one is taken instead. Both changed: today's rules, unchanged |
| Two tabs | Only one tab runs the game and the sync, as today |
| Remove from the cloud, on another device | Its button exists only where the save is on that device, so one copy always stays |
| **Delete, on another device** | Today a third device keeps its copy as "Only here" (`web/account.js:187`). After, there may be none. **Needed:** a deleted save stays 30 days in the account's backup, with "Bring back" in Saved games. Today the marker is kept, the save is not |
| **Membership ends** | Today every device has its copies. After, saves only in the cloud go for good two weeks later (`web/cloudend.mjs`). **Needed:** from the day an end date is known, Saved games says "{n} saves are only in your cloud. Get them on this device", with one press for all. In the two weeks reading still works without Cloud Saves (`readOnly`, `web/cloud.mjs:1987`), and the 30-day backup follows. The email already says to download |
| **Delete account** | The box says "The saves in this browser stay" (`web/account.js:1185`). It must first count the saves that are not here and offer to get them |
| Sign-out | Saves in the cloud leave the list (they are the account's); those here stay. The page says it, once, when there are any |
| Early access ends for an account (a Club Legend becomes a Squad Player before everyone's day) | Today's way returns: the missing saves come at the next start |
| Cloud full (30) | A save that is not in the cloud cannot leave the device. The same as today otherwise |
| No internet | Saves here play. The others say "Needs the internet" |

**The full disk.** Today a save the game makes on a full disk goes up from memory (`web/README.md`, "Saves the browser does not keep"), and an upload is simply refused (`web/saves.js:1191`).

- **An upload the storage refuses for room** (`whyNot`, `web/notkept.js:11`) goes from the player's file straight to the cloud, and is then "In the cloud". It
  needs Cloud Saves and a free place of the 30; otherwise today's message stays.
- **Playing it** with no room: into the tab's memory, as browsers without the vault do. It is gone with the tab. Limits to start from, to be measured: 500 MB on a
  computer, 100 MB on a phone.
- **A hole I found while reading, not tried:** packing for the upload writes a file on the same disk (`toDisk`, `web/disk.js`; `gzip`, `web/account.js:51`). When that write fails there is no second
  way, so on a truly full disk the save may not go up although the README says so. Part 6 tests this first. If it is so, it is a bug of today and worth its own small fix, whatever is decided here.
- **The words:** "Your disk is full. {name} is not in this browser: it is going to your cloud. You can go on playing; keep this page open until it says Saved to the cloud." After that: "{name} is in your cloud, not on this device." Without Cloud
  Saves, or before the cloud has it: today's card with Download. It never says "saved" before the cloud answered.

## 6. Numbers

Calculated, not measured on real lines: a save packs to 1/2.35 (measured 2.2 to 2.5, `docs/research/2026-12-07-save-size.md`). Unpacking and storing hardly counts on a computer: 200 MB took
0.9 s here in Chromium from a local server. A phone is not measured. Real sizes: England only 38 MB after one season, 82 after ten; every nation 131 MB and more.

**The wait at the first start of a new device, today** (at 10 / 50 Mbit/s), with the room it takes:

| Each save | 1 save | 10 saves | 30 saves |
|---|---|---|---|
| 0.3 MB | under 1 s; 0.3 MB | 1 s / under 1 s; 3 MB | 3 s / 1 s; 9 MB |
| 40 MB | 14 s / 3 s; 40 MB | 2.4 min / 29 s; 400 MB | 7 min / 1.4 min; 1.2 GB |
| 82 MB | 29 s / 6 s; 82 MB | 5 min / 1 min; 820 MB | 15 min / 3 min; 2.4 GB |
| 200 MB | 71 s / 14 s; 200 MB | 12 min / 2.4 min; 2 GB | 36 min / 7 min; 5.9 GB |

**After**, however many saves: no save at the start, only the list, and no room. The first Play waits for one save, the "1 save" column. The next
Play of that save waits for nothing. "Start without them" shows after 5 s today (`web/loader.js:2701`), but then those saves are missing.

## 7. Early access, texts, legal

- **Key:** `saves-on-demand` in `web/features.js`, not released at first, then Club Legends, then **everyone with Cloud Saves** (Squad Player and Club Legend). Without Cloud
  Saves nothing changes. The upload of the full-disk part has its own key, `full-disk-cloud`, so it can go out earlier.
- **Place:** Saved games only. No new bar button, window or tab.
- **Texts:** about 30 in ten languages (skill `web-languages`), with the English. The Account text "when the game starts, this browser gets the saves you made
  elsewhere" (`web/account.js:978`) changes for those who have the feature.
- **Privacy** (`web/privacy.html:37`, `:168`): the page keeps the names of cloud saves in the browser until sign-out, and deleted saves stay 30 days. The first needs a
  short sentence; the second is already covered by "Deleted cloud saves may stay in our backups for up to 30 days".
- **Terms** (`web/terms.html:56`, `:70`): "keep them the same on the devices where you sign in" and "the saves in your browsers stay" stay true, but the second needs "a save that is only in the cloud
  is not in your browser: get it before that day". Both texts are binding: the owner approves the exact words before a release.
- **GLOSSARY.md:** Cloud Saves, "the same on every device", gets "each comes when it is played".

## 8. The parts

Each is its own branch and review. Until part 5 is in, the key stays unreleased; the preview shows it to admins.

| Part | What | Risk | Checks |
|---|---|---|---|
| 0. Proof | Read 0x838e10, 0x58ff80, 0x81c4c0..0x81c67d and the network restore in the original; a throwaway build with one placeholder, on JSPI and Asyncify | none; it can change part 3 | Notes with addresses |
| 1. The list and the rule | `allSaves`, the kept list, `planSync` leaving saves in the cloud. Nothing to see | **high**: the sync | `cloudsync.test.js`, `cloudrace.test.js`, `savesvault.test.js`, cloud-check, vault-check; with the key off, the same jobs as today |
| 2. Saved games gets on demand | The rows, `bringHere`, progress and Cancel; every row of section 1 | medium | cloud-check, page-check, review-check, progress-check, careers-check, savesroom-check, online checks; a new `ondemand-check.mjs` that **counts downloads**: opening every window must make none |
| 3. The game's Load window | The four places of section 3, both engines | **high**: engine | `same-save-check`; the real game: list, get, cancel, line cut, Restore Last, Choose Season |
| 4. Remove from this device | The four conditions, the offer, the tick "Keep all" | **highest**: it deletes | A failing test per condition first; the tab closed at each step; another device writing meanwhile |
| 5. The safeguards | 30-day backup of Delete, end of Membership, Delete account, sign-out, no internet, Download all | **high** | `cloudend.test.js`, `cloudbackup.test.js`, careers-account-check, cloud-check |
| 6. The full disk | Upload to the cloud, memory, the words | medium | smalldisk-check, lowdisk-check, notkept-check, on a disk that is really full |
| 7. Release | README, texts, legal, release-check | low | early-check, release-check, i18n-check, screens; a day on the preview |

**The way back.** The key taken back on the admin page returns today's way at the next start: a save that is not here is simply "only in the cloud", and today's code downloads it
(`web/account.js:199`). No data has to be changed back. An engine without part 3 makes the page keep today's way. A player whose device has no room for all of them then meets "Start without
them", as now; so taking it back after months is safe for the saves but not pleasant.

**Only a real iPhone can show:** whether 200 and 450 MB come in without iOS closing the tab during a game; the same with the screen locked or the app left; what is left of the
room after Remove, and how soon; the engine's wait in Safari (Asyncify); the installed app without internet.

**Size, my estimate:** about 1,500 lines of page and server, 200 to 300 of C, 1,800 of checks, seven branches, two review rounds each for parts 1, 3, 4 and 5. A full run of the page's
checks is about half an hour, so for an agent the checks and reviews take most of the time, not the writing: roughly one working session per part. The days on the preview and a real iPhone decide the calendar.

## 9. For the owner to decide

1. **Does the game's own Load window list all saves too?** Yes. It costs an engine change, and without it saves would seem to be missing there.
2. **Does anything leave a device by itself?** No. Only by the player's press, or by one press on an offer when room is short.
3. **Do today's players get the new way at once, once it is open to them?** Yes, with one line that says so and the tick "Keep all my saves on this device". The careful choice is the tick on for devices already
   in use, but then those with full phones never notice it.
4. **Who has it after early access?** Everyone with Cloud Saves.
5. **May a deleted cloud save be kept 30 days, to be brought back?** Yes. Without it a wrong Delete is final on all devices. Today Delete takes even the kept versions with it
   at once (decided 23 December), so this changes a decision.
6. **Part of the full disk early?** Yes: an upload that finds no room goes to the cloud, with a message, and comes to the device when there is room. It is small and helps players now.
   Playing it from there needs parts 1 and 2.
7. **The sentences in Terms and Privacy:** yours to approve.

**What a player can no longer do.** It should be nothing, and nearly is. To be honest about the rest:

- **Without internet**, a save made on another device and never opened here cannot be played. Today it could, if the game had started online once since. The
  tick, or "Get it here" beforehand, gives that back.
- **The accidental copies on other devices** become fewer. Decision 5 and the rows on Membership and Delete account replace them.
- **Waiting moves** from the start to the first Play of a save.
- **Until a save has been here once:** Season review is not dimmed when there is nothing to show, "Your 2026 in CM" asks before it counts it, and Choose Season has no mark for one sent before the change.
