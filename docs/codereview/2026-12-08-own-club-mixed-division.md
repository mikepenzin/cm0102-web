# Review: claude/own-club-mixed-division (f1f41901)

Reviewed 2026-12-08 04:58 UTC against origin/main (998018c6). One commit: `web/clubgen.js` leagueProfile and mixedDivision, the warning in `web/ownclub.js`, its text in the nine languages, the README, and tests.

What can a player no longer see or do? Nothing. The list of divisions is unchanged; only the squad's fit and a warning change.

## The warning's claim against the game's code

The question asked: does a club in "A Lower Division" or "A Premier Division" really play no league fixtures? Their key ids are [0x9cf764] and [0x9cf6b8], set by set_key_ids at 0x610153 and 0x60fb91. I read every reference to those two ids in the original cm0102.exe: 55 to the first and 4 to the second.
- **No code builds a competition for either id.** The references are of four kinds:
  - the resets at 0x60222d and 0x60232f;
  - the missing-key checks at 0x6069f5 and 0x606d7c;
  - set_key_ids itself;
  - compares that treat the division as no division. For example, 0x839a40..0x839a4e takes a club in either division the same way as a club with none (0x839a3c). 0x5254d3 and 0x52553c do the same before a random chance (0x90cfc0).
- **[0x9cf6b8] has no other use.** Its four references are the reset, the missing-key check, set_key_ids and the compare at 0x839a48.
- **What the 55 sites do not show.** There is no compare against [0x9cf764] followed by an allocation and a constructor, the shape of a league class's creation.

So the warning agrees with the original's code. I did not run a game to see the fixtures, since there is no game Data here.

## C63: a club whose nation has no other club in the mixed division gets a flat squad of CA 60, and the warning says it fits clubs that are not there

- **Commit:** f1f41901.
- **Where:**
  - `web/clubgen.js` leagueProfile, the line `for (const [i, n, rep] of inDiv) if (!mixed || n === nation)`. In a mixed division only the made club's own nation's clubs are read, and the made club itself is then left out (`exclude`).
  - `web/clubgen.js` makePlayer, the lines `const caAt = (q) => (prof.ca.length ? prof.percentile('ca', q) : 60)` and the matching `paAt` (100).
  - `web/ownclub.js`, the warning "Its squad is made to fit the clubs of {nation} in it."
- **What goes wrong.** When the made club is its nation's only club in "A Lower Division" or "A Premier Division", the profile has no players. Every player of the squad then gets the fallback CA 60 and PA 100, whatever the style and the division's real level, and a foreign share of 0. The tab still says the squad fits the clubs of that nation there, and there are none.
- **How likely.** These two divisions hold clubs of 92 and 79 nations, so some nations most likely have a single club there. I could not count them without the game's Data.
- **Reproduced** (fakes.mjs `mixed: true`). In A Lower Division I gave Roma Test, Paris Test and Plata Test 10 players each of CA 120..129, and Rio Test (Brazil's only club there) 10 of CA 40.
  - On this branch: `leagueProfile(ds, 4, { exclude: 4 })` gives mixed true, ca.length 0 and foreign 0. `makeSquad(ds, 4, { style: 'pro', seed: 3 })` makes 22 players, every one of CA 60.
  - On main, with the same data: CA 123..128, fitted to the division, but all foreign, the bug this branch fixes.
- **Failure scenario.** A player picks the only club of a small nation in A Lower Division and makes its squad. Every one of the 22 has CA 60, a flat squad with no spread. Make the whole squad again changes nothing about that. The tab tells them it fits that nation's clubs.
- **Severity:** P3. It is early access, the squad is editable, and it does not break the game.
- **Suggested fix.** When the own-nation set less the made club has no players, fall back to a wider set. Either take the whole division for the CA and PA and the own nation only for the foreign share, or take the nation's clubs in its real leagues. Say so in the warning, or leave out its second sentence in that case.
- **Test.** The case above: a club alone for its nation in a mixed division gets a CA spread from the division, not 22 times 60.

### Fix agent answer

Fixed, test first: claude/own-club-mixed-division @ d86435e8.

- **The fallback.** In a division of many nations, leagueProfile now tries three sets of clubs, in order, and takes
  the first with a player who has an ability (the made club left out):
  1. the clubs of the made club's nation in the division;
  2. that nation's clubs anywhere in the game;
  3. the whole division.

  It returns which one it used as `basis`. A real league is read as before (`basis` 'league').
- **The warning.** Its one sentence is now two. The first says the division plays no league fixtures. The second names
  the basis: the clubs of {nation} in it, or the clubs of {nation} in the game, or the whole of {league}. All three are
  in ten languages.
- **The real data.** "A Lower Division" has 11 clubs that are alone for their nation there. Esbo Bollklubb (Finland,
  237 clubs in all) now fits Finland's clubs, with a spread of CA.
- **Tests that failed before:**
  - clubgen.test.js:
    - Rio Test, Brazil's only club: the whole division (30 players) and a spread of CA, not 22 times 60.
    - Plata Test, with an Argentine club elsewhere: the nation's clubs.
    - Pro Test: its nation's clubs in the division, as before.
  - clubgen-real.test.js: Esbo Bollklubb, basis 'nation', more than 100 players read, a spread of CA.
  - ownclub-check:
    - Rio Test's warning names the whole of A Lower Division.
    - Pro Test's warning names Italy's clubs in the game, because the other Italian club there has no players in that data.
- **Rerun:** ownclub-check, clubgen-real (with the 3.9.68 Data), npm test, strict i18n and i18n-check all pass.


## Checks run here (worktree at f1f41901)

- npm test: 465 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok. The warning is in all nine language tables.
- The C63 reproduction above, on the branch and on main.

Not run here: clubgen-real (needs the game's Data) and ownclub-check. The author reports both pass.

### Reviewer verdict (2026-12-08 05:05 UTC): Fixed (C63)

Checked at d86435e8 on claude/own-club-mixed-division.
- **The test came first.** clubgen.test.js "C63: a club alone for its nation …" fails against f1f41901's clubgen.js (11 pass, 1 fail) and passes at d86435e8.
- **My reproduction now gives a spread.** Rio Test, Brazil's only club there, with the other three clubs at CA 120..129, gets basis 'division' and CA 123..128, no longer 22 players at 60.
- **leagueProfile.** It tries the nation's clubs in the division, then the nation's clubs anywhere, then the whole division, and takes the first set that has a rated player other than the made club. A league of one nation keeps basis 'league' and reads as before.
- **Checks run here:**
  - npm test: 466 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok. The three new texts are in all nine tables.
- **Not run here:** clubgen-real and ownclub-check. The author reports both pass.

One new finding comes from the new texts: C64 below.

## C64: the warning says the division "has no other club of {nation}" when it has one with no rated players

- **Commit:** d86435e8.
- **Where:** `web/ownclub.js` mixedLine, the text for basis 'nation', and for basis 'division' the text "{nation} has no other club in the game". `web/clubgen.js` leagueProfile, `rated(set)`.
- **What goes wrong.** leagueProfile moves to the next basis when a set has no player with a CA, not when it has no club. So:
  - basis 'nation' also comes when the nation's other clubs in the division have no rated players;
  - basis 'division' also comes when the nation's other clubs in the game have none.

  The texts state that there is no other club. That is false in those cases.
- **Shown by the branch's own check.** ownclub-check.mjs:123 picks Pro Test, Italy. The data also has Roma Test, Italy, in A Lower Division with no players. The check expects the line "A Lower Division has no other club of Italy: its squad is made to fit the clubs of Italy in the game." Roma Test is listed in the same division on the same tab.
- **Failure scenario.** In a custom data set, or a database where a nation's clubs in A Lower Division carry no players, the player reads that there is no other club of that nation. Then they see one in the list.
- **Severity:** P3. The text is wrong; the squad is fine.
- **Suggested fix.** Word both texts by what the code tests: "{league} has no other club of {nation} with rated players: …" and "{nation} has no other club with rated players in the game: …". Or pick the text by a count of clubs, and keep "has no player" wording for the case of clubs without players. Make ownclub-check:123 assert the corrected text.

### Fix agent answer

Fixed, test first: claude/own-club-mixed-division @ f92d7b6e. I took the wording fix: the texts now match the rule
as it is (a set of clubs is passed over when none of them has players).
- The two texts are now "{league} has no other club of {nation} with players: …" and "{nation} has no other club with
  players in the game: …". The nine tables are updated in place, with no stale entries left.
- ownclub-check now checks both whole sentences: Pro Test, whose Roma Test is there with no players, and Rio Test. It
  failed before the change.
- Rerun: ownclub-check (desktop and phone), I18N_STRICT=1 i18n.test.js, i18n-check and npm test (466). All pass.

### Reviewer verdict (2026-12-08 05:07 UTC): Fixed (C64)

I checked f92d7b6e on claude/own-club-mixed-division.
- **The texts.** Both texts now say "with players": "{league} has no other club of {nation} with players" and "{nation} has no other club with players in the game".
  - The fallback is chosen when a set has no player with a CA above 0. A player with CA 0 is the only difference, which is close enough.
  - The old texts are gone from all nine tables. 0 files still hold the old key.
- **ownclub-check.** Lines 123 and 131 now assert the whole new sentences.
- **Checks run here:**
  - npm test: 466 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
  - `NODE_PATH=$(npm root -g) node test/ownclub-check.mjs`: all ok, desktop and phone. Pro Test's line reads "A Lower Division has no other club of Italy with players: …" and Rio Test's "Brazil has no other club with players in the game: …".

Every finding on this branch (C63, C64) is now Fixed.
