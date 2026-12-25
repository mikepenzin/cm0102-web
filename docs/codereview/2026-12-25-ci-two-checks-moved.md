# Review: claude/preview-next @ 3dfbaef1 (CI: two checks move to shorter jobs)

25 December 2026 (UTC). One light pass: only `.github/workflows/web.yml`.

- **Verdict: no finding in this commit.** Every check of the old lists is in one of the new, each once; only `notkept-check` and `online-check` moved. By the times of run 51839062353 the review job comes to about 14 minutes, careers to about 10, and cloud, draw, online to about 12, of 20.
- The same run had a second red that the time limit does not explain: `i18n-check` in "every feature released and not, …". Its cause is below. It is on main and not from this commit.

## C547: Create club refuses the squad when a nation runs out of names; in the checks 1 time in 46

- Where: `web/clubgen.js:254-261` (`makePlayer`), on main and on this branch. The checks that meet it: those that press "Make the squad" on the sample data (`clubData` in `web/test/ownclub-fake.mjs`), such as `i18n-check.mjs:289`.
- What goes wrong: a made player's name is drawn 200 times from his nation's names. If every pair is used in the squad or belongs to a real person, "No free name for a made player" is thrown and the whole squad is refused. `pickName` takes other nations' names only when a nation has none at all, not when it has too few. The sample data has 3 first names and 3 surnames for Argentina, so a tenth foreigner in the squad has no name. The seed is new at each press.
- Run: `makeSquad` on the sample data with 3000 random seeds, 22 players, style `pro`: 65 refused (2.2%), all with this text, in both data formats. In run 51839062353 `i18n-check` waited 30 s for `.oc-squad-row` after the press and timed out. The log does not show the refusal line itself. Eight runs of the check here all passed, which fits 1 in 46.
- For a player: the refusal is shown, nothing is written, and the next press draws again. A foreign nation with one or two names whose only pairs are real people would refuse every squad that draws it. Whether the game's own data has such a nation next to a league is **not shown**: this machine has no real data. To know, run `makeSquad` for every club with a few seeds under `CM_GAME_DIR`.
- Severity: P3. CI goes red by chance, and it costs a run each time.
- How sure: certain for the sample data and the rate; very likely as the cause of the red run; open for a player's own data.
- Fix: when a nation's names run out, take the club's nation, then any nation, before refusing. A test with many seeds on the sample data fails today. Giving the sample data more Argentine names would only hide it.
