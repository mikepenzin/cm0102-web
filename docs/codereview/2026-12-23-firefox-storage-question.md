# Review: claude/firefox-storage-question @ 4dcbcbed

23 December 2026 (UTC), by the second reviewer. One commit on main 5159e72b, for the main site.

**Verdict:** no finding. Ready to merge once CI is green on it.

**Read:** the whole difference, isFirefox, the keeper's onSaved, storageWarning and every other use of the browser's promise.

**Run here:** notkept-check: all ok (39). Unit tests of notkept.js: 13 pass. And my own run in the real Firefox 115, with its own question, which nobody answers:

- **main:** the page stands at "Checking the files…", still after 15 s. The fault is as the author says.
- **The branch:** the start box after 0.2 s, nothing asked at the start. The first save asks once, a second save does not.
- **In full screen:** nothing is asked while it lasts; the question comes when the player leaves it.
- No error on the page.

**Not run:** page-check (CI has it), a Firefox of today, Firefox on Android.

## Small points (no answer needed)

- Who plays a whole visit in full screen and closes the tab from there is never asked in that visit. Until they are, the saves are as safe as those of anyone who says no, and the texts say so.
- In Firefox the game files are fetched before the question now. When the disk is nearly full the browser may delete them, and the saves with them, until the player has agreed. Before, it was the same for everyone who did not answer.

## What can a player no longer see or do after it?

Nothing. In Firefox the question comes with the first save and not at the start.

## The old code beside the new

It writes nothing new. The agreement is the browser's own, for the whole site: old and new read the same one.
