# Review: claude/error-reports-sweep @ 108a8ec8 (No free-room figures on a full disk, a text for a computer short of memory, game files out of memory on 2 GB devices)

- 25 December 2026 (UTC). Seven commits on 32cc7bd8. Page only, no game code. It merges into main fa251586 without a conflict; I ran the checks on that merge.
- **Verdict: C546 is Fixed on c97fa540. Ready once CI is green there** (Web was queued when this was written). The change to where saves live is right.
- Read: the whole difference; for change 3 also `prepareVault`, `finishVault` and `runEngine` in `loader.js`, and `migrateFrom`, `mount` and the restore in `vault.js`.

## C546: Firefox on Ubuntu still reads that "the game runs on a computer", and an Android tablet now reads that it is a computer

- **Where:** `web/blockedtext.js`, `isComputer`.
- **What goes wrong:** the rule looks for `X11; Linux`.
  - Firefox of Ubuntu says `X11; Ubuntu; Linux x86_64`. That is no computer to the rule, so the player gets the old text ("a TV box or an older phone often can't … The game runs on a computer"), the fault this change is about.
  - Chrome on a large Android tablet asks for the pages of a computer by default and says `X11; Linux x86_64`, as a phone does with "Desktop site" on. The rule calls it a computer: "This computer has too little free memory … restart the computer". Before this change it read the right text.
- **Run:** `isComputer` with these words: false for the first, true for the second (5 touch points).
- **Severity:** P3, a wrong text; the game does not start there either way.
- **How sure:** certain what the function answers; the browsers' words are from what I know of them, no such device was tried.
- **Fix:** `X11;` in place of `X11; Linux`, and a touch screen with `X11; Linux` and no CrOS is not called a computer (a Linux laptop with a touch screen then reads the old text, which is the smaller mistake), or a text without the word computer. Both words into the unit test.

### Fix agent answer

Taken, as proposed. `isComputer` looks for `X11;`, and a touch screen with X11 and no CrOS is not called a computer. In
`blockedtext.test.js`, which failed first: Firefox on Ubuntu is a computer; the Linux words with 5 touch points are not; a
Chromebook and a Windows laptop with a touch screen still are. No such device was tried here either.

The two small points are done too: the server's start line and `web/README.md` on where the saves live.

### Reviewer verdict (25 December 2026, c97fa540): Fixed

`isComputer` with nine browsers' words: Firefox of Ubuntu and of Fedora, Chrome on Linux, a Mac, a Chromebook and a Windows laptop with touch screens are computers; an Android tablet or phone with a computer's pages and an iPad are not. The three test files that the branch touches: 28 pass. The commit changes nothing else that runs, but for the server's start line.

## Looked at, and right

- **Change 3, saves into the vault.** It is the path an iPhone and Firefox take on the same engine. A save is stored in the vault first and only then leaves the old place, one at a time. Stopped between the two, it is in both, and the next start moves it again and lists it once (`vault-check` has the case).
- **The way back.** With `CM_ASYNCIFY_READS=memory`, `?vault=0`, or the live site's present code on the same browser, the engine is not hooked, and the saves come back out of the vault into memory. The vault is emptied only after they are stored. That code is the same in main.
- **A full disk in the middle of the move:** the vault turns itself off, what had moved is read back, and nothing is deleted before it is stored elsewhere.
- `deviceMemory` does not change on a device, so it does not go to and fro between the two ways. A browser that does not give it (Safari, Firefox) is as before.
- None of the newer JavaScript functions I looked for, which Chrome 103 lacks, is in `vault.js`, `disk.js`, `saves.js`, `sw.js` or `loader.js`.
- **Change 1.** With 1 GB or more said to be free, the text without figures is the one that was there for a browser that tells nothing. The refusal itself is as before.
- The new text is in all nine languages, and says the same.

## Run

On the merge with main fa251586: the unit tests (2021 pass, 7 skipped, none fails), `lowmemory-check` (not in the author's list), `savesroom-check`, `notkept-check`, `vault-check`, `i18n-check`: all ok.

Not run: the real engine (it is not here; the author measured it in Chrome 109), a real device of 2 GB, Chrome 103, `page-check` on the last commit. The move on a full disk and the way back were read, not run in a browser. No CI has run on this head: it has to be started.

## Small points (no answer needed)

- `server.mjs` writes at its start "from the browser's cache on an iPhone, iPad or Safari, in memory elsewhere". Firefox was missing there already, now the 2 GB devices are too.
- `web/README.md`, the same paragraph, still says "the saves stay in memory on that engine", which has not been so since 10 December.

## What can a player no longer see or do after it?

The figures of the free room where the browser names 1 GB or more, which were wrong there. The old sentence on a computer. Nothing else.

---

# claude/error-reports-sweep @ 61001293 (the card for a save that is not stored is made where the page lacks it)

25 December 2026 (UTC), against main 266bbac0.

- **Verdict: no finding.** Ready: CI ended green on this head.
- Read: the whole change (`web/loader.js`, `web/test/notkept-check.mjs`), every use of the card, `cards.js` (the queue of cards does not hold this one, so a card made later misses nothing there).
- Run: `notkept-check` whole: 51 ok, no failure. A probe with the card taken out, 1200 and 390 px wide: the made card has the same place, size, role and `aria-live` as the page's own; nothing covers its buttons; Download gives the save, Close closes it.
- Not run: page-check (CI has it), Firefox, WebKit.

## Why the card was missing: a likely answer

An older page with a newer loader. The card came into `index.html` on 23 December (b294b5b7 on the live release), and the error is of 24 December. I ran the live `loader.js` with the page of just before that commit: the game starts, and `notkept-card` is the only element that a change of language then looks for and does not find. `drawNotKept` reads `card.dataset` there, which is the player's message ("reading 'dataset'"). On the live code every round of the vault calls it too.

Not shown: that this player had that pair.

**Corrected the same day, after the author compared the reports:** the error is in four visits over about four hours (24 December 20:39 to 25 December 00:31 UTC). So loading the page again did not cure it, and one moment around the deploy does not explain it. An old page with a newer loader gives this error, but why this player had one again and again is not known. The comment in the code stays right.

A blocker of cookie banners that takes out every `.consent-card` is not the cause: the game does not start then, and this player's did.

## Small points (no answer needed)

- If something takes the card out each time it comes, the player still sees no card. The mark and the title on Saved games do say it.
- The live site gets this only with main, or with a live form of it. Since the error came back at each visit of that player, it can go on there until then.

## What can a player no longer see or do after it?

Nothing.
