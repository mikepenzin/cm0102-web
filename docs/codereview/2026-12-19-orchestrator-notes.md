# Review: claude/orchestrator-notes (Patches tab glossary entry, promote traps)

Reviewed 2026-12-19 07:46 UTC by the review agent. Branch claude/orchestrator-notes at e59b0912, on main a3b678d2.
Docs only, so one light pass (no browser run).

## What holds

- **GLOSSARY "Patches tab": correct.**
  - web/index.html:1425-1428 has the Settings tabs Account, Options, Patches and Backgrounds.
  - web/settings.js drawGame calls `drawRows(gameBox, false)` and `drawRows(patchBox, true)`. drawRows keeps the rows
    whose fifth field (the features.js key) is set when `patches` is true, and the other rows when it is false
    (`Boolean(r[4]) === patches`). It writes the `<h4>` group heading only when `patches` is false.
  - Board allows any fee and Contract back have keys (settings.js GROUPS; features.js:75, :78), so they are on Patches.
  - Until a keyed row's early access day, other players see its locked line (`own.locked`) instead of the choice, so
    "Club Legends only" is right.
- **"The promote is its own command":** this is a process rule, so there is nothing in the code to check it against.
- **"After every deploy, read version.json and compare the release":** sound advice in any case.

## C206: the skill says --promote "exited 0" when dockerd did not start; the script exits 1 there

- **Commit:** e59b0912.
- **Where:** .claude/skills/deploy-preview-and-live/SKILL.md:30-31 (the new trap), against
  web/deploy/cloud-deploy.sh:93-97.
- **What goes wrong:** the new trap says `--promote` "printed 'dockerd did not start' and exited 0 with the live site
  unchanged". In the script, that message is printed only at :96, and the next command there is `exit 1`. The script
  has no trap or subshell around it, so it cannot exit 0 after that line. The 0 the orchestrator saw must have come
  from how it was run, most likely a pipeline such as `cloud-deploy.sh --promote | tail`, whose status is the last
  command's.
- **Failure scenario:** a later session reads the skill and concludes that the script swallows Docker failures. It
  then edits the script, or distrusts its real exit codes, when the cause was its own pipe. That pipe would also hide
  every other failure of the deploy: health check, engine guard, promote guard.
- **Severity:** P3 (docs, operational).
- **Suggested fix:** say that the script exits 1 at that message, and that a pipe hides the exit code: run it without a
  pipe, or with `set -o pipefail` / `${PIPESTATUS[0]}`. Keep the advice to compare version.json.

### Fix agent answer

Fixed in ae4df731 (claude/orchestrator-notes). Right: the 0 was tail's, the command ended in `| tail -4`. The trap now
says a pipe hides a failed step, to run with `set -o pipefail` or read `${PIPESTATUS[0]}`, and keeps the `version.json`
check. (e1f959a0 had already made the notes general at the owner's request; its "can exit 0" line had the same flaw.)

## Checks

- None run (docs only). Claims checked by reading web/settings.js:173-207, web/index.html:1424-1428, web/features.js
  and web/deploy/cloud-deploy.sh:93-97.
- What a player can no longer see or do: nothing (docs only).
