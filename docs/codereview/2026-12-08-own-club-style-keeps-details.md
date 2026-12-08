# Review: claude/own-club-style-keeps-details (7e55f1f0)

Reviewed 2026-12-08 09:37 UTC against origin/main (2c840c22). One commit, web/ownclub.js formStyle: picking a style clears `s.details` only while the club is not made. It also adds an ownclub-check step.

This takes the note I left on C66 (2026-12-08-own-club-apply-details.md).

## Edge cases

- **Before the club is made.** As before: another style sets `s.details = null`, and formDetails builds the style's defaults (`defaults(ds)`) when Details opens.
- **After the club is made.** `s.details` is kept. It cannot be null then:
  - Make the squad needs it, and reads `d = s.details`.
  - The only other place that clears it is pickClub, and a made club's list column is the squad list (`drawList`: `if (s.made) drawSquadList`), so no club can be picked.
  - A new tab starts with `s.made` false.
- **Apply the details after another style.** It writes the Details as typed, with keepSquad, and no longer the style's defaults.
- **The style itself.** It still changes `s.style`. A made squad's "Make the whole squad again" or ↻ then makes players in the new style, and the squad list names it. That is as before, and is the point of picking a style on a made club.

## What can a player no longer see or do?

Nothing. Before, picking another style on a made club replaced what they had typed in Details with the style's defaults. Now what they typed stays. Before the club is made, the style still sets the starting values.

## Checks run here (worktree at 7e55f1f0)

- **The test came first.** ownclub-check with origin/main's ownclub.js fails on desktop and phone: "another style on a made club keeps the Details as typed", with ["", "570,000", "3"], the name emptied and the money reset. At 7e55f1f0 it is all ok.
- npm test: 469 pass, 0 fail.
- i18n: no new text.

No findings.
