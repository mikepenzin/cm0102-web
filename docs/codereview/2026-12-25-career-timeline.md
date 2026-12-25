# Review: claude/career-timeline @ ed020457 (the timeline of a career, its PDF and picture)

- 25 December 2026 (UTC). A new feature, key `career-timeline`, not released. On main 1bec2f7a; main has moved on since, and git merges the two without a conflict.
- **Verdict: not ready. C524 (P2) first: a relegation in Spain is told as a promotion. C525 (P3) is small.** The rest holds.
- **CI has not run on this branch** (`web.yml` starts by itself only on main and on pull requests). It needs one run by hand on the head that is to be merged: `page-check` was not run by the author, and several checks only on the build before the last commit.
- Read: the whole difference except the pictures and the mockup; of the languages German and French.
- Run on this head: `timeline-check`, `careers-check` and `release-check`, all ok; 99 unit tests of the parts touched, all pass; and my own cases below.
- Not run: a real iPhone, Safari, a real long career (there is none here), the speed measurement, `screens.mjs`.

## C524: relegated from the Segunda División, the timeline says "Promoted to the Primera Federación"

- **Where:** `web/trophyart.js` `moveOf`, used by `web/story.js` `eventsOf` (`up`, `down`).
- **What goes wrong:** the level comes from a number in the league's name. "Primera Federación" and "Primera División RFEF" count as 1, "Segunda División" as 2. But the first two are Spain's **third** level, from 2021/22 on (`build/seasons/rules.tsv`, `spa_second_b`, level 3). So a relegation is told as a promotion and a promotion as a relegation, on the page, in the PDF and in the picture. France has the same from 2027 on: "National 1" is the fourth level there (`fra_cfa`) and counts as above "Ligue 3" and "Ligue 2".
- **Run:** the branch's own code with the names of `build/seasons/names.tsv`:

  | From | To | It says | True |
  |---|---|---|---|
  | Segunda División | Primera Federación | up | down |
  | Primera Federación | Segunda División | down | up |
  | Segunda División | Primera División RFEF | up | down |
  | Ligue 3 | National 1 | up | down |
  | National 1 | Ligue 3 | down | up |

  A career at one club, 2023/24 in the Segunda, 2024/25 in the Primera Federación, 2025/26 in the Segunda: "Promoted to the Primera Federación", then "Relegated to the Segunda División".
- **Severity:** P2. It is wrong about the main event of a season, in a file made to be shared, where the design says "nothing is guessed". A player needs a career in Spain from 2021/22 on with the third level in play.
- **How sure:** sure of the rule and of the names. I had no save of such a career to open.
- **Fix:** take the level from the competition's number where it is known (53 is the second level, 103 the third; 12, 13 and 14 in France), or give nothing for these names. A test over every pair of a country's names of one season, against the levels in `rules.tsv`, would find the next one. I went through the other countries' names in `trophies-names.mjs` by eye and saw no other wrong direction, only moves that are left out.

## C525: Season review opened from Careers gives a screen reader the wrong club

- **Where:** `web/app/src/timeline/timeline.ts`, the fixed ids `story-files`, `story-club-0`, `story-club-1` …
- **What goes wrong:** Season review opens over Careers, whose timeline stays in the page. Back on the list of seasons there are two timelines with the same ids, and `aria-labelledby` takes the first.
- **Run:** Careers, a career, Timeline, Review, then back to the seasons: `story-files` and `story-club-0` are there twice, and the section Juventus of Season review is announced as "Leeds United". `aria-controls` of Share the story points to the other window's box too.
- **Severity:** P3. Only who uses a screen reader notices.
- **How sure:** sure.
- **Fix:** ids with a part of their own for each timeline.

## Looked at, and right

- **The PDF in a reader that is not the author's** (poppler): it opens without a complaint, its pages, title and letters are right, and its text comes out as text.
- **A made-up save of 30,000 players and 25 seasons**, in Node.js: the reading takes 0.2 s, its longest piece 81 ms, and keeps 9 MB more. One season's review took 0.15 s before. A phone is slower; that is not measured.
- **Nothing of it is stored or sent**, so the live site's present code meets nothing new. Notes are not in the files.
- **The checks that were edited:** the plain list is still tested in full by `review-check`, so `careers-check` lost nothing. `loading-check` did get a little looser, see below.

## Small points (no answer needed)

- `loading-check` now waits up to 8 s for the ring to go, on all 13 screens, before it looks whether one is left. Only Season review needs that wait.
- The fonts and the four new files are in the list that the service worker keeps, so every player's browser fetches them (about 70 kB packed), also while the feature is not released. The design says "fetched at the first press only".
- The club of the running season does not go through `letters()`: a new club such as Šibenik would lose its first letter there. The plain list has this already.
- The speed is 583 ms of 600 by the author's own measurement, on a slow machine. Worth measuring again after the fixes.

## What can a player no longer see or do after it?

- While it is not released, and for who does not have it: nothing. The plain list is as it was.
- **Needs the owner:** with the timeline, Season review shows a season's cups as pictures, and the name comes on hover or a tap. The plain list has the names in words. The PDF and the picture have them in words too.
- In Careers the right arrow key goes from Seasons to Timeline first, then to Hall of fame.
