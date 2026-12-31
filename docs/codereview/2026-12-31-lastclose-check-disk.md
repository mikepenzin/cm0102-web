# Review: claude/error-reports-sweep @ a79f633c, then c5a880bf

31 December 2026, by the second reviewer. Base: main a0b5d13f. One commit, one file: `web/test/lastclose-check.mjs`. A light review.

**Verdict on both commits, a0b5d13f..c5a880bf: ready to merge. No finding.** The second commit is in the last section.

**Read:** the whole difference, the check around it, `web/lastvisit.js`, and each place of the page that goes over localStorage.

## The two questions asked

**Does any case prove less than before?** No. No expected answer changed, and the page was broken here in two ways, with the check of
main and this one run on each:

| The page broken so that | Failures, main's check | Failures, this check |
| --- | --- | --- |
| the note never says "away" or "closed" | 18 | 18, the same ones |
| a stop on screen is never told | 10 | 10, the same ones |

**Can the extra key `cm0102-check` affect a case?** No. Nothing in the page reads it. One place goes over all keys (web/loader.js:1435,
Replay the start), it picks its own by name, and no case here uses it. Each case has its own browser profile.

## The cause and the cure, seen here

The case with the refused note, its first visit long, three times each: with the fixed 7 seconds it fails 3 of 3 ("nothing" instead of a stop);
with the new wait it passes 3 of 3, in 62 seconds each.

## Small points (no answer needed)

- `onDisk` takes every fault as "not yet". Should a later Chromium keep localStorage elsewhere, 14 cases fail with "the visit did not
  come to the disk", which points at the machine. CI pins the Playwright used here (1.63.0), so this can only come with an update of it.
- The head of the file says "About a minute"; it is about two now.

## What can a player no longer see or do after it?

Nothing: only a check changes.

## Run here

- `lastclose-check.mjs` whole: 67 of 67 ok in 1 min 49 s; with eight busy loops on four cores, 67 of 67 in 2 min 2 s (main's check passed there too,
  so that load does not show the fault).
- The new "not hidden" message, forced by putting the page back in front: it gives both tabs' windows, states and times as meant.
- Not run: CI on this head (none started). Main's job with this check took 9 of its 20 minutes; the new waits can add a few.

## Second commit, c5a880bf: `web/test/onecopy-check.cjs` (31 December 2026)

**Verdict: ready to merge. No finding.** `lastclose-check.mjs` is the same as in the first commit.

**Can `end()` hit a process that is not the check's own?** No. It takes only a process with an argument that is the profile's folder, whole, or
`--user-data-dir=` and that folder, and the folder is in a new random one of this run (`mkdtemp`). Playwright 1.63.0 passes it in just these
two ways: Firefox `-profile <folder>`, Chromium and WebKit `--user-data-dir=<folder>` (read in its code). Tried here: four processes with
nearly the same argument (`…/room2`, `…/room/x`, the folder above, `--note=…/room`) all lived, and the browser of the profile was ended.

**Does any case prove less?** No. No expectation changed, and with the page broken on purpose both versions fail on the same line:

| The page broken so that | main's check | this check |
| --- | --- | --- |
| a download goes into the HTTP cache too | fails: a second copy | the same |
| the HTTP cache is not asked first | fails: the old copy is downloaded again | the same |

**Does it end when the browser stands still?** Yes. Chromium was frozen (SIGSTOP) in the seed visit, the limit set to 15 s for the test: it names the
step ("seed: the list of the cache"), says what was done before, exits with 1 after 1 minute in all, and leaves no process and no disk. In the log of
one hung CI run (52768635058, Firefox) the last line is the plain download at 14:23:55, and the job was stopped at 14:45; every wait after that line
that asks the browser for something has a limit now.

Small point (no answer needed): the waits for the check's own server have no limit yet (`serve()`: the server's "open http" line; `front.close`). A
server that ends at its start would still leave the check waiting in silence until the job's limit (by reading; as before).

Run here: the whole check in Chromium, all ok in 50 s; the two broken pages, each with both versions; the frozen browser. CI on this head: Firefox and
WebKit green (52943770335, their lines read). Not run: Firefox and WebKit here (not installed), the Web workflow on this head. The cause of the hang
is not known, as the author says; this change is there to show it the next time.
