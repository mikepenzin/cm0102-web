# Triage of the error reports marked "ask Claude" (10 December 2026)

The owner marked 38 error reports "ask Claude". This note groups the ones not handled elsewhere by cause. Out of scope,
as the brief says: the iPhone and iPad reports of the Asyncify memory, the engine fetch "Load failed", the start loop
and Creating Shortlists on mxehdqhs (fixes on main and the preview), and the preview channel's reports. The Safari 27
iPhone JSPI sudden stops are in group 3, as the brief asks.

How it was read: `GET /api/admin/errors?state=claude` and `/api/admin/report?key=…`, read-only (no state changed).
Report keys below are `<day>/<time>-<id>` under `reports/`. Saves, save names and account ids stay out of this note.
Where an "open" report (not marked "ask Claude") shows the same cause, it is named as more evidence.

Engine versions are base-36 build times: mxc65lds 6 Dec 18:22, mxd77jrc 7 Dec 11:40, mxdgzz9c 7 Dec 16:14,
mxe8s014 8 Dec 05:12, mxeha108 8 Dec 09:10 (the live JSPI engine), mxehdqhs 8 Dec 09:12 (live Asyncify), all UTC.

GROUP1_PLACEHOLDER

## 2. "The game stopped: RuntimeError: memory access out of bounds"

### Evidence

Two different crashes, not one:

- **2a, Cup::create_tie_fixtures, Windows (one player, two reports):** 2026-12-07/1796685212715-dcv7el (Edge, mxdgzz9c)
  and 2026-12-07/1796607807981-yf65ge (Chrome, mxc65lds). The same game both times, November 2002. Wasm stack:
  Cup::create_tie_fixtures 0x51cb90 ← Cup::set_up_round 0x51c800 ← Cup::update_for_date 0x51f890 ← (rt_call)
  League::update_for_date 0x6847c0 ← game_update_comps_for_date 0x5ce060 (names from the function map; the stack is
  the wasm's own, so these are real frames). The last line before it in both:
  `fixtures: a match of English League Cup moves from day 330 of 2002 to day 334 (336) of 2002, before its next
  round on day 337` (this fork's fixture move, `src/recomp_rt/win/fixture_season_end.c`, wrap of 0x5ab510).
  No save was sent.
- **2b, the match engine, Mac:** 2026-12-08/1796704772546-ua75t9 (Chrome, mxdgzz9c), April 2027. Wasm stack:
  MATCH_PLAYER::has_marking_priority_flag 0x7163f0 ← CM3_MATCH_ENGINE::choose_marking_target 0x6bc030 ←
  run_match_steps 0x6b98c0 ← 0x6b5ce0 ← 0x6b55c0. A Gold Cup draw of 2027 is a few days earlier in the log;
  nothing ties the match to it. No save.
- **On the live engine mxeha108:** two "open" reports, 2026-12-09/1796855165232-97zbsn and
  2026-12-10/1796907369587-l7ms4e (Chrome 148, Android, the same game twice, July 2005), crash in
  staff_records 0x86c1d0 ← 0x5e13b0 ← League 0x686670 ← copa_america stage step 0x5e1620 ← League::update_for_date.
  Right before: `season gold cup 2005: no bracket, the class draws the quarter-finals`
  (`season_intl_copa.c:857`, the fork's wrap of copa_america::create_knockout_stage 0x5e18a0 falling back to the
  original's draw), then the game's own boxes comp_stats..CPP 3297, staff_records..cpp 1795 and news..cpp 8238. This
  is the Gold Cup family of group 1, not 2a or 2b.
- The other Windows "memory access out of bounds" reports of 7 December (marked fixed) have another stack (0x8d8e90,
  the transfer manager): not these.

### Cause

- 2a: unknown. The fixture move just before is this fork's code and acts on the same cup the crash is in; that makes
  it the first suspect, not a proof (confidence low to medium). create_tie_fixtures reads the tie's clubs and the
  round's record; a tie made for a round the move confused (a match moved inside a round that is set up three days
  later) would fit.
- 2b: unknown (low). No report of this stack since mxdgzz9c; no commit between mxdgzz9c and mxeha108 names the match
  engine, so "fixed by a later engine" cannot be claimed. It may simply not have recurred.
- Not fixed by later engines as a family: memory access out of bounds still comes on mxeha108, from the Gold Cup
  (above).

### Proposed next step

- 2a: ask nothing of the player (no save). The same-save tools cannot reach November 2002 of that game. A test that
  holidays a changing-rules 2001/02 game into November 2002 with the English League Cup ties moved (start from
  allleagues.sav, `tests/fixtures/fixtures.py play`, about 16 game months) would show whether the move breaks the next
  round. Medium work, no code change yet. Engine/game code: strongest model.
- 2b: keep open, watch for a recurrence on the current engine.
- The Android one: with group 1 (the Gold Cup).

## 3. "The engine ended without an error message" and sudden stops off the iPhone

### 3a. Firefox: "the engine's run ended with undefined and no error"

- **Evidence:** 2026-12-09/1796822980348-eqbzpo (Firefox 161 Mac, mxeha108; "ask Claude") and six "open" reports, all
  Firefox, all JSPI, nothing else: 2026-12-10/1796897908199-p67bat (162 Windows), 2026-12-08/1796763940767-zsjig7 (161
  Mac), 2026-12-08/1796739440807-i40eiw (157 Windows), 2026-12-08/1796737809658-5z98gh (157 Windows, mxe8s014),
  2026-12-08/1796725293205-ldf631 (161 Windows, mxe8s014), 2026-12-08/1796696970858-tdappv (161 Windows, mxdvfszs). No
  Chrome, Edge or Safari report has this message. The page line is `web/loader.js:1904`: the promise of
  `M.callMain` rejected with `undefined`. The engine's lines just before differ: after Download of a save (eqbzpo),
  after "Saving game data" (zsjig7, i40eiw), mid-holiday (5z98gh, ldf631), after a new game was made and the tab
  came back from hidden (p67bat), at the start screen (tdappv). The log keeps only the last lines, so no memory line
  survives in these reports.
- **The same Firefox Mac player** (the same id) also has two sudden stops "while in the game"
  (2026-12-08/1796743589936-4wnq12, 2026-12-08/1796755662171-dkm55s): engine memory 2.4 GB and 2.1 GB at the last
  breadcrumb, a save of 100 to 142 MB loaded, and in 4wnq12 a data set of 139,769 players and a save opened three
  times in the editor.
- **Cause, best hypothesis (low to medium):** Firefox ends the suspended engine without a JavaScript error. In
  SpiderMonkey an out-of-memory is an uncatchable exception: the running job is dropped, and a JSPI promise then
  settles with nothing to give. The large engine memory of this player and the Firefox-only pattern fit; the varied
  last lines (no one game step) argue against a game fault. Not proven: no memory number of the failing visit.
- **Proposed fix:** two small page steps, then decide.
  1. Diagnostic (small, safe): write the memory breadcrumb's numbers into the log line of an `undefined` end (the
     breadcrumb already keeps engine memory and the guest heap high-water), and log `navigator.userAgent`'s Firefox
     version with it. The next report then says whether memory was high.
  2. If it is memory: on Firefox, the Asyncify engine (smaller stack use, no JSPI) or a lower memory reserve, as the
     iPhone work did. Moving Firefox to another engine is a change players notice (speed): the preview first, and the
     owner says go.
  Needs the owner: only step 2.

### 3b. Sudden stops on Android Chrome

- 2026-12-09/1796820627963-n97xn9 (8 GB): `freeze` and `visibilitychange` events, the tab hidden for long spells,
  then no more lines. Android froze and discarded a background tab. Not a fault (high).
- 2026-12-09/1796837504437-qt6re4 (4 GB): ended two minutes after the load began, right after a save loaded; the
  next visit was 20 hours later. The same shape: a tab left in the background and discarded (medium).
- 2026-12-09/1796805357551-k8nbwz (8 GB): ended during a new game's start (club records, new competitions, history
  rows); the next visit 15 hours later. Likely the same (low to medium; a new game's start is long and the player may
  have switched apps).
- 2026-12-09/1796810196446-dxzs2m (8 GB): stopped "while Processing, Please Wait", in a match, with a run of
  `match grid: no player … leaves cell … whose count is 0` lines (`season_match_grid.c:51`, the fork's diagnostic of
  the match grid). The breadcrumb's memory is low (guest heap high-water 70 MB). The log lines show the match grid in
  an odd state, but they are a diagnostic that logs and goes on; nothing shows they stopped the game (low). Worth a
  look by whoever owns the match grid check: a match whose players all leave empty cells means the grid counts were
  not set for that match.
- **Proposed:** nothing for the three background discards (the sudden-stop text could say "the browser closed the tab
  in the background" when the last lines are a hide or a freeze: small page change, Sonnet). For dxzs2m, hand the
  grid lines to the match grid's author.

### 3c. ChromeOS Chrome 103, 2 GB (Asyncify mxehdqhs)

- 2026-12-08/1796754443608-wx3axh and 2026-12-08/1796756504469-60ddwj (one player). Breadcrumb: engine memory 2080 MB
  on a 2 GB device, JavaScript heap "2906 of 972 MB" and "3299 of 971 MB": the heap past the browser's own limit.
- **Cause:** memory (high). An old Chromebook (Chrome 103 is past its updates) with 2 GB cannot hold a 2 GB engine.
- **Proposed:** the device-memory check of the iPhone work (a light check before the download, 926209e) could warn
  on any device of 2 GB or less, not only Apple's. Small page change; the warning is a new thing players see, so the
  orchestrator decides preview or not.

### 3d. Safari 27 iPhone, JSPI: the editor with a big data set

- 2026-12-08/1796718560681-bp7yyp, -gceaj7, -inpll4, -ijyg27, -uobt00, -8eh0t5, -65f6ez, -a4eixe (mxe8s014) and
  2026-12-09/1796774515250-j81ba6, 2026-12-08/1796765668473-8d237j (mxeha108); mostly one player. In every one with
  log lines the last thing is the editor opening a data set of 152,479 players (the 2025/26 data), often right after
  "1 player(s) changed, 2 files (41 MB) written", with the engine at 1920 MB. One (8d237j) had the engine at 768 MB and
  no other lines.
- **Cause:** memory (high): the editor reads the whole data set into JavaScript beside an engine of 1920 MB, and iOS
  ends the tab. The iPhone memory work so far covers the engine, the download and the user folder, not the editor
  (docs/research/2026-12-09-iphone-engine-memory.md and the 10 December notes do not mention it).
- **Proposed:** on an iPhone or iPad, the editor of a data set of this size either refuses with a plain message or
  opens it while the game is not running (the engine's memory freed first). Medium page change; the refusal removes
  something a player can do on that device, so it needs the owner. Strongest model not needed (page only), but the
  owner's choice is.

## 4. "No error box: sent from Help"

### 2026-12-07/1796647786870-looin4 (Edge, Windows, mxd77jrc)

- **The player wrote:** a save they played over several days, last on Saturday 5 December, is gone; same home Wi-Fi,
  history not cleared. They like the game and were thinking of Club Legends.
- **The log shows:** `the vault: 1 files (77 MB) stay in the browser's storage until the game opens them`, and the
  user folder had no save in memory. So on that visit a 77 MB file was still in this browser's storage (the vault,
  IndexedDB), the size of a save. The player then pressed Open folder (`recomp: open folder /user: failed`, the button
  that did nothing in the browser; docs/research/2026-12-10-open-folder-button.md).
- **Cause, best hypothesis (medium):** the save is not lost; it is in the vault but the player did not find it on
  Load Game (another name than they looked for, or kept as an older copy). The log of that engine named only the
  count; since 8 December (2c4625e) the log names each kept file, so a new report from them would settle it.
- **Proposed:** an answer to the player (the admin page's Answer button), plain words: "Your save looks to be still in
  this browser. Open Saved games on the page (not the game's Load Game): it lists every save this browser keeps,
  with Download. If it is not there, send a report from Help again." No code. The owner sends it.

### 2026-12-06/1796601050466-zmussj (Chrome, Windows, 4 GB, mxc65lds)

- **The player wrote:** switched to Classic display as advised, then the screen did not respond; switched back to
  Widescreen, but after a restart the game did not come back in Widescreen.
- **The log shows:** a first visit (no saves, nothing in the vault), a window of 1280x593 (shorter than 600, so
  Classic's 800x600 is scaled down too), the game started in Widescreen, Full screen row. Nothing of the Classic
  visit or of the unresponsive screen is in it: the report was sent from a later visit.
- **Cause:** not known (low). Display mode is read from settings.txt when the page loads (`web/loader.js:1638`) and
  stays with the device (`web/gameoptions.js` KEPT_OPTIONS), so a switch made in the game's Options box takes effect
  only at the next load ("When the page loads again"); the second complaint may be that, if the switch back was made
  and the page was not reloaded after it. The unresponsive Classic screen at a 593-pixel-high window is not explained.
- **Proposed:** a check run, page only: Playwright at 1280x593, Classic, a new game's first screens and a click on
  each; then Widescreen in Settings and a reload. Small (Sonnet). If Classic does not answer clicks at that size, a
  fix in layout.js / touch.js. No answer to the player until then.
