# Review: claude/club-legends-preview (2026-12-07 15:25 UTC)

Branch claude/club-legends-preview, head 0842f3f7fbe6 (07bf747 the design, 0842f3f the build), on main e5712d44.

What I checked and found sound:
- **The gate** (server.mjs:538-545). `/files.json`, everything under `/engine/` and everything under `/game/` answer
  403 unless the visitor's `planOf` level is legend. That covers every route that serves game data: the engines are
  only `/engine/(asyncify/)cm0102_recomp.*`, and the season tables are among `inv.files` under `/game/`. The path is
  decoded before both the gate and serveFiles, so an encoded path takes the same branch in each. An admin gets
  legend from planOf (cloud.mjs:402). With no cloud configured, the level is null and the answer is 403.
- **The 409.**
  - PUT (cloud.mjs:819) and both direct steps (`conflict`, :855, used by put and by done) refuse a save of a newer
    release.
  - The direct upload carries the stamp in a signed header (`x-amz-meta-game`), and `s3.copy` keeps it.
  - planSync (account.js:119-122) never plans a down, an up or a forget for a newer save. A changed save here is set
    aside as "<name> (main site).sav" and goes up as a new save. An unchanged one stays as it is. Nothing deletes
    the cloud's copy.
- **Statistics.** Both apps flush through `mergeStats`, which keeps each report object whole, so the preview tag
  survives and the counts of both apps add up.
- **The main deploy path.** bosman-guard passes today: deploy/engine e5712d4 and origin/main both name 0.8.1. The
  main path differs only by the guard, `check_site` (the same checks, plus it prints `game`) and the extra push of
  deploy/main. A main deploy of a fork-only change is not blocked.
- **With no preview running**, I found nothing a player can no longer see or do.
  - /api/me adds `preview` only while preview/state.json names a newer release.
  - Saves get a stamp, but nothing is refused while no save is newer.
  - The scheduled jobs are off only under CM_CHANNEL=preview.

Tests on 0842f3f (in a separate worktree):
- web/ `npm test`: 380 pass, 0 fail.
- `bash web/test/bosman-guard-test.sh`: all ok.
- `NODE_PATH=$(npm root -g) node web/test/early-check.mjs`: all ok, including the eight preview lines.

Not run:
- The deploy commands: there is no preview app and no fly here.
- The `fly releases --json` parse in --promote. If Fly's JSON has no image field, the check exits with "the preview
  runs another image", so it fails safe and blocks the promote.

## C28: --promote takes away a fix that went to the main site with --from during the preview

- Commit: 0842f3f, web/deploy/cloud-deploy.sh, the `--promote` block (`psha` from deploy/preview, then `fly deploy
  --image`, then deploy/engine and deploy/main are pushed to `psha`).
- **What goes wrong.** While a preview runs, the README sends a main-site fix to a branch from deploy/main and has it
  deployed with `--from` (web/deploy/README.md, "While a preview runs…"). That moves deploy/main to the fix. The
  promote then deploys the preview's image, built from origin/main at the time of the preview deploy. It never checks
  that this image contains what the main site runs.
- **Scenario.**
  1. Preview P is deployed at 10:00.
  2. At 14:00 a Saved-games fix F is deployed to the main site with `--from F`, so deploy/main is F. F is merged into
     main afterwards.
  3. The next day `--promote` deploys P's image.
  The main site loses F, a player-visible change, and deploy/main moves back to P, which lacks F. It stays lost until
  the next deploy of a newer origin/main. Under the rule of 765f133a, this is something players had that is taken
  away by the way.
- **Severity:** P2.
- **Suggested fix.** In `--promote`, refuse unless `git merge-base --is-ancestor <deploy/main> <deploy/preview>`, and
  say so ("deploy the preview again from origin/main first"). Test it with a scratch repository, the way
  bosman-guard-test.sh does.

## C29: there is no way to turn a preview off without a promote; its saves and its offer stay on the main site

- Commit: 0842f3f.
  - web/preview.mjs:225-242: `announce` writes preview/state.json, and nothing deletes it. `current()` checks only
    that the release is newer than the main site's and that the address is https.
  - web/cloud.mjs:146 (`newerOf`); web/account.js:119-122.
  - web/deploy/README.md, "Preview": the three commands have no stop step.
- **What goes wrong.** Suppose an update is withdrawn: the owner reverts it on main and deletes or stops the preview
  app.
  - The main site keeps offering "Open the preview" (to a dead address) to Club Legends.
  - Everyone else keeps seeing "Club Legends play the next update (x.y.z) first".
  - Every cloud save stamped with the withdrawn release counts as newer on the main site for good. It is never
    brought down, and Saved games shows only the line "comes here when this site gets that update". It has no
    download.
  - The preview no longer answers, so the player cannot open those games anywhere. A same-numbered release made
    later would then bring down saves from the withdrawn build.
  Nothing is deleted (the bucket keeps them), but the player cannot find or play those saves.
- **Scenario.** 0.8.2 is previewed for two days and is found to corrupt cup draws. The owner reverts and stops the
  preview. A Club Legend's "Career.sav" from those two days is held on cm0102.app with no way to get it, and the
  Account tab still links to the preview.
- **Severity:** P2.
- **Suggested fix.**
  - A `cloud-deploy.sh --stop-preview` that deletes preview/state.json and stops the app, documented in the README.
  - The owner decides what the withdrawn release's saves become: at the least, the main site offers them as a file
    download (account.js `downloadKept` already does this for kept saves), or the stop step clears their stamp on
    the owner's word.
  - Optionally, `current()` drops a state the preview has not renewed for some time.

## C30: a save the preview sends between the main site's list and its download comes into the main site's folder anyway

- Commit: 0842f3f, web/account.js:334-353 (`down`) and :358-374 (`keepBoth`); web/cloud.mjs:968-975 (`getSave`) and
  :845-850 (direct get). Neither send the save's release, and `down` checks none.
- **What goes wrong.** planSync decides from the list (`c.newer`). If the preview replaces the save after the list,
  the planned `down` fetches the newer release's save into the user folder, and the old engine opens it (the design's
  own reason for all this: "read by the old engine without a word").
  - In `keepBoth` it is worse. The newer save comes down as "<name> (other device).sav", then `up(other, 'none')`
    sends it with the main site's stamp. From then on it counts as an old-release save everywhere, and every device
    of the account brings it down.
- **Scenario.** A Club Legend has both sites open in two tabs. The preview tab saves Career.sav (0.8.2) while the
  main tab's sync is between its list and its GET. The main tab now has the 0.8.2 game in its folder, or a "(other
  device)" copy stamped 0.8.1 in the cloud.
- **Severity:** P3. The window is short, and the preview's own copy stays in the cloud.
- **Suggested fix.** `getSave` and the direct get answer 409 `newer` for a save of a newer release (the server knows
  it from the head), and `down` treats that like a newer save in the list (skip; set aside on the next sync). Add a
  test in preview.test.js: the list says older, the GET finds newer, and nothing is written to the folder.
