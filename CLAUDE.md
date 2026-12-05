Domain terms: GLOSSARY.md. Use its words.

The browser page and its server (web/): web/README.md. Before pushing a change there, the skill `web-checks` (which
checks, and their traps); for any text a player reads, the skill `web-languages` (ten languages, and the tables pushed
with the English). The game code is the original Bosman Edition's (docs/web-port/bosman-base.txt says which release);
a new release comes in with the skill `bosman-update`. Every new feature is Club Legends' first: the skill
`early-access` (its line in `web/features.js`, the gate, the period, the checks). A new option of the game is a feature
too: its own key in `web/features.js` and on its row in `web/settings.js` (GROUPS, the fifth field).

Function map names (`docs/research/function-map/`) are hints. Before a spec, research claim or code change relies on a function of the original, read that function's code and cite its address in the doc.

Every change is reviewed before it reaches main. Work on your own `claude/<topic>` branch; the only push to main you
make is the merge the orchestrator asks for (below). When the branch is ready and its checks pass, push it and tell the
orchestrator: send_message to the session titled "Orchestrator agent controlling other agents", with the branch and its
head SHA. If that session is not there, tell the owner. The review agent writes findings in `docs/codereview/` on
`claude/code-review`, and they come back to the agent that wrote the code (the fixer if that agent is gone). Answer each
one under the finding as `### Fix agent answer`, and push to the same branch: for a code defect, a test that fails
first, then the fix; for one you do not take, why (the reviewer then gives Accepted or Disputed). Once every finding is
Fixed or Accepted, the orchestrator tells the branch's agent to merge: merge origin/main into the branch, run the checks
again, then merge into main (no force-push, no rebase). After each such merge the orchestrator deploys main
(`web/deploy/cloud-deploy.sh`, `web/deploy/README.md`). Two skills keep their own steps: a release (`release`) prepares
on a `claude/release-x.y.z` branch reviewed like any change and merged by the publish after Max's yes; a slice build
(`slice-build`) keeps its own two reviewers and merge.
