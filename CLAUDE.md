Domain terms: GLOSSARY.md. Use its words.

The browser page and its server (web/): web/README.md. Before pushing a change there, the skill `web-checks` (which
checks, and their traps); for any text a player reads, the skill `web-languages` (ten languages, and the tables pushed
with the English). The game code is the original Bosman Edition's (docs/web-port/bosman-base.txt says which release);
a new release comes in with the skill `bosman-update`. Every new feature is Club Legends' first: the skill
`early-access` (its line in `web/features.js`, the gate, the period, the checks). A new option of the game is a feature
too: its own key in `web/features.js` and on its row in `web/settings.js` (GROUPS, the fifth field).

Nothing players have is taken away by the way. A change that removes or replaces something a player can see or do
(a feature, an option, a column, a screen's behaviour), even to take the original's version of it, is the owner's
decision: the author lists it under "Needs the owner" in the report to the orchestrator, and the orchestrator asks the
owner in plain words before the merge. The review asks of every change: what can a player no longer see or do after
it? Anything is a finding. Every feature has a check that shows it on screen (skill `early-access`, step 6), so
removing it fails the checks. (Lesson of 7 December 2026: the Bosman 0.8.1 update replaced this fork's 4th column of
hidden attributes with the original's same-named option, and nothing stopped it.)

Function map names (`docs/research/function-map/`) are hints. Before a spec, research claim or code change relies on a function of the original, read that function's code and cite its address in the doc.

Every change is reviewed before it reaches main. Work on your own `claude/<topic>` branch; the only push to main you
make is the merge the orchestrator asks for (below). When the branch is ready and its checks pass, push it and tell the
orchestrator: send_message to the session titled "CM01/02 - Orchestrator", with the branch and its head SHA. If that
session is not there, tell the owner. The review agent writes findings in `docs/codereview/` on `claude/code-review`,
and they come back to the agent that wrote the code (the fixer if that agent is gone). Answer each one under the finding
as `### Fix agent answer`, and push to the same branch: for a code defect, a test that fails first, then the fix; for
one you do not take, why (the reviewer then gives Accepted or Disputed). Once every finding is Fixed or Accepted, the
orchestrator tells the branch's agent to merge: merge origin/main into the branch, run the checks again, then merge into
main (no force-push, no rebase). After each such merge the orchestrator deploys main (`web/deploy/cloud-deploy.sh`,
`web/deploy/README.md`). A Bosman Edition update goes to Club Legends first, on the
preview (`web/deploy/README.md`, Preview), for at least a day, before everyone (skill `bosman-update`). The preview is
also the owner's beta: a change players will notice (a new screen, the engine, saves and sync) goes there first, for
admins only, and to everyone once the owner says go (`cloud-deploy.sh --preview`, then `--promote`). Small fixes and
server-only changes go straight to main as before. The orchestrator decides which, and asks the owner when unsure. Two skills keep their own steps: a release (`release`) prepares on a `claude/release-x.y.z`
branch reviewed like any change and merged by the publish after Max's yes; a slice build (`slice-build`) keeps its own
two reviewers and merge.
