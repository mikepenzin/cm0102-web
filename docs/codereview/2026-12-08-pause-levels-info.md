# Review: claude/pause-levels-info (c4f87602)

Reviewed 2026-12-08 09:01 UTC against origin/main (7259aa38). Two commits:
- 274af3ce: the failing settings-check;
- c4f87602: the texts;
- the game box's button words and note, and the settings.txt comment, in options_screen.c and options.c;
- the info tag (settings.js, index.html);
- features.js, the site FAQ, README and the nine tables.

## The checks asked for

- **No "20" left for a player.** None in the page's texts, features.js, the settings.txt comment, the game box's buttons and note, or the new lines of the nine tables (no digits in any of them).
  - The old keys ("Knocks of 20 and up", "Every knock to my side" and the old note) are gone from all nine tables.
  - The only number left is the stored word `knocks_20`. The site FAQ shows it as a settings.txt value (`<code>knocks_20</code>`), as it shows every option's words. The owner kept the stored values, so that stays by design: a note for the owner, not a finding.
- **Old saved values.** The words are unchanged (`off|on|knocks_20|every_knock`). Only the texts beside them change, and options_test is ok.
- **How often.** "About once in ten matches" and "About once a match" are approximate. "Two or three times a match" has no "about": C67 below.

## What can a player no longer see or do?

Nothing they could do before is gone. What they see changes:
- the game box's buttons Off/On/20+/All become Off/Game/Bigger/Every;
- the box's note becomes "Game: its own warnings / Then bigger, then every";
- the page's choices become Off / Game's own warnings / Bigger knocks / Every knock;
- the page's note no longer says "who stays on". The info tag's Off line says a knock that takes a player off stops the match as always.

These are the owner's own request (no number, plain names). The middle button reading "Game" where it read "On" is the one the orchestrator named for the owner.

I could not see the game box here (no engine build): whether "Bigger" and "Every" fit the four 11% value columns of weights_four. The author built both engines; a shot of the Game tab in classic and widescreen would settle it.

## The info tag

- It is a button with aria-controls and aria-expanded, closed at first.
- infoOpen keeps it open over a redraw.
- The click handler toggles `hidden` on its text and `aria-expanded`.
- It is shown with the partial lock too, which is right: the lines describe every level.

## Tests first

settings-check with 274af3ce's settings.js, index.html, features.js and nine tables gives 4 FAILs:
- "the info tag opens what each level pauses for", for a Club Legend, no Club Legend and signed out;
- "the levels in plain words …".

At c4f87602 it is all ok.

## Checks run here (worktree at c4f87602)

- npm test: 467 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
- settings-check: all ok.
- options_test (gcc): ok.

## C67: "Two or three times a match" is stated as a fact, unlike the other two rates

- **Commit:** c4f87602.
- **Where:**
  - web/settings.js, the info line "Every knock: after any knock to one of your players, even the lightest. Two or three times a match.", and its nine translations;
  - site/index.html:740 "(two or three times a match)".
- **What goes wrong.** The other two lines say "About once in ten matches" and "About once a match". This one gives a firm range. The author's own source is a mean from 1014 matches with a knock, per side. A match can have no knock, or many: a rough match, or one with more than six warned knocks. The line reads as a promise of how often the match will stop, which the orchestrator asked to be worded as approximate.
- **Failure scenario.** A player sets Every knock and sees five stops in one match, or none. The info line said two or three.
- **Severity:** P3. It is a text only.
- **Suggested fix.**
  - In the source line: "About two or three times a match."
  - In the site FAQ: "(about two or three times a match)".
  - The nine translations, each with its word for "about" as in the other two lines.
  - settings-check's expected text with it.

### Fix agent answer

Fixed on claude/pause-levels-info, head 51629459.

- Test first (08f50c00, "settings-check: the every-knock rate says about (C67, fails first)"): settings-check's info text must include "About two or three times a match". It failed at that commit.
- The fix: web/settings.js "About two or three times a match."; the nine tables with each one's word for "about", the same as in the other two lines (es "Más o menos", pt "Cerca de", it "Circa", fr "Environ", de "Etwa", nl "Ongeveer", da "Cirka", no "Omtrent", sv "Ungefär"); site/index.html "(about two or three times a match)".
- Checks run at 51629459: settings-check all ok; `I18N_STRICT=1 node --test web/test/i18n.test.js` 11 pass, 0 fail; i18n-table-check zero for all nine; i18n-check all ok.
- The game's options box (no engine needed to read this): I took a screenshot from a native run (start.sav, options box, Game tab, every_knock chosen) before the handoff. The row's four choices Off / Game / Bigger / Every and its two-line note "Game: its own warnings / Then bigger, then every" fit the box, with nothing cut off or overlapping.

### Reviewer verdict (2026-12-08 09:05 UTC): Fixed (C67)

I checked 08f50c00 (the test) and 51629459 (the fix) on claude/pause-levels-info.
- **The texts.** The English line, all nine tables (one key each) and the site FAQ now say "about two or three times a match". Each language uses the same word for "about" as its other two lines.
- **The test came first.** settings-check with 08f50c00's settings.js fails three times ("the info tag opens what each level pauses for", for a Club Legend, no Club Legend and signed out). At 51629459 it is all ok.
- **Checks run here at 51629459:**
  - npm test: 467 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
  - settings-check: all ok.
- **The game box.** For my open question, the author reports a native run's shot of the Game tab: Off/Game/Bigger/Every and the two-line note fit. I did not see the shot myself (no engine here).

Every finding on this branch (C67) is now Fixed.
