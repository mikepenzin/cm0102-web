# What a player can see and do: Saved games, Season review, large data set box

Part of [the plan](../moving-the-screens.md): what is there today, kept as the list to check a move against. Read from the code at commit 969a984 (22 December 2026's foundation and the Careers screen are in it); nothing was run. A row is right when the code says so: where the last part says "Unsure", it is. Before a window moves, its list is read again against main, and each row gets the check that proves it.

Checkout 969a984. Paths are under web/.

## 1. Saved games (`<dialog id="saves">`, index.html:1340-1417)

### Dialog frame and tabs (all tabs)
Code: DRAWS index.html:1340-1417, CSS index.html:526-600, 706-741; loader.js:636-651 (tab keys), 704-718 (showSavesTab). LOGIC modal.js (openModal), keyboard.js:27-55 (keys kept from the game).
Shares: `#saves[data-tab]` and each section's `hidden` attribute drive the CSS (index.html:532-534, 546-547); `#careers` is the Angular screen in the same dialog (loader.js:714); usage.js:10-12 counts clicks on ids `saves-open`, `tab-tactics`, `tab-sets`.
Browser questions: none in the frame.
Checks: nearly every browser check opens `#saves-open` (page-check.cjs, cloud-check, editor-check, review-check, userfiles-check, early-check, careers-check, screens.mjs, i18n-check, focus-check, notkept-check, scout-check, sdl-check, app-check; also make-videos, careers-site).

| See or do | When (state) | Code |
|---|---|---|
| Bar button "Saved games" | hidden until the game runtime is up and the panel is mounted (also in "editor on its own") | index.html:1250; saves.js:889 |
| Button gets a warn dot and title "Little room left in this browser for saves", or title "NOT saved in this browser: {names}. Download before you close this tab." | low space / a save not stored | loader.js:1757-1758 |
| Button hidden and open dialogs closed | game moved to another tab | loader.js:2919-2920 |
| All open dialogs closed before the "NOT saved" question | page about to reload with a save at risk | loader.js:1742-1752 (goWhenKept) |
| Opens by: the button; cloud bar note (when not paused); game's "Open folder"; tour's first card points at it; What's new "Show me" (saves, careers); Squad Hub "Open Databases" (Databases tab) | | loader.js:971, 198-202, 1161, 2474; tour.js:24 |
| Title "Saved games"; dialog itself takes focus (no button outlined) | on open | index.html:1341; modal.js:5-11 |
| Always opens on Saves; save and Tactics/Training notes are cleared | each open | loader.js:716; saves.js:639; tactics.js:123; userfiles.js:219 |
| Tabs "Saves", "Careers", "Tactics", "Training", "Searches", "Printouts", "Databases" | a tab shows only once its section is mounted; bar hidden if neither Tactics nor Databases is mounted | index.html:1343, 532-534 |
| Left/Right (wraps), Home, End move between shown tabs, also with focus on the dialog itself; one Tab stop | keyboard | loader.js:638-651, 711 |
| Tabs wrap; smaller and edge to edge ≤480px (French smaller still) | phone | index.html:536-542 |
| "Close" button; Escape closes; focus returns to the game | | index.html:1416; saves.js:640; loader.js (dialog close → backToGame, 699-702) |
| Keys typed in the dialog never reach the game | dialog open | keyboard.js:27-49 |
| Lists become cards (no header row) and the dialog scrolls as one | ≤640px wide | index.html:564-581 |
| Every text redraws in a new language | language change | saves.js:884-888; loader.js:972,1017,1050; tactics.js:165; userfiles.js:221; setspanel.js:257 |

### Saves tab
Code: DRAWS saves.js:35-75 (row date, ⋯ menu), 549-890 (mountSavesPanel); loader.js:959-969, 1001-1017, 1030-1051 (three cloud boxes). LOGIC saves.js rest (list, store, zip, space, warnings: 77-548), upload.js, pcsave.js, play.js, vault.js, disk.js, zip.js. saves.js is imported by loader, account, datasets, diarybook, editor, report, setspanel, tactics, upload, yearbook, yearcard, and server cloud.mjs:31 (checkSave, SAVE_HEADER).
Shares: `whenCell`, `moreHtml`, `wireMenus` used by Databases (Tactics and user files use `whenCell`); account/cloud sync (account.js status/remove/newer/elsewhere/behind/paused/promo); vault; features `season-review`, `plain-pc-download`, `user-files`, `career-diary` (via keepCareer), Squad Hub (`edit`); events fired `cm-tactics-changed`, `cm-user-files-changed`; `#saves-open` title/dot.
Browser questions: confirm saves.js:698 (remove unreadable), :708 (remove all older copies), :791 (delete save/copy, plus career lines); play.js:39/asked in play() "Open {name}? The game in play closes…"; loader.js:1012 (Reload).
Checks: page-check.cjs, cloud-check, review-check, userfiles-check, careers-check, editor-check, scout-check, early-check, notkept-check, i18n-check, screens.mjs; unit: saves.test.js, savesvault.test.js, upload.test.js (logic).

| See or do | When (state) | Code |
|---|---|---|
| "Your saves stay in this browser." / "Your saves are in this browser and in the cloud." + "Download one to keep a copy on your device or to play it on another one; upload a .sav file to play it here." | no cloud / cloud | saves.js:576; index.html:1347-1348 |
| That first line is replaced by "NOT saved in this browser: {names}. Download before you close this tab." or "This browser keeps no data for the page (a private window?): saves are lost when the tab closes." | save not stored / storage refused | saves.js:576; loader.js:2521, 2726 |
| Warning that the browser can delete saves (three wordings) | cloud on / browser agreed to keep / other | saves.js:501-509, 577 |
| "{name} is not in the cloud yet. Keep this page open until it says Saved to the cloud…" (or N saves) | cloud, a save behind | loader.js:959-964 |
| "{name} on {device} isn't in the cloud yet. Open the game there to finish uploading it." | another device closed with an unsent save | loader.js:1029-1037 |
| "{name} was made on the preview ({release})…" (two wordings) with "Download" button | cloud save of a newer or withdrawn preview release | loader.js:1022-1049 |
| "The site now runs another version of the game … Cloud sync is paused until you reload the page…" (or the NOT saved line) + "Reload" (confirm if game runs; saves stored first) | cloud sync paused | loader.js:998-1016 |
| Promo box: "Sign in with Google to keep your saves on all your devices too, for free." or "Membership keeps your saves… {price}." + "See Membership" (closes dialog, opens Account) | no cloud saves, server has sign-in; hidden otherwise | saves.js:578-580; account.js:1095-1099; loader.js:2520 |
| "{n} save(s), {size} · this browser allows about {room} more"; warn: "… That is little: a save may not fit. …"; empty when no saves | room unknown: first part only; fills in after up to 2 s | saves.js:613-620, 140-168 |
| Table "Save", "Size", "Saved" (date over time), "Cloud" (cloud only), buttons; newest first | .sav files, temp file left out | saves.js:605-606, 585-588 |
| Empty: "No saved games yet. Save in the game (Game Options, Save Game), or upload one." | no saves and no unreadable | saves.js:607 |
| Cloud column: "In the cloud" (+ "Remove", title "Remove from the cloud; it stays here"), "Saving…", "Goes up soon", "Only here", "Not yet", "Too large for the cloud"; refreshes live on cloud changes while open | cloud | saves.js:492, 581-584, 621; account.js:645-654 |
| "Remove" from cloud: "{name} is no longer in the cloud. It stays in this browser." / "{name} was not removed: {why}" / "Reload the page to remove {name} from the cloud…" | cloud; paused | saves.js:751-764 |
| "Play" (title "Load this save in the game"): closes dialog, loads; with a game in play asks, then restarts | engine supports it; saves only | saves.js:586, 717-722; play.js:60-95 |
| Play failure toasts ("{name} did not open: …", "The game is not running now…", "Opening {name}…") | | play.js:24-97 |
| "Season review" ("Review" on phone): closes dialog, opens review | saves only (also in early/locked) | saves.js:596-600, 723-729 |
| Same button dimmed, title and on press note "No finished season yet: the first review comes at the end of the season"; dims later without redrawing the list | save known to have no finished season | saves.js:597-598, 626-636, 726 |
| "Download" (icon on phone, aria-label kept): the file; "Downloaded {name}." / "{name} could not be read: {why}" | saves and older copies | saves.js:481-485, 806-810 |
| ⋯ button "More for {name}": menu opens fixed under/over it, first item focused, follows list scroll, closes on outside click / item / dialog close; Escape closes menu only and refocuses ⋯ | each save and copy row | saves.js:37-75 |
| ⋯ "Edit in Squad Hub" (closes dialog) | saves | saves.js:588, 749-750 |
| ⋯ "Download for the PC game (without the Bosman Edition)" + "Early access" badge for Legends; result note / "… could not be made for the PC game: {why}" | saves; open or early | saves.js:590-594, 732-748 |
| Same item dimmed with "Club Legends have it now · everyone from {date}", "Sign in" (signed out), "Become a Club Legend" | locked | saves.js:593, 731; early.js:30-34 |
| ⋯ "Delete" (red, last): question differs for older copy / in cloud / with older copies; deletes copies too and from cloud; note "{name} is deleted." / "was not deleted: {why}" | all rows | saves.js:765-804 |
| Before the question: "Reading the career of {name} into Careers first…" (after 300 ms, button disabled); question gets career lines ("Its career stays in Careers." etc.); no question if dialog was closed meanwhile | Career diary on | saves.js:530-547, 777-791; diarybook.js keepWhole :654 |
| "Reload the page to delete {name}: it is in the cloud…" | paused and save in cloud | saves.js:755, 769 |
| Unreadable save row: "This browser can no longer read {name}. Upload a copy of it, or remove it." + "Remove" (retries first: "can be read again…"; else confirm; "{name} is removed from this browser.") | vault cannot read it; gone once a copy of same name is uploaded | saves.js:599-604, 688-705 |
| "Older copies ({n}, {size})" closed disclosure: explanation, "Remove all older copies" (confirm; "Removed {n} older copies: {size} free again."), rows with Download and ⋯ Delete | backups exist | saves.js:608-612, 706-716 |
| "Upload a save…" (primary): picker .sav,.zip, multiple; touch: any file | | index.html:1358-1360; saves.js:641; loader.js:1200 |
| Upload takes: a save under any name, zip (saves, tactics, training, searches; not backups), gzip; renames (" (2)") and notes what it did | | saves.js:813-882, 379-387; upload.js:32-172 |
| Refusals: empty, too short, damaged, not a save, RAR, 7z, PNG/JPEG/GIF/PDF, web page, data set file, text, bad gzip, zip with no save | | upload.js:55-78, 118-126; saves.js:185-199 |
| "Storing {name} ({size})…" for big files; "it was not stored: {why}" incl. browser-has-no-room text | >50 MB / error | saves.js:826-835, 112-118 |
| Result lines: "Uploaded {names}. Press Play…" or "…Open Restore Saved Game…"; "{names} is/are tactic(s)/training schedule(s)/search(es)…"; "…their tabs in Saved games are for Club Legends for now." | per upload; last: user-files locked | saves.js:851-882 |
| "Download all" (title "One zip of every save, older copy, tactic, training schedule, search, printout and data set…"): "Packing {n} files ({size}): {pct}%", button disabled; "Downloaded …"; "Left out…: {names}."; "There is nothing to download yet."; "The zip was not made: {why}" | | saves.js:642-686, 447-468 |
| Button becomes "Download part {part} of {parts}" + "A zip holds 4 GB…" | over 3.5 GB; part counter kept for the visit | saves.js:645-646, 672-678 |
| Note area (multi-line, role=status, red when bad); "Send to the developer" link (#saves-report) closes dialog and opens report with refused files | bad, or files refused | saves.js:556-571 |

### Tactics tab
Code: DRAWS tactics.js:106-167, index.html:1364-1373. LOGIC tactics.js:1-105 (list, check, naming; imported by saves.js, upload.js; tacticsync.js separate, imported by server cloud.mjs:35).
Shares: tactics cloud sync (tacticsync.js: `removed`, `run`; no visible state here); event `cm-tactics-changed`; `whenCell`; tactics.js imports i18n.js (so reached by the server through saves.js).
Browser questions: confirm tactics.js:129.
Checks: page-check.cjs, cloud-check, screens.mjs; unit tactics.test.js, tacticsync.test.js.

| See or do | When (state) | Code |
|---|---|---|
| Intro text (Save As, download for PC game, upload .tct, .pct works; heading hidden by CSS) | | index.html:1365-1368, 559 |
| Table "Tactic", "Size" (KB), "Saved", buttons; by name, no extension | | tactics.js:115-119, 40-52 |
| Empty: "No tactics yet. On the tactics screen use Tactics, Save As, or upload one." | | tactics.js:120 |
| "Download": "Downloaded {name}. On a PC it goes in the folder tactics…" / "{name} could not be read: {why}" | | tactics.js:135-142 |
| "Delete" (red link): confirm; also from cloud; "The tactic {name} is deleted." / "was not deleted" | | tactics.js:126-133 |
| "Upload a tactic…": any file type, multiple; zips searched; preset .pct converted; name gets .tct, " (2)" if taken | | tactics.js:124, 144-160, 54-105 |
| "Uploaded {names}. On the tactics screen use Tactics, Load to use it."; per-file "too short / too large / not a tactic / holds no tactic" (red if all refused) | | tactics.js:159-160, 56-66 |

### Training, Searches, Printouts tabs
Code: DRAWS userfiles.js:141-224, index.html:1374-1399, CSS 520-523. LOGIC userfiles.js:30-140 (imported by saves.js, upload.js).
Shares: feature key `user-files` (early/locked, also gates zip restore in Saves); account (sign in, join, redraw on change); event `cm-user-files-changed`; `whenCell`. No cloud sync.
Browser questions: confirm userfiles.js:172.
Checks: userfiles-check.mjs; unit userfiles.test.js.

| See or do | When (state) | Code |
|---|---|---|
| Intro per tab (three texts) | | userfiles.js:59-72, 157 |
| "Early access" badge after the intro | Club Legend while early | userfiles.js:157 |
| Locked line with date, "Sign in" (closes dialog, opens Account), "Become a Club Legend"; list and buttons hidden; tabs still shown | locked | userfiles.js:153-158, 211-214; loader.js:2532 |
| Table "Name", "Size", "Saved", buttons; by name | | userfiles.js:160-163 |
| Empty: "No training schedules yet…", "No searches yet…", "No printouts yet…" | | userfiles.js:62,66,70,164 |
| "Download" (.txt as text/plain): "Downloaded {name}." / "could not be read" | | userfiles.js:178-185 |
| "Delete": confirm; "{name} is deleted." / "was not deleted" | | userfiles.js:169-176 |
| "Upload a training schedule…" / "Upload a search…" (no Upload on Printouts); any file, multiple, zips searched | | userfiles.js:165, 187-209 |
| "Uploaded {names}. …Load Training Schedule." / "…Load Short List, or on the search screen." | | userfiles.js:63,67,207 |
| "{name} is locked with a manager's password: the game asks for it when you load it." | search with password | userfiles.js:201 |
| Refusals: too short, too large, not one, zip holds none | | userfiles.js:36-55, 117-130 |

### Databases tab (Data sets)
Code: DRAWS setspanel.js (all, 1-261), index.html:1400-1414, CSS 415-435, 505-518, 694-705. LOGIC datasets.js (list, zip, write, choose, cloud sync; imported by loader, setspanel, editor `noteSeason`), dataset.js.
Shares: data set cloud sync (`createSetSync`, also told by Squad Hub: loader.js onSetChange); Squad Hub (`edit`, `create`); library /api/library (server library.mjs) with early.js locks; account; `moreHtml/wireMenus/whenCell`; writes settings.txt on older engine; `#sets-file` accept removed on touch.
Browser questions: prompt setspanel.js:87; confirm setspanel.js:142.
Checks: cloud-check, editor-check, early-check, page-check.cjs, screens.mjs, i18n-check (make-videos too); unit datasets.test.js, dataset*.test.js.

| See or do | When (state) | Code |
|---|---|---|
| Three numbered steps: "Upload a database, or make one from the game's data" (or "Get a database below, or upload your own" when library has entries), "Press Use, choose its season", "Start a new game" | | index.html:1402-1405; setspanel.js:170 |
| Heading "Your data sets"; table "Data set", "Size" (MB), "Changed", "Cloud" (cloud only) | | index.html:1406; setspanel.js:43-51 |
| Empty: "No data sets yet. Upload one, or make one…" / "…Get one from the list below…" | without / with library | setspanel.js:38-42 |
| Cloud: "In the cloud" (+"Remove"), "Saving…", "Only here", "Not yet", "From the library"; live redraw | cloud | setspanel.js:17, 36, 47-48 |
| "Remove": "…no longer in the cloud. It stays in this browser." / "was not removed" | cloud | setspanel.js:153-158 |
| "Use" (primary) toggles a row under it: "Season of the next new game" select 2001/02–2025/26 (default the set's season, else 2001/02), "Use for my next new game", explanation | one row open | setspanel.js:50-56, 108 |
| After: "The next new game starts {name} in {season}…" or "…chosen … from the next start of this page. Reload…"; "was not chosen: {why}" | new engine / old engine or editor-alone | setspanel.js:109-121; datasets.js:152-168 |
| "Download": "Packing {name}…", then "Downloaded {name}.zip. The desktop Bosman Edition takes it too…" / "was not packed" | | setspanel.js:124-138 |
| ⋯ "Edit in Squad Hub" (closes dialog; large set may show the box, §3) | | setspanel.js:123 |
| ⋯ "Delete": confirm (cloud wording); "{name} is deleted." | | setspanel.js:140-151 |
| "Upload a data set…": .zip (several sets) or the .dat files, multiple | | setspanel.js:253, 59-100; index.html:1411 |
| "A name for this data set:" (default "Uploaded data set"); Cancel drops it silently | .dat upload | setspanel.js:87-88 |
| "Reading {name}…"; "Uploaded {names}. Use one to start a new game with it."; refusals: .rar/.7z, other types, missing files, zip holds no data set | | setspanel.js:64-101; datasets.js:146-149 |
| "New data set…": closes dialog, opens Squad Hub | | setspanel.js:254 |
| Hint "Upload a .zip, or the .dat files together (unpack a .rar or .7z first)." | | index.html:1410 |
| "Available to download · {n} databases, free": table "Database" (title picture or season box, name, note), "Season", "Size" | server has a library and it has entries; list re-asked at most each 60 s and on account change | setspanel.js:171-197, 259 |
| "Get" / "Get again"; all library buttons disabled meanwhile; "Getting {name}: {pct}%" | open or early | setspanel.js:180-181, 198-239 |
| After Get: its Use row opens, dialog scrolls to top, "{name} is here, for {season}…" (or latest-season wording); "did not come: {why}" | | setspanel.js:240-251 |
| "Early access" badge | early, Club Legend | setspanel.js:177 |
| Locked row dimmed, locked line with "Sign in" / "Become a Club Legend", no Get | locked | setspanel.js:176-181, 233-234; index.html:435 |
| Library list scrolls in its own box with minimum height at 4+ rows; on phone part of the one dialog scroll | | index.html:423-426, 580 |

## 2. Season review (`<dialog id="review">`, index.html:1419-1423)
Code: DRAWS review.js:136-333 (mountReview), 97-133 (picture on canvas), CSS index.html:747-790. LOGIC review.js:14-96 (formats, tableRows, headline, shareText; `feeText`, `SITE` imported by yearcard.js:16), career.js (data only), sharing.js (link, share, save), early.js. Only loader.js:18 mounts it; no server import (shares go to /api/shares).
Shares: opened from Saves rows (saves.js:723-729), Squad Hub head "Season review" button (editor.js:323, 1381; index.html editor head) and Careers tab (loader.js:2470, app/src/careers/career.ts:95, with place/year/club/half); feature key `season-review`; localStorage `cm0102-review-known` dims the Saves button; `onCareer` feeds the year ledger; account change redraws (loader.js:2464).
Browser questions: none.
Checks: review-check.mjs, careers-check.mjs, early-check.mjs.

**Moved (step 1, `claude/angular-review`):** the window is `web/app/src/review` now; the Code column names the plain page before it. `review.js` keeps the reading, the picture, the texts that others share and Saves' dimmed button. Every row is there: `test/screen-dump.mjs review` gave the same in all 224 steps on main and on the branch. Held by review-check, early-check (the locked line), careers-check (from Careers) and `review.spec.ts` (a save or a season that cannot be read, the default manager, the language, the text selected when copying is refused).

| See or do | When (state) | Code |
|---|---|---|
| Title "Season review", "Early access" badge | badge: early | review.js:146 |
| Locked line (date, "Sign in" closes and opens Account, "Become a Club Legend") + "A review of each finished season of your career, with a picture to share." | locked | review.js:147-150, 256-258 |
| "Close" / Escape; a read under way is dropped | | review.js:140-142 |
| Over Saved games (from Careers) or Squad Hub; from a Saves row Saved games is closed first | | saves.js:727; loader.js:2470 |
| "Reading the saved game…" | while loading | review.js:285 |
| "This saved game cannot be reviewed: {why}" | read fails | review.js:298-299 |
| "No finished season yet: the first review comes at the end of the season" | none | review.js:159 |
| Seasons view: save's file name | | review.js:165 |
| "Manager" select (name, club); default the one with most finished seasons | more than one manager | review.js:160-164, 172-173 |
| Season list: year, club, month (half seasons), "{pos} in the {league}", trophies (gold); "Review" button | finished | review.js:165-171 |
| "Running season" row, no button | current | review.js:167 |
| "This season cannot be reviewed: {why}" toast | build fails | review.js:252 |
| Review view: manager, "{club} {season}", "← Seasons" | | review.js:213-214 |
| Trophy chips; "Final lost: {comp}" | | review.js:184-185 |
| League table "#, Club, P, W, D, L, GF, GA, Pts": top 5, around the club (highlighted), bottom 3, "…" gaps; scrolls sideways | table known | review.js:181-183, 51-61 |
| Fact cards (only those known): Top scorer, Player of the season (+Next), Biggest signing, Biggest sale, Biggest win, Worst defeat, All competitions, League (points clear/behind); one column ≤560px | | review.js:186-212; index.html (rv-facts) |
| "Not certain: the players in the save have {found} league goals, the club scored {total}." | mismatch | review.js:192 |
| Note that retired players may be missing | unsure | review.js:216 |
| Note on two tables a season | half season | review.js:217 |
| "Make a picture to share" | | review.js:218, 263 |
| Picture view: title, "← Review", 1200×675 picture (aria-label = text) | | review.js:222-233 |
| Share text shown below; updated with the link once made (or made earlier) | | review.js:229, 234, 241-242 |
| "Share": phone share sheet (link or picture file; "Your link is ready: press Share again."); computer copies text+link ("Text and link copied…"), else saves picture ("Picture saved and text copied…") | | review.js:265; sharing.js:81-127 |
| "Save picture" PNG "{club} {season}.png" | | review.js:264; sharing.js:74-79 |
| "Copy text": "Copied", else the text gets selected | | review.js:266-269 |
| "Signed in, Share makes a link to this picture that anyone with the link can open." | | review.js:230 |
| From Careers: opens straight on that season; "← Seasons" goes to the list; falls back to the list if not found | | review.js:275-296 |
| Redraws in a new language while open | | review.js:302 |

## 3. A large data set box (`<dialog id="bigset-ask">`, index.html:1629-1634)
Code: DRAWS loader.js:2075-2098 (askBigSet), index.html:1629-1634, CSS 622-623. LOGIC bigset.js (threshold, player count, reload note; `setPlayers` imported by editor.js:17), loader.js:2059-2073 (opensAlone), 2102-2139 (reload, back to game, alone screen), editor.js:374-385. No server import.
Shares: Squad Hub's open of a data set (editor.js:385); appleMobile(), `running`, `_rt_web_in_game`; sessionStorage `cm0102-editor-alone`; onPageKey; onLanguage.
Browser questions: none (it is its own box).
Checks: editor-check.mjs (bigset block from ~line 180); unit bigset.test.js (logic only).

| See or do | When (state) | Code |
|---|---|---|
| Box appears on opening a data set of ≥150,000 players | iPhone/iPad, game running; otherwise opens in place | loader.js:2063-2065; bigset.js:14, 33 |
| Title "A large data set" | | index.html:1630 |
| "{name} is a large data set ({n} players). On an iPhone or iPad…" (number in the language's format) | | loader.js:2079-2080 |
| "Save your game first: what you did since your last save is lost. To save now, press Cancel and save in the game." | a game is loaded (or engine cannot say) | loader.js:2081, 2068 |
| "Open it here anyway opens it beside the game, as before; the browser may then close the tab." | always | loader.js:2082 |
| "Open it on its own (recommended)" (primary): saves stored, page reloads with editor only | | loader.js:2092, 2104-2127 |
| "Open it here anyway" | | loader.js:2093, 2071 |
| "Cancel" or Escape: nothing opens | | loader.js:2094-2095 |
| Enter with focus on the box itself = on its own | keyboard | loader.js:2089 |
| Words follow a language change while open | | loader.js:2087 |
| Buttons wrap; width ≤520px | phone | index.html:622-623 |
| After "on its own": "Opening the editor on its own…", toasts "The game is still saving. Try again in a moment." / "This browser does not let the page keep a note…" | after the box (overlay/toast) | loader.js:2106-2121 |
| Then "The editor, on its own" screen with "Back to the game" and "Squad Hub"; status line same; data set opens | the reloaded visit | loader.js:2131-2139 |

### Unsure
- Line numbers marked "~" (diarybook.js keepWhole :654 is exact; bigset block in editor-check ~180) were not re-numbered one by one.
- "Checks" lists come from grepping ids/selectors in web/test, not from running them or reading each flow; make-videos.mjs, make-video-save.mjs and careers-site.mjs look like tools rather than checks.
- account.js promo returns null when the server has no free plan figure (`me.offer?.free === undefined`); which servers that covers was not traced.
- upload.js messages say "under Data sets below" although the tab is labelled "Databases" and has no "below"; taken as is from upload.js:57,108,112.
- diarybook.js keepWhole outcomes beyond the texts in saves.js:530-547 were not traced.
- The on-screen behaviour of native Escape while a ⋯ menu is open in Safari/iOS was not verified (code path only: saves.js:66-74).
