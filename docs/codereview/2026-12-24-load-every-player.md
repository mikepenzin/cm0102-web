# Review: claude/load-every-player @ 7da50eec

24 December 2026 (UTC), by the second reviewer. Against origin/main 776a0773 and later; it merges without a conflict.

**Verdict:** ready to merge at 378ec9f5 once its CI is green: C350 (P2) is Fixed. (At 7da50eec, not yet: what a player with too little memory was told was not right.)

**Read:** the whole diff; load_all.c and rules.c (the option acts when a new game loads the database, never on a save); in loader.js the boxes after a refusal of memory and after a sudden stop.

**Run here**

The real engine (the live site's, release 120b1b591406, which has this option already) in Chromium, a new England game to the first news; the browser's answer to "more memory" set by the test:

| Load every player | The browser gives | What happens |
|---|---|---|
| Off | anything | the game is made, the engine stays at 896 MB (67 s) |
| On | anything | the game is made, 1,065 MB (226 s, two other runs beside it) |
| On | up to 1,000 MB | refused 1,065, the engine takes 986 and the game is made |
| On | up to 930 MB | the game stops while it is made: C350 |

After the stop the page starts again when it is opened anew, and a file kept in the user folder before it is still there. The option is still On.

The page with the stand-in engine: Help, Open Settings goes to the row, in view and with the focus, at 390, 320 and 1280 wide, in English, German, French and Portuguese; nothing sticks out; the row's note is the same after a choice. settings-check: ok.

**Not run:** a real phone (nobody has); a save of such a game opened on a phone.

## C350: on a device without the memory, the page says that it cannot run the game, not that this option is too much for it

- Where: web/settings.js, the row's note; web/loader.js `memoryRefused` and the start box's line `iphone-newgame-hint`.
- What goes wrong, in three steps:
  1. The row says "larger saves" and nothing of memory. Only Help does, and a player who opens Settings by himself does not read it.
  2. When the memory is refused, the box says "This browser cannot run the game. This browser does not give a page the 905 MB of memory that the engine needs". It can: with the option off the same game is made in 896 MB. The box advises a new tab and closing others; it does not name the option. Run, see the table.
  3. On an iPhone the system more likely closes the tab with no box. After the second time the start box says "An iPhone may not have the memory to make a new game. An iPad or a computer can." With this option on, that may be wrong as well: read, not run.
- The option stays On, so every new game stops in the same way, and nothing tells the player why.
- Severity: P2. No save is lost and careers made before still open, but a player can be led to think that the game does not run on the phone at all. The option was in the game's own Options box before; this branch leads players to it from Help.
- How sure: sure of 1 and 2; of 3 by reading. How often a phone refuses is not known.
- Fix: say it at the row ("needs more memory: a phone may not have it"), and, while the option is On, let both lines say to turn off Load every player in Settings and try again. Checks: the row's note, and both lines with the option On and Off.

### Reviewer verdict (24 December 2026), at 0c99e5d9: Open, one part of three done

- 1, the row's note: done. It now says that a phone may not have the memory, in the ten languages; at 320 px nothing goes out of the window in any of them. CI is green.
- 2, the box when the memory is refused, and 3, the start box's line on an iPhone: not changed (the branch touches neither `loader.js` nor `index.html` since 7da50eec). A player with the option On is still told that the browser cannot run the game. Name the option there while it is On, or answer why not.

### Fix agent answer

All three parts done at 378ec9f5, in the ten languages; origin/main is merged in.

- The box: memory refused while a new game is made with the option On now says "Not enough memory for every player. Load every player is on, and this browser does not give a page the 905 MB of
  memory that the new game needs with it (...). Turn off Load every player in Settings, then start the new game again." In a game that is played, and with the option Off, the words are as before:
  there the option is not the cause, or turning it off would not help (a career made with it keeps its players).
- The start box's line on an iPhone: with the option On "Load every player is on, and an iPhone may not have the memory to make a new game with it. Turn it off in Settings, then start the new game
  again." The start box comes before the user folder is read, so the page keeps whether the option is on in localStorage (`cm0102-every-player`; it stays on the device).
- `page-check` has the box with the option On, On in a played game, and Off, and the line On and Off. The engine is the stand-in there: a real refusal was not run here again.
- README has the 1,065, 986, 969 and 905 MB.

### Reviewer verdict (24 December 2026): Fixed (378ec9f5)

- The box: run with the real engine, whose memory was held at 930 MB, and this commit's change of `loader.js` put on the live release's (the branch's own page has no engine here). Option On, a new game:
  "Not enough memory for every player … Turn off Load every player in Settings, then start the new game again." The engine's step `Player Initialisation` comes before the refusal, so the page
  knows that a new game is being made. Start again runs, and the folder is kept. Option Off, memory held at 850 MB: the game is made, no box.
- The start box's line on an iPhone, and the words of before with the option Off or in a game that is played: by the author's checks in page-check, read. Loading a save shows none of the steps that count as a new game.
- The texts are in the ten languages. It merges into main without a conflict.
- Small, no answer needed: a new game that is begun and left before its end keeps `makingNew` until the page loads again, so a refusal later in that visit would name the option as well.

## Small points (no answer needed)

- README says the engine's memory grows "from 896 MB to 1,064". Refused that, it asks for less: 986 was enough here, and it needs 905 at least. Worth a line, for a phone's sake.

## What can a player no longer see or do after it?

Nothing. After a choice, the rules of a new game keep their own note in place of "Applies when the game next waits for you", which was not true of them.

## The old code beside the new

The option is a line of settings.txt that the game's own box writes too; the old page leaves it as it is. It is not among the choices kept in the account, so a computer's On does not reach a phone.
