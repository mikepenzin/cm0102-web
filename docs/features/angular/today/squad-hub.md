# Squad Hub (`<dialog id="editor">`): what a player can see and do

Part of [the plan](../moving-the-screens.md): what is there today, kept as the list to check a move against. Read from the code at commit 969a984 (22 December 2026's foundation and the Careers screen are in it); nothing was run. A row is right when the code says so: where the last part says "Unsure", it is. Before a window moves, its list is read again against main, and each row gets the check that proves it.

All paths are under `web/`, line numbers at commit 969a984. Read from code; nothing was run.

### Home of Squad Hub
Code: draws: editor.js showHome 258-281, createSet 283-303, deleteSet 306-316, click wiring 1374-1379; index.html 1444 (#editor-home). Logic: editor.js dataSetNameProblem 55-65, dataSets/gameFiles 237-254; saves.js listSaves 184; dataset.js DATA_SET_FILES. Importers: editor.js←loader.js:16; dataset.js←cloud.mjs:32 (server), datasets.js:5, setspanel.js:7, upload.js:12.
Shares: FS user folder and Databases/ (with Saved games/Databases), sync(), onSetChange→cloud set sync (loader.js:2489), datasets.js noteSeason, openDatabases (loader.js:2474).
Browser questions: confirm() delete a data set, editor.js:307.
Checks: test/editor-check.mjs (home, new set, name refusal, Open Databases, Delete when on its own), scout-check.mjs, ownclub-check.mjs, screens.mjs.

**Moved (step 9, `claude/angular-create`):** the home is `web/app/src/hub/hub-home.ts` now, and `hub.js` lists, makes and deletes the data sets
(`sets()`, `makeSet()`, `removeSet()`); the Code column names the plain page before it. Pictures and `test/screen-dump.mjs` (`create`) show no difference.

| See or do | When (state) | Code |
|---|---|---|
| Title "Squad Hub"; no "← Squad Hub", no Season review, no Save | on the home | editor.js:261-269 |
| Heading "A saved game" with line "Change the players of a career: … Load the save in the game afterwards." | always | editor.js:271 |
| One row per save (name, button "Edit"), newest first; backups/older copies not listed | saves exist | editor.js:272, saves.js:181-184 |
| "No saved games yet." | none | editor.js:272 |
| Heading "A data set, for new games" with explanation (about 60 MB each) | always | editor.js:273 |
| One row per data set (name, "Edit"), by name; only folders holding all database files | sets exist | editor.js:237-244, 274-275 |
| "Delete" link on a data set row | only when openDatabases is null (editor on its own) | editor.js:275, loader.js:2474 |
| Delete asks; then "{name} is deleted." or "{name} was not deleted: {why}"; home redrawn | on Delete | editor.js:306-316 |
| Name field, placeholder "Name, for example My data set", max 60 (Enter does nothing: no handler) | always | editor.js:276 |
| Button "New data set": "Copying the game's database…", copies game data, opens it, "{name} is ready. Change players or add new ones, then save it." | valid name | editor.js:283-299 |
| Refusals: empty, over 60, bad characters or leading dot, month/season + year, name taken | invalid name | editor.js:55-65, 286 |
| "The data set was not made: {why}" | copy fails | editor.js:300-302 |
| Line "Use, download, upload, delete: Saved games, Databases." and link "Open Databases" (closes Hub, opens that tab) | not on its own | editor.js:278-279, loader.js:2474 |
| Language change redraws the home and keeps the typed name | open | editor.js:1407-1410 |

### Head (file name, Save, Season review, Back to the game, Close) and tab bar
Code: draws: index.html 1440-1443, 1446-1452, CSS 965-972, 1141-1167; editor.js say 211-215, dirty 217-227, showEditing 321-340, save 1245-1302, wiring 1381-1404. Logic: savedit.js toBlob, dataset.js output(), saves.js copyFile/storeSave (371, 308).
Shares: `edited` set and `model` (all tabs), note line (all tabs), review.js (loader.js:2461), sync(), breadcrumb (onActivity loader.js:2474), usage.js:14-18 counts clicks by these ids, early.js badge.
Browser questions: confirm() editor.js:1383 (← Squad Hub), 1389 (Close/Escape), 1398 (Back to the game).
Checks: editor-check.mjs (title, Save, backups, Escape, Close, back-game), review-check.mjs (#editor-review), scout-check.mjs (tabs).

| See or do | When (state) | Code |
|---|---|---|
| "← Squad Hub" goes home; asks "{n} players changed and not saved. Leave without saving?" | a save/set open; hidden on a phone while a right panel shows | editor.js:327, 1382-1386; index.html:1151 |
| Title = save's file name or data set's name (the #editor-file span is always empty) | open | editor.js:331-332 |
| "Back to the game" (reloads with the game); asks "…Close without saving?" | editor on its own only (also on the home) | editor.js:1396-1401, loader.js:2124 |
| "Season review" opens the review dialog over the Hub | a save open (not a data set) | editor.js:326, 1381 |
| Save button hidden until a change | no change | editor.js:218-219 |
| Label "Save the game file ({n} changed)" / "Save the data set ({n} changed)"; phone "Save ({n})", full text as title/aria-label | has changes; n counts players, clubs, staff, shortlist and scout flags | editor.js:217-230 |
| Saving: "Writing the game file…"/"Writing the data set…", button disabled | on Save | editor.js:1246-1249 |
| Save game: older copy "<name> (before edit).sav" once per open, then stored under same name; "Saved: {n} player(s) changed in {name}. The file as it was is in Saved games, Older copies." plus "Load the save in the game to play with the changes." if running | save | editor.js:1270-1296 |
| Save set: writes files, reopens the set (back to Players, search/panel cleared, Create club and "Made here" reset; large-set iPhone question can show again); "Saved: {n} … To play with it: Saved games, Databases, Use." | data set | editor.js:1251-1267, 384-386, 340 |
| "Nothing was written: {why}" | write fails | editor.js:1297-1301 |
| "Close" closes; asks "{n} players changed and not saved. Close without saving?" | changes | editor.js:1388-1394 |
| Escape = Close (same question when changed) | any | editor.js:1402-1403 |
| Note line (role=status), red for errors, re-said in a new language | always | index.html:1443, editor.js:210-215, 1426 |
| Tabs, save: "Players", "Scout", "Staff", "Clubs"; data set: "Players", "Create club", "Create player" | open | editor.js:336-338 |
| Arrow left/right, Home, End switch tabs with the tab bar or the dialog itself focused; the code cycles over hidden tabs too | keyboard | editor.js:1317-1329 |
| Switching tabs empties the right panel; search and filters shown only on Players | switch | editor.js:773-803 |
| Phone ≤560px: two-line head | open | index.html:1160-1167 |

### Players list and filters
Code: draws: index.html 1453-1460; editor.js drawNations 731-737, drawClubChoices/drawLeagues 743-758, results 760-768, wiring 1306-1315, typeKey 1330-1335. Logic: savedit.js search 750-758, filterPlayers 582-590; dataset.js search 293-301. savedit.js←dataset.js, shortlist.js, scout.js, career.js, pcsave.js, savepieces.js.
Shares: model, `edited` (dot), `current` (highlight), right panel; features `nationality` (also Scout), `league-club`.
Browser questions: none.
Checks: editor-check.mjs, scout-check.mjs (#editor-nation/league/club), savedit.test.js, dataset.test.js.

| See or do | When (state) | Code |
|---|---|---|
| "Opening the saved game…" / "Opening the data set…" | loading | editor.js:346, 390 |
| Note "Loaded in the game now? Save here, then load it again in the game: …" | save opened with game running | editor.js:347 |
| "This file cannot be edited: {why}" / "This data set cannot be edited: {why}", list empty | open fails | editor.js:357-361, 418-422 |
| Note "Dates are shown as the game uses them for {season}. This data keeps them {n} years earlier…" | shifted data set | editor.js:408-415 |
| Search "Search a player or a club" (all words, accents folded, name or club; 120 ms pause) | Players tab | index.html:1453, editor.js:1314, savedit.js:750-753 |
| Order: names containing the words first, then current ability (data set then name) | always | savedit.js:756-757, dataset.js:299-300 |
| Row: name; club or "No club" · position · birth year; CA/PA at right | each player | editor.js:764-765 |
| Orange dot after name = changed; border = open player | edited/current | editor.js:764, index.html (.ed-row.edited/.on) |
| At most 80 rows (no paging, no "more" line); up to 5000 with a league or club chosen | | editor.js:762-763 |
| "No player of that name." (also when filters give none) | empty | editor.js:767 |
| "Any nationality" + nations of the players | nationality open/early (hidden when locked, no line) | editor.js:731-737 |
| "Any league" + leagues; "Any club" + clubs of the chosen league (club kept if still in it) | league-club open | editor.js:743-758 |
| "Early access" badge beside the two lists | early, Club Legend | editor.js:751 |
| Locked line "Club Legends have it now · everyone from {date}" with "Sign in" / "Become a Club Legend" | league-club locked | editor.js:752-753, 1310-1313, early.js:30-35 |
| Click a row opens the form | | editor.js:1315 |
| "Add a player" | data set only | editor.js:335, 1380 |
| Typing a letter with the dialog focused goes into search | computer, Players tab | editor.js:1330-1335 |
| Phone ≤760px: list and form shown one at a time | narrow | index.html:1141-1146 |
| Right panel empty text "Pick a player from the list to change him." (same attribute on every tab) | nothing picked | index.html:1466, .ed-form:empty CSS |

**Moved (step 8, first merge, `claude/angular-players`):** the list with its search and filters is `web/app/src/hub/hub-players.ts` now; the Code
column names the plain page before it. Small differences: the choices "Any
nationality", "Any league" and "Any club" follow a change of language (before, they stayed as they were when the file was opened); the row
pressed keeps the focus. A long list (a league) comes in parts, 200 rows at a time.

### A player's form (all tabs)
Code: draws: editor.js templates 860-878, label lists 871-901, moreHtml 909-965, tabsHtml 967-982, show 1038-1137, refresh 1159-1193, colours 89-100, money focus 447-450. Logic: editor.js moreOf 984-1027, apply 1195-1241, newPlayer/clubByLabel/band 1138-1157; savedit.js read/readMore/write/writeMore/loadMore; dataset.js read/write/add/addMade, layoutProblem 156-160.
Shares: form element with Staff/Clubs/Create club/player; `current`, `edited`, `formTabs`, `picks`, `index` (scoutUpdate); features `player-details`, `attribute-colours` (localStorage cm0102-attribute-colours, also gamecolours.js/Settings), `own-club` (format-2 add), Shortlist buttons (part below), scoutAccess (Membership).
Browser questions: none.
Checks: editor-check.mjs, scout-check.mjs (GK tabs, preferences, money, Red for the best), ownclub-check.mjs (#editor-layout), savedit/dataset tests.

| See or do | When (state) | Code |
|---|---|---|
| "← Players" back link | phone | editor.js:1078, 1100; index.html:1146 |
| Head: name, "club · nation"; "Undo changes" once changed ("{name} is as he was.") | existing player | editor.js:1065-1066, 1113-1121, 1191 |
| New player: "A new player", "Add this player", "Clear", "Attributes left at 0 are random…" | data set, Add a player | editor.js:1063-1064, 1102-1104 |
| One line instead of the form: unsupported layout, or own-club locked line (Sign in/Become) | new player; bad layout, or format-2 set and own-club locked | editor.js:1045-1057 |
| Data set "Name and club": "First name", "Surname", "Known as (optional)", "Nationality", "Second nationality"/"None", "Club" text with suggestions, "Contract ends" | data set | editor.js:1068-1076 |
| New player: choosing a club sets Nationality to the club's | data set add | editor.js:1133-1135 |
| 'There is no club called "{club}". …' and name errors (needs a name, >50 letters, unshowable letter, squad full, national team) | data set write | editor.js:1208-1213, 1238-1240; dataset.js:65-70, 385-401 |
| "Ability and age": "Current ability", "Potential ability", "Born", explanatory lines differ save/set | always | editor.js:1081-1086 |
| "Colours": "Green for the best"/"Red for the best" (+ badge) | attribute-colours not locked (else absent, no line) | editor.js:90-99 |
| "Positions" "0 to 20; 20 is natural": 12 boxes GK SW D DM M AM F WB R L C FR, full name on hover | always | editor.js:1087-1089 |
| Attribute groups Technical, Mental, Physical, Goalkeeping, Hidden ("the game does not show these"); set: "0 is random" | always | editor.js:1090-1092 |
| Values coloured by band (≤5, ≤10, ≤15, more; 0 none), recoloured as typed; changed field bordered | | editor.js:1125-1131, 1152-1155 |
| Change applies on leaving the field; "Applied. Save the game file/data set to keep the changes." ; "Added. …" | change | editor.js:1123, 1195-1237 |
| Red "Applied. {name} shows {value}…: with this ability the game cannot show it as asked." | save | editor.js:1232-1236 |
| Wheel over a focused number box does not change it | any number box | ui.js:30-37 |
| Sub-tabs "Details", "Attributes", "Personality", "Contract", "Unhappiness", "Loan" (empty ones absent; choice kept between players; click only, no arrow keys) | save, Membership access, player-details not locked; else one long form with no locked line | editor.js:967-982, 1093-1096 |
| Details: Nationality, Second nationality, Caps, International goals, Transfer value; ticks Club first team/reserve squad; National squad and Registered for Europe disabled; "Retiring at the end of the season."/"Retired."; Early access badge | sub-tabs | editor.js:916-924 |
| Details: "Playing condition": Condition (%), Fitness Normal/Exhausted/Lacking match practice | if record | editor.js:925-929 |
| Attributes: "Reputation and morale": Home/Current/World reputation, Morale | player record | editor.js:930-933 |
| Personality: 7 boxes + 4×N preference boxes (Favourite/Disliked players and staff, clubs); type for 20 suggestions; "None" | | editor.js:934-941, 505-521 |
| "pick a name from the list" refusal | preference text not offered | editor.js:997-1005 |
| Contract: wage, squad number, start/end, status, played/missed in a row, 4 bonuses/fee, 8 release clause ticks, 4 transfer ticks, note | contract exists | editor.js:942-958 |
| Unhappiness: grievance ticks (31) and "Unhappy with the club" ticks (14) | contract exists | editor.js:881-901, 959-961 |
| Loan: wage contribution, status, start, end, cup and parent-club ticks | on loan | editor.js:962-965 |
| Money boxes: separators; focus gives plain digits selected | | editor.js:447-450, 878 |
| Form first drawn without sub-tabs, redrawn once details are read | save, first form | editor.js:1029-1035, 1040 |

**Moved (step 8, second merge, `claude/angular-player-form`):** the form is `web/app/src/hub/hub-player.ts` now, with the groups of `more.ts`; the
Code column names the plain page before it. `test/screen-dump.mjs` found 556 of 2240 steps (`players`) and 254 of 1472
(`set`) not the same, all for the reasons below; no saved file differs. Small differences:

- A number over or under what the file holds shows as it was cut (999 becomes 200); before, the text typed stayed in the box. A date of birth
  taken out of a saved game's player comes back at once: the save keeps it, before too.
- A name in Preferences that is none of those offered, or an unknown club of a data set's player, no longer stops the later changes of the form.
- A change of the language leaves the form as it is, so Undo changes stays; before, it was gone.
- Undo changes names him as he was, not as he was called when changed. A made player's form keeps "← Squad" and Make him again after it.
- On a phone, a tap on a tick or button right after typing works at the first try: the line above the form got shorter under the finger
  before, and the tap missed. Staff and Clubs too.
- With a screen reader's press, which leaves the focus in the box, what was typed is kept too (before, it was lost with the form).
- "Clear" in Create player keeps that tab's title and button.

### Scout
Code: draws: index.html 1461, CSS 1071-1093; editor.js drawFilters 805-828, runScout 831-858, found.onclick 1338-1348, filtersBox 1350-1373. Logic: scout.js 17-104 (scoutIndex, scoutUpdate, scout, presetFilters, scoutAccess, keptAccess, inviteKind, freeCut). scout.js←editor.js:13, loader.js:24.
Shares: `filters` (kept for the whole page visit, across files), `index`, `manager`/`lists`, `current`; features `nationality`, `shortlist`, `scout-request`; account Membership (cm0102-member, loader.js:845-846); event `cm-scout` → drawui.js:112 (draw use).
Browser questions: none.
Checks: scout-check.mjs, test/scout.test.js.

| See or do | When (state) | Code |
|---|---|---|
| Tab "Scout" | save only | editor.js:337 |
| "Reading the players of this save…" | first search | editor.js:833-839 |
| "Manager" list (badge) | 2+ human managers and shortlist or scout-request open | editor.js:812-815 |
| "Presets": "Wonderkids", "19 or younger, potential 180 or more" (clears others) | | editor.js:817-818, 1350-1357; scout.js:70-77 |
| "Age" from – to | | editor.js:819 |
| "Nationality" list | nationality not locked (else absent, no line) | editor.js:820-821 |
| "Position" ("Any position"; counts rating ≥15) | | editor.js:822-823; scout.js:58 |
| "Potential ≥", "Ability ≥" | | editor.js:824-825 |
| "Attributes": 3 rows of "An attribute" + "≥" 1-20 | | editor.js:826-827 |
| Searches 250 ms after a change | | editor.js:1369-1372 |
| Row: name; "{age} years" · club/"No club" · position · filtered attribute values; CA/PA; open one highlighted | | editor.js:847-848 |
| Sorted PA, CA, name; no column sorting | | scout.js:66 |
| At most 100 rows; "And {n} more: narrow the filters to see them." | member | scout.js:14; editor.js:857 |
| "No player matches these filters." | none | editor.js:850 |
| Free: 3 rows, up to 5 blank shapes, "The Scout is part of Membership: {n} more players match." | not member, something buyable | editor.js:851-856; scout.js:86-97 |
| Button "Sign in" / "Become a member" / "Sign in with Google, free" opens Account; none if account unknown | with the line above | editor.js:852, 1339; scout.js:99-104 |
| Everyone sees all where there are no accounts or nothing to buy; offline member keeps last answer | | scout.js:83-91 |
| Click row opens the player's form; phone "← Players" returns to results, filters kept | | editor.js:1346-1347, 1100 |
| Account change while open redraws the matches | | editor.js:1433 |
| "Sort by": "Potential" / "Value for money" (badge) | value-for-money not locked (added 23 December 2026) | main d06e969a: editor.js worthHtml |
| "Value for money" with the locked line in the choice's place | locked | same |
| Under it "His value and a year's wages, against what players of his ability usually cost in this save.", and "Value up to" £ (any language's thousands, shown as understood when left) | Value for money chosen | same, filtersBox.oninput, onchange |
| On each row " · value £4m, £20k a week · **£104k below the usual**" (or above; "wage not known" without a contract); retired players left out | Value for money chosen | worthText; scout.js scoutPrices |
| Button "Export to a spreadsheet" over the rows (badge): "<save> Scout.xlsx", the rows on the screen with what each shows | scout-export not locked, a match there (added 23 December 2026) | exportHtml, exportShown; scout.js sheetFile |
| "Export to a spreadsheet" with the locked line | locked, a match there | exportHtml |

### Shortlist (Scout to shortlist; Scout a player)
Code: draws: editor.js starHtml/eyeHtml 132-158, drawFor 174-192, drawAsked/ListedButton 193-208. Logic: editor.js readLists 115-129, toggleListed 136-149, toggleAsked 160-172; shortlist.js (parseSearches, writeSearches, scoutManager; no DOM). shortlist.js←editor.js:14.
Shares: `lists` (also Staff's human managers, editor.js:631), `manager` in localStorage cm0102-shortlist-manager:<save>, `edited` keys sl:/sr:; features `shortlist`, `scout-request`; Membership.
Browser questions: none.
Checks: scout-check.mjs, test/shortlist.test.js.

| See or do | When (state) | Code |
|---|---|---|
| ★/☆ on each Scout row, titles "Add to the shortlist" / "On the shortlist: take him off" | shortlist not locked, save has lists | editor.js:133-135 |
| Eye button on each row: "Ask the scouts to watch him" / "Scouting him: take the request back" | scout-request not locked | editor.js:156-158 |
| Blank gap instead of the eye | club cannot ask (player at it, or manager without club) | editor.js:157; shortlist.js canRequest |
| Panel buttons "+ Shortlist"/"On shortlist ✓", "+ Scout"/"Scouting ✓", tooltips name the manager | save player's form, appear after lists read | editor.js:193-208, 1106-1111 |
| "For {manager}" or "For" + list (changes both buttons and the Scout) | under the buttons | editor.js:176-191 |
| Messages "{player} is on/off the shortlist of {manager}. Save the game file…", "The scouts of {manager} will (not) watch {player}. …" | on toggle | editor.js:145-146, 169-170 |
| Toggling back removes it from the unsaved count | | editor.js:141-142, 165-166 |
| Click opens Account instead | no Membership | editor.js:138, 162 |
| One locked line above results (shortlist's, else scout-request's), Sign in/Become | locked, lists exist | editor.js:846-847, 1340-1341 |
| Nothing at all (no line) | save without scout_manager.dat or human manager, or unreadable (logged only) | editor.js:119-122; shortlist.js scoutManager |
| Manager choice remembered per save | | editor.js:123-127, 186-188, 1361-1363 |
| Request not made silently if the save has no usable game date | | shortlist.js request(); editor.js:164 |

**Moved (step 5, `claude/angular-scout`):** the Scout with its stars and eyes is `web/app/src/hub/hub-scout.ts`, `scout-filters.ts` and `scout-search.ts`
now; the Code column names the plain page before it. The two buttons in the player's form and "For {manager}" are `hub-player.ts`'s (step 8).

### Staff (managers)
Code: draws: editor.js names 596-611, drawManagers 612-652, showManager 655-727, detailPanel 454-460. Logic: savedit.js managerAttributes 225, managerName/writeManagerName 267-315, nonPlayers 324, writeManagerAttributes 348, readMore/writeMore.
Shares: `lists` (human managers), right form, moreHtml/moreOf/tabsHtml/formTabs.staff, offer()/picks, `typedStaff`/`staffJob`; features `manager-attributes`, `attribute-colours`, `player-details` (badge only; lock not applied here); Membership.
Browser questions: none.
Checks: scout-check.mjs ("Managers:"/"Staff:" checks), savedit.test.js.

| See or do | When (state) | Code |
|---|---|---|
| Tab "Staff" | save only | editor.js:337 |
| Locked line (its "Sign in" has no click handler on this tab) | manager-attributes locked | editor.js:615 |
| "A member sees the attributes of the save's human managers here…" + "Become a member" | no Membership | editor.js:616-620 |
| "Reading the managers of this save…" | loading | editor.js:622 |
| "This save has no human manager whose attributes it keeps." | no nonplayer.dat | editor.js:627 |
| Intro line + Early access badge | open | editor.js:633 |
| "Search staff by name or club" | | editor.js:634, 649 |
| "Job" list, "Any job" + jobs present | | editor.js:635 |
| No search and "Any job": human managers only (empty if none) | | editor.js:642 |
| Row: name; club · job; dot if changed (as of last listing) | | editor.js:638 |
| Max 60; a job with no name sorts by current ability; no sort controls | | editor.js:643-645 |
| "No member of staff found." | | editor.js:645 |
| Click: panel with "← Staff" (phone) and name | | editor.js:669 |
| Name section: "First name", "Surname" (25); "{was} is now {name}. …"; errors (both needed, 25, unshowable letters, rows not his own) | human manager | editor.js:664-668, 681-695; savedit.js:279-284 |
| "Ability": Current/Potential ability (1-200), Home/Current/World reputation, "Preferred formation" | Attributes sub-tab | editor.js:671-672 |
| "Colours" choice | colours not locked | editor.js:673 |
| Groups Coaching, Mental, Knowledge (1-20) | | editor.js:673-674 |
| "Playing style", "As a chairman" hidden values ("the game does not show these") | | editor.js:675-676 |
| Sub-tabs "Attributes", "Details", "Personality", "Contract", "Unhappiness" | when data exists | editor.js:669, 677-678 |
| Written at once; "{name} changed. Save the game file to keep the changes." / "{name} was not changed: {why}" | change | editor.js:680-726 |
| Search and job kept when the list is redrawn; cleared on tab switch | | editor.js:647-650, 779 |

**Moved (step 6, `claude/angular-staff`):** the tab is `web/app/src/hub/hub-staff.ts`, `member.ts` and `more.ts` now; the Code column names the plain
page before it. Every row is there: `test/screen-dump.mjs hub`, with some 35 steps in this tab, gave the same in 2494 of 2656 steps; the other 162 have one cause:
a name typed in Preferences that is none of those offered stopped every later change of the form too ("pick a name from the list"), and
now only that box is refused. Small differences: Sign in on the locked line works here too; the row
chosen stays marked and gets its dot at once; the cursor stays in the form after a change; a number over the most the save holds shows as
it was cut (before, in Details and Contract, the text typed stayed); a nationality or squad status the lists do not have is no longer
written as the first of the list when something else is changed.

### Clubs
Code: draws: editor.js drawClubs 461-483, listClubs 484-491, labels 494-496, showClub 523-592; num/cash helpers. Logic: savedit.js clubFinances 386, clubInfo 432, writeClub 464-515, clubNationName; editor.js people/offer 498-521.
Shares: right form, `clubShown`/`typedClubs`, offer()/picks, datalist #club-picks; features `club-finances`; Membership.
Browser questions: none.
Checks: scout-check.mjs ("Clubs…", including Swedish negative money), savedit.test.js.

**Moved (step 3, `claude/angular-clubs`):** the tab is `web/app/src/hub/hub-clubs.ts` and `club.ts` now; the Code column names the plain
page before it. Every row is there: `test/screen-dump.mjs hub`, with twelve steps in this tab, gave the same in all 864 steps. Two small
differences: after a change the cursor stays in the form (before, the form was drawn anew and the Tab key began at its top); on a phone,
a change of language after "← Clubs" no longer opens the club again.

| See or do | When (state) | Code |
|---|---|---|
| Tab "Clubs" | save only | editor.js:337 |
| Locked line (its "Sign in" has no click handler on this tab) | club-finances locked | editor.js:464 |
| "A member sees any club's finances here…" + "Become a member" | no Membership | editor.js:465-470 |
| "This save holds no club finances." | no finance.dat | editor.js:474 |
| Intro + badge; "Search a club" (nothing listed until typed) | open | editor.js:475-480, 486 |
| Up to 20 clubs by name; "No club of that name." | search | editor.js:487-490 |
| Panel: "← Clubs" (phone), name; head only if no record | click | editor.js:526-529 |
| "General": Nation (read), Professional status, Training facilities 1-20, Reputation, Euro seeding, "Public limited company", "Has a linked club" (disabled) | | editor.js:542-546 |
| "Preferences": favourite/disliked people, rival clubs, typed with suggestions, "None" | | editor.js:547-548 |
| "Kits": six colour lists with swatches, "None" | | editor.js:538-540, 549-550 |
| "Finances": Top wage (read), Bank balance, Highest wage allowed, Bankrupt No/Receivers in/Still in debt, note | finances exist | editor.js:551-555 |
| "The game keeps no finances for this club." | none | editor.js:555 |
| "Stadium": name and City (read); Capacity, Seating, Expansion, City attraction, Average/Minimum/Maximum attendance, Home match day | (stadium fields only if it has one) | editor.js:556-561 |
| Ticks "Club owns stadium", "Retractable roof", "Undersoil heating"; shared-stadium note | | editor.js:562-563 |
| Read-only table: Bank balance, Wage bill a week, Top wage; "This year"/"Last year" for 9 lines; negatives red | finances | editor.js:583-591 |
| Written on change, panel redrawn: "{name} changed. …" / "{name} was not changed: {why}" / "pick a name from the list" | | editor.js:564-582 |
| Search and open club kept on redraw (account, language); cleared on tab switch | | editor.js:478-482, 779 |

### Create club
Code: draws: ownclub.js 58-72, drawList 76-106, drawSquadList 108-122, panel 132-240, openPlayer 301-310, clicks 312-339. Logic: ownclub.js readKeys 34-41, leagueClubs 44-56, make/againAll/againOne 245-299; clubgen.js; keyclubs.js; dataset.js takeOver/addMade/takeOverProblem 495-545, cashLimit 49. ownclub.js←editor.js:16; clubgen.js←ownclub.js; keyclubs.js←dataset.js, ownclub.js.
Shares: `edited` (changed()), `clubs`/fillClubs, player form via showPlayer, cm0102.exe read; feature `own-club`; `s` state closure, reset on each data set open (also after Save).
Browser questions: none.
Checks: ownclub-check.mjs, ownclub-writer/real/format2-real tests, clubgen(-real).test.js, keyclubs.test.js.

**Moved (step 9, `claude/angular-create`):** the tab is `web/app/src/hub/hub-ownclub.ts` with `own-club.ts`, `own-steps.ts`, `own-style.ts` and
`own-details.ts` now; `ownclub.js` is the making, without a page. The Code column names the plain page before it. `test/screen-dump.mjs` (`create`,
2528 steps, with Create player and the home) found two differences, both meant; 96 pictures (four sizes, early and locked) are the same:

- "Players in the squad" shows the number as it was cut (3 becomes 16); before, the text typed stayed in the box while 16 were made.
- A change of the language redraws the panel of the made squad too; before, it stayed in the old language.

| See or do | When (state) | Code |
|---|---|---|
| Tab "Create club" | data set only (shown even when locked) | editor.js:337 |
| Locked line, Sign in/Become | own-club locked | ownclub.js:80, 322-323 |
| Unsupported-layout line; "Create club cannot read the game's program (cm0102.exe)…"; "Reading the clubs…"; "This data set has no club in a league." | errors/loading | ownclub.js:82-91 |
| "Nation" (default England) and "League" lists | list column | ownclub.js:91-97 |
| "Pick the club whose place your club takes." Clubs by name with "Reputation {reputation} · {n} players" | | ownclub.js:97-103 |
| Disabled rows with reason (game looks for it; plays in no league) | | ownclub.js:99-102 |
| Step line "1 Club › 2 Style › 3 Details › 4 Squad"; reachable ones are links | panel (and phone squad list) | ownclub.js:64-66, 313-314 |
| "Early access" badge beside the title | early | ownclub.js:70-71 |
| Step 1 "Create your own club": text, "Pick a club in the list.", chosen club card (stadium, capacity), "Next: the style", "← Clubs" (phone) | | ownclub.js:143-153 |
| Red warning for a mixed-nations division (no league fixtures) | such a club | ownclub.js:155-164 |
| Step 2 "Club style": Professional, Semi-professional, Amateur, Youth-driven with CA/reputation lines; "← Club"; "Next: the details" | | ownclub.js:166-183 |
| "Players in the squad" 16-30 (default 22; clamped) | step 2 | ownclub.js:182, 188 |
| Step 3 "Your club": Name, Short name (25), Ground, Capacity, 6 kit colours, Reputation, Cash, Professional status; "← Style" | | ownclub.js:200-214 |
| Cash limit line / "a reputation is 1 to 10,000" | as typed | ownclub.js:215-221 |
| "Make the squad" (later "Apply the details", squad kept); "Made. Save the data set to keep the changes." | | ownclub.js:208, 245-274 |
| Refusals: names missing/long/letters, game's own name, another club's name, reputation, cash, capacity, colour | make | dataset.js:520-541, ownclub.js:272-274 |
| Changing style before making resets the money details | | ownclub.js:187 |
| Squad list: club · style · "{n} players"; rows name, position · age · nation, CA/PA; "↻ Make him again" | made | ownclub.js:108-122 |
| "Make the whole squad again" (no question; overwrites edits); "A new squad. …" | made | ownclub.js:113, 277-287, 317 |
| Step 4 "Your squad" text, "← Details" | made | ownclub.js:233-239 |
| Click a made player: player form with "← Squad", "A made player of your club.", "Make him again" | | ownclub.js:301-310, 336-337 |
| Account change redraws; a made squad goes back to step 4 unless on Details | | editor.js:1433, ownclub.js draw() |

### Create player
Code: draws: ownclub.js mountOwnPlayer 362-420 (drawList, drawForm, backToList), plus the player form (editor.js show(null)). Logic: editor.js apply 1217-1225; dataset.js addMade.
Shares: player form, `pane`, `edited`, `made` list (reset per open/Save); feature `own-club`.
Browser questions: none.
Checks: ownclub-check.mjs (#editor-ownplayer, #op-layout).

**Moved (step 9, `claude/angular-create`):** the tab is `web/app/src/hub/hub-ownplayer.ts` now, beside the form of `hub-player.ts`.
The Code column names the plain page before it.

| See or do | When (state) | Code |
|---|---|---|
| Tab "Create player" | data set only | editor.js:337 |
| Locked line (panel emptied) | own-club locked | ownclub.js:368, 400-401 |
| Unsupported-layout line | unknown layout | ownclub.js:370-371 |
| Button "A new player", explanatory line | list | ownclub.js:373-374, 397 |
| "Made here" list: name, position · club, CA/PA; click opens form | players made since open | ownclub.js:375-376, 398-399 |
| Form opens with the tab: title "Create player", badge, "Create the player", CA/PA line | | ownclub.js:379-390 |
| All data set player fields (name, nations, club, contract end, CA, PA, born, positions, attributes) | | editor.js:1068-1096 |
| Defaults: born 1 Jan 1983+shift, CA 100, PA 140, M and C at 20, attributes 0 | | editor.js:1138-1143 |
| "Clear" begins the form again (before step 8 the Create player title and button were lost then) | new form | editor.js:1103 |
| "Added. Save the data set…"; new player opens and is listed | create | editor.js:1217-1225 |
| "← Create player" back | phone | ownclub.js:392-395 |

### Opened from outside, and closing
Code: loader.js 2458-2501 (mount), 2063-2140 (large set on iPhone/iPad), saves.js 587, 749-750, setspanel.js 50, 123, 254, bigset.js (logic), index.html 1256, 1628-1634 (#bigset-ask). bigset.js←loader.js:17, editor.js:17.
Shares: mountEditor returns openSave, openSet, redraw, open (editor.js:1429-1435); modal.js openModal; breadcrumb; Saved games/Databases dialogs; tour.js:26, whatsnew (loader.js:1161).
Browser questions: none in the loader/saves/setspanel for opening.
Checks: editor-check.mjs (bigset cases, Saved games Edit), bigset.test.js, focus-check.mjs, tour.test.js, screens.mjs.

| See or do | When (state) | Code |
|---|---|---|
| Bar button "Squad Hub" → home | after the game files are read; hidden if the tab was handed over | loader.js:2496-2497, 2919 |
| Saved games ⋯ "Edit in Squad Hub" → that save | | saves.js:587, 749-750 |
| Databases ⋯ "Edit in Squad Hub" → that set | | setspanel.js:50, 123 |
| Databases "New data set…" → Hub home | | setspanel.js:254 |
| What's new "Show me" and the tour step point at the bar button | | loader.js:1161, tour.js:26-27 |
| Opens with nothing focused (the dialog has focus) | | modal.js openModal |
| "A large data set" box: "Cancel" (Esc), "Open it here anyway", "Open it on its own (recommended)" (Enter); "Save your game first…" if in a game | iPhone/iPad, game running, ≥150,000 players | loader.js:2063-2097, bigset.js:14, 27 |
| "Opening the editor on its own…", waits for a save; "The game is still saving. Try again in a moment."; "This browser does not let the page keep a note…" | on its own | loader.js:2102-2120 |
| On its own: set opens; behind it "The editor, on its own" with "Back to the game" and "Squad Hub" | | loader.js:2132-2140 |
| Unsaved changes: asked on ← Squad Hub, Close, Escape, Back to the game only | | editor.js:1382-1403 |
| No question: page reload/leave (only the running-game question), forced close when the tab is handed over or saves are at risk | changes lost | ui.js:68-75, loader.js:653, 1747, 2920 |
| Close drops model and index; next open starts at home | | editor.js:1388-1394 |

### How it is wired
- One closure, mountEditor (editor.js:74-1436). Shared by all tabs: model, kind, name, edited, current, pane, form, body.detail, say/dirty, access functions (editor.js:101-109). Scout+shortlist+Staff share lists/manager; Players+Scout+form share index; Staff+Clubs+form share picks/offer; only Create club/player are separate modules (callbacks, ownclub.js:25, 362).
- One form element: handlers are reassigned per view (form.onchange/oninput: 455, 564-565, 679-680, 1102, 1123-1125) plus permanent listeners (93, 449-450, 975, ownclub.js:325).
- Rows are innerHTML strings, redrawn whole, no paging or virtualisation: Players 80 (5000 filtered), Scout 100 (free 3), Clubs 20, Staff 60, Create club all clubs of a league.
- Redraw: redrawList (428) after every applied change; search 120 ms, Scout 250 ms; 30 ms later() before long work.
- Language (1405-1427): home redrawn; else Save label, then open panel via show(current) with typed values restored, or the pane's list; last note re-said.
- Account (loader.js:2495 → redraw() 1433): redraws the current pane's list only, not the open form.
- Writes: player/club/staff edits go to the in-memory model; disk only in save() (1245): save = backup once + storeSave + sync; set = FS.writeFile of each file + sync. New/Delete data set write at once. Guards: edited.size, Save disabled, the three confirms, `model !== m` checks after awaits.

### Unsure (from code reading, not run)
- `id="editor-clubs"` is used twice: the Clubs panel (index.html:1463) and a `<datalist>` (1468). getElementById returns the div, so fillClubs (editor.js:232) writes options into the div and the data set's Club field `list="editor-clubs"` (1072) probably shows no suggestions. editor-check types the full label, so would not catch it.
- tabKey includes hidden tabs (editor.js:1320): arrows/End can select Scout in a data set or Create player in a save. scout-check checks arrows, but I did not read whether it would reach a hidden one.
- Language change with a Clubs, Staff or Create club panel open: current is null, so show(null) runs (editor.js:1413-1417); in a save-only visit newPlayer reads nations[0] while nations is null (1141). Also unsure how language can change while this modal is open (account sync?).
- Sign in on the Staff and Clubs locked lines: I found no handler for those boxes (editor.js:464, 615); also joining() is not called there.
- Contract ends date in a data set has max 2015-12-31 (editor.js:864), though shifted data gives later years.
- Whether a second Escape can close past the preventDefault on 'cancel' (browser behaviour) with unsaved changes.
- Staff's Contract/Details appear even when `player-details` is locked (editor.js:663-678); intended or not is not stated in code.
