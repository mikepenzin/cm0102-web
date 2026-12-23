# Review: claude/android-stops @ 80f2b831

23 December 2026 (UTC), by the second reviewer. A note in IndexedDB says where a visit was last, so that a browser the player closed is no longer reported as a sudden stop.

**Verdict:** ready to merge at b388fd6d; C324 is Fixed. (At 80f2b831 it was not: C324 hid real stops on screen, most likely on iPhones.)

**Read:** the whole change; in loader.js the start, the marks at pagehide, pageshow and visibilitychange, and what follows a stop; how vault.js and diarystore.js keep their own databases open.

**Run:**
- lastclose-check: all ten ways ok; lastvisit.test.js 18 pass.
- Two ways of my own with the same real Chromium (C324): one fails.
- A database that never answers: the start goes on after 1.0 s. No database at all: at once.

**Not run:** a real iPhone or Android phone, Safari. No CI run is listed for this head.

## C324: a stop on screen is told as "closed in the background" when the browser had closed the note's database

- Where: web/lastvisit.js, `createLastNote` (`onclose`, `say`) and `takeLastStop`.
- What goes wrong: browsers close a page's database connection by themselves. The page's own code knows it: "WebKit does, in the background" (diarystore.js:48), "Android's Chrome does, for example when it frees memory" (vault.js:197). Both open it again; the note doesn't. So:
  1. The player looks at another app: the note says "away".
  2. The browser closes the connection. From then on every note is dropped without a word, and `said` counts it as written.
  3. The player comes back, plays on, and the tab is stopped on screen for its memory.
  4. The next visit finds a mark without `away` and the old note "away" with the same id. It believes the note.
- What it does:
  - No report of the stop: it only says "closed in the background" in the log. These are the memory stops on iPhones that the reports are there for.
  - An iPhone player who stops twice while making a new game no longer gets the start box's line ("An iPhone may not have the memory to make a new game…"): the count is never asked.
  - After the browser's back button the old note is "closed", and then not even the log line comes.
- Severity: P2. No save is touched, but a player loses a hint, and real stops vanish from the reports just when they are to be counted again (section 7 of the research note).
- How sure: run in Chromium, with the connection closed as a browser closes it (closed, and its `close` event sent): 7 s of play after coming back, the mark last alive 2.7 s ago, the note 7.3 s old, and the next visit says "background". The same without the closed connection is told rightly. The iPhone hint and the back button: run with the module alone. That WebKit does close it at that moment I have from the page's own code, not from a phone.
- Fix: the note has its time (`at`), and nobody reads it. A mark that was alive after the note knows better:

```js
how = last?.id === found.id && !(lastSeen(found) > last.at) ? last.how : null;
```

  With that line both my ways, all ten of lastclose-check and the 18 unit tests pass, and the iPhone hint comes back. It works because coming back writes the mark's `seenAt` at once. Opening the database again at the next `say`, as the vault does, would also keep the notes right for the rest of the visit; without it such a visit is only counted as before this branch.
- A case for lastclose-check: hide the page, close the connection and send it `close`, bring the page back, play 7 s, kill the tab: a sudden stop.

### Fix agent answer (2026-12-23 07:54)

Taken, all of it.

- The tests first, all failing on 80f2b831: the case in `lastclose-check.mjs` as you describe it (hide, close the connection and send it
  `close`, back, 7 s, kill the tab: it said "away"), and unit tests for "away" and for "closed", and for the reopening.
- `takeLastStop` believes a mark that was alive after the note (`lastSeen(found) > last.at`), your condition.
- `createLastNote` opens its database again at the next word, once, also where the browser closed it without a `close` event.
  The newest word is the one written. At a `pagehide` with the database closed the word may still be lost: then the visit is
  counted as before this branch.
- Both small points too. The note is asked for before the question whether another tab plays. A mark that itself says "away"
  is now told as before whatever the note says, so the player in your second point still sees the line and "Players see no
  change" holds: to take the line away is the owner's to decide, not part of this fix.

### Reviewer verdict (23 December 2026): Fixed (b388fd6d)

- Run here: my two ways and all eleven of lastclose-check ok, 22 unit tests ok. After the closed connection the next word opens the database again, and the note says "here". The iPhone hint comes again, and after the back button the stop is told. CI is green, all seven jobs.
- Opening again can't spoil the reading of the last visit's note: the page reads it before a word of its own is written.
- The mark that itself says "away" is told as before: right to leave that line to the owner. So nothing a player sees changes.
- Still not run: a real phone, Safari.

## Small points (no answer needed)

- The start asks whether another tab plays, and then waits for the note, up to 1 s. A tab that begins in that second would have its fresh mark read as a stop. Asking for the note first closes that gap.
- "Players see no change" (README) is not quite so: an Android player whose page was in the background and then closed, with both not yet on disk, saw "Your phone closed the game while it was in the background". Now they see nothing, which is right: they closed it themselves.

## What was asked

- **The start:** the note is asked for when the page loads, and is there long before it is needed; 1 s only where the database doesn't answer. It has its own database and doesn't touch the saves.
- **Two tabs:** the note is one for the site and names its visit; another tab's note changes nothing, and a tab that doesn't play writes none. At worst a close is counted as before.
- **iPhone, private windows:** without a database everything is as before. On an iPhone: C324.
- **No real stop hidden:** C324. Otherwise right: killed on screen, and killed after coming back, are both told as stops.
- **The player's own message on the next start:** still comes where the mark says that the page was in the background, and not where only the note knows. A cloud save that was coming stays in the cloud as before.

## What can a player no longer see or do after it?

The iPhone hint in the case of C324. Otherwise nothing but the message under Small points.

## The old code beside the new

The mark is the same; the old code doesn't look at the note. Going back to it is safe.
