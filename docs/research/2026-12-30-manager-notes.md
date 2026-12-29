# Can a manager's note on a player be lost?

30 December 2026. A player's report: they write a manager's note on a regen, saying who it is, and think the notes go.

## Answer

1. **Yes, when the player joins your club.** The original deletes your note on a player when his transfer to your club is
   completed. It is the original's own behaviour, the same on the main site and the preview. This is the likeliest reason
   for the report: a note is written on a regen at another club, and it goes on the day he is signed. The player has since said
   that the lost notes were all on players of their own club. **An option of ours keeps them now** (`keep_notes`, section 4).
2. **A small fault of ours, F210 (section 2).** On a phone, text that reaches the page in one go (dictation, a paste) goes to the
   game a letter at a time. Confirm tapped while letters still wait stores only the letters that have arrived.
3. No other loss was found in what was tested (below).

A deleted note does not come back. A save made before the signing still has it. The player can write the note again after
the player has joined: from then on it stays.

## 1. The original's delete

- `finalise_transfer` 0x8c9390 calls `TRANSFER_MANAGER::move_player_to_club` 0x8c9720 at 0x8c950b and 0x8c9579, its only
  direct callers. The second is for the players given in part exchange.
- 0x8c9792..0x8c97a4: when the notes object 0xb7433c, the new club and its manager (club +0xcf) are there, it calls
  `Notes::remove_note` 0x795660 with that manager and the player. Nothing asks what the note says or if it has a reminder.
- The other direct callers of `remove_note`: `replace_note` 0x7956d0 and `replace_note_dated` 0x795710 (remove, then add), and
  Delete on the note's screen (0x796f2c).
- `add_note` 0x7953d0 has no limit and drops no old note. `post_due_reminders` 0x795360 posts the news and removes nothing.

Run: a scratch build put a note on every player (about 7,200) at the first turn and compared the list on each later turn,
with the monkey manager (`tests/seasons/monkey_run.py`, start.sav).

| Run | Notes lost | Of these, on the day the player joined the manager's club |
|---|---|---|
| seed 1, 420 days | 7 | 7 |
| seed 2, 420 days | 6 | 6 |
| seed 2, 800 days | 14 | 14 (7 at Arsenal, then 7 at Crystal Palace, his next club) |

Each lost note has its completed transfer to that club in the log on the same day. The text of every other note stayed right,
through two season changes; the notes stayed when the manager lost his job and when he took the next one. A player his old club
bought after he had left kept his note. Players who came to
the club with no completed transfer in the log kept their notes. No player came on loan in these runs: that a loan deletes the note
too is read from the code only.

## 2. Text cut off by a quick Confirm (F210)

`web/keyboard.js` hands what is typed to `rt_web_type`; `web_feed` (`src/recomp_rt/win/user32.c`) gives the game one letter
per 40 ms at most, because the window procedure keeps only the last letter of a pass. Taps do not wait behind those letters:
`win_poll_events` takes the SDL events in the same poll. So a tap on Confirm overtakes them.

`tests/smoke/note_typing_check.mjs` shows it with the main site's engine of 29 December 2026 in Chromium as an iPhone held
sideways, and reads the notes from the save:

| Handed over | JSPI | Asyncify |
|---|---|---|
| "Regen of Overmars", a letter at a time | whole | whole |
| "Regen of Cañizares, Müller é", a letter at a time | whole | whole |
| "Regen of Marc Overmars, bought from Ajax in 2004", in one go, Confirm at once | "Regen of" | "Regen " |

A note typed at a normal pace is stored whole with one tap on Confirm. How often players meet the fault is not known; it needs
dictation, a paste, or a very quick Confirm.

The fix, inside `#ifdef __EMSCRIPTEN__` of `user32.c`: `web_push` keeps when the page gave each letter, and while a letter
waits, or the last one is under 40 ms old, `web_text_first` leaves the events that came after it in SDL's queue. An event from
before the letter still goes first, so a tap on an entry comes before what is typed in it. For that `win_poll_events` takes the events
before it feeds a letter. **Written, not yet proved: no
browser engine has been built with it.** The PC build is the same code (`gcc -E` of user32.c before and after, equal).

The queue also holds 256 letters at most and drops the rest, and it skips letters outside Latin-1, such as the curly
apostrophe ’ that an iPhone types.

## 3. An old note on a new player

A retired player's record is used again for a new young player (`PLAYER_REGEN::process_regen_queue` 0x7a65d0 calls 0x7abac0).
Notes are found by the record's id, and nothing removes the old one. In the 800-day run more than 760 notes ended on another person.
So a note can seem to change its player: the text is the same, the player is new. The original's own behaviour.

## What was run, and what was not

Run:
- Native: a note, one Confirm, the profile left and opened again, a day played, saved, loaded, a day played, saved, loaded: the
  note is there.
- Native, 60 days: 40 notes with reminders, half one kind and half the other: all 40 stay after their dates.
- Phone, JSPI and Asyncify: typing, accents, one go, as above.

Seen on the screen but not read from a save: a tap elsewhere before Confirm, Cancel, and a text of 280 letters.

The cloud: a save goes up and comes down as a whole file, notes in it. `web/test/cloud-check.mjs` (all ok) has two devices with one
name: the later save goes over the earlier, whose version is kept 30 days; when the cloud's is the later, both are kept, the other
as "(other device)", and a message says so. Not done with a real career, nor from the main site to the preview.

Not tested: a real iPhone or Safari; the preview's engine; Auto Save (only the runtime's save and the Save Game screen);
several managers; a loan (also with the option on); Create club, Create player and Add leagues; nicknames,
Squad Hub and squads over 50. The player's save was not looked at.

## 4. The option "Keep notes when a player joins"

`keep_notes` (`src/recomp_rt/win/keep_notes.c`), off by default as the original; features.js `keep-notes`, Settings, Patches.

- It acts on the one call at 0x8c97a4, which it knows by its return address 0x8c97a9. Delete on the note's screen and an edited
  note go through as before. It works in a running career, for each signing from then on; a note that is gone does not come back.
- What the delete was for: the reason Transfer Prospect (2) makes no sense for a player of your own club, and the note's screen
  does not offer it there (`notes_is_reason_valid_for_staff` 0x796100, at 0x79612f). So a kept note with that reason gets the reason None. Its text
  and its reminder stay. A note with that reason and no text goes, as in the original.
- In an online game the host's setting holds for every manager, as `no_price_complaints`: the notes are in the host's game.
- An old note on a new player (section 3) is left alone: an option that keeps notes should delete none, and that note may
  be the only sign of whose regen he is.

`tests/smoke/keep_notes_run.py` signs a player with a note, off and on, and reads the save: off, the note is gone; on, its text
is there with the reason None. The monkey runs of section 1 with the option on: seed 1, 7 players joined, 7 notes kept, none
lost; seed 2, 6 joined, 6 kept, none lost.
