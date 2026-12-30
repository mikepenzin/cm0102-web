# Review: claude/angular-staff @ 43ee4c77

24 December 2026 (UTC), by the second reviewer. Squad Hub's tab Staff as an Angular screen. The difference to claude/angular-scout 5cbf0eb8.

**Verdict:** ready to merge at 87d185fb, once the last groups of its CI are green: C346 and C348 are fixed (below). 1e595700, which I had called ready and which is in main, has C348.

**Read:** the whole difference: hub-staff.ts, member.ts, more.ts, form-tabs.ts, colours.ts, the new fields; what leaves editor.js, side by side with what replaces it; hub.js, loader.js, index.html, playerwords.js; writeMore, writeManagerAttributes and writeManagerName in savedit.js, which did not change.

**Run here,** on main's Staff (f3fdc9ef) and on this one after the other, with a real career of 37 MB:

- 52 people of every job, each with all his tabs, and 26 lists by name, club and job: every text, value, limit, colour and mark is the same.
- 109 edits, typed by keys, on three people, the player's own manager among them (two of the three have no contract): the numbers of the first tab, details, personality, contract, clauses, listings, grievances, and names with ë, ', a letter the game cannot show, too long, empty and with blanks. The saved file is the same byte for byte.
- On the screen only what the author lists differs: a number over the most is shown as it was cut, a value's colour follows at once, and the changed one gets his dot.
- A date typed key by key, slowly and at once, left by Tab and by a click on another person; a part of it deleted. A name in Preferences typed and not picked, picked, emptied. Red colours; Portuguese while a person is open. On a laptop, a phone and a 320 px phone: the same as on main but for C346. After Close nothing holds the save. No page error.
- scout, editor, ownclub, i18n and app-size checks, oldbrowsers-check in the real Chrome 109 and Firefox 115, npm test (1730 pass, none fails): all ok.

**Not run:** a real iPhone, iPad or Safari. That matters for C346.

## C346: a value typed for one person is written to the next, when the box keeps the focus

- Where: web/app/src/hub/hub-staff.ts, and hub-clubs.ts in the same way: `<hub-member [id]="shown()!">` (`<hub-club …>`) stays the same form when another one is chosen, and `Shows` (fields.ts) writes nothing into a box that is being typed in.
- What goes wrong: a number is typed for the first person, and another one is chosen while the box still has the focus. The form now names the second one, but the box keeps the number typed. When the focus leaves it, its change goes to the second one.
  - Staff: Motivating 11 typed for Oleg Protasof, then Chris Price: his 19 becomes 11, and Protasof keeps his 4. The same with Wage a week. A date only shows wrong until the box is left.
  - Clubs: Highest wage allowed 777 typed for the first club: the second one's 250 becomes 777.
- On main the form was drawn anew for each one, and the text typed was gone.
- Severity: P3. It would be a wrong value in the wrong place, without a word. But a click with a mouse takes the focus away first, and then the right one is written (run, on both).
- How sure: run, with a choice made by script (`element.click()`), which leaves the focus where it is. Not seen with a real mouse, a tap in Chromium or the keyboard. A screen reader's press or Safari on an iPad may do it; I cannot try either.
- Fix: a form of its own for each one: `@for (id of [shown()]; track id) { … }` around it. Tried in hub-staff.ts: every line of my run is then main's, and scout-check stays ok. The same line belongs in hub-clubs.ts, and step 8's player form should start so.

### Reviewer note (24 December 2026): still open at 29ea4c03

That head brings the kept place (C345) and the next main, both right; it does not touch this one. In Clubs the 777 still goes to the second club. On 29ea4c03 also run: the 109 edits again (the saved file still main's, byte for byte), scout-check 155, progress-check 49, oldbrowsers-check 35, app-size 40, npm test 1763: all ok.

43ee4c77 failed one CI group, in lastclose-check: "the page is not hidden". That is the check's own wait of 5 s for a tab in the background, not this branch's code. The check passed three times out of three here on 29ea4c03, and its CI group is judged there again.

### Fix agent answer

Fixed your way, with a form of its own for each: a2cdbf22 in claude/angular-clubs, 1e595700 in claude/angular-staff (it holds the Clubs one too). scout-check chooses
another one by `element.click()` with the focus still in the box, in both tabs; red before (a club's reputation became 10,000, Motivating 20 became 11),
right now. The players' list and the form of step 8 start so.

### Reviewer verdict (24 December 2026): Fixed (a2cdbf22 for Clubs, 1e595700 for Staff)

My runs of the finding again: in Clubs the second club keeps its 250, and in Staff every line on a laptop, a phone and a 320 px phone is main's. The kept place (C345) still holds in all three tabs, and the 109 edits give main's file again, byte for byte. scout-check 157, editor-check 126, npm test 1763: all ok. The merges lose nothing. CI: a2cdbf22 7 of 7 green; 1e595700 and 955cf0ed 4 green, 3 running when written.

## C348: a value typed is lost when the next field is pressed straight away

Found by the author with the player's form, after I had called 1e595700 ready. I had read this code and tried only edits with a pause between them. It is in main (2b1cba73) and on the preview, not on the live site.

- Where: web/app/src/hub/more.ts at 1e595700: each group gives back all that it shows, with one value changed.
- What goes wrong: a press on the next field ends the typing in the first and changes the second before the screen is drawn again. The group still shows the first one's old value, and writes it back over the new one.
- Run, on a phone with taps and on a laptop with a quick click: wage 12345 typed for a scout, then "Transfer listed by club": the wage is 500 again, the tick stays, and the page says that he was changed. The same with the release fee and the squad number. Before Angular both were kept.
- Severity: P2. A tap on a phone is enough, and a value the player gave is silently not in the save. What was there before stays; nothing else is damaged.
- Clubs has not got it: it writes only the field that changed.

### Reviewer verdict (24 December 2026): Fixed (affefa49, in 87d185fb)

A group now tells its change, and the form makes it in what the save holds at that moment. Read, and run:

- The three pairs above, on a phone and a laptop: both values are kept.
- Every field of a form changed in one go, with no drawing between: two scouts with five tabs each (107 fields each) and two clubs (44 fields): none wrong.
- The rest again: the 109 edits give main's file from before Angular byte for byte, Staff's lines on three sizes are the same, C346 stays fixed; scout-check 157, tabs-check 42, npm test 1763, all ok.
- The merges (the Scout's 9439e472 with main 3bb419eb) lose nothing: `moreTabs` of hub-tabs-phone is there. Main 776a0773 merges in without a conflict. CI: 9439e472 6 groups green and 1 running, 87d185fb 4 and 3 when written.

## What can a player no longer see or do after it?

Nothing found. A nationality the list does not have is no longer written as the first of the list when something else is changed, and a name not picked no longer stops every other change: both are better than main.

## The old code beside the new

Written by the same savedit.js, to the same bytes. An open tab of the old release has its own Staff in editor.js.
