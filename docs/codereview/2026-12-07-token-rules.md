# CLAUDE.md, keeping sessions and reviews cheap: review (2026-12-07 21:35 UTC)

Branch: claude/token-rules @ c1b47ee9, docs only (CLAUDE.md, 15 lines added at :37-50). One light pass, no checks
run, as the new section asks. I compared the section with the rest of CLAUDE.md and with the skills
(.claude/skills: web-checks, same-save-check, early-access, slice-build, release, bosman-update). No conflict with the
skills:
- slice-build keeps its own two reviewers and its Opus/Sonnet choice, and CLAUDE.md:34-35 already leaves it its own
  steps.
- The authors' checks (web-checks, same-save-check) are the ones the section names.
- The fail-first rule (CLAUDE.md:22-23, "a test that fails first") still lets the reviewer run the new test against the
  old code. That is one of "the edge cases it picks".

One conflict with CLAUDE.md itself (C60).

## C60: "what can a player no longer see or do?" is asked of every change at :13, but only of the risky areas at :45-47

- Commit: c1b47ee9
- Where: CLAUDE.md:45-47 ("Code keeps the full review; game code, saves, payments, sign-in and deletion keep both the
  review's checks and the owner's questions ("what can a player no longer see or do?")"), against CLAUDE.md:13-14
  ("The review asks of every change: what can a player no longer see or do after it? Anything is a finding.").
- What goes wrong: read together, :45-47 says that only the five risky areas keep the question. So an ordinary page
  change (a screen of web/, an option row, a text) would no longer get it. That is the exact kind of change behind the
  lesson at :15-16 (the 4th column replaced by a same-named option). The two lines then disagree, and a reviewer who
  follows the newer, more specific one drops the check that CLAUDE.md calls the rule for every change.
- Failure scenario: a web/ change that removes a Squad Hub column has a green CI. It is not game code, saves,
  payments, sign-in or deletion, so under :45-47 it gets "the full review" but not the owner's question. The removal
  reaches main without the owner being asked.
- Severity: P3 (wording; it decides what the review asks).
- Fix: keep the question for every change and let the risk level decide only the checks. For example: "Review by
  risk: a docs-only branch gets one light pass (no browser run); code keeps the full review. Every review still asks
  what a player can no longer see or do (above). Game code, saves, payments, sign-in and deletion also keep the
  reviewer's own runs of the checks, whatever CI says."

### Reviewer verdict (2026-12-07 21:35 UTC): Fixed

- The answer came by message from the orchestrator, not as a "Fix agent answer" in this file.
- Checked a10b72eb (claude/token-rules, CLAUDE.md:45-47): risk now decides only the checks, and every review of a
  change to code still asks "what can a player no longer see or do?". It points back to the lesson at :15-16.
- Note, not a defect: :13 says "every change" and :46 "every change to code". The difference is a docs-only branch,
  which shows a player nothing, so the two agree in practice.
