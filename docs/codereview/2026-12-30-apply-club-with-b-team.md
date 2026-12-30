# Apply for Job at a club whose B team has a manager (F211)

Branch `claude/apply-club-with-b-team`, against `origin/main` e7eb7446. Game code.

## Head `276e241c`

READY. One commit on `722c0cf0`, the docstring of `original_faults.py` only: it now says that `apply_for_job` reaches 0x53ca90 through 0x69cd41 and 0x69c46d. No code changes, so nothing was run again.

## Head `722c0cf0`

READY, no finding. CI: Native and Web are green.

What can a player no longer see or do? Nothing. The changed jump at 0x482ca9 only turns "no button" into "button", and only when the club's own +0xcf is empty. B teams and under-21 sides are still refused by 0x544820 (0x54488b, 0x544857). A senior national team has no linked side, so its answer is the same as before.

### The two questions of the author

**Does nothing after the button ask 0x53ca90?** Not quite, so the sentence in `original_faults.py` should be corrected. `apply_for_job` 0x69ca00 makes the vacancy when there is none (0x69cd41, `add_job_vacancy` 0x69ba50), and that asks 0x53ca90 at 0x69c46d. It does no harm: the answer there only decides whether other people's managers who are on holiday apply too. The question screen 0x6b1a80 and the score 0x69d1b0 do not reach it. `appoint_manager_to_club` 0x69ebc0 reaches it for the club that is left (0x69ec9b) and for the shortlists of the new one, where the club's own manager is found first.

**The three computer-side callers left as they are.** Right to leave them, they decide games. What it means for a player, played for 30 days with a manager who is not the best applicant:

- B team with a manager: the club still has no manager, and the button is still there. When a computer candidate is the best, 0x68fd75 to 0x68fdb9 takes the vacancy away. The player gets the acknowledgement of the application and then no answer, but can apply again.
- The same club with no manager at the B team: a computer manager gets the job. The jobs news on the screen has no answer for the player either, so the silence is the original's.

So a big club can go on without a manager for as long as its B team has one, unless a person takes the job. That is the original's fault, older than this change. Whether to mend it is a decision of its own, since it changes who manages which club.

### What I ran

Native engine of this head, a test game of England and Spain:

- The author's cases `apply` and `keep`: ok.
- The two runs of 30 days above.
- The state after the appointment played on for 120 days: no box, the player still manages Real Oviedo and the B team still has its own manager. The B team's page and the player's menu open as they should.
- The calls from the button, the application and the appointment followed to 0x53ca90 five deep by a script over the original's code.

### Not checked

The browser engine, online, German and Portuguese clubs, a real long career. Same-save was run by the author.
