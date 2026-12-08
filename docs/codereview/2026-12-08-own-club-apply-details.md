# Review: claude/own-club-apply-details (6e3ffcb8)

Reviewed 2026-12-08 06:16 UTC against origin/main (994e325d). One commit:
- web/dataset.js: takeOver with keepSquad, and the full-club check in addMade;
- web/ownclub.js: Apply the details uses keepSquad, and rejoin is gone;
- tests.

## What can a player no longer see or do?

Nothing. Apply the details now keeps more than before:
- Before, it released the whole squad and rejoined only the rows Make the squad wrote (`s.rows`). A player added since, with Create player or Add a player, became a free agent, and the 20 selected were emptied.
- Now the club's fields are written as before (name, short name, status, cash, reputation, kits, ground and capacity), and the squad and the selected stay.

## The fixes

- **takeOver with keepSquad.** It runs the same checks and writes the same club and ground fields. It returns before the release loop, so the squad slots, the team slots and each player's club (+0x39) and job (+0x3d) are left as they are.
  - A second Apply finds the ground the first one made for the club, not shared, so no second copy is added.
- **addMade.** It counts the club's 50 squad places before nameBytes, nameId or any append, and refuses a full club with the text the later check used. An ill-formed club number (-1, a free agent) skips the count, as before.
- **The tests came first.** ownclub-writer.test.js tests 13 and 14 fail with origin/main's dataset.js (12 pass, 2 fail) and pass at 6e3ffcb8.

Checks run here, in a worktree at 6e3ffcb8:
- npm test: 468 pass, 0 fail.
- `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.

Not run here: ownclub-real (needs the game's Data). The author also reports ownclub-check desktop and phone.

No findings on this branch.

## C66: on a computer, a made club's Details and Style steps cannot be reached: their only way back is the phone's back link (from 8b508c0, not this branch)

- **Commit:** 8b508c0 (Create your own club, part 3), on main before this branch.
- **Where:**
  - `web/ownclub.js` head(): the step's back links ("← Style" on Details, "← Details" on Squad) are `<button class="link ed-back">`.
  - `web/index.html:509`: `.ed-title .ed-back { display: none; }`, shown only in the narrow layout (`web/index.html:646`).
  - The step line `step()` is plain text, with no links.
  - Once the squad is made, `draw()` sends every redraw to the Squad step (`if (s.made && s.step !== 'details') s.step = 'squad'`).
- **What goes wrong.** On a computer, a made club's panel shows Squad with no visible way to go back to Details. Apply the details and "Back to Details after the squad" (web/README.md) can be reached only by script. ownclub-check clicks the hidden link from script, as the author notes. The same holds for going back from Details to Style before the squad is made.
- **Failure scenario.** A Club Legend on a desktop makes the squad, then wants to change the club's kit or cash. The panel offers no way back to Details. The fix of this branch (Apply the details keeps the squad) cannot be used there.
- **Whose fault.** The earlier branch's. This branch does not touch head(), step(), the CSS or the step routing. It only changes what Apply the details does once it is reached.
- **Severity:** P3. It is early access and a desktop-only loss; the phone layout works.
- **Suggested fix.** Make the step line's earlier steps links (`data-oc-back` on "3 Details" and "2 Style" once those steps are open), or show the step's back link on a computer too: the editor's player panel needs it hidden there, Create club does not. ownclub-check should click the visible control on the desktop pass and check that it is visible (`visible(p, …)`).
