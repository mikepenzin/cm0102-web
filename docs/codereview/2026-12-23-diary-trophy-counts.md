# Review: claude/diary-trophy-counts @ 0fd3e1f5

23 December 2026 (UTC), by the second reviewer. The Career diary: the four most important trophies on top, each once with how often; the trophy's name at a tap on an iPhone.

**Verdict:** ready to merge. No finding in the code. One question for the owner before the merge, if they have not been asked: the strip of places that goes (below).

**Read:** the whole change: `won` in diary.js and diarybook.js, tops.ts, strip.ts, trophies.ts, the order in trophyart.js, tips.ts, the shared picture in diarycard.js, the nine languages, the tests.

**Run:**
- careers-check: all ok; the diary's unit tests 62 pass. CI is green. Merges with main without conflict.
- Six careers of my own, in the list at 320, 360, 390 and 1280 px and one of them opened (English, German, French): one season; three leagues with twelve kinds of trophy; a missing year; no trophies; cups only; 120 seasons that won everything. Nothing is cut off, up to four times ×120 at 320 px. The strip goes only where every season was won and no year is missing.
- A tap on a trophy in the list shows its name and doesn't open the career. With a mouse and with the keyboard: hover, click, Tab, Enter and Escape do what they should, and Escape leaves the window open.
- The pictures' file refused: the strip comes back, no error. The file 4 s late: its place is kept, and nothing moves.
- The shared picture of four of these careers looked at: one season, three leagues, a missing year, 120 seasons. All trophies are on it.

**Not run:** a real iPhone. The author's test plays the click as Safari sends it.

## Small points (no answer needed)

- The shared picture of a career of more than 60 seasons still says "120 seasons, the last 60 shown" when its strip has given way to the large trophies. No season is shown then, and the trophies are those of all 120. `drawCareer` could leave the second half out when `card.large`.

## What can a player no longer see or do after it?

- **The strip of places, for a career that won its league every season:** in the list, in the career and on the shared picture, where the years stood under it. Each season is still under Seasons in the career. The design note says so; whether the owner was asked I can't see from the branch.
- The order changed: a world club title now comes after the league, and the national cup before the UEFA Cup. The design note has it as the owner's wish.
- Nothing else goes.

## The old code beside the new

Nothing new is stored: `won` is worked out from the diary each time. A picture is drawn differently, so sharing it again makes a new link.
