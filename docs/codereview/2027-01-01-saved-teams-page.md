# Review: claude/saved-teams @ 1e3bd7be, the page part

1 January 2027. Against main e7af784d (merged in). The engine part (`src/`, the save part `bosman_teams.dat`, online, the fill of missing players) is code reviewer 4's.

**Verdict: READY, page part. No finding.** Two conditions outside it: the engine part's review, and a green CI run on this head. There is none yet: the last Web run (b7e5b8fb) failed in "every feature released and not, the admin page's days, language", which this head says it cures; here `adminearly-check` and `release-check` pass on it.

**Read:** the whole `web/` diff with the nine tables, README, GLOSSARY, the spec, `squadpresets-check.mjs`; of the engine `squad_presets.c` (boxes, row, clicks) and the `season.c` diff, for what the screens do.

**Run, on builds of this head (JSPI and Asyncify), the real game:**

- `squadpresets-check.mjs`: phone and computer with JSPI, phone with Asyncify: all ok; the phone's pictures looked at.
- npm test with I18N_STRICT=1 (2404 pass, 0 fail), `build-app.mjs --check`, `adminearly-check`, `release-check`, `settings-check`, `i18n-check`, `mainsite-check`, `early-check`: all ok.
- Own cases:
  - Not released on the main site, and released but still waiting for a player without Club Legends: no drop-down, no Save and no Patches row; View, Sort By, Assistant and Filter stand where they stood. The engine is told of the lock and takes "off", though the default is on.
  - Ten presets: the list fits; an eleventh name keeps the box open and says why; a name that exists in other letters' case (`Cup`, `cup`) replaces it.
  - A name of 29 letters is cut at 24; 24 times W is cut in the button with a dot, clear of the arrow, and whole in the list.
  - The name `100%s %n %d b&` shows as typed in the button, the list and the question before Delete.
  - The option off and on again in Settings during a game: the row goes and comes at the next drawing of the screen, and the preset is still there.
- `adminearly-check`'s new expression: the admin page writes days as `Fri, 1 Jan 2027` (`web/admin-early.js:11`), so `from \w{3},? \d` still meets every day and no longer "from a list".

**Not run:** the game's own screens in the other nine languages (`?lang=` changes the page only; the words in `squad_presets.c` were read beside the page's tables and agree); online; an iPhone; a save with presets opened in the live site's engine.

## The live site's present code beside the preview (same accounts and store)

No fault of the branch and nothing to change in it, but the orchestrator should know both for the days on the preview:

- **Add leagues on the live site refuses a save with presets.** Its `leaguessites.js` does not know the part; `teamNumbers` with main's files throws `bosman_teams.dat: a part that the save did not write`, with this branch's files it does not. The new save is not made and the old one stays as it is.
- **A career saved on the live site loses its presets.** Main's `season.c` adds only the parts it knows when the game writes a save. Read, not run. Nothing else of the save depends on them.
- The option's value in the account: main's server keeps a name it does not know (`storedOptions`, `web/cloud.mjs:829`) and main's page leaves it out. No harm.

## Small points (no answer needed)

- In the box for the name, Enter does not save and Escape does not cancel on a computer; the two buttons do. I did not compare it with the original's box for a tactic's name.

## What can a player no longer see or do after it?

Nothing found in the page part. The drop-down and Save stand in the free place between Sort By and Assistant; no row, option or text of the page is removed. What the Assistant's menu and the picker do after the change is in the engine part's review.
