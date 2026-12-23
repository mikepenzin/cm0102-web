# Online windows: what a player can see and do today

Part of [the plan](../moving-the-screens.md): what is there today, kept as the list to check a move against. Read from the code at commit 969a984 (22 December 2026's foundation and the Careers screen are in it); nothing was run. A row is right when the code says so: where the last part says "Unsure", it is. Before a window moves, its list is read again against main, and each row gets the check that proves it.

All paths are under web/. `ui` = onlineui.js. Server: server.mjs:57 (PAGE_FILES) serves ui, online.js, phonehost.js, reloadpause.js, invitenote.js, play.js; no server module imports them.
Common to all: every Online-play part is mounted only when files.json names a lobby (loader.js:3040); texts redraw on language change (ui:1082); no prompt()/alert() in any of these files.
play.js (Saved games' Play, imported loader.js:48) draws none of these windows; it only routes the engine's walk answer to `Module.rtResume` for Resume and Host again (play.js mountPlay `rtPlay`; reloadpause.js:104).

## How it is wired
- Once per second (ui:1058-1079): phone wake lock tick, online save tick, Resume offer, Host-again after restart, Online button dot and auto-open, listing line and checkbox, toasts, redraw of Host and My games.
- Second 1 s timer (ui:1010-1022): friend's "host paused / reloading / back" toasts and the automatic rejoin (page reload). Loader has a third for the join note (loader.js:3035-3036).
- Also: 20 s Open games refresh while that tab shows (ui:47, 410-415, stopped on close 603); account change (ui:1080); 30 s card hide, arming and cooldown timers (ui:754, 764, 909); online.js heartbeat and relay timers.
- Host redraw on state change happens with the dialog closed too (it tests only the tab's `hidden`, ui:1070). My games is redrawn only when open and focus is outside it.
- Kept when closed: DOM (typed code, selected tab is recomputed on open), and in mountOnlineUi's memory: games, hostOnline, againOpen, againWalk, inviteSent, cardSession, typedCode, pcJoin, pcGames, cardArmedOnce, nick, max, plainPc, pcInfo, linkHref.
- online.js (not UI) keeps the lobby entry, heartbeat, relay sockets and links; it works without the window.
- ui also gives online.js its callbacks and settings: host(), onHostRefused, onJoinRefused, onSaved, onOnlineSaved, listDefault, plainPc/pcAddress, nick/max (ui:143-150, 317-318). online.js's default `host` is `() => true` (online.js:149).
- If the window's code were destroyed at close while hosting: online saves (reloadPause.tick), reload pause at pagehide (loader.js:3024 uses `onlineUi.reloadPause`), phone wake lock and save-on-leave (ui:112; phonehost.js visibilitychange), leave-page warning (ui:1051), all toasts, dot, auto-open, Resume offer, friend rejoin, and listing redraw would stop.
- Timers, `document` copy listener (ui:951), beforeunload, onAccountChange, onLanguage and onPageKey are registered once and never removed (ui:587, 787, 1080-1082).

### Online window (frame, tabs, entry points)
Code: draws index.html:1327-1339, ui:571-606 (showTab, openPanel), CSS index.html:437-503; logic stays in online.js; ui imported by loader.js:27 (mounted 3005-3050).
Shares: account.me, features keys `online-play`, `online-open-games`, `online-my-games` (features.js:145-156); whatsnew/tour/usage refer to its ids.
Browser questions: confirm() ui:104 (confirmFn), asked at ui:462-463 and 637; leave-page prompt ui:1051-1053.
Checks: online-check.mjs, invitecard-check.mjs, phonehost-check.mjs (all three in CI, .github/workflows/web.yml:84,93), screens.mjs, make-videos.mjs, pcaddress-shots.mjs, tour-check.mjs, tour.test.js, whatsnew.test.js, statsuse.test.js, uiarea.test.js; onewindow.test.js and reportnames.test.js read ui's SOURCE TEXT; phonehost.test.js, invitelink.test.js import from ui.
Before the game?: yes. mountOnline at loader.js:3071 runs before the year invite and start box (3195-3215).

| See or do | When (state) | Code |
|---|---|---|
| Bar button "Online" opens the window | lobby named; otherwise button stays hidden | index.html:1265; ui:605 |
| Opens on "Host a game" | button pressed while hosting (and may host) | ui:605, 918 |
| Opens on "Open games", or "Host a game" if Open games is locked | button pressed, not hosting | ui:599 |
| Window opens by itself on Host a game, once per hosted game | game goes online and no other dialog open (otherwise never for that game) | ui:961-963 |
| What's new "Open Online" / "Show me" opens Host, Open games or My games; tour has an "Online" step | from What's new / tour | loader.js:1163; whatsnew.js:135; tour.js:28-32 |
| Title "Online"; four tabs "Open games", "My games", "Host a game", "Join a game" | always (locked tabs still show) | index.html:1328-1330 |
| Click a tab | switches, redraws that tab; My games asks hosts' status | ui:574-586 |
| Left/Right arrows move between tabs, wrapping | focus on a tab or the dialog itself | ui:588-596 |
| Focus goes to the dialog itself on open (nothing outlined) | open | ui:600 |
| "Close" button, or Escape (native dialog) | open; hosting goes on | index.html:1338; ui:604 |
| Game keys do not reach the game while open | any dialog open | keyboard.js:23-26, 45-47 |
| "Early access" badge in a tab's heading | Club Legend or admin while the feature is early | early.js:21; ui:238, 384, 533 |
| Locked line "Club Legends have it now · everyone from {date}" + "Sign in" (signed out) + "Become a Club Legend" link (when an offer url) | feature early, not a Legend | early.js:30-35 |
| "Sign in" in those lines: button is drawn but no handler is wired for this dialog | locked and signed out | early.js:29,31; no `data-early-signin` handler in ui or loader.js for #online |

### Open games (tab)
Code: draws ui:369-415 (gameRow, drawGames, gamesTick); logic online.js openGames (lists only this play version); index.html:1333.
Shares: relay GET /v1/open-games; key `online-open-games`; joining goes through ui:634 and `?join=&via=open`.
Browser questions: confirm ui:637.
Checks: online-check.mjs, opengames.test.js, opengamespage.test.js (online.js/relay side), screens.mjs, tour-check.mjs.
Before the game?: yes; joining before the game asks nothing (ui:637 needs isRunning).

| See or do | When (state) | Code |
|---|---|---|
| Heading "Open games" (+ badge) | always | ui:384 |
| "Find a game other players have opened and join it." + locked line; no list, no request | locked | ui:385-389, 402 |
| "Games other players have listed. Tap one to join it: joining is free." | open/early | ui:394 |
| "Looking for open games…" | first load | ui:390 |
| "Open games could not be loaded. Try again in a moment." | relay/lobby failed | ui:391 |
| "No open games right now. Host one and list it, or ask a friend for their code." | empty | ui:393 |
| Row: nickname (bold) + clubs, or clubs as title | per game | ui:377 |
| Row: "{database}, season {season}, {date}" | per game | ui:378 |
| Row: "{players} of {max} players" · "PC players can join"/"Browser players only" · "Password needed" | per game | ui:374-379 |
| Tap a row: page reloads and joins that game | running game: confirm first | ui:399, 634-639 |
| "Refresh" | open/early | ui:396, 398 |
| List refreshes by itself every 20 s | tab showing, dialog open | ui:47, 410-415 |
| "Your own game is listed here when you host it, unless you untick "List my game in Open games" on Host a game. A career with other human managers is listed only when you tick it." | open/early | ui:397 |

### My games (tab)
Code: draws ui:417-569 (drawMine, hostedRow, joinedRow, againHtml); logic stays: ui walkAgain/hostAgain/againAfterRestart 430-488, reloadpause.js restoreNetworkGame 100-110, online.js myGames/forgetGame/hostAgainCode/hostOnline.
Shares: localStorage `cm0102-online-codes`, `cm0102-online-joined`; sessionStorage `cm0102-host-again` (5 min); engine `_rt_web_play_network`, `ccall`, `_rt_web_in_game`, `rtRestart`, `rtResume`; keys `online-my-games`, `online-play`.
Browser questions: confirm ui:462-463 (Host again with a game in play, two wordings); confirm ui:637 (Join again).
Checks: online-check.mjs, mygames.test.js (online.js only), reportnames.test.js, whatsnew.test.js.
Before the game?: yes (list, copy, join); Host again before the engine gives the by-hand steps (ui:433, 457).

| See or do | When (state) | Code |
|---|---|---|
| "The online games you hosted and joined, to play them again with the same code." + locked line; no rows, no request | locked | ui:534-537, 563 |
| Intro "…A career keeps its code: host it again, and your friends open the same link…"; headings "Games you host", "Games you joined" | open/early | ui:540-544 |
| "None yet. Host a game, and it shows here." / "None yet. Join a friend's game, and it shows here." | empty | ui:543, 547 |
| Hosted card: name, "Online now", clubs, season line · "Last played {date}" | per career, newest first | ui:503-506, 421-423 |
| "Code: {code}" + copy icon "Copy code" | hosted card | ui:507, 550 |
| Link as selectable text + copy icon "Copy link" + "Share" | hosted card | ui:508-510, 549, 551 |
| "This code was in Open games. Host it unlisted and it gets a new code." | code was listed | ui:511 |
| "Host again" (expands; aria-expanded) | not the live game | ui:512, 552, 454-475 |
| "Remove" hides the card (code is kept) | hosted card | ui:513, 553 |
| Refusal line (members / phone / Legends text) | Host again pressed, may not host | ui:491 |
| By-hand steps: "Save your game first: …" and "On the start screen: Network Play, Restore Network Game, choose {name}, …"; pressing again hides them | engine cannot walk, or walk failed | ui:455, 495-498 |
| "Your friends' link and code stay the same: …" or "…it gets a new code: send your friends the new link." | Host again open | ui:492-500 |
| "Closing the game in play first…" then "Opening {name}…" (also a toast); window closes | walk under way | ui:468, 450 |
| "{name} did not open: …" (game in play / another save opening / neither file) or "Your online game could not open by itself. …", plus red toast | walk refused/stopped | ui:434-453 |
| Joined card: name, clubs, "Code: {code}" · season · last played | per joined game | ui:521-525 |
| "Asking whether the host is online…" / "The host is online now." / "The host has paused the game." / "The host is not online now." / blank | asked on tab open and Refresh | ui:516-520, 561-569 |
| "Join again" (no `via=open`) / "Remove" | joined card | ui:527-528, 556-557 |
| "Refresh" (re-asks hosts) | some joined games | ui:546, 559 |

### Host a game (tab)
Code: draws ui:152-367 (refusedText, outcomeText, hostHtml, reloadHtml, pc boxes, listHtml, listText), 607-630 (draw); logic stays online.js, reloadpause.js createReloadPause 26-95, phonehost.js 36-127; container #settings-online-body (index.html:1335).
Shares: keys `online-play`, `online-phone-host`, `online-plain-pc`, `online-pc-address`, `online-reload-pause`, `online-open-games`; localStorage `cm0102-online-nick`, `-max`, `-plain-pc`; relay /v1/pc; HEAD /download/link-windows (ui:123); /api/online/host-pass (online.js fetchHostPass).
Browser questions: none in the tab; leave-page prompt while online ui:1051; New version while hosting confirm() loader.js:2558.
Checks: online-check.mjs, phonehost-check.mjs, invitecard-check.mjs, onewindow.test.js, phonehost.test.js, make-videos.mjs, pcaddress-shots.mjs.
Before the game?: draws before the game; a game can only go online from the running engine (Start Network Game in game).

| See or do | When (state) | Code |
|---|---|---|
| Only the locked line (no heading) | not Legend while `online-play` early | ui:237, 170-172 |
| "Hosting is for members · joining is free" | after early days, below Squad Player | ui:172 |
| "Host a game" + "Hosting from a phone is an experiment: Club Legends try it first." + locked line | phone, `online-phone-host` locked | ui:177-179, 236 |
| Heading badges "Early access", "Experimental"; phone intro line | early; phone | ui:238-239, 268-269 |
| Three numbered steps "Start a network game", "Invite your friends", "How your friends join", each current / done (✓) / waiting with a "Waits for step …" line; controls work in all states | may host | ui:204-233, 271-273 |
| Step 1 help: start-screen instructions and "A career you opened with Restore Saved Game is not hosted…" (not when online); "A game password is set in the game: …" (always) | may host | ui:249-251 |
| Status: "Opening your game online…" / "Your game is online." / offline "…turn Online play on…" / "Sign in to host a game online." / legend or member text / "…try again later." / "…tries again by itself every minute." / "The online list did not take your game ({why})." | by state | ui:159, 161-169, 244-248 |
| "Code: {code}" + "Copy code"; link + "Copy link" + "Share" (share sheet, else copy). Before online: "Your invite link and code show here once your game is online." | online / not | ui:253-257, 614-616, 942-948 |
| Copy gives toast "Link copied"/"Code copied", icon ✓ "Copied" 2 s; no clipboard: text is selected | on copy | ui:919-940 |
| Step 2 ticks done after a successful copy/share, incl. a manual copy of the selected text | per hosting | ui:613, 949-956 |
| "List my game in Open games" checkbox (+badge), state line ("Not listed: …" 3 forms, "Listed … once your game is online", "Listing your game…", "Removing…", "Still listed…", "Listed in Open games: up to {max}…", refusal texts), "Try again" when stuck | Open games not locked | ui:319-354, 626, 629 |
| "Players from Open games, you included" select 2-16 ("2 (one against one)") | same | ui:322, 327, 628 |
| "Your nickname there (optional)" (24 chars, "Not your email"); "@" gives "A nickname cannot be an email address." | same | ui:328-329, 355-367 |
| "Friends on the PC game may join" checkbox (+badge) + explanation; "Download CM01/02.app Link for Windows" (site file, or GitHub page; absent if no release) | `online-plain-pc` allowed | ui:258-263, 280-283, 617-625 |
| Step 3: "In a browser — Friends open the link and join free." | may host | ui:266 |
| Step 3 PC box: 3 instructions with the large address and code, badge, two notes; or "They join with CM01/02.app Link…"; or locked line | PC box ticked; address offered / not / locked | ui:289-307 |
| "Keep this page open while your friends play…"; reload line "…the game waits 5 minutes…" + "saves itself every 5 minutes as {name}" (+badge), or plain line + locked line | online; `online-reload-pause` | ui:181-195 |
| "Keep this page open; switching apps pauses…", Auto-Lock / Screen timeout line (no wake lock), "…save often." | phone, online | ui:240; phonehost.js:113-126 |
| Red "Your friends cannot reach your game now: …" (also toast) | relay failed 3 times | ui:158, 265, 1068 |
| "To remove a player from your game: Bosman Edition Options, Network tab, Kick." | online | ui:275 |
| Toasts: "Your game is open online: the Online button has the invite link.", offline and refusal texts; engine's Start Network Game refused gives the refusal toast | window closed too | ui:148, 1071-1078 |
| Phone: screen stays on; game saves when host leaves app; toast "Your game could not be saved when you left the page…" | phone hosting | phonehost.js:41-97 |

### Join a game (tab)
Code: draws ui:641-864 (pcJoin state, pcChoiceHtml, pcStepThreeHtml, drawJoin, drawJoinPc); logic stays online.js pcInfo/pcGame/armPc; container #online-join-body.
Shares: pcJoin/pcGames state and builders with the invite card; keys: none gate it (free, signed out included); relay /v1/games/{code}, arm URL; HEAD Link download.
Browser questions: confirm ui:637 (Join with a game running).
Checks: online-check.mjs, mygames.test.js, screens.mjs, videos-compose.mjs, make-videos.mjs, invitecard-check.mjs.
Before the game?: yes.

| See or do | When (state) | Code |
|---|---|---|
| "Join a game"; "Free, no account needed. Type the code from your friend's invite." | always | ui:798-799 |
| Three steps with current/done/waiting states | always (step 3 only when relay has a PC address) | ui:679-683, 800-808, 838-841 |
| Code field, placeholder "e.g. K7M2Q9RT", "Or open the link your friend sent you."; spaces/lower case accepted; prefilled from ?join= | always | ui:780-782, 801-802 |
| "That is not a game code: 8 letters and digits, as in the invite." | bad character or 8+ wrong | ui:781, 823-826 |
| "Join" (disabled until a code); Enter in the field joins | code valid | ui:787-792, 805, 809-817 |
| "On the PC game, on this PC" box: "Join from the PC game" (disabled without code, while busy, in cooldown) | relay PC address | ui:685-693 |
| Else "…Get CM01/02.app Link for Windows: Download CM01/02.app Link" | no PC address, release exists | ui:832-837 |
| "Game password" field (kept over redraws), Enter submits | game has a password, after first click | ui:691, 739-740, 845-848, 863 |
| "Requesting a place for your PC…" / "Ready for one PC attempt" / "Reservation expired" | arming states | ui:699-701, 754-759 |
| Armed: large address with "start CM 01/02… Join Network Game… type {address}", two notes | armed (about 10 min) | ui:704-706 |
| Expired: "Not joined yet? The {n} minutes are over…" + same-PC note; before click: "Click Join from the PC game first…" | over / ask | ui:707-709 |
| Red errors: "Wrong password", too many passwords, IPv6 only, busy, too many tries, host not connected, no open game, no PC friends, "…try again later." | refusal | ui:665-676, 703, 735, 761-765 |
| "Download CM01/02.app Link for Windows" in step 3 | release exists | ui:710 |

### Online button in the bar: host's invite and dot
Code: index.html:1265-1266; ui:605, 912-966. There is no separate Invite button and no host invite card (onewindow.test.js:10-14); the host's invite is step 2 of Host a game.
Shares: online.hostInfo().session; usage.js:7-9 counts ids `online-open`, `online-invite`, `online-link-download`, `online-invite-download` (stats.js:100).
Browser questions: none.
Checks: online-check.mjs, onewindow.test.js, statsuse.test.js.
Before the game?: button yes; dot only once a game is hosted.

| See or do | When (state) | Code |
|---|---|---|
| "Online" button | lobby named | ui:605 |
| Accent dot on it | hosting, game online, may host | ui:959; index.html:475-476 |
| Window auto-opens on Host a game | new hosting, no dialog open | ui:961-963 |
| Code in an open Host tab updates when it changes (not while focus is inside or a ✓ shows) | game gets a new code | ui:964-965 |
| Share sends title "Join my CM 01/02 game" + "Join my CM01/02 game: {url}. Have CM01/02 on your Home Screen? …code {code}." | Share | ui:69, 942-947 |
| Browser asks before leaving/reloading | game online | ui:1051-1053 |

### Browser tip (#browser-tip)
Code: draws ui:969-988; browserTipWanted 79-81; index.html:1488, CSS 438-441, 483-484.
Shares: localStorage `cm0102-browser-tip` ('1' or the dismissed code); feature `browser-tip` (everyone, features.js:143); sets CSS var `--tip-h`; `#browser-tip ~ #online-invite` sibling CSS moves the card below it.
Browser questions: none.
Checks: invitelink.test.js, invitecard-check.mjs.
Before the game?: yes (ui:1085).

| See or do | When (state) | Code |
|---|---|---|
| Shown only on iPhone/iPad/Android in a browser, not the installed app | lobby named | ui:979; phonehost.js:28-31; ui:82-83 |
| "You're in the browser. Have CM01/02 on your Home Screen? Open it there: full screen, with your saves." | shown | ui:982 |
| "There, tap Network Play and enter the code {code}." + copy icon "Copy code" (toast "Code copied") | from a ?join= link | ui:983-987 |
| × "Close" dismisses for good; a new invite code shows it again | shown | ui:981, 986 |
| Stays until closed (no timeout), above the friend's card | shown | index.html:483-484; ui:973-975 |

### Resume your online game (#online-resume)
Code: markup index.html:1637-1642; fill and buttons ui:1024-1048; note logic reloadpause.js 26-95; modal.js openModal.
Shares: localStorage `cm0102-online-resume` (5 min), `cm0102-online-codes`; key `online-reload-pause` (+`online-play`); engine walk via `restoreNetworkGame`, `rtResume`; sessionStorage `cm0102-host-again` suppresses it (ui:1028).
Browser questions: none.
Checks: online-check.mjs (~lines 345-401, 640-650), reloadpause.test.js, reportnames.test.js.
Before the game?: no. `offerResume` returns unless isRunning() (ui:1028).

| See or do | When (state) | Code |
|---|---|---|
| Appears once per page load | running, may host, feature not locked, note < 5 min, no pending Host again | ui:1027-1032; reloadpause.js:81-86 |
| Title "Resume your online game" + "Early access" badge | badge while early | index.html:1638; ui:1033 |
| "Your online game {game} waits for you: … The game opens the newest of {career} (online).sav and {career}.sav." | shown | ui:1034-1035 |
| Opens over whatever else is open, focus on the dialog | shown | ui:1047 |
| "Not now": forgets the note | shown | ui:1036 |
| "Resume": closes, restores the game as a network game, toast "Opening {name}…" | shown | ui:1037-1045 |
| Red toast "Your online game could not open by itself. On the start screen: Network Play, Restore Network Game." | engine cannot or walk fails | ui:1040-1045 |
| Escape closes it; the note is kept (a later load within 5 min asks again) | shown | native dialog; no cancel handler in ui |
| Behind it: friends see "The host's page reloaded or closed. The game waits up to 5 minutes for them." | friend side | ui:1012 |

### Friend's card on the start (#online-invite: ?join= and way back)
Code: draws ui:866-910 (inviteCard), 990-1005 (backCard), shares ui:651-769; index.html:1489; logic stays invitenote.js (takeInvite, joinWatcher), loader.js:3025-3037, online.js invite/dropInvite/takeLink.
Shares: sessionStorage `cm0102-invite`; `?join=`, `?via=open`, `?back=` (removed from the address); pcJoin state with Join a game; hop/new-tab/reload carry it (loader.js:587, 2160-2162).
Browser questions: confirm ui:637 (Back to the online game while running).
Checks: invitecard-check.mjs, online-check.mjs, invitenote.test.js, pcaddress-shots.mjs, make-videos.mjs.
Before the game?: yes (ui:1086, mounted before the start box).

| See or do | When (state) | Code |
|---|---|---|
| "You are joining a friend's online game ({code})." | valid ?join= (or carried note) | ui:874, 888 |
| "The game goes to it by itself once it has started here." | relay/game without PC address | ui:895 |
| Three steps (1 done with "Code: {code}"; 2 "Here, in this browser" / "On the PC game, on this PC"; 3 "In the PC game, within {n} minutes") | game offers PC by address | ui:875-894 |
| "Join from the PC game", "Game password" field (Enter submits), states and errors as in Join a game | same | ui:685-713, 901-902 |
| After a successful arming: "Here, in this browser" goes, and this page no longer joins | armed | ui:750, 891 |
| "Download CM01/02.app Link" with "Or get …" / "Playing the standard PC game (3.9.68) instead? …" | release exists | ui:896-897 |
| "Windows may say "Windows protected your PC": click More info, then Run anyway." | release exists | ui:898 |
| × "Close" | always | ui:887, 900 |
| Hides itself after 30 s unless hovered, focused or "Join from the PC game" pressed | invite card only | ui:901-909 |
| Way back: "You were in a friend's online game ({code}) when the page loaded again." | reload during a joined game, or ?back= | ui:873, 994-998 |
| "Back to the online game ({code})" / "Not now: my own games" / × ; no timeout | way back | ui:999-1004 |
| Toasts while joining: host paused (long text), Open games places taken | join refused | ui:144-147 |
| Toasts in the game: "The host has paused the game…", "The host is back…", "The host is back: joining the game again…" then the page reloads by itself | joined, host away/reloaded | ui:1010-1022 |

### Unsure
- "Sign in" in the Online window's locked lines: by reading and grep it has no handler; not run in a browser. The "Become a Club Legend" link there opens but does not call account.waitForLegend().
- Whether any check clicks that button: online-check.mjs only matches the text "Sign in".
- features.js:144 comment "(legends: true)" sits above `online-play`, but its entry has no such flag; code treats it as a dated key (ui:89-98).
- screens.mjs, make-videos.mjs, pcaddress-shots.mjs: not found in web.yml's check lists.
- online.js is cited by function name (and :149); the other files by line.
