# Review: claude/video-words @ c5a11e87

23 December 2026 (UTC), by the second reviewer. A light review: words in Help and in Open games, and the text of a video.

**Verdict:** ready to merge once its CI is green. No finding.

**Read:** the whole change, all ten languages; the code behind each claim:
- "A career with other human managers is listed only when you tick it": onlineui.js:317 lists by default only a career with one human manager at most. A tick lasts until that game closes (online.js:873 and 903), so one from an earlier game doesn't list such a career.
- The video's text, a new code for a career that was listed and is now hosted unlisted: online.js:876.

**Run:** settings-check all ok, with the new line about the link in Help; the unit tests of the languages and of online play, 117 pass (I18N_STRICT). It merges with main and with claude/diary-small-points without conflict.

**Not run:** Open games on the screen; the author read it in ten languages at an iPhone's size.

## Small points (no answer needed)

- No check looks for the new sentence in Open games on the screen, as the author says.

## What can a player no longer see or do after it?

Help no longer says what the videos show ("how to play here and how to edit a saved game"). The link to them stays, at the same place. For the orchestrator: whether the owner knows of it.

## The old code beside the new

Only words; nothing is stored.
