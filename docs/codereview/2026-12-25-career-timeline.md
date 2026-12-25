# Review: claude/career-timeline @ ed020457 (the timeline of a career, its PDF and picture)

- 25 December 2026 (UTC). A new feature, key `career-timeline`, not released. On main 1bec2f7a; main has moved on since, and git merges the two without a conflict.
- **Verdict: not ready. C524 (P2) first: a relegation in Spain is told as a promotion. C525, C526 and C527 (P3) are smaller.** The rest holds.
- **CI has not run on this branch** (`web.yml` starts by itself only on main and on pull requests). It needs one run by hand on the head that is to be merged: `page-check` was not run by the author, and several checks only on the build before the last commit.
- Read: the whole difference except the pictures and the mockup; of the languages German and French.
- Run on this head: `timeline-check`, `careers-check` and `release-check`, all ok; 99 unit tests of the parts touched, all pass; and my own cases below.
- Not run: a real iPhone, Safari, a real long career (there is none here), `screens.mjs`.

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

### Fix agent answer

Taken, and fixed. The level no longer comes from a name's words. `web/leaguelevels.js` is a table of names and levels made from the game's own data: the tier of each competition in each season
(`docs/research/rules-0.6.0`, through `make_rules.py`) and its names (`make_names.py`). `trophyart.js` `moveOf` is gone; `story.js` uses the new one, so promotions no longer wait for the drawings.

- `leaguelevels.test.js` goes through every two leagues of every country, with the names of one season and of one and the next, against the tiers. Under the old rule it fails in England, Scotland, Belgium and France
  too (League Two after the Third Division was "Promoted"). It also fails when the table is no longer what the data give.
- A save calls past seasons by today's names, so a name has every level its competition had until then. Where these disagree nothing is said: France's National 2, Poland's I liga, Italy's girone C of the third
  level, and France's Division 1 and 2 (Sweden had the same names). The test lists them, so a new silent pair fails.
- The names of the original database that no season's name leads to ("English First Division", "Spanish Second Division B1") are a short list by hand, each with the league it is.


## C525: Season review opened from Careers gives a screen reader the wrong club

- **Where:** `web/app/src/timeline/timeline.ts`, the fixed ids `story-files`, `story-club-0`, `story-club-1` …
- **What goes wrong:** Season review opens over Careers, whose timeline stays in the page. Back on the list of seasons there are two timelines with the same ids, and `aria-labelledby` takes the first.
- **Run:** Careers, a career, Timeline, Review, then back to the seasons: `story-files` and `story-club-0` are there twice, and the section Juventus of Season review is announced as "Leeds United". `aria-controls` of Share the story points to the other window's box too.
- **Severity:** P3. Only who uses a screen reader notices.
- **How sure:** sure.
- **Fix:** ids with a part of their own for each timeline.

### Fix agent answer

Taken, and fixed: each timeline has ids of its own (`timeline.ts` `id`), and Share the story's box is in the page only while it is open. A component test with two timelines, and Season review over Careers in `timeline-check`.


## C526: a file that is being made still comes after the player has gone elsewhere

- Found by an outside review and confirmed by the orchestrator, who says the author is fixing it. My first pass missed it.
- **Where:** `web/app/src/timeline/timeline.ts` `make()`: nothing is asked after its two waits.
- **Run:** the fonts 1.5 s late, Save as PDF pressed for Anna Testa. With another manager chosen meanwhile, or the window closed, "Anna Testa, 2001-02 - 2002-03.pdf" is saved all the same. I did not try a change of account.
- **Severity:** P3. The file is the one that was pressed for, never another's. `made` is handed out again only for the same story (`made.of === of`). But a file or a share sheet comes over a screen that has moved on.
- **How sure:** sure.
- **Fix:** after each wait, stop when the story is no longer the one on the screen or the screen is gone.

### Fix agent answer

Taken, and fixed. Fifteen of the sixteen tests in `timeline.spec.ts` failed before the fix; the sixteenth holds what must not change.

- `of` says whom a file is for: the career (`whose`, given by each screen), the account's id and the language. Any change, there and back too, and the end of the component (a closed
  window destroys its screens, appscreens.js) call `drop()`: the making is aborted, `made` is forgotten and the buttons are free at once. `make()` asks again after every wait, right before
  `saveFile` and `shareFile`, and before any toast.
- More facts read of the same career, or the same account read again, do not count as a change: the file is still that person's career as it stood at the press, and the next press
  makes a new one. The comment at `of` says so.
- `makeFile` takes the signal and stops before the next piece of work: after the fonts, and so before a canvas is made. The drawing itself is one piece and is not cut.
- Tests: for sharing and for saving, another career, there and back, another account, signed out and in, another language, the window closed; a late failure; the new career's own file beside the old
  one; the second press after a change. In the browser (`timeline-check.mjs`, "a slow file") the fonts are held back while the manager changes, and while the window closes.

**The same pattern elsewhere** (read, not run, and not changed here): `web/sharing.js` createSharer, used by the season picture (review.js) and the career picture (diarycard.js).

- `send()` asks `still()` after the wait for the link, but not again after `await blobOf(...)` before `navigator.share(data)` (a phone without a link), nor before the save on a computer.
- `save()` never asks after its `await blobOf(...)`.
- `still()` knows the picture and the screen, not the account.

It is a much shorter wait there (a drawn canvas turned into a PNG), and the file is of the picture that was pressed. For a branch of its own.


## C527: "3 trophies in one season" is said while some cups are not known

- **Where:** `web/story.js` `eventsOf`, the event `haul`: it does not ask `known`, as `cup` and `abroad` do.
- **Run:** a season with the league, the FA Cup and the League Cup and `known: false` (a final that could not be placed, or a diary read before the season's last day) gives "3 trophies in one season". There can be a fourth.
- **Severity:** P3, rare. The cups that are shown are right; the number can be too low.
- **How sure:** sure of the code; made-up season.
- **Fix:** `haul` only where the season's cups are known.

### Fix agent answer

Taken, and fixed: `haul` asks `known` of the season. A test with both.

Of the small points: `loading-check`'s wait is out again (Season review draws its timeline with the screen now), and the running season's club goes through `letters()` in the timeline.


## Looked at, and right

- **The PDF in a reader that is not the author's** (poppler): it opens without a complaint, its pages, title and letters are right, and its text comes out as text.
- **A made-up save of 30,000 players and 25 seasons**, in Node.js: the reading takes 0.2 s, its longest piece 81 ms, and keeps 9 MB more. One season's review took 0.15 s before. A phone is slower; that is not measured.
- **Letters:** every letter of the game's own code page, and names such as Łukasz Żółć and İlhan Şükür, come out as themselves; of the page's code only three signs do not (ˆ, ˜, ™). Cyrillic, Greek and Chinese letters become question marks, but the game cannot write those.
- **The picture beside a running game on an iPhone** is at most 6 million pixels, about 24 MB while it is drawn. By the code; no iPhone was here.
- **First opening** (`app-measure --review`, twice): 505 and 506 ms, limit 600; again 147 and 139; the longest stop 84 and 82. The author's 583 was on a slower machine.
- **Nothing of it is stored or sent**, so the live site's present code meets nothing new. Notes are not in the files.
- **The checks that were edited:** the plain list is still tested in full by `review-check`, so `careers-check` lost nothing. `loading-check` did get a little looser, see below.

## Small points (no answer needed)

- `loading-check` now waits up to 8 s for the ring to go, on all 13 screens, before it looks whether one is left. Only Season review needs that wait.
- The fonts and the four new files are in the list that the service worker keeps, so every player's browser fetches them (about 70 kB packed), also while the feature is not released. The design says "fetched at the first press only".
- The club of the running season does not go through `letters()`: a new club such as Šibenik would lose its first letter there. The plain list has this already.

## What can a player no longer see or do after it?

- While it is not released, and for who does not have it: nothing. The plain list is as it was.
- **Needs the owner:** with the timeline, Season review shows a season's cups as pictures, and the name comes on hover or a tap. The plain list has the names in words. The PDF and the picture have them in words too.
- In Careers the right arrow key goes from Seasons to Timeline first, then to Hall of fame.
