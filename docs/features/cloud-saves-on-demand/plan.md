# Cloud Saves on demand: a save comes to the device when it is played

25 December 2026. **A plan, no code. Nothing here is built.** The owner asked for the plan and does not want the feature
built yet ("dont build cloud saves we talked earlier, just plan it as new feature"). Everything was read on
`origin/main` at `b9fa1f49`; every file and line below is of that commit. The sketch is [`sketch.html`](sketch.html)
beside this file: drawn for this plan, with invented names, no screen of the game.

Words are GLOSSARY.md's. Three more, for this plan only: **the device** is one browser on one computer or phone (the
installed app on an iPhone is a device of its own: its storage is not Safari's, `web/README.md:2776-2777`); **here** is
on the device; **a fetch** is one save coming from the cloud to the device.

## In short

- **Today** a device brings down every cloud save it does not have: before the game starts, and again in every later
  run (`web/account.js:199`, `web/loader.js:2700-2712`). Thirty saves of 200 MB are 2.6 GB to download and 6 GB of
  room, on every new browser, on every newly installed app, and each time the browser has cleared the site's storage.
- **The plan takes the second of three ways** (compared below): the page fetches a save before the game opens
  anything. Saved games lists every save of the cloud. One that is not here shows its size, and Play gets it first,
  with progress and a Cancel. On a device that works this way, the start downloads nothing that the device lacks. A
  save that is here stays here and is kept up to date as today. The first build touches neither the game's code nor
  the engine.
- **Remove from this device** is the player's own button, never a rule of the page. A copy leaves the device only after
  the server has read the cloud's copy back, unpacked all of it, and found the same bytes as the device has.
- **One thing gets smaller, and it is the owner's decision:** the game's own Load window lists the saves on the
  device, not those that are only in the cloud. The plan softens it: the newest save is offered before the game starts
  ("Get it and play", or "Start without it"), so the game opens no older one without the player being asked, and each
  device can choose "every save of my cloud", which is today's behaviour. My recommendation goes further (decision 3):
  a device in use keeps today's behaviour until its player chooses the new one, so that nothing changes there; a new
  device, where today's rule costs the most, starts the new way.
- **Reading for this plan found four ways to lose a save that today's "a copy on every device" hides.** The plan closes
  each: a new save under the name of a save that is only in the cloud; Delete, which today leaves the copies on the
  other devices; a Membership that ends, or an account that is deleted, while saves are only in the cloud; and a
  fingerprint in the cloud that nobody ever checked against the cloud's bytes. An account whose Cloud Saves have a day
  on which they end (the Christmas week, a prize, a cancelled Membership) keeps today's way.
- **What keeps a save that is on no device comes first.** From the first release on a save can be in the cloud and
  on no device. So the cloud's keeping of a deleted save for 30 days, and what the page, the email and the terms say
  when Cloud Saves end or an account is deleted, are live on the main site and on the preview before that release
  (step 3; reviews C548 and C554).
- **The branch's first plan and the two reviews** (the first plan is another session's, read after my own): what
  changed against it and why, and an answer to each finding (C548 to C551, C554 to C556), are two parts near the end.
- **Early access:** key `cloud-on-demand`, Club Legends first, then every account with Cloud Saves. A second key,
  `cloud-remove-here`, for the removal, so that it can be released later and taken back alone. The two safety parts
  (the kept copy of a deleted save, the full disk) are for every account at once, if the owner agrees (decision 7).
  Seven steps, each reviewed by itself. My estimate: three to four weeks of work.

## What is measured, what is read, what is only supposed

**Measured, once, in this session's cloud container** (4 CPUs, headless Chromium through Playwright, made-up data that
packs to 0.40 of its size; not a phone, not the real engine, not a real save):

| | 46 MB | 200 MB |
|---|---|---|
| packed size | 19.4 MB | 84.5 MB |
| packing it (gzip) | 0.43 s | 1.8 s |
| unpacking it and storing it in the browser's storage, in parts of 4 MB | 0.085 s | 0.36 s |
| reading its first part back | 4 ms | 4 ms |
| removing it again | 35 ms | 0.15 s |

After the removal the browser's own estimate of the room used was back to 73,728 bytes at once (a disk that was not
full). So on a computer the device's own work is small beside the download.

A second small run, same place (Chromium 159): the browser's own unpacking was given a packed file with a wrong check
sum, one with a wrong length, one with a single changed bit and one cut short. It refused all four with an error and
passed the whole one. Safari and Firefox were not tried.

Both scripts are scratch files of the session and are not in the repository; these lines are the method.

**Read in the code of this commit:** everything below that has a file and a line. Three helpers searched the
repository for me; every line of theirs that this plan cites was read again by me before it went in.

**Read on a web page:** Tigris's prices, `https://www.tigrisdata.com/pricing/`, on 25 December 2026.

**Read in this repository's research notes, not checked again:** the sizes of saves
(`docs/research/2026-12-07-save-size.md:1-30`), the speed of a fingerprint
(`docs/research/2026-12-06-cloud-save-copies.md:83-84`), and that a load reads a save in pieces of 4 MB
(`docs/research/2026-12-10-iphone-big-save-and-engine-fetch.md`).

**Not read: the original game's own functions.** There is no `cm0102.exe` in this container. What the plan says about
the game's Load window comes from this fork's runtime (`src/recomp_rt/win/`) and from research notes that name the
addresses: the window 0x58f500, the building of its list 0x58f7c0, the test of a listed file 0x838e10 and 0x9331c0, the
load 0x58ff80 and 0x82a9c0, the end of a failed load 0x81c53a to 0x81c67d. The first build does not rely on them,
because it does not touch the game. The later step that would (the game's window listing cloud saves, step 8) begins
with reading them, as CLAUDE.md asks.

**The branch's first plan and its review, read after my own.** Another session's plan was pushed to this branch
(commit `2563c3cf`) two minutes after this session began, and the reviewer had read it (C548 to C551,
`docs/codereview/2026-12-25-cloud-saves-on-demand-plan.md` on `claude/code-review`). I wrote this plan from the code
first and read both afterwards, as hints: every claim of theirs that this plan uses was checked in the code and
carries its file and line. What changed against the first plan, and why, is its own part near the end, with an
answer to each finding. The first plan's two pictures show its own design and are not kept beside this one.

**The second review, of this plan** (C554 to C556, with C548 and C549 left open; the same file, `4a767193`), and the
orchestrator's wish for Restore Last Saved Game. For the answers I read again: the start's overlay
(`loader.js:2695-2716`), how the game picks the newest save (`files.c:1421-1441`), the server's backup store, its
hourly job and Delete account (`cloud.mjs:1216-1238`, `1634-1670`, `1798-1812`), the server's refusal of a newer
release's save (`cloud.mjs:178`), the email at the end of Cloud Saves (`web/drawmail.js:156-160`), and the README on
what each browser clears (`web/README.md:379-383`, `473-477`). Nothing of it was tried: that a kept copy of a deleted
save is treated right by today's server is read from those lines, and a test must show it before the step goes out.

**Only supposed:** every speed on a phone; Safari's clearing after 7 days without a visit, which is the README's
sentence and was not tried here; whether Tigris lets a download run on after its link's 15 minutes; whether
Tigris answers a Range request; how long the server takes to read a save back (step 5); how many members there are,
how many saves they have and how large (the live site's admin and stores were not called); and that a fetch of 200 MB
made by the page behaves alike on both engines while a game runs. It is the path of today's downloads during play, but
nobody measured one that large on an iPhone.

## Today, from the code

- **The rule.** One function decides what a run of Cloud Saves does, `planSync` (`web/account.js:169-242`). For a save
  that the cloud has and the device has not: `if (!l) { jobs.push({ do: 'down', name, why: 'only in the cloud' });
  continue; }` (`account.js:199`). It has no condition: it holds at the start and in every later run.
- **The start waits for it.** Before the game runs, the page shows "Getting your cloud saves" and downloads every such
  save; "Start without them" appears after 5 seconds (`web/loader.js:2700-2712`, `web/README.md:925-926`). A later run
  (after each save of the game) brings the rest: the same line 199.
- **The one exception today.** A download that closed the tab (an iPhone out of memory) leaves that save "in the cloud
  on this device", so the next start does not try again; Account lists it with "Get it here" (`account.js:57`,
  `92-97`, `700`, `971-973`; `loader.js:3597-3599`). The note is kept by the save's name only, not by account.
- **A save that is here** goes up after each save of the game (`account.js:404-433`), comes down at the start when
  another device made a newer one (`account.js:230`), and when both changed the later save wins: the other is kept by
  the server for 30 days, or beside it as "… (other device)" (`account.js:239-242`, `562-582`;
  `web/cloud.mjs:1221-1260`).
- **What the cloud keeps.** Each save packed whole, with its size, time and fingerprint (`cloud.mjs:19-20`,
  `1028-1041`). At most 30 saves (`cloud.mjs:2119`), 400 MB packed and 1024 MB unpacked each (`cloud.mjs:50-51`). The
  browser sends and gets the file from the store itself, with a link that works for 15 minutes (`web/s3.mjs:185`,
  `web/direct.js:22-74`).
- **What the device keeps.** Saves, older copies and data sets are records of the browser's storage in parts of 4 MB
  (the vault, `web/vault.js:49`, `539-587`); the engine's folder holds a placeholder for each (`vault.js:489-498`), and
  the game's opens and reads are served from the record (`vault.js:680-710`).
- **Sizes.** England alone: 38 MB after a season, 82 MB after ten. Every nation: 131 MB at the first summer, about
  30 MB more each season. The owner's save after ten seasons: 448.5 MB
  (`docs/research/2026-12-07-save-size.md:1-30`). A save of 690 MB is about 300 MB packed (`web/README.md:930`): 0.43
  of its size.

## 1. Everything that today expects a save to be on the device

"Today" is what the code of this commit does when the save is in the cloud and not here (which today lasts only until
the next run brings it). "The plan" is what the first build does.

| What | Where it reads the save | Today, with the save not here | The plan |
|---|---|---|---|
| The game's own Load window (Restore Saved Game) | The window lists the folder; the test of each listed file reads its first 12 bytes (`src/recomp_rt/win/save_order.h:61-70`, `files.c:1412`; `docs/research/2026-10-17-season-save-part.md:45`) | Not listed | Unchanged: it lists what is here. The owner's decision 1. Later, step 8 |
| The start screen's "Restore Last Saved Game" | The newest saves of the folder, header and season part (`files.c:1425-1435`, `save_last.c:1-27`) | The newest save here, which may be an older one: the button would load it without a word | Before the game starts, the page offers the newest save of the cloud when it is not here: "Get it and play", or "Start without it" (below, The start). So the older one is never opened silently; after "Start without it" the button takes the newest save that is here, and the bar still says where the newest one is |
| Play in Saved games | `web/saves.js:996-1001`, then the game's own window with the name typed in (`src/recomp_rt/win/play.c:1-26`). With a game in play the page asks and restarts; the name waits over the reload, five minutes at most (`web/play.js:1-8`, `87-94`) | No row, no Play | The row is there; Play fetches first, then does what it does today |
| The game's Choose Season screen | When it opens it reads the season part of every save of the folder, to put a star on each season that has a saved game (`src/recomp_rt/win/season_screen.c:1-6`, `237-253`, `1137-1140`) | No star for that save | The star counts the saves on the device. A season whose only save is in the cloud has none there: small, and in the list for the owner |
| The installed app's Continue | The newest save of the folder (`web/loader.js:901`) | The newest save here | The newest of both, a save of a newer release left out; fetched first |
| Auto Save file and its list | Written by the engine beside the saves, `<name> (auto).sav`, listed in `auto_saves.txt` (`src/recomp_rt/win/auto_save.c:6`, `22`); never sent unless the cloud has that name (`account.js:294`) | Stays on the device | Untouched. It is never offered for removal: the cloud does not have it |
| Older copies (Save backups) | Made when a new save takes an old one's place, only when the old one is in the folder (`src/recomp_rt/win/files.c:190-217`). A copy of a save that the cloud holds stays (`saves.js:290-300`, `account.js:81`) | Stay | Stay. The question of "Remove from this device" names them and their size: they are on this device only, so taking them too is a deletion, and it says so. A save that comes back gets copies from then on |
| Season review | Reads the save when it opens (`web/review.js:187`, `web/career.js:92-96`); reads each listed save once to dim its button (`review.js:205-222`, `saves.js:880`) | No row | The button asks to get the save first. Careers shows what the diary kept, in words that are already there: "Its save is not on this device, so Season review can't open these seasons. This is what the diary kept." (`web/app/src/careers/career.ts:62`) |
| Careers (the Career diary) | Its own store, not the saves (`web/diarystore.js:1-4`). It reads the saves here in the background, 45 s after the start and after each save (`web/diarybook.js:26`, `140`), and reads a career whole before a Delete (`diarybook.js:655-660`, `saves.js:1090`) | The career stays: "Its save is not on this device. The diary keeps this career." (`web/app/src/careers/list.ts:58`) | The same. A Delete of a save that is not here cannot be read first: the question says that only the seasons the diary has read are kept |
| Squad Hub: Players, Scout, Planner, Injuries and bans | The list is the folder's (`web/hub.js:466`); the save is read when it opens (`hub.js:128`); the tabs use the save that is open (`hub.js:388`, `web/planner.js:9`). An edit first copies the save to "… (before edit)" (`hub.js:290-303`) | Not in the list | Not in the list; one line under it: "3 more saved games are in your cloud", which opens Saved games |
| Progress between saves | Every save and older copy of the folder (`loader.js:2855-2856`; `web/app/src/hub/hub-progress.ts:63`, `67`, `244-252`) | Compares what is here | The same, and a line names the saves of this career that are in the cloud |
| Download, Download for the PC game | Reads the save whole (`saves.js:647`, `1019`) | No row | From the cloud to a file, with the call that Account uses after Cloud Saves ended (`account.js:101`); it holds the whole save in memory, so on a phone a large one is fetched here first |
| Download all | Everything in the folder (`saves.js:598-617`, `928`). The text says "Download all makes one zip of everything here" (`saves.js:694`) | A save that is not here is not in the zip, and nothing says so | The result names the saves that are not in the zip because they are in the cloud, and offers "Bring all here" |
| Add leagues | Lists the folder when its screen opens, reads the newest save, then the chosen one whole (`web/app/src/leagues/leagues.ts:111`, `156`; `web/leaguespart.js:70`, `79`); the result is stored as a new save under a free name (`saves.js:507-508`) | Not in the list | Not in the list, one line as in Squad Hub. The free name also avoids the names of the cloud (below, A name is never used twice) |
| Online: hosting, Host again, Resume | The engine picks the newest of "<career> (online).sav", "<career>.sav" and the career's Auto Save file in the folder (`src/recomp_rt/win/play.c:150-180`); none there is code 9, "… did not open: neither … nor … is in your saves." (`web/onlineui.js:440-462`, `1044-1066`; `web/reloadpause.js:106`). The rows of My games come from the browser's own notes, not from the files (`web/online.js:129`, `971-972`) | Code 9. Or, worse, an older file that is here is loaded without a word, because the newer one is not | Before the engine is asked, the page looks at the cloud's list for those names and fetches the newer one first. A guest needs no save (`docs/research/2026-12-14-browser-online-play.md:13-15`) |
| The year story | Made from the saves of the folder (`loader.js:1411-1413`, `2818`; `web/yearbook.js:134`) | Not in the story | Not in the story; its screen says that it is made from the saves on this device |
| "Back from your cloud" (`web/gonesaves.js`) | A note of the saves that were here, kept where Chromium's clearing does not reach (`gonesaves.js:1-9`, `54`; `web/README.md:381-383`; `loader.js:1978-2012`). When none of them is there at a start, a card says that the browser deleted them, and "Still in your cloud, coming back: {names}" (`gonesaves.js:84-104`) | They all come back by themselves | The card names them and offers "Get them back" (one press); the newest is offered as at every start. The owner's decision 9 |
| Move my saves (to the new address) | Copies what the browser keeps at the old address, browser to browser, nothing through the server; the notes of Cloud Saves are not carried (`web/move.js:1-9`, `64`) | Every save is here, so every save moves | It moves what is here. A save that is not here belongs to the account and is a row at the new address after sign-in; the move's summary says so |
| Send to the developer | The save in play, known from what the game last read or wrote (`web/report.js:91-108`, `183-184`) | It is here: the game loaded it | Unchanged |
| Tactics and data sets | Their own files and their own runs (`web/tacticsync.js:55`, `web/datasets.js:197`). A save needs neither to load: "their saves hold their own data" (`web/setspanel.js:143-144`), and a research note says that a load reads its data from the save, not from the data set (`docs/research/2026-10-18-conference-league-object.md:11`, at 0x82abf2; not read again here) | - | Untouched: they come to every device as today |
| The room for a save being written | The largest save of the folder (`web/room.js:12-14`) | - | Unchanged: a save counts once it is here |
| A file the player uploads | Stored under a name that is free among the saves here (`saves.js:507-508`, `1170-1246`) | The name of a save that is only in the cloud counts as free | It no longer does |
| The installed app without a connection | `/api/me` gives no answer within 8 s, so the page does not know that the account has Cloud Saves and starts with what the folder holds (`account.js:38-45`, `loader.js:2696`; `web/sw.js:24`, `88`) | Every save is here already | Saves that are not here cannot be played without a connection. Saved games shows them from the list kept at the last run, greyed: "In your cloud. It needs a connection." Before a flight: "Bring all here", or the device's choice "every save of my cloud" |

## 2. The game's own Load window

**Can the vault's placeholders list a cloud save with its size?** Yes. A placeholder is an empty file of the engine's
folder that carries a size and a time (`web/vault.js:489-498`), and the game's list takes both from it. The cloud's
list has both for every save (`web/cloud.mjs:1028-1041`: `rawSize`, `saved`).

**Can the save be fetched when the game opens it, in both engines?** Yes. The game's open and read are wrapped
(`vault.js:680-710`): under JSPI as a function that may wait (`WebAssembly.Suspending`), under Asyncify by putting the
game's stack away and bringing it back (`vault.js:167-174`, `669`). Game files already come from the server this way
when the browser's cache lost them (`vault.js:862-871`, `web/retry.js:24`).

**Is the limit of 30 s in the way?** No. `WAIT_LIMIT` (`vault.js:63`) limits a wait for the browser's storage under
Asyncify only: "A download from the server has no limit (review C74: 195 MB on mobile data)" (`vault.js:410-414`), and
for a game file "a download from the server may take as long as it takes" (`retry.js:21-23`).

**What stands against it:**

1. **The window opens every save it lists.** The test of a listed file reads its first 12 bytes
   (`save_order.h:61-70`, `files.c:1412`), and Play opens that window each time (`play.c:1-26`). The start screen's
   "Restore Last Saved Game" opens the newest saves and reads their season part (`files.c:1425-1435`), and Choose
   Season reads the season part of every save of the folder when it opens (`season_screen.c:237-253`). With plain
   placeholders, opening either window would start a download of every save. Keeping the first bytes of every cloud
   save on the device does not help. The season part is not in them; a save whose season part cannot be read counts
   as damaged; and Restore Last Saved Game then skips it and takes the next newest, an older one, without a word
   (`save_last.c:58-64`, `files.c:1421-1441`, `src/recomp_rt/win/season.c:669`). So every reader itself must change:
   it must know a save that is not here, and not read it.
2. **A fetch that fails or is cancelled is a failed load.** The wrapper then answers "no such file" or a read error
   (`vault.js:694`, `705`); the runtime turns a failed read into a short one (`files.c:852-878`); and a save that does
   not load from this window ends the game: "After a save it cannot load, the game closes, as the original does"
   (`web/loader.js:3030-3038`, `save_last.c:16-22`; a player's report of it, `web/README.md:276-281`). A game in play
   with progress since its last save goes with it.
3. **The game stands still for the whole download.** Today the page shows nothing during a wait for a file (the
   `waiting` call there is for the engine's memory, `loader.js:2586`). There is no Cancel that does not end in point 2.
   Under Asyncify no call of the page into the engine can wait while the game sleeps (`vault.js:670-672`, `690`;
   `web/README.md:3258-3266`): that is seconds today and would be minutes.
4. **It changes the engine's runtime** (C code): an engine build, the same-save check, both engines, and the reading
   of the original first.

**Not proved, and what must be tried first.** Whether the game's own window can list a cloud save and get it safely
is not known: the original is not in this container, and nobody ran it. The branch's first plan names four places
where the engine would ask the page (the list's test, Ok in the window, Restore Last Saved Game, Choose Season's
marks). They are plausible and unproven. Before anyone builds on them, in this order:

1. **Read the original** at the addresses above: how the window builds its list and tests a file (0x58f7c0,
   0x838e10, 0x9331c0); what Ok does with the chosen name before the load begins, and whether a wait fits there
   (0x58ff80, 0x82a9c0); what its Cancel leaves behind; what else in that window reads a save (an Info line, the
   sizes, the dates); what Save and Delete in it do with a name that has no bytes here; and the end of a failed load
   (0x81c53a to 0x81c67d). A research note with the addresses, as CLAUDE.md asks.
2. **List every reader of the folder** in this fork, and say for each what it does with a name that has no bytes: the
   list and its test (`files.c:1365-1409`, `1412-1419`), the newest save (`files.c:1421-1441`), the season part
   (`season.c:269`, `669`; `season_screen.c:237-253`), the choice of a career's file for online play
   (`play.c:150-180`), the older copies (`files.c:190-217`), the Auto Save file, and on the page `web/room.js:19-28`,
   `loader.js:563-568`, `2197-2201`, `saves.js:201`, `602`, `web/redact.js:18`, `vault.js:746` (C550, C551 below).
3. **A throwaway build, never released,** with one name-only file in the folder, on JSPI and on Asyncify: does the
   window list it with its size and date; does opening Setup Game, the Load window or Choose Season touch it; Ok on
   it with a fetch that takes 10 seconds, 2 minutes and 10 minutes, with a Cancel, and with a line that is cut: what
   does the game show, and is it still alive after each?
4. **Under Asyncify in particular:** does the page stay awake (progress, Cancel) while the engine waits in short
   sleeps, as online play does (`src/recomp_rt/host/net_web.c:350-358`), and what happens to the page's other calls
   into the engine meanwhile (keys, options, Play), which cannot wait and would get an error
   (`web/README.md:3258-3266`)?
5. **The same-save check** for the changed runtime, and the two sizes that matter on a real iPhone: 200 MB and 450 MB.

Until 1 to 3 are done, the honest answer to "can the game's window do it in both engines" is: it can list, it can
wait, and nobody knows yet whether it can fail safely.

**What the player sees meanwhile, and if it fails,** in the way the plan takes instead: the fetch is the page's, before
the game is asked for anything. The row shows "Getting … 31 of 86 MB" with a Cancel, the bar shows the same, and a game
in play goes on underneath. If it fails, a message says why, and nothing was changed: no game closed, no save
replaced.

## Three ways, compared

| | A: the game fetches (placeholders in the engine's folder) | B: the page fetches before the game opens anything | C: only "Remove from this device" |
|---|---|---|---|
| What the player sees | Every cloud save in the game's own Load window; choosing one freezes the game until it has come | Every cloud save in Saved games with its size; Play gets it, with progress and Cancel. The game's own window lists what is here | Today's list and one more button; a removed save comes back by a button |
| The first start with 30 saves | Downloads nothing (once the first bytes of each are kept) | Downloads nothing | Downloads everything, as today |
| When a fetch fails | The game shows its error and closes; a game in play is lost | A message; the game is untouched | As B |
| What is changed | The engine's runtime, the vault's hooks, the server, the page | The page, the rules of `planSync`, two small calls of the server | The page |
| The two engines | To be proven on both; a wait of minutes is new on both | The path of today's downloads during play | As B |
| Needs the original read first | Yes, six places | No | No |
| Size | Large, and the riskiest | Medium | Small |

**The one to take: B, with C inside it.** B gives what the owner asked for (a save comes when it is played, the list
shows them all with their size, Play fetches with progress) without touching the game, and a failure costs nothing. C
alone does not help the first start, which is where today's rule hurts most. A's one advantage, the game's own window
showing everything, can come later in a safe form: the window lists the cloud's saves, and choosing one hands over to
the page's fetch instead of waiting inside the game (step 8, with its own decision).

## The design

### The words (sketch 1)

Today "In the cloud" is the mark of a save that is here and in the cloud (`saves.js:659`), and the small link "Remove"
beside it means "Remove from the cloud; it stays here" (`saves.js:824`). The new feature must not give the same words
the opposite meaning. The proposal (the owner's decision 4):

- **"In the cloud"** keeps its meaning: the cloud has this version. It stands on both kinds of row.
- A save that is not here says so beside it, with its size: **"Not on this device · 86 MB to get"**. Its name is
  dimmed.
- The two removals get their full names where they are pressed: **"Remove from the cloud"** (it stays here) and
  **"Remove from this device"** (it stays in the cloud).
- **"Get it here"** is the button that fetches without playing: the words Account uses today (`account.js:973`).

### Saved games is the one place (sketch 1)

- **Nothing of a save that is not here is put into the engine's folder:** no file, no name, no placeholder. The
  list of the folder (`saves.js:213`) keeps meaning the saves on this device, for every reader of it and for the
  readers that walk the folder themselves (`web/room.js:19-28`, which reserves memory for the largest save of the
  folder each time the game writes one). The rows that are not here come from the cloud's list, through a second
  call that only Saved games and the places named in section 1 use.
- **A cloud save made on a newer release** (on the preview) stays apart, as today: no row with Play, no "Get it
  here", not in "Bring all here", not the newest save that the start and Continue offer; its line with Download stays
  as it is (`account.js:180-183`, `292`, `639`, `833`; `loader.js:1231-1233`). The engine here would read it wrong,
  and the server refuses to give it to the older site anyway (409 "newer", `cloud.mjs:178`), so an offer of it would
  only fail.
- The rows are the saves of the folder (`saves.js:213`) and, new, the saves of the cloud that are not here. The cloud's
  list comes with every run already (`account.js:630-660`, `cloud.mjs:1998-2003`): no new call of the server.
- A row that is not here has Play, Get it here, and in ⋯ Season review, Download and Delete. Whatever needs the save
  asks once, with the size, and gets it first.
- The line above the list, today "Your saves are in this browser and in the cloud." (`saves.js:813`), counts both:
  "12 saved games: 4 on this device, 8 in your cloud."
- Under the list: the device's choice (below), "Bring all here (1.2 GB)", and the room line as today
  (`saves.js:183-197`).
- "Bring back" of a version that a later save replaced (`account.js:858-870`) brings it to the device too, as today:
  the player asked for that one.
- No second bar button and no Settings tab (CLAUDE.md, "one area, one window"; `web/README.md:4093-4099`). The bar's
  one cloud note (`loader.js:1113-1126`) gets one more state. Account keeps its texts; its list "Left in the cloud on
  this device" is the owner's decision 8.

### Play and Get it here: one fetch (sketch 2)

It is today's download (`account.js:494-531`) with five things added:

1. **Before it starts:** the size stands in the row and in the one question that Play asks. If the browser says
   there is less room than the save needs (`saves.js:183-197`), the page says so first and offers Make room.
2. **While it comes:** progress in the row and in the bar, from the call that the storing already has for it
   (`vault.js:539`, `onBytes`; today's download does not pass one, `saves.js:432`), and a Cancel. The save is unpacked
   as it comes and stored in parts of 4 MB, never whole in memory (`vault.js:533-537`).
3. **When it ends:** the length must be the cloud's. The packed stream carries its own check sum and length, and the
   browser's unpacking refuses a stream that does not match them (measured in Chromium, above; Safari and Firefox are
   tried in step 1). Only then the record is written, last (`vault.js:575-584`), and the row becomes a save that is
   here. Play then goes on as today (`saves.js:996-1001`). With a game in play, Play asks and restarts the page, and
   the save's name waits over the reload for five minutes at most (`web/play.js:1-8`, `87-94`): so the question and
   the restart come after the fetch. A download never has to fit into those five minutes, and a fetch that fails has
   closed no game.
4. **When it breaks:** the parts that came are dropped at once (`vault.js:568-573`), a version that was here is still
   here, and the message says which it was: no connection, no room, or the cloud's copy changed while it came (the
   download is tied to one version and asks again up to three times, `direct.js:46-74`).
5. **When the browser closes the tab during it:** the step is noted before it starts, as today (`loader.js:2708`). The
   next start says "{name} did not come: the browser closed the tab while it came" and fetches nothing by itself. This
   replaces the by-name note of today (`account.js:57`).

The page does this, not the game: nothing of the engine waits, on either engine.

### The start (sketch 3)

- The run at the start plans as today, but a save that the cloud has and the device has not gets no download: it is a
  row. A save that is here and newer in the cloud comes down as today (`account.js:230`): the owner's decision 2.
- The overlay "Getting your cloud saves" (`loader.js:2700`) shows only when there is something to get, and names it
  with its size.
- **The newest save is offered before the game starts.** When the newest save of all is in the cloud and not here, the
  start shows it where "Getting your cloud saves" stands today (`loader.js:2700-2703`), so it is no new screen: "Your
  newest saved game, Tarnwick 2031, is in your cloud." with "Get it and play (86 MB)" and "Start without it". A line
  under it names the newest save that is on the device and its day, so that "Start without it" is a choice made
  knowing what the game will then open. The first button fetches the save with progress and opens it, as Play does.
  After the second the game starts as today, and the bar's cloud note keeps saying where the newest one is, with the
  same button. Without this, the game's own button "Restore Last Saved Game" would open the newest save that is here,
  an older one, without a word (`save_last.c:58-64`): the note in the bar alone comes at the moment when the player
  presses that button. The installed app's Continue offers the same (`loader.js:901`). A save of a newer release is
  never the one offered. Without a connection the offer is made from the list of the last run and says "It needs a
  connection."; a save that another device made since that run is not known then, as it is not today. "Start without
  it" is remembered for that version of that save, so a player with one career on the computer and another on the
  phone is not asked at every start: the start asks again when the cloud's newest save is another one, or a newer
  version of it.
- **The device's choice**, in Saved games: "On this device: only the saves I play here" (new) or "every save of my
  cloud" (today's behaviour, exactly: the rule of line 199). It is kept per device. A player who wants every save in
  the game's own Load window, or plays without a connection, chooses the second.
- **Which devices start the new way** (the owner's decision 3; this is my recommendation): a device on which this
  account's Cloud Saves have never run starts with "only the saves I play here": a new browser, a newly installed
  app. A device in use starts with "every save of my cloud", so nothing changes on it until its player chooses; when
  room is short there, the page offers the change with Make room.
- **Where a device's way is kept.** In the browser's own small store that Chromium leaves alone when it clears a
  site's storage (the one that holds the note of the saves here, `gonesaves.js:1-9`), per account, and written on the
  first day the device has the feature, not only when the player changes it. On that day a device counts as in use
  when the file that Cloud Saves keep for this account is there (`account.js:27`, `275-278`), or when the browser's
  note of the saves here names a save of the cloud (`gonesaves.js:9-11`), which Chromium's clearing leaves. So after
  Chromium cleared the storage, the device still knows its way: with "every save of my cloud" the saves come back by
  themselves, as today; with "only the saves I play here" the card offers them. A browser that lost that store too
  starts the new way, as a new device does: Safari after 7 days without a visit, unless the page is on the home screen
  (`web/README.md:476`), a private window, or browsing data cleared by hand. Nothing is lost by it, since those saves
  are in the cloud, but "nothing changes on a device in use" ends there, and the owner should know it. One step
  further, if wanted: the account remembers the last way a player chose by hand, and a device without a note takes
  that.
- **Three cases keep today's way, whatever was chosen:**
  - *The key is not open for the account.*
  - *The vault is off on this device* (`loader.js:2160-2183`, `2264-2281`: it cannot run in this browser, or was
    switched off): every save is then in the tab's memory at the start, as today, and the choice is not shown.
  - *The account's Cloud Saves have a day on which they end.* The page knows three kinds: a Membership that was
    cancelled ("Canceled: your membership ends on {date}."), a prize of the monthly draw ("Club Legend until {date}")
    and the Christmas week (`account.js:951-954`, `962-966`), in which every signed-in account is a Club Legend from
    24 December to 1 January; it counts for an account that has Cloud Saves only through that week
    (`web/README.md:2986-2992`). From the day the page knows it, the device plans as today:
    the next start brings what it lacks, with today's overlay and "Start without them", and nothing can be removed
    from it. A device without the room says so and names the day. The alternative, a notice with one button, relies on
    the player reading it; this does not.

### Remove from this device (sketch 4)

In the ⋯ of a save that is here and in the cloud, and in the list that Make room opens. A copy leaves the device only
when all of this holds at that moment:

1. Cloud Saves are on for this account now and no day is known on which they end (The start), the run is not
   stopped or paused, and there is a connection.
2. The save here is whole in the browser's storage (`vault.js:921-924`), not being written, not being sent, and has no
   note of an older or refused version (`account.js:417`, `web/README.md:325-331`). The first half is the one that
   counts: on a disk full to its last byte that note can be missing (review C552 of `claude/full-disk-to-cloud`).
3. It is not the save in play (`web/report.js:91-108`) and not open in Squad Hub, Season review, Add leagues or a
   download.
4. The cloud holds it: not an Auto Save file, not an older copy, not "Only here", not "Too large for the cloud", not a
   save made on a newer release (`account.js:180-183`).
5. **The cloud confirms the same bytes.** The page asks the server; the server reads the cloud's copy back, unpacks
   all of it, and answers with its length and fingerprint; the page computes the fingerprint of the save here at that
   moment; both must agree. A cloud copy that has no fingerprint (sent before fingerprints) is sent again first.
6. This tab still holds the game's turn (`loader.js:3326`), asked again right before the copy goes.
7. The player said yes to a question that names the save and its size, and says what follows: "It stays in your cloud.
   To play it here again you need a connection, and Cloud Saves."

**Why the server reads it back.** The fingerprint that the cloud holds today is what the sending device said about its
own bytes (`cloud.mjs:1376-1378`). When a save goes straight to the store, the server unpacks and checks its header,
the first 268,012 bytes, and no more (`cloud.mjs:1389-1391`, `saves.js:346`). Nobody compares the cloud's bytes with
the fingerprint. While every device keeps its copy, that is a small risk. A removal turns it into the only thing
between the player and a lost career, so it is checked.

**The order,** so that a stop at any point leaves the save here or in the cloud, never in neither: the note of the
saves here loses the row (`gonesaves.js:9`); the state file of Cloud Saves marks the save as "away" with the version
that was confirmed, and is stored (`account.js:27`, kept per account, `account.js:275-278`); the copy is dropped
(`saves.js:573-578`); the list is drawn again. A stop before the drop leaves the save here, and the next start clears
the mark. A stop during the drop leaves the record whole or gone: the record goes in one step, its parts after it,
and parts that no record names go at the next start (`vault.js:813-819`, `web/README.md:211`).

### A name is never used twice

Today every name of the cloud is also in the folder, so the game's Save window asks before it writes over one. With
saves that are not here it cannot ask: it lists the folder. Today's rules would then do this (the worst of the four
finds):

- A save here, a different one in the cloud under the same name, and no record of it on this device: "the save here is
  the newer" goes up over the cloud's (`account.js:205`). The cloud's is kept by the server for 30 days, at most 3 of
  a save and 10 of an account (`cloud.mjs:1221-1243`).
- The same after a removal from this device, where the record is still there: the new save counts as plain progress
  and goes over the cloud's with nothing kept (`account.js:231-235`).

The plan's rule: **a save here never goes over a cloud save that this device does not hold.**

- The names of the cloud count as taken for everything the page stores: an upload, Add leagues, a copy
  (`saves.js:450-457`, `507-508`).
- An upload of the very file that the cloud has would then come in as "… (2)" and take one of the 30 places: today an
  upload is compared with the saves here only (`saves.js:461-476`). So its length and fingerprint are compared with
  the cloud's list first; the same save is stored under the cloud's name, as the copy here, and nothing is sent.
- When the game itself writes such a name, both are kept, without a download: the server gives the cloud's save a
  second name ("… (other device)", as today's rule does when both changed, `account.js:562-582`), then the save here
  goes up under its own. The player reads the sentence that exists for it: "{name} was also saved on another device.
  That version is kept as {other}." (`account.js:580`). With the cloud full, nothing goes up and nothing is replaced:
  the save is "Only here", and the page says why.
- A save can also go from the device without the page's removal: deleted in the game (`web/README.md:506` names the
  case; the game's own window was not read for this plan), or a record that the browser lost. Today the cloud's
  version comes back at the next run (line 199). On demand it is a row that is not here, and the run that finds it
  missing marks its record as "away", so that this rule holds for it too.
- The same call serves a save that was changed on two devices where the cloud's is the later. Today the device
  downloads the other version beside its own (`account.js:562-582`); on demand, the other version gets its second name
  in the cloud and is a row there, one press away.
- The device's choice "every save of my cloud" keeps today's rules unchanged.

### The full disk (sketch 5)

- **A save that the game writes** goes to the cloud from the tab's memory when the browser's storage refuses it, and
  the card says so (`web/README.md:325-331`, `364-366`; `web/notkept.js:138-146`). Unchanged by this plan; on a disk
  with no room at all it needed the fix named below.
- **A file that the player uploads** is refused today: "{file}: it was not stored: …" (`saves.js:1193`), and nothing
  else happens. New: the page packs it from the player's file and sends it straight to the cloud, then lists it as a
  save that is in the cloud and not here. The message is honest: "This device has no room for it. It is in your cloud
  now." On a computer it can also be played from the tab's memory: "It plays from this tab's memory and is not stored
  on this device; if the tab closes, get it from your cloud again." On a phone a large save in memory closes the tab
  (`vault.js:533-535`), so there it says "To play it here, make room."
- **Packing needs room on the same disk.** A save is packed for the cloud into a temporary file of the browser's
  storage (`account.js:48-50`, `424`; `web/disk.js:28-49`), and on main at this commit nothing else is tried when the
  write of that file is refused. The first author tried it: on a full disk the save did not go up, the whole run ended
  there, and the page said "no connection". The fix is on its own branch, in review as this is written
  (`claude/full-disk-to-cloud`, `7665b825`: packed once more in the page's memory when the disk refuses, with a test
  that fails first). This plan builds on it and does not repeat it. What is left for step 7 is the upload above, which
  goes through the same packing, and a save too large to pack in memory, which is refused with the reason. Sending in
  parts that never need the whole in one place is step 8.
- **When the page then closes:** a save or an upload that lives only in the tab and is still going up is lost if the
  tab closes, as today (`docs/live-readiness.md:219-225` has the case). The page asks before leaving while a game runs
  (`web/ui.js:72-79`); new, it also asks while such a save is still going up.

### A deleted save is kept for 30 days

- **Today** Saved games' Delete takes the save and its replaced versions out of the cloud at once
  (`cloud.mjs:2022-2031`), and never removes the file from another device (`account.js:184-190`): those copies are
  what softens a Delete made by mistake. From the first release on there may be none.
- **The plan:** the server moves a deleted save into the account's backup, the store that holds the replaced
  versions and the files of an account whose Cloud Saves ended, for 30 days (`cloud.mjs:1216-1220`, `1634-1638`). It
  gets a kind of its own there, so that it does not count among the 3 replaced versions of a save and the 10 of an
  account, which are told by their kind (`cloud.mjs:1221-1222`, `1232`).
- **Today's server already treats such a copy right,** without knowing it: each hour it removes whatever is 30 days
  old in that store (`cloud.mjs:1798-1800`), Delete account erases the whole store of the account
  (`cloud.mjs:1666-1670`), and an admin's restore refuses a kind it does not know rather than put it in a wrong place
  (`cloud.mjs:1780-1784`). That matters because the main site and the preview share one cloud (C548): a copy kept by
  the new server is neither left behind for ever nor misplaced by the old one. Read, not tried: a test with today's
  server code shows it before the step goes out.
- **Saved games** gets a line under the list for each: "Deleted on 3 January, kept until 2 February", with "Bring
  back" and "Delete for good". Bring back returns it under its name, or beside a save that has taken the name since,
  as a replaced version comes back today (`cloud.mjs:1742`, `1771`); with the cloud full it is refused with the
  reason, as that is (`cloud.mjs:1285`). "Delete for good" is the Delete of today: at once, with its replaced
  versions. It is for every account with Cloud Saves from its first day, not for Club Legends first: whoever deletes
  must be able to do both (decision 7).
- **A number for them.** A deleted save frees its place among the 30 of the cloud (`cloud.mjs:159`, `1322-1323`), and
  is not counted among the replaced versions. Without a limit, saves of up to 400 MB sent and deleted again and again
  would all be kept for 30 days. So the cloud keeps the last 30 deleted saves of an account, as many as it has places:
  one whole clearing of a cloud is covered, and an account never holds more than its 30 saves, 30 deleted ones and the
  10 replaced versions. When a further one is deleted, the oldest kept one goes for good, and the question of that
  Delete names it before.
- **The keeping, the question and the two buttons begin on one day.** The question today ends "This cannot be
  undone; Download keeps a copy first." (`saves.js:1080-1081`). A server that keeps a Delete while the page still
  says that, and has no "Delete for good", tells the player something untrue and withholds what they asked for. So
  the server's keeping follows the release of the step's key: on the preview, where no feature is hidden, from the
  day the step is there; on the main site from the day the owner releases it for everyone (`web/early.mjs:164-171`,
  `266-271`). The keys of the new start and of the removal name it under `needs`, so the admin page warns before one
  is released without it, and its release is not taken back while the new start is out.

### Without a connection, and when Cloud Saves end

- **No connection:** the rows that are not here stay visible from the list of the last run, greyed. Nothing is
  fetched, nothing may be removed from the device (condition 1), and saves wait to go up as today.
- **Cloud Saves end** (Membership ends, or a level falls below Squad Player). Where the day is known in advance, the
  device has gone back to today's way before it (The start). For the rest (a payment that fails, a level that is taken
  away, a player who did not open the site in between): the account can still list and download
  for two weeks (`cloud.mjs:1987`, `web/cloudend.mjs:16`), then the files go, and the server keeps a copy for 30 more
  days that only an admin can bring back (`cloud.mjs:1638-1665`). Today every save is also in the browsers; with this
  feature some are not. So: the box that Account shows then (`account.js:1011-1016`) gets "Bring all here (1.2 GB)";
  Saved games shows the day on each row that is not here; nothing may be removed from the device any more (condition 1);
  and the email and the terms say it (section 5).
- **Delete account.** Its question today: "Delete your account and every save of it in the cloud? The saves in this
  browser stay." (`account.js:1185-1186`). With saves that are not here the second sentence is no longer the whole
  truth. The question counts them, "8 saved games are only in your cloud and go with the account.", and offers "Bring
  all here" first.
- **The key is taken back, or a Club Legend's level falls during early access:** the device plans as today again, so
  the next start brings down what it lacks. Nothing is lost by switching off. On a phone with many saves in the cloud
  this is the long first start of today.

## 3. Losing nothing

Two rules stand over everything else. **The page never removes a save from a device by itself.** And **a save is
never in fewer places than the player was told.**

### The states of one save on one device

| # | State | On the device | In the cloud | What Saved games shows |
|---|---|---|---|---|
| 1 | Only here | the save | nothing: not sent yet, the cloud full, or taken out of the cloud | Only here; Saving…; Goes up soon; Not yet (`saves.js:659-660`, `account.js:773-781`) |
| 2 | Too large | the save | nothing: over the cloud's limit | Too large for the cloud |
| 3 | The same in both | the save | the same bytes | In the cloud |
| 4 | Newer here | the newer version | the older | Saving…, then state 3 |
| 5 | Newer in the cloud | the older version | the newer | It comes down at the start, today and in the plan |
| 6 | Changed in both | one version | another | The later wins; the other is kept 30 days, or beside it as "… (other device)" |
| 7 | In this tab only | in the tab's memory: the storage refused it | maybe | The card "NOT saved in this browser" |
| 8 | Not on this device (new to see) | nothing | the save | In the cloud · Not on this device · its size |
| 9 | Coming (new) | parts, no record yet | the save | Getting … 31 of 86 MB |
| 10 | Being checked (new) | the save | the save, being read back | Checking the copy in your cloud… |
| 11 | Cloud Saves ended | maybe | the save, for two weeks, to read only | The day it goes |
| 12 | Nowhere | - | - | - |

### The moves between them, and a way to lose a save looked for in each

| Move | From, to | Who starts it | Can a save be lost? | What the plan does |
|---|---|---|---|---|
| Save in the game | to 1 or 4 | the game | Only when the storage refuses it and the tab closes before it is sent (7). As today | Unchanged; the page now also asks before leaving |
| Send | 1 or 4 to 3 | a run | No: the copy here stays | Unchanged |
| Fetch | 8 to 9 to 3; 5 to 3 | the player (Play, Get it here, Bring all here); the start, for 5 | No. The cloud's copy is only read. A break drops the parts, the record is written last, and a version that was here stays until then (`vault.js:568-584`) | Progress, Cancel, the length checked |
| Remove from this device | 3 to 10 to 8 | the player only | Yes, if the cloud's copy is not the same bytes. Yes, if the cloud's copy goes later (the five rows marked *) | The seven conditions and the order of the steps (above) |
| Play on another device | 8 stays 8, newer | another device | No: it is the same save going on. An older one over a newer one: the later wins and the server keeps the other for 30 days, as today (`cloud.mjs:1221-1260`) | Unchanged |
| * A new save under the name of a save that is not here | 12 to 1, beside an 8 of the same name | the game, or an upload | Yes with today's rules: it would go over the cloud's (`account.js:205`, `231-235`) | A name is never used twice (above) |
| Remove from the cloud | 3 to 1 | the player | No: it stays on the device that did it | Not offered on a row that is not here: there it would be a deletion (`account.js:881-887`). A device that had it as 8 says "{name} is no longer in your cloud" instead of dropping the row without a word |
| * Delete | any to 12 | the player | It is what was asked for. But today the copies on the player's other devices stay: "a cloud deletion never removes the browser's files" (the words, `account.js:680-681`; the rule, `account.js:184-190`). With state 8 on those devices nothing is left | The server keeps a deleted save for 30 days, and Saved games can bring it back (A deleted save is kept for 30 days; decision 6). It is live on both servers before the first release. The question for a save that is not here says where it is |
| The file goes without the page's removal | 3 to 8; 4 to 8 with the cloud's older version | the player in the game, or the browser losing a record | The newer version of state 4 is gone, as today: it was only here. Today the cloud's version then comes back by itself (`account.js:199`) | It is a row, and comes with Play. Its record is marked "away" |
| * Delete account | every state of the cloud to 12 | the player | Yes, and this is new: today "The saves in this browser stay." is true of every save (`account.js:1185-1186`) | The question counts the saves that are not here and offers Bring all here first |
| * Cloud Saves end | 8 to 11 to 12 | time | Yes, and this is new: today the browsers still have every save | Where the day is known in advance, the device is back on today's way before it, and no removal is allowed (The start). For the rest: Bring all here; the day on each row; the email and the terms; an admin can restore for 30 more days (`cloud.mjs:1638-1665`) |
| The browser clears the site's storage | 3 to 8; 1, 2 and 4 to 12 or to the cloud's older version | the browser | For 1, 2, 4: yes, as today. For 3 and 8: no | Unchanged for 1, 2, 4. The card offers the others back |
| * The store loses a save | 8 to 12 | a fault | Yes. For a save that is on no device the store is the only copy. Today it never is, unless the browser cleared the storage | Nothing technical: said in the removal's question and in Help; "every save of my cloud" on one computer keeps a second copy; the terms already ask players to keep a downloaded copy (`web/terms.html`, 5) |
| Another account signs in | 8 to not shown | the player | No: they are still in the first account's cloud | The marks are kept per account, not by name |

### The cases, one by one

- **When a copy may leave the device:** only by the seven conditions of "Remove from this device". The same bytes
  are known in one way only: the server reads the cloud's copy back at that moment and its fingerprint is that of the
  save here, computed at that moment. Not from the fingerprint that the cloud was told at the upload, and not from a
  note of the device. If the server cannot check (busy, too slow, no connection), nothing is removed.
- **Two devices.** (a) A removes a save from itself while B sends a newer one: A's check sees the version before, the
  copy goes, B's arrives: the cloud has the later save, which is the same save going on. (b) A removes while B deletes
  the save: the server takes the changes of one save one after another (`cloud.mjs:1180`). If the Delete was first,
  the check finds no copy and the save stays on A. If the check was first, the Delete after it is the player's later
  wish, and the 30 days cover a mistake. (c) Both remove it from themselves: it is in the cloud, which is the point.
  (d) A fetches while B sends: the download is tied to one version and asks again when the cloud changed
  (`direct.js:46-74`). (e) A plays an older version because the newer one came later: today's rule, the later save
  wins and the other is kept (`account.js:239-242`).
- **Two tabs.** One tab plays at a time (`loader.js:3267-3279`, `3360-3362`); Saved games opens only in the tab whose
  game runs (`web/index.html:1343`, `saves.js:1258`) and is hidden again when the game moves to another tab
  (`loader.js:3314`). So a fetch and a removal happen in one tab only. A fetch that is cut by the move drops its
  parts. A removal asks once more whether the tab still holds the turn, right before the copy goes (condition 6).
- **A download that breaks.** The parts go at once, and at the next start whatever was left without a record
  (`vault.js:568-573`, `web/README.md:211`). Nothing is listed that is not whole. It starts again from the beginning;
  going on from where it broke is step 8.
- **The later save wins, and the 30 days.** Unchanged. The server keeps at most 3 replaced versions of a save and 10
  of an account, for 30 days (`cloud.mjs:1221`, `1232-1243`, `1638`). The new rule on names means that a different
  game under the same name no longer uses up this keep: it gets a name of its own.
- **A Membership that ends.** Above (The start; Without a connection, and when Cloud Saves end) and section 5. It is
  the one case in which time alone can take a save that today would still be in a browser. It is sharpest for levels
  given for a time: in the Christmas week every signed-in account is a Club Legend, with Cloud Saves and early
  access, for nine days (`web/README.md:2986-2992`). That is why an account whose Cloud Saves have a day on which
  they end keeps today's way.
- **The cloud full** (30 saves). A new save is "Only here", as today (`cloud.mjs:1363-1365`). It cannot be removed
  from the device (condition 4). The second name for a save of the same name needs a free place: without one nothing
  goes up and nothing is replaced.
- **No internet.** No fetch, no removal. The rows that are not here show from the list of the last run. Saves made
  meanwhile go up later, as today.
- **Sign-out.** The saves here stay; the rows that are not here go from the list, because nobody is signed in.
  Account's sign-out text says how many those are. **Another account on the same browser:** its own list. The first
  account's saves that are here go up to the second account's cloud, as today (`account.js:188`, `275-287`); those that
  are not here are untouched. Today's note of "left in the cloud" is kept by name only (`account.js:57`) and would mix
  the two accounts, so the new marks are in the state that is kept per account (`account.js:275-278`).
- **Safari deleting a site's data after 7 days** (`web/README.md:407-408`, `473-477`). Saves that are only here are
  lost, as today: that is what Cloud Saves are for, and nothing in this plan makes a save stay "only here" longer than
  today. Saves that are in the cloud are not touched. The device then looks like a new one: with today's rule it
  downloads everything again, with the plan it shows the rows and offers the newest.
- **The full disk when the page then closes.** A save or an upload that lives only in the tab is gone when the tab
  closes before it is in the cloud. That is today's risk (`docs/live-readiness.md:219-225`; the card says "Download
  the save now: it is only in this tab", `web/notkept.js:144`). The plan adds the question before leaving, and for an
  upload a second chance that it does not have today: the cloud.

## 4. How many saves stay on the device

- **Nothing is removed by itself.** Not in the first release, and later only by a decision of the owner and a choice
  of the player.
- **By room, not by count.** Saves differ by a factor of almost 20 (38 MB to 690 MB), so "the last three" can be
  120 MB or 2 GB. What a device can spare is room. The page already knows when room is short: less than two saves of
  the largest size, or less than 300 MB (`saves.js:183-186`); it then marks the Saved games button and says so once a
  visit (`web/README.md:495-498`).
- **When room is short,** Make room (it exists: `loader.js:2028`) opens the list of the saves that are here and
  safely in the cloud, the one not played for the longest first, each with its size and "Remove from this device",
  and the total it would free. The player decides. "Played" is known from what the game last read or wrote
  (`report.js:91-108`); the page notes when, per save, on the device (new).
- **A computer against a phone.** The rule is the same and the numbers differ by themselves, because what the browser
  says it has differs. A computer with 100 GB free never sees the offer, and may as well choose "every save of my
  cloud". A phone sees it after two or three large saves. The rule does not look at the kind of device: an old laptop
  with a full disk is in the phone's place.
- **Players who have every save on the device today** keep them all. Nothing goes. By my recommendation (decision 3)
  nothing changes on such a device at all until its player chooses "only the saves I play here". From then on, or
  from the first day if the owner chooses the new way for every device at once, a save made on another device under a
  new name waits in the cloud until it is played here; newer versions of the saves that are here still come by
  themselves. One press, "every save of my cloud", is today's behaviour again.
- **Later, as its own decision (step 8):** a choice per device, off by default, "Keep at most 2 GB of cloud saves on
  this device", which removes the one not played for the longest, each only under the seven conditions. I would not
  build it before the removal by hand has run for a while with real players.

## 5. Early access, levels, one window, languages, the legal pages

- **The keys** in `web/features.js` (skill `early-access`), both with `where: 'saves'`:
  - `cloud-on-demand`, "Cloud Saves: a save comes when it is played": the rows, Play and Get it here, Bring all here,
    the device's choice, the offer of the newest save.
  - `cloud-remove-here`, `needs: ['cloud-on-demand']`, "Cloud Saves: Remove from this device": the button, the seven
    conditions, Make room's list.
  - Neither goes into `RELEASED_BEFORE`. Both begin not released: no player and no Club Legend sees anything of them
    until the owner releases them on the admin page, to Club Legends first. A release can be taken back there
    (`web/early.mjs:210-250`: a change may set a key to not released again).
- **Who has it after its day:** every account with Cloud Saves, which is Squad Player and up and the accounts that
  were given Cloud Saves (GLOSSARY, Level; `web/README.md:1113`). Free and Supporter have no Cloud Saves, so there is
  nothing to show them, and no locked line either. A Squad Player before the day sees the locked line in Saved games
  under the list: "Club Legends have it now · everyone from {date}".
- **A level given for a time** (the Christmas week, a prize of the draw) is a Club Legend for early access as well
  (`account.js:951-954`, `965`). The rule of The start keeps such an account on today's way, so early access cannot
  leave its saves only in a cloud that ends on a known day.
- **The two safety parts** are no new thing to use: what keeps a save that is on no device (step 3: the 30 days of a
  deleted save with "Bring back" and "Delete for good", "Bring all here" when Cloud Saves end, Delete account's count)
  and the full disk (step 7). The owner chose "not early access" for such a part before (`web/README.md:954`, 6
  December 2026). Step 3 should not be Club Legends first: a member whose level falls in those two weeks would have
  saves on no device and a Delete that is at once again. If the owner takes decision 7, each gets a key that is
  everyone's from its first day (`everyone: true`, `web/features.js:6-7`, `212`), for example `cloud-deleted-kept` and
  `cloud-full-disk`: not released at first as any key, then one day for every account, never a locked line.
- **The server's new calls** (the read-back, the second name, Bring back, Delete for good) check their key as well
  (skill, step 3). The keeping of a Delete follows the release of its key in the same way (A deleted save is kept
  for 30 days).
- **One area, one window.** Everything is in Saved games. The bar gets no button and Settings no tab; the bar's cloud
  note gets one more state. `web/test/uiarea.test.js` stays as it is.
- **The checks of early access** (skill, step 6): a line for each key in `PLACES` of `web/test/release-check.mjs`;
  in `cloud-check.mjs` the four cases (a Club Legend with the badge; a Squad Player with the locked line, and no fetch
  when its action is called; signed out; open) and the "it is there" check (a row that is not here, with its size and
  Play); a row for each key in `web/README.md`, Features and their checks.
- **Texts in ten languages** (skill `web-languages`): about 47 new English texts and 11 changed ones, each in the nine
  tables and pushed with the English. Drafts of the main ones (the words are the owner's decision 4):

| Where | English draft |
|---|---|
| A row's mark | Not on this device · {size} to get |
| The row's buttons | Play · Get it here |
| Before a fetch | It comes from your cloud first: {size}. |
| While it comes | Getting {name}: {done} of {size} |
| It came | {name} is on this device now. |
| It broke | {name} did not come: the connection broke. Nothing was changed. Try again. |
| No room | {name} did not come: this device has no room for {size}. Make room, or play it on another device. |
| The tab closed during it | {name} did not come: the browser closed the tab while it came. It stays in your cloud. |
| The newest save, before the game starts and in the bar | Your newest saved game, {name}, is in your cloud. · Get it and play ({size}) · Start without it |
| Under it, before the game starts | The newest one on this device is {name}, from {date}. |
| The line above the list | {n} saved games: {here} on this device, {cloud} in your cloud. |
| The device's choice | On this device: · only the saves I play here · every save of my cloud |
| All of them | Bring all here ({size}) |
| The removal's question | Remove {name} from this device? It stays in your cloud. To play it here again you need a connection, and Cloud Saves. |
| Its older copies | Also delete its {n} older copies ({size})? They are on this device only. |
| While it is checked | Checking the copy in your cloud… |
| Removed | {name} is in your cloud and no longer on this device. {size} are free. |
| Refused | {name} stays on this device: the copy in your cloud could not be checked now. |
| Not the same | {name} stays on this device: the copy in your cloud is not the same. It is being sent again. |
| Download all | Not in this zip, because they are in your cloud and not on this device: {names}. |
| Squad Hub, Add leagues | {n} more saved games are in your cloud. Saved games brings one here. |
| No connection | In your cloud. It needs a connection. |
| A refused upload | This device has no room for {file}. It is in your cloud now. |
| The same name | {name} was also saved on another device. That version is kept as {other}. (it exists, `account.js:580`) |
| Delete of a save not here | Delete {name}? It is in your cloud and not on this device. It can be brought back for 30 days. |
| A deleted save, under the list | Deleted on {date}, kept until {date}: {name} · Bring back · Delete for good |
| Delete of a save that is here and in the cloud | Delete {name} here and in the cloud? Your cloud keeps its copy for 30 days, and Saved games can bring it back. |
| The 31st deleted save | Your cloud keeps the last 30 deleted saves. The oldest, {name}, deleted on {date}, goes for good now. |
| The newest save, without a connection | Your newest saved game, {name}, is in your cloud. It needs a connection. · Start without it |
| Cloud Saves ended | {n} saved games are only in your cloud. They go on {date}: bring them here or download them. |
| A day is known on which they end | Your Cloud Saves end on {date}. Until then every save is kept on this device too, and none can be removed from it. |
| Delete account | {n} saved games are only in your cloud and go with the account. · Bring all here ({size}) |
| A device in use, short of room | This device keeps every save of your cloud. · Only the saves I play here |

- **Sentences of the page that would no longer be right**, and change with it: "Your saves are in this browser and in
  the cloud." (`saves.js:813`); "The saves marked In the cloud come back at the next start." (`saves.js:692`); "Cloud
  Saves are on. Each save you make here goes to the cloud, and when the game starts, this browser gets the saves you
  made elsewhere." (`account.js:978-979`); "Your saves stay in this browser, and Saved games downloads them as files."
  (`account.js:1016`); "Still in your cloud, coming back: {names}" (`gonesaves.js:95`); "In Cloud Saves: it comes back
  at the next start." (`web/notkept.js:146`); the two questions of a Delete that name the cloud, "Delete {name} here
  and in the cloud? This cannot be undone; Download keeps a copy first." and the one with its older copies
  (`saves.js:1080-1081`), which change with step 3, on the day the cloud begins to keep a deleted save; "{name} stays
  in the cloud on this device for now, so the game can start; Account has it, with "Get it here"." (`loader.js:3599`);
  and in the email when Cloud Saves end, "Saved games downloads only what is in that browser: files that are only in
  the cloud download from Account. The saves in your browsers stay." (`web/drawmail.js:158`). Checks that wait for
  these exact words must be changed with them (the skill's pitfall).
- **GLOSSARY.md and the README.** The glossary's Cloud Saves are "the same on every device where the member signs
  in" (`GLOSSARY.md:425-427`); with step 4 that gets "each comes to a device when it is played there". The README's
  parts on Cloud Saves, the start and Saved games change in the same steps.
- **The privacy page: no sentence has to change.** What is kept where does not change in kind: the saves that are here
  are in the browser's storage, and with Cloud Saves they go to the account (`web/privacy.html:37-41`, `168-174`). The
  30 days of a deleted save are written already: "Deleted cloud saves, and versions of a save that a later one from
  another of your devices replaced, may stay in our backups for up to 30 days, then are removed"
  (`privacy.html:176-177`). With "Bring back" one could add that the player can get such a save back in that time; the
  sentence is true without it, and that is for Max to judge. Nothing new about the player goes to the server. The
  page's three new notes (which saves are not here, when a save was last played here, and the way this device works)
  stay in the browser, where the names of the cloud's saves are kept today (`account.js:27`, `57`; `gonesaves.js:9`).
  If the owner wants the account to remember a choice made by hand (decision 3), that is one setting more with the
  account, as the game's options are kept there today (`loader.js:2725-2729`). The privacy page names what the account
  keeps (`privacy.html:130`) and would then get a sentence for it, for Max to approve.
- **The terms: three sentences would no longer be whole.** The legal pages are English and binding, and every changed
  sentence is for Max to approve before a deploy (skill `web-languages`):
  1. "… Cloud Saves, where we store the saved games you make on the site and keep them the same on the devices where
     you sign in" (`web/terms.html:56-57`). Proposed: "… and bring them to the devices where you sign in".
  2. "When Membership ends, the saves in your browsers stay … Download any cloud save you want to keep from Saved
     games." (`terms.html:70-73`). Proposed, added: "A save that is only in the cloud is in no browser: bring it to a
     device or download it before that day."
  3. "If we stop offering Membership, … the saves stay in your browsers, where you can download them as files."
     (`terms.html:75-76`). Proposed, added: "The saves that are only in the cloud can be downloaded during those 30
     days."

## 6. Numbers

All of this is arithmetic from the sizes of the research notes and a packing of 0.43 (690 MB is about 300 MB packed,
`web/README.md:930`), not measurement. The times are the download alone at that speed.

**The first start on a device that has none of the saves:** a new browser, a newly installed app, or after the
browser cleared the site's storage.

| Saves | Each | Today: to download | Today: room on the device | at 5 Mbit/s | at 20 Mbit/s | at 100 Mbit/s | After, at the start |
|---|---|---|---|---|---|---|---|
| 1 | 40 MB | 17 MB | 40 MB | 28 s | 7 s | 1 s | nothing |
| 10 | 40 MB | 172 MB | 400 MB | 4.6 min | 69 s | 14 s | nothing |
| 30 | 40 MB | 516 MB | 1.2 GB | 14 min | 3.4 min | 41 s | nothing |
| 1 | 130 MB | 56 MB | 130 MB | 89 s | 22 s | 4 s | nothing |
| 10 | 130 MB | 559 MB | 1.3 GB | 15 min | 3.7 min | 45 s | nothing |
| 30 | 130 MB | 1.68 GB | 3.9 GB | 45 min | 11 min | 2.2 min | nothing |
| 1 | 200 MB | 86 MB | 200 MB | 2.3 min | 34 s | 7 s | nothing |
| 10 | 200 MB | 860 MB | 2.0 GB | 23 min | 5.7 min | 69 s | nothing |
| 30 | 200 MB | 2.58 GB | 6.0 GB | 69 min | 17 min | 3.4 min | nothing |

- **After:** the start asks for the list, as today, and downloads no save that the device lacks. The save that is
  then played costs the row "1" of its size, once, and so does each further save that is played here. The room used
  is that of the saves played here.
- "Start without them" (after 5 seconds) does not change today's totals: the later runs bring the rest while the game
  runs.
- **An everyday start** on a device that has its saves is the same today and after: the list, and a newer version of
  a save that is here when there is one.
- **The device's own work** for a fetch is small beside the download on a computer (measured above: 0.36 s for
  200 MB). The fingerprint of 200 MB for a removal is about a second at the 180 MB/s of the research note; on a phone
  it is not known.

**The store** (Tigris, its price page on 25 December 2026): storage $0.02 for a GB a month, the first 5 GB free; a
list or a write $0.005 for 1,000; a read $0.0005 for 1,000; traffic out of the store free.

- **The traffic falls**, because a new device no longer reads every save. The bill does not: downloads cost nothing,
  and the browser gets the file from the store itself, not through the site's server (`web/direct.js:46-74`).
- **The storage does not change:** the cloud holds the same saves. As an example, not a count of real members: 100
  members with 10 saves of 200 MB each are 86 GB, $1.62 a month; with 30 each, 258 GB, $5.06.
- **New, small:** one read of the save by the server for each removal from a device, and some seconds of the
  server's work; a deleted save kept for 30 days (a member who deletes five saves of 200 MB in a month: 0.43 GB for a
  month, under one cent). With the limit of 30 kept of an account, the very worst is 30 saves of the largest size
  the cloud takes, 12 GB packed, 24 cents for that month; 30 saves of 200 MB are 2.6 GB, 5 cents.
- How many members there are, how many saves they have and how large was not read: the live site's admin was not
  called for this plan. The owner can put the real numbers into the table from the admin page.

## 7. The steps to build it

Each step is a branch of its own, reviewed by itself, with the checks of the skill `web-checks` for what it touches.
"The way back" is without a new deploy where one is named.

| # | Step | What it changes | Risk | Checks | The way back | Size |
|---|---|---|---|---|---|---|
| 1 | The fetch | Today's download of one save gets progress, a Cancel, the check of the length, the look at the room before, and the note for a tab that closes. Its first user is Account's existing "Get it here". No rule changes, and no key: it improves a control that exists | Low | `test/cloudsync.test.js`, `cloud.test.js`; `cloud-check.mjs`; `upload-memory-check.mjs`, `memory-check.mjs`; `vault-check.cjs` | With nothing passed it is the old call | S |
| 2 | The rules, not wired | `planSync` gets the choice "on demand": a save that is not here is a row, not a download; a save here never goes over a cloud save that the device does not hold; the cloud's names are taken; the server's call that gives a cloud save its second name; today's way where the vault is off or a day is known on which Cloud Saves end. Every branch is a row of a table test, each new rule with a test that fails first | Medium: this function decides what is sent over what. Nothing calls the new choice yet | `npm test` (`cloudsync.test.js`, `cloudrace.test.js`, `cloud.test.js`, `saves.test.js`) | Not wired: no player runs it | M |
| 3 | What keeps a save that is on no device, for every account with Cloud Saves | The cloud keeps a deleted save for 30 days: the server's Delete, "Bring back" and "Delete for good" in Saved games, and the Delete question without "This cannot be undone" (decision 6). When Cloud Saves end: "Bring all here" in Account's box, Delete account's question with its count, the email's sentence, the terms' three sentences after Max's yes (decision 5). Server and page go together: on the preview first, then on the main site on one day, released for every member that day | Medium: a kept save must go on its day and with the account, "Delete for good" must be at once, and no more than 30 are kept of an account | `cloud.test.js`, `cloudbackup.test.js`, `cloudend.test.js`; `cloud-check.mjs`; the language checks; today's page against the new server, and the new page against today's server | The key: not released, a Delete is at once as today. It is not taken back while step 4 is released anywhere; the admin page warns through `needs` | M |
| 4 | The list and the start, behind `cloud-on-demand`. Released only when step 3 is live on both servers | Saved games' rows, Play and Get it here, Bring all here, the device's choice, which devices start with which and where that is kept (decision 3), the start without downloads, the offer of the newest save before the game starts, Host again's look at the cloud, the day on a row when Cloud Saves have ended, the honest lines (Download all, Squad Hub, Add leagues, Progress, the year story), the card after a clearing, the rows without a connection, a save of a newer release left apart, the texts in ten languages, the early-access checks | Medium: a player may not find a save that used to be in the game's Load window. No save can be lost by it | `cloud-check.mjs` (new flows, one save of a newer release among them), `early-check.mjs`, `release-check.mjs`, `gonesaves-check.mjs`, `savesroom-check.mjs`, `smalldisk-check.cjs`, the language checks, `uiarea.test.js`; once on the real engine, both engines | The key: taken back or locked, the device plans as today and the next start brings what it lacks. For one player: "every save of my cloud" | M to L |
| 5 | The server's read-back | A call that reads a cloud save back, unpacks all of it and answers its length and fingerprint | Medium: the server's work for large saves | `cloud.test.js`; `cloud-check.mjs`; one run against a real store on the preview with a save of 690 MB | Server only, on both servers. A setting switches it off; without the read-back no removal is allowed | S to M |
| 6 | Remove from this device, behind `cloud-remove-here` | The button, the seven conditions, the order of the steps, Make room's list, the note of when a save was last played here | **The highest: the only step in which bytes leave a device** | A test for each condition that fails first; the page stopped between each two steps of the order, then a new start; `vault-check.cjs`, `vault-keep-check.cjs`, `gonesaves-check.mjs`, `notkept-check.mjs`, `cloudrace.test.js` (two devices), `lowdisk-check.cjs`; a real iPhone | Its own key, taken back alone. A save that was removed is a row in the cloud and comes back with Play | M |
| 7 | The full disk | After `claude/full-disk-to-cloud` is on main (the packing in memory when the disk refuses): a refused upload goes to the cloud; play from the tab's memory on a computer; the question before leaving while a save that lives only in the tab is going up | Medium: memory on a phone | `smalldisk-check.cjs`, `lowdisk-check.cjs`, `notkept-check.mjs`, `upload-memory-check.mjs`, `lowmemory-check.mjs` | A setting of the page; without it an upload is refused as today | M |
| 8 | Later, each with its own decision | Newer versions only when played (decision 2). Going on with a broken download instead of starting again. Sending in parts, so that a full disk never needs the whole save in one place. "Keep at most 2 GB here". The game's own Load window lists the cloud's saves and hands over to the page: it begins with reading the original at the addresses above, changes the engine's runtime and needs the same-save check. Two places of the runtime where the branch's earlier plan would hook, as hints: the window's input is wrapped already (0x58ff80, `src/recomp_rt/win/options_screen.c:1272`), and online play waits in short sleeps while the page's messages arrive (`src/recomp_rt/host/net_web.c:350-358`). Restore Last Saved Game and Choose Season must then not read a save that is not here | - | - | - | S to L each |

- **The order.** From step 4 on a save can be in the cloud and on no device: one made on the laptop never reaches
  the phone by itself, and after a browser cleared its storage the saves no longer come back by themselves (decision
  9). No removal is needed for that. So what keeps such a save comes first (review C554): step 3 is live on the main
  site and on the preview, for every account with Cloud Saves, before step 4 is shown to anyone, admins on the preview
  included. Steps 1 to 4 are then the first release to Club Legends: a save comes when it is played, and nothing can
  be removed yet. Step 5 can be built beside step 4. Step 6 is released only after step 4 has been with Club Legends
  for a while with no report of a save not found, after the iPhone run, and with step 5 live on both servers. Step 7
  depends on none of the others.
- **Both servers.** The main site and the preview share one cloud and the same accounts
  (`web/deploy/README.md:177-179`). Every server-side safeguard of this plan (the kept copy of a deleted save, the
  count for Delete account, the read-back) is therefore deployed to both before the part of the page that relies on
  it is shown on either. What each new thing meets on a page or a server that does not have it yet is a table in the
  answer to C548, near the end.
- **The preview first.** Steps 2, 4 and 6 change saves and how they travel between devices, so by CLAUDE.md they go
  to the preview first, for admins, and to the main site once the owner says go. Step 3 changes what Delete does for
  every member, so it goes the same way, whole: the preview's server keeps a Delete from the day the step is there,
  and the main site's still deletes at once. That difference is harmless while step 4 is nowhere, because every save
  is then still on its devices as today. Then step 3 goes to the main site, and on the day the owner releases it
  there the keeping, the new question and the two buttons begin together, for every member. Only after that day is
  step 4 put on the preview.
- **The other order is not taken** (the orchestrator's decision, 25 December 2026): the main site's server keeps every
  Delete from its deploy, and the page's half follows later. It is the safe way round, since nothing is lost and an
  admin can bring a save back. Its price is the player's: in those days the main site still asks "Delete {name} here
  and in the cloud? This cannot be undone" (`saves.js:1080-1081`) while the server keeps the save for 30 days, and
  nobody can have a save gone at once. The privacy page covers the keeping (`privacy.html:176-177`), not the untrue
  sentence. Decision 6.
- **What only a real iPhone can show:**
  - whether a fetch of 100 to 300 MB packed runs to its end while a game runs, without iOS closing the tab for its
    memory. The parts keep the page's memory small, but the phone was the place of every earlier surprise
    (`vault.js:533-535`);
  - what happens to a fetch when the screen locks or the browser goes to the background;
  - how fast unpacking, storing and the fingerprint of a large save are there;
  - what Safari says it has room for against what it then takes, and how soon the room is back after a removal (a
    disk that was full gave it back only a while after, `account.js:536-539`);
  - the installed app, which has a storage of its own: its first start with this feature;
  - the older engine (iPhones before iOS 27) while the page stores a large save beside the running game;
  - a slow line: whether a download that outlasts its link's 15 minutes is cut.
- **My estimate of the size:** steps 1 to 7 are three to four weeks of work for one author, reviews included; the
  first release (steps 1 to 4) is a little more than half of it. Step 6 is not the largest but needs the most care
  and the most checks. None of it is built: the estimate is from the code read, not from a trial.

## The five likeliest ways it goes wrong for a real player

1. **"Where is my save?"** On a device that starts the new way (a new one, or every device if the owner chooses that
   in decision 3), the player goes straight to the game's own Load window, as always. The save made yesterday on the
   laptop, under a new name, is not in it. They think it is lost, or load an older save of that career and play on.
   *The plan:* before the game starts the page says that the newest saved game is in the cloud, with "Get it and
   play" and "Start without it", and the bar repeats it; a save under the same name is brought up to date as today;
   "every save of my cloud" gives the old behaviour; Help says it. *What stays:* a player who starts without it and
   plays the older save has two lines of one career. Neither is lost, since
   they have different names, but the plan cannot tell the player "this is an older one of the same career": the cloud
   does not know which career a save belongs to. Putting that into the cloud's list is a later step.
2. **A new game saved under an old name.** The cloud has "tarnwick" from last year, not on this phone. The player
   starts a new game on the phone and saves it as "tarnwick". With today's rules the new one goes over the old one.
   *The plan:* the rule on names. Both are kept, the old one as "tarnwick (other device)", with the sentence that
   says so.
3. **The Membership ends, or the card fails, while saves are only in the cloud.** Today the browsers still have them.
   Then, two weeks later they are deleted. *The plan:* where the day is known in advance, the device is back on
   today's way before it; for the rest, the email says that a save which is only in the cloud is in no browser, the
   page says how many those are and the day, and one button brings them all here. All of this is live before the
   first release (step 3); during those two weeks nothing can be removed from a device; an admin
   can restore for 30 more days. *What stays:* a player who reads neither the email nor the page loses them after
   about six weeks. The owner's decision 5 asks whether the two weeks should be longer for such accounts.
4. **Play on a slow or paid line.** 86 MB for a save of 200 MB, 300 MB for the largest: minutes of waiting, a
   phone's data plan, and a break at nine tenths starts again. *The plan:* the size stands in the row and in the
   question before anything starts; Cancel; an older version that is here stays playable; nothing is fetched without
   a press. *What stays:* a broken download starts again until step 8.
5. **No room on the phone for the save that is fetched.** The browser says there is room, and refuses near the end.
   *The plan:* the look at the room before; the honest message; Make room with the saves that are safely in the cloud;
   the parts that came are dropped, so a failed try leaves the phone no fuller than before. *What stays:* a phone that
   cannot hold the save at all cannot play it. That is so today as well, where the start then fails for every save.

Less likely, and worse: the cloud's copy is not what its fingerprint says (condition 5 is for this); a Delete on one
device of a save that is on none (decision 6); and the store losing a save that is on no device (the table above).

## 8. What the owner must decide

Each with my recommendation.

1. **The game's own Load window lists only the saves on the device.** Saved games lists them all. *I would say yes for
   the first release,* with the choice "every save of my cloud" and with the newest save offered before the game
   starts, where "Getting your cloud saves" stands today: "Get it and play", or "Start without it". So the start
   screen's "Restore Last Saved Game" never opens an older save without the player having been asked. The other way
   (the game's window shows them all) means changing the engine and comes later, if at all.
2. **A save that is on the device and newer in the cloud:** it comes at the start by itself, as today, or only when it
   is played. *By itself, as today, first.* It keeps the common case safe (the same save on two devices), and it is
   usually one save, not thirty. "Only when played" can follow as its own step.
3. **Which devices start with "only the saves I play here".** Every device can choose between that and "every save
   of my cloud" at any time; the question is where each begins.
   - *New devices only, and a device in use keeps "every save of my cloud" until its player changes it. I would take
     this.* On a device in use nothing changes, so nothing is taken away there. The first start of a new device, a
     newly installed app or a cleared browser is helped all the same, and that is where today's rule costs the most.
     When room is short on a device in use, the page offers the change.
   - *Every device at once.* The effect is larger: no device downloads a save that was made elsewhere. The price: on
     a device in use, a save made elsewhere under a new name is no longer in the game's own Load window until it was
     played there, and players who never open Saved games will ask where it is.
   - *Where a device's way is kept: on the device,* written on the first day it has the feature. Chromium keeps that
     note when it clears a site's storage. Safari does not after 7 days without a visit (unless the page is on the
     home screen), nor does a private window or browsing data cleared by hand: such a browser starts as a new device,
     the new way. No save is lost by it, but "nothing changes on a device in use" ends there. *I would accept that
     and say it:* bringing every save back to an iPhone each time Safari has cleared it is the cost this feature is
     meant to end. If the owner wants a choice made by hand to hold in every browser, the account can remember it:
     one setting more with the account, and a sentence of the privacy page.
4. **The words.** "In the cloud" keeps its meaning; a save that is not here says "Not on this device" with its size;
   the two removals are spelled out: "Remove from the cloud" and "Remove from this device". *I would take these.*
5. **When Cloud Saves end.** Two parts. An account whose Cloud Saves have a day on which they end (the Christmas week,
   a prize, a cancelled Membership) keeps today's way: every save on the device, no removal. *Yes: without it, the
   people who get early access in a gift week are the ones whose cloud ends nine days later.* And for an end that was
   not known before: keep the two weeks, and say plainly how many saves are only in the cloud, with "Bring all
   here", in Account, in the email, in the terms and in Delete account's question. *Yes, and before the first
   release* (step 3): from then on a save can be on no device. A longer time for accounts with saves that are on no
   device is possible but the server cannot know which those are; I would not build that.
6. **The cloud keeps a deleted save for 30 days, with Bring back. A condition of the first release, not an extra**
   (reviews C548 and C554). Today a Delete is softened by the copies on the other devices; from the first release on
   there may be none, removal or not: a save made on the laptop is not on the phone, and a cleared browser no longer
   gets its saves back by itself. It changes a decision of 23 December 2026 (review C427, `cloud.mjs:2026-2028`):
   Delete takes a save and its replaced versions out of the cloud at once. With this, a Delete is final after 30
   days; "Delete for good" is the second press for at once. The privacy page already says that deleted cloud saves
   may stay for up to 30 days. *Yes.* It must run on both servers, the main site and the preview, before the first
   release is shown to anyone, admins on the preview included, because the two share one cloud. If the owner keeps
   the decision of 23 December, the only protection left is the question itself ("This is the only copy. It cannot
   be brought back."), and one wrong press then costs a career. I would not release the new start on that alone, and
   would not build the removal at all.
   *How it begins on the main site is settled* (the orchestrator's decision, 25 December 2026): the keeping, the
   changed question and the two buttons go to the main site on the same day, the day the step is released there for
   every member, so that "This cannot be undone" is never untrue. The other order (the server keeps first, the page
   follows) would have days on which the main site still says it about a save that is kept for 30 days, and on which
   a member cannot have a save gone at once: not taken. And a number, with its reason: the cloud keeps the last 30
   deleted saves of an account, as many as it has places, so that one whole clearing of a cloud is covered and saves
   sent and deleted again and again are not all kept; a further Delete says which one then goes for good.
7. **The two safety parts: for every account with Cloud Saves at once, or Club Legends first.** The kept copy of a
   deleted save with its two buttons, and "Bring all here" when Cloud Saves end (step 3): *at once.* It could follow
   the two days of the new start, but a member whose level falls between them would then have saves on no device
   and a Delete that is at once again; for every member at once there is no such corner. The full-disk part (step
   7): *at once,* as the owner chose for the last safety part of Cloud Saves on 6 December: it only keeps what would
   be refused. By the skill `early-access` this is the owner's call alone; each part then has a key that is
   everyone's from its first day, with its check as any other, and the server's keeping of a Delete begins with
   that release (decision 6).
8. **Account's list "Left in the cloud on this device".** With this feature those saves are ordinary rows of Saved
   games. *I would replace the list by one line that leads to Saved games, once the feature is open to everyone;*
   until then it stays.
9. **After the browser cleared the site's storage:** the saves come back by themselves, as today, or the card offers
   them with one press. *The offer.* The browser cleared them because the device ran out of room; bringing them all
   back at once is how it happens again. A device with "every save of my cloud" that still knows it gets them back by
   themselves, as today; that is so after Chromium's clearing. A browser that lost its notes too starts as a new
   device (decision 3).
10. **Removal is by hand only.** No rule of the page removes a save from a device, in the first release. *Yes.*
11. **Two keys,** so that the removal is released after the rest and can be taken back alone. *Yes.*
12. **A new save under the name of a save that is not here:** both are kept without asking, the cloud's under a second
    name. *Yes;* asking each time would be asked in the middle of a game.

### What a player could no longer see or do: needs the owner

It should be nothing, and it is not nothing. On a device with "every save of my cloud" only lines 15 and 16 apply,
and by my recommendation (decision 3) that is every device in use, as long as the browser still knows its way. On a
device that works the new way, against what today's rule would have given it:

| # | What | Today | With the plan | What softens it |
|---|---|---|---|---|
| 1 | The game's own Load window (Restore Saved Game) | Lists every save, once the start has downloaded them | Lists the saves on the device | Saved games lists them all; "every save of my cloud". Decisions 1 and 3 |
| 2 | "Restore Last Saved Game" on the game's start screen | Opens the newest save of all, which the start has brought | Opens the newest save on the device. When a newer one is only in the cloud, the page asks before the game starts: "Get it and play", or "Start without it". After "Start without it" the button opens the newest that is here | It is never without a word: the offer stands where "Getting your cloud saves" stands today, and the bar repeats it. One case stays as today: no connection, and another device saved since this one's last run |
| 3 | The installed app's Continue | The newest save, at once | The newest of both; when it is in the cloud, a download first | The size is shown before |
| 4 | Play, Season review, Download, Download for the PC game and Squad Hub, for a save that is not here | At once, and without a connection | A download first, with its size and a Cancel, and a connection | "Get it here" once; "Bring all here" |
| 5 | The lists of Squad Hub, Progress between saves and Add leagues | Every save | The saves on the device | A line says how many more are in the cloud and leads to Saved games |
| 6 | The year story | Made from every save | Made from the saves on the device: the seasons of the others are not in it | Its screen says so |
| 7 | Download all | Every save in one zip | The saves on the device | The result names the others and offers "Bring all here" |
| 8 | The Career diary | Reads every save in the background, and a career whole before a Delete | Does not read a save that is not here. After a Delete of such a save, only the seasons that the diary had read stay | The career stays as the diary kept it; the Delete's question says so; the deleted save can be brought back for 30 days |
| 9 | The game's Choose Season screen | A star on each season that has a saved game | No star for a season whose only save is in the cloud | - |
| 10 | Online: Host again and Resume | The career's newest file is here | The page looks at the cloud first and fetches the newer one: a wait | Online play needs a connection in any case |
| 11 | Without a connection (a flight, the installed app) | Every save is on every device that has been online | A save that is not here cannot be played | "Bring all here" before; "every save of my cloud" |
| 12 | After the browser cleared the site's storage | The saves come back by themselves | One press brings them. A browser that lost its notes too (Safari after 7 days without a visit) starts as a new device | Decisions 9 and 3 |
| 13 | Move my saves (to the new address) | Every save moves, browser to browser | The saves on the device move. One that is only in the cloud is there after sign-in at the new address | The move's summary says so |
| 14 | A file uploaded under the name of a save that is only in the cloud | Takes that name | Is stored as "… (2)", unless it is that very save | Both are kept |
| 15 | Account's list "Left in the cloud on this device", with its "Get it here" | There | Replaced by a line that leads to Saved games, if the owner takes decision 8 | The same saves and the same button are in Saved games |
| 16 | Delete, for every account with Cloud Saves and on every device | At once in the cloud, with the replaced versions | Kept 30 days, with "Bring back"; "Delete for good" is the second press. If the owner takes decision 6 | It is what makes a Delete safe once a save can be on no device |

Lines 2 to 8 and 10 were in section 1 and not in this list before the second review (C556). Nothing else that a
player has today goes: no column, no button, no screen. Every other change adds a row, a button or a sentence.

## What changed against the first plan, and why

The first plan is commit `2563c3cf` of this branch, by another session. Both plans agree on most of what matters:
nothing leaves a device by itself, a newer version of a save that is here still comes at the start, a download is
whole before anything uses it, the other devices' copies are accidental backups today, and the key taken back gives
today's way again. Where this plan differs:

| The first plan | This plan | Why |
|---|---|---|
| The game's own Load window lists every save in the first build, through changes of the engine at four places | The page only in the first build; the game's window is step 8, after the five things that must be tried first (section 2) | It is not proved, and the first plan says so itself. A load that fails closes the game; with only a part of a save here, Restore Last Saved Game takes an older one without a word; every reader of the folder must first tell a name-only file (C550, C551). The page's way costs nothing when it fails. Its price, a Load window without the saves that are only in the cloud, is softened by decision 3 |
| Today's players get the new way at once, with a tick "Keep all my saves on this device" | A device in use keeps today's way until its player chooses; a new device starts the new way. "At once" is the other choice of decision 3 | "Nothing players have is taken away by the way": on a device in use nothing changes. The first plan names this as the careful choice and does not take it, because a full phone then never notices; here the page offers the change when room is short |
| Deleted saves kept 30 days: one of its decisions | A condition of the first release, live on both servers before it (decision 6; C548, C554) | From the first release on a save can be on no device, so a Delete elsewhere would be final with no copy anywhere |
| A copy may leave when the cloud's list has the version this device recorded and the fingerprint of the bytes here is the cloud's | The same, and the server reads the cloud's copy back whole and compares | The cloud's fingerprint is what the sending page said about its own bytes; nobody compared the cloud's bytes with it (`cloud.mjs:1376-1378`, `1389-1391`). The first plan says the same and relies on the packed file's own check sum on the way |
| Short of room: one press removes several saves not played lately, all but the last 3 on a phone and 10 on a computer | By room, from a list, one press for each save | Saves differ by a factor of almost 20, so a count says little; and the first release of a removal should take one save at a time |
| Saving in the game over a save that is only in the cloud: it goes up over it, the server keeps the earlier one 30 days | Both are kept: the cloud's save gets a second name | In this plan the game cannot ask first, because the name is not in its window. 30 days and three versions are a limit a player may not notice in time |
| The saves of the cloud are name-only files in the engine's folder, and `listSaves` learns to leave them out | Nothing of a save that is not here is in the folder | Every reader of the folder stays right without knowing of the feature (C550, C551) |
| The full-disk hole: found, not tried | Confirmed by the first author's own test since, and fixed on `claude/full-disk-to-cloud` (`7665b825`, in review); this plan builds on it | - |
| Keys `saves-on-demand` and `full-disk-cloud` | `cloud-on-demand` and `cloud-remove-here`; the full-disk part is decision 7 | The removal is the dangerous half: its own key lets it be released later and taken back alone |

Taken over from the first plan, each checked in the code: Choose Season's read of every save; the move to the new
address; Delete account's question; an end of Cloud Saves that is known in advance; the five minutes of Play's
restart; where the vault is off; the decision of 23 December; and that with only the head of a save on the device,
Restore Last Saved Game takes an older one (which corrected a sentence of my own section 2).

## The two reviews, answered: C548 to C551 and C554 to C556

The findings are in `docs/codereview/2026-12-25-cloud-saves-on-demand-plan.md` on `claude/code-review`: C548 to C551
were written against the branch's first plan (`e05c9d4a`), and the second review read this plan at `973f33ea`
(`4a767193`): it leaves C548 and C549 open and adds C554 to C556. (C552 and C553 belong to another branch.) Each has
a short answer under its heading in that file too.

### C548: the main site and the preview share the cloud, and an old Delete there is final

**Taken.** Read: the preview "shares the bucket with the main app: accounts, levels, cloud saves, the library,
reports" (`web/deploy/README.md:177-179`), and today's server deletes a save and its replaced versions at once
(`cloud.mjs:2022-2031`). Section 7 says it now under "Both servers": every server-side safeguard is on the main site
and on the preview before the part of the page that relies on it is shown on either, admins included. That is step
3 before step 4, and step 5 before step 6. What each new thing meets on a page or a server that does not have it yet:

| The new thing | A device on today's page | Today's server |
|---|---|---|
| A save that is not here, on a device that works the new way | Not touched: it downloads every save it lacks, as today | Nothing new is asked of it |
| The device's way and the "away" mark | Not read. They are the new page's own notes, and the two addresses are two devices, each with its own storage | - |
| A cloud save that got a second name | One more save in the cloud: it comes down | The new page asks its own server, which has the call |
| The read-back before a removal | - | A server without it answers nothing: no removal (condition 5) |
| A Delete on a device of today's page | Sends today's Delete | **Deletes at once. No copy is left anywhere** when the save was on no device. Hence the keeping on both servers first |
| The same Delete, once step 3 is released on the main site | A page of before, in a tab left open, sends today's Delete and still says "This cannot be undone" until it is loaded again; the save then stands under the list as kept | Keeps it for 30 days |
| A deleted save in its 30 days, kept by the new server | Does not list it | Removes it on its 30th day and with the account, without knowing it: the hourly job and Delete account work on the whole backup store (`cloud.mjs:1798-1800`, `1666-1670`). Its list of replaced versions does not count it (`cloud.mjs:1222`). To be shown by a test with today's server code before the step goes out |
| The key taken back | The device plans as today again | - |

### C549: a cloud save of a newer release

**Taken.** It stays apart as today: no row with Play, no "Get it here", not in "Bring all here", never the newest
save that the start or Continue offers, and its line with Download stays (`account.js:180-183`, `833`;
`loader.js:1231-1233`). The server refuses to give it to the older site in any case (409 "newer",
`cloud.mjs:178`). It is in The design (Saved games is the one place) and in condition 4 of the removal. Step 2's
table test and step 4's check each get one such save.

### C550: the page reserves memory for the largest save of the folder

**It does not arise in this plan's first build, and it is a condition of step 8.** Read: `reserveSaveRoom` takes
the largest `.sav` of the folder each time the game writes one (`web/room.js:14-28`), and other readers walk the
folder themselves (`loader.js:563-568`, `2197-2201`; `saves.js:201`, `602`). The reviewer ran it: 211 MB in place of
43 MB with one name-only file of 200 MB. In this plan nothing of a save that is not here is put into the folder, so
every one of these reads what it reads today. A later step that lists cloud saves in the game's own window puts
names into the folder, and then needs one function that tells such a file, used by the list and by every direct
reader: it is point 2 of "what must be tried first" (section 2).

### C551: saving in the game over a save that is only in the cloud, with older copies on

**It does not arise in the first build either, for the same reason, and the plan's rule covers the save itself.**
Read: the older copies are made by renaming the save that is in the folder (`files.c:190-217`). With no name-only
file there is nothing to rename: a save written under the name of a cloud save is a new file, no copy is made, and
no copy moves. What would happen to the cloud's save is the rule "A name is never used twice": both are kept, the
cloud's under a second name. For step 8 the finding stands as written: no copy of a name-only file, and the copies
do not move.

### C554: the safeguards came with the removal, but a save can be on no device from the first release on

**Taken, and the order of the steps is changed.** The finding is right from the plan's own rules: with the list and
the start alone, a save made on the laptop never reaches the phone by itself, and a cleared browser no longer gets its
saves back by itself. So what keeps such a save is step 3 now, before the list and the start (step 4): the cloud's 30
days of a deleted save with "Bring back" and "Delete for good", and for the end of Cloud Saves "Bring all here" in
Account's box, Delete account's count, the email's sentence and the terms' three sentences. It is released on the main
site, and live on the preview, before step 4 is shown to anyone. Decisions 5 and 6 say "before the first release", and
decision 6 says what is left if the owner keeps the decision of 23 December. The rule that an account with a known end
day keeps today's way is part of step 2's rules and step 4's start, as before.

### C555: "a device in use keeps today's way" does not hold after its storage is cleared

**Taken: the two sentences were against each other.** The start now says where a device's way is kept (the
browser's small store that Chromium leaves alone, `gonesaves.js:1-9`), that it is written on the first day the
device has the feature and not only at a change, and that a browser which lost that store too starts the new way:
Safari after 7 days without a visit unless the page is on the home screen (`web/README.md:476`), a private window,
browsing data cleared by hand. Decision 9 no longer promises more than that, decision 3 tells the owner that
"nothing changes on a device in use" ends there, with the other way (the account remembers a choice made by hand)
and my reason for not taking it first, and line 12 of the owner's list names it.

### C556: the list for the owner was not complete

**Taken.** The list is a table of 16 lines now, and lines 2 to 8 and 10 are the ones section 1 had and the list did
not: Restore Last Saved Game, the installed app's Continue, the wait and the connection for Play, Season review,
Download and Squad Hub, the lists of Squad Hub, Progress between saves and Add leagues, the year story, Download
all, the Career diary, Host again and Resume. For the first of them the reviewer's proposal and the orchestrator's
wish are in the plan: the newest save is offered before the game starts, where "Getting your cloud saves" stands
today (`loader.js:2700-2703`), with "Get it and play" and "Start without it", so the game's button never opens an
older save without the player having been asked. One case stays as it is today: no connection, and another device
saved since this one's last run.

### The third look, at `fa53284d`: no open finding

The reviewer found all five Fixed (`6df5400b` on `claude/code-review`) and asked for three additions, which are in:

- **The days between the server's half and the page's half of step 3.** I had the server keep first and the page
  follow. The reviewer's point: in those days the main site would still say "This cannot be undone" about a save that
  is kept, and nobody could have a save gone at once. The plan now takes the other way: the keeping, the question and
  the two buttons begin on one day on the main site (A deleted save is kept for 30 days; section 7, The preview
  first). The orchestrator decided the same on 25 December 2026, and decision 6 records it as settled.
- **"This cannot be undone"** is in the list of sentences that change (section 5).
- **A number for the kept deleted saves:** the last 30 of an account (the same part, and section 6 for its cost).

### The small points of both reviews

- **An upload of the very file that the cloud has** would come in as "… (2)": taken, in "A name is never used
  twice" (`saves.js:461-476`).
- **The Christmas week and a draw's prize end like a Membership:** taken, and further than a warning: an account
  whose Cloud Saves have a day on which they end keeps today's way and cannot remove a save from a device (The
  start; decision 5).
- **The full disk:** the first half of that step is gone; it builds on `claude/full-disk-to-cloud`.
- **Condition 2 of the removal and a missing note** (C552 of that branch): the condition's first half, the save
  whole in the browser's storage, is the one that counts, and the plan says so there.
- **The mixture of devices** (the reviewer's third question): the rule "a save here never goes over a cloud save
  that this device does not hold" protects devices of the new way only. A device with "every save of my cloud" holds
  every save after each run, so the case hardly arises there; where it does, today's rule applies: the later save
  wins and the other is kept 30 days.

## After this plan

Nothing is built. The next thing is the owner's answers to section 8; the build then begins with step 1, and with the
keys told to Mike as the skill `early-access` asks.
