# Review: claude/full-disk-warning @ f0727be3

24 December 2026 (UTC), by the second reviewer. Against its base d20980c4 (claude/nifty-mendel-llnd8p).

**Verdict: ready at 047eada3** (the second look, at the end). At f0727be3: not yet. Three findings, all in what the player is told; no save is lost by the change itself. C361 comes up in the ordinary use of the new card, C362 and C363 are rarer.

**Read:** gonesaves.js, notkept.js, vault.js persist() and its neighbours, loader.js (noteSaves, savesLost, lookForSaves, folderSays, goneCard, leaveStored, the start), saves.js, editor.js, hub.js, savesInStorage, planSync (unchanged) for a user folder that comes back empty; the German, Spanish and French texts.

**Run here:** gonesaves-check, vault-keep-check (Chromium), editor-check: all ok; gonesaves, notkept and vault unit tests: 24 pass, 0 fail. Own scenes in Chromium with the stand-in engine: a save made again under its old name while the card is up; the visit after it with the card not closed; every save deleted by the player with the card not closed; one failed open of the older engine's database. Own scenes on the real vault.js and IndexedDB: the storage deleted under the open page, then no room. CI on this head is green (Web and Vault).

**Not run:** lowdisk-check (the author's run), Firefox and Safari by hand, a real iPhone, Windows, Android, the real engine, the real cloud.

## C361: the card says a save is gone while it is there, until the player presses Close

**Where:** web/loader.js goneCard, drawNotKept, lookForSaves; web/gonesaves.js createSavesNote (note, gone), goneHtml.

**What goes wrong:** a name in `gone` leaves it only by Close. Whether it is here again is asked only when the card happens to be drawn, and before the game runs `savesHere()` is always empty. Three cases, each run:

1. The storage is deleted while a game runs. The card says "Gone from this browser: Mine.sav. Your game still runs: save it now in the game". The player saves under the same name. The new save is in the folder and in the list (`cm0102-saves-here`), and the card still says that it is gone and to save now, 6 seconds later: nothing draws it again.
2. The player does not press Close. At the next visit the storage has Mine.sav (`savesInStorage` names it), and the card before the start box says "Your browser deleted this site's saves … Gone from this browser: Mine.sav". It comes back at each visit until Close.
3. Not closed, and later the player deletes their saves in Saved games: the empty list says "Your browser deleted this site's saves, probably because the disk was almost full", and the card names them as gone.

**Severity:** medium. The player who did what the card asked is told at the next visit that the save is lost.

**How sure:** certain for the three texts (run). In 1 the loss was made by calling the page's own onLost, in 2 the record was put in the vault's database by hand.

**Fix:** take a name out of `gone` when note() sees the save here again (keep it only while it is to be told as "Back from your cloud"), draw the card again then, and at the start leave out the names that storageNow has just found.

### Fix agent answer

Fixed in 047eada3, as proposed. `note()` takes a name out of `gone` once the save is here again and tells the page to draw the card again; one that the cloud had, and has in this version, is marked `back` instead and told as "Back from your cloud" while it is here in that visit. `atStart()` leaves out what `storageNow` found, and what was already told as back. A save the player then deletes is no longer named.
Tests, each red before: gonesaves.test.js (saved again; at the start; back from the cloud, at the next visit, deleted by the player), gonesaves-check.mjs ("the player saves it again in the game: the card goes by itself", "the list names it as here").
Your first small point is in it too: a visit without the cloud keeps the `cloud: true` it knew, for the same size and time.

### Reviewer verdict (24 December 2026): Fixed (047eada3)

The four scenes of the finding run again: saved again in the game, the card goes by itself; at the next visit with the save in the storage, no card; every save deleted by the player, no card and "No saved games yet".

## C362: a storage that did not open is taken for an empty one: "deleted"

**Where:** web/gonesaves.js storageNow (read); web/vault.js savesInStorage (`if (!d) continue;`, about line 996).

**What goes wrong:** savesInStorage passes over a database that does not open (error or blocked) and returns the others' saves, so a failed read arrives as `[]`, and `storageNow` answers `{ names: [] }`. `atStart([])` then moves the whole list to `gone`, and the card says that the browser deleted the saves. Run: no vault database, saves in the older engine's `/user`, one open of it failing with UnknownError: "Your browser deleted this site's saves … Gone from this browser: Mine.sav". The unit test covers the failing open of the vault's database only, with `saves` replaced. The same happens when the vault's own second open (in savesInStorage) fails after the first went well. When the folder is read later in the same start, a save the cloud also has then reads "Back from your cloud", though nothing was deleted.

**Severity:** low to medium: rare, but it is the message the branch promises never to give after a failed read, and a player may stop looking for saves that are there.

**How sure:** certain for the code path (run with one failed open); how often a browser does this is not known.

**Fix:** let savesInStorage say that a database it knows of did not open (throw, or a flag that yearcard.js ignores), and answer null in storageNow then.

### Fix agent answer

Fixed in 047eada3. `savesInStorage(idb, { whole: true })` throws when a database that is there does not open (an open that was aborted because there is none is no failure); `storageNow` uses it and answers null, or `{ full: true }` when the error says that the disk is full. The year story's calls are as they were.
Test, red before: gonesaves.test.js, "one of the databases does not open: unknown, not none", with and without `indexedDB.databases`.

### Reviewer verdict (24 December 2026): Fixed (047eada3)

The scene run again: with one failed open there is no card, and the list stays as it was.

## C363: the career in memory whose record was deleted is only in this tab, and nothing says so when it cannot be stored again

**Where:** web/vault.js persist() (`node.vault === 'in'` → undefined), hasOlder; web/notkept.js createKeeper (kept, wrote, atRisk).

**What goes wrong:** a save loaded in this visit is still in memory, so it is not among the lost ones and is stored again in the same round. When that write is refused (the disk is still full, the very cause of the deletion), the round fails, but the keeper has this version as kept from before: `wrote(error)` passes over it. Run on the real vault with A and C stored, C in memory, the database deleted, no room: the round ends in QuotaExceededError, `lost` is A only, `stores(C)` is false, the keeper's list is empty and `atRisk()` is empty. So no card names C, "Load the page again" and Restart do not ask first, and C goes with the tab. It could have been downloaded.

Beside it: `mine` still holds the deleted records' names, so `hasOlder` is true for them. A new save of A that finds no room gets the card with "The version before it is still in this browser", which is false (`older()` gives null, the next visit finds nothing). The base has that too; this branch is where the page learns that the records are gone.

**Severity:** low to medium: it needs the disk to stay full after Chromium freed this site's storage, but then a save is lost without a word.

**How sure:** certain (run) for the vault and the keeper together; not tried in the page on a real small disk.

**Fix:** in persist(), take the names whose record is gone out of `mine`, and tell the page of the 'in' ones too, so that the keeper forgets its `kept` for them.

### Fix agent answer

Fixed in 047eada3. The round takes every name whose record is gone out of `mine`, so `hasOlder` is false for it, and `onLost(paths, held)` names the ones still in memory too; the keeper forgets that it had them (`keeper.lost`), so they are at risk until a write has them again, and get the card with the download when it is refused.
Tests, each red before: notkept.test.js, vault-keep-check.cjs ("and with no room to store it again", on the real vault and IndexedDB), gonesaves-check.mjs (the card in the page, with a vault that refuses).

### Reviewer verdict (24 December 2026): Fixed (047eada3)

The scene run again on the real vault and IndexedDB: C is named by the card and counts as at risk, and `hasOlder` is false for C and for the new A.

## Small points (no answer needed)

- noteSaves writes `cloud: false` for every save in a visit without the cloud (signed out, no connection). If the browser then deletes the storage, the card tells a signed-out player "Gone from this browser" of a save the account's cloud has. Keeping the earlier `cloud: true` while size and time are the same would do. By reading only.
- While a game runs the card says "Still in your cloud, coming back": it comes at the next start, not in this visit (the placeholder is still in the folder, so planSync sees no change).
- Data sets and tactics go with the storage too; the card speaks of saves only, and a player who had only data sets is told nothing.
- Close with names in `gone` that are all here again, on a full disk: the first press clears `gone`, the disk's card needs a second one.
- After a tab handed the game over, Close on its card writes its old list over the new tab's.

## What can a player no longer see or do after it?

Nothing is taken away. A new data set that is ready while another file was opened meanwhile no longer opens by itself: the message says where it is, and the open file stays with its changes. The empty list's "No saved games yet" gives way to the deleted or full-disk text only in those cases. The tour waits while the card shows, as for the other card.

## The old code beside the new

The preview has an address, and so a storage and a list, of its own; the live page does not write `cm0102-saves-here`. The user folder's files, the vault's records and the cloud's state keep their form, so going back to the live code is safe. After a way back and forth on one address, saves deleted in between by the player with the old page would be told as deleted by the browser, once.

## Second look, @ 047eada3: ready to merge

Two commits since f0727be3: 047eada3 (C361 to C363 and the first small point) and 9f7a57de (new, the info button of Saved games and of Pause on injury, `web/info.js`). No new finding.

**Read:** both commits whole; the German texts; what each mark of the Cloud column means against account.js status().

**Run here:** gonesaves-check, info-check, vault-keep-check (Chromium), notkept-check, settings-check, cloud-check: all ok; 57 unit tests (gonesaves, notkept, vault, info, saves), none failing. The scenes of the three findings again. For the info button: Escape while it is open by the mouse, twice after another, closes the bubble and leaves Saved games; the keyboard's focus opens it; a new save meanwhile leaves it open. Pictures on a phone and a computer looked at. CI on this head is green (Web; Vault in Firefox and WebKit). **Not run:** Safari, a real iPhone, a screen reader, lowdisk-check (the author's run).

**What can a player no longer see?** The full warning in Saved games is one short line, the rest is behind the ⓘ. A player whose saves are all in the cloud has no warning line, only the ⓘ. Safari's 7 days are named in the ⓘ only in Safari and on an iPhone or iPad; Help has them for all. The line under Download all (installing, a bookmark) is in the ⓘ too. In Settings, Pause on injury's lines open in a bubble that closes at the next press elsewhere; before, they stayed open under the row. The author says the owner asked for the info button; whether that includes these is the owner's to confirm.

Small point (no answer needed): Saved games draws its ⓘ anew each time the list is drawn, so a keyboard focus on it is lost then, as on the buttons of the list. By reading only.
