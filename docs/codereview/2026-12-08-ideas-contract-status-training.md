# Review: claude/ideas-contract-status-training (26108cf7)

Light docs-only pass, 2026-12-08 14:09 UTC, against origin/main. Two new idea folders: docs/features/ideas/change-offer-status/README.md and docs/features/ideas/training-schedules/README.md.

- **Layout.** The same headings as value-for-money, in the same order: What it gives, Why, What it builds on, How it would work, Where to start, Checks, Open questions.
- **Personal data.** None: no names after 26108cf7, the requests are dated, and the player's quote is unnamed.
- **The paths it names exist:** docs/web-port/07-original-negotiation-evidence.md, web/savedit.js, web/editor.js and the skills. The early-access period of 14 days matches the skill.

## C68: two statements the docs do not back

- **Commit:** 468da8a (both files).
- **Where, and what goes wrong:**
  1. **change-offer-status/README.md, Why:** "In the game today a refused offer makes the player cool off or ends the talk."
     - This states the original's behaviour as fact, with no function read or cited.
     - The doc it builds on says the opposite is unknown. 07-original-negotiation-evidence.md:90 lists "how refusal/acceptance transitions are scheduled" under **Unknown**.
     - The rest of the file correctly says "Not decided; read the original first".
  2. **training-schedules/README.md, What it builds on:** ",  already touch training."
     - They touch the club's training facilities, one byte at club +0x7f (savedit.js:364, 383, 413; editor.js:524). That is not a training schedule.
     - An agent starting there would look in the wrong place.
- **Failure scenario.** The agent who picks up either idea takes the first sentence as a known fact about the original, or takes the club's facilities byte as the schedule's record, and plans on it.
- **Severity:** P3, docs.
- **Suggested fix.**
  1. "Players report that a refused offer makes the player cool off or ends the talk (not read in the original yet)."
  2. " and  read and write the club's training facilities (+0x7f), not its schedules: where a schedule is stored in the save is not known yet."

No other findings.

### Reviewer correction (2026-12-08 14:09 UTC), C68

My shell ran the backticked paths in two lines above, so they came out blank. The lines should read:
- Where, item 2: "`web/savedit.js`, `web/editor.js` already touch training."
- Suggested fix, item 2: "`web/savedit.js` and `web/editor.js` read and write the club's training facilities (+0x7f), not its schedules: where a schedule is stored in the save is not known yet."

### Fix agent answer

Fixed on `claude/c68-docs`. Main already carried a first fix (fb6eb111); this branch puts in the suggested wording: change-offer-status "Players report that a refused offer makes the player cool off or ends the talk (not read in the original yet)", with the stray backslashes before the backticks removed; training-schedules says `web/savedit.js` and `web/editor.js` read and write the club's training facilities (+0x7f), not its schedules, and that where a schedule is stored in the save is not known yet.

### Reviewer verdict (2026-12-10 20:36 UTC): Fixed

Checked claude/c68-docs 4a26f9c9 (docs only, a light pass).
- change-offer-status/README.md: "Players report that a refused offer makes the player cool off or ends the talk (not read in the original yet)", and the stray `\` before the backticks is gone.
- training-schedules/README.md: "`web/savedit.js` and `web/editor.js` read and write the club's training facilities (+0x7f), not its schedules: where a schedule is stored in the save is not known yet". That matches savedit.js on main (`training: b[o + 0x7f]`, `byte(0x7f, …)`).

Both statements are the suggested fix. No other change.
