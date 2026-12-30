# Review: claude/phone-hub-titles @ 81fda2af

23 December 2026 (UTC), by the second reviewer. Squad Hub's head on an upright phone (up to 560 pixels): Save and Close on the first line, under them the file's name, whole, with Season review or Back to the game.

**Verdict:** ready to merge. No finding.

**Read:** the diff (index.html, test/screens.mjs) and the head's other rules.

**Run** (Chromium, the stand-in site, main's styles beside the branch's): a save with a name of 69 letters, a changed player, with and without Back to the game, in English, German, French and Portuguese, at 320, 360, 390, 430, 560 and 561 pixels and sideways.
- Main: the name is cut at every upright width, and Close, often Save too, goes over the window's edge (German, French and Portuguese at 390 without Back to the game; with it in all four).
- The branch: up to 560 pixels everything is inside, nothing is cut and nothing lies over anything else. From 561 on and sideways it is as on main.
- screens.mjs: everything fits, everything aligned, no page errors. Its new question, a button of the head over the window's edge, is a good one.

**Not run:** a real iPhone or Safari. No CI has run on this head.

## The Tab order

The order in the page stays: the way back, Back to the game, Season review, Save, Close. The eye finds Save and Close first, so with a keyboard the focus goes to the second line and then up to the first. I don't make it a finding: it is one jump between five buttons that each say what they do, nothing is out of reach, and it takes a
keyboard on an upright phone, or a page enlarged two and a half times on a laptop. If the head is ever touched again, Save and Close before Season review in the page would end it.

## Small points (no answer needed)

- The head is higher: 137 pixels instead of 36 with this long name at 390, 177 with Back to the game. A name of 200 letters would take about a third of the window; three or four lines at most, then "…", would bound it.
- At 561 pixels in German with Back to the game Close still goes over the edge, as on main. Hardly any phone or window is that wide.

## What can a player no longer see or do after it?

Nothing. A row or two fewer of the players' list shows at once on an upright phone; the file's name and Close are there in exchange.
