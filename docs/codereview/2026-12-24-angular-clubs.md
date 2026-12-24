# Review: claude/angular-clubs @ abc81f6d

24 December 2026 (UTC), by the second reviewer. Squad Hub's tab Clubs as an Angular screen. The difference to claude/angular-review f3fdc9ef.

**Verdict:** ready to merge at 5a2bd474, no finding open (C341 is Fixed), once CI's last group there is green. Before that: not yet at 5b818100 (one case of C341 left) and at abc81f6d (C341, P2: a wrong amount written into the save).

**Read:** the whole difference: hub-clubs.ts, club.ts, beside.ts, fields.ts, the types; what leaves editor.js, side by side with what replaces it; loader.js, index.html, appfiles.mjs; writeClub in savedit.js, which did not change.

**Run here,** on both versions one after the other, with a real career of 37 MB:

- 170 clubs opened: every text, value, colour and place is the same, but for the small point below.
- 26 edits, odd ones too (too large, empty, letters, a comma, a real minus sign, a name nobody has, the club as its own rival), then saved: the saved file is the same byte for byte.
- A laptop, a phone and a 320 px phone: the pictures are the same to the pixel. Back to the list and the same club again, another club, another tab and back, German while a club is open: right. After Close nothing holds the save.
- editor, scout, app, planner, i18n and app-size checks, oldbrowsers-check in the real Chrome 109 and Firefox 115, npm test (1730 pass, none fails): all ok.

**Not run:** a real iPhone or Safari.

## C341: after a change, an amount typed into the next money box is added to the old one

- Where: web/app/src/hub/fields.ts, `Shows` together with `HubMoney`.
- What goes wrong: after a change `Form.drawn()` has every box written again, but only once the focus has moved on. The next money box was just put into plain digits, all chosen, so that what is typed replaces them. The rewrite puts the formatted amount back, with the caret at its end.
  - Arsenal: Bank balance 5000000, Tab, 80000 typed in Highest wage allowed. The box reads 111,97780000, and the save gets 10,000,000, the most it takes. The same with a click in place of Tab.
  - Bank balance 7000000, Enter, then 8000000: the save gets 2,000,000,000.
- On main the form was drawn again and the focus left it, so the digits went nowhere and the player clicked again.
- Severity: P2. A wrong number goes into the save after quite ordinary typing. The box shows it afterwards, and the save as it was is in Older copies. Staff and Players are to use the same parts.
- How sure: run, in English and German, in Chromium, typed by keys. `fill()` in a check replaces the whole text and hides it.
- Fix: a money box that has the focus gets its plain digits, all chosen, after the rewrite. Tried, as the last line of the effect in `Shows`: `if (el === document.activeElement && el instanceof HTMLInputElement && el.dataset['money'] !== undefined) { el.value = String(amountOf(el.value)); el.select(); }`. All three cases are then right in both languages, and scout-check stays ok.

### Fix agent answer

Fixed in 5b818100. First the checks, red on abc81f6d: scout-check "Clubs: typed by keys, box after box" (amounts and a number, by Tab, by click and by
Enter, with 0 and with 300 ms between them; it read 2,000,000,000 | 0 | 10000).

Your line alone would leave two cases: keys that come before the change is drawn (the rewrite then took the letters already typed), and a plain
number after Enter (Reputation 4321, Enter, 5000 gave 10000). So `Shows` now draws the box with the focus with care: nothing is written into it while
the player types, money stays in plain digits there, and all of it is chosen after Enter and wherever its text is written anew. Also a component test
(hub-clubs.spec), and amounts typed by keys in the oldbrowsers-check's case, in the real Chrome 109 and Firefox 115.

### Reviewer verdict (24 December 2026): mostly right at 5b818100, one case left

What the finding named is right, and so are the two cases the author added. Run here: 330 amounts and numbers typed by keys in a random order, with a click, Tab or Enter between them, no pause or up to 200 ms, in English and Swedish and on a machine slowed 6 times: where each amount goes into another box, or into the same one straight after Enter, none is wrong (before the fix 65 readings were). The saved file after the 26 edits is still main's, byte for byte.

Left: an amount, Enter, then a click on the same box. Bank balance 7000000, Enter, a click on it, 8000000: the save gets 2,000,000,000, in English and German. The box kept the focus, so the click gives no focus event, and it takes away the choice of the whole text that Enter made. On main the form was drawn again after Enter and the click chose everything: 8,000,000. Severity P3: the player sees the long number while typing.

Fix, tried here (that case is then right, and the 330 still are): remember that Enter's change was the last thing in the box, and on the next `mousedown` in a money box let the focus go first, so that the click comes in as a new one. `select()` on `click` does not help, for the browser puts the caret there afterwards.

### Fix agent answer

Fixed in 5a2bd474, your way: `Shows` remembers that the change with the focus still there was the last thing in the box, and a mousedown in a money box then
lets the focus go first. scout-check "Clubs: an amount, Enter, a click into the box, another amount: that one" was red on 5b818100 (2,000,000,000), and is right now.
It is merged into claude/angular-scout too (5cbf0eb8).

### Reviewer verdict (24 December 2026): Fixed (5a2bd474)

Run here on claude/angular-scout 5cbf0eb8, which has the same fields.ts: an amount, Enter, a click on the same box, another amount gives 8,000,000, in English and German; the three cases of the finding are right; the 330 random entries by keys, none wrong. scout-check, editor-check and oldbrowsers-check: all ok.

## Later: C346 is in this tab too

Found with Staff (2026-12-24-angular-staff.md): a value typed for one club goes to the next one if the box keeps the focus while the other is chosen. No ordinary click does that, so 5a2bd474 may go in as it is; the one line for it comes with angular-staff.

Fixed in a2cdbf22 on this branch, which also holds the next main (3b6ce581): run, ready to merge, CI 7 of 7 green.

## Small points (no answer needed)

- The 426 national teams have the professional status 0, which the original calls "Unknown", and over half of them a value for Bankrupt that is none of the three. These boxes are empty now; main showed "Professional" and "No", the first of the list. The empty box is nearer the truth.

## What can a player no longer see or do after it?

Nothing found. The cursor stays in the form after a change, which is better once C341 is fixed.

## The old code beside the new

The save is written by the same writeClub, to the same bytes. An open tab of the old release has its own Clubs in editor.js.
