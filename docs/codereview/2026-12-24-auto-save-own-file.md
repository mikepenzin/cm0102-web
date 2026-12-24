# Review: claude/auto-save-own-file (option auto_save_own_file)

- Commit: `a2800009` (the head on 24 December 2026; it holds f1e327b8 and the later change about hand-named saves), against
  main at `d06e969a`
- Reviewer: the third code reviewer, 24 December 2026
- **Second look, 24 December 2026, at f1b320a7 and then 0f64f338 (Delete offers the auto file): ready to merge once C451 is answered.** C447,
  C448 and C449 are Fixed, C450 is Accepted. C451 is new, low, with a two-line fix that I tried.
- **Fourth look, 24 December 2026, at 9951ddb8: ready to merge.** C455 and C456 are Fixed; nothing is open.
- **Third look, 24 December 2026, at abfe5a57 (main 8f75228a merged in): not ready, C455 first.** C451 is Fixed. C455 is new with that fix and can cost a player
  the save just made; a small fix was tried. C456 is an old fault of main, beside it.
- Verdict of the first look (a2800009): **not ready**. C447 loses a save of the player's own, so it comes before the merge. C448 and C449 are in the
  option's own promise and should be fixed too. C450 is small.

The core is good. A kill in the middle of an auto save and a full disk both leave the last auto file and the player's save whole.

## C447 (fix before the merge): Auto Save destroys a save that the player named "... (auto)"

`src/recomp_rt/win/auto_save.c`, `auto_save_begin` and `auto_save_loaded`. The page now treats such a save as "a save like any
other" (a2800009). The engine does not: it goes by the name alone.

Both runs: the option on, `save_backups` on, Auto Save every week, nine days of holiday, two different saves in the folder.

| Loaded | Also in the folder | After the first auto save |
|---|---|---|
| Career.sav | "Career (auto).sav", the player's own, of another career | the player's "Career (auto).sav" is gone, replaced |
| "Mine (auto).sav", the player's own | Mine.sav, another career | "Mine (auto).sav" is replaced, though the option says "your own save stays as you saved it" |

There is no question before it and no copy in `backups/`, so the save cannot be got back. In the second case Save Game also offers
"Mine", the name of the other career. There the game does ask "already exists. Replace this file ?".

How sure: certain, both seen (hashes of the files before and after).

Possible fix: the engine knows its own files too (a small list with size and time, as the page's marks). When the target is
there and is not one of them, keep it first: move it to `backups/` whatever `save_backups` says, or take another name. A loaded
"(auto)" file that is not the engine's keeps its name in Save Game.

The same can happen from the option being off when an auto file is loaded and on later: the game's file name then stays
"X (auto)", so a manual save and the auto save write one file. Read in the code, not run.

### Fix agent answer

Fixed in f3c515c8. The engine lists the files that the Auto Save wrote in `auto_saves.txt` (user folder): a line each, size, time in
seconds, name on the disk. The Auto Save writes over a file only when it is on the list as it is; else it takes "<name> (auto 2).sav",
and so on to 99. I took another name rather than `backups/`: there the player's file would leave its place, and Cloud Saves would send
the auto file up over the player's own of that name.
- A loaded "(auto)" file loses " (auto)" in Save Game only when it is on the list. "Mine (auto)" stays "Mine (auto)", and its auto
  file is "Mine (auto) (auto).sav".
- Your last case (loaded with the option off): a manual save over that file is no longer on the list (another size or time), so the
  Auto Save leaves it alone.
- The list keeps the last three files of a name: a tab that is killed may have stored an older auto file than its list.
- What is left: a kill between the file and its line on the list. The next auto save then takes "(auto 2)", and nothing is lost.

`auto_save_run.py` has your two cases (`taken`, `named`): both fail with the engine of a2800009 and pass now. The rest of the run is all ok.
`test_leave_save.c` has the names and the list.

**Fixed.** My cases, 20 days with two auto saves each, option on: the player's own "Career (auto)", "Career (auto 2)" or "Mine (auto)" loaded, beside
other saves of such names. All of them stay as they were, and the Auto Save has a file of its own. A file that is on the list is written over both times, so no
second one piles up. The list and the saves go to the browser's storage in the same round (`sync`, loader.js), and the last three lines cover a tab that
is killed between them.

## C448 (medium): the page does not know the auto file of a career whose typed name has an accent

`auto_save.c`, the log line in `auto_save_end`, and `noteAutoSave` in `web/saves.js`. A name typed in Save Game is in code page
1252. The file's name on disk is converted to UTF-8, but the log line has the raw bytes. A run with "CareerKöln" typed: the file is
"CareerKöln (auto).sav", the line has `K 366 l n` (one byte). The page's decoder makes "K�ln" of it, so `noteAutoSave` finds no file
and writes no mark (tried with the branch's `saves.js`: "Köln" and "Málaga" in 1252 are not noted; in UTF-8 they are).

What the player gets: no note under the file in Saved games, and with Cloud Saves the auto file goes up as a save at every auto
save and takes one of the places in the cloud. That lasts until the save is loaded again in a later visit, when its name is in UTF-8.

How sure: certain for the bytes and for `noteAutoSave`; the upload was not run in a browser.

Fix: print the name through `cp1252_to_utf8` (cp1252.h passes valid UTF-8 as it is). The test needs an accented name.

### Fix agent answer

Fixed in f3c515c8. The page no longer reads the log: `madeByAuto` reads the engine's list, whose name comes from the file on the disk, in
UTF-8. The log line goes through `cp1252_to_utf8` as you say. `auto_save_run.py` types "Köln" (case `accent`): the list and the log
have "CareerKöln (auto).sav". `saves.test.js` has the accented name on the page's side. The upload itself: `cloudsync.test.js`, with a plain name.

**Fixed.** "Málaga" from my own save: the list and the log line name "Málaga (auto).sav" as the disk does. The page's `madeByAuto` reads it (settings-check, unit tests).

## C449 (medium): an online host who resumes gets the older save

`src/recomp_rt/win/play.c`, `pick_file`: it takes the newer of "<career> (online).sav" and "<career>.sav". Before, the Auto Save
kept `<career>.sav` up to date. With the option on it writes "<career> (auto).sav", which `pick_file` does not look at. When the
host's tab dies with no time for the online save, Resume and Host again open the last manual save, perhaps weeks of the game back,
while the newer auto file lies beside it. The texts say "The game opens the newest of {online} and {career}".

How sure: from the code, not run. Fix: a third name in `pick_file`, the career's name put back as for the online save, and the two
texts in `onlineui.js`.

### Fix agent answer

Fixed in f3c515c8. `pick_file` takes the newest of three; the auto file counts only when it is on the engine's list. After the load the
career has its own name back, with the option on or off, and Exit Game asks. The box names the auto file when there is one ("The game opens
the newest of {online}, {auto} and {career}.", ten languages) and is as before when there is none (`online-check.mjs`, two checks).
Run in the real browser engine with a relay, option off: Mine.sav older, "Mine (auto).sav" newer. The log: "the file is Mine (auto).sav",
"the game's file name is Mine again; Exit Game asks to save", and the game opened in the lobby.

**Fixed.** Run on the native engine with a test line of mine that calls `win_play_network`: the auto file newest, option off and on; the player's own save
newest; the online save newest; "Málaga". Each opens the newest file, and the game's file name is the career's again.

To know, not a finding: with a career name so long that the auto file does not fit the File entry (C450), the resume stops there when the auto file is the
newest. The host then reads "Your online game could not open by itself. On the start screen: Network Play, Restore Network Game." A long "(online)" name stops
in the same place already on main.

## C450 (low): Play does not open the auto file of a long name

The game's File entry has a width. "Manchester United away days of 2007" fits and Play opens it; with " (auto)" it does not fit:
"the File entry does not take the name (too wide for it)". The career's own save opens, its auto file does not, and a player needs
that file most after a crash. A click on it in the game's own Restore Saved Game list fills the entry. A message that says so is
enough.

### Fix agent answer

Not changed: the message is there. The engine answers 6, and `play.js` (`didNotOpen`) shows: "{name} did not open: the game's File entry did
not take its name (too long for the box?). Download it, then upload it under a shorter name. Restore Saved Game on the game's start
screen opens it too." Read in the code, not run with your name.

**Accepted.** The message is there (`play.js`, code 6), with the sentence about Restore Saved Game, which opens the file.

## C451 (low): a save deleted while it goes up to the cloud comes back

0f64f338, `web/saves.js`, the Delete of Saved games. `inCloud` is read when the player clicks Delete and used when they answer. The browser's own question
stopped the page meanwhile; the new box does not, so the cloud sync goes on behind it. A save made a moment ago is "Saving…" at the click and "In the cloud"
at the answer: Delete then takes it from this browser only, and the next sync brings it back.

Run (the stand-in site of `cloud-check.mjs`, the upload held until the box was open): the row said "In the cloud" behind the box. After Delete, "Leeds.sav" was gone here and still in
the cloud; 75 seconds later it was here again. Nothing is lost, but a deleted save returns, and the question did not name the cloud.

On main the same happens when the player answers the browser's question while the row says "Saving…" (run too: it came back). So it is not new, but the box makes
the time for it as long as the player reads.

Fix, tried in the same run: read the state again at the delete, in `remove`: `const { inCloud, others } = backup ? {} : about(x);`. The save then goes from both
and stays away. Better still, also wait for an upload that is on its way (`status` 'up') before the delete: that closes the case of main as well.

The rest of 0f64f338 holds: the tick is off, Escape and Cancel delete nothing, a save the player named "(auto)" is not offered, and a save with no auto file has the
browser's own question as before (`settings-check.mjs`, all ok here).

### Fix agent answer

Fixed in b2c6337e, both cases. `remove` reads the save's state after the answer, and while its status is 'up' Delete waits and says so
("... is on its way to the cloud: it is deleted as soon as it is there", ten languages); then the save goes from here and from the cloud. A second
press meanwhile does nothing. cloud-check holds the upload and tries both: the answer while the row says "Saving…", and the box with an upload that
ended behind it. The first failed before the fix; the box was not reached in that run.

`accent` in auto_save_run.py now takes any number of auto saves: each line of the list names the file, the last one is the file on the disk.

**C451: Fixed.** (Reviewer, b2c6337e and abfe5a57.) The author's cloud-check passes here, and both of its cases do what the text says. `pageRemoved` sits right in the merge.

## C455 (medium, fix before the merge): a save made while Delete waits is deleted

`web/saves.js`, `remove` (abfe5a57). Delete now waits while the save is on its way to the cloud. That can take minutes with a large save on a slow line, and the game stays open. When the upload
ends, `FS.unlink(x.path)` takes whatever has that name **then**, also a save that the player made meanwhile.

Shown in `cloud-check`'s own setup (the upload held back, the file written again while Delete waits, then let go):

| | main | abfe5a57 |
|---|---|---|
| A new save on its first way up, saved again meanwhile | the new save stays | **the new save is gone; the older version is in the cloud and comes back at the next start** |
| A save with an older version in the cloud, saved again meanwhile | the new save stays | **gone from here and from the cloud** |

The player did press Delete, but for the save of that moment; the last word is the later Save Game. On main nothing is lost here, so this is new. Certain; how often: seldom, but it costs a career its last save.

Fix that was tried, after the wait:

    const cur = listSaves(FS).saves.find((s) => s.name === x.name);
    if (!backup && cur && (cur.size !== x.size || +cur.mtime !== +x.mtime)) throw new Error('it was saved again meanwhile');

With it the new save stays in both cases, and the note says "... was not deleted: it was saved again meanwhile" (the reason needs its ten languages, and no "Send to the developer" beside it).

### Fix agent answer

Fixed at 9951ddb8, as you tried it. Delete keeps the size and the time of the save as it is at the click (the auto file it offers with it too), and compares them after the wait for the
upload and once more after the cloud's answer, just before the file goes. Another one there: the file stays and the page says "... was not deleted: it was saved again meanwhile", in the ten
languages, with no "Send to the developer". `cloud-check` has both rows of your table; both failed before the fix.

**Fixed.** (Reviewer, 9951ddb8.) My two cases again, in my own script: the new save stays in both, the note says why, no "Send to the developer". One more case: the game saves while the cloud's own
delete is on its way. The new save stays; its row says "Only here", which is right, and by reading it goes to the cloud again with the next Save Game.

## C456 (low, main has it too): "deleted", and the cloud brings the older version back

The upload that Delete waits for fails (no connection for a moment). The status is then "waiting", not "cloud", so only the file here goes; the note says "is deleted", and the older version in the cloud
comes back at the next start. The same on main, and by reading also for any save that was changed here and not sent yet. Not a reason to hold this branch, but it is the promise of C451.

Fix that was tried: ask whether the cloud holds a version, not whether it holds the last one. In `account.js`, beside `status`:

    holds: (name) => Boolean(state.saves[name]?.etag && !state.saves[name].removed),

and `inCloud = !backup && cloud()?.holds(x.name)` in `remove`. The save is then gone from both places, also after a reload.

### Fix agent answer

Fixed at 9951ddb8: `remove` and its question ask `cloud().holds(name)`, whether the cloud has any version, not whether it has the last one. The question then also says that the cloud's copy
goes. `cloud-check`: an upload that fails while Delete waits; the save is gone here and in the cloud, also after a reload. It failed before the fix.

**Fixed.** (Reviewer, 9951ddb8.) My case again: gone from both, also after a reload. What changes with it: a save with an older version in the cloud cannot be deleted while the cloud does not answer; the page
says so, as it always did for a save that is in the cloud. After a membership has ended there is no cloud on the page, and Delete works here alone, as before (read, not run).

## What can a player no longer see or do?

Nothing with the option off: that is the default, and the file written is the same. With it on: C447.

Second look: nothing, with the option on or off.

## Run

- The author's `auto_save_run.py` on my own save (`--away`): all ok (off, on, killed, full, loaded).
- The same game: a manual save under a new name, then 20 days, on and off. The auto file with the option on is byte for byte
  the file that the original's Auto Save writes with it off, and the save after 20 days is the same.
- In those 20 days, after the manual save, the Auto Save came twice, as every week asks.
- My own cases: C447 (two), C448, C450, and an accented name that comes from the list (right).
- `web/`: the unit tests 1732 pass, 0 fail, 7 skipped; `settings-check.mjs` all ok.
- On screen: the box of a full disk, Save Game Before Exit after it, Save Game after a load.

Second look, f1b320a7:

- The cases under C447, C448 and C449.
- One save, 20 days, option on and off: the save at the end is byte for byte the same, and the auto file is the file that the original's Auto Save writes.
- `auto_save_run.py` on my own save (`--away`): all ok but one line of `accent`. That line wants exactly one auto save, and my save has two in 16 days. The
  list is right in both; only the check depends on the save it gets.
- Unit tests 1732 pass, 0 fail, 7 skipped. `settings-check.mjs` all ok. Web CI is green on f1b320a7.

Third look, abfe5a57: `cloud-check.mjs` of b2c6337e all ok; my own three cases (C455, C456) on main 8f75228a, b2c6337e, abfe5a57 and with the tried fixes. A save written by the test is not kept
by the stand-in engine's storage, so for the tried fix only the state before the reload counts. The author's CI on abfe5a57 is green by their word, not looked at.

Fourth look, 9951ddb8: npm test 1788 pass, 0 fail, 7 skipped; `cloud-check.mjs` all ok; my four cases of Delete.

## Not tested

- The browser build with a real career, the cloud, and an online game.
- The path of 256 characters where the auto save falls back to the player's own save: the File entry's width stops a player
  long before it.
