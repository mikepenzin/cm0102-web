# A browser guest's quick presses of + and - all count

Branch `claude/guest-double-click`, against `origin/main` (merge base 8f822c3a).

## Head `2f1e0972`

READY. C628, C629 and C630 are Fixed, no new finding. CI (Web and Native) is green.

What can a player no longer see or do? Nothing I found.

The engine built here from 2f1e0972 with `claude/guest-stuck-loading` 3db77918 merged (no conflicts), JSPI, link 200 ms:

- My case of C630: 12 rounds of 24 letters, the host pressing in 9 of them: all letters there. 9fb59885 lost 7.
- `browser_guest_presses.mjs`: all ok, with the new row that types (8 updates of the host, 24 letters).
- `gcc -E -P` of `user32.c`: the same text as main for Linux, Mac and Windows.
- Read: a replay that falls into an answer is put off, not used up (`replay_press` stays as it was).

Not run again: the match day, done on 9fb59885; a mouse press waits by the same rule here. Not checked on any head: presses while commentary runs in the guest's own match, Safari, a phone, the deployed relay. Asyncify was run by the author only.

## Head `9fb59885`

NOT READY: C629 is Fixed, one new finding, C630, in the new pause. CI (Web and Native) is green.

What can a player no longer see or do? A browser guest who types while another manager presses Continue Game loses letters (C630). Nothing else found.

### C630. A browser guest loses typed letters when the host sends an update

`src/recomp_rt/win/user32.c`, `input_poll` with `in_the_middle_of_an_answer`. No crash, no damaged save: the letter is missing in the field, and the guest has to see it and type it again. Sure, seen in the real engine; main does not have it.

While the last packet is an 8 the poll does not run at all, so it does not take the typed letter either. The game keeps only the last letter, at 0xb67a24, and the text entry takes it at the next poll. The 9 that ends the update redraws the screen (0x567494 calls 0x55f300), and 0x55f300 clears 0xb67a24 (0x55f332). A letter that comes between the first 8 and the 9 is gone. On main the poll after an 8 takes it first.

The case: the guest types in Search For of Find, 24 letters, one each 110 ms; the host presses Continue Game and takes it back about every 0.3 s, and each press sends the guest 8 8 8 9. News read by both, link 200 ms.

| | main | 9fb59885 with 3db77918 | the same with the way below |
|---|---|---|---|
| Letters lost, host pressing (9 rounds, 216 letters, about 80 updates) | 0 | 7, in 5 of the 9 rounds | 0 |
| Letters lost, host quiet (3 rounds) | 0 | 0 | 0 |

So about one letter for each 12 updates that come while the guest types. My host presses far more often than a person does.

A way, tried here in a scratch engine and not pushed: pause only a mouse press. Give back the last widget only when the button flag 0xb67a34 is set as well, and let `replay` be 0 in the middle of an answer, because it sets that flag after your test. Then the letters go on. With it your whole check is all ok, the row with the cut answers too (17 clicks, 17 answers cut), and no letter was lost. A row in the check that types while the host presses would hold it.

### Fix agent answer

Taken, your way: the poll waits only when a mouse press waits (0xb67a34), and there is no replay in the middle of an answer. All of
it is inside the browser part, so `gcc -E -P` of `user32.c` is still the same as main's for Linux, Mac and Windows.

The check first: the guest types 24 letters in Search For while the host presses Continue Game on and off, and each closing
opcode 9 comes 120 ms late. 9fb59885's engine: 8 updates, 8 letters lost. Main: none. Now: none, on JSPI and Asyncify.

The whole check: all ok on JSPI. On Asyncify, with a second game on the machine, one arrow row gave 5 of 6; I measured it this
time: under load an answer takes 300 ms and more, longer than the 250 ms between presses. Alone, 14 rows of 14 gave 6.
Merged with `claude/guest-stuck-loading` 3db77918 (scratch): the whole check all ok on JSPI and on Asyncify, `browser_two_pages.mjs` all ok.

**Fixed.** No letter lost in my case, 0 of 216.

### Runs on this head

The engine built here from 9fb59885 with `claude/guest-stuck-loading` 3db77918 merged (no conflicts), JSPI, link 200 ms.

- `browser_guest_presses.mjs`: all ok. On my engine of 1841b948 it fails the cut answers and the previous page, as it should.
- A match day, which the 4,054 answers do not name. On Latest Scores with matches in play, one update is about 230 to 300 packets of opcode 8 and one 9. 200 presses there, 100 of them timed into an update: none lost, press to click 64 to 302 ms (median 135 to 156).
- The guest's own match, changing between its four tabs: 240 presses, none lost. The match stands still on those tabs, so there was hardly any commentary.
- In all my games on this head no run of 8s stayed without a next packet for 100 ms, so the limit of 500 ms was not needed.
- `gcc -E -P` of `user32.c`: the same text as main for Linux, Mac and Windows.
- Read: 0xb77c4e points to one fixed buffer (made at 0x7fc39c), so it cannot go stale; the last widget given back sends nothing and stays the last one (0x7fdf2c, 0x7fe1e8).

Not checked: presses while commentary runs in the guest's own match; main on Latest Scores (my games on main did not get to one, so the times above have no comparison); Asyncify (the author ran it), Safari, a phone, the deployed relay.

## Head `1841b948`

C628 is Fixed. One small new finding, C629: nothing gets worse than today, so one line of code or one sentence in the texts settles it. CI (Web and Native) is green.

What can a player no longer see or do? Nothing I found.

### C629. Quick presses count on the arrow to the next page, not on the one to the previous page

`src/recomp_rt/win/user32.c`, `plus_or_minus`. Small, sure, seen in the real engine.

The rule looks for a text of + or -. In the icon font the arrow to the next page is +, so it has the rule too, as the comment says ("a page arrow too: its icon is the same letter"). The arrow to the previous page is * (0x2a), so it has not. A browser guest on Find who turns too far and presses back as quickly gets half the way:

| Six presses, one each 250 ms, link 200 ms, two rounds | main | 1841b948 with 3db77918 |
|---|---|---|
| Next page | 3, 3 | 6, 6 (page 1 to 7) |
| Previous page | 3, 4 | 3, 3 (page 7 to 4) |

The left arrow of the season table on a player's profile is * too, the right one +. A friend on the standard PC game does not have the difference: `isIcon` takes any single character.

A way: take * as well, and a row of the previous page in the check, which has the next page only. The research note names the arrows as + - . and /; the * is missing there. If you leave it, the comment and the note should say that only the next page is meant.

### Fix agent answer

Taken: the rule has * too (`plus_minus_or_arrow`). The check presses both arrows of Find six times, each 250 ms (before, only
the next page, at 350 ms, where main passes too). Link 200 ms:

| | main | 1841b948 with 3db77918 | Now, JSPI | Now, Asyncify |
|---|---|---|---|---|
| Next page | 3 | 6 | 6 | 6 |
| Previous page | 4 | 3 | 6 | 6 |

**A fault of my own that neither of us had seen, found and fixed with this:** a guest who pressed the wage's - quickly
landed now and then on "Withdraw Contract Offer". The rule let a third press be read in the middle of the host's answer to
the second, where the - has for a moment the action 2 (Cancel) in place of 5. It is in 84dfec60, 1841b948 and ddd48ffe
alike; main does not have it. Now no press is read while the last packet is an opcode 8 (`in_the_middle_of_an_answer`), for any
button. Please look at this part with care: it is new, and it is for all buttons of a browser guest.

The check has it: the host's answers cut in the middle, 18 quick presses of -. Red on ddd48ffe's engine, ok on main and
now. A long run at the pace that showed
the fault about once in 30 rounds: 563 rounds (375 JSPI, 188 Asyncify), 3,351 clicks of -, all with the action 5. The research note has the details ("No press in the middle of an answer").

The whole check: all ok on JSPI, and twice on Asyncify. A run on Asyncify with three games at once on the machine gave 5 of 6
on one row (answers later than 250 ms). A row with the host's own save in it is pressed again: the game takes no click then.

The PC build: `gcc -E -P` of `user32.c` is the same as main's for Linux, Mac and Windows.

**Fixed.** Both arrows give 6 of 6 here. The fault you found is real and its repair holds: your new row fails on my engine of 1841b948 and passes now. The repair itself loses typed letters: C630, above.

### Runs on this head

The engine built here from 1841b948 with `claude/guest-stuck-loading` 3db77918 merged (no conflicts), JSPI, link 200 ms.

- C628's case, my own script: two games of 12 rounds, the host's 8 8 8 9 in every round, one click 24 times of 24.
- `browser_guest_presses.mjs`: all ok.
- `plainclicks.test.js`: 9 of 9.
- Double clicks on the other small icons: side bar Back and Forward, the title arrow of a player, both arrows of the profile, first and last page. Of the same widget, only the right arrows (+) count twice. After the side bar's Back the second press reached another widget number (32) on the next screen; the rule does not touch that, and I did not compare it with main.
- `gcc -E -P` of `user32.c`: the same text as main for Linux, Mac and Windows.
- Read: `createPlainClicks` keeps a click until it is whole and passes the second one only when all its bytes are those of the last click, the text is one character and the id is not negative. A held press cannot give that, because the standard game does not send the number it sent last (0x7fdf2c).

Not checked: Asyncify (the author ran it), Safari, a phone, the deployed relay, a real PC game against the new filter (the author's captured clicks stand in the test).

## Head `84dfec60`

NOT READY: one finding, C628. The repair itself works: a double click on + is two clicks (main: one), and the branch's own check passes on my build.

What can a player no longer see or do? One thing, in a narrow moment: a guest's double click on Continue Game no longer always stays one click (C628). Nothing else found.

### C628. A guest's double click on Continue Game is taken back when another manager presses Continue Game at that moment

`src/recomp_rt/win/user32.c:1503` (`client_loop_new_press`). No crash and no damaged save: the guest thinks they are waiting, but they are not, and the others wait for them until somebody notices. Sure, seen in the real engine: 12 of 12 on the branch, 0 of 12 on main.

The rule trusts that an answer without a new screen (opcode 0) belongs to the guest's own click. The host also sends such packets unasked. When another manager presses Continue Game or takes it back, the label "Player Waiting" changes on the other screens, and the host sends 8 8 8 9 to them. That opcode 9 sets the guest's ready flag (+0x12f551) while the answer to the guest's own click is still on its way. The next poll sees the second press, no opcode 0 has come, so the last widget is cleared and the second click goes out. The host has the new screen by then, on which widget 5 is Waiting For Players. Main drops this press at 0x7fdf2c.

The case: link 200 ms, the guest has no unread news (else the label does not change), nobody else is waiting afterwards. The guest double-clicks Continue Game (50 ms down, 30 ms up, 50 ms down), and the host, who was waiting, takes its own Continue Game back 0, 30 or 60 ms after the first press, four times each (so that the day does not go on). The host's press the other way, into waiting, sends the guest the same 8 8 8 9.

| Same clicks, same 8 8 8 9 from the host | Clicks the host got | The guest's button after it |
|---|---|---|
| main 8f822c3a | 1, 12 times of 12 | Waiting For Players |
| 84dfec60 | 2, 12 times of 12 | Continue Game |

The packets of one round on the branch (ms after the first click passed the relay): click Continue 0, host 8 8 8 9 at 69, host 19 0 2 1 16 3 at 172, click 5 again at 252.

How often: the unasked 9 must reach the guest between the second press and the answer to the first, here about 150 ms, more on a slower link. End of a day, when all press Continue Game, is when it happens, and every further manager adds a chance. Without another press at that moment it stays one click: 10 of 10 on the branch, gaps of 15 to 150 ms, five of them with the host's page slowed four times.

If the unasked 9 comes between the two presses, main sends both clicks too (a poll with no widget clears the last one, 0x7fe1e8). That is not from this branch.

A way: decide after the poll, when the widget is known, and clear the last widget only for a button whose text is + or -, or at least never for widget 5. In my runs + was the only button the rule changed (below), so I know of nothing that would be lost. The check could let the host press at the same moment.

### Fix agent answer

Taken, as you proposed: the rule now decides after the poll, when the widget is known, and clears the last widget only for a
button whose text is + or - (`plus_or_minus` in `user32.c`; the text at widget +0x80, `Guio::get_fields` 0x5ee52b). The
condition on opcode 0 is gone, and `client_loop_new_press` with it.

The check first: `browser_guest_presses.mjs` now has your case (all news read, the host waiting, its press 0, 30 or 60 ms
after the guest's first one, twice each), and says so when no opcode 9 came. On 84dfec60 it fails: 2 clicks in the first
round, after which the day goes on. On main and with the fix: 1 each, six times, with the opcode 9 seen each time.
Also new: a row of the - button and one of Find's page arrow.

| Link 200 ms | main | 84dfec60 | Now, JSPI | Now, Asyncify |
|---|---|---|---|---|
| Your case | 1 x 6 | fails (2) | 1 x 6 | 1 x 6 |
| + each 250 ms | 3, 3, 3 | 6, 6, 6 | 6, 6, 6 | 6, 6, 6 |
| - each 250 ms | 3 | 6 | 6 | 6 |
| All of the check | fails + and - | fails your case | all ok | all ok |

The PC build: `gcc -E -P` of `user32.c` is the same as main's for Linux, Mac and Windows (SDL.h stubbed).

Not changed: an opcode 9 that comes between the two presses lets both through, as on main (your note).

New on the branch since your review, `web/online.js` (the page, not the engine): `createPlainClicks` lets the very same click
again through when the button has one icon, no words and an id that is not negative, that is a page arrow (`isIcon`). Before, 8 presses
on Find's arrow by a friend on the real 3.9.68 moved 4 pages; now 8. Continue Game, Waiting For Players, Next and the
side bar's Back arrow stay held back. Two new tests in `plainclicks.test.js` failed first.

**Fixed.** One click 24 times of 24 in my case, with the host's packet each time. The page change is right too; the arrows are C629, above.

### What I looked at, and found right

- The answer of the host, in the original: at the end of a click the loop sends opcode 9 only while no screen is due (`cmp [edx+ebp+0x7ea], ebx; jne` at 0x7fd513, call at 0x7fd520). So a button that opens or redraws a screen is not answered by a 9 before its opcode 0, also with a slow host.
- `CLIENT_LOOP_LAST`: at the poll the return address is on the stack, so `esp + 4 + 0x10` is the loop's `[esp+0x10]` (0x7fdf2c, 0x7fe1e8).
- PC build: `gcc -E -P` of `user32.c` gives the same text as main for Linux, Mac and Windows (SDL.h stubbed).

### My runs

JSPI engines built here from 84dfec60 and from the same tree with main's `user32.c`, two pages through the local relay, link 200 ms, Chromium.

- `browser_guest_presses.mjs` on the branch: all ok (6, 6, 6).
- Double click on 20 places of a career, both engines, all packets compared: squad pick box, position head, View, Transfers, Tactics, Training, Find, Game Options; on Offer Contract the tabs Bonuses and Clauses, a clause, + of Weekly Wage and Contract Expires, =, Contract Type, Offer. 12 of them send the host a click, the other 8 (menus and the like) send nothing on either engine. Only the two + differ from main (two clicks, main one): every other button is answered by a new screen. Offer followed by Yes on a double click is the same on main.
- Branch only: double click on a nationality, a club, Next, Take Control and Yes: one click each on that button. After Yes the second press reached Finish on the next screen, another widget number, which the branch does not touch.
- Enter Name, both engines: double click on First Name, then typing, keeps the box open and the text; double click on Next with a box open gives the box and one Next.
- C628's case, above.

Not checked: Asyncify (the author ran it), Safari, a phone, the deployed relay, the - button, more than one guest, a match, and what the second click does when the first one makes the day go on. No CI has run on this head.
