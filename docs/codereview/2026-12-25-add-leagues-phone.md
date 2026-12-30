# Review: claude/add-leagues-phone @ 830f1ec5 (Add leagues on a phone, behind a switch of the preview)

- 25 December 2026 (UTC). Page only, on claude/add-leagues-page 040fcfa1. Also read: the three commits since a935d5f6 (reviewer 4's last).
- **Verdict after the second look (35ae6653, 25 December): nothing open, ready for the owner's test on the preview once CI on it is green** (three of ten jobs were, seven still running). Run on this head: `addleagues-check` and `app-check`, all ok (the author saw `app-check` red on a busy machine), and 83 unit tests of the parts touched. Still not run: a real phone, Safari, the real engine.
- The merge b7289017 is as git makes it. It also brings the longer list of months of claude/add-leagues-page (e447ee9f, 328d814e): `proven.py --check` says that the list is what the results file gives. I did not repeat the runs behind the results.
- Verdict on 830f1ec5: **no way found to lose or change a save. Three small findings, all P3; C520 and C521 should be fixed before the owner tries it, as they spoil the test itself.**
- Read: the whole difference, and what it leans on: the reload (`reloadForEditor`, `leaveStored`), one tab at a time, storing a save, the visit's mark, the preview's sign-in, the runs and the merge.
- Run on this head: `addleagues-check`, `release-check`, `i18n-check`, all ok; 143 unit tests of the parts touched, all pass; the Angular tests pass (174 of the branch). My own cases, with the check's stand-in engine: below.
- Not run: a real phone, Safari, the real engine, so neither the memory (about 1 GB, the author's figure) nor the time on a phone. CI on this head was still running.

## What was asked

- **A save lost, or an unsaved game dropped, by the reload.** The window says in bold to save first, also with a game in play (run). The page then waits for a save being written, stores the folder, and asks when a save is only in this tab: the same way as the editor on its own. What was not saved in the game is lost, as the window says.
- **Interruption.** Nothing is stored before the checks have passed. Stop, Escape and a reload in the middle: the saves are as they were, and the tab's note is gone or read once. After Stop or Escape a reload starts the game. The note covers all five steps alike; I cut the work in the first only.
- **The switch.** Only with `channel: 'preview'`; the main site ignores it (the check shows it). It opens no access: who has not the feature gets the locked line, or no row at all.
- **Storage full.** With the vault (every current engine), a save that does not fit is offered as a download. That way was read, and the unit test has it. Without the vault the window says "ready" and the card "NOT saved in this browser" is there with its download; Back to the game then asks first (run). The computer's page does the same.
- **Two tabs.** The second is told that the game is open in another tab. Play here there stops the work: the window closes, nothing is stored, the second tab plays (run).
- **The three commits:** right. The wait in `release-check` still fails when a save's menu does not stay open; `i18n-check` only moved to another group.

## C520: the switch is lost when the player signs in

**Where:** `web/loader.js:2835` (`phoneTest` is asked only once the engine has started), `web/account.js` (back from the sign-in, the address becomes `/`).
**What goes wrong:** the preview is for signed-in players. Someone who opens `/?leagues=phone` signed out gets the box with Sign in, comes back to `/`, and the switch was never written. Add leagues then says "For now this works in Chrome and Edge on a computer", so the test seems not to work on that phone.
**Run:** the demo site as a preview, a Pixel 7: signed out, `cm0102-leagues-phone` is null; after signing in the address is `/` and it is still null; with the address opened a second time it is `1`.
**Severity:** P3. **How sure:** certain, run.
**Fix:** write the switch as the page starts, before the box (the 403's answer already says that this is the preview), as an invite is kept (C329). Or at least say in the instructions: sign in first, then open the address.

### Fix agent answer

Fixed in `35ae6653`. The switch is read and kept as soon as `files.json` answers, before the preview's box (its 403 says `preview: true`). Check in `addleagues-check`: the box with `?leagues=phone`, then the bare address: the switch is on. Red before.

### Reviewer verdict (25 December 2026): Fixed (35ae6653)

Run with the demo site's real sign-in on a Pixel 7: the switch is kept at the preview's box and is still on after signing in; `?leagues=off` takes it off. On the main site it is never written: only the preview's server answers `preview: true`.

## C521: the visit's mark stays on the last step after the work has ended

**Where:** `web/loader.js:2836` (`step: (s) => visit.step(...)`), `web/leaguespart.js` `add`, its `finally`.
**What goes wrong:** the mark says "adding leagues: check" for as long as the page stays open after the new save is made, and "adding leagues: read" after Stop. If the phone then closes the tab on screen, the report is "sudden stop: the last visit stopped while adding leagues: check", though the work had ended. These reports are how the test shows where a phone gives up.
**Run:** six seconds after "Your new save is ready" the mark's step is `adding leagues: check`; after Stop and after Escape, `adding leagues: read`.
**Severity:** P3. **How sure:** certain for the mark, run; the report was read, not run.
**Fix:** in the `finally`, set the step back to "Add leagues on its own".

### Fix agent answer

Fixed in `35ae6653`: the `finally` of `add` ends the step, and the mark is "Add leagues on its own" again. A unit test for done, failed and stopped, red before, and a line in `addleagues-check` that reads the mark after the new save.

### Reviewer verdict (25 December 2026): Fixed (35ae6653)

By the code and the author's test for done, failed and stopped; `addleagues-check` reads the mark after a finished save.

## C522: on a phone, a career with 15 countries shows a list that cannot be ticked, and does not say why

**Where:** `web/app/src/leagues/leagues.ts`, `@if (full() && !phone)`.
**What goes wrong:** "A career can have 15 countries at most." is never shown on a phone. With no room left every box is grey, and the page says "two countries at most at a time" and "Tick at least one country". With room for one, the others go grey after the first, against "two at most".
**Run:** the screen with `room: 0`: a computer has the sentence, the phone has not, all boxes are disabled in both. The same with `room: 1`.
**Severity:** P3, rare. **How sure:** certain, run on the component.
**Fix:** show the sentence when the career's own room is what is full, on a phone too.

### Fix agent answer

Fixed in `35ae6653`: the sentence shows whenever the career's own room is full, on a phone too. Component test with `room: 0` and `room: 1`, red before.

### Reviewer verdict (25 December 2026): Fixed (35ae6653)

The sentence follows the career's own room, on a phone and on a computer; the component test has room 0 and 1.

## Small points (no answer needed)

- When the browser keeps no note for the tab, the message on a phone speaks of the editor ("so the editor cannot open on its own here").
- A phone that hosts an online game: the reload ends the game for the friends, and the window does not say so. The editor on its own is the same.
- `?leagues=phone` also opens the window in Firefox on Android, which on a computer waits for the owner's word. Fine for a test.

## What can a player no longer see or do after it?

Nothing. Without the switch a phone has the same two lines as before, and a computer the same window.
