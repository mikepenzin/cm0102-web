# Review: claude/diary-trophies-picture @ 63adaa65

23 December 2026 (UTC), by the second reviewer. The trophies in the Career diary's shared picture. Reviewed against claude/diary-trophies a4214dd2, on which it is built.

**Verdict:** ready to merge after claude/diary-trophies. No finding.

**Read:** the whole difference: diarycard.js, sharing.js, review.js, picture.ts, trophies.ts, trophyart.js, the tests; and how sharing.js uses the key.

**Run:**
- The real drawing in the browser with made-up careers of 1, 1, 11, 12, 30, 60 and 75 seasons, up to 14 different cups won up to 125 times each, a long name, in English, German and French. Nothing goes past the right margin (1,140 of 1,200), the counts and the "+n" add up to the words beside them, and the places in the strip keep their row. Six of the pictures looked at.
- The link's key: the same career gives the same key; another league's name with the same totals, or the picture without trophies, gives another. All that is drawn comes from `pictureOf`, which is also the key, so an old link can't go with a new picture.
- careers-check 128 ok, review-check 80 ok (the season review's picture uses the changed helper). Every job is green on GitHub for this head.

**Not run:** a phone's own share sheet, a real iPhone.

## Small points (no answer needed)

- If the trophies' file arrives between the press of Share and its link, the picture has changed and the link is not used: nothing is shared, and the player presses again. The file is asked for while the list is open, so this is a matter of a slow connection and a quick hand.

## What can a player no longer see or do after it?

In the shared picture's strip a season won has the league's trophy instead of the gold "1", as on the screen; the author says that this is the owner's wish. Nothing else.

## The old code beside the new

Nothing is stored differently. A shared link keeps the picture it was made with.
