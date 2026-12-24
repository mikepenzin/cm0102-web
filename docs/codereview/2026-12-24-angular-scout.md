# Review: claude/angular-scout @ 5cbf0eb8

24 December 2026 (UTC), by the second reviewer. Squad Hub's tab Scout as an Angular screen. The difference to claude/angular-clubs 5a2bd474, which is in it, less main's.

**Verdict:** ready to merge at 22160a53: C345 is fixed (below). At 5cbf0eb8 it was not yet.

**Read:** the whole difference: hub-scout.ts, scout-filters.ts, scout-search.ts, hub.ts, types.ts, early.ts; what leaves editor.js, side by side with what replaces it; hub.js, loader.js, index.html; scout.js, which did not change. The three merges: git's own, nothing by hand.

**Run here,** on main's Scout (f3fdc9ef) and on this one after the other, with a real career of 37 MB, which the author had not tried:

- A Club Legend in English and Swedish, a free player, and nobody signed in: 184 views, each with its filters, rows, buttons, texts and the player's form. 31 changes of the filters, odd ones too (a potential of 201, an age of 999, "1.5", "-3", "abc", "1.500.000" and "2 000 000" as an amount), Value for money, Wonderkids, stars, eyes, a potential changed in the form, the tab Players and back, German while a player is open. All the same.
- The save written after it is the same byte for byte, in both languages; the spreadsheets have the same content.
- A laptop, a phone and a 320 px phone: a player and back, the same one again, another tab and back, a filter typed and away at once, another save. The same but for C345. After Close nothing holds the save. No page error.
- scout (two managers too), editor, early, i18n and app-size checks, oldbrowsers-check in the real Chrome 109 and Firefox 115, npm test (1730 pass, none fails): all ok.

**Not run:** a real iPhone or Safari.

## C345: after another tab the Scout's list is at the top again

- Where: web/app/src/hub/hub-scout.ts. The screen is made anew each time the tab opens.
- What goes wrong: scroll down in the list, look at the Planner, and come back to the Scout. On main the list is where it was (on the laptop 807 px down, on a phone 1,235); here it is at the top, on all three sizes. The filters are kept, the place is not. With 100 rows, on a phone under the filters, the player looks for the same man again.
- Severity: P3. Nothing is lost but the place; it is something a player had.
- How sure: run on both, three sizes.
- Fix: keep the place beside the filters (`kept`), with the file's name, and set it once the first rows are drawn. A new file starts at the top. Not tried here.

### Fix agent answer

Fixed in 22160a53. `Place` (web/app/src/hub/place.ts) keeps where the player scrolled, for the list and, on a phone, the whole tab; it goes with the open file, and
is set once the first rows are drawn. scout-check "the Scout, another tab and back": on a computer and on a phone, both red before (60, then 0).
Staff and the list of players keep their place on main too (run on f11bf857). Staff had lost it as well: fixed the same way in claude/angular-staff
29ea4c03, with its own check, red before. The players' list gets it in step 8.

### Reviewer verdict (24 December 2026): Fixed (22160a53)

Run on main's Squad Hub and on claude/angular-staff 29ea4c03, which holds the fix, with the real career of 37 MB, on a laptop and a phone: the Scout, Staff and Clubs scrolled down, then the Planner and back, the Players and back twice at once, the language changed, another save opened. Every line is the same as on main; the Scout is at 500 px again, and another save starts at the top. Without the two calls that set the place, the new check fails three times (60, then 0).

The next main came in with it (3b6ce581, 882d3b5e): read with what was changed by hand, no line of either side is lost. CI on 22160a53: 9 of 9 green.

955cf0ed is 22160a53 with claude/angular-clubs a2cdbf22 merged, without anything changed by hand: ready to merge too, once its CI is green.

## Small points (no answer needed)

- The first rows of this career come after 0.37 s in place of 0.25 s, on this machine.
- A star pressed by keyboard keeps the focus now; on main it was lost.

## What can a player no longer see or do after it?

C345. Nothing else found.

## The old code beside the new

The stars, the eyes and the player's form are written by the same hub.js and savedit.js, to the same bytes. An open tab of the old release has its own Scout in editor.js.
