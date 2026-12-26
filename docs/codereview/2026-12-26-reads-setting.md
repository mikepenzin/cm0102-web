# Review: claude/reads-setting @ c7c5a1b9

26 December 2026, 20:29 (UTC), by the second reviewer. Based on main c964e8fe.

**Verdict: READY for the preview once CI is green. The main site gets `webkit`, which is what its server does with no value too.** Two findings, both low, neither in the way of tonight's preview: C382 and C383, to be answered **before the `main` line is ever changed.**

**Read:** cloud-deploy.sh, preview-image.sh, server-settings.sh and its file, way-back.sh, release.sh, the server's reading of the value, the README, the new section of the document.

**Run here:** the real cloud-deploy.sh with stand-ins of fly, docker, curl and node, on a repository of its own (nothing went to Fly or GitHub). server-settings and release tests 11 pass; way-back-test and promote-guard-test all ok.

| The orchestrator's question | What happened |
|---|---|
| `--preview --dry-run` | says "settings (preview): CM_ASYNCIFY_READS=all"; nothing deployed |
| `--preview` | the preview has `all`, the main site nothing new |
| `--promote --dry-run`, `--promote` | says and gives `webkit`; the preview's `all` does not come along |
| `--back` | the main site keeps the value it runs with: `webkit` |
| `--from` a commit without the file, script of now | `webkit`: the value is the checkout's, not the commit's (C382) |
| script **and** checkout of before the change | the main site keeps its value; the preview loses `all` without a word, so it is `webkit` again |
| a secret set by hand | the deploy says it, at a dry run too; Fly's own page says that a secret wins |
| a line that is no setting | stops before anything is deployed |

**So: can the preview's `all` reach the main site?** Not by a promote, a way back or an older commit. By a checkout whose file says so for `main` (C382), by a secret set by hand on cm0102-web, or by `--preview --app cm0102-web`, which nobody should type and which would put the whole preview there (it was so before this branch).

**Not run:** Fly itself. That `fly config save` gives back what `--env` set is the author's word and my stand-in's; were it not so, the main site would have no value, which is `webkit` today.

## C382: the values are those of the folder the script runs in, not of main

**Where:** web/deploy/cloud-deploy.sh, `site_settings` (`$repo/web/deploy/server-settings.sh`), against `$head` and `$psha`, which come from origin.

**What goes wrong:** the page and server that go out are always origin's, reviewed. The settings are read from the checkout: a session on its own branch, one that did not pull, or an edit that was not committed gives the main site a value that is on no main. The dry run prints it, but not that it differs from main's.

**Seen:** the checkout's `main` line changed to `all` and not committed, `--from` a commit that says `webkit`: the main site got `all`.

**Severity:** low while both the lines and the person who deploys are few. **How sure:** certain.

**Fix:** read the file from origin/main after a fetch (`git show origin/main:web/deploy/server-settings.txt` into the work folder, which server-settings.sh takes as its second argument already), for all three deploys. Not from the commit that goes out: then a changed `main` line would need a new preview before a promote.

## C383: --back does not take a bad value back, and nothing says so when it matters

**Where:** cloud-deploy.sh, the `--back` part, and `how_back`.

**What goes wrong:** the day the `main` line becomes `all` and players' tabs stop because of it, the deploy's last line says "to go back: … --back". That puts the image back and leaves `all`: the fault stays. The README has it, in a sentence that nobody reads in that hour.

**Seen:** after a deploy with `all`, `--back` ends with "the main site runs … again" and the value is still `all`.

**Severity:** none today, since `webkit` is the default; it matters with the first real change of the line. **How sure:** certain for the script.

**Fix:** the smallest: `--back` (its dry run too) prints that the settings stay as they are, with the command that changes one at once (`fly secrets set -a cm0102-web NAME=value`).

## Small points (no answer needed)

- When `fly secrets list` fails, the note about a secret is left out without a word; the README says "the deploy says when there is one".
- release.sh (the Mac) gives no settings, and its own fly.toml has none: a deploy with it puts the main site at the default. The same as `webkit` today, not after a change of the line.
- The first look at whether it worked: `fly logs` names the choice at the server's start, and files.json has `asyncifyReads`.

## What can a player no longer see or do after it?

Nothing. On the preview, Chrome and Edge before 137 read the large game files from the browser's cache; the fix that this needs for saves (1d4b30b3) is in main.
