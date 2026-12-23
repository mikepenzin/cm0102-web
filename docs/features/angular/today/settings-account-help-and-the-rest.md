# Settings, Account, Help, the report, What's new, the draw, the year story and the small parts

Part of [the plan](../moving-the-screens.md): what is there today, kept as the list to check a move against. Read from the code at commit 969a984 (22 December 2026's foundation and the Careers screen are in it); nothing was run. A row is right when the code says so: where the last part says "Unsure", it is. Before a window moves, its list is read again against main, and each row gets the check that proves it.

Paths are under `web/`. Line numbers are of HEAD 969a984. "Locked line" = early.js's "Club Legends have it now · everyone from {date}" with "Sign in" / "Become a Club Legend" (early.js).

### Settings (`<dialog id="account">`, view settings)

Code: draws: index.html:1490-1552 (CSS 1048-1070), settings.js:127-291, backgrounds.js:161-248, gamecolours.js:17-48, loader.js:104-111 (language), 292-342 (statistics), 807-835 (pinch), snow.js:105-115. Logic that stays: settings.js:31-126 (GROUPS), 167-202 (engine values and locks), gameoptions.js, backgrounds.js prepare/sync 106-160, 258-303, bgpics.js. Imports: settings.js, backgrounds.js by loader.js; gameoptions.js by loader.js and cloud.mjs:22; gamecolours.js (COLOURS_KEY) by editor.js:15; settings.js source read by test/gameoptions.test.js:29.
Shares: the one dialog with Account; engine rt_web_options, rt_web_option, rt_web_option_lock, rt_web_rules_this_game, rt_web_attribute_scheme; feature keys game-options, game-colours, pinch-zoom, backgrounds, rules-this-game, pause-injury-levels, quick-result-button and other patch keys; localStorage cm0102-attribute-colours, cm0102-pinch-zoom, cm0102-christmas-off, cm0102-game-options[-pending:email], cm0102-backgrounds, cm0102-backgrounds-gone:email, language key; IndexedDB and Cache "cm0102-backgrounds"; account stats/options (account.js:1103-1119); usage.js:19-23 ids settings-open, help-settings, settings-tab-patches, settings-tab-backgrounds.
Browser questions: loader.js:794 confirm ×2 texts (Backgrounds, Apply with the game running).
Checks: test/ app-measure.mjs, backgrounds-check.mjs, christmas-check.mjs, cloud-check.mjs, focus-check.mjs, i18n-check.mjs, invitecard-check.mjs, make-videos.mjs, online-check.mjs, phonehost-check.mjs, scout-check.mjs, sdl-check.mjs, settings-check.mjs, uiarea.test.js; also gameoptions.test.js, backgrounds.test.js, bgpics.test.js.
Before the game?: Yes. Gear wired at module level (loader.js:837), dialog needs no engine; game rows are replaced by a text (settings.js:217-220); Colours row absent (mounted only in onRuntimeInitialized, loader.js:2491).

| See or do | When (state) | Code |
|---|---|---|
| Open from the bar "Settings" (gear), on Options | always | loader.js:837; index.html:1267 |
| Open from Help "Open Settings", "Colours" (scrolls to and focuses Colours, or the lock's first link) | Colours link only after game start | loader.js:839-840, 2494; settings.js:279-289 |
| Title "Settings"; tabs Options, Patches, Backgrounds (no Account tab) | settings view | index.html:1063-1066, 1491-1498 |
| Switch tab by click, or Left/Right from a tab or the dialog; chosen tab scrolls into view; row scrolls sideways on a phone | | settings.js:136-165; index.html:1067-1070 |
| "Close" button; Escape | | account.js:1066; index.html:1551 |
| Options "This page": "Language" list of ten; applies at once, kept in this browser | always | loader.js:105-111 |
| "Pinch to zoom" checkbox + "Two fingers zoom the game in and out. Off: a pinch does nothing." | touch device only | loader.js:813-831; index.html:1510-1513 |
| Pinch: early badge, or locked line with Sign in (opens Account) / Become a Club Legend | early / locked | loader.js:808-826 |
| "Colours": "Green for the best" / "Red for the best", note "The attribute numbers in the game, from the next screen it opens, and in Squad Hub." | only once the game (or editor alone) has started | gamecolours.js:28-45; loader.js:2491 |
| Colours: badge or locked line | early / locked | gamecolours.js:29-40 |
| "Christmas snow and hat" checkbox + "Light snow on the start screen and a Santa hat on the badge, until 1 January. Never during a match." | 20 Dec to 1 Jan | snow.js:105-115; index.html:1525-1527 |
| "Translated by machine: tell us a better word." + "Send to the developer" | not English; button only when reports are on; closes Settings, opens report | loader.js:3111-3112, 3197-3198 |
| "The game": whole-section locked line | 'game-options' locked (Patches tab too) | settings.js:213-214 |
| "The game": early badge | early | settings.js:215 |
| "Start the game to change its options. The game's own Options box has them too." | engine not running or old engine | settings.js:217-220 |
| Screen group selects: Display mode, Sharp picture, Sound, attribute colours, condition colours, foreign colours, match columns, attribute groups (ids display … attribute_groups) | running; a row shows only if the engine reports it | settings.js:31-41, 224 |
| Game group: space_to_continue, shortcuts, clickable_names, squad_views "Team views", full_player_search, faster_days, save_backups, changing_rules, pause_minor_injury "Pause on injury" | running | settings.js:42-63 |
| Squads group: squad_numbers_99, uncapped_attributes "Attributes above 20", school_wonderkids, any_club_finances, manager_attributes, hidden_attributes "Hidden attributes column", all_jobs_together, chairman_attributes, history_appearances | running | settings.js:68-79 |
| Transfers group: board_allows_any_fee, contract_back, squad_size_limit; "Rules of a new game": substitutes, european_squad_30, bigger_national_squads, basque_clubs_any_player, no_foreign_limits_in, loans_end_any_time, restricted_tactics, manager_potential_200, marking_limit | running | settings.js:80-126 |
| Per row: select (On/Off or its choices), grey note under it; after a change the note reads "Applies when the game next waits for you"; focus stays on the select after redraw | running | settings.js:221-237, 258-267 |
| "Pause on injury": ⓘ "What each choice does" opens/shuts text (stays open over redraws) | running | settings.js:207-211, 247-253 |
| "Pause on injury": only Off/On selectable, locked line under; a kept higher value shows as the last open one | pause-injury-levels locked | settings.js:227-231 |
| "Rules" / "Rules of the game in play" / "Six rules can change for the game you play, in the game's Options box, Rules tab." (badge or locked line) | running | settings.js:240-245 |
| Locked line "Sign in" switches the dialog to Account; "Become a Club Legend" | locked | settings.js:246-257 |
| "Statistics": checkbox "Send usage statistics: …" + Privacy link; signed in sets the account's answer; toast "Not changed: the server did not answer. Try again in Settings, Options." | server has statistics | loader.js:292-320; index.html:1534-1541 |
| Patches tab: one list, no headings, the patch rows (those with a feature key, e.g. quick_result_button "Quick Result button") with badge | running | settings.js:64-66, 224-235 |
| Patch still locked: its name + locked line | locked for that key | settings.js:228 |
| Backgrounds: locked line only | 'backgrounds' locked | backgrounds.js:164-165 |
| "Pictures" list: "The game's pictures", the admin's sets, "My pictures" (Club Legend/admin); "Apply" (disabled until changed), badge | open/early | backgrounds.js:169-181, 198-207 |
| "Applied: the game shows these pictures from its next start."; then, running, restart question and Settings closes | after Apply | backgrounds.js:182, 221-228; loader.js:789-798 |
| "Use my own pictures" checkbox (disabled with My pictures) | Club Legend | backgrounds.js:183 |
| Thumbnails of the chosen set | a set chosen | backgrounds.js:184 |
| "Your own pictures" (n/12), thumbnails, "×" (aria "Delete", no question) | Club Legend | backgrounds.js:185-186, 238-246 |
| "Add a picture" (jpeg/png/webp; over 15 MB or unreadable: nothing shown), preview with "OK" / "Cancel" | Club Legend, under 12 | backgrounds.js:187-188, 209-214, 230-237 |
| "Your own background pictures are for Club Legends." + "Sign in" / "Become a Club Legend" | not Club Legend | backgrounds.js:189, 218-219 |
| "From the next start of the game. Turn on Background Changes in the game's Game Settings to see a new picture on each screen." | open/early | backgrounds.js:190 |

### Account (same dialog, view account)

Code: draws: account.js:729-858 (render, plans), 862-922 (kept files), 953-961, 1006-1027 (delete panel), 1051-1066; drawui.js:70-87 (#account-draw); preview.js:19-31 (#account-preview, placed by loader.js:984-993). Stays: account.js fetch/sync (createCloudSync and the rest before 729), 924-951 downloads, 963-1005, 1028-1049, 1067-1134. Imports: account.js by loader.js:23, datasets.js:6, phonehost.js:22; tests cloud, cloudnote, cloudsync, oldaddress, preview, syncrelease (.test.js).
Shares: me (/api/me) and onAccountChange used by nearly every module; ready, open(), refresh(), promo(), setCloud, setStats, setOptions, setShown, waitForLegend; bar button #account-open; BroadcastChannel cm-account; ?account= address; localStorage cm0102-cloud-kept, cm-device; usage.js ids account-open, help-account.
Browser questions: account.js:811 (Get it here), 1015 (Delete, no level), 1025 (Delete, member); drawui.js:81 (Leave the draw).
Checks: test/ app-check, app-measure, backgrounds-check, careers-account-check, careers-check, christmas-check, cloud-check, draw-check, early-check, focus-check, i18n-check, make-videos, myreports-check, notkept-check, scout-check, screens, settings-check, whatsnew-check (.mjs); uiarea.test.js.
Before the game?: Yes: mounted at module level (loader.js:722), button shown as soon as /api/me says sign-in exists (account.js:758); start box links open it (loader.js:3219); preview gate too (loader.js:980).

| See or do | When (state) | Code |
|---|---|---|
| Bar button: "Sign in" or first name (14 chars), lit with cloud saves; aria "Account: {email}" | hidden where server has no sign-in | account.js:758-761 |
| Other openers: Help "Account", start box plans/sign-in, early "Sign in" buttons, Saved games promo | | loader.js:838, 3219, 2520 |
| Title "Account", no tabs, "Close", Escape | | account.js:1052-1066 |
| Intro "Play for free, or become a member…", two plan cards ("Included · no account"/"The game"/"Free"; "Optional add-on"/"Membership"/price) | signed out | account.js:729-736, 765-766 |
| Two notes (Google account needed; statistics count for the account), "Sign in with Google" | signed out | account.js:767-769 |
| Links pricing, terms, refunds, privacy ("(English)" in other languages) | signed out and in | account.js:740-742, 763 |
| Sign-in: leaves page before the game; popup "Finish the sign-in in the small window."; standalone/blocked: warning + "Saved: sign in now" | | account.js:953-961 |
| Toasts "Signed in as {email}[. Cloud Saves are on.]", "Not signed in: {why}" | back from sign-in | account.js:1069-1087 |
| "Signed in as {email} · Member" / "· Free plan" | signed in | account.js:773 |
| Level line: Club Legend / Christmas Club Legend until / Christmas thank-you / Squad Player / Supporter | by level | account.js:777-783 |
| "Cloud Saves are on. … {count} of {max} saves are in the cloud." | member | account.js:803-805 |
| "Canceled: your membership ends on…" / "Renews by itself; paid until…" / "Won in the monthly draw: Club Legend until…" / "Given to this account." | member | account.js:788-793 |
| "Cloud Saves work at {site}: open the game there." / "Cloud saves stopped: sign in again." / "Last sync: {when}." | member | account.js:806-807 |
| "Left in the cloud on this device…" + each name with "Get it here" (question) | a save was left out | account.js:794-816 |
| "Your membership" (new tab) + "on Buy Me a Coffee: change, pause or cancel it there" | paid member | account.js:800-802, 817 |
| Christmas "Hope you enjoyed Christmas as a Club Legend. Your cloud saves stay until {date}…" | free, after Christmas, saves kept | account.js:834-836 |
| "{n} save(s)/tactic(s)/data set(s)/career(s) still in the cloud…" and how each downloads | free with kept files | account.js:823-841 |
| "Loading…", list with size and "Download" each, "Download all", progress and result messages | kept files | account.js:879-922, 932-951 |
| "The saves/tactics/data sets/careers in the cloud did not load." + "Try again" | fetch failed | account.js:866-877, 896-905 |
| "Your saves stay in this browser…" or "NOT saved in this browser: {names}…" | free | account.js:842; loader.js:1710-1714 |
| Plan cards again | free | account.js:843 |
| "Your Buy Me a Coffee membership ({level}) is not a level that gives Membership here…" | free, wrong level | account.js:844-845 |
| "Membership is not on sale yet." | nothing to buy | account.js:846 |
| "Become a member · {price}" + how to join with this email, refund words; message after click; thank-you toast when it arrives (checked 20 min) | free, on sale | account.js:847-849, 963-997 |
| "Sign out" → "Signed out. …" | signed in | account.js:854, 999-1004 |
| "Delete account…" → browser question | signed in, no level | account.js:855, 1013-1015 |
| Delete panel: warnings, "Sign out" (primary), "Cancel", "Delete account" then question | Squad Player / Club Legend | account.js:1016-1026 |
| "The account was not deleted: try again." / "Your account and its cloud saves are deleted." | after delete | account.js:1028-1036 |
| "Admin panel" (new tab) | admin | account.js:785, 857 |
| "Open the preview" + badge | preview running, Club Legend | preview.js:22-25 |
| Preview locked text + "Sign in" / "Become a Club Legend" | preview running, others | preview.js:27-29 |
| "You're in the monthly draw: drawn on {date}, {n} players in it." + "Leave the draw" (question) | signed in, joined | drawui.js:73-85 |
| "Win a month of Club Legend in the monthly draw." "Join the draw" (opens draw dialog) | signed in, not joined, not paying Legend | drawui.js:76-78 |
| Once after Christmas: 12 s toast about cloud saves kept until {date} | at page start | loader.js:726-733 |

### Help (`#help`)

Code: index.html:1554-1626 (CSS ~598-599); answers.js:37-55; myreports.js:32-51; loader.js:807-812 (pinch row), 1081-1143 (close, replay, pretend), 1152, 1181-1184, 2996-3005 (version), 3088-3125 (report/answers/links), 3197-3200. Imports: answers.js, myreports.js by loader.js; tests answerspage, myreports, reportanswers (.test.js).
Shares: opened by What's new "Show me" (loader.js:1160); dot classes on #help-open set by answers.js:54 and whatsnew.js:126; #log written by the page's logger; feature keys my-reports, pinch-zoom, year-story; sessionStorage cm0102-replay.
Browser questions: none.
Checks: test/ christmas-check, cloud-check, colours-check, early-check, focus-check, i18n-check, make-videos, myreports-check, reportlimit-check, scout-check, screens, sdl-check, settings-check, tour-check, whatsnew-check, app-site (.mjs), page-check.cjs; reportcauses, statsuse, tour (.test.js).
Before the game?: Yes (loader.js:703, module level). Report, answers, reports and links exist only once files.json passed (loader.js:3088-3120).

| See or do | When (state) | Code |
|---|---|---|
| Bar "Help"; dot for unseen news (.on) or answer (.answer) | | loader.js:703; whatsnew.js:124-128; answers.js:54 |
| "How to play here"; "Open Settings"; "Colours" (after game start); "Close"/Escape | | index.html:1555-1558, 1625 |
| "What's new" link, "New" pill, "Game version: Bosman Edition {release}" | version once files.json read | loader.js:1184, 2996-3005 |
| "Your 2026 in CM" + line | 20 Dec-6 Jan | loader.js:1181-1183 |
| "Answers to your reports": date, developer's text, unseen marked; opening Help marks seen; toast once a visit | statistics id or signed in, has answers | answers.js:30-69 |
| "Your reports" with badge: "Loading…", "Nothing sent lately.", "Your reports did not come: open Help again to try.", rows (date, text or "Sent without a note", status, ", with an answer above"), or locked line | my-reports; hidden with no id and no account; asked on each open | myreports.js:32-73 |
| How-to text (mouse, keys, tactics drag, Mac Control-click) | always | index.html:1571-1573 |
| "Watch our video guides on YouTube"; "buy me a coffee" | site has them | loader.js:3093-3105 |
| "On a touch screen" table (8 gestures + "› in full screen") | always | index.html:1578-1589 |
| Pinch row: text + badge, or locked line (Sign in closes Help, opens Account) | by pinch-zoom | loader.js:807-826 |
| "Your saved games" text + storage warning | warning set late in start | index.html:1590-1593; loader.js:3199 |
| "Squad Hub" text; "As an app" text | always | index.html:1594-1605 |
| "Membership": "Account" link, "Privacy (English)" | server has sign-in | loader.js:842; index.html:1598-1602 |
| "Engine log" fold-out, live log to read/copy | always | index.html:1606-1609 |
| "Something wrong?" "Send to the developer" | reports on | loader.js:3108-3110 |
| "Replay the start": "As a returning player" / "As a new player" (reloads) | admin on preview | loader.js:1087-1114 |
| "Pretend the date is …": four days + "Today" (reloads); toasts "Not changed: try again.", "Pretending the date is {date}…" | admin on preview | loader.js:1118-1143 |
| "New to the buttons around the game?" "Show the tour" | after game start | loader.js:1152, 2508 |

### Send to the developer (`#report`)

Code: index.html:1650-1665; report.js:115-250 (open and send draw state). Stays: report.js:1-114 (draft, pack, post, watchSaveInPlay). Imports: loader.js; reportdraft, reportheader (.test.js).
Shares: engine FS (saves), page log lines, stats id, saveInPlay; opened by fail box (loader.js:578), Help (3110), Settings (3112), Saved games (saves.js:568); localStorage cm0102-report-draft (30 days).
Browser questions: none.
Checks: test/ cloud-check, early-check, end-check, focus-check, make-videos, reportlimit-check, screens (.mjs), page-check.cjs.
Before the game?: Yes, once mounted (loader.js:3108), incl. error and out-of-memory boxes (578); not on the fails before it ("server does not answer", "engine is not built", missing files: 3069-3081).

| See or do | When (state) | Code |
|---|---|---|
| Privacy text with 90 days + Privacy link | always | index.html:1653-1656 |
| "The error: {message}" | opened from an error | report.js:145, 149 |
| "What happened? (you may leave it empty)" box with placeholder, 2000 chars; kept draft comes back | | report.js:148, 159 |
| "Saved game to send": "No save" / "No save: the game did not start, so its saves cannot be read" | | report.js:140 |
| Options: uploaded file (preselected), each save, the one in play (preselected) | files passed / FS | report.js:137-143 |
| "Send" → "Sending the log…", "Packing {name}: {share}%", "Sending {name} … {share}%" | sending; reopening shows progress | report.js:131, 161-215 |
| "Sent. Thank you: the developer has it now." / "Sent, with {name}. …"; button "Sent" | success | report.js:216-220 |
| "The log was sent. {name} was not: this server takes no saves…" | | report.js:186-190 |
| "You sent {n} reports today…" (+ tomorrow / kept / copy it) | daily limit | report.js:226-229 |
| "Nothing was sent: {error}…" or "log was sent, save was not" + "Send the save again" | failure | report.js:230-235 |
| "Close"/Escape; language change keeps choice and note | | report.js:241-248 |

### What's new (`#whatsnew`)

Code: index.html:1644-1648; whatsnew.js:72-86 (icons), 130-154 (draw). Stays: whatsnew.js:30-70 (panelContent), 96-230, news.js, features.js. Imports: loader.js; whatsnew.test.js.
Shares: account.me/shown/setShown/waitForLegend; features.js keys; Show me map (loader.js:1158-1164) opens Squad Hub, Saved games, Settings tabs, Online, Help, year story; localStorage cm0102-news-seen[:tag]; holds cards and tour.
Browser questions: none.
Checks: test/ breadcrumb-check, careers-account-check, christmas-check, draw-check, early-check, focus-check, i18n-check, invitecard-check, memory-check, online-check, pcaddress-shots, phonehost-check, reload-memory-check, whatsnew-check (.mjs), whatsnew.test.js.
Before the game?: Yes: shows by itself before the start box (loader.js:3194), and from Help any time (1184).

| See or do | When (state) | Code |
|---|---|---|
| Opens once per release before the start box; start waits for it | returning player, unseen, account answered within 3 s | whatsnew.js:192-218 |
| Open from Help "What's new" | any time | whatsnew.js:220-224 |
| "Updated {date}" | | whatsnew.js:141 |
| Notes (news.js title + text), button "Your 2026 in CM" or "Open Online" | per release | whatsnew.js:135-140 |
| "Game update"; "Fixed" list | | whatsnew.js:143, 148 |
| "New for you": icon, title, line, badge, "Show me" (closes, goes there; before the game it waits until the game runs) | | whatsnew.js:144-147, 152, 165-171, 226 |
| "Coming soon" with days; "Club Legends have them now." "Become a Club Legend" | non-Legend for the link | whatsnew.js:149-153 |
| "Got it", Escape, Enter; closing marks seen (clears New pill and dot) | | whatsnew.js:99, 165-174 |

### The monthly draw (`#draw`, `#draw-card`, `#account-draw`)

Code: index.html:1288, 1471-1484; drawui.js:30-108. Stays: drawui.js:20-28, 110-131. Imports: loader.js:841; server draw.mjs is separate.
Shares: account.me (paidLevel, level, prize), account.open, cards.js queue, cm-scout event from editor; localStorage cm0102-draw-seen, -prize-seen, -draw-winner-seen; /api/draw*.
Browser questions: drawui.js:81, 125.
Checks: test/ christmas-check, draw-check, make-videos, whatsnew-check (.mjs); draw.test.js (server).
Before the game?: the card is held until the game runs or a start stopped (loader.js:1187-1188; cards.js:14-21); Account line and dialog work before.

| See or do | When (state) | Code |
|---|---|---|
| Card "You won the draw! … until {date}" "OK" | winner, once | drawui.js:33-39 |
| Card "The {month} draw: {name} won", next date, "Join the draw"/"Sign in to join" or "You are in the next draw.", "Become a Club Legend", "OK" | draw month, once, not payer | drawui.js:42-57 |
| Card "Win a month of Club Legend", last winner, "Join the draw"/"Sign in to join", "Not now", "The rules (English)" | not joined, once a month | drawui.js:59-67 |
| Dialog "Join the monthly draw": text, 4 boxes ("I don't live in Italy" + reason, "I am 18 or older", name may be shown, news by email), "The rules" | signed in | index.html:1471-1482 |
| "Join": "Tick the three boxes to join." / "Not joined: {why}" / toast "You're in the draw. Good luck!"; "Cancel", Escape | | drawui.js:94-108 |
| ?news-off= link: question, then toasts "Done: no more news emails…" / "Not done…" / "That link did not work…" | page load | drawui.js:117-131 |

### The year story (`#yearcard`) and its invite/pill/chip

Code: draws: index.html:1425-1437 (+#year-pill in the bar), yearcard.js:259-600 (controls), yearcardart.js (canvas), loader.js:2758-2791 (invite, chip, pill). Stays: yearcard.js summary/slides above 259 and 606-623. Imports: yearcard.js by loader.js and yearbook.js:16; yearcardart.js by yearlink.mjs:20 (server draws the link preview).
Shares: saves (engine FS or browser storage, loader.js:1169-1173), year ledger (fill/refresh), /api/yearcard/link, christmas.js cardOn, feature keys year-story/year-invite; localStorage cm0102-year-invite-2026, cm0102-year-chip-2026.
Browser questions: none.
Checks: test/ christmas-check, whatsnew-check (.mjs); halves, unwritten, whatsnew, yearcard, yearledger, yearlink (.test.js).
Before the game?: Yes: invite, chip and Help open it from saves in browser storage (loader.js:1170-1172, 2813-2815).

| See or do | When (state) | Code |
|---|---|---|
| Invite box "Let's wrap up your {year}.": "Watch your year", "Start the game" | card window, has a save, once, before start | loader.js:2758-2816 |
| Start-box chip and bar pill "Your 2026 in CM" with play and × (× closes for good) | after invite seen; pill hidden while start box up | loader.js:2772-2791 |
| Other openers: Help, What's new note | card window | loader.js:1182, 1163 |
| Intro "Looking through your seasons…" animation | loading | yearcard.js:563-598 |
| "No career in your saved games yet: start a game, and your year shows here." / "…could not be read for your year. Try again in a moment." | empty / error | yearcard.js:376-381, 590-592 |
| Slides (intro, clubs, work, night, hero, money, cabinet, hurt, type) with progress bars; text shrinks to fit | has careers | yearcard.js:298-370 |
| Auto-advance 6 s; pauses on hold, hidden tab, sharing; none with reduced motion | | yearcard.js:263-264, 306-319 |
| Tap left 30% back / else on; swipe sideways; swipe down (touch) closes | | yearcard.js:508-533 |
| Left/Right arrows; Enter (dialog focused) and Escape close; × "Close"; focus returns to opener | | yearcard.js:266-277, 538-544 |
| "Skip to your card"; slide "Share this slide" (share sheet, else download) | not on the final card | yearcard.js:388, 450-459, 535 |
| Final: "That was your year"/"Show it off.", card picture, privacy note | | yearcard.js:391-398 |
| "Share…" (else copy; toasts "Copied", "…use Download."), Facebook, X, WhatsApp, "Download" icon | final | yearcard.js:406-506 |
| Blurred side backdrop in the slide's colour on wide screens | laptop | yearcard.js:278-293 |

### Small cards, overlays and the bar

Code: index.html:1241-1297; loader.js moveStep 387-500, fail 533-599, notkept 1697-1751, turn 2899-2993, start 3052-3316, onExit 2620-2665; move.js, notkept.js, tour.js, cards.js, ui.js, onlineui.js:977-988. move.js imported by server.mjs and cloud.mjs; early.js by setspanel, onlineui, tour, whatsnew, preview.
Shares: cards.js watches `hidden`/`data-now` of the four cards (one at a time); `overlay()` is one box; usage.js ids; tour targets bar ids.
Browser questions: loader.js:464 (move), 2558 (New version); also 1012 (Reload to sync).
Checks: consent: cloud-check, focus-check, make-video-save, make-videos, whatsnew-check, page-check; stats-notice: cloud-check, whatsnew-check; move-card: move-check, notkept-check, whatsnew-check; notkept: notkept-check, notkept.test; browser-tip: invitecard-check, invitelink.test; toasts: christmas, cloud, i18n, invitecard, notkept, online, review, sdl checks, toast.test; overlay: cloud, early, editor, end, lowmemory, memory, move, notkept, reload-memory, seo checks; tour: tour-check, tour.test; bar: cloud-check, app-check, uiarea.test.

| See or do (when; buttons) | Before the game? | Code |
|---|---|---|
| #consent "Help us improve the game?": unanswered statistics; "Allow", "No thanks", Privacy | only if start stopped | loader.js:292-323, 1187 |
| #stats-notice: signed in, not told; "OK" | only if start stopped | loader.js:327-341 |
| #move-card: old/new address: "Move my saves" (question if running), "Go to {host}", "Download all", "Later", "Try again", "Stay here this time", "Move again", "OK"; Home Screen steps; auto-goes after 4 s | yes when data-now (move-only, never starts game) or move started | loader.js:387-500 |
| #notkept-card: a save not kept; per save "Download"; "Close" (returns on a new failure); Saved games button lit | no (game only) | loader.js:1697-1725, 1757; notkept.js:84-95 |
| #browser-tip: phone in browser; Home Screen text, invite code "Copy code", "×" | yes | onlineui.js:79-81, 977-988 |
| Toasts: one at a time, queued, duplicates merged, 2.6 s default, no buttons | yes | ui.js:8-28 |
| Overlay "Checking the files…", progress "Loading the game files"/"Starting" with bytes | yes | loader.js:3053, 3228 |
| Start box "CM 01/02, in your browser": sizes, warnings, touch line, "Start the game", "Free · no account, no payment", plans/sign-in links, year chip | yes (only if download, warning or iPhone hint) | loader.js:3204-3221 |
| Blocked "This browser cannot run the game" + reasons | yes | loader.js:2820-2830 |
| Error box: title, detail, memory advice, last log lines; "Open in a new tab", "Start again", "Send to the developer" | yes and during game | loader.js:533-599 |
| Cloud step "Getting your cloud saves", "Start without them" (after 5 s) | yes | loader.js:2344-2356 |
| Turn boxes: "The game is open in another tab" "Play here"; "The other tab did not stop" "Try again"/"Play here anyway"; "moved to another tab" "Play here" | both | loader.js:2899-2993 |
| "NOT saved" box before leaving: "Go on anyway", "Stay here this time" | both | loader.js:1742-1751 |
| "The game ended" / "Reload the page to play again." | after game | loader.js:2630-2633 |
| "The editor, on its own": "Back to the game", "Squad Hub" | editor-only visit | loader.js:2132-2137 |
| Preview gate: "Sign in", "Back to the main site" | yes (preview) | preview.js:34-42; loader.js:976-980 |
| Tour card, 7 steps at bar buttons: "Skip the tour", "Back", "Next", "Done", "{at} of {count}"; Escape, Enter | no; auto once, or Help | tour.js:72-168; loader.js:1147-1152, 1191-1195 |
| Bar: Keyboard (touch), Right click (toggle, touch), Full screen (where possible) | no | loader.js:2413-2414; keyboard.js:112 |
| Bar: Saved games, Squad Hub | no (after start) | saves.js:889; loader.js:2496 |
| Bar: Online; "Sign in"/name; "Settings"; "Help"; coffee; "Preview" badge | yes | onlineui.js:605; account.js:758; loader.js:2996-3005, 3105 |
| Bar #cloud-status: "Reload to sync" / "Not in the cloud yet" / "On another device"; click reloads or opens Saved games | once cloud runs | loader.js:944-971 |
| Bar "New version" (toast; question if in game/hosting) | yes (from a screen) and in game | loader.js:748-751, 2537-2561 |
| Bar fold "Hide these buttons"/"Show the buttons" (full screen), kept | yes | loader.js:1204-1215 |
| "Tap to type" chip on the game | game, touch | layout.js chipPlace; keyboard.js:111 |
| Footer "Made with ♥ by …" · "Video guides"; #about text under boxes | yes | loader.js:3090-3092; index.html:1298-1321 |

### Unsure
- Exact label strings of the game-option rows and choices are only partly quoted; the ids and settings.js lines are the reference.
- Whether blocked() and the low-memory path run after the report is mounted was read as yes from order, not traced.
- Which checks only grep an id versus really open the window was not verified; lists are from an id grep.
- tour.js step texts, snow drawing and yearcardart.js canvas content were not listed line by line.
- Toast texts from saves, cloud sync and online are only partly listed (they belong to other windows).
