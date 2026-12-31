# Review: claude/manager-status-line @ 3ad0b9f5, then 427f82aa

31 December 2026, by the second reviewer. Base: main b84ac7ec. One commit, the page only (no engine, no relay).

**Verdict on 427f82aa: ready to merge; C396 and C397 are Fixed, no new finding (last section).** On the first
commit it was: **not ready yet. The count is right in every case asked about, but the messages outlive their moment (C396), and the
friend at the password box, the player this is for, reads what to do too late.** C397 is small. No save and no game rule is touched.

**Read:** the whole difference, `web/ui.js` toast, the nine tables, and the original's code: Manager Status 0x81ff10 to its end, its
clicks (0x820b9d on), the password box 0x822ec0 and 0x8230b0, the restore 0x8387e0, a friend joining 0x838a80 and leaving
0x838c00, the flags of a manager (0x5fd210, 0x5fd2f0, 0x5fe040, 0x5fe140) and the start of the side bar 0x75db00.

## The questions asked

**Is the count right after every change?** Yes (read in the original's code; the author played several of these).

| Change | What the original does | The count |
| --- | --- | --- |
| A restored manager with a holiday in the save | either computer controlled or on holiday, never both (0x838894..0x8388a5) | not counted twice |
| A manager is taken, by a friend, the host or a PC friend | both flags cleared (0x82336c, 0x82337a; 0x8237e3, 0x8237f1) | one less; it is read from the host's own game, so what the friend plays on does not matter |
| A friend who took their team leaves, with a password | On Holiday (0x838c41), and Finish goes grey (0x8203b8) | one more |
| The same without a password | On Holiday, Finish stays live | unchanged, right |
| A friend who took nothing leaves | nothing (0x838c13) | unchanged, right |

Finish looks at nothing else (0x8206a5, 0x8206ae), so 0 and a live Finish are the same thing.

**A friend who is already playing** and opens Manager Status from Game Options is not told to take a team back: once the game has
started, a player with a manager gets the full side bar (0x75db31..0x75dbaf), so widget 9 is not the server's address (by reading).

**Does the message never stand when Finish is live?** The box in the Online window: yes, within a second. The message over the
game: no, C396.

## C396: The messages stay, or come, when their moment has passed; the friend at the password box is told too late

- **Where:** web/onlineui.js `managersTick` and `friendTick`; web/ui.js:11-31 (`toast`: one at a time, each its full time, none taken back).
- **What goes wrong:**
  - The friend: "Click your own name" stands 12 seconds. Whoever does it at once is at the password box while the old message still
    stands, and "Click the dark box…" waits behind it. That box takes no typing until it is clicked, which is what the message is for.
  - The host: "Finish waits for {n} more managers" stands up to 12 seconds with an old number, also with Finish live and after it was
    clicked. Behind another message it can also first appear then.
- **Seen:** the real page in Chromium, the engine's memory set as in `online-check.mjs`:

  | Second | What happened |
  | --- | --- |
  | 13.9 | the host reads "Finish waits for 2 more managers…" |
  | 14.9 | both are back, Finish is live |
  | 17.4 | Finish clicked |
  | 25.9 | the message goes |
  | 30.9 | a friend reads "Click your own name in the list…" |
  | 32.9 | their password box opens |
  | 40.9 | they are done, the team is taken |
  | 42.9 | "Click the dark box, type your manager password…" appears, 10 seconds after the box opened and 2 after they were done |
  | 54.9 | it goes |

- **Severity:** P2 for the friend (it is the help this change is for, and it misses the quick player), P3 for the host.
- **How sure:** sure, by run.
- **Fix:** let these messages be taken back: a `toast` that can be dropped or replaced (shown or waiting). `managersTick` drops its
  message when the count changes or is 0; `friendTick` drops the old one as soon as `friendSaw` changes, and shows the next at once. A
  check: the box opens 2 seconds after the first message, and the second message is there within 2 seconds; at count 0 none stands.

### Fix agent answer

Taken as you propose. `dropToast(text)` (web/ui.js) takes a message away, shown or waiting. The host's goes when the count changes or
is 0, or when the host took their own team; the friend's goes when their screen changes, and the next one is there at once. Checks
in `online-check.mjs`, all failing before the fix: the box opens 1.5 s after the first message and the second stands within 2 s; at
count 0 none stands; the box closed, its message goes. Your small point too: the friend's last screen is kept for two more looks.

### Reviewer verdict (31 December 2026, 427f82aa): **Fixed**

The same timed run on the real page: the host's message goes 0.7 seconds after Finish is live (it was 11), and at once when the
host opens the password box. The friend reads "Click the dark box…" 0.9 seconds after the box opens (it was 10), also when a look
fell between the two screens, and it goes within 3 seconds once the team is taken.

## C397: When only the host's own manager is missing, the second message sends the host to the friends

- **Where:** web/onlineui.js `managersTick`, the message after a minute.
- **What goes wrong:** the count includes the host's own row. A host whose friends all took their teams, or who hosts a career alone, and
  who has not clicked their own name, reads after a minute "Finish waits for 1 more manager. Connecting is not enough: each friend clicks
  their own name in their own game." So they wait for a friend, and nobody is missing but them.
- **Severity:** P3. The first message and the box do say to click your own name.
- **How sure:** sure of the text, by reading; not played.
- **Fix:** the page can know it: the host's own manager is the word at 0xb74c26 of the host's channel, 0 until they took one (written at
  0x8233a9, tested at 0x823395). While it is 0, say the first message again ("Click your name to take your team back…"), which every table has.

### Fix agent answer

Taken. `hostHasManager` (web/managerstatus.js) reads 0xb74c26. While it is 0 the minute's message is the first one again, each
minute, and goes once the host took their team; the friends' message comes a minute later, once. Unit test and a check in
`online-check.mjs`, which failed before the fix.

### Reviewer verdict (31 December 2026, 427f82aa): **Fixed**

Same run: with the host's own manager missing, the message after a minute is "Click your name to take your team back…". The friends'
message comes a minute after the host took theirs.

## Small points (no answer needed)

- `friendScreen` calls the box a password box only if the tick before saw Manager Status. A tick that falls between the two screens gives
  '' and the message never comes. Keeping the last answer for a few ticks would do (by reading).
- The second message comes once in a hosting. If a friend with a password drops after it, Finish goes grey again and only the box in the
  Online window says so (by reading).

## What can a player no longer see or do after it?

Nothing is taken away. One line of the box says more than before ("Connecting is not enough…" in place of "do the same with their names").

## Run here

- The run above. `online-check.mjs`: all ok (166 ok). Unit tests of managerstatus, online, i18n and play: 129 pass, 0 fail.
- The nine tables: every new text is there, with the plural forms each language needs (read).
- CI on 3ad0b9f5 when I last looked: 12 success.
- It merges with the present head of claude/host-again-guests (37651113) without a conflict (git merge-tree; the result was not run).
- Not run: the real game (the author played the cases of the research doc), Firefox, Safari, a real phone, a friend on the PC game.

## Second commit, 427f82aa (31 December 2026)

**Verdict: ready to merge. No new finding.**

Small points (no answer needed):
- The friends' message goes when the count changes, as I proposed, but it is said only once. With two friends missing, the first who
  takes their team wipes it, and the host reads nothing more over the game while the other is still missing (run: gone 3 seconds after it
  came, and nothing a minute later). The box in the Online window goes on saying it. Setting the minute again after such a drop would do.
- A friend with no password who takes their team within three seconds goes on reading "Click your own name…" until its 12 seconds are over,
  if other rows are still to take (by reading).

Run here: the timed run named above; `online-check.mjs` all ok (172 ok); unit tests of managerstatus, online, i18n and play: 130 pass, 0 fail.
CI has not run on this head: on a branch the Web workflow starts by hand (workflow_dispatch), and its last run is on 3ad0b9f5 (green).
What this commit touches was run here and by the author; the merge into main starts the workflow in any case.
It merges with the present main (a0b5d13f) without a conflict (git merge-tree; the result was not run).
Not run: the real game with these messages (nor did the author), Firefox, Safari, a real phone, a friend on the PC game.
