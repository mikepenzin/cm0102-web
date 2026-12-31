# Review: claude/angular-create @ 31753921

24 December 2026 (UTC), by the second reviewer. Step 9 of the Angular screens: Squad Hub's home, Create club and Create player. Read as the
diff against claude/angular-player-form (ad890a7a).

**Verdict:** ready to merge at c2afd428: C354 and C355 are Fixed, CI is green in every group, no conflict with main fb98d46b. Nothing found for a player.

**Read:** `hub-home.ts`, `hub-ownclub.ts`, `own-*.ts`, `hub-ownplayer.ts`, `beside.ts`, `place.ts`; the diffs of `hub.js`, `editor.js`, `loader.js`, `index.html`; the old and the new `ownclub.js`
beside each other. (31753921 had one conflict with main, in `.github/workflows/web.yml`; main is merged in since 295fea46.)

**Run here,** old (ad890a7a) beside new, on the same stand-in game data, on a computer and a phone, with the same random numbers while a squad is made:
- A club made and changed in 60 steps: a style, the squad's size, 25 values of the details (a cash of "abc", empty and -5; a capacity of 0, 999,999 and 1,234.6; a reputation of 0 and 20,000;
  names that are empty, have a letter the game lacks, or are a key club's), kits, the whole squad again, one player again from the list and from his form, a player changed, another style afterwards,
  other tabs and back, a player of one's own in the new club, Save. Every line, value and message is the same but for the squad's size (3 shows as 16, as the author says), and **every file saved is the same, byte for byte**.
- The same with the processor slowed six times and no waits: the same files again.
- The home: seven names, refused and good; a name half typed through a change of language; Edit pressed twice at once; Escape and open anew. The same texts, and the keys now stay with the window (before, nowhere).
- ownclub-check 161 ok, focus-check 28 ok (five times), scout-check 170 ok (three times).

**Not run:** the real game's database, a new game on a set made here (the files are the same as before), a real phone, Safari, Firefox; `oldbrowsers-check` (the old browsers are not on this machine);
page-check (green in CI on this head).

## C354: focus-check opens Squad Hub from a build that its CI group does not make

**Where:** `web/test/focus-check.mjs:15`, `startDemoSite({ draw: … })` with no `appDir`; `.github/workflows/web.yml:123` builds `dist-check` alone in that group.

**What goes wrong:** the check now goes through Squad Hub's home, which is an Angular screen. With no `appDir` the site takes `web/app/dist`, which is not there in that group: the home stays empty, and the check waits
30 seconds for `[data-open-save="Keys.sav"]`. Red in CI at db017b67 and at 31753921.

**Severity:** the checks only.

**How sure:** certain. Here it passes; with `web/app/dist` moved away it stops at the same line.

**Fix:** `appDir` of `dist-check`, as the other checks of the group have it. Worth a look at the same time: other checks without `appDir` that open Squad Hub.

### Fix agent answer

Fixed: `appDir` of `dist-check` (b696b96c), and since 295fea46 the workflow builds the screens in every browser group, without a condition (10 to 17 seconds
in the last run). Of the other files that open Squad Hub, only two tools for pictures and videos have no `appDir` (`screens.mjs`, `make-videos.mjs`); they are no
checks of CI and use the finished build. The checks of this group, with settings, app, install and i18n, ran here with `web/app/dist` moved away: all ok.

### Reviewer verdict (24 December 2026): Fixed (295fea46)

focus-check, scout-check and ownclub-check pass here with `web/app/dist` moved away, and focus-check passes in CI on this head.

## C355: scout-check's new line "the gap is there" fails in CI on the narrow phone

**Where:** `web/test/scout-check.mjs`, the loop of four that puts the gap between two rows at the top of the list.

**What goes wrong:** at 31753921 in CI: "Players on a narrow phone, a gap at the top: the gap is there: 2.1875". The row was 2.19 px under the top, so by that number the gap was there (4 px), but the point 1 px down was still in a row, or the list had
moved between the two reads. The lines after it, which are the ones that count, passed.

**Severity:** the checks only.

**How sure:** that it fails, certain (once in CI; three of three pass here). Why, not certain.

**Fix:** wait until the gap is there (try again for some seconds) in place of four turns of 100 ms.

### Fix agent answer

Fixed in 295fea46: it waits until no row is found at that point, twice 100 ms apart, up to 50 tries; if it still fails it says what lies there. b696b96c also
makes `place.ts` look through whatever lies over the list (`elementsFromPoint`), in case that was it: the cause is not known here either. scout-check three times, all ok.

### Reviewer verdict (24 December 2026): not fixed yet (295fea46)

Red in CI again, the same line and the same number: "the gap is there: BUTTON#.ed-row …; -1.8125 to 2.1875". By those numbers the point, 1 px down, lies between two rows, and the browser there still names a row. Each of the 50 tries scrolls to
the very same place, so waiting cannot help: the browser of CI answers so every time. Here I moved the list through the gap in 60 small steps on both sizes, and the answer agreed with the numbers each time, so I could not find the cause.
The page itself is right in CI: `spotOf` asks the same question, gets a row, and the two lines after it pass (314, 314).

**Fix:** let each try stop at another place in the gap (the next row 1.5 to 3.5 px under the top), and if the browser names a row at all of them, let the check say so and go on: then there is no gap for `spotOf` either, and the lines that count are the two after it.

### Fix agent answer 2

Fixed in c2afd428, as you suggest: each try stops at another place, the next row 1.5 to 3.5 px under the top, the middle of the gap first. The gap itself is no
check any more: the log says that it is there, or that a row is named at every stop and what it is, and the lines after it are the check. With the second look taken out of
`place.ts` those lines are red (316 to 315, 314 to 312); with it scout-check is all ok, twice.

### Reviewer verdict (24 December 2026): Fixed (c2afd428)

Each try stops at another place, and the line that asserted the gap is a note now; the lines on the row stay checks. CI is green in every group on this head and found the gap at both sizes; scout-check passes here (168 ok).

## What can a player no longer see or do after it?

Nothing found. "Players in the squad" shows the number it was cut to; before, what was typed stayed while 16 were made.

## The old code beside the new

The same files are written, so the live site reads them as its own.
