# Review: claude/error-reports-sweep (the game stop in German commentary, and one test)

Code reviewer 4, 2 January 2027. Commits `21a46cad` and `d96c6f60` on main `024f8876`: `tools/recomp/crashguards.py` and its test, `web/test/cloud.test.js`.

## Head `d96c6f60`

**Ready, no finding.**

What can a player no longer see or do? Nothing. In German the one sentence that could not be read is now a real one. The other nine languages have 7 lines there, so the guard never acts in them.

### The author's three questions

- **The count and the compares.** The game itself reads an event's count at 0xb68794 + 18 * event (0x6d8d5f, 0x6d71a8), so 603 is at 0xb6b1fa. The count and the line are both signed words for the game
  (0x6d8d66, 0x6d7984), as in the guard. In the running game the count read there is 5 with the German file and 7 with the English one.
- **Another place that changes a waiting event and keeps its line.** None in match_events.cpp (0x6d5800 to 0x6dc000, every write of a word to memory read): an entry's event is written at 0x6d722e, after its
  own line is drawn, and at the two places the author names, 0x6d61f8 and 0x6d622b. The other writes only set or clear the "in parts" bit, or empty an entry. Event 604 has its 2 lines in all ten languages.
  All twenty event files I have (the game's and a season database's) have a text for every line of every event.
- **Can the changed line matter to anything but the text?** No. Only the text, its sound and its time on the bar are looked up with it (every use of 0xb68790). In a whole match with the line of
  event 603 set to another one, twice, the saves differ in **one byte of all 109 files**: the line's number in the match report's own list (`computer events1.tmp`). Result, players and the days after are the same.

### Also looked at

- **Careers that already hold such a line.** The report takes the last line for one past the end (0x6d8d6e), so an old save, or one opened in another language, is safe without the guard.
- **`cloud.test.js`.** The seal is 32 bytes in 43 letters, so the last letter carries two bits that count for nothing; the first letter always counts. Only the test changes, and it still checks the same thing.

### Run

- `test_crashguards.py` against the original program: PASS, the five new cases too. `cloud.test.js`: 44 pass.
- An engine built from this head, and one from a test build of mine without the guard that logs event 603 (native, Charity Shield, Fastest, several random starts, the German lines in the place of the
  English ones). In one of the German matches the fault came by itself: line 5 of 5 (counted from 0), whose text address was 0. With the guard's rule the same match has "nimmt das Tempo aus dem Spiel ..".
  Line 6 gave bytes of some other text as the address (0x20736120).
- The same match on this head and without the guard, no line past the end: the same save, byte for byte, in English and in German.

Not run: the browser build, so the stop itself was not seen (the native program reads on over the bad address); the screens in German; the same-save runs. CI: only "Vault in Firefox and WebKit" ran on
this head, green. Web and Native start with a pull request, by hand, or on main: look at them after the merge.
