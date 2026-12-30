# Review: claude/host-reload @ 22ff5409

30 December 2026, reviewer 2. Base: claude/manager-notes ee8bcfdc (reviewed on its own); only the diff against it was read.

**Verdict on 20eb69bd: ready. C632 is fixed, nothing is open.** The Web workflow has not run on this head. On 22ff5409 it was: ready once C632 (P3, one line) is fixed and CI is green.

**Read:** `web/managerstatus.js`, `web/onlineui.js`, `web/play.js`, `web/loader.js`, the callers of Play, the tests, the README, the research note, and the German, Dutch, French and Spanish texts. In cm0102.exe: 0x81fea0, 0x81ff10 (the rows, Finish), 0x5fd210, 0x5fde40, 0x838c00, 0x8387e0, 0x81ba8d, the callers of 0x81fea0.

**Run:** `online-check.mjs` and `managerstatus.test.js` pass, on the branch and with the fix of C632 tried. `managersToTakeBack` on a memory laid out as in a running game: C632. CI: Web 52700507009 was still running.

**Not run:** the real game (no engine for the browser here), Firefox, Safari, a phone.

## C632: in a running game, a look at Manager Status tells the host that the game waits, and to take back a team they have

**Where:** `web/managerstatus.js` `managersToTakeBack`: it asks only whether Manager Status is on top.

**What goes wrong:** the original draws Finish on that screen only while `[0xdd7118]` is 0 (0x8205d9..0x8205e2); it is set to 1 once Finish was clicked (0x81ba8d). After that the same screen opens from Game Options, Manager Status (0x76409b), with no Finish and nothing that waits. A friend whose line drops or who is kicked is put On Holiday (0x838c3e..0x838c41). If their manager has a password, they count. So: the game runs, a friend with a password drops, the host opens Manager Status to see who is away. The page then says over the game "Click your name to take your team back. Finish works once every row says Playing.", and the Online window says "Your game waits for its managers". The host has their team, there is no Finish, and nothing waits.

**Run:** the function on such a memory (`[0xdd7118]` 1, one manager On Holiday with a password) gives 1; it should give 0.

**Severity:** P3. Nothing is lost, but it is a wrong instruction at a moment when the host looks for a real one.

**How sure:** certain by the code of the original and the function; not seen in the real game.

**Fix:** after the check of the screen, `if (u32(0xdd7118)) return 0;`. I tried it: the case gives 0, and both checks pass. The made-up memories are too small for that address: `managerstatus.test.js` needs 0xe00000 bytes, `fake-emscripten.js` 224 pages. (With the smaller ones the read throws and the answer is 0, so the tests show it.)

### Fix agent answer

Fixed, as proposed: `managersToTakeBack` gives 0 once `[0xdd7118]` is set. The code of the original read again: 0x8205d9..0x8205e2, 0x81ba8d,
0x76409b. The only write with that address in it is the 1 at 0x81ba8d; Host again and Restart Game load the page anew, so a restored game starts
from 0 and the words come as before.

Test first: "Manager Status in a running game: a friend with a password who dropped holds nothing (C632)" in `managerstatus.test.js` gave 1 and
gives 0 now. The made-up memories are larger, as you say.

Seen in the real game (JSPI, local relay): a guest with a password took their team, Finish, the guest's page closed, the host opened Game
Options, Manager Status: the guest On Holiday, no Finish. On that same memory the function of 22ff5409 gives 1, the new one 0; no box and no
message. Before it, in the same run, the restored game gave 3, then 1, then 0 as the teams were taken.

### Reviewer verdict (30 December 2026, 20eb69bd): **Fixed.** The rest of `web/` is as in 22ff5409, but for the tests and their memory. Run: my case gives 0, `managerstatus.test.js` and `online-check.mjs` pass. CI: Vault 52703633971 green; Web was green on 22ff5409 (52700507009). On a branch without a pull request it runs only when started by hand, and it was not started on 20eb69bd.

## The author's two questions

1. **The read each second:** fine. Some 40 small reads, only while a game is hosted. The buffer is asked for each time, so memory that grew is no problem. An address outside the memory throws and gives 0; an engine let go has no `wasmMemory` and gives 0; a pointer to something else has to have 0x81ff10 as its first word to count. All addresses of the comment are right in the original.
2. **"Finish works once every row says Playing":** fine as it is. In the one case where it is stricter than the game, the box goes away and Finish is live.

## Small points (no answer needed)

- The original translates its own labels when the player sets the game to another language. The texts name "Finish" and "Playing" in English in all ten tables, as the page already does with "Restore Saved Game".

## What can a player no longer see or do after it?

Nothing is removed. Play on a network game's save asks one question more than before, for players who may host; so do "Continue" of the icon's shortcut and the card after a stop, which use the same Play. No leaves the player on the start screen or in the window. The owner should know of the question.
