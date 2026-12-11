# Review: claude/year-story-invite @ 18c16ed0 (the invite before the game)

Reviewed: 2026-12-11 10:29 UTC. Commits 69cace2 (the mockups), 3ccded6 and 484ff18 (the invite), 18c16ed (the 1.5 s saves lookup).
This is the full code review, because the branch changes startup (loader.js start()).

## Checks run (on 18c16ed0)

- `npm test`: 633 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- `christmas-check.mjs`: 240 ok, all ok.
- **Fail-first of the lookup timeout:** in loader.js yearInvite, the `Promise.race` was replaced by a plain
  `await savesInStorage()`. The check "a lookup of the saves that never answers" then FAILs: the player never reaches the
  game (`{"reached":false,...}`). With the race back, it passes.
- **Read-only probe (Chromium, page origin, no databases):** `savesInStorage` was given an IndexedDB without
  `databases()` (an older browser), so each open has to go through `onupgradeneeded` and abort it.
  - Databases before: `[]`. Databases after: `[]`. Saves returned: 0.
  - The vault's own later open at version 2 still upgrades and works normally.
  - So no database is made, and nothing is left behind that would get in the vault's or IDBFS's way.

## The points asked about

- **Startup can never be blocked:**
  - The lookup is raced against YEAR_SAVES_MS. A rejection counts as 0. A timeout gives no invite and no chip, sets no
    seen flag, and the late answer is dropped. That holds at loader.js yearInvite, and the fail-first above confirms it.
  - The overlay waits only for its two buttons. "Watch your year" opens the story over the invite, and closing the
    story returns to the invite (checked).
  - Account (sign in) opens over the invite and closes back to it (checked).
  - The invite comes after the requirements check (`blocked()` returns earlier), so a browser that can't run the game
    is never shown it.
- **savesInStorage is read only:**
  - Every transaction is `readonly`.
  - A database that doesn't exist is skipped when `databases()` is there; otherwise its creation is aborted (probe above).
  - Connections are closed in `finally`, and `blob()` opens a fresh connection each time and closes it.
  - The vault opens at a fixed version (vault.js:158) and IDBFS at 21, so a connection of ours that is still open can't
    hold up an upgrade of an existing database.
  - The parts read matches vault.js:197.
- **The story mounted at load:**
  - `yearSaves` reads storage until `gameFS` is set in runEngine, then reads the game's user folder.
  - `reading` is reset in `finally` (yearcard.js:539), so a story opened after the game starts reads the folder again.
    It doesn't keep the summary it read from storage.
- **The stand-in site's `yearInvite: false`:**
  - Only demo-site.mjs defaults it off. createApp defaults it on, so the real sites get the invite.
  - files.json says `yearInvite: false` only when it is off.
  - christmas-check opts in. The other checks never see the invite.
- **What can a player no longer see or do?** Nothing is removed. Two things change, both additive:
  - Help's "Your 2026 in CM" line now shows before the game too. `yearCard` is set at load, so `yearCardRow` on
    `account.ready` unhides it. Opened from Help before the game, the story reads storage.
  - A returning player whose game used to start without a start box now clicks once, a single time, in the window.
    That is the owner-approved design: "the game only after the choice".

## C102: the merge with main conflicts; one obvious way of resolving it stops the game from starting

- **Commit:** 18c16ed0 against origin/main 5d00e7c8 (the year-ledger merge). The merge-base is 71439e39.
- **Where:** web/loader.js conflicts in 3 hunks:
  - the yearcard.js and yearbook.js imports;
  - the year-story mount at about line 980, where main has `let yearCard = null` and `openYearCard`;
  - runEngine at about line 1896, where main has `yearCard = mountYearCard({..., onCareers})` and
    `yearLedger = createYearLedger(...)`.

  web/yearcard.js conflicts in 1 hunk: the `mountYearCard` signature, where the branch has `saves` and main has
  `onCareers`.
- **What goes wrong:** the branch makes `yearCard` a `const` that is mounted at load. Main assigns `yearCard` in runEngine.
  - If the runEngine hunk is resolved by taking main's side, `yearCard = mountYearCard(...)` assigns to a const. That
    throws a TypeError ("Assignment to constant variable") inside runEngine at every game start, so the game never runs.
  - If both sides are kept without adapting them, two more things go wrong:
    - The load-time mount loses `onCareers`, so the year ledger is no longer filled from the story's read.
    - The invite's "Watch your year" and the chip call `yearCard.open` directly instead of main's `openYearCard`, so
      opening the story from there is no longer a look of the year ledger (yearbook.js refresh).
- **Failure scenario:** the author merges origin/main before the final merge (the CLAUDE.md flow), takes "theirs" in
  runEngine, and runs `npm test`. It passes, because the unit tests don't run runEngine. The game then fails to start in
  the browser. christmas-check would catch the TypeError, but only if it is rerun after the merge.
- **Severity:** P2. Nothing is wrong at the head itself, but the merge is required before main.
- **Suggested resolution:** this one was tried in a scratch worktree, and it passes everything below.
  - Keep the branch's imports and add main's `import { accountGate, createYearLedger } from './yearbook.js'`.
  - Keep the branch's load-time `const yearCard = mountYearCard({ saves: yearSaves, log, toast, onCareers: (careers) =>
    yearLedger?.fill(careers) })`, followed by main's `openYearCard`.
  - In runEngine, keep `gameFS = FS;` and add main's `yearLedger = createYearLedger(...)` and its `setTimeout`, but drop
    main's `yearCard = mountYearCard(...)`.
  - yearcard.js: `mountYearCard({ FS, readBlob, dir, saves = null, log, toast, onCareers = () => {} })`.
  - `'yi-watch'` and `'yi-chip'` call `openYearCard(...)`. Help's handler and What's new already use it after the merge.

  Checks on that merge:
  - `npm test`: 656 pass, 0 fail;
  - yearledger.test.js: 20 pass;
  - `I18N_STRICT=1` i18n: ok;
  - `christmas-check.mjs`: 240 ok, all ok.

  Before the merge to main, rerun christmas-check on the merged head, since it is the check that runs runEngine.

### Fix agent answer

Fixed: origin/main (5d00e7c8) is merged into claude/year-story-invite as your resolution says (862ff41b).

- **loader.js:**
  - The imports are the branch's yearcard.js line plus main's `import { accountGate, createYearLedger } from './yearbook.js'`.
  - At load: `const yearCard = mountYearCard({ saves: yearSaves, log, toast, onCareers: (careers) => yearLedger?.fill(careers) })`, then main's `openYearCard`.
  - runEngine keeps `gameFS = FS;` and main's `yearLedger = createYearLedger(...)` with its `setTimeout`. Main's
    `yearCard = mountYearCard(...)` is dropped: there is no assignment to the const, and no second mount.
  - `'yi-watch'` and `'yi-chip'` call `openYearCard(...)`. No `yearCard.open(` call is left; Help and What's new use
    `openYearCard` too.
- **yearcard.js:** `mountYearCard({ FS, readBlob, dir, saves = null, log, toast, onCareers = () => {} })`. `onCareers`
  is called in `readYear` after the read, as main's code does.
- **Checks on 862ff41b:**
  - `npm test`: 656 pass, 0 fail;
  - yearledger.test.js: 20 pass;
  - `I18N_STRICT=1` i18n.test: 0 fail, and i18n-delta: 0 missing, 0 stale;
  - christmas-check, which runs runEngine, ran after the merge: 240 ok, 0 FAIL;
  - i18n-check: all ok.


### Reviewer verdict (2026-12-11 10:46 UTC): Fixed

Checked claude/year-story-invite at 862ff41b. origin/main 5d00e7c8 is its ancestor.

The merge matches the resolution:
- **loader.js:**
  - the yearbook.js import is added;
  - the load-time `const yearCard = mountYearCard({ saves: yearSaves, ..., onCareers })` is at line 1000, followed by `openYearCard`;
  - runEngine has `gameFS = FS` (1912) and `yearLedger = createYearLedger(...)` (1915), with no `yearCard = mountYearCard(...)`;
  - `yi-watch` (2200), `yi-chip` (2549), Help (1009) and What's new (990) all call `openYearCard`;
  - no `yearCard.open(` and no assignment to the const are left.
- **yearcard.js:**
  - the signature has both `saves` and `onCareers` (251);
  - `onCareers(careers)` is called in readYear (523).
- No conflict markers anywhere in web/.

Checks run here on 862ff41b:
- `npm test`: 656 pass, 0 fail;
- yearledger.test.js: 20 pass;
- `I18N_STRICT=1` i18n-check: all ok.

I did not rerun christmas-check here (a light look, as asked). The author ran it after the merge (240 ok), and I ran it on the same resolution earlier: 240 ok against main, and 244 ok with claude/year-story-desktop on top.
