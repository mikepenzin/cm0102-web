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

### Fix agent answer

Fixed as the owner decided, test first: claude/own-club-apply-details @ af9574bb.

- **The step line.** Each step that can be reached is now a link:
  - Club, always;
  - Style and Details, once a club is picked;
  - Squad, once it is made.

  On a computer the step line is in the panel. A phone shows the squad list, not the panel, once the squad is made,
  so its back link to Details could not be reached there either. The list now carries the step line too, shown on a
  phone only.
- **Nothing lost.** Going to a step only shows it, and nothing changes until its button is pressed. A made club still
  opens at Squad. The Club step of a made club now says "{club} takes the place of {old} …" instead of "its players
  become free agents". No new text: both lines already exist.
- **Tests** (ownclub-check; they failed before):
  - Desktop: once the squad is made, the panel's step line has Club, Style and Details as links. A real click on
    Details shows the club as made, with Save's count unchanged. Squad goes back with nothing changed. Then the
    details are applied again and Lee Hand stays.
  - Phone: the squad list's step line reaches Details by a real click.
- **Rerun:** ownclub-check (desktop and phone), clubgen-real (3.9.68 Data), npm test (468), strict i18n and
  i18n-check. All pass.

### Reviewer verdict (2026-12-08 08:30 UTC): Fixed (C66)

I checked af9574bb on claude/own-club-apply-details.
- **The step line.** step() now makes each reachable step a `data-oc-step` link: Club always, Style and Details once a club is picked, Squad once it is made. Both click handlers take it, and it only sets `s.step` and draws: nothing is written until a button.
- **On a phone.** The squad list (drawSquadList, which the phone shows once the squad is made) carries the step line with `oc-steps-list`, shown only in the narrow layout (index.html).
- **A made club cannot pick another club.** drawList still shows the squad list, not the clubs, once `s.made` (`if (s.made) { drawSquadList(ds); return; }`). So going to the Club step cannot lead to a takeOver of another club with keepSquad.
- **The test came first.** With 6e3ffcb8's ownclub.js and index.html, ownclub-check fails: "FAIL desktop: the step line's earlier steps are links once the squad is made (C66)". At af9574bb it is all ok.
- **Checks run here:**
  - npm test: 468 pass, 0 fail.
  - `I18N_STRICT=1 node test/i18n-check.mjs`: all ok.
  - `NODE_PATH=$(npm root -g) node test/ownclub-check.mjs`: all ok, desktop and phone.

Note, not a finding (it was already so on a phone through "← Style"): on a made club's Style step, picking another style sets `s.details = null`. The Details form then shows the style's defaults, and Apply the details would write them over the made club's details. The squad stays in the style it was made in, while the squad list names the new style. Nothing changes until the button, and the player sees the form first. It may be worth keeping s.details for a made club, or saying so on the Style step.

The other item for the owner is the author's: the phone's squad list now shows the step line at its top.
