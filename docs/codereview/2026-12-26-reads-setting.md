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

## C596: `--back` keeps the newer version's value and does not say so

Where: `web/deploy/cloud-deploy.sh`, the `--back` part; `web/deploy/README.md`, "Going back".

What goes wrong: to pass none is right, since the checkout's value would be the newer one too. But then the older page runs with the newer version's value, and neither `--back` nor its dry run says it; only the new README section does, not "Going back", which is what one reads in that hour. A real case: the main site runs 2cc642fa, which does not have the fix of the stored saves (1d4b30b3). A promote brings that fix together with `main CM_ASYNCIFY_READS=all`, something is bad, `--back`: Chrome and Edge before 137 now run the old page with `all`, the pair the document (section 5) says must not be ("the fix for that goes first"), and which can end the tab at a load. If the value itself was what was bad, `--back` does not help at all.

Run: `--back` after a promote: `fly config save`, then `fly deploy --image` with no `--env`; no word on settings in what it prints.

Severity: P3 (it needs a changed `main` line and a way back). How sure: the missing word is certain (run); that the older page then ends tabs is from the document, not run.

Fix: `--back` and `--back --dry-run` print which settings the site keeps, and the one command that changes them (`fly secrets set …`); the same line in "Going back".

## C597: a release from the Mac gives the main site no settings

Where: `web/deploy/release.sh`, `fly deploy` in the stage folder.

What goes wrong: it deploys with the stage's own `fly.toml`, which has no such line, so that release has no `CM_ASYNCIFY_READS` and the server takes its default, `webkit`. Today that is the same value. Once `main` says `all`, a release from the Mac takes it away silently until the next cloud deploy. The README names `cloud-deploy.sh` only and does not say that the other way does without.

Severity: P3. How sure: from reading both scripts and flyctl; not run.

Fix: pass `server-settings.sh main` there too (the Mac's bash 3.2 has no `mapfile`: a `while read` loop does), or say it in the README.

## What can a player no longer see or do after it?

Nothing. On the preview (admins only for now) a browser without JSPI reads the game files from its cache; the main site keeps what it has.
