# claude/outdated-copy-identity @ dd6b032e (C577)

26 December 2026 (UTC). Reviewer 2.

**Verdict: ready**, once CI's workflow Web is green on the head: its run 51933678758 was **cancelled**, not passed, so it has to be started again. No finding.

C577 (from outside, on C570's fix, on main since 157eeea0): `dropOutdated` trusted the later copy's name. Deleted and its name given to another career, the next start deleted the earlier copy, the last one of that game.

Read: the whole diff against main 2ff2b223, and `up`, `down`, `keepBoth`, `overCopy`, `planSync`, `printFile`, `remove` as they are now. Not run: a real browser, a real cloud, the full `npm test` (the author's: 2098 pass).

## The answer holds

- **The copy goes only while the very later version is here:** size, time, and the fingerprint worked out from the file in that moment. Every doubt (no fingerprint, not readable, an old note) keeps it and sends it.
- **The moment between `dropOutdated` and the jobs of the same sync:** the cloud's version of that name must be absent or the same bytes, so no job of that sync puts another one in its place.
- **`beside`:** the same rule in the plan, before the upload and after it; otherwise the server keeps the version that is gone over.

## Runs

- `cloudorder.test.js` and `info.test.js`: 46 of 46.
- **The tests notice the fix going away.** Seven changes back, one at a time: six make 1 to 5 tests fail. The seventh (`overCopy` without `as` before the upload) makes none fail, as the look after the upload catches it too.
- **Random sequences** with the author's script and new seeds, each with a cut sync, deletes and names given to other careers:

| code | sequences | a copy lost |
|---|---|---|
| dd6b032e (seeds from 5000, 5020, 5200) | 70 | 0 |
| dd6b032e, copies not readable at times, a server that often refuses (8000, 8100) | 28 | 0 |
| dd6b032e and main 2ff2b223 taking turns (7000, 7100) | 28 | 0 |
| dd6b032e and the live site's 2ded988b taking turns (6000, 6100) | 50 | 4 versions gone from the cloud, each still on its own device |

## The live site beside it, on the same store

A note of main has the later copy's name alone: the new code keeps the copy and sends it. A note of the new code is no name for main: it keeps the copy too. The live code does not know the note and sends the copy like any save.

The 4 of the last row are the live code's own fault, which main has mended (it goes over another device's version without asking the server to keep it): two of them happen with the live code alone too; a third I followed in the log, where the
live code on the phone does it, and main in place of dd6b032e gives the same. The fourth did not come again when I ran it alone, so I did not follow it to its end.

## Small points (no answer needed)

- The limit of one outdated copy at a time holds only for versions with a fingerprint. For one without (sent long ago), each time the other device plays on during one visit here brings one more copy, which goes up.
- The mark "goes" in Saved games also stays when only the cloud has another career of that name; the next start keeps the copy. As the author says of the same size and time.

## What can a player no longer see or do after it?

Nothing. At times one more copy "(other device)" stays, and takes a place in the cloud, where it went before.
