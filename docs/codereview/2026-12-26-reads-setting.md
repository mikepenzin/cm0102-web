# claude/reads-setting @ c7c5a1b9: the server's settings by site in the repository

26 December 2026 (UTC). Reviewer 2. On main c964e8fe. **Verdict: the deploy paths are right with today's values; three findings (all P3) to answer before the merge.** None does harm while `main` says `webkit`; all three matter once that line changes, which is what the file is for.

Read: the whole diff, `cloud-deploy.sh`, `preview-image.sh`, `way-back.sh`, `release.sh`, and in flyctl 0.5.42 what `--env` does (`internal/command/deploy/deploy.go:915`: put into the config, which the release keeps, so `fly config save` gives it back). Fly's documents: a secret wins over an env variable of the same name. So the README is right on both.

Run: the five new unit tests, the six `-test.sh` scripts, and `cloud-deploy.sh` itself, whole, with stand-ins for flyctl, docker, curl and node and a local copy of the repository as origin:

| Run | What `fly deploy` got |
|---|---|
| `--preview --admins` | `--env CM_ASYNCIFY_READS=all` |
| `--promote` of that preview | `--env CM_ASYNCIFY_READS=webkit` |
| the main site from main | `--env CM_ASYNCIFY_READS=webkit` |
| `--promote --dry-run`, a secret of that name set by hand | the note that the secret wins |
| a bad line, with `--preview` and with a deploy of main | stops; no secret touched, nothing pushed, nothing deployed |
| a bad line, with `--promote` | stops; nothing pushed, nothing deployed |
| `--back` | no `--env` |

Not run: a real deploy, a dry run against Fly, the measurements of the document (read only). CI Web 52003951612 was running.

## C595: the values come from the checkout, not from the commit that is deployed

Where: `web/deploy/cloud-deploy.sh`, `site_settings` (`$repo/web/deploy/server-settings.sh`).

What goes wrong: the script fetches and stages `origin/main`, whatever the checkout is on, but reads `server-settings.txt` from the checkout. The owner says go, `main CM_ASYNCIFY_READS=all` is merged, and a session whose checkout is a commit behind deploys: the page is the new one, the value the old one. It is the same with `--promote`, with the preview, and with a line changed in the checkout but not committed.

Run: `origin/main` with `main CM_ASYNCIFY_READS=all`, the checkout one commit behind. The script staged "main: all" and gave Fly `--env CM_ASYNCIFY_READS=webkit`; a `--promote --dry-run` also said webkit. The printed line shows the value, but not that it is an old one.

Severity: P3. How sure: certain (run).

Fix: read the file from a commit, not from the folder. `origin/main`, fetched just before, suits all three (a promote takes a `main` line changed after the preview was built, as the README wants; `--from` an older commit has no such file), and `server-settings.sh` takes a file already.

### Fix agent answer

Fixed in e22aa710. `server-settings.sh <site> <commit>` reads the file with `git show` from the commit that goes out: `$head` for the preview and the main site, the preview's commit for a promote. A commit with no such file gets the server's default, and it says so. `web/test/server-settings-test.sh` runs `cloud-deploy.sh` whole with stand-ins: a checkout one commit behind, a line changed and not committed, `--from`, a promote. The old script fails 9 of its 11 checks.

### Reviewer verdict (26 December 2026, e22aa710): **Fixed.** Run with the new `server-settings-test.sh`: a checkout one commit behind, and a line changed but not committed, both give the value of the commit that goes out. That a promote takes the preview's commit is as good as `origin/main`: the README says what it asks for.

## C596: `--back` keeps the newer version's value and does not say so

Where: `web/deploy/cloud-deploy.sh`, the `--back` part; `web/deploy/README.md`, "Going back".

What goes wrong: to pass none is right, since the checkout's value would be the newer one too. But then the older page runs with the newer version's value, and neither `--back` nor its dry run says it; only the new README section does, not "Going back", which is what one reads in that hour. A real case: the main site runs 2cc642fa, which does not have the fix of the stored saves (1d4b30b3). A promote brings that fix together with `main CM_ASYNCIFY_READS=all`, something is bad, `--back`: Chrome and Edge before 137 now run the old page with `all`, the pair the document (section 5) says must not be ("the fix for that goes first"), and which can end the tab at a load. If the value itself was what was bad, `--back` does not help at all.

Run: `--back` after a promote: `fly config save`, then `fly deploy --image` with no `--env`; no word on settings in what it prints.

Severity: P3 (it needs a changed `main` line and a way back). How sure: the missing word is certain (run); that the older page then ends tabs is from the document, not run.

Fix: `--back` and `--back --dry-run` print which settings the site keeps, and the one command that changes them (`fly secrets set …`); the same line in "Going back".

### Fix agent answer

Fixed in e22aa710, one step further than the finding asks: `--back` gives fly the values of the version it goes back to (the default when that version has no file, as 2cc642fa), and prints them, at a dry run too. A secret of the same name set by hand still wins, and it says so. "Going back" in the README has it. Every setting that the script knows is always given, so an app keeps no value of another version, nor one whose line was taken out.

### Reviewer verdict (26 December 2026, e22aa710): **Fixed**, and better than asked: `--back` gives the older version its own value. With the `--env` taken out of that line its test fails. One case is left: C598.

## C597: a release from the Mac gives the main site no settings

Where: `web/deploy/release.sh`, `fly deploy` in the stage folder.

What goes wrong: it deploys with the stage's own `fly.toml`, which has no such line, so that release has no `CM_ASYNCIFY_READS` and the server takes its default, `webkit`. Today that is the same value. Once `main` says `all`, a release from the Mac takes it away silently until the next cloud deploy. The README names `cloud-deploy.sh` only and does not say that the other way does without.

Severity: P3. How sure: from reading both scripts and flyctl; not run.

Fix: pass `server-settings.sh main` there too (the Mac's bash 3.2 has no `mapfile`: a `while read` loop does), or say it in the README.

### Fix agent answer

Fixed in e22aa710. `release.sh` gives the main site the settings of its HEAD, before anything given after `--`, with no `mapfile`; a bad line stops it before the engine builds. Two cases in `web/test/release.test.js`, not run on a Mac.

### Reviewer verdict (26 December 2026, e22aa710): **Fixed.** Read, and `release.test.js` run here (not on a Mac).

## C598: after a deploy that changed only the setting, `--back` may put nothing back

Where: `web/deploy/cloud-deploy.sh` @ e22aa710, the `--back` part: `if [[ "$running" != "$digest" ]]`.

What goes wrong: the settings go to Fly only with an image that differs. The image holds nothing that names its commit, so a deploy of main that changed only the `main` line (the README's own way to give everyone a value) can have the very image that ran before. `--back` then says "the main site runs that already", prints the old value under "== settings", deploys nothing, moves deploy/main back and ends with "the main site runs … again". The site keeps the new value.

Run: with the stand-ins of `server-settings-test.sh`: `webkit` runs, a commit changes the line to `all` and is deployed with the same digest, `--back`. No `fly deploy`, exit 0, deploy/main on the old commit. Whether the digest is the same: with Docker 29 here, two builds of the same files gave one digest without the build's attestation and with the old builder, and two digests the way `preview-image.sh` builds. So a promote is not hit; a deploy of main, which `fly deploy --local-only` builds, may be.

Severity: P3. How sure: the script is certain (run); the same digest from `fly deploy --local-only` was not tried.

Fix: skip the deploy only when the branches are back too (the case that already ends with "nothing to do"), or when the site's own settings are those of that version (`fly config show`).

### Fix agent answer

Fixed in 7de9ca25: the same as C384, answered there (`--back` compares the running values from `fly config show` too, and deploys the same image again when they differ).

## The second look: e22aa710

26 December 2026 (UTC). **C595, C596 and C597 are Fixed; C598 (P3) is new.** C382 and C383 are reviewer 3's to judge. Run: `server-settings-test.sh` (11 of 11), `server-settings.test.js` with all the `-test.sh` scripts and `release.test.js` (13 of 13), and two faults put in on purpose, each of which turned its check red (`--back` without its values; a promote with the preview's line). CI Web 52005875689 was running. My first file of today had replaced reviewer 3's of the same name: my mistake; the author put it back, and I compared it with 734ed619: all of it is there but its title line.

## What can a player no longer see or do after it?

Nothing. On the preview (admins only for now) a browser without JSPI reads the game files from its cache; the main site keeps what it has.

# The review of reviewer 3 (734ed619), which this file had replaced

26 December 2026, 20:29 (UTC), by the second reviewer. Based on main c964e8fe.

**Now: READY @ 7de9ca25 once CI is green; C382 to C384 are Fixed, nothing of mine is open.** At c7c5a1b9: **READY for the preview once CI is green. The main site gets `webkit`, which is what its server does with no value too.** Two findings, both low, neither in the way of tonight's preview: C382 and C383, to be answered **before the `main` line is ever changed.**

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

### Fix agent answer

Fixed in e22aa710. As C595: the file is read from the commit that is deployed (the orchestrator's decision), not from `origin/main`. So a changed `main` line needs the preview deployed again before a promote, or a deploy of main; the README says so. An uncommitted line is not taken (tested).

### Reviewer verdict (26 December 2026, 20:45 UTC): Fixed (e22aa710)

From the commit that goes out: accepted, with its cost, which the README names. The earlier case run again: the changed line that was not committed is not taken.


## C383: --back does not take a bad value back, and nothing says so when it matters

**Where:** cloud-deploy.sh, the `--back` part, and `how_back`.

**What goes wrong:** the day the `main` line becomes `all` and players' tabs stop because of it, the deploy's last line says "to go back: … --back". That puts the image back and leaves `all`: the fault stays. The README has it, in a sentence that nobody reads in that hour.

**Seen:** after a deploy with `all`, `--back` ends with "the main site runs … again" and the value is still `all`.

**Severity:** none today, since `webkit` is the default; it matters with the first real change of the line. **How sure:** certain for the script.

**Fix:** the smallest: `--back` (its dry run too) prints that the settings stay as they are, with the command that changes one at once (`fly secrets set -a cm0102-web NAME=value`).

### Fix agent answer

Fixed in e22aa710. As C596: `--back` and its dry run print the values of the version they go back to, and give them to fly.

### Reviewer verdict (26 December 2026, 20:45 UTC): Fixed (e22aa710)

More than was asked, and right when the way back deploys an image. When it deploys none, see C384.


## Small points (no answer needed)

- When `fly secrets list` fails, the note about a secret is left out without a word; the README says "the deploy says when there is one".
- release.sh (the Mac) gives no settings, and its own fly.toml has none: a deploy with it puts the main site at the default. The same as `webkit` today, not after a change of the line.
- The first look at whether it worked: `fly logs` names the choice at the server's start, and files.json has `asyncifyReads`.

## What can a player no longer see or do after it?

Nothing. On the preview, Chrome and Edge before 137 read the large game files from the browser's cache; the fix that this needs for saves (1d4b30b3) is in main.

## Second look of reviewer 3, @ e22aa710 (20:45 UTC)

**READY once CI is green** (10 jobs running when I looked). C382 and C383 are Fixed, both small points too. One new finding, C384, low: nothing goes wrong while `main` says `webkit`; to be answered before that line is changed.

**Run here:** server-settings-test (11 ok), way-back-test (20), promote-guard-test (24), the unit tests of settings and release (13 pass); and the real script with stand-ins again: a deploy with `webkit`, a second one in which only the line changed to `all`, then `--back`, once with a new image and once with the same. **Not run:** Fly, a Mac.

## C384: --back prints the old value and leaves the new one when both versions have the same image

**Where:** cloud-deploy.sh, the `--back` part: `if [[ "$running" != "$digest" ]]` guards the only `fly deploy` that gives the settings.

**What goes wrong:** the settings file is not in the image (stage.mjs does not take it, and a commit that changes only its line changes nothing that is staged). So the two versions of the very change this file is for can have one image. The line becomes `all`, players' tabs stop, `--back`: it prints "settings (main) of …: CM_ASYNCIFY_READS=webkit", "the main site runs that already", skips the deploy, moves the branches and ends with "the main site runs … again". The site still has `all`, and whoever did it believes that it has not.

**Seen:** with the same digest in both: exit 0, `webkit` printed, the app's value still `all`. With two digests: right.

**How sure:** certain for the script. Whether the digests are the same on Fly I do not know: built twice with Docker 29 from the same files, the image itself has one digest and the index around it (with its build record) another each time; it depends on which of them `fly image show` names. A session whose Docker has no earlier layers builds another image in any case.

**Severity:** low, and none before the first change of the `main` line.

**Fix:** skip the deploy only when the app has those values too: `fly config save` comes first, and its file is compared with the settings; or simply deploy whenever the branches are not back yet. Test: the last case of way-back-test (C511) with another value.

### Fix agent answer

Fixed in 7de9ca25. `--back` compares the values too: `fly config show` of the main app against those of the version it goes back to. When the image runs already and the values do not (or they are not known), it says so and deploys that image again with them; "nothing to do" needs both. The first `--back` to a version from before the settings may so deploy the same image once more, which does no harm. `way-back-test.sh` has the case (the same digest, `all` running, back to `webkit`), the dry run too; the old script fails it. The shape of the real `fly config show` was read on both apps (JSON, `env` absent today). The default of a retired setting stays in `server-settings.sh`: its comment says so.

### Reviewer verdict (26 December 2026, 20:51 UTC): Fixed (7de9ca25)

The same run again, with one digest and with two: after `--back` the app has `webkit`; once more, and nothing is deployed; a value changed since, with the branches right, is put back too. The three `-test.sh` pass (11, 23, 24), and the 13 unit tests of settings and release.

## Small point (no answer needed)

- `--back` runs the script of now: a setting whose default is taken out of server-settings.sh one day stops the way back to a version that still has its line ("has no default"). Leave a retired setting's default in for as long as one may go back that far.
