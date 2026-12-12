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

## 1. Game errors "ended with code 70": league..cpp 3215 and Cup..cpp 1139

### Evidence

- 2026-12-09/1796795112962-8mrr5t (ChromeOS, mxeha108, save sent): boxes `league..cpp 3214` (at 0x685e5e) and
  `league..cpp 3215` (at 0x685ebe), then `bad call to 0 from 0x48e1b5, day 189 of 2003` (9 July 2003). The same visit
  had shown `league..cpp 4836` (at 0x6890d6) while the save loaded. Two "open" reports of the same player give the same
  box: 2026-12-09/1796795092794-3swovq and 2026-12-09/1796780603845-cebo64.
- 2026-12-08/1796751328957-4amle8 (Android, mxeha108, save sent): box `Cup..cpp 1139` (at 0x51a261), then
  `bad call to 0x83828180 from 0x48e1b5, day 42 of 2003` (12 February 2003).
- Both games: 2001/02 with changing rules on, in 2003, and the load made the new competitions
  new_concacaf_gold_cup, new_goldcup_qual, new_acn_qual and new_asian_qual for 2003 (this fork's
  season_comps/season_gold_cup code). The Cup game logged, just before its box, "national fill" lines for the
  under-21 squads of the United States, Trinidad and Tobago, Jamaica and Mexico (CONCACAF).

### What the original checks (code read in cm0102.exe 3.9.68, sha256 of the manifest)

- **League::add_result 0x685d30** (league.cpp). `esi` = the League, `edi` = the Fixture. At 0x685dc4 it reads the
  League's +0x44 (the index of this object as a stage; 0xff = the competition itself). If 0xff and the fixture's stage
  byte +0x42 is not 0xff, then at 0x685ddb–0x685de7: `movsx ecx, byte [fixture+0x42]; cmp ecx, [league+0x30]; jg
  error; test al, al; jl error`. In range, it passes the fixture to `stage[+0xc][index]`'s vtable +4 (0x685dfa). Out of
  range: two boxes, lines 0xc8e = 3214 and 0xc8f = 3215 (0x685e31, 0x685e91), and returns 0.
- **Cup::process_fixture 0x51a150** (Cup.cpp): the same test on the Cup object, 0x51a1cd–0x51a1ed (`[ebp+0x44] ==
  0xff`, fixture +0x42 against `[ebp+0x30]`), box line 0x473 = 1139 (0x51a235).
- So both asserts say the same: **a played fixture names a stage of its competition that is past the competition's
  current stage (+0x30) or negative.** +0x30 is the index of the last stage the competition has made: this fork's
  `season_intl_copa.c:797` writes it when it makes the Gold Cup's knockout; the count of the stage array is +0x2c
  (`rt_intl_copa_stages`, `season_intl_copa.c:232-245`).
- **Then the crash:** Comp::get_fixture_match_importance 0x48e190 does no range test: `movsx eax, byte [fixture+0x42];
  mov ecx, [comp+0xc]; mov ecx, [ecx+eax*4]` and calls that stage's vtable +0x54 (0x48e1b2, return 0x48e1b5). A stage
  slot never made is 0 ("bad call to 0", the League game); an index past the array reads whatever follows it ("bad
  call to 0x83828180", the Cup game). That is the code 70.
- **The load box league..cpp 4836**: in the League load path after League::load_from_temp_file 0x687b10 (not named in
  the map), 0x689034–0x6890d1 reads two words into +0x38 and +0x36; when +0x36 is not 0 it allocates
  `(short)[+0x38] * 6` bytes (0x689061, 0x689067) and asserts at 0x6890d1 if that gives nothing, i.e. +0x38 is 0 or
  negative while +0x36 is not. The save itself already held a League with inconsistent counts. Its stack words hold
  0x5e0708 (inside the copa_america constructor 0x5e0660), the class of the Gold Cup.

### Cause (best hypothesis, medium)

This fork's international competitions of 2003, the Gold Cup above all. The original's copa_america class holds 3
groups (stage index 2 is the knockout); this fork gives the 2002 and 2003 Gold Cups 4 groups of 3
(`season_gold_cup.c` header, `season_intl_copa.c` gold_brackets, docs/research/2026-10-18-gold-cup-class.md item 1:
"It cannot hold the 2002 and 2003 editions"), changes the stage count and array at the season start
(`rt_intl_copa_stages`) and writes +0x30 itself. A fixture of a group or knockout stage whose index is above the
object's +0x30, or a stage slot left 0, gives exactly these boxes and this crash. 9 July 2003 is the week of the 2003
Gold Cup (12-27 July, moved by the fork's date shift). The same family shows on the live engine in group 2 (the Gold
Cup of 2005 "no bracket" then memory access out of bounds). For the Cup game (12 February 2003) the competition is not
known: it is a Cup-class object with stages; the CONCACAF under-21 lines just before point at one of the new 2003
competitions (Gold Cup qualifying), not proven. Not caused by the Bosman options (none of these is a gated option) or
by the real new players. The base game (changing rules off) never makes these objects.

### Reproduction

- Built the native engine of main (be3ab07) here, with the clean files, and loaded both sent saves headless
  (`tests/fixtures/fixtures.py`'s load steps, `-seed 1`, test clock).
- Save of 8mrr5t (26 June 2003): **the box league..cpp 4836 at 0x6890d6 reproduces at every load**, with the same
  stack as the player's.
- Neither run reached the failing day: the script's Space and Return did not move the loaded game on (the first-news
  wait timed out; the game wanted a click on Continue Game). What is needed: a step file that clicks Continue Game (or
  Go on Holiday from the loaded screen) for 15 days (8mrr5t) and 6 days (4amle8), with `RECOMP_SEASON_INTL_LOG=1`, and
  a log line in League::add_result / Cup::process_fixture's error path naming the competition (record name at +4) and
  the fixture's stage byte against +0x2c and +0x30. Both saves are in the bucket with their reports; nothing to ask the
  players.

### Proposed fix

1. Diagnosis first (small, engine code, strongest model): the log line above, and the reproduction to the day.
2. Then the fix where the stage goes wrong (likely `season_intl_copa.c` / `season_gold_cup.c`: +0x30 and the array of
   a 4-group edition, kept and reloaded the same way), with a test that plays a changing-rules game through the 2003
   Gold Cup. Medium size; risk high (game code, saves already written with the bad state: the fix must also accept a
   save like 8mrr5t's, whose League already fails the 4836 load test).
3. Optional guard (small): Comp::get_fixture_match_importance with a stage index outside +0x2c, or a 0 slot, falls back
   to the competition itself instead of calling through garbage. It turns a crash into the original's box only; it
   changes no game decision of a sound game, but it is game code (same-save check).
Needs the owner: no (a crash fix). Players affected so far: two, plus the Android one of group 2.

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

## Summary for the orchestrator

| Group | Cause | Confidence | Next step |
|---|---|---|---|
| 1 code 70 | a fixture's stage past its competition's stage; this fork's 2003 Gold Cup (4 groups) | medium | diagnosis log + reproduction to the day from the two sent saves, then the fix (engine, strongest model) |
| 2a OOB, Cup ties, Windows | unknown; this fork's cup tie move just before | low-medium | holiday test into November 2002 with changing rules |
| 2b OOB, match engine, Mac | unknown; not seen since mxdgzz9c | low | keep open |
| 2 on mxeha108 (Android) | Gold Cup 2005 "no bracket" | medium | with group 1 |
| 3a Firefox "ended without an error" | Firefox ends the engine on memory (7 reports, Firefox only) | low-medium | memory numbers in that log line; then Asyncify or a smaller reserve on Firefox (owner) |
| 3b Android sudden stops | background tab discarded | high (2), low (1) | wording of the sudden stop; match grid lines to their author |
| 3c ChromeOS 2 GB | memory | high | device-memory warning for 2 GB and less |
| 3d Safari 27 iPhone | editor of a 152k-player data set beside the engine | high | editor on iPhone/iPad: refuse or free the engine first (owner) |
| 4 looin4 | save likely still in the vault | medium | an answer to the player (owner sends) |
| 4 zmussj | unknown; display mode applies on reload | low | Playwright check at 1280x593 Classic |
