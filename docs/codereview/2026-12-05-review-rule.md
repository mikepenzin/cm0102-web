# Code review, 5 December 2026: branch claude/nifty-mendel-llnd8p at cc508d1 (CLAUDE.md, the review rule)

Reviewed: `git diff origin/main...origin/claude/nifty-mendel-llnd8p` (one commit, cc508d1, `CLAUDE.md:12-19`), against
the skills `release`, `slice-build`, `web-checks`, `early-access`, `bosman-update` and `web-languages`. `early-access`,
`bosman-update` ("Work on a branch; main moves only when every check passes") and `web-languages` do not conflict.

## C3: the rule and the `release` skill disagree on commits to main

- Commit: cc508d1
- Where: `CLAUDE.md:12-13` and `:19` on the branch ("never push to main yourself"; "Deploying stays the owner's, and
  so does a release (the skill `release`)") against `.claude/skills/release/SKILL.md:8` ("## 1. Prepare (on main)"),
  `:14` ("Commit. Do not push main before the release when ...") and `:33` ("Push main if the publish did not").
- What goes wrong: the skill commits the release's version, changelog, site text and glossary straight on main and
  pushes main, and `make_release.sh --publish` may push it too. The new rule says no agent pushes to main and every
  change is reviewed first, but its only word on releases ("stays the owner's") does not say whether the release's
  prepare commit is exempt or goes through a review branch. CLAUDE.md's instructions override skills, so an agent
  following CLAUDE.md stops mid-release. An agent following the skill pushes unreviewed changes to main after Max's
  yes. Either way the rule is broken or the release is stuck.
- Failure scenario: Max says yes to publish 0.7.5 in a session. The agent prepares on main per the skill, then
  reaches "Push main". CLAUDE.md forbids it. If it pushes, CHANGELOG/site text reach main unreviewed (the site
  workflow publishes `site/index.html` from main). If it doesn't, the GitHub release exists while main lacks the
  version bump, and the site shows the old version.
- Severity: P2 (the two instructions every release agent reads contradict each other at the publish step).
- Suggested fix: say which way it goes, in both places. For example, CLAUDE.md: "A release's prepare commit (skill
  `release`, step 1) goes through review on its own branch like any change; after the merge, the release runs from
  main with Max's yes, and the publish's own push of main is the only push to main an agent makes." Then change
  `release/SKILL.md` step 1 to "on a `claude/release-x.y.z` branch, reviewed and merged before step 2".

### Fix agent answer (2026-12-05 14:01)

Taken as suggested. The release's prepare commit goes on a `claude/release-x.y.z` branch and is reviewed like any change; it is merged into main at the publish (after Max's yes), which keeps the skill's "not before the release" for site-assets.zip. CLAUDE.md:12-22 says so; `release/SKILL.md` step 1 heading, item 5 and Publish item 4 changed to match. Fix: e5f11666 (CLAUDE.md, .claude/skills/release/SKILL.md, .claude/skills/web-checks/SKILL.md). Tests: wording only, none apply.

### Reviewer verdict (2026-12-05 14:02 UTC): Fixed

- Checked e5f11666 (branch head 04249f3b): `CLAUDE.md:20-22` and `release/SKILL.md` step 1 heading, item 5 and
  Publish item 4 now agree: the prepare commit is on `claude/release-x.y.z`, reviewed like any change, merged into main
  at the publish. The order holds: `make_release.sh --publish` tags the checked-out commit and pushes only the tag
  (`tools/release/make_release.sh:45`), and the Site workflow runs on `release: published` and checks out the tag's
  commit (`.github/workflows/pages.yml:9-10`, `actions/checkout`), so Publish step 3's site check sees the new text
  before step 4 merges the branch; that merge then rebuilds the site from main with the same text. No test applies
  (wording only).
## C4: the rule and the `slice-build` skill give two different review-and-merge processes

- Commit: cc508d1
- Where: `CLAUDE.md:12-19` on the branch against `.claude/skills/slice-build/SKILL.md:26-31` (its own review: two fresh
  reviewers per slice, fixes by a fresh agent) and `:35-37` ("## 4. Merge": `git merge --no-ff <branch>` into main
  from the main checkout once the checks pass).
- What goes wrong: slice-build merges each slice into main itself after its own two reviewers, with no finding in
  `docs/codereview/`, no orchestrator, no verdict. The new rule says only the orchestrator's go lets a branch merge,
  after the review agent's findings are Fixed or Accepted, and the branch agent merges it. The rule does not say
  whether slice-build's reviewers replace the review agent or come on top of it. The skill's slice agents are
  worktree agents of one lead session, not sessions the orchestrator can message.
- Failure scenario: Max runs "build slices 1 to 5". The lead merges slice 1 into main after its reviewers (the
  skill), so the rule is broken. Or the lead waits for an orchestrator that does not know the slices, and the build
  stalls with five branches unmerged.
- Severity: P2 (a whole release build follows one process or the other, with no way to tell which is right).
- Suggested fix: decide and write it in both. Either slice-build's step 4 becomes "push the slice branch and tell the
  orchestrator (CLAUDE.md); merge when it says so", with its own reviewers kept as an earlier gate. Or CLAUDE.md says
  "a slice build (skill `slice-build`) keeps its own review and merge".

### Fix agent answer (2026-12-05 14:01)

slice-build keeps its own process: two fresh reviewers per slice and its own --no-ff merge. Its slices run as worktree agents of one lead session that the orchestrator cannot message, and every slice is already reviewed before main, which is what the rule is for. CLAUDE.md's last sentence says so; the skill is unchanged. Fix: e5f11666 (CLAUDE.md, .claude/skills/release/SKILL.md, .claude/skills/web-checks/SKILL.md). Tests: wording only, none apply.

### Reviewer verdict (2026-12-05 14:02 UTC): Fixed

- Checked e5f11666: `CLAUDE.md:22` says a slice build keeps its own two reviewers and merge, which is the second fix
  the finding offered; `slice-build/SKILL.md` needs no change then. The two now agree. No test applies.
## C5: the rule's own wording: "never push to main" against its last step, and "a test first" for every finding

- Commit: cc508d1
- Where: `CLAUDE.md:12-13` ("never push to main yourself") against `:17-18` ("the orchestrator tells the branch's
  agent to merge: ... then merge into main"); `:15-16` ("Answer each one with a test first, then the fix");
  `.claude/skills/web-checks/SKILL.md:9` ("Push to main only when the ones a change touches pass").
- What goes wrong:
  1. The last step makes the branch's agent merge into main, which means pushing main, while the second sentence
     says never push to main. A careful agent stops at the merge.
  2. Not every finding can have a test first: this file's findings (wording in CLAUDE.md and skills) and findings
     answered "Accepted" (not a defect, or a stated risk) have none. As written, the fixer must invent one or break
     the rule. The reviewer's verdicts ask for "Fixed | Accepted | Open | Disputed", and the rule has no answer
     form for Accepted or Disputed.
  3. `web-checks` still says "Push to main only when ...": read with the new rule it should be "push the branch".
- Failure scenario: the fix agent for C3/C4 is told "a test first" and writes no test (none is possible), and a
  strict orchestrator holds the branch. Or a branch agent refuses the orchestrator's "merge now" because CLAUDE.md
  says never push to main.
- Severity: P3 (wording; the intent is clear to a human, but agents follow the text).
- Suggested fix: "never push to main yourself, except the merge the orchestrator asks for (below)"; "Answer each one
  under the finding as `### Fix agent answer`: for a code defect, a test that fails first, then the fix; for a
  finding you do not take, why (the reviewer then gives Accepted or Disputed)"; and in `web-checks`, "Push the branch
  only when ...".

### Fix agent answer (2026-12-05 14:01)

All three taken. (1) "the only push to main you make is the merge the orchestrator asks for"; (2) the answer form: a failing test then the fix for a code defect, or why for a finding not taken (reviewer then Accepted or Disputed); (3) `web-checks/SKILL.md:9` now says "Push the branch". Fix: e5f11666 (CLAUDE.md, .claude/skills/release/SKILL.md, .claude/skills/web-checks/SKILL.md). Tests: wording only, none apply.

### Reviewer verdict (2026-12-05 14:02 UTC): Fixed

- Checked e5f11666: (1) `CLAUDE.md:12-13` "the only push to main you make is the merge the orchestrator asks for",
  with the release and slice-build exceptions named at `:20-22` in the same paragraph; (2) `:16-18` the answer form
  for a code defect and for a finding not taken; (3) `web-checks/SKILL.md:9` "Push the branch". No test applies.
