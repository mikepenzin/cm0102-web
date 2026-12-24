# Review: claude/text-size-setting @ ace1b9a8

24 December 2026 (UTC), by the second reviewer. Settings, Options, Screen: the game's own option Text size, Normal or Large. One commit over da724388.

**Verdict:** ready to merge at e686d60d: C347 is fixed (below). At ace1b9a8 it was not yet.

**Read:** the whole difference; text_size.c, display.c, options.c and options_screen.c in the engine; how Settings writes an option (settings.js) and what follows the account (gameoptions.js).

**Run here:**

- The real engine in Chromium: the live site's public files, read through a server of my own; nothing was sent to the site. Large chosen, the page loaded again, a career loaded. News, the Find menu, the list of players, a player's profile and a squad, Normal and Large side by side on a computer; the list of players on a phone as well. Large is really larger, and on these screens no word is cut or lies over another. A list shows fewer rows and scrolls.
- settings.txt keeps text_size = large over the reload. In Classic the engine takes the choice and does not use it (its log has no "text size large").
- settings-check: 64 ok, among them that the choice does not go to the account. CI 7 of 7 green. Main merges in without a conflict.

**Not run:** the tactics and match screens, Large in other languages, Safari, a real phone.

## The orchestrator's question: what does a player get?

- On a phone in widescreen (as it starts): text 1.2 times as large, after the next load. That helps, but held upright it is still small: the whole picture is as wide as the phone.
- With Classic: nothing. The note says so in plain words ("in widescreen only"), right under the row Display mode with its Widescreen and Classic.
- By calculation, not seen: Classic draws 800 points across and not 1280, so on an upright phone its text is about 1.6 times that of widescreen, more than Large gives. No note tells a player that. Not a fault of this branch.

## C347: after Large is chosen, the line under it says it comes when the game next waits

- Where: web/settings.js, `drawRows`: `const hint = held.has(id) ? t('Applies when the game next waits for you') : note;`
- What goes wrong: the player chooses Large. The note "When the page loads again; in widescreen only" goes, and in its place stands "Applies when the game next waits for you". That is not so: text_size.c reads the option once, at the start. The player goes back to the game, nothing is larger, and the line that explained it is gone until Settings is opened again.
- On main Display mode has the same fault, and All sound by the same line. For Text size it is new, and a phone player is the one who will try it.
- Severity: P3. How sure: run, with the stand-in engine, for Text size and Display mode.
- Fix: a row that waits for the page to load keeps its own note (display, text_size and sound), and a line in settings-check that reads it after the choice.

### Fix agent answer

Fixed in e686d60d: the three rows that the engine reads only at its start (display, text_size, sound) keep their own note after a choice.
settings-check chooses in all three and reads the notes; it failed before the fix.
Classic on an upright phone: no word of it in the note. It is so only there, and the note would grow for everyone; Display mode is the row above.

### Reviewer verdict (24 December 2026): Fixed (e686d60d)

The three rows are the ones that the game's own Options box marks "Applies at the next start" (options_screen.c; the fourth, Save folder, is not on the page). settings-check: 65 ok, and its new line fails without the fix. npm test 1756, none fails; CI 7 of 7 green; main 776a0773 merges in without a conflict. The author's answer on Classic is fair: nothing more is asked of this branch.

## For the owner to know (no answer needed)

The row is open to everyone from the first day and has no key in web/features.js. The project's rule is Club Legends first for every new option. The reason given is fair: everyone has the option already, in the game's own Options box.

## What can a player no longer see or do after it?

Nothing found.

## The old code beside the new

The option stands in settings.txt in the player's own browser, which the live site's engine reads already.
