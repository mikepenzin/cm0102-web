# Review: claude/diary-reader @ 53ddb178

23 December 2026 (UTC). The Career diary's S2: web/savepieces.js reads a save a piece at a time in a worker (diaryworker.js); savedit.js exports `tablesOf`.

**Verdict:** ready after C262. The page doesn't use this code yet, so the finding doesn't have to hold the merge of claude/diary-sync, which contains it.

**Read:** savepieces.js, diaryworker.js and the line in savedit.js whole.

**Run:** the author's tests (58; 113 with year-ledger-fixes merged in: pass). 4,000 cut or damaged saves: each ends well (2,029) or with a message (1,971); 9 took over 2 seconds, in the worker.
**Real saves, made for this review** with the game's own engine: England, Argentina, Croatia and Norway, the manager on holiday, saved after 320 and 370 days. Every club that finished a league was read as if managed (180 clubs, 221 seasons; the numbers are of the save after 370 days):
- **Results:** the record of all 135 seasons that are not Argentine halves is as counted from the matches.
- **Moves:** the biggest signing and sale are career.js's in all 221.
- **Players:** more right than career.js today (C265 in the review of year-ledger-fixes).
- **Trophies:** three clubs have one they did not win, and three a lost final they did not play: C262.

**Not seen:** a person who changes clubs in a real save (made-up saves only), a second season (that game is still playing), a real iPhone.

## C262: a trophy from before the game began is given to the manager's first season

- Where: web/savepieces.js `placed` (the fallback `ends.length === 1 ? ends[0]`, and `leagues`, which holds a league's row of the year it finished in only).
- What goes wrong: the database has winners of 2001, from before the first match. If the club's only run of matches in that competition that ended in 2001 did not end against the row's other finalist, the reader takes that run all the same.
  In the save after 370 days:
  1. **NK Zagreb, 9th in 2001/02: champions of Croatia.** The league stops in December for 70 days, so its autumn is a run of its own, and the database's title of 2001 goes there.
  2. **NK Dinamo: winners of the Croatian Cup.** They lost that final to Hajduk, 2-4 over two matches; the "win" hides it.
  3. **Liverpool: winners of the League Cup.** The cup of 2001 against Birmingham is the database's; Liverpool went out in the autumn. Birmingham, Varteks and Hajduk (of a league) get a lost final in the same way.
- What it does to a player: the diary, its totals, its picture and the shared text show a title nobody won, for good. Liverpool is a common first club, on the default English start.
- Severity: P2. How sure: run, on a real save; the 1,361 rows of the save before its first match show which are the database's.
- Fix: in the save's first calendar year (`since`, with `start` of `marks()`), take a row only when a run ended against its other finalist; with none, it is the database's. And leave out a season's own league for both of its years, unless it is a half.
  Tests: a league with a winter break of over 60 days and a title of the year before; a cup won the year before and left in the autumn.

## What was asked

- **C229's conditions:** kept (seen again in claude/diary-sync, where they are used).
- **A file cut off or changed while it is read:** ends with its message; nothing is half kept.
- **C248:** the marks are split and have a unit test. Closed with this branch.
- **A mark that makes two careers one, or one two:** none in the real saves: 221 seasons, 221 marks, each the same after 320 and after 370 days.
- **savedit.js:** one word, `export`. Nothing that reads saves today changes.
- **Leagues outside England:** Argentina's halves are right (River Plate's two titles; Olimpo's title of 2001 is rightly left out). Norway's calendar years are right.

## Small point (no answer needed)

After play-offs the players have more league goals than the table (all ten English play-off clubs in the save), so `peopleOf` in diary.js calls their top scorer and best player not certain for good. The same as C263.

## What can a player no longer see or do after it?

Nothing; the page doesn't use it yet.
