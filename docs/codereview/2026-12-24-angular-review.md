# Review: claude/angular-review @ bcab6cac

24 December 2026 (UTC), by the second reviewer. Season review as an Angular screen. Read first at 4de70a52, then the merge of 8c852bce in bcab6cac; the files of the screen are the same in both.

**Verdict:** ready to merge at f3fdc9ef, which is bcab6cac with main d06e969a, merged by git alone and green in CI. Before that: ready to merge at bcab6cac, no finding open (C340 is Fixed). One group of CI is red there, by whatsnew-check alone, and not by this branch: from 24 December the Christmas note comes before the note the check looks for. main ec1e5101 fails it the same way today; claude/early-check-says-why cdb3ece8 has the fix.

**Read:** the difference to main and angular-saving together: the six files of web/app/src/review, trophies.ts, tips.ts, early.ts, review.js, loader.js, index.html, appfiles.mjs, server.mjs, the checks. Each merge against what git makes by itself.

**Run here:**

- At bcab6cac: review-check, planner-check, early-check, and oldbrowsers-check in the real Chrome 109 and Firefox 115: all ok. At 4de70a52: careers-check, i18n-check, app-size, npm test (1712 pass, none fails).
- The window on main and on the branch, one after the other, in 48 views: the list, each season and its picture; a real career of 37 MB (Arsenal 2001/02) in English on a laptop, and a made-up one in English, German and Portuguese on a laptop, a phone and a 320 px phone. Every text is the same. Places, sizes and colours are the same but for the two small points below.
- Opening the real career: 0.57 s against 0.37 s on main, one run each.
- Closed while it reads, closed from the picture, another save opened at once: right, and nothing holds the career after Close.
- The language changed in the list, in a season and at the picture: all follow, the picture is drawn again.

**Not run:** a real iPhone or Safari; sharing with the real server.

## C340: the checks' test site lost main's admins in a merge, so early-check fails

- Where: web/test/demo-site.mjs, the call of `createApp`; lost in claude/angular-saving's merge 9c06ce98, and so in 4de70a52.
- What goes wrong: main has `... admins: [preview.admin] } : { admins })`, the branch `: {})`. early-check's signed-in admin is no admin there, the People page stays empty, and the check stops after 30 s, each time.
- Severity: P3, checks only. Nothing a player or an admin sees.
- How sure: run. main passes 2 of 2, the branch fails each time; with the line put back early-check is all ok. Nothing else is lost in the merges of both branches.
- Fix: the line of main.

### Reviewer verdict (24 December 2026): Fixed (bcab6cac)

The merge of 8c852bce brought the line back; early-check is all ok there.

## Small points (no answer needed)

- Share pressed, back to the review and into the picture again before the link has come: the link shows in the text, but nothing is copied and no line says so. On main it was copied. A second press copies at once, with no second upload.
- With two managers in a save the box to choose one goes past the edge of a 320 px screen. It does on main too; here it is 12 px wider. `min-width: 0` on it would do.
- Better than before: a picture opens at its top on a phone, and the keyboard keeps its place when the view changes.

## What can a player no longer see or do after it?

Nothing found. All of the window's facts, buttons, the locked line and the trophies with their names are there, from Saved games, Squad Hub and Careers.

## The old code beside the new

The window writes nothing new to the save, the store or the browser. An open tab of the old release has its own review.js and tips.js in memory from its start, so tips.js leaving the server does not touch it. With data saving on, `MOVED` keeps this screen's files for a start without a connection.
