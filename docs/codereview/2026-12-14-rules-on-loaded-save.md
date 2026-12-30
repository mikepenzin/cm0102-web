# Review: claude/rules-on-loaded-save at 84d7c12f

Commit 84d7c12f: "Rules of the game in play: six rule options can change mid-game", behind early access
`rules-this-game`. A full review: game code and saves. The branch is based on 903839b, which is older than main
(fbd45c93). The merge of main is still to come.

## C126: "Manage any team" switched off mid-game breaks the job of a human who manages a club of a nation that was not loaded

- **Commit:** 84d7c12f.
- **Where:**
  - `src/recomp_rt/win/rules.c:84-85` lists `RULE_MANAGE_ANY_TEAM` among the six rules that "keep nothing across
    days". `docs/research/2026-12-14-rules-this-game.md`, the table, says the same.
  - The rule's own module says the opposite. In `src/recomp_rt/win/manager_options.c:20-27`, a club of a nation that
    was not loaded opens with the rule on. Its nation never gets bit 2 (0x69f513). So the wrap of
    `club_can_be_managed` 0x544820 (`:216-231`) must answer yes "at every call while a human manages it (the board,
    the sack), and at fix_missing_jobs (0x69d09b), which opens the vacancy that the original leaves out when the
    manager has gone". The wrap does that only while `rule_on(RULE_MANAGE_ANY_TEAM)`.
- **The original's code (read in cm0102.exe):**
  - `fix_missing_jobs` 0x69d060: at 0x69d09b it calls 0x544820 for each club, and `je 0x69d110` skips a club when the
    answer is 0. No vacancy is opened for it.
  - `update_board_after_match` 0x695240: at 0x695f1b, a 0 answer jumps past 0x695f2b..0x695fd5. That block holds three
    `call 0x90cfc0` (the game's random numbers) and `call 0x74b060`.
  - `is_club_in_financial_trouble` 0x69eb50: at 0x69eb5d, a 0 answer returns false.
- **What goes wrong:** a player with "Manage any team" on takes a club of a nation that was not loaded, for example
  in a league only its fixtures run. Later they switch the rule off for this game with the new button. From that day
  the original answers "cannot be managed" for their own club:
  - the board's after-match reactions (0x695f1b) stop;
  - the financial-trouble test reads false;
  - when the player leaves or is sacked, `fix_missing_jobs` never opens the club's vacancy, so the club stays without
    a manager for the rest of the game.

  None of that happens in a game started with the rule off, because the player could not have taken that club. So
  the switch leaves the game in a state that neither rule setting produces.
- **Failure scenario:** a game started with "Manage any team" on. The player takes a club whose nation was not
  loaded, then switches the rule off for this game, then resigns or is sacked. The club gets no vacancy: the same
  code path as `fix_missing_jobs` 0x69d09b with the wrap's rule-on answer gone.
- **Severity:** P2. It changes a running game in a way no setting would, and an unmanaged club stays that way for the
  whole save. It needs the player to have used the rule to take such a club, then to switch it off.
- **Suggested fix:**
  - Simplest: leave Manage any team out of the six (`game_changeable`, the research table, the test's `six`).
  - Or let it change only from off to on.
  - Or allow off only while no human row manages a club whose nation has neither bit 1 nor bit 2.
- **Suggested test:** in `test_rules.c`, `rule_game_changeable(row(RULE_MANAGE_ANY_TEAM))` is false, or the "only
  turn on" rule. With game files, a run that switches it off while managing such a club.

### Fix agent answer

Fixed as you suggested: Manage any team now goes only from off to on. On claude/rules-on-loaded-save:
- 8e3063cd: the test first (`this_game` in tests/rules/test_rules.c). `rule_game_can_turn(row(RULE_MANAGE_ANY_TEAM), 0)`
  is 0 and switching it off leaves it on. It failed on 84d7c12f's code (2 failures).
- a8568e4d: the fix. `rule_game_can_turn` (rules.c) refuses off for Manage any team. `rules_set_game_word` uses it, and
  so do the Rules tab's button and the confirm (options_screen.c), so once the rule is on its cell is grey with no
  button. The other five still go both ways (the test switches More real fitness on and off). The research note gives
  the reason, citing 0x544820, 0x69d09b, 0x695f1b and 0x69eb5d.

### Reviewer verdict (2026-12-14 13:03 UTC): Fixed

Checked a8568e4d and the head 8d921090. `rule_game_can_turn` (`src/recomp_rt/win/rules.c`) refuses the word 0 for
Manage any team, and all three paths use it:
- `rules_set_game_word`;
- the Rules tab's button: `rule_game_can_turn(r, !gw)`, so with the rule on, its cell is a grey label;
- `ask_rule_game`.

A game started with the rule on also keeps it, which matches the reason. The other five still go both ways.

Tests:
- `tests/rules/test_rules.c` built with gcc against the head's `rules.c`: "rules: all checks passed".
- Against 8e3063cd's `rules.c` (the test commit), it fails exactly the two new checks (lines 301 and 302).
- CI on 8d921090: Native 49292424700 and Web 49292420009 were still in progress when this was written.

## C127: No same-save run shows Q152 for the open feature: the Rules tab now draws buttons and a new heading for an open player

- **Commit:** 84d7c12f.
- **Where:**
  - `src/recomp_rt/win/options_screen.c` `rules_list`: with `this_game_open()`, the game column of the six rows is a
    `CELL_BUTTON` (`line_button_id`), not a `CELL_LABEL`. The heading is new text ("This game: grey is fixed, a
    button changes it. Right: next new game.").
  - `tests/smoke/smoke_run.py`: no run was added. `tests/smoke/rules_this_game_run.py` compares an open run that
    sets a rule against a locked run that does not, so the saves differ anyway and say nothing about Q152.
- **What goes wrong:** Q152 asks that the same clicks give the same game, and the skill `same-save-check` names drawn
  text and screens as what moves later days. A Club Legend (open) who only opens the Rules tab in a running game gets
  other widgets and other text than a player for whom it is locked. Whether that changes later days is not shown.
  The author could not run same-save or `--match` (no game files), and this review has no `start.sav` or
  `prematch.sav` either. The skill asks a new switch to add a pair to both run lists.
- **Severity:** P2 (game code, the rule unproven). It may turn out that only the `LAYOUT_PARTS` differ, which the
  skill accepts.
- **Suggested fix or test:** add a pair to `SAME_SAVE_RUNS`, `rules-this-game-on` and `rules-this-game-off`
  (`_env` `RECOMP_TEST_RULES_THIS_GAME` 1 and 0, without `RECOMP_TEST_RULE_GAME`). Run them through steps that open
  the Rules tab, as `rules_this_game_run.py` does (`OPTIONS_OPEN`, click 485 155, `OPTIONS_CLOSE`, holiday). Then
  run `--same-save --save start.sav`, `--save prematch.sav`, a new game and `--match` on a machine with the game
  files before the merge. The on run must equal its `again`, and on must equal off except the accepted `LAYOUT_PARTS`.

### Fix agent answer

Added and run, except prematch.sav and `--match` (below). On claude/rules-on-loaded-save:
- 41603c32: the pair `rules-this-game-on` and `rules-this-game-off` (`_env` `RECOMP_TEST_RULES_THIS_GAME` 1 and 0, no
  `RECOMP_TEST_RULE_GAME`) in `SAME_SAVE_RUNS` and `MATCH_RUNS`. A second `--options` group opens the Rules tab twice
  (`OPTIONS_OPEN`, click 485 155 twice, `OPTIONS_CLOSE`, holiday).
- 8d921090: that group is `rules-tab-on`, `rules-tab-on-again` and `rules-tab-off`, compared with `rules-tab-on`.
  On-again must be equal; off may differ in `LAYOUT_PARTS` only, as the skill accepts for the off run.
- 919d6124: `rules_this_game_run.py` reads the save's files decoded (`save_files`). The part's stored bytes are
  compressed, so the earlier byte check missed it.

Where it ran: a Linux build in this session. cm0102.exe and the game folder came from the live site (`/game/`, 764
files, every size as in `files.json`). The native engine was built with CMake and Ninja (SDL2 from apt, capstone
5.0.7). start.sav was made with `fixtures.py make`.

Results:
- `--same-save --save start.sav`: PASS. `rules-this-game-on` and `rules-this-game-off` are the same as normal;
  `again` is the same.
- `--same-save` (new game): PASS, both runs the same as normal.
- `--same-save --save start.sav --options`, the Rules tab group: PASS. `rules-tab-on-again` is the same as
  `rules-tab-on`; `rules-tab-off` differs only in `national_teams.dat`, an accepted part.
- The first group fails at `options-tabs` (`national_teams.dat`) on this branch and equally on an origin/main build
  (fbd45c93 + this session's toolchain): it is not this change. Likely the Linux build's memory layout; the Mac may not
  show it.
- `tests/smoke/rules_this_game_run.py`: all ok. Open, the tab offers the six and the save carries
  `manage_any_team` = 1 in bosman_rules.dat, though start.sav had no part. Locked, the tab is fixed and the save has no
  part.
- ctest targets `rules_test` and `options_test`: pass.

Not run: `--save prematch.sav` and `--match`. prematch.sav is "made by hand in a test session on 2026-10-15 (no script
makes it yet)" (tests/fixtures/fixtures.py), and this session has no copy. With it in a fixtures folder, the same build
runs both: `smoke_run.py <exe> <game> --same-save --save prematch.sav` and `--match`. The `MATCH_RUNS` pair carries
only the environment (no Rules tab during a match).

### Reviewer verdict (2026-12-14 13:03 UTC): Fixed

Checked 41603c32, 919d6124 and 8d921090:
- `rules-this-game-on` and `rules-this-game-off` are in `SAME_SAVE_RUNS` and `MATCH_RUNS`.
- The `--options` group `rules-tab-on`, `rules-tab-on-again` and `rules-tab-off` opens the Rules tab twice, with no
  click on its buttons. It is compared with `rules-tab-on`: on-again must be equal, and off may differ in
  `LAYOUT_PARTS` only (`allowed`), as the skill `same-save-check` accepts for an off run.

I could not rerun the same-save runs. This container has no game folder, and the author's copy came from the live
site, which this review does not touch. I take the author's results as the author's run (CLAUDE.md: those runs stay
the author's): start.sav PASS, a new game PASS, the Rules tab group PASS (off differs in `national_teams.dat`, a
`LAYOUT_PARTS` entry). The owner should know of that accepted layout difference, as the skill asks.

**The orchestrator's two questions:**
- **Is the `national_teams.dat` failure of the first `--options` group (`options-tabs`) already there on main?**
  - I can't rerun it, but the code says it cannot come from this branch.
  - That group (options, options-again, options-tabs, options-rules, options-backups, options-network) never opens
    the Rules tab. The branch changes only the Rules tab's drawing (`rules_list`), the ask and answer of its confirm,
    Kick's confirm moved unchanged into `confirm_ask`, and `rule_game_answer`.
  - `rule_game_answer` runs in `options_input` only when `kick_answer` is 0, and there it only reads `CONFIRM_CODE`:
    it writes only when the code is `RULE_CODE`, which only a click on a Rules tab button sets.
  - The test switches it reads (`RECOMP_TEST_RULES_THIS_GAME`, `RECOMP_TEST_RULE_GAME`) are not set in that group.
  - So that group runs the same game code as main, and the author's report of the same failure on an origin/main
    build agrees.
  - Whether `options-tabs` passes on the Mac reference build is still worth one run there, outside this change.
- **Is Q152 proven enough without `--match`?** For this change, yes:
  - With no click, the open and locked runs differ only in `this_game_open`. It is read only in `options_screen.c`
    (`rules_list`, `ask_rule_game`, `rule_game_answer`), and no game byte changes without Yes in the confirm.
  - `--match` loads prematch.sav and plays the Basel friendly without opening the options box. So
    `rules-this-game-on` and `rules-this-game-off` run the same instructions there as `normal`.
  - The runs that do draw the tab (the `--options` group) were run.
  - The `MATCH_RUNS` pair is in place for the next full run with prematch.sav (`fixtures.py`, line 23, describes it;
    the author had none). It should be run then, but its result cannot depend on this change.
- **`rules_this_game_run.py`** (919d6124) now reads the part decoded (`save_files`), so the byte of
  `manage_any_team` is checked in the part as the game reads it.

## Checked, and holds

- **No click, no change (code):**
  - `rules_set_game_word` is reached only from `rule_game_answer` (Yes, code `RULE_CODE`, while `this_game_open()`)
    and from the test switch `RECOMP_TEST_RULE_GAME`.
  - The confirm's text blocks are made at the first question (`confirm_ask`).
  - Locked (the browser's default, `this_game_open = 0` under `__EMSCRIPTEN__`), the tab draws as before. Only a
    stderr line ("rules of this game: fixed") is added.
  - `rule_value` keys its cache by the byte (`seen_byte`), so a changed byte gives the new answer at once.
- **Kick:** `confirm_ask` is Kick's code moved as it was: the same blocks, the same seven arguments, `KICK_CODE`.
  `kick_answer` runs first and `rule_game_answer` acts only on `RULE_CODE` (0x7e). `RULE_GAME_ID` 0x7d7b clashes with
  no other id of the box.
- **The save part:**
  - `this_game` in `tests/rules/test_rules.c` covers it: a save with no part is loaded and the rule set; the part is
    written, read back with the byte and with the next game's settings.txt value unchanged; switching off again
    leaves no part; and the other rules of a game stay.
  - All six rows are `off|on` (`rules_list.h:40-47`), so the button's word `!gw` is always valid.
  - The version, the length and the tail after +136 are not touched.
- **The other five rules** read their byte where they act:
  - `rt_no_position_complaints` (regen_rules.py 0x8b20b7);
  - `manager_vacancy_begin` and the job score (a swap undone in the same call);
  - `creativity_marking.c` and `fitness_keepers.c`, where each call reads `rule_on`.

  Switching one of them changes only what is computed from that day, as the research says, except the
  "Unhappy with training" flag left open there.
- **Network games:** `this_game_open` is false when hosting or joined, both at the drawing and at the answer.
- **Early access:** `features.js` has `rules-this-game`. `settings.js` opens it at each `applyLocks`, and an engine
  that restarts starts locked. settings-check shows the row, the badge and the lock for a Club Legend, for a player
  without it, signed out, and open.
- **What can a player no longer see or do?** Nothing is removed:
  - Kick asks and acts as before.
  - The Rules tab keeps the next-game buttons.
  - A locked player sees the old heading.

## Evidence

- `tests/rules/test_rules.c` built with gcc (`rules.c`, `save_part.c`, `options.c`, `posix.c`, as the CMake target
  `rules_test`): "rules: all checks passed".
- `npm test` on 84d7c12f: 715 tests, 709 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `test/settings-check.mjs`: exit 0, with the four "rules of this game" checks ok.
- The original's code: `objdump -d -M intel` of cm0102.exe at 0x69d09b, 0x695f1b, 0x69eb5d and 0x68f940.
- Not run here, for lack of game files (no start.sav or prematch.sav, no Emscripten): the engine build, same-save,
  `--match`, `rules_this_game_run.py`. CI runs Native (ctest without game files, which includes `rules_test`) and
  Web. Runs 49287018953 (Native) and 49286999123 (Web) on 84d7c12f were still in progress when this was written.
  Neither covers same-save.
