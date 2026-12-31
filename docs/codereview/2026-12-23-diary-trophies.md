# Review: claude/diary-trophies @ 2509946b

23 December 2026 (UTC), by the second reviewer. The Career diary's trophies as pictures: in the seasons, in the strip instead of the gold "1", and in a trophy cabinet behind the totals.

**Verdict:** ready to merge. No finding.

**Read:** the change in web/app/src/careers (trophyart.js, trophies.ts, tips.ts, the strip, the career, the words), diary.js, the checks. The branch merges with main 7524670b without a conflict.

**Run:**
- Which picture for which competition: every number of the game's competitions under every name it bears in the later seasons. No number changes its country or its kind with the name, as a league or as a cup. The list of all of them read through: no wrong country, no lower league with a first division's shield.
- 800,000 invented names (words of the real ones mixed, foreign letters, no number, numbers out of range): each gives a whole drawing, none throws. A player's own database can't break the screen.
- 15 careers at 390x664 and 320x568 upright and 750x340 sideways by touch, and 1280x800 with the mouse, in English and German: each box, each trophy and each place of the cabinet shows exactly one bubble with a name, whole inside the window. The cabinet's counts, the totals and the pictures in the seasons agree. Nothing scrolls sideways.
- careers-check: 127 ok twice; one run before had one failure (below). app-size: all within the limits. Every job is green on GitHub for this head.

**Not run:** a real iPhone, Safari, a screen reader, and the author's times again.

## Small points (no answer needed)

- careers-check failed once here at "removing asks first" while the machine was busy. The check reads the question at once instead of waiting for its text. The line is older than this branch, but it can turn CI red one day: `until` would mend it.
- The first opening with 41 careers and a slowed processor takes 656 ms by the author's measure, against 617 on main; the design's limit is 600. The limit was passed before this branch. It is worth a word from whoever keeps that limit.
- On a phone held sideways the cabinet opens below the edge, and only its upper line shows that it came.
- A mouse click on a trophy closes its bubble in browsers whose click doesn't say that it came from a mouse (older Safari and Firefox). Moving the mouse away and back shows it again.

## What can a player no longer see or do after it?

The trophies' names in words and the "1" of a season won are now behind the mouse, a tap or the keyboard; the author says that this is the owner's wish. A screen reader still has every name. Where the pictures can't be fetched, the words are there as before.

## The old code beside the new

The record of a career is unchanged: only the view made from it has more (diary.js, the strip's competition). The live site's present code reads and writes the same.

## Later heads

- **a4214dd2: ready, no finding.** Read against 2509946b, run inside 83a515e8: the bubble under the picture at 390x664, 320x568, 750x340 (touch) and 1280x800 (mouse), 70 of the 123 strip boxes and every trophy of the cabinet and the seasons: one bubble each, whole inside the panel and the window. The league stands first in a season's row; the cabinet keeps its own order. The race of "removing asks first" named above is mended.
- **83a515e8, careers-check.mjs: fine.** The question is awaited by its role and exact name, which asks more than before (a screen reader's name for it). careers-check 129 ok twice here; CI green. One comment ("The text at a place once it says what is expected") now stands above `asked` instead of `says`: no answer needed.
