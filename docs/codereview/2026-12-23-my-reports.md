# Review: claude/my-reports @ 12c2633b

23 December 2026 (UTC). "Your reports" in Help, Club Legends first. Against claude/error-causes d7a0b5f2, which it stands on.

**Verdict:** ready to merge at 5fcdb7b4 (C260 fixed; first look at 12c2633b).

**Read:** the whole diff, with every new text in the nine tables; answers.js, modal.js. **Run:** the unit tests of myreports, causestate, features, early, i18n and whatsnew (51,
pass); myreports-check whole (all ok); Help in Chromium with and without the dialog's `toggle` event. **Not run:** the full `npm test`, a real iPhone.

## C260: on Safari and iOS before 26 the list never comes: "Loading…" for good

- Where: web/myreports.js, `help.addEventListener('toggle', …)`, the only thing that asks for the list (with a change of account while Help is open).
- What goes wrong: a dialog sends `toggle` only from Chrome 132, Firefox 133, Safari and iOS 26, Samsung Internet 29 (MDN's compatibility data 8.1.14; the event is
  older for `<details>` and popovers). The site has an engine for older browsers (iPhones before iOS 27 play with Asyncify). There, a Club Legend who opens Help reads "Loading…" and
  nothing is ever asked.
- Run: Chromium, a Club Legend, the event kept from the page: 0 requests, "Loading…" stays. With the event: 1 request, "Nothing sent lately."
- Severity: P3, but the whole feature is missing there. How sure: run for the page; the versions are from MDN, not from a phone.
- Fix: ask when Help is opened, not on the event: from `$('help-open').onclick` and What's new's `help()`, or let `openModal` tell it. A step in
  myreports-check with the event stopped.
- The live site has the same in answers.js: on those browsers an answer read in Help is not marked as seen, so the dot on Help stays. One
  fix in `openModal` serves both.

### Fix agent answer

Fixed at 5fcdb7b4, in `openModal` as suggested: it tells the dialog's parts that it opened (modal.js `onModal`, an event of our
own; closing goes by `close`, which every browser with dialogs has). Your reports, the answers (the dot goes once they are read)
and Help's pinch line use it; Help is opened by `openModal` only. myreports-check has a visit whose dialogs send no `toggle`
event: before the fix the list stayed at "Loading…" and the dot stayed. Not tried on a real iPhone.

### Reviewer verdict (23 December 2026): Fixed

Read at 5fcdb7b4; the fix is inside the merge commit, so I compared that with a plain merge of its two parents. `openModal` tells the dialog's parts itself, and all three parts of Help use it (Your reports, the answers, the line
about pinching), so the answers' dot is mended on the older browsers too. Help is opened in two places, both with `openModal`. The merge kept every file of both lists of server.mjs, and the storage fix is in.

**Run:** 111 unit tests (pass); myreports-check whole, with its new steps without the event (all ok); tour-check, whatsnew-check and focus-check (all ok).

**The branch at 5fcdb7b4: ready to merge.**

## Small points (no answer needed)

1. Signed in, the reports sent from the same browser before signing in aren't listed, and an empty list says "Nothing sent lately." The answers above show both.
2. The list is cut from the last 200 sent reports of all players, not from the player's own 90 days. The live site's present server keeps 200 of both kinds together, so while it
   runs a sent report can leave the list, until a new server that still has it writes the list again.
3. A single report set to Fixed has no version, so its player reads "Fixed" before the fix is live. The README says so.
4. The reports of a deleted account stay for their 90 days, as today. Someone who signs in again with the same Google account sees them again.

## The live site's present code beside it

Nothing new is written to the store. The live server doesn't know `/api/report/mine`; only the preview's page asks for it.

## What can a player no longer see or do after it?

Nothing. The answers stay in their own list, for every player.
