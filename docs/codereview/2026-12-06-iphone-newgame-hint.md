# Review: claude/iphone-newgame-hint (the iPhone line after two new-game sudden stops)

Branch `claude/iphone-newgame-hint` at e36c0281acdb0424caa93ff132213c3ac25a923c (05f57ca and e36c028), diffed against
origin/main. Reviewed 2026-12-06 10:22 UTC at the orchestrator's request. The author is ProbReps, session_011yNyNoHKeHvadXecJtR42L.
The owner has waived early access for this line, so that is not a finding.

Nothing actionable. What I checked:

- **New-game detection (`NEW_GAME_STEP`, loader.js).**
  - The four names are progress texts of the game's creation only: "Player Initialisation" (0x9b6414),
    "Initialising game data" (0x9cc2ac, create_game 0x828110), "Initialising Leagues" (0x9cd244, 0x5cc850) and
    "Creating Shortlists" (0xa825d8, 0x83a1b0 at the end of 0x5cc850). Source:
    docs/research/2026-10-14-game-creation-inventory.md:55-60 and :916.
  - The log lines are display.c:304 ("recomp: progress: %s", after STAGE_TELL_S, 2 s) and display.c:283 ("%s took
    %.1f s", only for a stage of 2 s or more). The regex's `( took [\d.]+ s)?$` fits that format.
  - `newGameDone` needs "Creating Shortlists ... took", so a Shortlists stage under 2 s would never count the game as
    made. The measured stage is 12 s for England 2001/02 on a server (docs/research/2026-10-29-new-game-speed.md:26)
    and longer with more leagues or on a phone, so that cannot happen in practice.
  - The third "Initialising game data", after Shortlists, sets newGame again. `doneAt` stays, so the game still counts
    as made 2 minutes after the Shortlists "took", as the owner settled.
- **iPhone detection.** `appleMobile()` (loader.js:1579-1583) gives 'iPhone' for an iPhone or iPod UA, whatever the
  browser: every iPhone browser carries "iPhone". It gives 'iPad' for an iPad UA or for a Macintosh UA with touch, which
  is iPadOS reporting itself as a Mac. `after` gives the line only for 'iPhone', so an iPad is never told and a Mac
  without touch is not an iPhone.
- **localStorage count (`newGameStops`).**
  - Only a stop marked `newGame` counts. A stop in the background with no cloud save is left out before `after`
    (loader.js: the `away` branch), and any other stop leaves the count as it is.
  - `made()` removes the key once `alive` sees the game alive 2 minutes after its last step.
  - Reads and writes are in try/catch, so a private window counts nothing and shows nothing.
  - The count goes up on every device, but only an iPhone shows the line. That is harmless.
- **The line.** It is escaped (`esc(t(...))`) and put at the top of the start box's list.
  `toGet > 0 || warnings.length || iphoneHint` opens the box for it even when the files are all here. i18n-check
  (I18N_STRICT=1): all ok, with the text in the nine tables.
- **Tests on e36c028:**
  - `npm test`: pass 364, fail 0.
  - `page-check.cjs`: exit 0, with no FAIL. It includes "a second new-game stop on an iPhone: the start box has the
    line, with no early-access badge" and "the same stops on a computer: no line".

## Answers to the orchestrator's points, and two notes (not findings)

- **"page-check still expects no line after a single stop":** it does not test that case. Its new checks seed the
  count at 1, so they test the second stop on an iPhone and the same on a computer. The existing sudden-stop check
  (page-check.cjs:1222-1246) is a computer in a loaded game, not a new game. A single new-game stop giving nothing is
  tested only in the unit test ("one stop gives no hint", lastvisit.test.js). A third `hintFor` case with the count
  key unset and an iPhone UA, expecting `line === 0`, would cover it in the page.
- **Stale references:** two comments still name a features.js key `'iphone-newgame-hint'` that e36c028 left out on
  purpose (lastvisit.js:85, and the test's comment). The code does not read it.
